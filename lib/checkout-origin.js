export function resolveCheckoutOrigin({publicOrigin,vercelEnv,vercelUrl}={}){
 let candidate=publicOrigin||(vercelEnv==='preview'&&vercelUrl?'https://'+vercelUrl:'https://banco-aurora.vercel.app');
 while(candidate.endsWith('/'))candidate=candidate.slice(0,-1);
 try{
  const parsed=new URL(candidate);
  if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.pathname!=='/'||parsed.search||parsed.hash)
   throw new Error('invalid origin');
  return parsed.origin;
 }catch{
  throw new Error('El origen HTTPS del checkout no está configurado correctamente.');
 }
}
