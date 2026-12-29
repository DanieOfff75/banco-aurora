import crypto from 'node:crypto';
import {verifyTotp} from '../crypto.js';
import {verifyPolarCode} from './polar.js';

const fail=(message,status=400)=>Object.assign(new Error(message),{public:true,status});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const canonical=v=>JSON.stringify(v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,JSON.parse(canonical(x))])):Array.isArray(v)?v.map(x=>JSON.parse(canonical(x))):v);
const fingerprint=v=>crypto.createHash('sha256').update(canonical(v)).digest('hex');
function send(res,e){if(e.public)return res.status(e.status||400).json({error:e.message});console.error('Aurora account closure:',e.code||e.name||'error');return res.status(500).json({error:'No fue posible procesar el cierre de cuenta'});}
async function financialState(c,accountId){
 const [balance,loans,cards,payments]=await Promise.all([
  c.query('SELECT COALESCE(sum(amount_cents),0)::text AS total FROM postings WHERE account_id=$1',[accountId]),
  c.query("SELECT COALESCE(sum(outstanding_cents),0)::text AS total,count(*) FILTER(WHERE outstanding_cents>0)::int AS open FROM credit_agreements WHERE account_id=$1 AND status NOT IN ('paid','cancelled')",[accountId]),
  c.query("SELECT COALESCE(sum(t.amount_cents),0)::text AS total FROM credit_card_transactions t JOIN virtual_cards vc ON vc.id=t.card_id WHERE vc.account_id=$1 AND vc.card_type='credit'",[accountId]),
  c.query("SELECT count(*)::int AS active FROM payment_agreements WHERE debit_account_id=$1 AND status IN ('active','paused','past_due')",[accountId])
 ]);
 return {balance:BigInt(balance.rows[0].total),loanDebt:BigInt(loans.rows[0].total),openLoans:Number(loans.rows[0].open),cardDebt:BigInt(cards.rows[0].total),paymentAgreements:Number(payments.rows[0].active)};
}
function validateClosable(state){
 if(state.loanDebt>0n||state.cardDebt>0n)throw fail('No se puede cerrar: existen adeudos pendientes en créditos o tarjetas de crédito. Liquida primero los saldos.',409);
 if(state.balance!==0n)throw fail('No se puede cerrar: la cuenta debe quedar exactamente en $0.00. Transfiere o retira el saldo antes de continuar.',409);
 if(state.paymentAgreements>0)throw fail('No se puede cerrar: cancela primero los acuerdos de pago programado vinculados a esta cuenta.',409);
}
export function registerAccountClosures({app,pool,auth,guardPassword,role,tx,verifyTotp:verifyCode}){
 app.post('/api/staff/accounts/:id/closure',auth,guardPassword,role('staff'),async(req,res)=>{try{
  if(!UUID.test(req.params.id))throw fail('Cuenta no válida',422);
  if(!verifyCode(req.user.totp_secret,String(req.body?.code||'')))throw fail('Se requiere el autenticador de sucursal',403);
  const result=await tx(async c=>{
   const found=await c.query("SELECT a.id,a.account_no,a.branch_account_no,a.kind,a.status,c.id customer_id,c.customer_no,c.legal_name,c.kind customer_kind FROM accounts a JOIN customers c ON c.id=a.customer_id WHERE a.id=$1 FOR UPDATE OF a",[req.params.id]);
   const a=found.rows[0];if(!a)throw fail('Cuenta no encontrada',404);
   if(a.status!=='active')throw fail('Solo se puede solicitar el cierre de una cuenta activa',409);
   const state=await financialState(c,a.id);validateClosable(state);
   const pending=await c.query("SELECT id FROM account_closure_requests WHERE account_id=$1 AND status IN ('pending_signature','scheduled')",[a.id]);
   if(pending.rows.length)throw fail('Ya existe una solicitud de cierre pendiente para esta cuenta',409);
   const issuedAt=new Date().toISOString();
   const doc={title:'OFICIO DE SOLICITUD DE CIERRE DE CUENTA AURORA',warning:'SIMULADOR · NO ES CONSTANCIA BANCARIA REAL',folio:'AUR-CC-'+new Date().getUTCFullYear()+'-'+crypto.randomBytes(6).toString('hex').toUpperCase(),customer:{number:a.customer_no,name:a.legal_name,kind:a.customer_kind},account:{number:a.account_no,branchNumber:a.branch_account_no,kind:a.kind},requestedAt:issuedAt,noticeDays:7,effectiveRule:'El cierre definitivo se programa siete días naturales después de la aceptación electrónica del titular. Si reaparecen adeudos o saldo, el cierre se detiene y requiere nueva revisión.',checks:{loanDebtCents:'0',creditCardDebtCents:'0',accountBalanceCents:'0',activePaymentAgreements:0},retention:'El expediente, número de cliente, contratos y movimientos históricos se conservan. Los identificadores no se reasignan.',signature:'Pendiente: el titular debe aceptar expresamente con autenticación reforzada.'};
   const hash=fingerprint(doc);
   const inserted=await c.query("INSERT INTO account_closure_requests(folio,account_id,customer_id,requested_by,document_json,sha256_hex) VALUES($1,$2,$3,$4,$5::jsonb,$6) RETURNING id,folio,requested_at,status",[doc.folio,a.id,a.customer_id,req.user.id,JSON.stringify(doc),hash]);
   await c.query("INSERT INTO customer_notifications(customer_id,notification_type,title,body,severity,required,action_path,reference_key,created_by) VALUES($1,'security','Firma requerida para solicitud de cierre','La sucursal preparó un oficio para cerrar la cuenta terminación '+$2+'. Revisa las condiciones y firma solo si reconoces la solicitud. El cierre no se ejecutará sin tu aceptación.', 'warning',true,'/app?section=profile',$3,$4)",[a.customer_id,String(a.branch_account_no).slice(-4),inserted.rows[0].id,req.user.id]);
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'account_closure_requested',$2)",[req.user.id,inserted.rows[0].id]);
   return {...inserted.rows[0],document:doc};
  });
  res.status(201).json(result);
 }catch(e){send(res,e);}});
 app.get('/api/closures',auth,guardPassword,role('client'),async(req,res)=>{try{
  const r=await pool.query("SELECT id,folio,account_id,status,requested_at,signed_at,effective_at,closed_at,closure_note,document_json FROM account_closure_requests WHERE customer_id=$1 ORDER BY requested_at DESC LIMIT 100",[req.user.customer_id]);
  res.setHeader('Cache-Control','no-store');res.json(r.rows);
 }catch(e){send(res,e);}});
 app.get('/api/closures/:id',auth,guardPassword,role('client'),async(req,res)=>{try{
  if(!UUID.test(req.params.id))throw fail('Solicitud no válida',422);
  const r=await pool.query('SELECT id,folio,status,requested_at,signed_at,effective_at,closed_at,document_json,sha256_hex FROM account_closure_requests WHERE id=$1 AND customer_id=$2',[req.params.id,req.user.customer_id]);
  if(!r.rows[0])throw fail('Solicitud no encontrada',404);
  if(fingerprint(r.rows[0].document_json)!==r.rows[0].sha256_hex)throw fail('La huella del oficio no coincide. Contacta a sucursal.',409);
  res.setHeader('Cache-Control','no-store');res.json(r.rows[0]);
 }catch(e){send(res,e);}});
 app.post('/api/closures/:id/sign',auth,guardPassword,role('client'),async(req,res)=>{try{
  if(!UUID.test(req.params.id)||req.body?.accept!==true)throw fail('Se requiere aceptación expresa del oficio',422);
  if(req.user.polar_pin_hash)await verifyPolarCode(pool,req.user.id,String(req.body?.code||''));
  else if(!verifyCode(req.user.totp_secret,String(req.body?.code||'')))throw fail('Código del autenticador incorrecto',403);
  const result=await tx(async c=>{
   const q=await c.query("SELECT r.*,a.status account_status FROM account_closure_requests r JOIN accounts a ON a.id=r.account_id WHERE r.id=$1 AND r.customer_id=$2 FOR UPDATE OF r,a",[req.params.id,req.user.customer_id]);
   const r=q.rows[0];if(!r)throw fail('Solicitud no encontrada',404);
   if(r.status==='scheduled')return {already:true,effectiveAt:r.effective_at};
   if(r.status!=='pending_signature'||r.account_status!=='active')throw fail('La solicitud ya no está disponible para firma',409);
   const state=await financialState(c,r.account_id);validateClosable(state);
   const updated=await c.query("UPDATE account_closure_requests SET status='scheduled',signed_at=now(),signed_by=$2,effective_at=now()+interval '7 days' WHERE id=$1 RETURNING signed_at,effective_at",[r.id,req.user.id]);
   await c.query("UPDATE customer_notifications SET read_at=COALESCE(read_at,now()) WHERE customer_id=$1 AND reference_key=$2",[req.user.customer_id,r.id]);
   await c.query("INSERT INTO customer_notifications(customer_id,notification_type,title,body,severity,required,reference_key) VALUES($1,'security','Cierre de cuenta programado','Tu solicitud fue firmada. El cierre se intentará después del plazo de aviso de siete días. Mantén la cuenta en saldo cero y sin adeudos; si cambia, el cierre se detendrá.','warning',false,$2)",[req.user.customer_id,'closure-scheduled:'+r.id]);
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'account_closure_signed',$2)",[req.user.id,r.id]);
   return {already:false,...updated.rows[0]};
  });
  res.json({ok:true,...result});
 }catch(e){send(res,e);}});
 app.get('/api/cron/account-closures',async(req,res)=>{try{
  const secret=process.env.CRON_SECRET;if(!secret||req.get('authorization')!=='Bearer '+secret)return res.status(401).json({error:'No autorizado'});
  const result=await tx(async c=>{
   const due=await c.query("SELECT r.id,r.account_id,r.customer_id,r.signed_by,a.status FROM account_closure_requests r JOIN accounts a ON a.id=r.account_id WHERE r.status='scheduled' AND r.effective_at<=now() ORDER BY r.effective_at FOR UPDATE OF r,a SKIP LOCKED LIMIT 100");
   let closed=0,blocked=0;
   for(const r of due.rows){
    const state=await financialState(c,r.account_id);
    if(r.status!=='active'||state.balance!==0n||state.loanDebt>0n||state.cardDebt>0n||state.paymentAgreements>0){
     const reason=r.status!=='active'?'La cuenta dejó de estar activa.':state.balance!==0n?'La cuenta ya no tiene saldo cero.':state.loanDebt>0n||state.cardDebt>0n?'Se detectó un adeudo pendiente.':'Hay acuerdos de pago activos.';
     await c.query("UPDATE account_closure_requests SET status='blocked',closure_note=$2 WHERE id=$1",[r.id,reason]);
     await c.query("INSERT INTO customer_notifications(customer_id,notification_type,title,body,severity,required,reference_key) VALUES($1,'security','Cierre detenido: requiere revisión',$2,'warning',false,$3)",[r.customer_id,reason+' El expediente y la cuenta permanecen conservados. Contacta a sucursal para revisar el caso.','closure-blocked:'+r.id]);
     blocked++;continue;
    }
    await c.query("UPDATE accounts SET status='closed' WHERE id=$1",[r.account_id]);
    await c.query("UPDATE virtual_cards SET status='cancelled' WHERE account_id=$1 AND status<>'cancelled'",[r.account_id]);
    await c.query("UPDATE payment_agreements SET status='cancelled' WHERE debit_account_id=$1 AND status NOT IN ('cancelled','past_due')",[r.account_id]);
    await c.query("UPDATE account_closure_requests SET status='completed',closed_at=now(),closure_note='Cierre completado automáticamente al vencer el plazo de aviso.' WHERE id=$1",[r.id]);
    await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'account_closed',$2)",[r.signed_by,r.account_id]);
    await c.query("INSERT INTO customer_notifications(customer_id,notification_type,title,body,severity,required,reference_key) VALUES($1,'security','Cuenta cerrada','La cuenta fue cerrada conforme al oficio firmado. El número de cliente y el historial permanecen disponibles.','success',$2)",[r.customer_id,'closure-completed:'+r.id]);
    closed++;
   }
   return {closed,blocked};
  });
  res.json({ok:true,...result});
 }catch(e){send(res,e);}});
}
