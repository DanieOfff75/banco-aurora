import crypto from 'node:crypto';
import {sha256,verifyTotp,checkPassword,parseCents,centsToMoney} from '../crypto.js';
import {eligibility,issueCard} from './products.js';
import {resolveCheckoutOrigin} from './checkout-origin.js';

// Virtual cards are intentionally non-Luhn, non-network instruments.
// No raw CVV is stored. A sandbox-only code is derived in memory.
function luhnValid(s){
 let sum=0,twice=false;
 for(let i=s.length-1;i>=0;i--){let n=Number(s[i]);if(twice){n*=2;if(n>9)n-=9;}sum+=n;twice=!twice;}
 return sum%10===0;
}
function newCardNumber(){
 let card='9999';
 for(let i=0;i<12;i++)card+=crypto.randomInt(10);
 if(luhnValid(card))card=card.slice(0,-1)+String((Number(card.at(-1))+1)%10);
 return card;
}
function cardCvc(cardId){
 const key=process.env.SIM_CARD_KEY;
 if(!key||key.length<32)deny('El servicio de validación de tarjetas no está configurado correctamente. Contacta a sucursal.',503);
 const raw=crypto.createHmac('sha256',key).update('AURORA_CVC_V1:'+cardId).digest();
 return String(raw.readUInt32BE(0)%1000).padStart(3,'0');
}
function deny(message,status=400){const e=new Error(message);e.public=true;e.status=status;throw e;}
function parseNonNegativeCents(value){const raw=String(value??'0').trim();return /^0(?:\.0{1,2})?$/.test(raw)?0n:parseCents(raw);}
function errorResponse(res,error){
 if(error.public)return res.status(error.status||400).json({error:error.message});
 console.error('Aurora virtual banking error',error.code||error.name||'error',String(error.message||'').slice(0,240));
 return res.status(500).json({error:'No se pudo completar la solicitud'});
}
function checkoutErrorResponse(res,error){
 if(error.public){
  const message=String(error.message||'No fue posible validar el pago.');
  let detail='La solicitud fue revisada por las validaciones de seguridad de Banco Aurora y no pudo continuar.';
  let nextStep='Verifica el método seleccionado y los datos capturados. Si el problema continúa, consulta con el comercio el estado del enlace antes de volver a intentarlo.';
  if(/titular/i.test(message)){
   detail='El nombre capturado no coincide con el nombre registrado para la tarjeta Aurora.';
   nextStep='Consulta el nombre que aparece en tu expediente y vuelve a capturarlo con nombres y apellidos completos.';
  }else if(/vencid|vencimiento/i.test(message)){
   detail='La fecha de vencimiento no coincide con la tarjeta registrada o la tarjeta virtual ya expiró.';
   nextStep='Revisa el mes y año de vencimiento en los datos de tu tarjeta virtual.';
  }else if(/código de seguridad|CVV/i.test(message)){
   detail='El código de seguridad no coincide con el valor de validación de la tarjeta virtual.';
   nextStep='Consulta nuevamente los datos de la tarjeta desde la banca Aurora. No compartas el CVV por mensajes.';
  }else if(/saldo|línea disponible/i.test(message)){
   detail='El medio de pago no cuenta con saldo o línea disponible suficiente para cubrir el importe solicitado.';
   nextStep='Revisa el saldo o la línea disponible y confirma el importe con el comercio antes de volver a intentar el cobro.';
  }else if(/cuenta Aurora|cuenta activa|varias cuentas/i.test(message)){
   detail='No se pudo identificar una cuenta Aurora activa y única para realizar el pago.';
   nextStep='Verifica que la cuenta esté activa. Si tienes varias cuentas, selecciona la cuenta de origen correcta.';
  }else if(/venció|vencida|ya no admite pagos/i.test(message)){
   detail='El enlace de cobro ya venció o fue utilizado y no puede aceptar otra autorización.';
   nextStep='Solicita al comercio que consulte el estado del cobro y, si corresponde, genere un enlace nuevo.';
  }else if(/tarjeta Aurora|tarjeta no disponible/i.test(message)){
   detail='La tarjeta no está disponible para esta operación. Puede estar inactiva, bloqueada o no pertenecer a un producto virtual Aurora admitido.';
   nextStep='Verifica el estado de tu tarjeta en la banca Aurora. Esta pasarela de entorno cerrado no admite tarjetas físicas de otros bancos.';
  }
  return res.status(error.status||400).json({error:message,detail,nextStep,code:'CHECKOUT_VALIDATION'});
 }
 const reference='AUR-'+crypto.randomUUID().slice(0,8).toUpperCase();
 console.error('Aurora checkout processing failure',reference,error.code||error.name||'error',String(error.message||'').slice(0,240));
 return res.status(500).json({
  error:'No pudimos confirmar la autorización del pago.',
  detail:'La solicitud llegó al motor interno de pagos de Banco Aurora, pero ocurrió un error técnico antes de recibir una confirmación definitiva. No necesitas volver a capturar tus datos todavía.',
  nextStep:'Consulta primero el estado del cobro y los movimientos de tu cuenta. Si el pago sigue sin confirmarse, comunícate con el comercio e indica la referencia de soporte. No compartas contraseñas, CVV ni códigos de autenticación.',
  reference,
  code:'AURORA_CHECKOUT_PROCESSING'
 });
}
const validUuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const validKey=value=>typeof value==='string'&&value.length>=32&&value.length<=256;
function checkoutOrigin(){
 try{return resolveCheckoutOrigin({publicOrigin:process.env.AURORA_PUBLIC_ORIGIN,vercelEnv:process.env.VERCEL_ENV,vercelUrl:process.env.VERCEL_URL});}
 catch{deny('El origen HTTPS del checkout no está configurado correctamente',503);}
}

export function registerVirtualBanking({app,pool,auth,guardPassword,role,tx,move,verifyPolarCode,throttle}){
 async function bearerMerchant(req){
  const token=(req.get('authorization')||'').match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
  if(!token)deny('Credencial de convenio requerida',401);
  const result=await pool.query("SELECT id,merchant_key,display_name,destination_account_id FROM merchant_links WHERE api_key_hash=$1 AND status='active'",[sha256(token)]);
  const link=result.rows[0];if(!link)deny('Convenio no autorizado',403);
  return link;
 }
 app.post('/api/yields/claim',auth,guardPassword,async(req,res)=>{try{
  if(req.user.role!=='client')deny('Solo titulares pueden solicitar rendimientos',403);
  const accountId=String(req.body?.accountId||'');
  if(!validUuid(accountId))deny('Cuenta no válida',422);
  const result=await tx(async c=>{
   const account=await c.query("SELECT a.id,a.status,c.kind AS customer_kind FROM accounts a JOIN customers c ON c.id=a.customer_id WHERE a.id=$1 AND a.customer_id=$2 FOR UPDATE OF a",[accountId,req.user.customer_id]);
   if(!account.rows[0]||account.rows[0].status!=='active')deny('Cuenta no autorizada',403);
   if(account.rows[0].customer_kind!=='personal')deny('Los clientes Business no pueden utilizar productos de tarjeta ni rendimientos vinculados a tarjetas.',403);
   const product=await c.query(`SELECT cp.annual_yield_bps,cp.min_balance_cents
     FROM virtual_cards vc JOIN card_products cp ON cp.code=vc.product_code
     WHERE vc.account_id=$1 AND vc.status='active' ORDER BY cp.annual_yield_bps DESC LIMIT 1`,[accountId]);
   const p=product.rows[0];
   if(!p||p.annual_yield_bps===0)deny('Tu tarjeta no tiene rendimiento diario',409);
   const today=(await c.query('SELECT CURRENT_DATE::text AS day')).rows[0].day;
   const old=await c.query('SELECT rewarded_cents::text FROM virtual_account_yields WHERE account_id=$1 AND yield_date=$2',[accountId,today]);
   if(old.rows.length)return {repeat:true,reward:centsToMoney(old.rows[0].rewarded_cents)};
   const total=await c.query('SELECT COALESCE(sum(amount_cents),0)::text balance FROM postings WHERE account_id=$1',[accountId]);
   const balance=BigInt(total.rows[0].balance);
   const amount=balance<BigInt(p.min_balance_cents)?0n:balance*BigInt(p.annual_yield_bps)/(365n*10000n);
   const reward=amount>100000n?100000n:amount;
   let operationId=null;
   if(reward>0n){
    const op=await c.query("INSERT INTO operations(actor_id,operation_type,idempotency_key,amount_cents,description,destination_label) VALUES($1,'yield',$2,$3,'Rendimiento Aurora · simulación','$YIELD') RETURNING id",[
     req.user.id,'yield_'+today+'_'+accountId,reward.toString()]);
    operationId=op.rows[0].id;
    await c.query('INSERT INTO postings(operation_id,account_id,amount_cents) VALUES($1,$2,$3)',[operationId,accountId,reward.toString()]);
    await c.query("INSERT INTO postings(operation_id,clearing_bucket,amount_cents) VALUES($1,'yield_sim',$2)",[operationId,(-reward).toString()]);
   }
   await c.query('INSERT INTO virtual_account_yields(account_id,yield_date,reward_operation_id,rewarded_cents) VALUES($1,$2,$3,$4)',[
     accountId,today,operationId,reward.toString()]);
   return {repeat:false,reward:centsToMoney(reward)};
  });
  res.json(result);
 }catch(e){errorResponse(res,e);}});
 app.get('/api/staff/card-eligibility',auth,role('staff'),guardPassword,async(req,res)=>{try{
   const accountNo=String(req.query?.accountNo||'').trim();
   if(!/^[0-9]{12,18}$/.test(accountNo))deny('Introduce un número de cuenta válido',422);
   const a=await pool.query("SELECT id FROM accounts WHERE account_no=$1 OR branch_account_no=$1 OR interbank_demo_id=$1",[accountNo]);
   if(!a.rows.length)deny('Cuenta no encontrada',404);
   const result=await eligibility(pool,a.rows[0].id);
   res.json(result);
  }catch(e){errorResponse(res,e);}});
 app.get('/api/card-products',auth,guardPassword,async(req,res)=>{try{
  if(req.user.role==='staff'){
   const rows=(await pool.query(`SELECT code,display_name,description,min_score,min_balance_cents::text,min_age_days,cashback_bps,annual_yield_bps FROM card_products WHERE is_active=true AND card_type='debit' ORDER BY sort_order`)).rows;
   return res.json({products:rows,summary:'Para cuentas nuevas, Aurora Esencial está disponible inmediatamente. Las demás requieren historial.'});
  }
  const account=await pool.query('SELECT id FROM accounts WHERE customer_id=$1 ORDER BY created_at LIMIT 1',[req.user.customer_id]);
  res.json((await eligibility(pool,account.rows[0]?.id))||{products:[],score:'5.00'});
 }catch(e){errorResponse(res,e);}});
 app.get('/api/credit/applications',auth,guardPassword,async(req,res)=>{try{
  const q=req.user.role==='staff'
  ?'SELECT ca.id,ca.requested_cents::text,ca.term_months,ca.status,ca.score_at_application,ca.customer_type,ca.monthly_income_cents::text,ca.monthly_expenses_cents::text,ca.existing_debt_payment_cents::text,ca.employment_type,ca.employment_months,ca.credit_purpose,ca.affordability_ratio_bps,ca.decision_reason,ca.created_at,c.legal_name FROM credit_applications ca JOIN customers c ON c.id=ca.customer_id ORDER BY ca.created_at DESC LIMIT 100'
  :'SELECT ca.id,ca.requested_cents::text,ca.term_months,ca.status,ca.score_at_application,ca.customer_type,ca.monthly_income_cents::text,ca.monthly_expenses_cents::text,ca.existing_debt_payment_cents::text,ca.employment_type,ca.employment_months,ca.credit_purpose,ca.affordability_ratio_bps,ca.decision_reason,ca.created_at FROM credit_applications ca WHERE ca.customer_id=$1 ORDER BY ca.created_at DESC LIMIT 50';
  const v=await pool.query(q,req.user.role==='staff'?[]:[req.user.customer_id]);
  res.json(v.rows.map(x=>({...x,requested:centsToMoney(x.requested_cents)})));
 }catch(e){errorResponse(res,e);}});
 app.post('/api/credit/applications',auth,guardPassword,async(req,res)=>{try{
  if(req.user.role!=='client')deny('Solicitud reservada para clientes',403);
  const amount=parseCents(req.body?.amount),months=Number(req.body?.months);
  const income=parseCents(req.body?.monthlyIncome),expenses=parseNonNegativeCents(req.body?.monthlyExpenses),debt=parseNonNegativeCents(req.body?.existingDebt);
  const employment=String(req.body?.employmentType||''),employmentMonths=Number(req.body?.employmentMonths),purpose=String(req.body?.purpose||'').trim();
  if(amount<10000n||amount>100000000000n||![3,6,12,18,24,36,48,60,120].includes(months)||income<=0n||expenses<0n||debt<0n||
    !['salaried','self_employed','business_owner','student','retired','other'].includes(employment)||!Number.isInteger(employmentMonths)||employmentMonths<0||employmentMonths>720||purpose.length<8||purpose.length>500)deny('Completa todos los datos financieros y laborales para evaluar tu capacidad de pago.',422);
  const a=await pool.query("SELECT a.id,a.created_at,c.kind FROM accounts a JOIN customers c ON c.id=a.customer_id WHERE a.customer_id=$1 AND a.status='active' ORDER BY a.created_at LIMIT 1",[req.user.customer_id]);
  if(!a.rows.length)deny('Cuenta inactiva',409);
  const ent=await eligibility(pool,a.rows[0].id);
  const capacity=income-expenses-debt;if(capacity<=0n)deny('Los ingresos declarados no cubren tus gastos y compromisos actuales.',422);
  const isPersonal=a.rows[0].kind==='personal';
  const rate=months===120?0:2400,principal=Number(amount),r=rate/120000;
  const estimate=BigInt(Math.ceil(r?principal*r/(1-Math.pow(1+r,-months)):principal/months));
  const ratio=Number((debt+estimate)*10000n/income);
  if(ratio>10000)deny('La cuota estimada y los compromisos actuales superan tus ingresos mensuales.',422);
  const score=Number(Number(ent.score).toFixed(2));
  if(months===120&&(!isPersonal||score<9.6))deny('Los 120 MSI están reservados para clientes personales VIP Aurora con score mínimo de 9.60.',422);
  const max=isPersonal?300000000n:(capacity*24n>100000000000n?100000000000n:capacity*24n);
  if(amount>max)deny(isPersonal?'Supera el máximo personal disponible para esta solicitud.':'El monto supera la capacidad de financiamiento empresarial estimada con tu flujo libre.',422);
  const existing=await pool.query("SELECT id FROM credit_applications WHERE customer_id=$1 AND status='pending' LIMIT 1",[req.user.customer_id]);
  if(existing.rows.length)deny('Ya tienes una solicitud en revisión',409);
  const result=await pool.query('INSERT INTO credit_applications(account_id,customer_id,requested_cents,term_months,customer_type,score_at_application,monthly_income_cents,monthly_expenses_cents,existing_debt_payment_cents,employment_type,employment_months,credit_purpose,affordability_ratio_bps) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id,status,customer_type,requested_cents,term_months',[a.rows[0].id,req.user.customer_id,amount.toString(),months,a.rows[0].kind,score.toFixed(2),income.toString(),expenses.toString(),debt.toString(),employment,employmentMonths,purpose,ratio]);
  res.status(201).json({...result.rows[0],requested:centsToMoney(result.rows[0].requested_cents),score:score.toFixed(2),estimatedMonthlyPayment:centsToMoney(estimate),estimatedPaymentRatio:(ratio/100).toFixed(1)+'%',capacity:centsToMoney(capacity),msiEligible:months===120,note:'Estimación preliminar; la decisión requiere revisión humana y validación documental.'});
 }catch(e){errorResponse(res,e);}});
 app.post('/api/staff/credit/:id/decision',auth,role('staff'),guardPassword,async(req,res)=>{try{
  if(!validUuid(req.params.id)||!['approved','declined'].includes(req.body?.decision))deny('Decisión no válida',422);
  if(req.body?.decision==='approved')deny('Las aprobaciones requieren análisis de capacidad de pago y formalización de oferta.',409);
  if(!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))deny('Autenticador de sucursal requerido',403);
  const r=await pool.query("UPDATE credit_applications SET status=$1,decided_by=$2,decided_at=now(),note=$3 WHERE id=$4 AND status='pending' RETURNING id,status",
    [req.body.decision,req.user.id,String(req.body.note||'').slice(0,240),req.params.id]);
  if(!r.rows.length)deny('Solicitud no disponible',409);
  await pool.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'credit_application_decision',$2)",[req.user.id,r.rows[0].id]);
  res.json({...r.rows[0],note:'Decisión registrada; no se generan fondos ni deuda hasta configurar desembolso y plan de pagos.'});
 }catch(e){errorResponse(res,e);}});
 app.get('/api/cards',auth,guardPassword,async(req,res)=>{try{
  const r=await pool.query(`SELECT vc.id,RIGHT(vc.card_number,4) AS last4,vc.expires_month,vc.expires_year,vc.status,vc.card_type,vc.credit_limit_cents::text,vc.billing_cycle_day,vc.payment_due_day,vc.annual_interest_bps,
    COALESCE((SELECT sum(t.amount_cents) FROM credit_card_transactions t WHERE t.card_id=vc.id),0)::text AS credit_balance_cents,
    a.branch_account_no,a.kind,c.legal_name,vc.product_code,cp.display_name AS product_name,cp.description AS product_description,cp.cashback_bps,cp.annual_yield_bps
    FROM virtual_cards vc JOIN accounts a ON a.id=vc.account_id JOIN customers c ON c.id=a.customer_id JOIN card_products cp ON cp.code=vc.product_code
    WHERE ($1::boolean OR (a.customer_id=$2 AND c.kind='personal')) ORDER BY vc.created_at DESC LIMIT 100`,
    [req.user.role==='staff',req.user.customer_id||null]);
  res.json(r.rows);
 }catch(e){errorResponse(res,e);}});
 app.patch('/api/cards/:id/status',auth,guardPassword,role('client'),async(req,res)=>{try{
  if(!validUuid(req.params.id))deny('Tarjeta inválida',422);
  const status=String(req.body?.status||'');if(!['active','frozen'].includes(status))deny('Estado de tarjeta no permitido',422);
  if(status==='active'&&!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))deny('Para desbloquear la tarjeta confirma tu identidad con el autenticador de seis dígitos',403);
  const result=await tx(async c=>{
   const found=await c.query('SELECT vc.id,vc.status FROM virtual_cards vc JOIN accounts a ON a.id=vc.account_id JOIN customers c ON c.id=a.customer_id WHERE vc.id=$1 AND a.customer_id=$2 AND c.kind=\'personal\' FOR UPDATE OF vc',[req.params.id,req.user.customer_id]);
   const card=found.rows[0];if(!card)deny('Tarjeta no encontrada en tu expediente',404);
   if(!['active','frozen'].includes(card.status))deny('Esta tarjeta no puede cambiar de estado',409);
   if(card.status===status)return {id:card.id,status};
   await c.query('UPDATE virtual_cards SET status=$2 WHERE id=$1',[card.id,status]);
   await c.query('INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,$2,$3)',[req.user.id,status==='frozen'?'customer_card_frozen':'customer_card_unfrozen',card.id]);
   return {id:card.id,status};
  });res.setHeader('Cache-Control','no-store');res.json(result);
 }catch(e){errorResponse(res,e);}});
 app.get('/api/staff/cards/eligibility',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const accountNo=String(req.query?.accountNo||'').trim();if(accountNo.length<8||accountNo.length>32)deny('Captura un número de cuenta válido',422);
 const found=await pool.query(`SELECT a.id,a.account_no,a.branch_account_no,a.kind,a.status,c.legal_name,c.kind AS customer_kind FROM accounts a JOIN customers c ON c.id=a.customer_id WHERE (a.account_no=$1 OR a.branch_account_no=$1) LIMIT 1`,[accountNo]);
 const account=found.rows[0];if(!account)deny('No se encontró la cuenta',404);
 const [eligible,existing]=await Promise.all([eligibility(pool,account.id),pool.query(`SELECT vc.id,vc.product_code,cp.display_name,cp.description,cp.cashback_bps,cp.annual_yield_bps,vc.status,vc.created_at FROM virtual_cards vc JOIN card_products cp ON cp.code=vc.product_code WHERE vc.account_id=$1 ORDER BY vc.created_at DESC`,[account.id])]);
 const active=new Set(existing.rows.filter(x=>x.status==='active').map(x=>x.product_code));
 const products=(eligible?.products||[]).map(x=>active.has(x.code)?{...x,eligible:false,reasons:[...x.reasons,'Ya tiene una tarjeta activa de este producto. Contrata otro producto para conservar ambas tarjetas.']}:x);
 res.setHeader('Cache-Control','no-store');res.json({account:{id:account.id,number:account.branch_account_no,kind:account.kind,status:account.status,holder:account.legal_name,customerKind:account.customer_kind},score:eligible?.score??0,products,existingCards:existing.rows});
 }catch(e){errorResponse(res,e);}});
 app.post('/api/staff/cards',auth,role('staff'),guardPassword,async(req,res)=>{try{
  if(!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))deny('Verificación de sucursal requerida',403);
  const account=String(req.body?.accountNo||'');
  const result=await tx(async c=>{
   const r=await c.query("SELECT id FROM accounts WHERE (account_no=$1 OR branch_account_no=$1) AND status='active' FOR UPDATE",[account]);
   if(!r.rows[0])deny('Cuenta no disponible',404);
   return issueCard(c,{accountId:r.rows[0].id,productCode:req.body?.productCode||'base',actorId:req.user.id});
  });
  res.status(201).json(result);
 }catch(e){errorResponse(res,e);}});
 app.post('/api/cards/:id/reveal',auth,guardPassword,async(req,res)=>{try{
  if(!validUuid(req.params.id))deny('Tarjeta inválida');
  const factor=String(req.body?.code||'');
  if(req.user.polar_pin_hash)await verifyPolarCode(pool,req.user.id,factor);
  else if(!verifyTotp(req.user.totp_secret,factor))deny('Código de autenticador incorrecto',403);
  const r=await pool.query(`SELECT vc.id,vc.card_number,vc.expires_month,vc.expires_year,vc.status,c.legal_name AS holder FROM virtual_cards vc JOIN accounts a ON a.id=vc.account_id JOIN customers c ON c.id=a.customer_id WHERE vc.id=$1 AND a.customer_id=$2 AND c.kind='personal'`,[req.params.id,req.user.customer_id]);
  const card=r.rows[0];if(!card||card.status!=='active')deny('Tarjeta no disponible',404);
  res.setHeader('Cache-Control','no-store');
  res.json({number:card.card_number,holder:card.holder,expiresMonth:card.expires_month,expiresYear:card.expires_year,cvc:cardCvc(card.id),simulationOnly:true});
 }catch(e){errorResponse(res,e);}});

 async function businessPortalContext(req,accountId){
  if(req.user.role!=='client'||!req.user.customer_id)deny('Solo clientes Business pueden acceder a este servicio.',403);
  const values=accountId?[req.user.customer_id,accountId]:[req.user.customer_id];
  const q=await pool.query(`SELECT c.id customer_id,c.kind,c.legal_name,c.contact_email,a.id account_id,a.branch_account_no,a.currency,a.status account_status
   FROM customers c JOIN accounts a ON a.customer_id=c.id
   WHERE c.id=$1 AND c.kind='business' AND a.kind='business' ${accountId?'AND a.id=$2':''}
   ORDER BY a.created_at ASC LIMIT 1`,values);
  const row=q.rows[0];if(!row||row.account_status!=='active')deny('No se encontró una cuenta empresarial activa para este expediente.',404);
  return row;
 }
 app.get('/api/business/gateway',auth,role('client'),guardPassword,async(req,res)=>{try{
  const account=await businessPortalContext(req,req.query.accountId||null);
  const [request,merchant]=await Promise.all([
   pool.query(`SELECT id,status,business_activity,website_url,estimated_monthly_volume::text,average_ticket::text,expected_monthly_transactions,requested_at,review_note
    FROM merchant_service_requests WHERE account_id=$1 ORDER BY requested_at DESC LIMIT 1`,[account.account_id]),
   pool.query(`SELECT id,merchant_key,display_name,status FROM merchant_links WHERE destination_account_id=$1 AND status='active' ORDER BY created_at DESC LIMIT 1`,[account.account_id])
  ]);
  const activeMerchant=merchant.rows[0]||null;
  const supplied=String(req.query.agreementNo||'').trim().toUpperCase();
  if(!activeMerchant||!supplied||supplied!==activeMerchant.merchant_key){
   res.setHeader('Cache-Control','no-store');
   return res.json({account,request:request.rows[0]||null,contract:activeMerchant?{required:true,displayName:activeMerchant.display_name}:null,requiresAgreementNumber:!!activeMerchant,offer:{paymentMethods:['Tarjeta virtual Aurora','Cuenta Aurora'],linkExpiryMinutes:30,features:['Enlaces de pago seguros','Código QR por enlace','Consulta de pagos y movimientos','Conciliación con la cuenta empresarial'] }});
  }
  const [balance,intents,movements,totals]=await Promise.all([
   pool.query('SELECT COALESCE(sum(p.amount_cents),0)::text balance_cents FROM postings p WHERE p.account_id=$1',[account.account_id]),
   pool.query(`SELECT p.id,p.external_charge_ref,p.amount_cents::text,p.state,p.created_at,p.expires_at,o.receipt_reference,o.created_at paid_at
    FROM payment_intents p LEFT JOIN operations o ON o.id=p.operation_id
    WHERE p.merchant_link_id=$1 ORDER BY p.created_at DESC LIMIT 100`,[activeMerchant.id]),
   pool.query(`SELECT o.id,o.receipt_reference,o.operation_type,o.description,p.amount_cents::text,o.created_at
    FROM operations o JOIN postings p ON p.operation_id=o.id
    WHERE p.account_id=$1 ORDER BY o.created_at DESC LIMIT 100`,[account.account_id]),
   pool.query(`SELECT COALESCE(sum(amount_cents),0)::text collected_cents,count(*)::int paid_count
    FROM payment_intents WHERE merchant_link_id=$1 AND state='authorized'`,[activeMerchant.id])
  ]);
  res.setHeader('Cache-Control','no-store');
  res.json({account,contract:{required:false,merchantKey:activeMerchant.merchant_key,displayName:activeMerchant.display_name},balance:centsToMoney(balance.rows[0].balance_cents),collected:centsToMoney(totals.rows[0].collected_cents),paidCount:totals.rows[0].paid_count,intents:intents.rows.map(x=>({...x,amount:centsToMoney(x.amount_cents)})),movements:movements.rows.map(x=>({...x,amount:centsToMoney(x.amount_cents)})),charts:{intents:intents.rows.filter(x=>x.state==='authorized').map(x=>({date:x.paid_at||x.created_at,amount:centsToMoney(x.amount_cents)}))}});
 }catch(e){errorResponse(res,e);}});
 app.post('/api/business/gateway/request',auth,role('client'),guardPassword,async(req,res)=>{try{
  const account=await businessPortalContext(req,req.body?.accountId||null);
  const activity=String(req.body?.businessActivity||'').trim(),description=String(req.body?.description||'').trim();
  const website=String(req.body?.website||'').trim()||null,volume=Number(req.body?.monthlyVolume||0),average=Number(req.body?.averageTicket||0),transactions=Number(req.body?.monthlyTransactions||0);
  if(activity.length<3||description.length<20||description.length>2000||!Number.isFinite(volume)||volume<0||!Number.isFinite(average)||average<0||!Number.isInteger(transactions)||transactions<0)deny('Completa correctamente la actividad, descripción y estimaciones de operación.');
  if(website&&(!/^https:\/\//i.test(website)||website.length>250))deny('El sitio web debe iniciar con https://');
  const existing=await pool.query("SELECT id FROM merchant_links WHERE destination_account_id=$1 AND status='active' LIMIT 1",[account.account_id]);
  if(existing.rows[0])deny('Esta cuenta ya tiene un convenio activo. Ingresa su número de convenio para abrir el panel.',409);
  const open=await pool.query("SELECT id FROM merchant_service_requests WHERE account_id=$1 AND status IN ('pending','in_review') LIMIT 1",[account.account_id]);
  if(open.rows[0])deny('Ya existe una solicitud pendiente de revisión para esta cuenta.',409);
  const result=await pool.query(`INSERT INTO merchant_service_requests(customer_id,account_id,business_activity,website_url,estimated_monthly_volume,average_ticket,expected_monthly_transactions,business_description)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,status,requested_at`,[account.customer_id,account.account_id,activity,website,volume.toFixed(2),average.toFixed(2),transactions,description]);
  await pool.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'merchant_service_request',$2)",[req.user.id,result.rows[0].id]);
  res.setHeader('Cache-Control','no-store');res.status(201).json({ok:true,request:result.rows[0]});
 }catch(e){errorResponse(res,e);}});
 app.post('/api/business/gateway/intents',auth,role('client'),guardPassword,async(req,res)=>{try{
  const account=await businessPortalContext(req,req.body?.accountId||null);
  const key=String(req.body?.agreementNo||'').trim().toUpperCase();
  const amount=parseCents(req.body?.amount);
  if(amount<=0n)deny('El importe debe ser mayor a cero.');
  const m=await pool.query("SELECT id,merchant_key FROM merchant_links WHERE destination_account_id=$1 AND status='active' LIMIT 1",[account.account_id]);
  if(!m.rows[0]||m.rows[0].merchant_key!==key)deny('Número de convenio incorrecto o no autorizado.',403);
  const externalRef='BUS-'+crypto.randomUUID().toUpperCase();
  const created=await pool.query(`INSERT INTO payment_intents(merchant_link_id,external_charge_ref,amount_cents)
   VALUES($1,$2,$3) RETURNING id,amount_cents::text,state,expires_at`,[m.rows[0].id,externalRef,amount.toString()]);
  const row=created.rows[0];res.setHeader('Cache-Control','no-store');
  res.status(201).json({intentId:row.id,amount:centsToMoney(row.amount_cents),state:row.state,expiresAt:row.expires_at,checkoutUrl:`${checkoutOrigin()}/checkout/${row.id}`});
 }catch(e){errorResponse(res,e);}});


 app.post('/api/staff/merchant-service-requests',auth,role('staff'),guardPassword,async(req,res)=>{try{
  if(!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))deny('Código de sucursal incorrecto',403);
  const customerNo=String(req.body?.customerNo||'').trim(),accountNo=String(req.body?.accountNo||'').trim();
  const activity=String(req.body?.businessActivity||'').trim(),description=String(req.body?.description||'').trim(),website=String(req.body?.website||'').trim()||null;
  const volume=Number(req.body?.monthlyVolume||0),average=Number(req.body?.averageTicket||0),transactions=Number(req.body?.monthlyTransactions||0);
  if(customerNo.length<6||customerNo.length>24||accountNo.length<6||accountNo.length>30||activity.length<3||description.length<20||description.length>2000||!Number.isFinite(volume)||volume<0||!Number.isFinite(average)||average<0||!Number.isInteger(transactions)||transactions<0)deny('Completa los datos del negocio y sus estimaciones.');
  if(website&&(!/^https:\/\//i.test(website)||website.length>250))deny('El sitio web debe iniciar con https://');
  const account=await pool.query(`SELECT c.id customer_id,a.id account_id FROM customers c JOIN accounts a ON a.customer_id=c.id WHERE c.customer_no=$1 AND a.branch_account_no=$2 AND c.kind='business' AND a.kind='business' AND a.status='active' LIMIT 1`,[customerNo,accountNo]);
  if(!account.rows[0])deny('No se encontró esa cuenta empresarial activa para el número de cliente indicado.',404);
  const active=await pool.query("SELECT id FROM merchant_links WHERE destination_account_id=$1 AND status='active' LIMIT 1",[account.rows[0].account_id]);
  if(active.rows[0])deny('Esta cuenta ya tiene un convenio activo.',409);
  const open=await pool.query("SELECT id FROM merchant_service_requests WHERE account_id=$1 AND status IN ('pending','in_review') LIMIT 1",[account.rows[0].account_id]);
  if(open.rows[0])deny('Ya existe una solicitud abierta para esta cuenta.',409);
  const created=await pool.query(`INSERT INTO merchant_service_requests(customer_id,account_id,business_activity,website_url,estimated_monthly_volume,average_ticket,expected_monthly_transactions,business_description,request_source)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,'branch') RETURNING id,status,requested_at`,[account.rows[0].customer_id,account.rows[0].account_id,activity,website,volume.toFixed(2),average.toFixed(2),transactions,description]);
  await pool.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'branch_create_merchant_service_request',$2)",[req.user.id,created.rows[0].id]);
  res.status(201).json({ok:true,request:created.rows[0]});
 }catch(e){errorResponse(res,e);}});
 app.get('/api/staff/merchant-service-requests',auth,role('staff'),guardPassword,async(req,res)=>{try{
  const r=await pool.query(`SELECT r.id,r.business_activity,r.website_url,r.estimated_monthly_volume::text,r.average_ticket::text,r.expected_monthly_transactions,r.business_description,r.request_source,r.status,r.requested_at,c.legal_name,c.tax_id,c.contact_email,c.customer_no,a.branch_account_no
   FROM merchant_service_requests r JOIN customers c ON c.id=r.customer_id JOIN accounts a ON a.id=r.account_id
   WHERE r.status IN ('pending','in_review') ORDER BY r.requested_at ASC LIMIT 100`);
  res.setHeader('Cache-Control','no-store');res.json(r.rows);
 }catch(e){errorResponse(res,e);}});
 app.post('/api/staff/merchant-service-requests/:id/resolve',auth,role('staff'),guardPassword,async(req,res)=>{try{
  if(!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))deny('Código de sucursal incorrecto',403);
  const id=String(req.params.id||''),decision=String(req.body?.decision||''),note=String(req.body?.note||'').trim().slice(0,1000);
  if(!validUuid(id)||!['approve','reject'].includes(decision))deny('Resolución de solicitud inválida.');
  if(decision==='reject'&&note.length<8)deny('Explica el motivo de rechazo (mínimo 8 caracteres).');
  const result=await tx(async c=>{
   const q=await c.query('SELECT * FROM merchant_service_requests WHERE id=$1 FOR UPDATE',[id]);const request=q.rows[0];
   if(!request||!['pending','in_review'].includes(request.status))deny('La solicitud ya fue resuelta o no existe.',409);
   if(decision==='reject'){
    const updated=await c.query(`UPDATE merchant_service_requests SET status='rejected',reviewed_at=now(),reviewed_by=$2,review_note=$3,updated_at=now() WHERE id=$1 RETURNING id,status`,[id,req.user.id,note]);
    await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'reject_merchant_service_request',$2)",[req.user.id,id]);
    return {request:updated.rows[0]};
   }
   const key=String(req.body?.merchantKey||'').trim().toUpperCase(),displayName=String(req.body?.displayName||'').trim();
   const signedBy=String(req.body?.signedBy||'').trim(),signerPosition=String(req.body?.signerPosition||'').trim();
   if(!/^[A-Z0-9_-]{4,50}$/.test(key)||displayName.length<8||displayName.length>160)deny('Indica un número de convenio válido y la razón social visible.');
   if(req.body?.acceptedTerms!==true||signedBy.length<5||signedBy.length>160||signerPosition.length<2||signerPosition.length>120)deny('Para activar el convenio, registra al representante que firmó y confirma la aceptación presencial de todas las cláusulas.',422);
   const contractVersion='AURORA-MERCHANT-2026.12';
   const contractTerms='Aurora habilita cobros mediante enlaces temporales de 30 minutos y QR. Los pagos autorizados se abonan a la cuenta empresarial beneficiaria identificada en este convenio. El comercio es responsable de la legitimidad de sus cobros, la exactitud de importes y la atención a sus clientes. Las comisiones, límites, plazos de liquidación, contracargos y obligaciones operativas se rigen por las condiciones particulares informadas y aceptadas en sucursal. La pasarela pertenece a Banco Aurora; socios comerciales no administran solicitudes ni convenios.';
   const contractTermsHash=crypto.createHash('sha256').update(contractVersion+'|'+contractTerms).digest('hex');
   const account=await c.query("SELECT id FROM accounts WHERE id=$1 AND customer_id=$2 AND kind='business' AND status='active' FOR UPDATE",[request.account_id,request.customer_id]);
   if(!account.rows[0])deny('La cuenta empresarial ya no está disponible.',409);
   const exists=await c.query("SELECT id FROM merchant_links WHERE merchant_key=$1 OR destination_account_id=$2 LIMIT 1",[key,request.account_id]);
   if(exists.rows[0])deny('El número de convenio o la cuenta ya están vinculados.',409);
   const token=crypto.randomBytes(32).toString('hex');
   const link=await c.query("INSERT INTO merchant_links(merchant_key,display_name,destination_account_id,status,api_key_hash) VALUES($1,$2,$3,'active',$4) RETURNING id,merchant_key",[key,displayName,request.account_id,sha256(token)]);
   const updated=await c.query(`UPDATE merchant_service_requests SET status='approved',reviewed_at=now(),reviewed_by=$2,review_note=$3,merchant_link_id=$4,contract_signed_by=$5,contract_signer_position=$6,contract_signed_at=now(),contract_version=$7,contract_terms_hash=$8,updated_at=now() WHERE id=$1 RETURNING id,status,contract_signed_at,contract_version`,[id,req.user.id,note||'Convenio formalizado en sucursal.',link.rows[0].id,signedBy,signerPosition,contractVersion,contractTermsHash]);
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'approve_merchant_service_request',$2)",[req.user.id,id]);
   return {request:updated.rows[0],merchant:link.rows[0],apiKey:token};
  });
  res.setHeader('Cache-Control','no-store');res.json({...result,warning:result.apiKey?'La clave de API solo se muestra una vez.':'Solicitud resuelta.'});
 }catch(e){errorResponse(res,e);}});

 app.post('/api/staff/merchants',auth,role('staff'),guardPassword,async(req,res)=>{try{
  if(!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))deny('Código de sucursal incorrecto',403);
  const account=String(req.body?.accountNo||''),key=String(req.body?.merchantKey||''),name=String(req.body?.displayName||'').trim();
  if(!/^[A-Z0-9_-]{4,50}$/.test(key)||name.length<8||name.length>160)deny('Datos de convenio inválidos');
  const token=crypto.randomBytes(32).toString('hex');
  const result=await tx(async c=>{
   const a=await c.query("SELECT id FROM accounts WHERE account_no=$1 OR branch_account_no=$1",[account]);
   if(!a.rows[0])deny('Cuenta destino inexistente',404);
   const r=await c.query("INSERT INTO merchant_links(merchant_key,display_name,destination_account_id,status,api_key_hash) VALUES($1,$2,$3,'active',$4) RETURNING id,merchant_key",[
     key,name,a.rows[0].id,sha256(token)]);
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'create_merchant_link',$2)",[req.user.id,r.rows[0].id]);
   return r.rows[0];
  });
  res.setHeader('Cache-Control','no-store');
  res.status(201).json({...result,apiKey:token,warning:'Guarda la clave en un gestor seguro: no vuelve a mostrarse.'});
 }catch(e){errorResponse(res,e);}});
 app.get('/api/merchant/received/:reference',async(req,res)=>{try{
  const merchant=await bearerMerchant(req);
  const ref=String(req.params.reference||'').trim().toUpperCase();
  if(!/^AU-[A-F0-9]{32}$/.test(ref))deny('Referencia bancaria inválida',400);
  const r=await pool.query(`SELECT o.id,o.receipt_reference,o.operation_type,o.created_at,
    COALESCE(sum(p.amount_cents),0)::text AS received_cents
   FROM operations o JOIN postings p ON p.operation_id=o.id
   WHERE upper(o.receipt_reference)=$1 AND p.account_id=$2 AND p.amount_cents>0
   GROUP BY o.id`,[ref,merchant.destination_account_id]);
  const v=r.rows[0];
  if(!v)deny('No existe un abono confirmado a la cuenta del convenio',404);
  if(BigInt(v.received_cents)<=0n)deny('Sin abono reconocido',409);
  res.setHeader('Cache-Control','no-store');
  const reg=await pool.query('SELECT 1 FROM institutional_cash_deposits WHERE operation_id=$1 AND merchant_link_id=$2',[v.id,merchant.id]);
  res.json({reference:v.receipt_reference,operationId:v.id,type:v.operation_type,
    amount:centsToMoney(v.received_cents),currency:'MXN',state:'received',receivedAt:v.created_at,
    institutionalCashDeposit:reg.rows.length===1});
 }catch(e){errorResponse(res,e);}});
 app.get('/api/merchant/account-status',async(req,res)=>{try{
  const merchant=await bearerMerchant(req);
  const r=await pool.query(`SELECT a.id,a.branch_account_no,a.currency,a.status,
    COALESCE(sum(p.amount_cents),0)::text AS balance_cents
   FROM accounts a LEFT JOIN postings p ON p.account_id=a.id
   WHERE a.id=$1 GROUP BY a.id`,[merchant.destination_account_id]);
  const a=r.rows[0];if(!a)deny('Cuenta institucional no encontrada',404);
  res.setHeader('Cache-Control','no-store');
  res.json({merchantKey:merchant.merchant_key,accountEnding:a.branch_account_no.slice(-4),
    balance:centsToMoney(a.balance_cents),currency:a.currency,status:a.status});
 }catch(e){errorResponse(res,e);}});
 app.post('/api/merchant/intents',async(req,res)=>{try{
  const m=await bearerMerchant(req);
  const ref=String(req.body?.externalChargeRef||'').trim();
  if(!/^[A-Za-z0-9_.:-]{6,100}$/.test(ref))deny('Referencia escolar inválida');
  const amount=parseCents(req.body?.amount);
  const result=await pool.query(`INSERT INTO payment_intents(merchant_link_id,external_charge_ref,amount_cents)
    VALUES($1,$2,$3) ON CONFLICT(merchant_link_id,external_charge_ref) DO UPDATE
    SET state=CASE WHEN payment_intents.state IN ('declined','cancelled')
          OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
         THEN 'created' ELSE payment_intents.state END,
        expires_at=CASE WHEN payment_intents.state IN ('declined','cancelled')
          OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
         THEN now()+interval '30 minutes' ELSE payment_intents.expires_at END,
        operation_id=CASE WHEN payment_intents.state IN ('declined','cancelled')
          OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
         THEN NULL ELSE payment_intents.operation_id END,
        payment_method=CASE WHEN payment_intents.state IN ('declined','cancelled')
          OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
         THEN NULL ELSE payment_intents.payment_method END,
        card_last4=CASE WHEN payment_intents.state IN ('declined','cancelled')
          OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
         THEN NULL ELSE payment_intents.card_last4 END,
        card_id=CASE WHEN payment_intents.state IN ('declined','cancelled')
          OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
         THEN NULL ELSE payment_intents.card_id END,
        decline_reason=CASE WHEN payment_intents.state IN ('declined','cancelled')
          OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
         THEN NULL ELSE payment_intents.decline_reason END,
        updated_at=CASE WHEN payment_intents.state IN ('declined','cancelled')
          OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
         THEN now() ELSE payment_intents.updated_at END
    WHERE payment_intents.amount_cents=EXCLUDED.amount_cents
    RETURNING id,amount_cents::text,state,external_charge_ref`,[m.id,ref,amount.toString()]);
  const intent=result.rows[0];
  if(!intent)deny('La referencia ya existe con un importe distinto; no se modificó el cobro anterior.',409);
  res.json({intentId:intent.id,state:intent.state,externalChargeRef:intent.external_charge_ref,
   checkoutUrl:`${checkoutOrigin()}/checkout/${intent.id}`,checkoutOrigin:checkoutOrigin()});
 }catch(e){errorResponse(res,e);}});
 app.get('/api/merchant/intents/:id',async(req,res)=>{try{
  const m=await bearerMerchant(req);
  if(!validUuid(req.params.id))deny('Cobro inválido');
  const r=await pool.query(`SELECT p.id,p.external_charge_ref,p.amount_cents::text,CASE WHEN p.state='created' AND p.expires_at<=now() THEN 'expired' ELSE p.state END AS state,p.updated_at,
   o.receipt_reference,o.created_at AS paid_at
   FROM payment_intents p LEFT JOIN operations o ON o.id=p.operation_id
   WHERE p.id=$1 AND p.merchant_link_id=$2`,[req.params.id,m.id]);
  const v=r.rows[0];if(!v)deny('Cobro no encontrado',404);
  res.json({id:v.id,externalChargeRef:v.external_charge_ref,amount:centsToMoney(v.amount_cents),currency:'MXN',
   state:v.state,reference:v.receipt_reference||null,paidAt:v.paid_at||null});
 }catch(e){errorResponse(res,e);}});
 app.post('/api/merchant/intents/:id/cancel',async(req,res)=>{try{
  const m=await bearerMerchant(req);
  if(!validUuid(req.params.id))deny('Cobro inválido');
  const found=await pool.query('SELECT id,state,expires_at FROM payment_intents WHERE id=$1 AND merchant_link_id=$2',[req.params.id,m.id]);
  const intent=found.rows[0];if(!intent)deny('Cobro no encontrado',404);
  if(intent.state==='created'&&new Date(intent.expires_at)<=new Date()){
   await pool.query("UPDATE payment_intents SET state='cancelled',updated_at=now() WHERE id=$1 AND state='created'",[intent.id]);
   return res.json({ok:true,state:'cancelled',expired:true});
  }
  if(intent.state!=='created')deny('El enlace anterior ya no se puede cancelar porque fue utilizado o procesado.',409);
  const updated=await pool.query("UPDATE payment_intents SET state='cancelled',updated_at=now() WHERE id=$1 AND merchant_link_id=$2 AND state='created' RETURNING id",[intent.id,m.id]);
  if(!updated.rows[0])deny('El enlace cambió de estado; consulta su estado antes de generar otro.',409);
  res.json({ok:true,state:'cancelled'});
 }catch(e){errorResponse(res,e);}});

 app.post('/api/merchant/intents/cancel-pending',async(req,res)=>{try{
  const m=await bearerMerchant(req);
  const prefix=String(req.body?.externalChargeRefPrefix||'').trim();
  if(!/^[A-Za-z0-9_.:-]{6,90}$/.test(prefix))deny('Referencia de cargo inválida',422);
  const result=await pool.query(`UPDATE payment_intents SET state='cancelled',updated_at=now()
   WHERE merchant_link_id=$1 AND state='created' AND expires_at>now()
    AND (external_charge_ref=$2 OR left(external_charge_ref,length($2)+2)=$2||'-R')
   RETURNING id`,[m.id,prefix]);
  res.json({ok:true,cancelled:result.rowCount||0});
 }catch(e){errorResponse(res,e);}});


  function normalizeHolder(value){return String(value||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();}
  async function settleCheckout({intentId,actorId,customerId,accountId,method,cardData}){
   return tx(async c=>{
    const x=await c.query(`SELECT p.*,m.destination_account_id,m.status AS merchant_status FROM payment_intents p JOIN merchant_links m ON m.id=p.merchant_link_id WHERE p.id=$1 FOR UPDATE OF p`,[intentId]);
    const p=x.rows[0];if(!p||p.merchant_status!=='active')deny('Cobro no disponible',404);
    if(p.state==='authorized')deny('Este cobro ya fue confirmado',409);
    if(p.state!=='created'||new Date(p.expires_at)<=new Date())deny('La solicitud de pago venció o ya no admite pagos',409);
    let sourceId=accountId,benefitCardId=null,benefitBps=0n,cardLast4=null,creditCard=false,creditLimit=0n;
    if(method==='card'){
     const qr=await c.query(`SELECT vc.id,vc.card_number,vc.expires_month,vc.expires_year,vc.status,vc.card_type,vc.credit_limit_cents::text,vc.account_id,a.customer_id,a.status account_status,c.legal_name,c.kind AS customer_kind,cp.cashback_bps FROM virtual_cards vc JOIN accounts a ON a.id=vc.account_id JOIN customers c ON c.id=a.customer_id JOIN card_products cp ON cp.code=vc.product_code WHERE vc.card_number=$1 FOR UPDATE OF vc,a`,[cardData.cardNumber]);
     const card=qr.rows[0];if(!card||card.status!=='active'||card.account_status!=='active')deny('Tarjeta Aurora no disponible',403);
     if(card.customer_kind!=='personal')deny('Los clientes Business no pueden utilizar tarjetas Aurora.',403);
     if(normalizeHolder(cardData.cardholder)!==normalizeHolder(card.legal_name))deny('El nombre del titular debe coincidir con el nombre registrado en Banco Aurora. Revisa acentos, apellidos y nombres completos.',403);
     if(card.expires_month!==cardData.expiryMonth||card.expires_year!==cardData.expiryYear)deny('Tarjeta o vencimiento no válidos',403);
     const now=new Date();if(card.expires_year<now.getUTCFullYear()||(card.expires_year===now.getUTCFullYear()&&card.expires_month<now.getUTCMonth()+1))deny('Tarjeta vencida',403);
     if(!/^[0-9]{3}$/.test(cardData.cvc)||cardData.cvc!==cardCvc(card.id))deny('Código de seguridad incorrecto',403);
     sourceId=card.account_id;customerId=card.customer_id;benefitCardId=card.id;benefitBps=BigInt(card.cashback_bps||0);cardLast4=String(card.card_number).slice(-4);creditCard=card.card_type==='credit';creditLimit=BigInt(card.credit_limit_cents||0);
     if(!actorId){const owner=await c.query("SELECT id FROM users WHERE customer_id=$1 AND role='client' ORDER BY created_at LIMIT 1",[customerId]);if(!owner.rows[0])deny('No se encontró el titular de la tarjeta',403);actorId=owner.rows[0].id;}
    }else{
     const a=await c.query("SELECT id,status FROM accounts WHERE id=$1 AND customer_id=$2 FOR UPDATE",[sourceId,customerId]);
     if(!a.rows[0]||a.rows[0].status!=='active')deny('Cuenta Aurora no disponible',403);
     const benefit=await c.query(`SELECT vc.id,cp.cashback_bps FROM virtual_cards vc JOIN card_products cp ON cp.code=vc.product_code WHERE vc.account_id=$1 AND vc.status='active' AND cp.cashback_bps>0 ORDER BY cp.cashback_bps DESC,vc.created_at ASC LIMIT 1 FOR UPDATE OF vc`,[sourceId]);
     if(benefit.rows[0]){benefitCardId=benefit.rows[0].id;benefitBps=BigInt(benefit.rows[0].cashback_bps||0);}
    }
    if(sourceId===p.destination_account_id)deny('La cuenta de origen y destino deben ser diferentes');
    let receipt;
    if(method==='card'&&creditCard){
     const used=await c.query('SELECT COALESCE(sum(amount_cents),0)::text AS total FROM credit_card_transactions WHERE card_id=$1',[benefitCardId]);
     const outstanding=BigInt(used.rows[0].total);
     if(outstanding+BigInt(p.amount_cents)>creditLimit)deny('La tarjeta de crédito no tiene línea disponible suficiente.',409);
     const op=await c.query("INSERT INTO operations(actor_id,operation_type,idempotency_key,amount_cents,description,destination_label) VALUES($1,'card_payment',$2,$3,'Compra con tarjeta de crédito Aurora','merchant:'||$4) RETURNING id,receipt_reference",[actorId,'checkout_'+p.id.replaceAll('-',''),p.amount_cents,p.merchant_link_id]);
     await c.query("INSERT INTO postings(operation_id,account_id,clearing_bucket,amount_cents) VALUES($1,$2,NULL,$3),($1,NULL,'credit_card_receivable',$4)",[op.rows[0].id,p.destination_account_id,p.amount_cents,(-BigInt(p.amount_cents)).toString()]);
     await c.query("INSERT INTO credit_card_transactions(card_id,operation_id,transaction_type,amount_cents,description) VALUES($1,$2,'purchase',$3,'Compra institucional')",[benefitCardId,op.rows[0].id,p.amount_cents]);
     receipt={operationId:op.rows[0].id,reference:op.rows[0].receipt_reference,repeat:false};
    }else{
     receipt=await move(c,{actor:actorId,kind:method==='card'?'card_payment':'internal',from:sourceId,to:p.destination_account_id,amount:BigInt(p.amount_cents),description:method==='card'?'Cargo vía tarjeta Aurora':'Pago institucional vía banca Aurora',destination:'merchant:'+p.merchant_link_id,key:'checkout_'+p.id.replaceAll('-','')});
    }
    await c.query("UPDATE payment_intents SET state='authorized',operation_id=$2,payment_method=$3,card_last4=$4,card_id=CASE WHEN $3='card' THEN $5::uuid ELSE NULL::uuid END,updated_at=now() WHERE id=$1",[p.id,receipt.operationId,method,cardLast4,benefitCardId]);
    let cashback=0n;
    if(benefitCardId&&benefitBps>0n&&!receipt.repeat){
     cashback=BigInt(p.amount_cents)*benefitBps/10000n;if(cashback>50000n)cashback=50000n;
     if(cashback>0n){
      const rw=await c.query("INSERT INTO operations(actor_id,operation_type,idempotency_key,amount_cents,description,destination_label) VALUES($1,'cashback',$2,$3,'Cashback Aurora por pago institucional','recompensa') RETURNING id",[actorId,'cashback_'+p.id.replaceAll('-',''),cashback.toString()]);
      await c.query('INSERT INTO postings(operation_id,account_id,amount_cents) VALUES($1,$2,$3)',[rw.rows[0].id,sourceId,cashback.toString()]);
      await c.query("INSERT INTO postings(operation_id,clearing_bucket,amount_cents) VALUES($1,'cashback_sim',$2)",[rw.rows[0].id,(-cashback).toString()]);
      await c.query('INSERT INTO virtual_card_cashback(operation_id,card_id,reward_operation_id,rewarded_cents) VALUES($1,$2,$3,$4)',[receipt.operationId,benefitCardId,rw.rows[0].id,cashback.toString()]);
     }
    }
    return {state:'authorized',reference:receipt.reference,amount:centsToMoney(p.amount_cents),cashback:centsToMoney(cashback),paymentMethod:method,cardLast4};
   });
  }
  app.get('/api/checkout/:id',async(req,res)=>{try{
   if(!validUuid(req.params.id))deny('Solicitud inválida');
   const r=await pool.query(`SELECT p.id,p.amount_cents::text,p.state,p.expires_at,m.display_name FROM payment_intents p JOIN merchant_links m ON m.id=p.merchant_link_id WHERE p.id=$1 AND m.status='active'`,[req.params.id]);
   const v=r.rows[0];if(!v)deny('Solicitud no disponible',404);
   res.setHeader('Cache-Control','no-store');res.json({intentId:v.id,merchant:v.display_name,amount:centsToMoney(v.amount_cents),currency:'MXN',state:v.state==='created'&&new Date(v.expires_at)<=new Date()?'expired':v.state,expiresAt:v.expires_at});
  }catch(e){errorResponse(res,e);}});
  app.post('/api/checkout/:id/authorize-card',throttle,async(req,res)=>{try{
   if(!validUuid(req.params.id))deny('Cobro inválido',422);
   const cardNumber=String(req.body?.cardNumber||'').replace(/\s+/g,''),cardholder=String(req.body?.cardholder||'').trim();
   const expiryMonth=Number(req.body?.expiryMonth),expiryYear=Number(req.body?.expiryYear),cvc=String(req.body?.cvc||'');
   if(!/^9999[0-9]{12}$/.test(cardNumber)||cardholder.length<5||cardholder.length>160||!Number.isInteger(expiryMonth)||expiryMonth<1||expiryMonth>12||!Number.isInteger(expiryYear)||expiryYear<2026||expiryYear>2100||!/^\d{3}$/.test(cvc))deny('Revisa los datos de la tarjeta Aurora',422);
   const result=await settleCheckout({intentId:req.params.id,method:'card',cardData:{cardNumber,cardholder,expiryMonth,expiryYear,cvc}});
   res.setHeader('Cache-Control','no-store');res.json(result);
  }catch(e){checkoutErrorResponse(res,e);}});
  app.post('/api/checkout/:id/authorize-account',throttle,async(req,res)=>{try{
   if(!validUuid(req.params.id))deny('Cobro inválido',422);
   const email=String(req.body?.email||'').trim().toLowerCase(),password=req.body?.password,code=String(req.body?.code||''),accountNo=String(req.body?.accountNo||'').trim();
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>180||typeof password!=='string'||password.length<1||password.length>128||!/^\d{6}$/.test(code)||accountNo.length>30)deny('Credenciales o código de autenticador inválidos',422);
   const lookup=await pool.query("SELECT id,email,password_hash,role,customer_id,totp_secret,must_change_password,failed_attempts,locked_until FROM users WHERE email=$1",[email]);
   const user=lookup.rows[0];
   if(!user||user.role!=='client'||user.locked_until&&new Date(user.locked_until)>new Date()||!checkPassword(password,user.password_hash)){
    if(user)await pool.query("UPDATE users SET failed_attempts=failed_attempts+1,locked_until=CASE WHEN failed_attempts>=4 THEN now()+interval '15 minutes' ELSE locked_until END WHERE id=$1",[user.id]);
    deny('Credenciales o código de autenticador incorrectos',401);
   }
   if(user.must_change_password)deny('Actualiza tu contraseña desde el acceso tradicional antes de pagar',403);
   if(!user.totp_secret||!verifyTotp(user.totp_secret,code)){
    await pool.query("UPDATE users SET failed_attempts=failed_attempts+1,locked_until=CASE WHEN failed_attempts>=4 THEN now()+interval '15 minutes' ELSE locked_until END WHERE id=$1",[user.id]);
    deny('Credenciales o código de autenticador incorrectos',401);
   }
   const accounts=accountNo?await pool.query("SELECT id,account_no FROM accounts WHERE customer_id=$1 AND status='active' AND (account_no=$2 OR branch_account_no=$2 OR interbank_demo_id=$2) ORDER BY created_at",[user.customer_id,accountNo]):await pool.query("SELECT id,account_no FROM accounts WHERE customer_id=$1 AND status='active' ORDER BY created_at",[user.customer_id]);
   if(!accounts.rows.length)deny('No se encontró una cuenta Aurora activa para el titular',404);
   if(accounts.rows.length>1)deny('Tu titular tiene varias cuentas. Captura el número de la cuenta que deseas utilizar.',409);
   await pool.query('UPDATE users SET failed_attempts=0,locked_until=NULL WHERE id=$1',[user.id]);
   const result=await settleCheckout({intentId:req.params.id,actorId:user.id,customerId:user.customer_id,accountId:accounts.rows[0].id,method:'account'});
   res.setHeader('Cache-Control','no-store');res.json(result);
  }catch(e){checkoutErrorResponse(res,e);}});

}
