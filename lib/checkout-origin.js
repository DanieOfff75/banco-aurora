export function resolveCheckoutOrigin({publicOrigin,vercelEnv,vercelUrl}={}){
 const candidate=publicOrigin||(vercelEnv==='preview'&&vercelUrl?'https://'+vercelUrl:'https://banco-aurora.vercel.app');
 try{
  const parsed=new URL(candidate);
  if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.pathname!=='/'||parsed.search||parsed.hash)
   throw new Error('invalid origin');
  return parsed.origin;
 }catch{
  throw new Error('El origen HTTPS del checkout no está configurado correctamente.');
 }
}
