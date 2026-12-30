import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes,randomUUID,createHmac} from 'node:crypto';

process.env.VERCEL='1';
process.env.CRON_SECRET=randomBytes(32).toString('hex');
const {Pool}=await import('pg');
const {hashPassword}=await import('../crypto.js');
const db=new Pool({connectionString:process.env.DATABASE_URL});
const {default:app}=await import('../server.js');

function totp(secret,time=Date.now()){
 const key=Buffer.from(secret,'hex'),message=Buffer.alloc(8);
 message.writeBigUInt64BE(BigInt(Math.floor(time/30000)));
 const digest=createHmac('sha1',key).update(message).digest(),offset=digest.at(-1)&15;
 return String((digest.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
}
async function makeSession(userId){
 const token=randomBytes(32).toString('hex');
 const hash=createHash('sha256').update(token).digest('hex');
 await db.query("INSERT INTO sessions(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '1 hour')",[userId,hash]);
 return token;
}
let server,base,clientToken,staffToken,businessToken,customerNo,customerId,businessCustomerId,businessAccountId,accountIds=[],clientSecret,staffSecret,businessSecret,clientPassword,clientProfileScore,cardNumber,merchantToken,merchantRef,merchantIntentId,merchantLinkId,pendingIntentId;
let depositKey;

before(async()=>{
 server=app.listen(0,'127.0.0.1');
 await new Promise(resolve=>server.once('listening',resolve));
 base='http://127.0.0.1:'+server.address().port;

 const email='ci-'+randomUUID()+'@example.test';
 const staffEmail='ci-staff-'+randomUUID()+'@example.test';
 clientSecret=randomBytes(20).toString('hex');
 staffSecret=randomBytes(20).toString('hex');
 clientPassword='Aurora-CI-Password-'+randomUUID()+'!';

 const customer=(await db.query("INSERT INTO customers(kind,legal_name,tax_id,contact_email) VALUES('personal',$1,$2,$3) RETURNING id,customer_no",
  ['Aurora API CI '+randomUUID(),'CI-'+randomUUID().slice(0,8).toUpperCase(),email])).rows[0];
 customerId=customer.id;customerNo=customer.customer_no;
 const client=(await db.query("INSERT INTO users(email,password_hash,role,customer_id,totp_secret,must_change_password) VALUES($1,$2,'client',$3,$4,false) RETURNING id",
  [email,hashPassword(clientPassword),customerId,clientSecret])).rows[0];
 const staff=(await db.query("INSERT INTO users(email,password_hash,role,totp_secret,staff_active,must_change_password) VALUES($1,'ci-hash','staff',$2,true,false) RETURNING id",
  [staffEmail,staffSecret])).rows[0];
 clientToken=await makeSession(client.id);
 staffToken=await makeSession(staff.id);

 businessSecret=randomBytes(20).toString('hex');
 const businessEmail='ci-business-'+randomUUID()+'@example.test';
 const business=(await db.query("INSERT INTO customers(kind,legal_name,tax_id,contact_email) VALUES('business','Aurora CI Business Borrower',$1,$2) RETURNING id",
  ['CI-BIZ-'+randomUUID().slice(0,8),businessEmail])).rows[0];
 businessCustomerId=business.id;
 const businessUser=(await db.query("INSERT INTO users(email,password_hash,role,customer_id,totp_secret,must_change_password) VALUES($1,'ci-hash','client',$2,$3,false) RETURNING id",
  [businessEmail,businessCustomerId,businessSecret])).rows[0];
 businessToken=await makeSession(businessUser.id);
 businessAccountId=(await db.query("INSERT INTO accounts(customer_id,account_no,kind) VALUES($1,$2,'business') RETURNING id",
  [businessCustomerId,'CI-BIZ-'+randomUUID()])).rows[0].id;

 for(const [kind,label] of [['checking','A'],['savings','B']]){
  const a=(await db.query("INSERT INTO accounts(customer_id,account_no,kind) VALUES($1,$2,$3) RETURNING id",
   [customerId,'CI-'+label+'-'+randomUUID(),kind])).rows[0];
  accountIds.push(a.id);
 }
 cardNumber='9999'+String((await db.query("SELECT nextval('public.aurora_branch_account_seq') AS n")).rows[0].n).padStart(12,'0');
 await db.query("INSERT INTO virtual_cards(account_id,card_number,expires_month,expires_year,product_code,card_type) VALUES($1,$2,12,2035,'base','debit')",[accountIds[0],cardNumber]);
 merchantToken=randomBytes(32).toString('hex');
 merchantRef='CI-ITHLA-'+randomUUID();
 merchantLinkId=(await db.query("INSERT INTO merchant_links(merchant_key,display_name,destination_account_id,status,api_key_hash) VALUES($1,'Aurora Jaguar CI', $2,'active',$3) RETURNING id",
  ['ITHLA-CI-'+randomUUID(),accountIds[1],createHash('sha256').update(merchantToken).digest('hex')])).rows[0].id;
});

after(async()=>{
 if(server)await new Promise(resolve=>server.close(resolve));
 await db.end();
});

async function call(path,{token=clientToken,method='GET',body}={}){
 const response=await fetch(base+path,{method,headers:{cookie:'aurora_session='+token,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json().catch(()=>({}));
 return {status:response.status,data};
}

async function callMerchant(path,{method='GET',body}={}){
 const response=await fetch(base+path,{method,headers:{authorization:'Bearer '+merchantToken,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json().catch(()=>({}));
 return {status:response.status,data};
}

test('Jaguar merchant API creates, renews and protects payment intents',async()=>{
 const payload={externalChargeRef:merchantRef,amount:'25.00'};
 const created=await callMerchant('/api/merchant/intents',{method:'POST',body:payload});
 assert.equal(created.status,200);assert.equal(created.data.state,'created');
 assert.equal(created.data.checkoutOrigin,'https://banco-aurora.vercel.app');
 assert.ok(created.data.checkoutUrl.startsWith(created.data.checkoutOrigin+'/checkout/'));
 merchantIntentId=created.data.intentId;
 await db.query("UPDATE payment_intents SET expires_at=now()-interval '1 minute' WHERE id=$1",[merchantIntentId]);
 const renewed=await callMerchant('/api/merchant/intents',{method:'POST',body:payload});
 assert.equal(renewed.status,200);assert.equal(renewed.data.intentId,merchantIntentId);assert.equal(renewed.data.state,'created');
 const expiry=await db.query('SELECT expires_at FROM payment_intents WHERE id=$1',[merchantIntentId]);
 assert.ok(new Date(expiry.rows[0].expires_at)>new Date());
 await db.query("UPDATE payment_intents SET state='authorized' WHERE id=$1",[merchantIntentId]);
 const authorized=await callMerchant('/api/merchant/intents',{method:'POST',body:payload});
 assert.equal(authorized.status,200);assert.equal(authorized.data.state,'authorized');
 const mismatch=await callMerchant('/api/merchant/intents',{method:'POST',body:{externalChargeRef:merchantRef,amount:'26.00'}});
 assert.equal(mismatch.status,409);
 const status=await callMerchant('/api/merchant/intents/'+merchantIntentId);
 assert.equal(status.status,200);assert.equal(status.data.state,'authorized');assert.equal(status.data.amount,'25.00');
 const pending=await callMerchant('/api/merchant/intents',{method:'POST',body:{externalChargeRef:merchantRef+'-pending',amount:'5.00'}});
 assert.equal(pending.status,200);assert.equal(pending.data.state,'created');pendingIntentId=pending.data.intentId;
});

test('health endpoint connects to the isolated PostgreSQL database',async()=>{
 const r=await call('/api/health');
 assert.equal(r.status,200);assert.equal(r.data.status,'ok');
});

test('client can reach profile and mandatory contract screens before accepting terms',async()=>{
 const me=await call('/api/me');assert.equal(me.status,200);assert.equal(me.data.role,'client');
 const profile=await call('/api/profile');assert.equal(profile.status,200);assert.equal(profile.data.customer_no,customerNo);
 assert.ok(Number(profile.data.score)>=0&&Number(profile.data.score)<=10);clientProfileScore=Number(profile.data.score);
 const newEmail='updated-'+randomUUID()+'@example.test';
 const changed=await call('/api/profile/email',{method:'PATCH',body:{email:newEmail,password:clientPassword,code:totp(clientSecret)}});
 assert.equal(changed.status,200);assert.equal(changed.data.email,newEmail);
 const refreshedMe=await call('/api/me');assert.equal(refreshedMe.data.email,newEmail);
 const contracts=await call('/api/contracts');assert.equal(contracts.status,200);assert.equal(contracts.data.length,2);
 assert.ok(contracts.data.every(x=>x.version==='AURORA-SIM-2026.3'));
 const contractDetail=await call('/api/contracts/'+contracts.data[0].id);
 assert.equal(contractDetail.status,200);assert.equal(contractDetail.data.document.holder.customerNo,customerNo);
 assert.equal(contractDetail.data.document.sections.reduce((n,s)=>n+s.clauses.length,0),36);
 const creditClause=contractDetail.data.document.sections.flatMap(s=>s.clauses).find(x=>x.title.startsWith('22. Crédito'));
 assert.match(creditClause.text,/120 MSI/);assert.match(creditClause.text,/flujo libre del negocio/);
 const notifications=await call('/api/notifications');assert.equal(notifications.status,200);
 assert.ok(notifications.data.some(x=>x.notification_type==='contract'&&x.required===true));
 const gated=await call('/api/accounts');assert.equal(gated.status,428);
});

test('client can sign every active-account contract and unlock account access',async()=>{
 const contracts=await call('/api/contracts');assert.equal(contracts.status,200);
 for(const contract of contracts.data){
  const accepted=await call('/api/contracts/'+contract.id+'/accept',{method:'POST',body:{accept:true,code:totp(clientSecret)}});
  assert.equal(accepted.status,200);
 }
 const accounts=await call('/api/accounts');assert.equal(accounts.status,200);assert.equal(accounts.data.length,2);
 assert.ok(accounts.data.every(x=>x.customer_no===customerNo));
 const methods=await db.query('SELECT acceptance_method FROM account_contracts WHERE customer_id=$1',[customerId]);
 assert.equal(methods.rows.length,2);assert.ok(methods.rows.every(x=>x.acceptance_method==='client_totp'));
});

test('credit applications enforce VIP 120 MSI and notify approved offers',async()=>{
 const baseApplication={amount:'10000.00',monthlyIncome:'100000.00',monthlyExpenses:'30000.00',existingDebt:'0.00',employmentType:'salaried',employmentMonths:24,purpose:'Capital de trabajo personal para prueba'};
 const denied120=await call('/api/credit/applications',{method:'POST',body:{...baseApplication,months:120}});
 assert.equal(denied120.status,422);
 const applied=await call('/api/credit/applications',{method:'POST',body:{...baseApplication,months:12}});
 assert.equal(applied.status,201);assert.equal(Number(applied.data.score),clientProfileScore);assert.ok(Number(applied.data.score)<9.6);
 const approved=await call('/api/staff/credit/'+applied.data.id+'/underwrite',{token:staffToken,method:'POST',body:{
  decision:'approved',note:'Capacidad de pago validada en pruebas',annualRateBps:2400,code:totp(staffSecret)
 }});
 assert.equal(approved.status,200);assert.equal(approved.data.status,'approved');
 const offerNotice=await call('/api/notifications');
 assert.ok(offerNotice.data.some(x=>x.notification_type==='credit_offer'));

 const vipCustomer=(await db.query("INSERT INTO customers(kind,legal_name,contact_email) VALUES('personal','Aurora CI VIP','ci-vip-'||replace(gen_random_uuid()::text,'-','')||'@example.test') RETURNING id")).rows[0];
 const vipAccount=(await db.query("INSERT INTO accounts(customer_id,account_no,kind) VALUES($1,$2,'checking') RETURNING id",[vipCustomer.id,'CI-VIP-'+randomUUID()])).rows[0];
 const vipApp=(await db.query(`INSERT INTO credit_applications(account_id,customer_id,requested_cents,term_months,customer_type,score_at_application,
  monthly_income_cents,monthly_expenses_cents,existing_debt_payment_cents,employment_type,employment_months,credit_purpose,status)
  VALUES($1,$2,12000000,120,'personal',9.60,100000000,10000000,0,'salaried',60,'Prueba controlada de 120 MSI VIP','pending') RETURNING id`,[vipAccount.id,vipCustomer.id])).rows[0];
 const vipOffer=await call('/api/staff/credit/'+vipApp.id+'/underwrite',{token:staffToken,method:'POST',body:{
  decision:'approved',note:'VIP validado; MSI sin intereses',annualRateBps:0,code:totp(staffSecret)
 }});
 assert.equal(vipOffer.status,200);assert.equal(vipOffer.data.msi,true);assert.equal(vipOffer.data.termMonths,120);assert.equal(vipOffer.data.annualRate,'0.00%');
 const schedule=await db.query('SELECT count(*)::int AS count,max(term_months) AS months,max(annual_rate_bps) AS rate FROM credit_agreements ca JOIN credit_installments ci ON ci.agreement_id=ca.id WHERE ca.id=$1',[vipOffer.data.agreementId]);
 assert.equal(schedule.rows[0].count,120);assert.equal(schedule.rows[0].months,120);assert.equal(schedule.rows[0].rate,0);
 const vipNotice=await db.query("SELECT title,body FROM customer_notifications WHERE customer_id=$1 AND notification_type='credit_offer'",[vipCustomer.id]);
 assert.match(vipNotice.rows[0].title,/120 MSI/);
 const lowCustomer=(await db.query("INSERT INTO customers(kind,legal_name,contact_email) VALUES('personal','Aurora CI Near-VIP','ci-near-vip-'||replace(gen_random_uuid()::text,'-','')||'@example.test') RETURNING id")).rows[0];
 const lowAccount=(await db.query("INSERT INTO accounts(customer_id,account_no,kind) VALUES($1,$2,'checking') RETURNING id",[lowCustomer.id,'CI-NEAR-VIP-'+randomUUID()])).rows[0];
 const lowApp=(await db.query(`INSERT INTO credit_applications(account_id,customer_id,requested_cents,term_months,customer_type,score_at_application,
  monthly_income_cents,monthly_expenses_cents,existing_debt_payment_cents,employment_type,employment_months,credit_purpose,status)
  VALUES($1,$2,12000000,120,'personal',9.59,100000000,10000000,0,'salaried',60,'Prueba de rechazo bajo umbral VIP','pending') RETURNING id`,[lowAccount.id,lowCustomer.id])).rows[0];
 const nearVip=await call('/api/staff/credit/'+lowApp.id+'/underwrite',{token:staffToken,method:'POST',body:{
  decision:'approved',note:'No alcanza el umbral VIP requerido',annualRateBps:0,code:totp(staffSecret)
 }});
 assert.equal(nearVip.status,422);
});

test('business customer credit limit scales with declared free cash flow',async()=>{
 const contracts=await call('/api/contracts',{token:businessToken});
 assert.equal(contracts.status,200);assert.equal(contracts.data.length,1);
 const signed=await call('/api/contracts/'+contracts.data[0].id+'/accept',{token:businessToken,method:'POST',body:{accept:true,code:totp(businessSecret)}});
 assert.equal(signed.status,200);
 const business120=await call('/api/credit/applications',{token:businessToken,method:'POST',body:{
  amount:'10000000.00',months:120,monthlyIncome:'1000000.00',monthlyExpenses:'200000.00',existingDebt:'100000.00',
  employmentType:'business_owner',employmentMonths:120,purpose:'Prueba de restricción MSI para persona moral'
 }});
 assert.equal(business120.status,422);
 const application=await call('/api/credit/applications',{token:businessToken,method:'POST',body:{
  amount:'10000000.00',months:60,monthlyIncome:'1000000.00',monthlyExpenses:'200000.00',
  existingDebt:'100000.00',employmentType:'business_owner',employmentMonths:120,
  purpose:'Expansión operativa y capital de trabajo del negocio'
 }});
 assert.equal(application.status,201);assert.equal(application.data.customer_type,'business');
 const approved=await call('/api/staff/credit/'+application.data.id+'/underwrite',{token:staffToken,method:'POST',body:{
  decision:'approved',note:'Flujo empresarial y capacidad revisados',annualRateBps:2400,code:totp(staffSecret)
 }});
 assert.equal(approved.status,200);assert.equal(approved.data.status,'approved');
 const row=await db.query('SELECT customer_type,requested_cents FROM credit_applications WHERE id=$1',[application.data.id]);
 assert.equal(row.rows[0].customer_type,'business');assert.equal(row.rows[0].requested_cents,'1000000000');
});

test('branch can broadcast a maintenance notification with TOTP',async()=>{
 const sent=await call('/api/staff/notifications',{token:staffToken,method:'POST',body:{
  type:'maintenance',title:'Mantenimiento programado',body:'El portal tendrá mantenimiento de prueba en el entorno aislado.',severity:'warning',actionPath:'/app',code:totp(staffSecret)
 }});
 assert.equal(sent.status,201);assert.ok(sent.data.delivered>=1);
 const inbox=await call('/api/notifications');
 assert.equal(inbox.status,200);
 assert.ok(inbox.data.some(x=>x.notification_type==='maintenance'&&x.title==='Mantenimiento programado'));
});

test('client can freeze and securely unfreeze only their own card',async()=>{
 const found=await db.query('SELECT id FROM virtual_cards WHERE card_number=$1',[cardNumber]);
 const cardId=found.rows[0].id;
 const frozen=await call('/api/cards/'+cardId+'/status',{method:'PATCH',body:{status:'frozen'}});
 assert.equal(frozen.status,200);assert.equal(frozen.data.status,'frozen');
 const reveal=await call('/api/cards/'+cardId+'/reveal',{method:'POST',body:{code:totp(clientSecret)}});
 assert.equal(reveal.status,404);
 const denied=await call('/api/cards/'+cardId+'/status',{method:'PATCH',body:{status:'active',code:'not-a-code'}});
 assert.equal(denied.status,403);
 const restored=await call('/api/cards/'+cardId+'/status',{method:'PATCH',body:{status:'active',code:totp(clientSecret)}});
 assert.equal(restored.status,200);assert.equal(restored.data.status,'active');
 const foreign=await call('/api/cards/'+cardId+'/status',{token:businessToken,method:'PATCH',body:{status:'frozen'}});
 assert.equal(foreign.status,404);
});

test('branch customer search resolves the permanent number and name',async()=>{
 const byNumber=await call('/api/staff/customers/search',{token:staffToken,method:'POST',body:{identifier:customerNo}});
 assert.equal(byNumber.status,200);assert.equal(byNumber.data[0].customer_no,customerNo);
 const byName=await call('/api/staff/customers/search',{token:staffToken,method:'POST',body:{identifier:'Aurora API CI'}});
 assert.equal(byName.status,200);assert.ok(byName.data.some(x=>x.customer_no===customerNo));
 const invalid=await call('/api/staff/customers/search',{token:staffToken,method:'POST',body:{identifier:'1234567890123'}});
 assert.equal(invalid.status,422);
});

test('branch staff can read the complete customer dossier',async()=>{
 const history=await call('/api/staff/customers/'+customerNo+'/history',{token:staffToken});
 assert.equal(history.status,200);
 assert.equal(history.data.customer.customer_no,customerNo);
 assert.equal(history.data.accounts.length,2);
 assert.equal(history.data.cards.length,1);assert.equal(history.data.cards[0].last4,cardNumber.slice(-4));
 assert.ok(!JSON.stringify(history.data).includes(cardNumber),'dossier must never expose a full card number');
 for(const key of ['cards','contracts','operations','creditApplications','creditCardApplications','creditAgreements','notifications','installments','creditCardStatements','creditCardTransactions','disputes','paymentAgreements','auditTrail','closures','disputeEvents'])
  assert.ok(Array.isArray(history.data[key]),'missing dossier section '+key);
});


test('branch deposit requires an explicit owned account and is idempotent',async()=>{
 const missing=await call('/api/staff/deposit',{token:staffToken,method:'POST',body:{customerNo,amount:'25.00',key:'ci-missing-account-001'}});
 assert.equal(missing.status,404);
 const mismatch=await call('/api/staff/deposit',{token:staffToken,method:'POST',body:{accountId:accountIds[0],customerNo:'000000000000',amount:'25.00',key:'ci-wrong-customer-001'}});
 assert.equal(mismatch.status,403);
 depositKey='ci-deposit-'+randomBytes(8).toString('hex');
 const first=await call('/api/staff/deposit',{token:staffToken,method:'POST',body:{accountId:accountIds[0],customerNo,amount:'25.00',key:depositKey}});
 assert.equal(first.status,200);assert.equal(first.data.repeat,false);
 const retry=await call('/api/staff/deposit',{token:staffToken,method:'POST',body:{accountId:accountIds[0],customerNo,amount:'25.00',key:depositKey}});
 assert.equal(retry.status,200);assert.equal(retry.data.repeat,true);
 const history=await call('/api/staff/customers/'+customerNo+'/history',{token:staffToken});
 assert.equal(history.status,200);
 assert.equal(history.data.accounts.find(x=>x.id===accountIds[0]).balance,'25.00');
 assert.equal(history.data.operations.filter(x=>x.description==='Depósito de ventanilla').length,1);
});

test('account closure requires a signed notice and disables pending merchant links',async()=>{
 const blocked=await call('/api/staff/accounts/'+accountIds[0]+'/closure',{token:staffToken,method:'POST',body:{code:totp(staffSecret)}});
 assert.equal(blocked.status,409);
 const requested=await call('/api/staff/accounts/'+accountIds[1]+'/closure',{token:staffToken,method:'POST',body:{code:totp(staffSecret)}});
 assert.equal(requested.status,201);assert.equal(requested.data.status,'pending_signature');
 assert.equal(requested.data.document.customer.number,customerNo);assert.equal(requested.data.document.noticeDays,7);
 const list=await call('/api/closures');assert.equal(list.status,200);assert.equal(list.data.length,1);
 const detail=await call('/api/closures/'+requested.data.id);assert.equal(detail.status,200);
 const signed=await call('/api/closures/'+requested.data.id+'/sign',{method:'POST',body:{accept:true,code:totp(clientSecret)}});
 assert.equal(signed.status,200);assert.equal(signed.data.already,false);
 assert.ok(new Date(signed.data.effective_at).getTime()>Date.now()+6*24*60*60*1000);
 await db.query("UPDATE account_closure_requests SET effective_at=now()-interval '1 minute' WHERE id=$1",[requested.data.id]);
 const cronResponse=await fetch(base+'/api/cron/account-closures',{headers:{authorization:'Bearer '+process.env.CRON_SECRET}});
 const cron=await cronResponse.json();
 assert.equal(cronResponse.status,200);assert.equal(cron.closed,1);assert.equal(cron.blocked,0);
 const account=(await db.query('SELECT status FROM accounts WHERE id=$1',[accountIds[1]])).rows[0];
 const merchant=(await db.query('SELECT status FROM merchant_links WHERE id=$1',[merchantLinkId])).rows[0];
 const pending=(await db.query('SELECT state FROM payment_intents WHERE id=$1',[pendingIntentId])).rows[0];
 const request=(await db.query('SELECT status FROM account_closure_requests WHERE id=$1',[requested.data.id])).rows[0];
 assert.equal(account.status,'closed');assert.equal(merchant.status,'disabled');assert.equal(pending.state,'cancelled');assert.equal(request.status,'completed');
 const customer=(await db.query('SELECT customer_no FROM customers WHERE id=$1',[customerId])).rows[0];
 assert.equal(customer.customer_no,customerNo);
});
