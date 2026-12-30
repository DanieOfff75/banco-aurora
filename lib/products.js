import crypto from 'node:crypto';
export function scoreFor({createdAt,balanceCents,operations,onTimePayments=0,latePayments=0,overduePayments=0,inactivityDays=0}){
 const days=Math.max(0,Math.floor((Date.now()-new Date(createdAt).getTime())/86400000));
 const balance=Number(BigInt(balanceCents||0)/100n);
 const positive=500+Math.min(days*2,120)+Math.min(Math.floor(balance/250),110)+Math.min(Number(operations||0)*4,170)+Math.min(Number(onTimePayments||0)*5,100);
 const penalties=Math.min(Number(latePayments||0)*25,200)+Math.min(Number(overduePayments||0)*40,300)+Math.min(Math.max(0,Number(inactivityDays||0)-90)*0.5,50);
 return (Math.max(0,Math.min(1000,positive-penalties))/100).toFixed(2);
}
// Business uses a separate, auditable model: repayment quality and liquidity
// carry more weight; card delinquency is excluded because Business cannot hold cards.
export function businessScoreFor({createdAt,balanceCents,operations,onTimePayments=0,latePayments=0,overduePayments=0,inactivityDays=0}){
 const days=Math.max(0,Math.floor((Date.now()-new Date(createdAt).getTime())/86400000));
 const balance=Number(BigInt(balanceCents||0)/100n);
 const positive=500
  +Math.min(Math.floor(days/30),100)
  +Math.min(Math.floor(Math.max(0,balance)/500),150)
  +Math.min(Number(operations||0)*2,100)
  +Math.min(Number(onTimePayments||0)*10,200);
 const penalties=Math.min(Number(latePayments||0)*35,210)
  +Math.min(Number(overduePayments||0)*60,360)
  +Math.min(Math.max(0,Number(inactivityDays||0)-60)*0.5,50);
 return (Math.max(0,Math.min(1000,positive-penalties))/100).toFixed(2);
}
export async function eligibility(client,accountId){
 const q=await client.query(`SELECT a.id,a.customer_id,a.kind,a.status,c.created_at AS customer_created_at,c.kind as customer_kind,
   COALESCE((SELECT SUM(p.amount_cents) FROM accounts ax JOIN postings p ON p.account_id=ax.id WHERE ax.customer_id=c.id),0)::text AS balance_cents,
   (SELECT COUNT(DISTINCT p.operation_id) FROM accounts ax JOIN postings p ON p.account_id=ax.id WHERE ax.customer_id=c.id) AS ops,
   (SELECT MAX(o.created_at) FROM accounts ax JOIN postings p ON p.account_id=ax.id JOIN operations o ON o.id=p.operation_id WHERE ax.customer_id=c.id) AS last_activity
   FROM accounts a JOIN customers c ON c.id=a.customer_id WHERE a.id=$1`,[accountId]);
 const a=q.rows[0];if(!a)return null;
 const payments=await client.query(`SELECT
   count(*) FILTER (WHERE i.status='paid' AND i.paid_at::date<=i.due_date)::int AS on_time,
   count(*) FILTER (WHERE i.status='paid' AND i.paid_at::date>i.due_date)::int AS late_paid,
   count(*) FILTER (WHERE i.status='late' OR (i.status IN ('pending','partial') AND i.due_date<CURRENT_DATE))::int AS overdue
  FROM credit_installments i JOIN credit_agreements ca ON ca.id=i.agreement_id
  WHERE ca.customer_id=$1`,[a.customer_id]);
 const cardLate=a.customer_kind==='personal'
  ?await client.query(`SELECT count(*)::int AS late FROM credit_card_statements s
    JOIN virtual_cards vc ON vc.id=s.card_id JOIN accounts a ON a.id=vc.account_id
    WHERE a.customer_id=$1 AND s.status='late'`,[a.customer_id])
  :{rows:[{late:0}]};
 const scoreInput={createdAt:a.customer_created_at,balanceCents:a.balance_cents,operations:a.ops,
  onTimePayments:payments.rows[0]?.on_time||0,latePayments:Number(payments.rows[0]?.late_paid||0),
  overduePayments:Number(payments.rows[0]?.overdue||0)+Number(cardLate.rows[0]?.late||0),
  inactivityDays:a.last_activity?Math.max(0,Math.floor((Date.now()-new Date(a.last_activity).getTime())/86400000)):0};
 const score=a.customer_kind==='business'?businessScoreFor(scoreInput):scoreFor(scoreInput);
 const products=a.customer_kind==='personal'
  ?(await client.query("SELECT * FROM card_products WHERE is_active=true AND card_type='debit' ORDER BY sort_order")).rows
  :[];
 const days=Math.max(0,Math.floor((Date.now()-new Date(a.customer_created_at).getTime())/86400000));
 const amount=BigInt(a.balance_cents||0);
 return {score,kind:a.customer_kind,scoreModel:a.customer_kind==='business'?'business':'personal',balanceCents:a.balance_cents,products:products.map(p=>{
  const reasons=[];
  if(a.customer_kind!=='personal')reasons.push('Solo personas físicas');
  if(Number(score)<Number(p.min_score))reasons.push('Score mínimo: '+p.min_score);
  if(amount<BigInt(p.min_balance_cents))reasons.push('Saldo promedio virtual requerido: $'+Number(BigInt(p.min_balance_cents)/100n).toLocaleString('es-MX'));
  if(days<p.min_age_days)reasons.push('Antigüedad: '+p.min_age_days+' días');
  return {code:p.code,name:p.display_name,description:p.description,cashbackBps:p.cashback_bps,
   annualYieldBps:p.annual_yield_bps,eligible:reasons.length===0,reasons};
 })};
}
function luhnValid(s){let sum=0,double=false;for(let i=s.length-1;i>=0;i--){let n=+s[i];if(double){n*=2;if(n>9)n-=9;}sum+=n;double=!double;}return sum%10===0;}
export function demoCardNumber(){
 let n='9999';for(let i=0;i<12;i++)n+=crypto.randomInt(10);
 if(luhnValid(n))n=n.slice(0,-1)+String((Number(n[15])+1)%10);
 return n;
}
export async function issueCard(c,{accountId,productCode='base',actorId}){
 const ent=await eligibility(c,accountId);
 if(!ent)throw Object.assign(new Error('Cuenta no encontrada'),{public:true,status:404});
 // Business customers are never eligible for card products. Keep this invariant
 // in the issuance service so no current or future route can bypass the UI rules.
 if(ent.kind!=='personal')throw Object.assign(new Error('Las cuentas empresariales Business no admiten tarjetas de ningún tipo.'),{public:true,status:422});
 const product=ent.products.find(p=>p.code===productCode);
 if(!product||!product.eligible)throw Object.assign(new Error('Producto no disponible para este perfil: '+(product?.reasons.join('; ')||productCode)),{public:true,status:422});
 const existing=await c.query("SELECT id FROM virtual_cards WHERE account_id=$1 AND product_code=$2 AND status='active' FOR UPDATE",[accountId,productCode]);
 if(existing.rows.length)throw Object.assign(new Error('El cliente ya tiene una tarjeta activa de este producto. Puede contratar otro producto elegible sin cancelar sus tarjetas actuales.'),{public:true,status:409});
 const expiry=new Date();expiry.setUTCFullYear(expiry.getUTCFullYear()+3);
 const v=await c.query("INSERT INTO virtual_cards(account_id,card_number,expires_month,expires_year,product_code) VALUES($1,$2,$3,$4,$5) RETURNING id",[
  accountId,demoCardNumber(),expiry.getUTCMonth()+1,expiry.getUTCFullYear(),productCode]);
 await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'issue_virtual_card',$2)",[actorId,v.rows[0].id]);
 return {cardId:v.rows[0].id,productCode,score:ent.score};
}
