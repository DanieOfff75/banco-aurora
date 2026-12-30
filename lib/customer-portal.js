import {checkPassword,hashPassword,verifyTotp,centsToMoney} from '../crypto.js';
import {eligibility} from './products.js';

const fail=(message,status=400)=>Object.assign(new Error(message),{public:true,status});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const emailOk=value=>typeof value==='string'&&value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const money=centsToMoney;
function send(res,e){if(e.public)return res.status(e.status||400).json({error:e.message});console.error('Aurora customer portal:',e.code||e.name||'error');return res.status(500).json({error:'No fue posible completar la consulta'});}
function validEan13(value){
 if(!/^\d{13}$/.test(value))return false;
 const sum=[...value.slice(0,12)].reduce((n,d,i)=>n+Number(d)*(i%2===0?1:3),0);
 return (10-sum%10)%10===Number(value[12]);
}
export function registerCustomerPortal({app,pool,auth,guardPassword,role,tx,verifyTotp:verifyCode}){
 app.get('/api/profile',auth,guardPassword,role('client'),async(req,res)=>{try{
  const q=await pool.query('SELECT id,customer_no,kind,legal_name,tax_id,contact_email,created_at FROM customers WHERE id=$1',[req.user.customer_id]);
  if(!q.rows[0])throw fail('Expediente no disponible',404);
  const a=await pool.query("SELECT id FROM accounts WHERE customer_id=$1 AND status='active' ORDER BY created_at LIMIT 1",[req.user.customer_id]);
  const score=a.rows[0]?(await eligibility(pool,a.rows[0].id)).score:'5.00';
  const polar=await pool.query('SELECT polar_pin_hash IS NOT NULL AS enabled,polar_pin_locked_until FROM users WHERE id=$1',[req.user.id]);
  res.setHeader('Cache-Control','no-store');res.json({...q.rows[0],email:req.user.email,score,polarEnabled:!!polar.rows[0]?.enabled});
 }catch(e){send(res,e);}});
 app.patch('/api/profile/email',auth,guardPassword,role('client'),async(req,res)=>{try{
  const email=String(req.body?.email||'').trim().toLowerCase(),password=req.body?.password,code=String(req.body?.code||'');
  if(!emailOk(email))throw fail('Introduce un correo electrónico válido',422);
  if(!checkPassword(password,(await pool.query('SELECT password_hash FROM users WHERE id=$1',[req.user.id])).rows[0]?.password_hash))throw fail('La contraseña actual es incorrecta',403);
  if(!verifyCode(req.user.totp_secret,code))throw fail('Confirma el cambio con tu autenticador de seis dígitos',403);
  await tx(async c=>{
   const owner=await c.query('SELECT id FROM users WHERE lower(email)=lower($1) AND id<>$2',[email,req.user.id]);
   if(owner.rows.length)throw fail('Ese correo ya está registrado',409);
   await c.query('UPDATE users SET email=$1 WHERE id=$2',[email,req.user.id]);
   await c.query('UPDATE customers SET contact_email=$1 WHERE id=$2',[email,req.user.customer_id]);
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'customer_email_updated',$2)",[req.user.id,req.user.customer_id]);
  });
  res.json({ok:true,email});
 }catch(e){send(res,e);}});
 app.get('/api/notifications',auth,guardPassword,role('client'),async(req,res)=>{try{
  const r=await pool.query(`SELECT id,notification_type,title,body,severity,required,action_path,created_at,read_at,expires_at
   FROM customer_notifications WHERE customer_id=$1 AND (expires_at IS NULL OR expires_at>now())
   ORDER BY required DESC,read_at NULLS FIRST,created_at DESC LIMIT 100`,[req.user.customer_id]);
  res.setHeader('Cache-Control','no-store');res.json(r.rows);
 }catch(e){send(res,e);}});
 app.post('/api/notifications/:id/read',auth,guardPassword,role('client'),async(req,res)=>{try{
  if(!UUID.test(req.params.id))throw fail('Aviso no válido',422);
  const r=await pool.query(`UPDATE customer_notifications n SET read_at=COALESCE(read_at,now())
   WHERE n.id=$1 AND n.customer_id=$2 AND (NOT n.required OR n.notification_type<>'contract' OR EXISTS(
    SELECT 1 FROM account_contracts d WHERE d.customer_id=n.customer_id AND d.version=$3 AND d.accepted_at IS NULL
   )=false) RETURNING id,read_at`,[req.params.id,req.user.customer_id,'AURORA-SIM-2026.3']);
  if(!r.rows[0])throw fail('Este aviso requiere completar primero la aceptación del contrato',409);
  res.json({ok:true,...r.rows[0]});
 }catch(e){send(res,e);}});
 app.post('/api/staff/notifications',auth,guardPassword,role('staff'),async(req,res)=>{try{
  const type=String(req.body?.type||'general'),title=String(req.body?.title||'').trim(),body=String(req.body?.body||'').trim();
  const severity=String(req.body?.severity||'info'),actionPath=req.body?.actionPath?String(req.body.actionPath):null;
  if(!['maintenance','credit_offer','security','general'].includes(type)||!['info','success','warning','critical'].includes(severity))throw fail('Tipo o prioridad de aviso no válido',422);
  if(title.length<3||title.length>120||body.length<3||body.length>2000)throw fail('El título o contenido no cumple la longitud permitida',422);
  if(actionPath&&(!actionPath.startsWith('/app')||actionPath.startsWith('//')))throw fail('La acción debe ser una ruta interna de Aurora',422);
  if(!verifyCode(req.user.totp_secret,String(req.body?.code||'')))throw fail('Se requiere autenticador de sucursal para publicar avisos',403);
  const result=await tx(async c=>{
   const inserted=await c.query(`INSERT INTO customer_notifications(customer_id,notification_type,title,body,severity,required,action_path,created_by)
    SELECT DISTINCT a.customer_id,$1,$2,$3,$4,false,$5,$6::uuid FROM accounts a WHERE a.status='active'
    RETURNING id,customer_id`,[type,title,body,severity,actionPath,req.user.id]);
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'customer_notification_broadcast',NULL)",[req.user.id]);
   return {delivered:inserted.rowCount};
  });
  res.status(201).json({ok:true,...result});
 }catch(e){send(res,e);}});
 app.post('/api/staff/customers/search',auth,guardPassword,role('staff'),async(req,res)=>{try{
  let identifier=String(req.body?.identifier||'').trim();if(!identifier||identifier.length>160)throw fail('Escribe un número, nombre o correo válido',422);
  if(/^\d{13}$/.test(identifier)){if(!validEan13(identifier))throw fail('El dígito de control EAN-13 no coincide',422);identifier=identifier.slice(0,12);}
  let query,args;
  if(/^\d{12}$/.test(identifier)){query='SELECT c.customer_no,c.kind,c.legal_name,c.contact_email,count(a.id)::int AS account_count FROM customers c LEFT JOIN accounts a ON a.customer_id=c.id WHERE c.customer_no=$1 GROUP BY c.id LIMIT 10';args=[identifier];}
  else{query="SELECT c.customer_no,c.kind,c.legal_name,c.contact_email,count(a.id)::int AS account_count FROM customers c LEFT JOIN accounts a ON a.customer_id=c.id WHERE lower(c.contact_email)=lower($1) OR c.legal_name ILIKE '%'||$1||'%' GROUP BY c.id ORDER BY c.legal_name LIMIT 10";args=[identifier];}
  const r=await pool.query(query,args);res.setHeader('Cache-Control','no-store');res.json(r.rows);
 }catch(e){send(res,e);}});
 app.get('/api/staff/customers/:customerNo/history',auth,guardPassword,role('staff'),async(req,res)=>{try{
  const number=String(req.params.customerNo||'');
  if(!/^\d{12}$/.test(number))throw fail('El número de cliente debe tener 12 dígitos',422);
  const customer=await pool.query('SELECT id,customer_no,kind,legal_name,tax_id,contact_email,created_at FROM customers WHERE customer_no=$1',[number]);
  const c=customer.rows[0];if(!c)throw fail('No se encontró el expediente del cliente',404);
  const [accounts,cards,contracts,operations,creditApps,creditCardApps,agreements,notifications,installments,cardStatements,cardTransactions,disputes,paymentAgreements,auditTrail,closures,disputeEvents]=await Promise.all([
   pool.query(`SELECT a.id,a.account_no,a.branch_account_no,a.interbank_demo_id,a.kind,a.status,a.currency,a.created_at,
    COALESCE(sum(p.amount_cents),0)::text AS balance FROM accounts a LEFT JOIN postings p ON p.account_id=a.id
    WHERE a.customer_id=$1 GROUP BY a.id ORDER BY a.created_at DESC`,[c.id]),
   pool.query(`SELECT vc.id,vc.card_type,vc.product_code,cp.display_name,RIGHT(vc.card_number,4) AS last4,vc.status,vc.created_at
    FROM virtual_cards vc JOIN accounts a ON a.id=vc.account_id LEFT JOIN card_products cp ON cp.code=vc.product_code
    WHERE a.customer_id=$1 ORDER BY vc.created_at DESC`,[c.id]),
   pool.query('SELECT id,folio,version,issued_at,accepted_at,acceptance_method FROM account_contracts WHERE customer_id=$1 ORDER BY issued_at DESC',[c.id]),
   pool.query(`SELECT DISTINCT o.id,o.receipt_reference,o.operation_type,o.description,o.amount_cents::text,o.created_at
    FROM operations o LEFT JOIN postings p ON p.operation_id=o.id LEFT JOIN accounts a ON a.id=p.account_id
    WHERE a.customer_id=$1 OR EXISTS(SELECT 1 FROM payment_intents pi JOIN virtual_cards vc ON vc.id=pi.card_id JOIN accounts ca ON ca.id=vc.account_id WHERE pi.operation_id=o.id AND ca.customer_id=$1)
    OR EXISTS(SELECT 1 FROM credit_card_transactions ct JOIN virtual_cards cv ON cv.id=ct.card_id JOIN accounts ca ON ca.id=cv.account_id WHERE ct.operation_id=o.id AND ca.customer_id=$1)
    ORDER BY o.created_at DESC LIMIT 500`,[c.id]),
   pool.query('SELECT id,requested_cents::text,term_months,customer_type,score_at_application,status,created_at,decided_at,note FROM credit_applications WHERE customer_id=$1 ORDER BY created_at DESC',[c.id]),
   pool.query('SELECT id,requested_limit_cents::text,monthly_income_cents::text,monthly_expenses_cents::text,existing_debt_payment_cents::text,employment_type,employment_months,purpose,score_at_application,status,approved_limit_cents::text,created_at,decided_at,decision_note FROM credit_card_applications WHERE customer_id=$1 ORDER BY created_at DESC',[c.id]),
   pool.query('SELECT id,principal_cents::text,outstanding_cents::text,annual_rate_bps,term_months,installment_cents::text,next_due_date,status,created_at FROM credit_agreements WHERE customer_id=$1 ORDER BY created_at DESC',[c.id]),
   pool.query('SELECT id,notification_type,title,body,severity,created_at,read_at FROM customer_notifications WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 100',[c.id]),
   pool.query(`SELECT i.id,i.installment_no,i.due_date,i.total_cents::text,i.paid_cents::text,i.status,ca.id AS agreement_id
    FROM credit_installments i JOIN credit_agreements ca ON ca.id=i.agreement_id
    WHERE ca.customer_id=$1 ORDER BY i.due_date DESC LIMIT 300`,[c.id]),
   pool.query(`SELECT s.id,s.period_start,s.period_end,s.due_date,s.statement_balance_cents::text,s.paid_cents::text,s.status,RIGHT(vc.card_number,4) AS last4
    FROM credit_card_statements s JOIN virtual_cards vc ON vc.id=s.card_id JOIN accounts a ON a.id=vc.account_id
    WHERE a.customer_id=$1 ORDER BY s.due_date DESC LIMIT 100`,[c.id]),
   pool.query(`SELECT t.id,t.transaction_type,t.amount_cents::text,t.description,t.created_at,RIGHT(vc.card_number,4) AS last4,o.receipt_reference
    FROM credit_card_transactions t JOIN virtual_cards vc ON vc.id=t.card_id JOIN accounts a ON a.id=vc.account_id
    JOIN operations o ON o.id=t.operation_id WHERE a.customer_id=$1 ORDER BY t.created_at DESC LIMIT 300`,[c.id]),
   pool.query('SELECT id,folio,reason,description,status,resolution,resolution_note,amount_cents::text,opened_at,updated_at,resolved_at FROM card_disputes WHERE customer_id=$1 ORDER BY opened_at DESC LIMIT 100',[c.id]),
   pool.query(`SELECT p.id,p.payment_mode,p.fixed_amount_cents::text,p.debit_day,p.next_run_date,p.status,p.allow_overdraft,p.overdraft_limit_cents::text,a.branch_account_no,
     p.credit_agreement_id,p.credit_card_id FROM payment_agreements p JOIN accounts a ON a.id=p.debit_account_id WHERE p.customer_id=$1 ORDER BY p.created_at DESC LIMIT 100`,[c.id]),
   pool.query(`SELECT e.id,e.action,e.at,u.email AS operator FROM audit_events e LEFT JOIN users u ON u.id=e.actor_id
    WHERE e.target_id=$1
      OR e.target_id IN (SELECT id FROM accounts WHERE customer_id=$1)
      OR e.target_id IN (SELECT id FROM account_contracts WHERE customer_id=$1)
      OR e.target_id IN (SELECT id FROM credit_applications WHERE customer_id=$1)
      OR e.target_id IN (SELECT id FROM credit_card_applications WHERE customer_id=$1)
      OR e.target_id IN (SELECT id FROM credit_agreements WHERE customer_id=$1)
      OR e.target_id IN (SELECT id FROM card_disputes WHERE customer_id=$1)
      OR e.target_id IN (SELECT id FROM payment_agreements WHERE customer_id=$1)
      OR e.target_id IN (SELECT id FROM account_closure_requests WHERE customer_id=$1)
    ORDER BY e.at DESC LIMIT 500`,[c.id]),
   pool.query('SELECT id,folio,status,requested_at,signed_at,effective_at,closed_at,closure_note FROM account_closure_requests WHERE customer_id=$1 ORDER BY requested_at DESC LIMIT 50',[c.id]),
   pool.query(`SELECT e.id,e.dispute_id,d.folio,e.event_type,e.from_status,e.to_status,e.note,e.created_at,u.email AS operator
    FROM card_dispute_events e JOIN card_disputes d ON d.id=e.dispute_id
    LEFT JOIN users u ON u.id=e.actor_id WHERE d.customer_id=$1
    ORDER BY e.created_at DESC LIMIT 300`,[c.id])
  ]);
  const active=accounts.rows.find(x=>x.status==='active');
  const score=active?(await eligibility(pool,active.id)).score:'5.00';
  res.setHeader('Cache-Control','no-store');
  res.json({customer:{...c,score},accounts:accounts.rows.map(x=>({...x,balance:money(x.balance)})),cards:cards.rows,contracts:contracts.rows,operations:operations.rows.map(x=>({...x,amount:money(x.amount_cents)})),creditApplications:creditApps.rows,creditCardApplications:creditCardApps.rows,creditAgreements:agreements.rows,notifications:notifications.rows,installments:installments.rows,creditCardStatements:cardStatements.rows,creditCardTransactions:cardTransactions.rows.map(x=>({...x,amount:money(x.amount_cents)})),disputes:disputes.rows.map(x=>({...x,amount:money(x.amount_cents)})),paymentAgreements:paymentAgreements.rows,auditTrail:auditTrail.rows,closures:closures.rows,disputeEvents:disputeEvents.rows});
 }catch(e){send(res,e);}});
}
