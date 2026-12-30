import crypto from 'node:crypto';
import {parseCents,centsToMoney,sha256} from '../crypto.js';
import {eligibility} from './products.js';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const money=centsToMoney;
function fail(message,status=400){const e=new Error(message);e.public=true;e.status=status;throw e;}
function publicError(res,e){if(e.public)return res.status(e.status||400).json({error:e.message});console.error('Aurora servicing error',e.code||e.name||'error');return res.status(500).json({error:'No fue posible completar el proceso. Inténtalo más tarde.'});}
function nextMonth(date=new Date()){const d=new Date(date);d.setUTCMonth(d.getUTCMonth()+1);return d.toISOString().slice(0,10);}
function addMonths(date,months){const d=new Date(date+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+months);return d.toISOString().slice(0,10);}
function dueDateAfterCut(date,day){const d=new Date(date+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(day);return d.toISOString().slice(0,10);}
function addDays(date,days){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
function cardNumber(){let n='9999';for(let i=0;i<12;i++)n+=crypto.randomInt(10);return n;}
function installment(principal,rateBps,months){const p=Number(principal),r=rateBps/120000;if(!r)return BigInt(Math.ceil(p/months));return BigInt(Math.ceil(p*r/(1-Math.pow(1+r,-months))));}
function twimlSay(text){return '<Say language="es-MX" voice="Google.es-MX-Standard-A">'+String(text).replace(/[<&>]/g,' ')+'</Say>';}
function twiml(res,body){res.status(200).type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><Response>'+body+'</Response>');}
function validTwilio(req){
 const secret=process.env.TWILIO_AUTH_TOKEN,signature=req.get('x-twilio-signature');
 if(!secret||!signature)return false;
 const base=(process.env.PUBLIC_APP_URL||'https://banco-aurora.vercel.app').replace(/\/$/,'');
 const url=base+req.originalUrl;
 const params=req.body||{};
 const data=url+Object.keys(params).sort().map(k=>k+String(params[k])).join('');
 const expected=crypto.createHmac('sha1',secret).update(data).digest('base64');
 const a=Buffer.from(expected),b=Buffer.from(signature);
 return a.length===b.length&&crypto.timingSafeEqual(a,b);
}

export function registerServicing({app,pool,auth,guardPassword,role,tx,verifyTotp}){
 async function event(c,disputeId,actor,type,from,to,note){
  await c.query('INSERT INTO card_dispute_events(dispute_id,actor_id,event_type,from_status,to_status,note) VALUES($1,$2,$3,$4,$5,$6)',[disputeId,actor||null,type,from||null,to||null,note||null]);
 }
 app.get('/api/disputes/eligible',auth,guardPassword,role('client'),async(req,res)=>{try{
  const r=await pool.query(`SELECT o.id AS operation_id,o.receipt_reference,o.description,o.amount_cents::text,o.created_at,
    vc.id AS card_id,RIGHT(vc.card_number,4) AS last4,vc.card_type,cp.display_name AS product_name,m.display_name AS merchant
   FROM payment_intents pi JOIN operations o ON o.id=pi.operation_id
   JOIN virtual_cards vc ON vc.id=pi.card_id JOIN accounts a ON a.id=vc.account_id JOIN customers c ON c.id=a.customer_id
   JOIN card_products cp ON cp.code=vc.product_code JOIN merchant_links m ON m.id=pi.merchant_link_id
   WHERE a.customer_id=$1 AND c.kind='personal' AND pi.state='authorized' AND o.operation_type='card_payment' AND o.created_at>now()-interval '120 days'
   AND NOT EXISTS(SELECT 1 FROM card_disputes d WHERE d.operation_id=o.id AND d.customer_id=$1)
   ORDER BY o.created_at DESC LIMIT 100`,[req.user.customer_id]);
  res.setHeader('Cache-Control','no-store');res.json(r.rows.map(x=>({...x,amount:money(x.amount_cents)})));
 }catch(e){publicError(res,e);}});
 app.get('/api/disputes',auth,guardPassword,async(req,res)=>{try{
  const staff=req.user.role==='staff';
  const r=await pool.query(`SELECT d.id,d.folio,d.reason,d.description,d.status,d.resolution,d.resolution_note,d.amount_cents::text,d.opened_at,d.updated_at,d.resolved_at,c.legal_name AS customer_name,
    RIGHT(vc.card_number,4) AS last4,cp.display_name AS product_name,c.legal_name,o.receipt_reference,o.description AS charge_description
   FROM card_disputes d JOIN virtual_cards vc ON vc.id=d.card_id JOIN card_products cp ON cp.code=vc.product_code
   JOIN customers c ON c.id=d.customer_id JOIN operations o ON o.id=d.operation_id
   WHERE ($1::boolean OR (d.customer_id=$2 AND c.kind='personal')) ORDER BY d.opened_at DESC LIMIT 100`,[staff,req.user.customer_id||null]);
  res.json(r.rows.map(x=>({...x,amount:money(x.amount_cents)})));
 }catch(e){publicError(res,e);}});
 app.get('/api/disputes/:id/events',auth,guardPassword,async(req,res)=>{try{
  if(!UUID.test(req.params.id))fail('Reclamo inválido');
  const own=await pool.query('SELECT d.customer_id,c.kind AS customer_kind FROM card_disputes d JOIN customers c ON c.id=d.customer_id WHERE d.id=$1',[req.params.id]);
  if(!own.rows[0]||(req.user.role!=='staff'&&(own.rows[0].customer_id!==req.user.customer_id||own.rows[0].customer_kind!=='personal')))fail('Reclamo no disponible',404);
  const r=await pool.query('SELECT e.event_type,e.from_status,e.to_status,e.note,e.created_at,u.email AS operator FROM card_dispute_events e LEFT JOIN users u ON u.id=e.actor_id WHERE e.dispute_id=$1 ORDER BY e.created_at',[req.params.id]);
  res.json(r.rows);
 }catch(e){publicError(res,e);}});
 app.post('/api/disputes',auth,guardPassword,role('client'),async(req,res)=>{try{
  const operationId=String(req.body?.operationId||''),reason=String(req.body?.reason||''),description=String(req.body?.description||'').trim();
  if(!UUID.test(operationId)||!['unrecognized','duplicate','incorrect_amount','goods_not_received','cancelled_service','other'].includes(reason)||description.length<12||description.length>1200)fail('Completa el motivo y una explicación de al menos 12 caracteres.',422);
  const result=await tx(async c=>{
   const q=await c.query(`SELECT o.id,o.amount_cents,o.operation_type,pi.card_id,vc.account_id,vc.status AS card_status,a.customer_id
    FROM operations o JOIN payment_intents pi ON pi.operation_id=o.id
    JOIN virtual_cards vc ON vc.id=pi.card_id JOIN accounts a ON a.id=vc.account_id JOIN customers c ON c.id=a.customer_id
    WHERE o.id=$1 AND a.customer_id=$2 AND c.kind='personal' AND pi.state='authorized' AND o.operation_type='card_payment' AND o.created_at>now()-interval '120 days' FOR UPDATE OF o,pi,vc`,[operationId,req.user.customer_id]);
   const v=q.rows[0];if(!v||v.operation_type!=='card_payment'||v.card_status!=='active')fail('El cargo no es elegible para reclamación.',404);
   const exists=await c.query('SELECT 1 FROM card_disputes WHERE operation_id=$1',[operationId]);if(exists.rows.length)fail('Este cargo ya tiene un reclamo registrado.',409);
   const folio='AUR-DC-'+crypto.randomBytes(5).toString('hex').toUpperCase();
   const d=await c.query(`INSERT INTO card_disputes(folio,customer_id,account_id,card_id,operation_id,amount_cents,reason,description)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,folio,status,opened_at`,[folio,req.user.customer_id,v.account_id,v.card_id,v.id,v.amount_cents,reason,description]);
   await event(c,d.rows[0].id,req.user.id,'claim_submitted',null,'submitted','Reclamación recibida; no implica reembolso automático.');
   return d.rows[0];
  });
  res.status(201).json(result);
 }catch(e){publicError(res,e);}});
 app.post('/api/staff/disputes/:id/status',auth,role('staff'),guardPassword,async(req,res)=>{try{
  const id=String(req.params.id),status=String(req.body?.status||''),note=String(req.body?.note||'').trim(),code=String(req.body?.code||'');
  if(!UUID.test(id)||!['under_review','awaiting_evidence','approved','rejected','closed'].includes(status)||note.length<8||note.length>800)fail('Estado u observación inválidos.',422);
  if(!verifyTotp(req.user.totp_secret,code))fail('Se requiere el código del autenticador de sucursal.',403);
  const result=await tx(async c=>{
   const q=await c.query('SELECT * FROM card_disputes WHERE id=$1 FOR UPDATE',[id]);const d=q.rows[0];if(!d)fail('Reclamo no encontrado',404);
   if(['approved','rejected','closed'].includes(d.status))fail('El reclamo ya tiene una resolución final.',409);
   if(status==='approved'){
    const old=await c.query('SELECT account_id,clearing_bucket,amount_cents::text FROM postings WHERE operation_id=$1 ORDER BY id',[d.operation_id]);
    if(!old.rows.length)fail('No existe un asiento contable que pueda revertirse.',409);
    const key='dispute_refund_'+d.id.replaceAll('-','');
    const op=await c.query(`INSERT INTO operations(actor_id,operation_type,idempotency_key,amount_cents,description,destination_label)
      VALUES($1,'card_refund',$2,$3,$4,$5) RETURNING id,receipt_reference`,[req.user.id,key,d.amount_cents,'Reembolso por reclamo '+d.folio,'reclamo:'+d.folio]);
    for(const p of old.rows)await c.query('INSERT INTO postings(operation_id,account_id,clearing_bucket,amount_cents) VALUES($1,$2,$3,$4)',[op.rows[0].id,p.account_id,p.clearing_bucket,(-BigInt(p.amount_cents)).toString()]);
    const card=await c.query('SELECT card_type FROM virtual_cards WHERE id=$1',[d.card_id]);
    if(card.rows[0]?.card_type==='credit')await c.query("INSERT INTO credit_card_transactions(card_id,operation_id,transaction_type,amount_cents,description) VALUES($1,$2,'refund',$3,$4)",[d.card_id,op.rows[0].id,(-BigInt(d.amount_cents)).toString(),'Reembolso '+d.folio]);
    await c.query("UPDATE card_disputes SET status='approved',resolution='refund',resolution_note=$2,refund_operation_id=$3,resolved_at=now(),updated_at=now() WHERE id=$1",[id,note,op.rows[0].id]);
    await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'card_dispute_refund',$2)",[req.user.id,id]);
    await event(c,id,req.user.id,'refund_issued',d.status,'approved',note);
    return {id,status:'approved',refundReference:op.rows[0].receipt_reference,refunded:money(d.amount_cents)};
   }
   await c.query('UPDATE card_disputes SET status=$2,resolution=$3,resolution_note=$4,resolved_at=CASE WHEN $2 IN (\'rejected\',\'closed\') THEN now() ELSE resolved_at END,updated_at=now(),assigned_to=$5 WHERE id=$1',[id,status,status==='rejected'?'no_refund':null,note,req.user.id]);
   await event(c,id,req.user.id,'status_changed',d.status,status,note);
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'card_dispute_status',$2)",[req.user.id,id]);
   return {id,status};
  });
  res.json(result);
 }catch(e){publicError(res,e);}});

 app.get('/api/credit/agreements',auth,guardPassword,async(req,res)=>{try{
  const r=await pool.query(`SELECT ca.id,ca.principal_cents::text,ca.outstanding_cents::text,ca.annual_rate_bps,ca.term_months,ca.installment_cents::text,ca.next_due_date,ca.status,
    (SELECT json_agg(json_build_object('number',i.installment_no,'dueDate',i.due_date,'amount',i.total_cents::text,'paid',i.paid_cents::text,'status',i.status) ORDER BY i.installment_no) FROM credit_installments i WHERE i.agreement_id=ca.id) installments
   FROM credit_agreements ca WHERE ($1::boolean OR ca.customer_id=$2) ORDER BY ca.created_at DESC LIMIT 50`,[req.user.role==='staff',req.user.customer_id||null]);
  res.json(r.rows.map(x=>({...x,principal:money(x.principal_cents),outstanding:money(x.outstanding_cents),installment:money(x.installment_cents),installments:(x.installments||[]).map(i=>({...i,amount:money(i.amount),paid:money(i.paid)}))})));
 }catch(e){publicError(res,e);}});
 app.get('/api/credit-card/statements',auth,guardPassword,role('client'),async(req,res)=>{try{
  const r=await pool.query(`SELECT s.id,s.period_start,s.period_end,s.closing_date,s.due_date,s.statement_balance_cents::text,s.minimum_payment_cents::text,s.paid_cents::text,s.status,RIGHT(vc.card_number,4) AS last4,cp.display_name AS product_name
   FROM credit_card_statements s JOIN virtual_cards vc ON vc.id=s.card_id JOIN accounts a ON a.id=vc.account_id JOIN customers c ON c.id=a.customer_id JOIN card_products cp ON cp.code=vc.product_code
   WHERE a.customer_id=$1 AND c.kind='personal' ORDER BY s.due_date DESC LIMIT 60`,[req.user.customer_id]);
  res.json(r.rows.map(x=>({...x,balance:money(x.statement_balance_cents),minimum:money(x.minimum_payment_cents),paid:money(x.paid_cents)})));
 }catch(e){publicError(res,e);}});
 app.get('/api/payment-agreements',auth,guardPassword,async(req,res)=>{try{
  const r=await pool.query(`SELECT p.id,p.payment_mode,p.fixed_amount_cents::text,p.debit_day,p.allow_overdraft,p.overdraft_limit_cents::text,p.next_run_date,p.status,
    p.credit_agreement_id,p.credit_card_id,a.branch_account_no,c.legal_name AS customer_name,ca.status AS loan_status,RIGHT(vc.card_number,4) AS card_last4
   FROM payment_agreements p JOIN accounts a ON a.id=p.debit_account_id JOIN customers c ON c.id=p.customer_id
   LEFT JOIN credit_agreements ca ON ca.id=p.credit_agreement_id LEFT JOIN virtual_cards vc ON vc.id=p.credit_card_id
   WHERE ($1::boolean OR (p.customer_id=$2 AND (p.credit_card_id IS NULL OR c.kind='personal'))) ORDER BY p.created_at DESC LIMIT 100`,[req.user.role==='staff',req.user.customer_id||null]);
  res.json(r.rows.map(x=>({...x,fixedAmount:x.fixed_amount_cents?money(x.fixed_amount_cents):null,overdraftLimit:money(x.overdraft_limit_cents)})));
 }catch(e){publicError(res,e);}});
 app.post('/api/payment-agreements',auth,guardPassword,role('client'),async(req,res)=>{try{
  const {debitAccountId,creditAgreementId,creditCardId,paymentMode,fixedAmount,debitDay}=req.body||{};
  if(!UUID.test(String(debitAccountId||''))||!['fixed','minimum','full_balance','installment'].includes(paymentMode)||!Number.isInteger(Number(debitDay))||Number(debitDay)<1||Number(debitDay)>28)fail('Datos del acuerdo de pago inválidos.',422);
  if(Boolean(creditAgreementId)===Boolean(creditCardId))fail('Selecciona un solo crédito o tarjeta.',422);
  const fixed=paymentMode==='fixed'?parseCents(fixedAmount):null;if(paymentMode==='fixed'&&fixed<=0n)fail('El monto fijo debe ser mayor que cero.',422);
  const row=await tx(async c=>{
   const a=await c.query('SELECT id FROM accounts WHERE id=$1 AND customer_id=$2 AND status=\'active\' FOR UPDATE',[debitAccountId,req.user.customer_id]);if(!a.rows[0])fail('La cuenta de cargo no pertenece al titular.',403);
   if(creditAgreementId){const q=await c.query("SELECT id FROM credit_agreements WHERE id=$1 AND customer_id=$2 AND status IN ('active','delinquent')",[creditAgreementId,req.user.customer_id]);if(!q.rows[0])fail('Crédito no disponible.',404);}
   if(creditCardId){const q=await c.query("SELECT vc.id FROM virtual_cards vc JOIN accounts a ON a.id=vc.account_id JOIN customers c ON c.id=a.customer_id WHERE vc.id=$1 AND a.customer_id=$2 AND c.kind='personal' AND vc.card_type='credit' AND vc.status='active'",[creditCardId,req.user.customer_id]);if(!q.rows[0])fail('Tarjeta de crédito no disponible.',404);}
   const r=await c.query(`INSERT INTO payment_agreements(customer_id,debit_account_id,credit_agreement_id,credit_card_id,payment_mode,fixed_amount_cents,debit_day,next_run_date,created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,CASE WHEN EXTRACT(DAY FROM CURRENT_DATE)<$7 THEN date_trunc('month',CURRENT_DATE)::date+($7-1) ELSE (date_trunc('month',CURRENT_DATE)+interval '1 month')::date+($7-1) END,$8) RETURNING id,status,next_run_date`,[req.user.customer_id,debitAccountId,creditAgreementId||null,creditCardId||null,paymentMode,fixed?.toString()||null,Number(debitDay),req.user.id]);
   return r.rows[0];
  });
  res.status(201).json(row);
 }catch(e){publicError(res,e);}});
 app.patch('/api/payment-agreements/:id',auth,guardPassword,role('client'),async(req,res)=>{try{
  const id=String(req.params.id),status=String(req.body?.status||'');
  if(!UUID.test(id)||!['active','paused','cancelled'].includes(status))fail('Estado de acuerdo inválido.',422);
  const r=await pool.query('UPDATE payment_agreements SET status=$3,next_run_date=CASE WHEN $3=\'active\' AND next_run_date<CURRENT_DATE THEN CURRENT_DATE ELSE next_run_date END WHERE id=$1 AND customer_id=$2 AND (credit_card_id IS NULL OR $3<>'active' OR EXISTS(SELECT 1 FROM customers c WHERE c.id=payment_agreements.customer_id AND c.kind=\\'personal\\')) RETURNING id,status',[id,req.user.customer_id,status]);
  if(!r.rows[0])fail('Acuerdo de pago no encontrado.',404);
  await pool.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'payment_agreement_status',$2)",[req.user.id,id]);
  res.json(r.rows[0]);
 }catch(e){publicError(res,e);}});
 app.post('/api/staff/payment-agreements/:id/overdraft',auth,role('staff'),guardPassword,async(req,res)=>{try{
  if(!UUID.test(req.params.id)||!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))fail('Autenticación de sucursal inválida.',403);
  const enabled=!!req.body?.enabled,limit=enabled?parseCents(req.body?.limit):0n;
  if(enabled&&(limit<10000n||limit>5000000n))fail('El límite de sobregiro debe estar entre $100 y $50,000 MXN.',422);
  const r=await tx(async c=>{
   const p=await c.query('SELECT debit_account_id FROM payment_agreements WHERE id=$1 FOR UPDATE',[req.params.id]);if(!p.rows[0])fail('Acuerdo no encontrado',404);
   await c.query('UPDATE accounts SET overdraft_enabled=$2,overdraft_limit_cents=$3 WHERE id=$1',[p.rows[0].debit_account_id,enabled,limit.toString()]);
   await c.query('UPDATE payment_agreements SET allow_overdraft=$2,overdraft_limit_cents=$3 WHERE id=$1',[req.params.id,enabled,limit.toString()]);
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'payment_overdraft_authorized',$2)",[req.user.id,req.params.id]);
   return {enabled,limit:money(limit)};
  });res.json(r);
 }catch(e){publicError(res,e);}});

 app.post('/api/credit-card/applications',auth,guardPassword,role('client'),async(req,res)=>{try{
  const limit=parseCents(req.body?.requestedLimit),income=parseCents(req.body?.monthlyIncome),expenses=parseCents(req.body?.monthlyExpenses||'0'),debt=parseCents(req.body?.existingDebt||'0');
  const employment=String(req.body?.employmentType||''),months=Number(req.body?.employmentMonths),purpose=String(req.body?.purpose||'').trim();
  if(limit<100000n||limit>1000000000n||income<=0n||expenses<0n||debt<0n||!['salaried','self_employed','business_owner','student','retired','other'].includes(employment)||!Number.isInteger(months)||months<0||months>720||purpose.length<8||purpose.length>500)fail('Completa correctamente tu información financiera y laboral.',422);
  const a=await pool.query("SELECT a.id,a.created_at,c.kind AS customer_kind FROM accounts a JOIN customers c ON c.id=a.customer_id WHERE a.customer_id=$1 AND a.status='active' ORDER BY a.created_at LIMIT 1",[req.user.customer_id]);if(!a.rows[0])fail('No hay una cuenta activa para solicitar crédito.',409);
  if(a.rows[0].customer_kind!=='personal')fail('Las tarjetas de crédito Aurora son exclusivas para personas físicas. Las personas morales pueden solicitar financiamiento empresarial.',403);
  const score=Number((await eligibility(pool,a.rows[0].id)).score);
  const monthlyCapacity=income-expenses-debt;if(monthlyCapacity<=0n)fail('Tus ingresos declarados no cubren los gastos y compromisos actuales. Revisa los importes antes de solicitar.',422);
  const estimatedPayment=limit*5n/100n;
  const ratio=Number((expenses+debt+estimatedPayment)*10000n/income);
  if(ratio>10000)fail('Con los importes declarados, la capacidad de pago sería negativa.',422);
  const result=await pool.query(`INSERT INTO credit_card_applications(customer_id,account_id,requested_limit_cents,monthly_income_cents,monthly_expenses_cents,existing_debt_payment_cents,employment_type,employment_months,purpose,score_at_application,affordability_ratio_bps)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id,status,score_at_application,affordability_ratio_bps`,[req.user.customer_id,a.rows[0].id,limit.toString(),income.toString(),expenses.toString(),debt.toString(),employment,months,purpose,score,ratio]);
  res.status(201).json({...result.rows[0],estimatedMonthlyPayment:money(estimatedPayment),estimatedPaymentRatio:(ratio/100).toFixed(1)+'%'});
 }catch(e){publicError(res,e);}});
 app.get('/api/credit-card/applications',auth,guardPassword,async(req,res)=>{try{
  const staff=req.user.role==='staff';
  const r=await pool.query(`SELECT x.id,x.requested_limit_cents::text,x.status,x.score_at_application,x.affordability_ratio_bps,x.approved_limit_cents::text,x.annual_interest_bps,x.billing_cycle_day,x.payment_due_day,x.decision_note,x.card_id,x.accepted_at,x.purpose,x.created_at,c.legal_name
   FROM credit_card_applications x JOIN customers c ON c.id=x.customer_id WHERE ($1::boolean OR (x.customer_id=$2 AND c.kind='personal')) ORDER BY x.created_at DESC LIMIT 100`,[staff,req.user.customer_id||null]);
  res.json(r.rows.map(x=>({...x,requestedLimit:money(x.requested_limit_cents),approvedLimit:x.approved_limit_cents?money(x.approved_limit_cents):null})));
 }catch(e){publicError(res,e);}});
 app.post('/api/staff/credit-card-applications/:id/decision',auth,role('staff'),guardPassword,async(req,res)=>{try{
  const id=String(req.params.id),decision=String(req.body?.decision||''),note=String(req.body?.note||'').trim(),code=String(req.body?.code||'');
  if(!UUID.test(id)||!['approved','declined'].includes(decision)||note.length<8||note.length>500||!verifyTotp(req.user.totp_secret,code))fail('Decisión o autenticación inválida.',422);
  const result=await tx(async c=>{
   const q=await c.query('SELECT * FROM credit_card_applications WHERE id=$1 FOR UPDATE',[id]);const x=q.rows[0];if(!x||x.status!=='pending')fail('Solicitud no disponible.',409);
   const holder=await c.query('SELECT kind FROM customers WHERE id=$1',[x.customer_id]);
   if(holder.rows[0]?.kind!=='personal')fail('No se puede emitir una tarjeta de crédito a una persona moral.',403);
   let cardId=null,limit=0n;
   if(decision==='approved'){
    limit=parseCents(req.body?.approvedLimit||money(x.requested_limit_cents));
    const rate=Number(req.body?.annualInterestBps??3600),cut=Number(req.body?.billingCycleDay??5),due=Number(req.body?.paymentDueDay??25);
    if(limit<100000n||limit>BigInt(x.requested_limit_cents)||!Number.isInteger(rate)||rate<0||rate>6000||!Number.isInteger(cut)||cut<1||cut>28||!Number.isInteger(due)||due<cut||due>28)fail('Línea, tasa o calendario de tarjeta inválidos.',422);
    const minPayment=limit*5n/100n,freeCash=BigInt(x.monthly_income_cents)-BigInt(x.monthly_expenses_cents)-BigInt(x.existing_debt_payment_cents);
    const debtRatio=Number((BigInt(x.monthly_expenses_cents)+BigInt(x.existing_debt_payment_cents)+minPayment)*10000n/BigInt(x.monthly_income_cents));
    if(freeCash<minPayment||debtRatio>8000||Number(x.score_at_application)<5.80)fail('El análisis no permite aprobar esta línea: capacidad disponible o score insuficientes.',422);
    const exp=new Date();exp.setUTCFullYear(exp.getUTCFullYear()+3);
    const card=await c.query(`INSERT INTO virtual_cards(account_id,card_number,expires_month,expires_year,status,product_code,card_type,credit_limit_cents,billing_cycle_day,payment_due_day,annual_interest_bps,credit_opened_at)
      VALUES($1,$2,$3,$4,'frozen','credit_classic','credit',$5,$6,$7,$8,now()) RETURNING id`,[x.account_id,cardNumber(),exp.getUTCMonth()+1,exp.getUTCFullYear(),limit.toString(),cut,due,rate]);
    cardId=card.rows[0].id;
   }
   await c.query('UPDATE credit_card_applications SET status=$2,approved_limit_cents=$3,annual_interest_bps=$4,billing_cycle_day=$5,payment_due_day=$6,card_id=$7,decided_by=$8,decided_at=now(),decision_note=$9 WHERE id=$1',[id,decision,decision==='approved'?limit.toString():null,decision==='approved'?Number(req.body?.annualInterestBps??3600):null,decision==='approved'?Number(req.body?.billingCycleDay??5):null,decision==='approved'?Number(req.body?.paymentDueDay??25):null,cardId,req.user.id,note]);
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'credit_card_application_decision',$2)",[req.user.id,id]);
   return {id,status:decision,cardId,approvedLimit:decision==='approved'?money(limit):null};
  });res.json(result);
 }catch(e){publicError(res,e);}});

 app.get('/api/cron/servicing',async(req,res)=>{try{
  const secret=process.env.CRON_SECRET;if(!secret||req.get('authorization')!=='Bearer '+secret)return res.status(401).json({error:'No autorizado'});
  const result=await tx(async c=>{
   const today=(await c.query('SELECT CURRENT_DATE::text AS day,EXTRACT(DAY FROM CURRENT_DATE)::int AS day_no')).rows[0];
   let statements=0,paid=0,failed=0;
   const cards=await c.query("SELECT vc.id,vc.billing_cycle_day,vc.payment_due_day,vc.minimum_payment_bps,vc.credit_limit_cents::text,vc.account_id,vc.credit_opened_at::date::text AS opened_date FROM virtual_cards vc WHERE vc.card_type='credit' AND vc.status='active' AND vc.billing_cycle_day=$1 FOR UPDATE",[today.day_no]);
   for(const card of cards.rows){
    const prior=await c.query('SELECT max(period_end)::text AS last_end FROM credit_card_statements WHERE card_id=$1',[card.id]);
    const start=prior.rows[0].last_end?addDays(prior.rows[0].last_end,1):String(card.opened_date||today.day).slice(0,10);
    const bal=await c.query('SELECT COALESCE(sum(amount_cents),0)::text AS total FROM credit_card_transactions WHERE card_id=$1 AND created_at::date<=$2',[card.id,today.day]);
    const outstanding=BigInt(bal.rows[0].total);
    const already=await c.query('SELECT 1 FROM credit_card_statements WHERE card_id=$1 AND period_end=$2',[card.id,today.day]);
    if(outstanding>0n&&!already.rows.length){
     const minimum=(outstanding*BigInt(card.minimum_payment_bps)/10000n)>20000n?(outstanding*BigInt(card.minimum_payment_bps)/10000n):20000n;
     const due=dueDateAfterCut(today.day,Number(card.payment_due_day));
     await c.query("INSERT INTO credit_card_statements(card_id,period_start,period_end,closing_date,due_date,statement_balance_cents,minimum_payment_cents,status) VALUES($1,$2,$3,$3,$4,$5,$6,'issued') ON CONFLICT(card_id,period_end) DO NOTHING",[card.id,start,today.day,due,outstanding.toString(),(minimum>outstanding?outstanding:minimum).toString()]);
     statements++;
    }
   }
   const due=await c.query(`SELECT p.*,u.id AS actor_id FROM payment_agreements p JOIN users u ON u.id=p.created_by
    WHERE p.status='active' AND p.next_run_date<=CURRENT_DATE ORDER BY p.next_run_date LIMIT 100 FOR UPDATE OF p SKIP LOCKED`);
   for(const p of due.rows){
    let amount=0n,target='loan',installmentRow=null,statementRow=null;
    if(p.credit_agreement_id){
     const q=await c.query("SELECT * FROM credit_installments WHERE agreement_id=$1 AND status IN ('pending','partial','late') AND due_date<=CURRENT_DATE ORDER BY installment_no LIMIT 1 FOR UPDATE",[p.credit_agreement_id]);
     installmentRow=q.rows[0];if(installmentRow){amount=BigInt(installmentRow.total_cents)-BigInt(installmentRow.paid_cents);if(p.payment_mode==='fixed'&&BigInt(p.fixed_amount_cents)<amount)amount=BigInt(p.fixed_amount_cents);}
    }else if(p.credit_card_id){
     target='card';const q=await c.query("SELECT * FROM credit_card_statements WHERE card_id=$1 AND status IN ('issued','partial','late') AND due_date<=CURRENT_DATE ORDER BY due_date LIMIT 1 FOR UPDATE",[p.credit_card_id]);
     statementRow=q.rows[0];if(statementRow){
      const outstanding=BigInt(statementRow.statement_balance_cents)-BigInt(statementRow.paid_cents);
      amount=p.payment_mode==='full_balance'?outstanding:p.payment_mode==='fixed'?BigInt(p.fixed_amount_cents):BigInt(statementRow.minimum_payment_cents)-BigInt(statementRow.paid_cents);
      if(amount>outstanding)amount=outstanding;
     }
    }
    if(amount<=0n){await c.query("UPDATE payment_agreements SET next_run_date=(CURRENT_DATE+1) WHERE id=$1",[p.id]);continue;}
    const bal=await c.query('SELECT COALESCE(sum(amount_cents),0)::text AS total FROM postings WHERE account_id=$1',[p.debit_account_id]);
    const account=await c.query('SELECT overdraft_enabled,overdraft_limit_cents::text FROM accounts WHERE id=$1 FOR UPDATE',[p.debit_account_id]);
    const canOverdraft=!!account.rows[0]?.overdraft_enabled&&!!p.allow_overdraft;
    const limit=canOverdraft?BigInt(account.rows[0].overdraft_limit_cents):0n;
    if(BigInt(bal.rows[0].total)-amount < -limit){await c.query("UPDATE payment_agreements SET status='past_due',next_run_date=(CURRENT_DATE+1) WHERE id=$1",[p.id]);failed++;continue;}
    const key='autopay_'+p.id.replaceAll('-','')+'_'+today.day.replaceAll('-','');
    const op=await c.query("INSERT INTO operations(actor_id,operation_type,idempotency_key,amount_cents,description,destination_label) VALUES($1,'automatic_payment',$2,$3,$4,$5) ON CONFLICT(actor_id,idempotency_key) DO NOTHING RETURNING id",[p.actor_id,key,amount.toString(),target==='loan'?'Pago automático de crédito':'Pago automático de tarjeta de crédito',target]);
    if(!op.rows[0])continue;
    const opId=op.rows[0].id;
    await c.query('INSERT INTO postings(operation_id,account_id,clearing_bucket,amount_cents) VALUES($1,$2,NULL,$3),($1,NULL,$4,$5)',[opId,p.debit_account_id,(-amount).toString(),target==='loan'?'credit_repayment':'credit_card_settlement',amount.toString()]);
    if(target==='loan'){
     const paidAmount=BigInt(installmentRow.paid_cents)+amount;
     const status=paidAmount>=BigInt(installmentRow.total_cents)?'paid':'partial';
     const totalRemaining=BigInt(installmentRow.total_cents)-BigInt(installmentRow.paid_cents);
     const principalRemaining=BigInt(installmentRow.principal_cents);
     const principalPortion=amount>=totalRemaining?principalRemaining:(amount*principalRemaining/totalRemaining);
     await c.query('UPDATE credit_installments SET paid_cents=$2,status=$3,paid_at=CASE WHEN $3=\'paid\' THEN now() ELSE paid_at END WHERE id=$1',[installmentRow.id,paidAmount.toString(),status]);
     await c.query('UPDATE credit_agreements SET outstanding_cents=GREATEST(0,outstanding_cents-$2),status=CASE WHEN outstanding_cents<=$2 THEN \'paid\' ELSE status END WHERE id=$1',[p.credit_agreement_id,principalPortion.toString()]);
    }else{
     await c.query("INSERT INTO credit_card_transactions(card_id,operation_id,transaction_type,amount_cents,description) VALUES($1,$2,'payment',$3,'Pago automático')",[p.credit_card_id,opId,(-amount).toString()]);
     const paidAmount=BigInt(statementRow.paid_cents)+amount;
     await c.query("UPDATE credit_card_statements SET paid_cents=$2,status=CASE WHEN $2>=statement_balance_cents THEN 'paid' ELSE 'partial' END WHERE id=$1",[statementRow.id,paidAmount.toString()]);
    }
    await c.query("UPDATE payment_agreements SET status='active',next_run_date=(date_trunc('month',CURRENT_DATE)+interval '1 month')::date+(debit_day-1) WHERE id=$1",[p.id]);
    await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'automatic_payment',$2)",[p.actor_id,p.id]);paid++;
   }
   const interestCards=await c.query("SELECT vc.id,vc.annual_interest_bps,vc.account_id,a.customer_id FROM virtual_cards vc JOIN accounts a ON a.id=vc.account_id WHERE vc.card_type='credit' AND vc.status='active' AND vc.annual_interest_bps>0 AND vc.payment_due_day=$1 FOR UPDATE OF vc",[today.day_no]);
   for(const card of interestCards.rows){
    const dueBalance=await c.query("SELECT COALESCE(sum(statement_balance_cents-paid_cents),0)::text AS total FROM credit_card_statements WHERE card_id=$1 AND due_date<=CURRENT_DATE AND status IN ('issued','partial','late')",[card.id]);
    const base=BigInt(dueBalance.rows[0].total);if(base<=0n)continue;
    const charge=base*BigInt(card.annual_interest_bps)/120000n;if(charge<=0n)continue;
    const owner=await c.query("SELECT id FROM users WHERE customer_id=$1 AND role='client' LIMIT 1",[card.customer_id]);if(!owner.rows[0])continue;
    const key='cc_interest_'+card.id.replaceAll('-','')+'_'+today.day.slice(0,7).replace('-','');
    const op=await c.query("INSERT INTO operations(actor_id,operation_type,idempotency_key,amount_cents,description,destination_label) VALUES($1,'credit_card_interest',$2,$3,'Interés mensual por saldo revolvente',$4) ON CONFLICT(actor_id,idempotency_key) DO NOTHING RETURNING id",[owner.rows[0].id,key,charge.toString(),'tarjeta:'+card.id]);
    if(!op.rows[0])continue;
    await c.query("INSERT INTO postings(operation_id,clearing_bucket,amount_cents) VALUES($1,'credit_card_receivable',$2),($1,'interest_income',$3)",[op.rows[0].id,charge.toString(),(-charge).toString()]);
    await c.query("INSERT INTO credit_card_transactions(card_id,operation_id,transaction_type,amount_cents,description) VALUES($1,$2,'interest',$3,'Interés por saldo no liquidado')",[card.id,op.rows[0].id,charge.toString()]);
    await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'credit_card_interest',$2)",[owner.rows[0].id,card.id]);
   }
   return {date:today.day,statements,paid,failed};
  });
  res.json({ok:true,...result});
 }catch(e){publicError(res,e);}});

 // Twilio-compatible IVR. The number is attached to these webhooks in the provider console.
 app.get('/api/staff/ivr/calls',auth,role('staff'),guardPassword,async(req,res)=>{try{
  const r=await pool.query('SELECT provider_call_id,caller_number_masked,dialed_number_masked,menu_selection,call_status,duration_seconds,created_at FROM ivr_call_logs ORDER BY created_at DESC LIMIT 100');
  res.json({configured:!!process.env.TWILIO_AUTH_TOKEN,agentConfigured:String(process.env.IVR_AGENT_NUMBER||'').startsWith('+')&&/^[1-9][0-9]{7,14}$/.test(String(process.env.IVR_AGENT_NUMBER||'').slice(1)),webhook:(process.env.PUBLIC_APP_URL||'https://banco-aurora.vercel.app')+'/api/ivr/voice',calls:r.rows});
 }catch(e){publicError(res,e);}});
 app.post('/api/ivr/voice',(req,res)=>{if(!validTwilio(req))return res.status(403).send('Forbidden');
  const from=String(req.body?.From||''),to=String(req.body?.To||'');
  pool.query("INSERT INTO ivr_call_logs(provider_call_id,caller_number_masked,dialed_number_masked,call_status) VALUES($1,$2,$3,'received') ON CONFLICT(provider_call_id) DO NOTHING",[req.body?.CallSid||null,from.length>4?'••••'+from.slice(-4):'privado',to.length>4?'••••'+to.slice(-4):'privado']).catch(()=>{});
  const body=twimlSay('Gracias por llamar a Banco Aurora. Tu tranquilidad y la seguridad de tus operaciones son nuestra prioridad.')+
   '<Gather input="dtmf" numDigits="1" timeout="7" action="/api/ivr/menu" method="POST">'+twimlSay('Para información de cuentas, marca 1. Para tarjetas y cargos no reconocidos, marca 2. Para créditos y acuerdos de pago, marca 3. Para hablar con atención a clientes, marca 0. Para repetir este menú, marca 9.')+'</Gather>'+twimlSay('No recibimos una selección. Gracias por llamar a Banco Aurora.')+'<Hangup/>';
  twiml(res,body);
 });
 app.post('/api/ivr/menu',(req,res)=>{if(!validTwilio(req))return res.status(403).send('Forbidden');
  const digit=String(req.body?.Digits||''),agent=String(process.env.IVR_AGENT_NUMBER||'');
  pool.query("UPDATE ivr_call_logs SET menu_selection=$2 WHERE provider_call_id=$1",[req.body?.CallSid||'',digit]).catch(()=>{});
  if(digit==='0'&&/^\+[1-9][0-9]{7,14}$/.test(agent))return twiml(res,twimlSay('Te comunicaremos con un asesor. Por favor espera.')+'<Dial timeout="25">'+agent+'</Dial>');
  const messages={'1':'Por seguridad, las consultas de saldo y movimientos se realizan desde tu banca digital después de iniciar sesión.','2':'Si no reconoces un cargo, inicia sesión en tu banca digital y entra a Reclamos de tarjeta. Si perdiste tu tarjeta, marca cero para solicitar atención.','3':'Puedes consultar solicitudes, fechas de pago y acuerdos de pago desde tu banca digital. Las condiciones se muestran antes de confirmar.','0':'Por el momento no hay un asesor conectado. Intenta más tarde o utiliza la banca digital para continuar.'};
  if(digit==='9')return twiml(res,'<Redirect method="POST">/api/ivr/voice</Redirect>');
  return twiml(res,twimlSay(messages[digit]||'No reconocimos esa opción.')+twimlSay('Para repetir el menú, marca 9. Para hablar con un asesor, marca 0.')+'<Gather input="dtmf" numDigits="1" timeout="7" action="/api/ivr/menu" method="POST">'+twimlSay('Marca 9 para repetir o 0 para atención a clientes.')+'</Gather><Hangup/>');
 });
 app.post('/api/ivr/status',(req,res)=>{if(!validTwilio(req))return res.status(403).send('Forbidden');
  pool.query('UPDATE ivr_call_logs SET call_status=$2,duration_seconds=NULLIF($3,\'\')::integer WHERE provider_call_id=$1',[req.body?.CallSid||'',String(req.body?.CallStatus||'unknown'),String(req.body?.CallDuration||'')]).catch(()=>{});
  res.sendStatus(204);
 });
}
