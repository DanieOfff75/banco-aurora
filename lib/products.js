import crypto from 'node:crypto';
export function scoreFor({createdAt,balanceCents,operations}){
 const days=Math.max(0,Math.floor((Date.now()-new Date(createdAt).getTime())/86400000));
 const balance=Number(BigInt(balanceCents||0)/100n);
 const points=Math.max(500,Math.min(1000,500+Math.min(days*2,120)+Math.min(Math.floor(balance/250),110)+Math.min(Number(operations||0)*4,270)));\n return Number((points/100).toFixed(2));
}
export async function eligibility(client,accountId){
 const q=await client.query(`SELECT a.id,a.kind,a.status,a.created_at,c.kind as customer_kind,
   COALESCE((SELECT SUM(amount_cents) FROM postings WHERE account_id=a.id),0)::text AS balance_cents,
   (SELECT COUNT(DISTINCT operation_id) FROM postings WHERE account_id=a.id) AS ops
   FROM accounts a JOIN customers c ON c.id=a.customer_id WHERE a.id=$1`,[accountId]);
 const a=q.rows[0];if(!a)return null;
 const score=scoreFor({createdAt:a.created_at,balanceCents:a.balance_cents,operations:a.ops});
 const products=(await client.query("SELECT * FROM card_products WHERE is_active=true AND card_type='debit' ORDER BY sort_order")).rows;
 const days=Math.max(0,Math.floor((Date.now()-new Date(a.created_at).getTime())/86400000));
 const amount=BigInt(a.balance_cents||0);
 return {score,kind:a.customer_kind,balanceCents:a.balance_cents,products:products.map(p=>{
  const reasons=[];
  if(a.customer_kind!=='personal')reasons.push('Solo personas físicas');
  if(score<p.min_score)reasons.push('Score mínimo: '+p.min_score);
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
