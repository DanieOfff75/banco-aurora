import crypto from 'node:crypto';
export const sha256 = (s)=>crypto.createHash('sha256').update(s).digest('hex');
export function hashPassword(p,salt=crypto.randomBytes(16).toString('hex')) {
 if(typeof p!=='string'||p.length<12||p.length>128) throw new Error('La contraseña debe tener entre 12 y 128 caracteres');
 return `${salt}:${crypto.scryptSync(p,salt,64).toString('hex')}`;
}
export function checkPassword(p,stored){if(!p||!stored)return false;const [s,h]=stored.split(':');if(!s||!h)return false;const a=crypto.scryptSync(p,s,64),b=Buffer.from(h,'hex');return a.length===b.length&&crypto.timingSafeEqual(a,b);}
export function newToken(){return crypto.randomBytes(32).toString('hex');}
export function newTotpSecret(){return crypto.randomBytes(20).toString('hex');}
export function totp(secret,time=Date.now()){
 const key=Buffer.from(secret,'hex');const msg=Buffer.alloc(8);msg.writeBigUInt64BE(BigInt(Math.floor(time/30000)));
 const h=crypto.createHmac('sha1',key).update(msg).digest();const i=h.at(-1)&15;
 return String(((h.readUInt32BE(i)&0x7fffffff)%1000000)).padStart(6,'0');
}
export function verifyTotp(secret,code,now=Date.now()){
 if(!secret||!/^[0-9]{6}$/.test(String(code)))return false;
 return [-30000,0,30000].some(d=>totp(secret,now+d)===String(code));
}
export function parseCents(value){
 const text=String(value??'');if(!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(text))throw new Error('Monto inválido');
 const [whole,fraction='']=text.split('.'); const cents=BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
 if(cents<=0n||cents>100000000000n)throw new Error('Monto fuera del rango permitido');return cents;
}
export function centsToMoney(cents){return (Number(cents)/100).toFixed(2);}
