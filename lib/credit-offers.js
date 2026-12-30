import {parseCents,centsToMoney} from '../crypto.js';
import {eligibility} from './products.js';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const money=centsToMoney;
const fail=(m,s=400)=>{const e=new Error(m);e.public=true;e.status=s;throw e;};
const err=(res,e)=>e.public?res.status(e.status||400).json({error:e.message}):(console.error('credit offer',e.code||e.name),res.status(500).json({error:'No fue posible completar la operación.'}));
const nextMonth=()=>{const d=new Date(),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);};
const addMonths=(date,n)=>{const d=new Date(date+'T12:00:00Z'),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);};
const monthlyPayment=(p,bps,n)=>{const v=Number(p),r=bps/120000;return BigInt(Math.ceil(r?v*r/(1-Math.pow(1+r,-n)):v/n));};

export function registerCreditOffers({app,pool,auth,guardPassword,role,tx,verifyTotp,verifyPolarCode}){
 app.get('/api/credit/assessment',auth,guardPassword,role('client'),async(req,res)=>{try{
  const q=await pool.query("SELECT a.id,a.created_at,COALESCE(sum(p.amount_cents) FILTER(WHERE p.amount_cents>0),0)::text AS inflows,count(DISTINCT p.operation_id)::int AS activity FROM accounts a LEFT JOIN postings p ON p.account_id=a.id WHERE a.customer_id=$1 AND a.status='active' GROUP BY a.id ORDER BY a.created_at LIMIT 1",[req.user.customer_id]);
  if(!q.rows[0])fail('No hay una cuenta activa para evaluar.',409);
  const days=Math.max(0,Math.floor((Date.now()-new Date(q.rows[0].created_at).getTime())/86400000));
  const score=(await eligibility(pool,q.rows[0].id)).score;
  res.json({score,accountAgeDays:days,activityCount:q.rows[0].activity,method:'Modelo interno orientativo; no consulta burós ni sustituye validación documental.'});
 }catch(e){err(res,e);}});
 app.post('/api/staff/credit/:id/underwrite',auth,role('staff'),guardPassword,async(req,res)=>{try{
  const id=String(req.params.id),decision=String(req.body?.decision||''),note=String(req.body?.note||'').trim(),rate=Number(req.body?.annualRateBps??2400);
  if(!UUID.test(id)||!['approved','declined'].includes(decision)||note.length<8||note.length>500||!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))fail('Decisión, observación o autenticación inválida.',422);
  if(decision==='approved'&&(!Number.isInteger(rate)||rate<0||rate>6000))fail('La tasa anual debe estar entre 0% y 60%.',422);
  const result=await tx(async c=>{
   const q=await c.query('SELECT * FROM credit_applications WHERE id=$1 FOR UPDATE',[id]),a=q.rows[0];
   if(!a||a.status!=='pending')fail('Solicitud no disponible para evaluación.',409);
   const termMonths=Number(a.term_months),applicationScore=Number(a.score_at_application);
   if(decision==='approved'&&termMonths===120&&(a.customer_type!=='personal'||applicationScore<9.6||rate!==0))
    fail('Los 120 MSI requieren cliente personal VIP Aurora con score mínimo 9.60 y tasa anual de 0%.',422);
   if(decision==='approved'&&termMonths>60&&termMonths!==120)fail('El plazo solicitado no está permitido.',422);
   if(decision==='declined'){await c.query("UPDATE credit_applications SET status='declined',decided_by=$2,decided_at=now(),decision_reason=$3 WHERE id=$1",[id,req.user.id,note]);await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'credit_application_declined',$2)",[req.user.id,id]);return{id,status:'declined'};}
   if(a.monthly_income_cents==null||a.monthly_expenses_cents==null||!a.employment_type)fail('El solicitante debe completar su información financiera y laboral antes de aprobar.',409);
   const principal=req.body?.approvedAmount?parseCents(req.body.approvedAmount):BigInt(a.requested_cents);
   if(principal<10000n||principal>BigInt(a.requested_cents))fail('El monto aprobado no puede superar el solicitado.',422);
   const income=BigInt(a.monthly_income_cents),expenses=BigInt(a.monthly_expenses_cents),debt=BigInt(a.existing_debt_payment_cents||0),payment=monthlyPayment(principal,rate,Number(a.term_months));
   const ratio=Number((debt+payment)*10000n/income);
   if(income-expenses-debt<=0n||ratio>4500)fail('La capacidad de pago calculada supera el umbral prudencial del 45%. No se puede aprobar este monto.',422);
   const firstDue=nextMonth();
   const agreement=await c.query("INSERT INTO credit_agreements(application_id,customer_id,account_id,principal_cents,outstanding_cents,annual_rate_bps,term_months,installment_cents,approved_by,next_due_date,status) VALUES($1,$2,$3,$4,$4,$5,$6,$7,$8,$9,'approved') RETURNING id",[id,a.customer_id,a.account_id,principal.toString(),rate,a.term_months,payment.toString(),req.user.id,firstDue]);
   let outstanding=principal;
   for(let n=1;n<=Number(a.term_months);n++){const interest=outstanding*BigInt(rate)/120000n;let part=payment>interest?payment-interest:1n;if(part>outstanding)part=outstanding;const total=part+interest;await c.query('INSERT INTO credit_installments(agreement_id,installment_no,due_date,principal_cents,interest_cents,total_cents) VALUES($1,$2,$3,$4,$5,$6)',[agreement.rows[0].id,n,addMonths(firstDue,n-1),part.toString(),interest.toString(),total.toString()]);outstanding-=part;}
   await c.query("UPDATE credit_applications SET status='approved',annual_rate_bps=$2,affordability_ratio_bps=$3,decided_by=$4,decided_at=now(),decision_reason=$5 WHERE id=$1",[id,rate,ratio,req.user.id,note]);
   const offerTitle=termMonths===120?'Oferta VIP Aurora: 120 MSI':'Oferta de crédito Aurora disponible';
   const offerBody=termMonths===120
    ?'Tu oferta VIP fue aprobada por '+money(principal)+' MXN a 120 mensualidades sin intereses de aproximadamente '+money(payment)+' MXN. Acepta la oferta para recibir el depósito.'
    :'Tu oferta de crédito fue aprobada por '+money(principal)+' MXN a '+termMonths+' meses. Pago estimado '+money(payment)+' MXN al mes. Acepta la oferta para recibir el depósito.';
   await c.query(`INSERT INTO customer_notifications(customer_id,notification_type,title,body,severity,required,action_path,reference_key,created_by)
    VALUES($1,'credit_offer',$2,$3,'success',false,'/app?section=credits',$4,$5) ON CONFLICT DO NOTHING`,
    [a.customer_id,offerTitle,offerBody,'credit-offer:'+agreement.rows[0].id,req.user.id]);
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'credit_application_offer_created',$2)",[req.user.id,agreement.rows[0].id]);
   return{id,status:'approved',agreementId:agreement.rows[0].id,principal:money(principal),monthlyPayment:money(payment),annualRate:(rate/100).toFixed(2)+'%',affordabilityRatio:(ratio/100).toFixed(1)+'%',firstDue,termMonths,msi:termMonths===120&&rate===0};
  });res.json(result);
 }catch(e){err(res,e);}});
 app.post('/api/credit/agreements/:id/accept',auth,guardPassword,role('client'),async(req,res)=>{try{
  if(!UUID.test(req.params.id))fail('Oferta de crédito inválida.',422);await verifyPolarCode(pool,req.user.id,String(req.body?.code||''));
  const result=await tx(async c=>{const q=await c.query("SELECT * FROM credit_agreements WHERE id=$1 AND customer_id=$2 FOR UPDATE",[req.params.id,req.user.customer_id]),a=q.rows[0];if(!a||a.status!=='approved')fail('La oferta ya no está disponible.',409);
   const key='loan_disbursement_'+a.id.replaceAll('-',''),exists=await c.query('SELECT id,receipt_reference FROM operations WHERE actor_id=$1 AND idempotency_key=$2',[req.user.id,key]);if(exists.rows[0])return{agreementId:a.id,reference:exists.rows[0].receipt_reference,repeat:true};
   const op=await c.query("INSERT INTO operations(actor_id,operation_type,idempotency_key,amount_cents,description,destination_label) VALUES($1,'loan_disbursement',$2,$3,'Disposición de crédito Aurora',$4) RETURNING id,receipt_reference",[req.user.id,key,a.principal_cents,'crédito:'+a.id]);
   await c.query("INSERT INTO postings(operation_id,account_id,clearing_bucket,amount_cents) VALUES($1,$2,NULL,$3),($1,NULL,'loan_principal',$4)",[op.rows[0].id,a.account_id,a.principal_cents,(-BigInt(a.principal_cents)).toString()]);
   await c.query("UPDATE credit_agreements SET status='active',accepted_at=now(),disbursed_at=now() WHERE id=$1",[a.id]);await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'loan_disbursed',$2)",[req.user.id,a.id]);
   return{agreementId:a.id,reference:op.rows[0].receipt_reference,amount:money(a.principal_cents),repeat:false};});res.json(result);
 }catch(e){err(res,e);}});
 app.post('/api/credit-card/:id/accept',auth,guardPassword,role('client'),async(req,res)=>{try{
  if(!UUID.test(req.params.id))fail('Tarjeta inválida.',422);await verifyPolarCode(pool,req.user.id,String(req.body?.code||''));
  const r=await pool.query("UPDATE virtual_cards vc SET status='active' FROM accounts a JOIN customers c ON c.id=a.customer_id WHERE vc.id=$1 AND vc.account_id=a.id AND a.customer_id=$2 AND c.kind='personal' AND vc.card_type='credit' AND vc.status='frozen' RETURNING vc.id",[req.params.id,req.user.customer_id]);
  if(!r.rows[0])fail('La tarjeta no está disponible para activación.',409);
  await pool.query('UPDATE credit_card_applications SET accepted_at=now() WHERE card_id=$1',[req.params.id]);await pool.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'credit_card_accepted',$2)",[req.user.id,req.params.id]);res.json({ok:true,cardId:req.params.id,status:'active'});
 }catch(e){err(res,e);}});
}
