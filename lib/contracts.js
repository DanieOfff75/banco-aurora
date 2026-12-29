
import crypto from 'node:crypto';
import {verifyTotp} from '../crypto.js';
export const CONTRACT_VERSION='AURORA-SIM-2026.3';
export const CLAUSES=[["I. Identificación y apertura",[["1. Naturaleza de Aurora","Banco Aurora es una plataforma de demostración financiera privada, no una institución bancaria autorizada. Este documento regula exclusivamente el uso del simulador y no constituye contrato de depósito bancario real."],["2. Apertura y objeto","La apertura habilita una cuenta virtual identificada en su carátula, sujeta a las funciones del sistema y al control de acceso autorizado."],["3. Titular","El titular es la persona o entidad cuyo nombre figura en la carátula, según los datos registrados para esta simulación, sin equivaler a una verificación legal de identidad."],["4. Identificadores","Número de cuenta, número de ventanilla, identificador interbancario simulado, código de sucursal y BIC ficticio solo sirven dentro de Aurora; no son CLABE, SPEI o SWIFT reales."],["5. Vigencia de apertura","Este acuerdo de uso empieza con su expedición y conserva el texto de la versión indicada, incluso cuando existan revisiones posteriores del catálogo."]]],["II. Operaciones virtuales",[["6. Saldo y moneda","Los saldos expresados en MXN representan unidades simuladas sin derecho de conversión a efectivo, depósito protegido ni derecho de cobro en moneda real."],["7. Depósitos de ventanilla","Los depósitos realizados por operadores autorizados generan asientos y comprobantes internos; no implican que una sucursal física haya recibido efectivo real."],["8. Transferencias","Las transferencias de prueba requieren cuenta habilitada y autorización correspondiente, y producen referencias internas para su seguimiento."],["9. Comprobantes y referencias","Los tickets y comprobantes acreditan únicamente movimientos del simulador y no sustituyen recibos bancarios oficiales, constancias fiscales o comprobantes SPEI."],["10. Disponibilidad de saldo","Las operaciones pueden rechazarse por saldo insuficiente, cuenta suspendida, error de referencia, límite operativo o validación de seguridad."],["11. Duplicidades y aclaraciones","Las solicitudes repetidas se someterán a verificación de referencia e idempotencia; las diferencias se atenderán conservando el historial y los asientos de auditoría."],["12. Tarjetas de débito simuladas","La tarjeta es opcional en cuentas personales; las cuentas empresariales no reciben tarjeta automática. Su numeración y CVC son únicamente de pruebas, no utilizables en redes comerciales."],["13. Rendimiento y cashback","Los beneficios virtuales dependen del catálogo aplicable, condiciones de elegibilidad y topes técnicos, y no constituyen intereses ni promociones pagaderas en dinero real."]]],["III. Seguridad, confidencialidad y control",[["14. Credenciales","El titular debe proteger su correo, contraseña, autenticador, Clave Polar y sesión. No debe entregar claves ni códigos a terceros."],["15. Autenticación reforzada","Aurora puede solicitar códigos temporales para acceso, emisión de tarjetas, recuperación de claves, operaciones de sucursal o confirmación de condiciones."],["16. Clave Polar","La Clave Polar de cuatro dígitos simplifica la autorización de operaciones dentro de sesiones válidas y se sujeta a límite de intentos y recuperación con autenticador."],["17. Protección de datos","Los datos de identidad de práctica y contactos se emplean para operar el simulador, su historial y seguridad. No se deben introducir secretos bancarios reales ni información sensible innecesaria."],["18. Evidencia técnica","Las aperturas, referencias, cambios de credenciales, confirmaciones y movimientos podrán registrar fecha, responsable y datos necesarios para auditoría del entorno."],["19. Acceso a documentos","Los contratos nominativos se mostrarán al titular autenticado y al personal autorizado; no se publicarán a terceros mediante una URL abierta."],["20. Uso adecuado","Está prohibido presentar los documentos de Aurora como emitidos por bancos reales, usarlos para engañar a terceros, o conectar los instrumentos ficticios a servicios financieros reales."]]],["IV. Reglas generales, aclaraciones y aceptación",[["21. Comisiones","No hay cargos monetarios reales por apertura o mantenimiento. Los importes que aparezcan en la interfaz son exclusivamente simulados."],["22. Crédito simulado y elegibilidad","Toda solicitud u oferta se evalúa con el score interno, ingresos, gastos, obligaciones, estabilidad y capacidad de pago; no constituye préstamo real, desembolso, obligación exigible ni reporte a sociedades de información crediticia. La evaluación empresarial es independiente y considera el flujo libre del negocio; las personas morales no reciben tarjetas personales de débito o crédito. La modalidad de hasta 120 mensualidades sin intereses (120 MSI) es exclusiva para personas físicas con score mínimo de 9.60, requiere revisión humana, aprobación expresa y capacidad suficiente, y no constituye derecho adquirido ni aprobación automática."],["23. Suspensión y cierre","El operador autorizado podrá suspender o cerrar la cuenta conforme a las políticas de uso, sin eliminar de forma oculta los movimientos auditables previos."],["24. Disponibilidad tecnológica","El servicio puede interrumpirse por mantenimiento, límites de infraestructura o fallas técnicas, sin que ello implique obligaciones propias de un banco autorizado."],["25. Reclamaciones de práctica","Las aclaraciones se gestionarán mediante referencias y registros de Aurora; no se anuncian mecanismos de protección propios de entidades financieras reguladas."],["26. Cambios de términos","Toda nueva versión deberá identificarse y no sustituirá silenciosamente el texto histórico de un contrato ya expedido."],["27. Aceptación y constancia","La expedición no significa firma ni aceptación del titular. Solo su confirmación expresa mediante una sesión autenticada y un código de verificación quedará como constancia electrónica en el simulador."],["28. Aviso regulatorio","Banco Aurora no tiene autorización como banco o institución de tecnología financiera. Este contrato carece de RECA, registro SWIFT, cobertura del IPAB o reconocimiento de autoridad financiera."]]],["V. Tarjetón informativo de cuenta",[["29. Identificación opcional","El titular puede solicitar un tarjetón informativo con su número de cliente de doce dígitos codificado en formato EAN-13 con dígito de control. El tarjetón facilita la localización del expediente dentro de Aurora, no acredita identidad, no sustituye una tarjeta de débito y no autoriza operaciones por sí solo."]]],["VI. Portal, perfil y comunicaciones",[["30. Número permanente de cliente","El número de cliente identifica al titular y no a una cuenta. Se conserva al cerrar, cancelar o abrir nuevas cuentas; no sustituye el número de cuenta, número de ventanilla ni identificador interbancario simulado."],["31. Perfil y credenciales","El titular puede actualizar su correo y contraseña mediante autenticación y controles de seguridad. La Clave Polar es una credencial de autorización separada; Aurora nunca solicita que se revele por mensajes ni la muestra en el perfil."],["32. Score orientativo","El score interno de 0.00 a 10.00 es una métrica del simulador, no una calificación crediticia oficial, no se reporta a sociedades de información crediticia y no garantiza aprobación de productos."],["33. Avisos y notificaciones","Aurora puede mostrar avisos de seguridad, mantenimiento, información de productos y ofertas simuladas. Los avisos obligatorios relacionados con contratos o seguridad deben atenderse antes de continuar con operaciones protegidas."],["34. Consulta en sucursal","El personal autorizado puede consultar el expediente, cuentas, productos, contratos y movimientos para atender solicitudes. El acceso queda sujeto a permisos, autenticación y auditoría; el titular debe proteger su número de cliente y tarjetón."],["35. Depósitos de ventanilla","Cuando un titular tenga más de una cuenta activa, el operador debe seleccionar y confirmar expresamente la cuenta destino antes de registrar el depósito. El número de cliente por sí solo nunca identifica una cuenta destino ni autoriza un abono."],["36. Versiones y aceptación","Los cambios materiales de estas condiciones se presentan en una nueva versión. El titular debe leerla y aceptar expresamente con autenticación reforzada; la emisión y visualización del documento no se consideran aceptación."]]]];
export const ANNEX=[["Comisión de apertura","$0.00 reales"],["Mantenimiento","$0.00 reales"],["Saldo mínimo real","No aplica"],["Protección IPAB","No aplica: saldo simulado"],["Transferencias a bancos reales","No disponibles"],["Tarjeta","Opcional para persona física, producto sujeto a elegibilidad"],["Firma","Emisión no firmada; aceptación independiente por autenticación reforzada"],["Tarjetón informativo","Opcional; código de barras con referencia interna, sin saldo ni credenciales"],["Estatus jurídico","Condiciones de software de demostración; no contrato bancario real"]];
const fail=(message,status=400)=>Object.assign(new Error(message),{status,public:true});
const canonical=v=>JSON.stringify(v&&typeof v==='object'&&!Array.isArray(v)?
 Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,JSON.parse(canonical(x))])):
 Array.isArray(v)?v.map(x=>JSON.parse(canonical(x))):v);
const fingerprint=v=>crypto.createHash('sha256').update(canonical(v)).digest('hex');
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
export async function issueContract(c,accountId,operatorId,productCode=null,accountCredentialRequested=false){
 const r=await c.query('SELECT a.*,u.kind AS customer_kind,u.legal_name,u.contact_email,u.tax_id,u.customer_no FROM accounts a JOIN customers u ON u.id=a.customer_id WHERE a.id=$1 FOR UPDATE',[accountId]);
 const a=r.rows[0];if(!a)throw fail('Cuenta inexistente',404);
 const prior=await c.query('SELECT id,folio,issued_at FROM account_contracts WHERE account_id=$1 AND version=$2',[accountId,CONTRACT_VERSION]);
 if(prior.rows.length)return {...prior.rows[0],already:true};
 if(!productCode&&a.customer_kind==='personal'){
  const cards=await c.query("SELECT product_code FROM virtual_cards WHERE account_id=$1 AND status='active' ORDER BY created_at DESC LIMIT 1",[accountId]);
  productCode=cards.rows[0]?.product_code||null;
 }
 const doc={
  title:'CONTRATO DE APERTURA Y USO DE CUENTA VIRTUAL',
  warning:'SOLO SIMULACIÓN · NO ES CONTRATO DE BANCO REAL',
  version:CONTRACT_VERSION,
  holder:{name:a.legal_name,kind:a.customer_kind,email:a.contact_email,taxId:a.tax_id||null,customerNo:a.customer_no||null},
  account:{id:a.id,kind:a.kind,number:a.account_no,branchNumber:a.branch_account_no,interbank:a.interbank_demo_id,route:a.branch_route_demo,bic:a.bic_demo,currency:'MXN'},
  card:{requested:!!productCode,product:productCode||'sin tarjeta'},
  accountCredential:{requested:accountCredentialRequested===true,reference:accountCredentialRequested===true?'AUR-A-'+a.id:null,kind:'account-information-only'},
  sections:CLAUSES.map(([heading,entries])=>({heading,clauses:entries.map(([title,text])=>({title,text}))})),
  annex:ANNEX.map(([name,value])=>({name,value}))
 };
 const json=JSON.stringify(doc),hash=fingerprint(doc);
 const folio='AUR-CT-'+new Date().getUTCFullYear()+'-'+crypto.randomBytes(8).toString('hex').toUpperCase();
 const inserted=await c.query('INSERT INTO account_contracts(account_id,customer_id,folio,version,issued_by,document_json,sha256_hex) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7) RETURNING id,folio,issued_at',
 [a.id,a.customer_id,folio,CONTRACT_VERSION,operatorId,json,hash]);
 await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'account_contract_issued',$2)",[operatorId,inserted.rows[0].id]);
 return {...inserted.rows[0],already:false};
}
function respond(res,e){
 if(e.public)return res.status(e.status||400).json({error:e.message});
 console.error('Aurora contract error:',e.code||e.name);
 return res.status(500).json({error:'No fue posible procesar el contrato'});
}
export function registerContracts({app,pool,auth,guardPassword,role,tx,throttle,verifyPolarCode}){
 app.get('/api/contracts',auth,guardPassword,async(req,res)=>{
  try{
   const client=req.user.role==='client';
   if(client){
    await tx(async c=>{
     const accounts=await c.query("SELECT id FROM accounts WHERE customer_id=$1 AND status='active' ORDER BY created_at",[req.user.customer_id]);
     for(const account of accounts.rows){
      const issued=await issueContract(c,account.id,null);
      if(!issued.already)await c.query(`INSERT INTO customer_notifications(customer_id,notification_type,title,body,severity,required,action_path,reference_key)
       VALUES($1,'contract','Firma requerida: contrato Aurora actualizado','Se publicó la versión '||$2||' de las condiciones de uso. Revisa el documento completo y confirma expresamente con tu autenticador o Clave Polar para continuar usando las funciones protegidas.','warning',true,'/app?section=contracts',$2)
       ON CONFLICT DO NOTHING`,[req.user.customer_id,CONTRACT_VERSION]);
     }
    });
   }
   const r=await pool.query('SELECT d.id,d.folio,d.version,d.issued_at,d.accepted_at,a.account_no,a.kind,c.legal_name,c.customer_no FROM account_contracts d JOIN accounts a ON a.id=d.account_id JOIN customers c ON c.id=d.customer_id'+(client?' WHERE d.customer_id=$1':'')+' ORDER BY d.issued_at DESC LIMIT 100',client?[req.user.customer_id]:[]);
   res.setHeader('Cache-Control','no-store');res.json(r.rows);
  }catch(e){respond(res,e);}
 });
 app.get('/api/contracts/:id',auth,guardPassword,async(req,res)=>{
  try{
   if(!uuid(req.params.id))throw fail('Folio inválido',400);
   const client=req.user.role==='client';
   const r=await pool.query('SELECT id,folio,version,issued_at,accepted_at,acceptance_method,document_json,sha256_hex FROM account_contracts WHERE id=$1'+(client?' AND customer_id=$2':''),client?[req.params.id,req.user.customer_id]:[req.params.id]);
   if(!r.rows.length)throw fail('Contrato no encontrado',404);
   if(fingerprint(r.rows[0].document_json)!==r.rows[0].sha256_hex)throw fail('La huella documental no coincide. Contacta a soporte.',409);
   const a=r.rows[0];res.setHeader('Cache-Control','no-store');
   res.json({id:a.id,folio:a.folio,version:a.version,issuedAt:a.issued_at,acceptedAt:a.accepted_at,acceptanceMethod:a.acceptance_method,sha256:a.sha256_hex,document:a.document_json});
  }catch(e){respond(res,e);}
 });
 app.post('/api/contracts/:id/accept',throttle,auth,guardPassword,async(req,res)=>{
  try{
   if(req.user.role!=='client')throw fail('Solo el titular puede aceptar',403);
   if(!uuid(req.params.id)||req.body?.accept!==true)throw fail('Se necesita aceptación expresa',422);
   const code=String(req.body?.code||'');
   if(req.user.polar_pin_hash){if(typeof verifyPolarCode!=='function')throw fail('Clave Polar no disponible temporalmente',503);await verifyPolarCode(pool,req.user.id,code);}
   else if(!verifyTotp(req.user.totp_secret,code))throw fail('Verificación del autenticador inválida',403);
   const data=await tx(async c=>{
    const v=await c.query('SELECT id,accepted_at FROM account_contracts WHERE id=$1 AND customer_id=$2 FOR UPDATE',[req.params.id,req.user.customer_id]);
    if(!v.rows.length)throw fail('Contrato no encontrado',404);
    if(v.rows[0].accepted_at)return {already:true,acceptedAt:v.rows[0].accepted_at};
    const r=await c.query("UPDATE account_contracts SET accepted_at=now(),accepted_by=$2,acceptance_method=$3 WHERE id=$1 RETURNING accepted_at",[req.params.id,req.user.id,req.user.polar_pin_hash?'client_polar':'client_totp']);
    await c.query("INSERT INTO audit_events(actor_id,action,target_id) VALUES($1,'account_contract_accepted',$2)",[req.user.id,req.params.id]);
    await c.query("UPDATE customer_notifications SET read_at=COALESCE(read_at,now()) WHERE customer_id=$1 AND notification_type='contract' AND reference_key=$2 AND NOT EXISTS(SELECT 1 FROM account_contracts WHERE customer_id=$1 AND version=$2 AND accepted_at IS NULL)",[req.user.customer_id,CONTRACT_VERSION]);
    return {already:false,acceptedAt:r.rows[0].accepted_at};
   });
   res.json({ok:true,...data});
  }catch(e){respond(res,e);}
 });
 app.post('/api/staff/contracts/issue',throttle,auth,role('staff'),guardPassword,async(req,res)=>{
  try{
   if(!uuid(req.body?.accountId))throw fail('Cuenta inválida',422);
   if(!verifyTotp(req.user.totp_secret,String(req.body?.code||'')))throw fail('Se requiere código de sucursal',403);
   res.json({ok:true,...await tx(c=>issueContract(c,req.body.accountId,req.user.id,null,req.body?.accountCredentialRequested===true))});
  }catch(e){respond(res,e);}
 });
}
