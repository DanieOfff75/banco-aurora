import crypto from 'node:crypto';
import {verifyTotp} from '../crypto.js';

const validPin=pin=>typeof pin==='string'&&/^[0-9]{4}$/.test(pin);
const failure=(message,status=400)=>Object.assign(new Error(message),{public:true,status});
function pepper(){
 const value=process.env.POLAR_PIN_PEPPER;
 if(!value||value.length<48)throw failure('Clave Polar temporalmente no disponible',503);
 return value;
}
function pinHash(pin,salt=crypto.randomBytes(16).toString('hex')){
 const keyed=crypto.createHmac('sha256',pepper()).update(pin,'utf8').digest();
 const derived=crypto.scryptSync(keyed,Buffer.from(salt,'hex'),32,{N:16384,r:8,p:1});
 return salt+':'+derived.toString('hex');
}
function checkPin(pin,encoded){
 if(!validPin(pin)||typeof encoded!=='string')return false;
 const parts=encoded.split(':');
 if(parts.length!==2||!/^[a-f0-9]{32}$/.test(parts[0])||!/^[a-f0-9]{64}$/.test(parts[1]))return false;
 const a=Buffer.from(pinHash(pin,parts[0]).split(':')[1],'hex');
 const b=Buffer.from(parts[1],'hex');
 return crypto.timingSafeEqual(a,b);
}
/* Failure counters must persist even if the transfer is rejected.
   A row lock makes parallel guesses count toward the same limit. */
export async function verifyPolarCode(pool,userId,pin){
 if(!validPin(pin))throw failure('Introduce los cuatro dígitos de Clave Polar',403);
 const c=await pool.connect();let accepted=false,locked=false,configured=false;
 try{
  await c.query('BEGIN');
  const r=await c.query('SELECT polar_pin_hash,polar_pin_failures,polar_pin_locked_until FROM users WHERE id=$1 FOR UPDATE',[userId]);
  const u=r.rows[0];configured=!!u?.polar_pin_hash;
  if(!configured){await c.query('COMMIT');throw failure('Activa primero tu Clave Polar desde Seguridad',403);}
  if(u.polar_pin_locked_until&&new Date(u.polar_pin_locked_until).getTime()>Date.now()){
   locked=true;
  }else{
   accepted=checkPin(pin,u.polar_pin_hash);
   if(accepted)await c.query('UPDATE users SET polar_pin_failures=0,polar_pin_locked_until=NULL WHERE id=$1',[userId]);
   else {
    const n=u.polar_pin_locked_until&&new Date(u.polar_pin_locked_until).getTime()<=Date.now()?1:Number(u.polar_pin_failures||0)+1;
    locked=n>=5;
    await c.query("UPDATE users SET polar_pin_failures=$2,polar_pin_locked_until=CASE WHEN $2>=5 THEN now()+interval '30 minutes' ELSE NULL END WHERE id=$1",[userId,n]);
   }
  }
  await c.query('COMMIT');
 }catch(e){try{await c.query('ROLLBACK');}catch{}throw e;}finally{c.release();}
 if(!accepted)throw failure(locked?'Clave Polar bloqueada temporalmente. Utiliza la recuperación con tu autenticador.':'Clave Polar incorrecta',403);
 return true;
}
export function registerPolar({app,pool,auth,guardPassword,throttle}){
 app.get('/api/polar/status',auth,async(req,res)=>{
  try{
   if(req.user.role!=='client')throw failure('Acceso reservado para clientes',403);
   const r=await pool.query('SELECT polar_pin_hash IS NOT NULL as enrolled,polar_pin_locked_until FROM users WHERE id=$1',[req.user.id]);
   const row=r.rows[0]||{};
   res.json({enrolled:!!row.enrolled,lockedUntil:row.polar_pin_locked_until&&new Date(row.polar_pin_locked_until)>new Date()?row.polar_pin_locked_until:null});
  }catch(e){sendError(res,e);}
 });
 app.post('/api/polar/enroll',throttle,auth,guardPassword,async(req,res)=>{
  try{
   if(req.user.role!=='client')throw failure('Acceso reservado para clientes',403);
   const {pin,confirmPin,code}=req.body||{};
   if(!validPin(pin)||pin!==confirmPin)throw failure('La Clave Polar debe tener cuatro dígitos iguales en ambos campos');
   if(/^(\d)\1{3}$/.test(pin)||['1234','4321','0000','1111','2222','9999','2580','0852'].includes(pin))throw failure('Elige una combinación menos predecible');
   if(!verifyTotp(req.user.totp_secret,String(code||'')))throw failure('Confirma la activación con tu autenticador',403);
   const hash=pinHash(pin);
   await pool.query('UPDATE users SET polar_pin_hash=$1,polar_pin_failures=0,polar_pin_locked_until=NULL WHERE id=$2',[hash,req.user.id]);
   await pool.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'polar_pin_enrolled',$1)",[req.user.id]);
   res.json({ok:true,enabled:true});
  }catch(e){sendError(res,e);}
 });
 app.post('/api/polar/recover',throttle,auth,guardPassword,async(req,res)=>{
  try{
   if(req.user.role!=='client')throw failure('Acceso reservado para clientes',403);
   if(!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))throw failure('Código del autenticador incorrecto',403);
   await pool.query('UPDATE users SET polar_pin_hash=NULL,polar_pin_failures=0,polar_pin_locked_until=NULL WHERE id=$1',[req.user.id]);
   await pool.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'polar_pin_reset',$1)",[req.user.id]);
   res.json({ok:true,enabled:false});
  }catch(e){sendError(res,e);}
 });
}
function sendError(res,e){
 if(e.public)res.status(e.status||400).json({error:e.message});
 else{console.error('Polar PIN:',e.code||e.name);res.status(500).json({error:'No se pudo completar la operación'});}
}
