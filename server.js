import express from 'express';
import helmet from 'helmet';
import pg from 'pg';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sha256,hashPassword,checkPassword,newToken,newTotpSecret,verifyTotp,parseCents,centsToMoney} from './crypto.js';
import {registerVirtualBanking} from './lib/virtual-banking.js';
import {registerServicing} from './lib/servicing.js';
import {registerCreditOffers} from './lib/credit-offers.js';
import {registerPolar,verifyPolarCode} from './lib/polar.js';
import {issueCard} from './lib/products.js';
import {issueContract,registerContracts,CONTRACT_VERSION} from './lib/contracts.js';
import {registerCustomerPortal} from './lib/customer-portal.js';
import {registerAccountClosures} from './lib/account-closures.js';
const {Pool}=pg;
// Preview environments may intentionally omit DATABASE_URL to avoid sharing production data.
const databaseConfigured=Boolean(process.env.DATABASE_URL);
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.PGSSL==='true'?{rejectUnauthorized:true}:undefined,max:databaseConfigured?10:1,connectionTimeoutMillis:3000});
const app=express();app.disable('x-powered-by');app.use(helmet({contentSecurityPolicy:false}));app.use(express.json({limit:'16kb'}));app.use(express.urlencoded({extended:false,limit:'16kb'}));
const root=path.dirname(fileURLToPath(import.meta.url));
const cookies=req=>Object.fromEntries((req.headers.cookie||'').split(';').filter(Boolean).map(x=>{const i=x.indexOf('=');return [x.slice(0,i).trim(),x.slice(i+1).trim()]}));
function setSessionCookie(res,token){res.cookie('aurora_session',token,{httpOnly:true,secure:process.env.SESSION_SECURE==='true',sameSite:'strict',maxAge:8*60*60*1000,path:'/'});}
function err(res,error){const e=error instanceof Error?error:new Error('Error inesperado');if(!databaseConfigured)return res.status(503).json({error:'Base de datos no configurada en este entorno de pruebas'});if(e.public) return res.status(e.status||400).json({error:e.message});console.error('Operation failure',e);if(['ETIMEDOUT','ECONNREFUSED','ENETUNREACH','EHOSTUNREACH'].includes(e.code)||e.errors?.some(x=>['ETIMEDOUT','ECONNREFUSED','ENETUNREACH','EHOSTUNREACH'].includes(x.code)))return res.status(503).json({error:'Sin conexión con la base de datos. Verifica DATABASE_URL en Vercel y utiliza el Transaction pooler de Supabase.'});return res.status(500).json({error:'No fue posible completar la operación'});}
function fail(message,status=400){const e=new Error(message);e.status=status;e.public=true;throw e;}

const limited=new Map();function throttle(req,res,next){const key=req.ip+'|'+(req.body?.email||'');const now=Date.now();const state=limited.get(key)||{n:0,until:now+60000};if(now>state.until){state.n=0;state.until=now+60000;}state.n++;limited.set(key,state);if(state.n>12)return res.status(429).json({error:'Demasiados intentos, inténtalo más tarde'});next();}
app.use('/api',(req,res,next)=>{if(['POST','PATCH','PUT','DELETE'].includes(req.method)){
  const origin=req.headers.origin;const host=req.headers.host;
  if(origin&&new URL(origin).host!==host)return res.status(403).json({error:'Origen no permitido'});
}next();});
/* One-time, time-limited first-operator enrollment. No password or TOTP seed is stored in source control. */
function toBase32(hex){
 const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,buffer=0,out='';
 for(const b of Buffer.from(hex,'hex')){buffer=(buffer<<8)|b;bits+=8;while(bits>=5){out+=chars[(buffer>>>(bits-5))&31];bits-=5;}}
 if(bits)out+=chars[(buffer<<(5-bits))&31];return out;
}
function requireBootstrap(row,token){
 if(!row||row.used_at||new Date(row.expires_at).getTime()<Date.now()||
   typeof token!=='string'||token.length>128)fail('La activación ya no está disponible',403);
 const a=Buffer.from(row.token_hash,'hex'),b=Buffer.from(sha256(token),'hex');
 if(a.length!==b.length||!crypto.timingSafeEqual(a,b))fail('Código de activación inválido',403);
}
app.get('/api/setup/status',async(req,res)=>{try{
 const r=await pool.query("SELECT EXISTS(SELECT 1 FROM users WHERE role='staff' AND staff_active=true) AS active, EXISTS(SELECT 1 FROM bank_bootstrap WHERE id=1 AND used_at IS NULL AND expires_at>now()) AS available");
 res.json({enabled:!r.rows[0].active&&r.rows[0].available});
 }catch(e){err(res,e);}});
app.post('/api/setup/start',throttle,async(req,res)=>{try{
 const {token,email,password}=req.body||{};
 const mail=String(email||'').trim().toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)||mail.length>180)fail('Correo electrónico inválido');
 const hash=hashPassword(password);
 const result=await tx(async c=>{
   const r=await c.query('SELECT * FROM bank_bootstrap WHERE id=1 FOR UPDATE');const b=r.rows[0];requireBootstrap(b,token);
   const active=await c.query("SELECT EXISTS(SELECT 1 FROM users WHERE role='staff' AND staff_active=true) AS yes");
   if(active.rows[0].yes)fail('El administrador inicial ya está activo',409);
   const secret=newTotpSecret();
   let user;
   if(b.claimed_by){
     const updated=await c.query("UPDATE users SET email=$1,password_hash=$2,totp_secret=$3,staff_active=false,must_change_password=false WHERE id=$4 AND role='staff' RETURNING id",[mail,hash,secret,b.claimed_by]);user=updated.rows[0];
   }else{
     const created=await c.query("INSERT INTO users(email,password_hash,role,totp_secret,staff_active) VALUES($1,$2,'staff',$3,false) RETURNING id",[mail,hash,secret]);user=created.rows[0];
     await c.query('UPDATE bank_bootstrap SET claimed_by=$1 WHERE id=1',[user.id]);
   }
   if(!user)fail('No fue posible iniciar la activación');
   return {totpSecret:toBase32(secret),email:mail};
 });
 res.json(result);
 }catch(e){err(res,e);}});
app.post('/api/setup/activate',throttle,async(req,res)=>{try{
 const {token,code}=req.body||{};
 await tx(async c=>{
   const r=await c.query('SELECT * FROM bank_bootstrap WHERE id=1 FOR UPDATE');const b=r.rows[0];requireBootstrap(b,token);
   if(!b.claimed_by)fail('Primero registra el administrador');
   const user=await c.query("SELECT * FROM users WHERE id=$1 AND role='staff' FOR UPDATE",[b.claimed_by]);
   if(!user.rows[0]||!verifyTotp(user.rows[0].totp_secret,String(code||'')))fail('Código del autenticador incorrecto',403);
   await c.query('UPDATE users SET staff_active=true WHERE id=$1',[b.claimed_by]);
   await c.query('UPDATE bank_bootstrap SET used_at=now(),token_hash=NULL WHERE id=1');
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'bootstrap_staff',$1)",[b.claimed_by]);
 });
 res.json({ok:true});
 }catch(e){err(res,e);}});


async function auth(req,res,next){try{const token=cookies(req).aurora_session;if(!token)return res.status(401).json({error:'Inicia sesión'});
 const {rows}=await pool.query('SELECT u.id,u.email,u.role,u.customer_id,u.totp_secret,u.polar_pin_hash,u.must_change_password FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()',[sha256(token)]);
 if(!rows[0])return res.status(401).json({error:'Sesión vencida'});req.user=rows[0];next();}catch(e){err(res,e);}}
function role(which){return (req,res,next)=>req.user.role===which?next():res.status(403).json({error:'Acceso no autorizado'});}
function guardPassword(req,res,next){
 if(req.user.must_change_password)return res.status(403).json({error:'Actualiza tu contraseña primero'});
 // Express exposes the full mounted path here (for example /api/contracts).
 // Normalize it before applying the mandatory-contract gate so customers can
 // always reach profile, notifications, and contract acceptance while pending.
 const pathName=(req.path||'').replace(/^\\/api(?=\\/|$)/,'')||'/';
 const termsExempt=['/contracts','/profile','/notifications','/password','/polar/status','/polar/enroll','/polar/recover','/me','/logout'];
 if(req.user.role!=='client'||termsExempt.some(p=>pathName===p||pathName.startsWith(p+'/'))||(pathName==='/closures'&&req.method==='GET')||(pathName.startsWith('/closures/')&&req.method==='GET'))return next();
 pool.query(`SELECT EXISTS(SELECT 1 FROM accounts a WHERE a.customer_id=$1 AND a.status='active'
  AND NOT EXISTS(SELECT 1 FROM account_contracts d WHERE d.account_id=a.id AND d.version=$2 AND d.accepted_at IS NOT NULL)) AS pending`,[req.user.customer_id,CONTRACT_VERSION])
 .then(r=>r.rows[0]?.pending?res.status(428).json({error:'Debes revisar y aceptar el contrato actualizado para continuar'}):next())
 .catch(e=>err(res,e));
}
async function tx(fn){const c=await pool.connect();try{await c.query('BEGIN');const r=await fn(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
const m=centsToMoney;
app.post('/api/login',throttle,async(req,res)=>{try{
 const email=String(req.body?.email||'').trim().toLowerCase(),password=req.body?.password,code=req.body?.code;
 if(!email||typeof password!=='string')fail('Credenciales inválidas');
 const {rows}=await pool.query('SELECT * FROM users WHERE email=$1',[email]);const u=rows[0];
 if(!u||u.locked_until&&new Date(u.locked_until)>new Date()||!checkPassword(password,u.password_hash)){
   if(u)await pool.query(`UPDATE users SET failed_attempts=failed_attempts+1,locked_until=CASE WHEN failed_attempts>=4 THEN now()+interval '15 minutes' ELSE locked_until END WHERE id=$1`,[u.id]);
   fail('Credenciales inválidas o acceso temporalmente bloqueado',401);
 }
 if(!['staff','client'].includes(req.body?.portal)||u.role!==req.body.portal)fail('Este tipo de cuenta requiere su portal de acceso correspondiente',403);
 if(u.role==='staff'&&!u.staff_active)fail('La cuenta de sucursal no ha sido activada',403);
 const requiresAuthenticator=u.role!=='client'||!u.polar_pin_hash;
 if(requiresAuthenticator&&(!u.totp_secret||!verifyTotp(u.totp_secret,code)))fail('Código de autenticador inválido. Es obligatorio hasta activar Clave Polar.',401);
 await pool.query('UPDATE users SET failed_attempts=0,locked_until=NULL WHERE id=$1',[u.id]);
 const token=newToken();await pool.query("INSERT INTO sessions(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '8 hours')",[u.id,sha256(token)]);
 setSessionCookie(res,token);res.json({role:u.role,must_change_password:u.must_change_password});
 }catch(e){err(res,e);}});
app.post('/api/logout',auth,async(req,res)=>{try{await pool.query('DELETE FROM sessions WHERE token_hash=$1',[sha256(cookies(req).aurora_session)]);res.clearCookie('aurora_session',{path:'/'});res.json({ok:true});}catch(e){err(res,e);}});
app.get('/api/me',auth,(req,res)=>res.json({email:req.user.email,role:req.user.role,must_change_password:req.user.must_change_password}));
app.post('/api/password',auth,async(req,res)=>{try{const old=req.body?.oldPassword,updated=req.body?.newPassword;if(typeof updated!=='string'||updated.length<12||updated.length>128)fail('La nueva contraseña debe tener entre 12 y 128 caracteres',422);const r=await pool.query('SELECT password_hash FROM users WHERE id=$1',[req.user.id]);if(!checkPassword(old,r.rows[0].password_hash))fail('Contraseña anterior incorrecta',403);const hash=hashPassword(updated);await pool.query('UPDATE users SET password_hash=$1,must_change_password=false WHERE id=$2',[hash,req.user.id]);res.json({ok:true});}catch(e){err(res,e);}});
app.get('/api/accounts',auth,guardPassword,async(req,res)=>{try{
 const customer=req.user.role==='client'?req.user.customer_id:null;
 const query=customer?`SELECT a.id,a.account_no,a.branch_account_no,a.interbank_demo_id,a.bic_demo,a.branch_route_demo,a.kind,a.status,a.currency,c.legal_name,c.customer_no,COALESCE((d.document_json->'accountCredential'->>'requested')::boolean,false) account_credential_requested,COALESCE(sum(p.amount_cents),0)::text balance FROM accounts a JOIN customers c ON c.id=a.customer_id LEFT JOIN LATERAL (SELECT document_json FROM account_contracts WHERE account_id=a.id ORDER BY issued_at DESC LIMIT 1) d ON true LEFT JOIN postings p ON p.account_id=a.id WHERE a.customer_id=$1 GROUP BY a.id,c.legal_name,c.customer_no,d.document_json ORDER BY a.created_at DESC`:
 `SELECT a.id,a.account_no,a.branch_account_no,a.interbank_demo_id,a.bic_demo,a.branch_route_demo,a.kind,a.status,a.currency,c.legal_name,c.customer_no,COALESCE((d.document_json->'accountCredential'->>'requested')::boolean,false) account_credential_requested,COALESCE(sum(p.amount_cents),0)::text balance FROM accounts a JOIN customers c ON c.id=a.customer_id LEFT JOIN LATERAL (SELECT document_json FROM account_contracts WHERE account_id=a.id ORDER BY issued_at DESC LIMIT 1) d ON true LEFT JOIN postings p ON p.account_id=a.id GROUP BY a.id,c.legal_name,c.customer_no,d.document_json ORDER BY a.created_at DESC LIMIT 100`;
 const r=await pool.query(query,customer?[customer]:[]);res.json(r.rows.map(x=>({...x,balance:m(x.balance)})));
 }catch(e){err(res,e);}});
function accountCredentialView(row){if(!row.credential_reference)fail('La cuenta existe, pero aún no tiene tarjetón emitido. Usa “Generar tarjetón para cuenta existente”.',409);return {reference:row.credential_reference,holder:row.legal_name,customerNo:row.customer_no,barcodeValue:row.customer_no,kind:row.kind,status:row.status,currency:row.currency,accountMasked:'•••• '+String(row.account_no||'').slice(-4),openedAt:row.created_at,warning:'Documento informativo. El EAN-13 identifica al cliente; no acredita identidad ni autoriza operaciones. Ventanilla debe seleccionar una cuenta activa.'};}
app.post('/api/staff/account-card/issue',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const accountNo=String(req.body?.accountNo||'').trim(),code=String(req.body?.code||'');
 if(accountNo.length<8||accountNo.length>32||!/^\d{6}$/.test(code))fail('Cuenta o código de autenticador inválidos',422);
 if(!verifyTotp(req.user.totp_secret,code))fail('Código de autenticador de sucursal incorrecto',403);
 const result=await tx(async c=>{const found=await c.query("SELECT id FROM accounts WHERE (account_no=$1 OR branch_account_no=$1) AND status<>'closed' FOR UPDATE",[accountNo]);if(!found.rows[0])fail('No se encontró una cuenta vigente con ese número',404);const accountId=found.rows[0].id,reference='AUR-A-'+accountId;const issued=await c.query(`INSERT INTO public.account_credentials(account_id,reference,issued_by) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET issued_by=EXCLUDED.issued_by,issued_at=now() RETURNING reference,issued_at`,[accountId,reference,req.user.id]);await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'issue_account_credential',$2)",[req.user.id,accountId]);return {accountId,reference:issued.rows[0].reference,issuedAt:issued.rows[0].issued_at};});
 res.setHeader('Cache-Control','no-store');res.status(201).json(result);
 }catch(e){err(res,e);}});
app.post('/api/staff/account-card/lookup',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const reference=String(req.body?.reference||'').trim();
 if(!reference||reference.length>100)fail('Captura una referencia válida',422);
 let where,args;
 const barcode=reference.match(/^AUR-A-([0-9a-f-]{36})$/i);
 if(barcode){where='a.id=$1';args=[barcode[1]];}
 else if(/^[0-9]{8,24}$/.test(reference)){where='(a.account_no=$1 OR a.branch_account_no=$1)';args=[reference];}
 else fail('Escanea el código AUR-A o captura el número de cuenta',422);
 const r=await pool.query('SELECT a.id,a.account_no,a.kind,a.status,a.currency,a.created_at,c.legal_name,c.customer_no,ac.reference AS credential_reference FROM accounts a JOIN customers c ON c.id=a.customer_id LEFT JOIN public.account_credentials ac ON ac.account_id=a.id WHERE '+where+' LIMIT 1',args);
 if(!r.rows[0])fail('No se encontró la cuenta',404);
 res.setHeader('Cache-Control','no-store');res.json(accountCredentialView(r.rows[0]));
 }catch(e){err(res,e);}});
app.get('/api/account-card/:id',auth,guardPassword,async(req,res)=>{try{
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.id))fail('Cuenta inválida',422);
 if(!['client','staff'].includes(req.user.role))fail('Acceso no autorizado',403);
 const args=req.user.role==='client'?[req.params.id,req.user.customer_id]:[req.params.id];
 const ownership=req.user.role==='client'?' AND a.customer_id=$2':'';
 const r=await pool.query('SELECT a.id,a.account_no,a.kind,a.status,a.currency,a.created_at,c.legal_name,ac.reference AS credential_reference FROM accounts a JOIN customers c ON c.id=a.customer_id LEFT JOIN public.account_credentials ac ON ac.account_id=a.id WHERE a.id=$1'+ownership+' LIMIT 1',args);
 if(!r.rows[0])fail('Cuenta no encontrada',404);
 res.setHeader('Cache-Control','no-store');res.json(accountCredentialView(r.rows[0]));
 }catch(e){err(res,e);}});
app.get('/api/operations',auth,guardPassword,async(req,res)=>{try{
 const limit=30;const filter=req.user.role==='client'?`AND (a.customer_id=$1 OR EXISTS(SELECT 1 FROM payment_intents pi JOIN virtual_cards vc ON vc.id=pi.card_id JOIN accounts ca ON ca.id=vc.account_id WHERE pi.operation_id=o.id AND ca.customer_id=$1) OR EXISTS(SELECT 1 FROM credit_card_transactions ct JOIN virtual_cards cv ON cv.id=ct.card_id JOIN accounts ca ON ca.id=cv.account_id WHERE ct.operation_id=o.id AND ca.customer_id=$1))` : '';
 const args=req.user.role==='client'?[req.user.customer_id]:[];
 const r=await pool.query(`SELECT DISTINCT o.id,o.receipt_reference,o.operation_type,o.description,o.amount_cents::text,o.destination_label,o.created_at FROM operations o LEFT JOIN postings p ON p.operation_id=o.id LEFT JOIN accounts a ON a.id=p.account_id WHERE (a.id IS NOT NULL OR EXISTS(SELECT 1 FROM payment_intents pi WHERE pi.operation_id=o.id AND pi.card_id IS NOT NULL) OR EXISTS(SELECT 1 FROM credit_card_transactions ct WHERE ct.operation_id=o.id)) ${filter} ORDER BY o.created_at DESC LIMIT ${limit}`,args);
 res.json(r.rows.map(x=>({...x,amount:m(x.amount_cents)})));
 }catch(e){err(res,e);}});
app.post('/api/staff/customers',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const {kind,legalName,email,taxId,accountKind,wantsCard,cardProduct,wantsAccountCredential}=req.body||{};
 if(!['personal','business'].includes(kind)||!['checking','savings','business'].includes(accountKind)||
   (kind==='business'&&accountKind!=='business')||(kind==='business'&&wantsCard==='yes')||String(legalName||'').trim().length<5||!/^\S+@\S+\.\S+$/.test(String(email||'')))fail('Datos de alta inválidos');
 const e=String(email).toLowerCase().trim(),normalizedTaxId=String(taxId||'').trim().toUpperCase()||null,temp=crypto.randomBytes(16).toString('base64url');
 const result=await tx(async c=>{
   const matches=await c.query(`SELECT id,customer_no,kind,legal_name,tax_id,contact_email
    FROM customers
    WHERE ($1::text IS NOT NULL AND upper(tax_id)=upper($1)) OR lower(contact_email)=lower($2)
    FOR UPDATE`,[normalizedTaxId,e]);
   if(matches.rows.length>1)fail('Los datos fiscales o el correo coinciden con más de un expediente. Revisa el expediente antes de abrir otra cuenta.',409);
   const emailOwner=await c.query('SELECT customer_id FROM users WHERE lower(email)=lower($1) FOR UPDATE',[e]);
   if(emailOwner.rows[0]&&emailOwner.rows[0].customer_id!==matches.rows[0]?.id)fail('El correo ya está asociado a otro cliente. No se creará un expediente duplicado.',409);
   let customer,customerNo,credentialsIssued=false,totpSecret=null;
   if(matches.rows[0]){
    const existing=matches.rows[0];
    if(existing.kind!==kind)fail('El identificador ya pertenece a un expediente de otro tipo de cliente.',409);
    if(normalizedTaxId&&existing.tax_id&&existing.tax_id.toUpperCase()!==normalizedTaxId)fail('El RFC/identificador fiscal no coincide con el expediente existente.',409);
    if(existing.legal_name.trim().toLocaleLowerCase('es-MX')!==String(legalName).trim().toLocaleLowerCase('es-MX'))fail('El nombre no coincide con el expediente existente. Actualiza primero los datos del cliente.',409);
    customer=existing.id;customerNo=existing.customer_no;
    if((!existing.tax_id&&normalizedTaxId)||String(existing.contact_email||'').toLowerCase()!==e){
     await c.query('UPDATE customers SET tax_id=COALESCE(tax_id,$2),contact_email=$3 WHERE id=$1',[customer,normalizedTaxId,e]);
    }
    const existingUser=await c.query("SELECT id,email FROM users WHERE customer_id=$1 AND role='client' FOR UPDATE",[customer]);
    if(existingUser.rows[0]){
     if(existingUser.rows[0].email.toLowerCase()!==e)fail('El cliente ya tiene acceso con otro correo. Conserva el correo registrado para vincular la nueva cuenta.',409);
    }else{
     totpSecret=newTotpSecret();
     await c.query("INSERT INTO users(email,password_hash,role,customer_id,totp_secret,must_change_password) VALUES($1,$2,'client',$3,$4,true)",[e,hashPassword(temp),customer,totpSecret]);
     credentialsIssued=true;
    }
   }else{
    totpSecret=newTotpSecret();
    const cr=await c.query('INSERT INTO customers(kind,legal_name,tax_id,contact_email,created_by) VALUES($1,$2,$3,$4,$5) RETURNING id,customer_no',[kind,legalName.trim(),normalizedTaxId,e,req.user.id]);
    customer=cr.rows[0].id;customerNo=cr.rows[0].customer_no;
    await c.query("INSERT INTO users(email,password_hash,role,customer_id,totp_secret,must_change_password) VALUES($1,$2,'client',$3,$4,true)",[e,hashPassword(temp),customer,totpSecret]);
    credentialsIssued=true;
   }
   const acc='90'+String(BigInt('0x'+crypto.randomBytes(9).toString('hex'))%10000000000000000n).padStart(16,'0');
   const a=await c.query('INSERT INTO accounts(customer_id,account_no,kind) VALUES($1,$2,$3) RETURNING id,account_no',[customer,acc,accountKind]);
   const accountCredentialRequested=wantsAccountCredential==='yes';
   const contract=await issueContract(c,a.rows[0].id,req.user.id,kind==='personal'&&wantsCard==='yes'?(cardProduct||'base'):null,accountCredentialRequested);
   let debitCard=null;
   if(kind==='personal'&&wantsCard==='yes')debitCard=await issueCard(c,{accountId:a.rows[0].id,productCode:cardProduct||'base',actorId:req.user.id});
   await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,$2,$3)",[req.user.id,matches.rows[0]?'open_additional_customer_account':'create_customer',customer]);
   let credential=null;
   if(accountCredentialRequested){
    const issued=await c.query("INSERT INTO public.account_credentials(account_id,reference,issued_by) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET issued_by=EXCLUDED.issued_by,issued_at=now() RETURNING reference",[a.rows[0].id,'AUR-A-'+a.rows[0].id,req.user.id]);
    credential={requested:true,reference:issued.rows[0].reference,accountId:a.rows[0].id};
   }
   return {customerId:customer,customerNo,credentialsIssued,totpSecretHex:totpSecret,account:a.rows[0].account_no,card:debitCard,accountCredential:credential||{requested:false},contract:{id:contract.id,folio:contract.folio,issuedAt:contract.issued_at}};
 });
 const totpUri=result.credentialsIssued?`otpauth://totp/BancoAurora:${encodeURIComponent(e)}?secret=${base32(Buffer.from(result.totpSecretHex,'hex'))}&issuer=BancoAurora&digits=6&period=30`:null;
 const totpQrDataUrl=totpUri?await QRCode.toDataURL(totpUri,{errorCorrectionLevel:'M',margin:1,width:240}):null;
 res.setHeader('Cache-Control','no-store');res.status(201).json({...result,email:e,temporaryPassword:result.credentialsIssued?temp:null,totpSecret:result.credentialsIssued?toBase32(result.totpSecretHex):null,totpUri,totpQrDataUrl});
 }catch(e){err(res,e);}});
function base32(buf){const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,val=0,out='';for(const b of buf){val=(val<<8)|b;bits+=8;while(bits>=5){out+=alphabet[(val>>>(bits-5))&31];bits-=5;}}if(bits)out+=alphabet[(val<<(5-bits))&31];return out;}
async function move(c,{actor,kind,amount,from,to,description,destination,key}){
 const existing=await c.query('SELECT id,receipt_reference FROM operations WHERE actor_id=$1 AND idempotency_key=$2',[actor,key]);if(existing.rows.length)return {operationId:existing.rows[0].id,reference:existing.rows[0].receipt_reference,repeat:true};
 const ids=[from,to].filter(Boolean).sort();for(const id of ids)await c.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[id]);
 if(from){const f=await c.query('SELECT id,status,customer_id FROM accounts WHERE id=$1',[from]);if(!f.rows[0]||f.rows[0].status!=='active')fail('Cuenta origen no disponible');
  const bal=await c.query('SELECT COALESCE(sum(amount_cents),0)::text AS total FROM postings WHERE account_id=$1',[from]);if(BigInt(bal.rows[0].total)<amount)fail('Saldo insuficiente');}
 if(to){const t=await c.query('SELECT status FROM accounts WHERE id=$1',[to]);if(!t.rows[0]||t.rows[0].status!=='active')fail('Cuenta destino no disponible');}
 const op=await c.query('INSERT INTO operations(actor_id,operation_type,idempotency_key,amount_cents,description,destination_label) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,receipt_reference',[actor,kind,key,amount.toString(),description,destination||null]);const id=op.rows[0].id;
 const postings=kind==='deposit'?[[to,null,amount],[null,'cash_sim',-amount]]:['internal','card_payment'].includes(kind)?[[from,null,-amount],[to,null,amount]]:[[from,null,-amount],[null,'external_sim',amount]];
 for(const [account,bucket,n] of postings)await c.query('INSERT INTO postings(operation_id,account_id,clearing_bucket,amount_cents) VALUES($1,$2,$3,$4)',[id,account,bucket,n.toString()]);
 await c.query('INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,$2,$3)',[actor,kind,id]);return {operationId:id,reference:op.rows[0].receipt_reference,repeat:false};
}
app.post('/api/staff/deposit',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const accountId=String(req.body?.accountId||'');
 const a=accountId?await pool.query("SELECT a.id,c.customer_no FROM accounts a JOIN customers c ON c.id=a.customer_id WHERE a.id=$1 AND a.status='active'",[accountId]):await pool.query("SELECT a.id,c.customer_no FROM accounts a JOIN customers c ON c.id=a.customer_id WHERE (a.account_no=$1 OR a.branch_account_no=$1 OR a.interbank_demo_id=$1) AND a.status='active'",[req.body?.accountNo]);
 if(!a.rows[0])fail('Selecciona una cuenta activa del cliente',404);
 if(req.body?.customerNo&&req.body.customerNo!==a.rows[0].customer_no)fail('La cuenta seleccionada no pertenece al número de cliente escaneado',403);
 const amount=parseCents(req.body?.amount);const key=String(req.body?.key||'');if(!/^[a-zA-Z0-9_-]{12,80}$/.test(key))fail('Identificador de operación inválido');
 const isInstitutional=req.body?.purpose==='ithla_cash_transfer';
 if(isInstitutional&&!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))fail('Para depósitos de caja ITHLA se requiere el autenticador de sucursal',403);
 const r=await tx(async c=>{
   let merchant=null;
   if(isInstitutional){
     const m=await c.query("SELECT id,destination_account_id FROM merchant_links WHERE merchant_key='ITHLA' AND status='active'");
     merchant=m.rows[0];
     if(!merchant||merchant.destination_account_id!==a.rows[0].id)fail('Solo se permite depositar caja ITHLA en la cuenta institucional autorizada',422);
   }
   const result=await move(c,{actor:req.user.id,kind:'deposit',amount,to:a.rows[0].id,
     description:isInstitutional?'Depósito de caja institucional ITHLA · traspaso a banco':'Depósito de ventanilla',key});
   if(isInstitutional)await c.query("INSERT INTO institutional_cash_deposits(operation_id,merchant_link_id,registered_by) VALUES($1,$2,$3) ON CONFLICT(operation_id) DO NOTHING",
     [result.operationId,merchant.id,req.user.id]);
   return {...result,institutionalCashDeposit:isInstitutional};
 });res.json(r);
 }catch(e){err(res,e);}});
app.post('/api/transfer',auth,role('client'),guardPassword,async(req,res)=>{try{
 const {fromAccount,toAccount,destinationBank,amount,description,code,key}=req.body||{};
 await verifyPolarCode(pool,req.user.id,code);
 if(!/^[a-zA-Z0-9_-]{12,80}$/.test(String(key||'')))fail('Identificador de operación inválido');
 if(String(description||'').length>150)fail('Concepto demasiado largo');
 const f=await pool.query('SELECT id FROM accounts WHERE (account_no=$1 OR branch_account_no=$1 OR interbank_demo_id=$1) AND customer_id=$2',[fromAccount,req.user.customer_id]);if(!f.rows[0])fail('Cuenta origen no autorizada',403);
 const external=destinationBank&&destinationBank!=='AURORA';let targetId=null;
 if(external){if(!/^[0-9]{16,18}$/.test(String(toAccount||''))||String(destinationBank).length>50)fail('Datos de destino inválidos');}
 else{const t=await pool.query('SELECT id FROM accounts WHERE account_no=$1 OR branch_account_no=$1 OR interbank_demo_id=$1',[toAccount]);if(!t.rows[0])fail('Cuenta destino no encontrada');targetId=t.rows[0].id;if(targetId===f.rows[0].id)fail('Origen y destino deben ser diferentes');}
 const r=await tx(c=>move(c,{actor:req.user.id,kind:external?'external':'internal',from:f.rows[0].id,to:targetId,amount:parseCents(amount),description:String(description||'Transferencia'),destination:external?`${destinationBank} · ${toAccount}`:toAccount,key}));res.json(r);
 }catch(e){err(res,e);}});
// Verified operation details are private: staff or an owner of a posted account only.
app.get('/api/receipts/:reference',auth,guardPassword,async(req,res)=>{try{
 const reference=String(req.params.reference||'').trim().toUpperCase();
 if(!/^AU-[0-9A-F]{32}$/.test(reference))fail('Referencia inválida');
 const r=await pool.query(`SELECT o.id,o.receipt_reference,o.operation_type,o.description,
  o.amount_cents::text,o.destination_label,o.created_at,o.actor_id,
  (EXISTS(SELECT 1 FROM postings p JOIN accounts a ON a.id=p.account_id WHERE p.operation_id=o.id AND a.customer_id=$2) OR EXISTS(SELECT 1 FROM payment_intents pi JOIN virtual_cards vc ON vc.id=pi.card_id JOIN accounts a ON a.id=vc.account_id WHERE pi.operation_id=o.id AND a.customer_id=$2) OR EXISTS(SELECT 1 FROM credit_card_transactions ct JOIN virtual_cards vc ON vc.id=ct.card_id JOIN accounts a ON a.id=vc.account_id WHERE ct.operation_id=o.id AND a.customer_id=$2)) AS belongs
 FROM operations o WHERE upper(o.receipt_reference)=$1`,[reference,req.user.customer_id||null]);
 const op=r.rows[0];if(!op||req.user.role!=='staff'&&!op.belongs)fail('Comprobante no disponible',404);
 res.json({reference:op.receipt_reference,operationType:op.operation_type,description:op.description,
 amount:centsToMoney(op.amount_cents),currency:'MXN',createdAt:op.created_at,status:'confirmed',
 destination:op.destination_label||null});
 }catch(e){err(res,e);}});
app.post('/api/staff/access-recovery/lookup',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const identifier=String(req.body?.identifier||'').trim();
 if(identifier.length<4||identifier.length>180)fail('Captura correo o número de cuenta válido',422);
 const r=await pool.query(`SELECT DISTINCT a.id account_id,a.account_no,a.branch_account_no,a.kind,a.status,c.id customer_id,c.legal_name,c.contact_email,u.id user_id,u.email
  FROM accounts a JOIN customers c ON c.id=a.customer_id JOIN users u ON u.customer_id=c.id AND u.role='client'
  WHERE lower(u.email)=lower($1) OR lower(c.contact_email)=lower($1) OR a.account_no=$1 OR a.branch_account_no=$1
  ORDER BY c.legal_name,a.account_no LIMIT 30`,[identifier]);
 res.setHeader('Cache-Control','no-store');res.json(r.rows.map(x=>({...x,account_masked:'•••• '+String(x.account_no).slice(-4)})));
 }catch(e){err(res,e);}});
app.post('/api/staff/access-recovery',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const accountId=String(req.body?.accountId||''),reason=String(req.body?.reason||'').trim();
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(accountId)||reason.length<8||reason.length>500)fail('Selecciona una cuenta e indica el motivo de recuperación',422);
 const result=await tx(async c=>{
  const found=await c.query(`SELECT a.id account_id,a.account_no,a.kind,a.status,c.id customer_id,c.legal_name,c.contact_email,u.id user_id,u.email
   FROM accounts a JOIN customers c ON c.id=a.customer_id JOIN users u ON u.customer_id=c.id AND u.role='client'
   WHERE a.id=$1 FOR UPDATE OF a,u`,[accountId]);
  const target=found.rows[0];if(!target||target.status!=='active')fail('La cuenta no está disponible para recuperación',404);
  const pending=await c.query("SELECT id FROM access_recovery_requests WHERE user_id=$1 AND status IN ('pending_evidence','pending_approval','approved') AND created_at>now()-interval '24 hours' LIMIT 1",[target.user_id]);
  if(pending.rows.length)fail('Este cliente ya tiene una recuperación abierta. Consulta el folio existente.',409);
  const folio='AUR-RC-'+new Date().getUTCFullYear()+'-'+crypto.randomBytes(5).toString('hex').toUpperCase();
  const inserted=await c.query(`INSERT INTO access_recovery_requests(folio,customer_id,account_id,user_id,requested_by,reason,status)
   VALUES($1,$2,$3,$4,$5,$6,'pending_evidence') RETURNING id,folio,reason,status,created_at`,
   [folio,target.customer_id,target.account_id,target.user_id,req.user.id,reason]);
  await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'access_recovery_requested',$2)",[req.user.id,inserted.rows[0].id]);
  return {...inserted.rows[0],holder:target.legal_name,email:target.email,account_masked:'•••• '+String(target.account_no).slice(-4),account_kind:target.kind};
 });
 res.status(201).json(result);
 }catch(e){err(res,e);}});
app.post('/api/staff/access-recovery/:id/evidence',auth,role('staff'),guardPassword,express.raw({type:['image/jpeg','image/png','application/pdf'],limit:'5mb'}),async(req,res)=>{try{
 const id=String(req.params.id||''),bytes=req.body;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>5242880)fail('Archivo inválido o superior a 5 MiB',422);
 const mime=String(req.headers['content-type']||'').split(';')[0].toLowerCase();
 const valid=(mime==='image/jpeg'&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)||
  (mime==='image/png'&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))||
  (mime==='application/pdf'&&bytes.subarray(0,5).toString()==='%PDF-');
 if(!valid)fail('El archivo debe ser una fotografía JPEG/PNG o PDF válido',415);
 const digest=crypto.createHash('sha256').update(bytes).digest('hex');
 const updated=await tx(async c=>{
  const current=await c.query("SELECT id,status FROM access_recovery_requests WHERE id=$1 FOR UPDATE",[id]);
  if(!current.rows[0]||current.rows[0].status!=='pending_evidence')fail('El trámite no está esperando evidencia',409);
  const r=await c.query(`UPDATE access_recovery_requests SET evidence_bytes=$1,evidence_mime=$2,evidence_filename=$3,evidence_sha256=$4,evidence_size=$5,evidence_uploaded_at=now(),status='pending_approval',updated_at=now()
   WHERE id=$6 RETURNING id,folio,status,evidence_sha256,evidence_size,evidence_uploaded_at`,
   [bytes,mime,('oficio-'+id.slice(0,8)).slice(0,40)+(mime==='application/pdf'?'.pdf':mime==='image/png'?'.png':'.jpg'),digest,bytes.length,id]);
  await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'access_recovery_evidence_uploaded',$2)",[req.user.id,id]);
  return r.rows[0];
 });
 res.json({ok:true,...updated});
 }catch(e){err(res,e);}});
app.get('/api/staff/access-recovery',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const r=await pool.query(`SELECT r.id,r.folio,r.reason,r.status,r.created_at,r.evidence_uploaded_at,r.approved_at,r.completed_at,
  c.legal_name,c.contact_email,a.account_no,r.rejection_reason
  FROM access_recovery_requests r JOIN customers c ON c.id=r.customer_id JOIN accounts a ON a.id=r.account_id
  ORDER BY r.created_at DESC LIMIT 100`);
 res.setHeader('Cache-Control','no-store');res.json(r.rows.map(x=>({...x,account_masked:'•••• '+String(x.account_no).slice(-4)})));
 }catch(e){err(res,e);}});
app.get('/api/staff/access-recovery/:id',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const r=await pool.query(`SELECT r.id,r.folio,r.reason,r.status,r.created_at,r.evidence_uploaded_at,r.evidence_sha256,r.evidence_size,r.approved_at,r.completed_at,
  c.legal_name,c.contact_email,a.account_no,a.kind,r.rejection_reason
  FROM access_recovery_requests r JOIN customers c ON c.id=r.customer_id JOIN accounts a ON a.id=r.account_id
  WHERE r.id=$1`,[req.params.id]);
 if(!r.rows[0])fail('Trámite de recuperación no encontrado',404);
 const x=r.rows[0];res.setHeader('Cache-Control','no-store');res.json({...x,account_masked:'•••• '+String(x.account_no).slice(-4)});
 }catch(e){err(res,e);}});
app.get('/api/staff/access-recovery/:id/evidence',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const r=await pool.query('SELECT folio,evidence_bytes,evidence_mime,evidence_filename FROM access_recovery_requests WHERE id=$1',[req.params.id]);
 const row=r.rows[0];if(!row?.evidence_bytes)fail('No existe evidencia digital para este trámite',404);
 await pool.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'access_recovery_evidence_viewed',$2)",[req.user.id,req.params.id]);
 res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Type',row.evidence_mime);res.setHeader('Content-Disposition','inline; filename="'+String(row.evidence_filename||'evidencia').replace(/[^a-zA-Z0-9._-]/g,'_')+'"');
 res.send(row.evidence_bytes);
 }catch(e){err(res,e);}});
app.post('/api/staff/access-recovery/:id/approve',auth,role('staff'),guardPassword,throttle,async(req,res)=>{try{
 if(!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))fail('Se requiere el autenticador de sucursal para autorizar la recuperación',403);
 const token=crypto.randomBytes(24).toString('base64url'),tokenHash=sha256(token);
 const result=await tx(async c=>{
  const current=await c.query("SELECT id,folio,user_id,status,evidence_bytes FROM access_recovery_requests WHERE id=$1 FOR UPDATE",[req.params.id]);
  const row=current.rows[0];if(!row||row.status!=='pending_approval'||!row.evidence_bytes)fail('El oficio firmado debe estar cargado antes de autorizar',409);
  const updated=await c.query(`UPDATE access_recovery_requests SET status='approved',approved_by=$1,approved_at=now(),reset_token_hash=$2,reset_token_expires_at=now()+interval '20 minutes',updated_at=now()
   WHERE id=$3 RETURNING id,folio,reset_token_expires_at`,[req.user.id,tokenHash,row.id]);
  await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'access_recovery_approved',$2)",[req.user.id,row.id]);
  return updated.rows[0];
 });
 res.setHeader('Cache-Control','no-store');res.json({ok:true,...result,resetToken:token,expiresInMinutes:20});
 }catch(e){err(res,e);}});
app.post('/api/staff/access-recovery/:id/reject',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const reason=String(req.body?.reason||'').trim();if(reason.length<8)fail('Indica el motivo de rechazo',422);
 const r=await pool.query("UPDATE access_recovery_requests SET status='rejected',rejection_reason=$1,rejected_by=$2,rejected_at=now(),updated_at=now() WHERE id=$3 AND status IN ('pending_evidence','pending_approval') RETURNING id,folio,status,rejection_reason",[reason,req.user.id,req.params.id]);
 if(!r.rows[0])fail('Trámite no disponible para rechazo',409);
 await pool.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'access_recovery_rejected',$2)",[req.user.id,req.params.id]);
 res.json(r.rows[0]);
 }catch(e){err(res,e);}});
app.get('/api/staff/access-recovery/:id/office.pdf',auth,role('staff'),guardPassword,async(req,res)=>{try{
 const id=String(req.params.id||'');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))fail('Folio de trámite inválido',422);
 const found=await pool.query(`SELECT ar.id,ar.folio,ar.reason,ar.status,ar.created_at,c.legal_name,c.contact_email,a.account_no,a.branch_account_no
  FROM access_recovery_requests ar JOIN customers c ON c.id=ar.customer_id JOIN accounts a ON a.id=ar.account_id WHERE ar.id=$1 LIMIT 1`,[id]);
 const row=found.rows[0];if(!row)fail('Trámite de recuperación no encontrado',404);
 const doc=new PDFDocument({size:'A4',margins:{top:56,bottom:58,left:62,right:62},info:{Title:'Oficio de recuperación '+row.folio,Author:'Banco Aurora',Subject:'Solicitud de recuperación de acceso'}});
 res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename="Oficio-${row.folio}.pdf"`);res.setHeader('Cache-Control','no-store');doc.pipe(res);
 const navy='#17334A',teal='#167B78',gold='#B69A50',muted='#667987',line='#D5DDE3';
 const width=doc.page.width-doc.page.margins.left-doc.page.margins.right;
 function header(kicker,title,page){
  doc.fillColor(navy).font('Helvetica-Bold').fontSize(15).text('BANCO AURORA',{continued:true});
  doc.fillColor(teal).font('Helvetica').fontSize(8).text('   |   '+kicker);
  doc.moveDown(.25);const y=doc.y;doc.moveTo(doc.page.margins.left,y).lineTo(doc.page.width-doc.page.margins.right,y).lineWidth(2.5).stroke(gold);doc.moveDown(1.1);
  doc.fillColor(navy).font('Helvetica-Bold').fontSize(14).text(title,{align:'center'});
  doc.moveDown(.25);doc.fillColor(teal).font('Helvetica').fontSize(8).text('FOLIO '+row.folio+'     ·     PÁGINA '+page+' DE 2',{align:'center',characterSpacing:.7});
  doc.moveDown(1.2);
 }
 function section(title){doc.moveDown(.55);doc.fillColor(navy).font('Helvetica-Bold').fontSize(9).text(title.toUpperCase());const y=doc.y+3;doc.moveTo(doc.page.margins.left,y).lineTo(doc.page.width-doc.page.margins.right,y).lineWidth(.7).stroke(line);doc.moveDown(.65);}
 function field(label,value){doc.fillColor(muted).font('Helvetica-Bold').fontSize(7.5).text(label.toUpperCase(),{continued:false});doc.fillColor('#203443').font('Helvetica-Bold').fontSize(10).text(String(value||'No disponible'),{width});doc.moveDown(.55);}
 function footer(page){const y=doc.page.height-40;doc.moveTo(doc.page.margins.left,y-8).lineTo(doc.page.width-doc.page.margins.right,y-8).lineWidth(.5).stroke(line);doc.fillColor(muted).font('Helvetica').fontSize(7).text('Banco Aurora · Entorno de operaciones simuladas · Documento interno',doc.page.margins.left,y,{width:width/2});doc.text(row.folio+' · '+page+'/2',doc.page.margins.left+width/2,y,{width:width/2,align:'right'});}
 header('ATENCIÓN Y SERVICIOS AL CLIENTE','SOLICITUD DE RECUPERACIÓN DE ACCESO',1);
 doc.fillColor('#263746').font('Helvetica').fontSize(9.5).text('Fecha de emisión: '+new Date(row.created_at).toLocaleString('es-MX',{dateStyle:'long',timeStyle:'short'}),{align:'right'});
 doc.moveDown(.8);doc.fillColor(navy).font('Helvetica-Bold').fontSize(10).text('A LA GERENCIA DE ATENCIÓN DE BANCO AURORA');doc.font('Helvetica').fontSize(9.5).text('Presente.');doc.moveDown(.65);
 doc.fillColor('#263746').font('Helvetica').fontSize(9.5).text('Por medio del presente, la persona titular solicita formalmente el restablecimiento de su acceso al entorno digital de Banco Aurora mediante el procedimiento interno de identificación, revisión documental y autorización de sucursal.',{align:'justify',lineGap:3});
 doc.moveDown(.7);doc.fillColor(navy).font('Helvetica-Bold').fontSize(8).text('ASUNTO');doc.fillColor('#263746').font('Helvetica').fontSize(9.5).text('Solicitud de recuperación de credenciales y renovación de factores de autenticación.');
 section('I. Datos de identificación del titular');
 field('Nombre completo',row.legal_name);field('Correo registrado',row.contact_email);field('Cuenta asociada','•••• '+String(row.account_no||'').slice(-4));field('Folio de seguimiento',row.folio);
 section('II. Motivo de la solicitud');
 doc.fillColor('#203443').font('Helvetica').fontSize(9.5).text(String(row.reason||'No especificado'),{width,align:'justify',lineGap:3});doc.moveDown(.8);
 section('III. Declaración y autorización');
 doc.fillColor('#203443').font('Helvetica').fontSize(9.2).text('Declaro que solicito voluntariamente la recuperación del acceso asociado a la cuenta señalada y que la información asentada corresponde a mi solicitud. Autorizo que, una vez revisada y aprobada la evidencia, se invaliden las sesiones digitales anteriores y se restablezcan los factores de autenticación conforme al procedimiento de seguridad de Banco Aurora.',{align:'justify',lineGap:3});
 doc.moveDown(.5);doc.text('Reconozco que estableceré personalmente una contraseña nueva en el portal seguro mediante un código temporal de un solo uso entregado por separado. La contraseña, el NIP, la Clave Polar y los códigos de autenticación nunca deberán escribirse en este oficio.',{align:'justify',lineGap:3});
 doc.moveDown(.7);doc.fillColor(teal).font('Helvetica-Bold').fontSize(8.5).text('MEDIDA DE SEGURIDAD');doc.fillColor('#263746').font('Helvetica').fontSize(8.5).text('El código temporal vence en 20 minutos y solo permite iniciar el procedimiento una vez. Este documento no contiene contraseñas ni códigos secretos.',{align:'justify'});
 doc.moveDown(2.3);const sigY=doc.y;doc.moveTo(doc.page.margins.left,sigY).lineTo(doc.page.margins.left+width*.43,sigY).stroke('#526574');doc.moveTo(doc.page.margins.left+width*.57,sigY).lineTo(doc.page.width-doc.page.margins.right,sigY).stroke('#526574');doc.moveDown(.4);doc.fillColor(muted).font('Helvetica').fontSize(8).text('Firma autógrafa del titular',{width:width*.43,align:'center',continued:true});doc.text('Nombre y firma del operador',{width:width*.43,align:'center'});
 footer(1);
 doc.addPage({size:'A4',margins:{top:56,bottom:58,left:62,right:62}});
 header('CONTROL DOCUMENTAL Y VALIDACIÓN','CONSTANCIA DE REVISIÓN Y CONTROL',2);
 doc.fillColor('#263746').font('Helvetica').fontSize(9.5).text('Esta hoja complementa la solicitud de recuperación. El personal de sucursal verificará que el documento firmado corresponda al folio abierto y que la evidencia se encuentre íntegra, legible y asociada al titular correcto.',{align:'justify',lineGap:3});doc.moveDown(.6);
 section('IV. Lista de verificación documental');
 ['Identidad del titular contrastada con el expediente registrado.','Cuenta localizada y estado operativo confirmado.','Firma del titular presente y legible.','Folio del oficio coincide con el folio electrónico.','Evidencia digital cargada y asociada al expediente.','Autorización del operador realizada con su autenticador.'].forEach(item=>{doc.fillColor('#203443').font('Helvetica').fontSize(9.2).text('[   ]  '+item,{indent:4});doc.moveDown(.45);});
 section('V. Resultado de la revisión');
 field('Resultado','[   ] Aprobado       [   ] Rechazado       [   ] Pendiente');
 field('Fecha y hora de revisión','________________________________________________');
 field('Observaciones del operador','\n\n');
 field('Nombre del operador','________________________________________________');
 field('Identificador de sucursal','________________________________________________');
 section('VI. Registro electrónico y custodia');
 doc.fillColor('#203443').font('Helvetica').fontSize(9).text('El sistema conservará el folio, la huella SHA-256 de la evidencia, el estado del trámite, la fecha de autorización y el identificador del operador. La evidencia se almacena con acceso restringido y no se publica.',{align:'justify',lineGap:3});
 doc.moveDown(.6);doc.text('El código temporal no debe anotarse ni conservarse fuera del procedimiento autorizado. Al completar la recuperación, las sesiones previas quedarán invalidadas y el cliente deberá configurar su autenticador y activar nuevamente su Clave Polar.',{align:'justify',lineGap:3});
 doc.moveDown(2);const y2=doc.y;doc.moveTo(doc.page.margins.left,y2).lineTo(doc.page.margins.left+width*.43,y2).stroke('#526574');doc.moveTo(doc.page.margins.left+width*.57,y2).lineTo(doc.page.width-doc.page.margins.right,y2).stroke('#526574');doc.moveDown(.4);doc.fillColor(muted).font('Helvetica').fontSize(8).text('Revisión documental',{width:width*.43,align:'center',continued:true});doc.text('Autorización de sucursal',{width:width*.43,align:'center'});
 footer(2);doc.end();
 }catch(e){err(res,e);}});
app.post('/api/recover-access',throttle,async(req,res)=>{try{
 const token=String(req.body?.token||''),password=req.body?.newPassword;
 if(token.length<24||token.length>128||typeof password!=='string'||password.length<12||password.length>128)fail('Código de recuperación o contraseña inválidos',422);
 const secret=newTotpSecret();
 const result=await tx(async c=>{
  const current=await c.query("SELECT id,user_id,folio,reset_token_expires_at FROM access_recovery_requests WHERE reset_token_hash=$1 AND status='approved' AND reset_token_used_at IS NULL AND reset_token_expires_at>now() FOR UPDATE",[sha256(token)]);
  const row=current.rows[0];if(!row)fail('El código de recuperación es inválido, venció o ya fue utilizado',403);
  const user=await c.query("SELECT id,email FROM users WHERE id=$1 AND role='client' FOR UPDATE",[row.user_id]);
  if(!user.rows[0])fail('Cuenta de cliente no disponible',404);
  await c.query(`UPDATE users SET password_hash=$1,totp_secret=$2,polar_pin_hash=NULL,polar_pin_failures=0,polar_pin_locked_until=NULL,must_change_password=false,failed_attempts=0,locked_until=NULL WHERE id=$3`,
   [hashPassword(password),secret,row.user_id]);
  await c.query('DELETE FROM sessions WHERE user_id=$1',[row.user_id]);
  await c.query("UPDATE access_recovery_requests SET status='completed',reset_token_hash=NULL,reset_token_used_at=now(),completed_at=now(),updated_at=now() WHERE id=$1",[row.id]);
  await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'access_recovery_completed',$2)",[row.user_id,row.id]);
  return {email:user.rows[0].email,folio:row.folio};
 });
 const totpUri='otpauth://totp/BancoAurora:'+encodeURIComponent(result.email)+'?secret='+base32(Buffer.from(secret,'hex'))+'&issuer=BancoAurora&digits=6&period=30';
 const totpQrDataUrl=await QRCode.toDataURL(totpUri,{errorCorrectionLevel:'M',margin:1,width:240});res.setHeader('Cache-Control','no-store');res.json({ok:true,folio:result.folio,totpSecret:toBase32(secret),totpUri,totpQrDataUrl,message:'Acceso restablecido. Configura este autenticador y después activa una nueva Clave Polar.'});
 }catch(e){err(res,e);}});
registerPolar({app,pool,auth,guardPassword,throttle});
registerContracts({app,pool,auth,guardPassword,role,tx,throttle,verifyPolarCode});
 registerCustomerPortal({app,pool,auth,guardPassword,role,tx,verifyTotp});
 registerAccountClosures({app,pool,auth,guardPassword,role,tx,verifyTotp});
registerVirtualBanking({app,pool,auth,guardPassword,role,tx,move,verifyPolarCode,throttle});
registerServicing({app,pool,auth,guardPassword,role,tx,verifyTotp,verifyPolarCode});
registerCreditOffers({app,pool,auth,guardPassword,role,tx,verifyTotp,verifyPolarCode});
app.get('/api/health',async(req,res)=>{if(!databaseConfigured)return res.status(503).json({status:'database_not_configured'});try{await pool.query('SELECT 1');res.json({status:'ok'});}catch{res.status(503).json({status:'unavailable'});}});
app.use(express.static(path.join(root,'public')));
app.get(['/','/app','/access/admin','/setup','/login','/recover','/checkout/:id'],(req,res)=>res.sendFile(path.join(root,'public','index.html')));
app.use((req,res)=>res.status(404).json({error:'Ruta no encontrada'}));
export default app;
if(!process.env.VERCEL){const port=Number(process.env.PORT||3000);app.listen(port,()=>console.log('Banco Aurora en puerto '+port));}
