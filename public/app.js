import {code128Svg} from './code128.js';
import {configureReceipts} from './receipts.js';
import {initAuroraContracts} from './contracts.js';
const $=s=>document.querySelector(s);const $$=s=>Array.from(document.querySelectorAll(s));
let currentRole=null;let customerAccounts=[];let mustChange=false;let checkoutMethod='card';
let receiptUI=null;
let contractUI=null;
function setAuroraTheme(theme){
 const value=theme==='light'?'light':'dark';
 document.documentElement.dataset.theme=value;
 const toggle=document.querySelector('#themeToggle');
 if(toggle)toggle.innerHTML=value==='dark'?'☀️ <span class="theme-switch-text">Modo claro</span>':'🌙 <span class="theme-switch-text">Modo noche</span>';
 try{localStorage.setItem('aurora-theme',value);}catch{}
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=value==='dark'?'#080e1b':'#f7fafb';
}
$('#themeToggle').onclick=()=>setAuroraTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
setAuroraTheme(document.documentElement.dataset.theme);
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function operationLabel(type){return ({deposit:'Depósito',internal:'Transferencia interna',external:'Transferencia externa',card_payment:'Cargo vía tarjeta Aurora',cashback:'Cashback Aurora',yield:'Rendimiento Aurora'})[type]||type;}
function setCheckoutMethod(method){checkoutMethod=method==='account'?'account':'card';document.querySelectorAll('[data-checkout-method]').forEach(b=>{const active=b.dataset.checkoutMethod===checkoutMethod;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});const pending=!document.querySelector('#checkoutPayMethods')?.hidden;$('#checkoutForm').hidden=!pending||checkoutMethod!=='card';$('#checkoutAccountForm').hidden=!pending||checkoutMethod!=='account';}
async function api(url,options={}){const r=await fetch('/api'+url,{credentials:'same-origin',headers:{'Content-Type':'application/json'},...options});let d;try{d=await r.json()}catch{d={error:'Respuesta inesperada'}}if(!r.ok)throw Error(d.error||'Ocurrió un error');return d;}
function notify(s){const x=$('#toast');x.textContent=s;x.classList.add('show');setTimeout(()=>x.classList.remove('show'),5000);}
function showAlert(selector,message){const x=$(selector);x.hidden=false;x.textContent=message;}
function showView(name){$$('.view').forEach(el=>el.hidden=true);$('#'+name+'View').hidden=false;window.scrollTo(0,0);}
function switchStaffSection(name){
 const tabs=$$('.staff-tab');
 const allowed=tabs.map(x=>x.dataset.staffSection);
 if(!allowed.includes(name))name='registration';
 tabs.forEach(t=>{const active=t.dataset.staffSection===name;t.classList.toggle('active',active);t.setAttribute('aria-pressed',String(active));});
 $$('.staff-panel').forEach(p=>{p.hidden=p.dataset.section!==name;});
 const legacy=$('#staffReceipt');if(legacy)legacy.hidden=true;
 if(name==='credits'&&currentRole==='staff')refreshStaffCreditApplications();
 if(name==='contracts'&&currentRole==='staff')contractUI?.loadStaff().catch(e=>notify(e.message));
 if(name==='recovery'&&currentRole==='staff')mountAccessRecovery();
}
$$('.staff-tab').forEach(t=>t.onclick=()=>switchStaffSection(t.dataset.staffSection));
function route(path,replace=false){if(replace)history.replaceState({},'',path);else history.pushState({},'',path);render();}
function render(){const p=location.pathname;if(p==='/recover'){showView('recovery');$('#recoveryToken').value=new URLSearchParams(location.search).get('token')||'';return;}if(/^\/checkout\/[0-9a-f-]{36}$/i.test(p)){showView('checkout');refreshCheckout();return;}if(p==='/setup'){showView('setup');verifySetupAvailable();return;}if(p==='/access/admin'){if(currentRole==='staff'){showView('staff');switchStaffSection('registration');refreshStaff();}else{showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL DE SUCURSAL';$('#loginTitle').textContent='Acceso de operadores';}}else if(p==='/app'){if(currentRole==='client'){showView('customer');refreshCustomer();}else{showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL';$('#loginTitle').textContent='Ingresa a tu cuenta';}}else if(p==='/login'){showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL';$('#loginTitle').textContent='Ingresa a tu cuenta';}else showView('home');}
$('#loginNav').onclick=()=>route('/login');$('#heroLogin').onclick=()=>route('/login');$$('[data-route]').forEach(el=>el.onclick=()=>route(el.dataset.route));window.addEventListener('popstate',render);
function formObject(form){return Object.fromEntries(new FormData(form));}
function accountCardMarkup(card){
 return '<article class="aurora-account-credential"><div class="aurora-account-credential-brand">✦ BANCO AURORA <span>TARJETÓN INFORMATIVO</span></div><h2>'+escape(card.holder)+'</h2><p>'+escape(card.kind)+' · '+escape(card.accountMasked)+'</p><div class="account-card-meta"><span>Estado: '+escape(card.status)+'</span><span>Moneda: '+escape(card.currency)+'</span><span>Apertura: '+escape(card.openedAt?new Date(card.openedAt).toLocaleDateString('es-MX'):'—')+'</span></div>'+code128Svg(card.reference,{height:44,moduleWidth:1.25})+'<strong class="account-card-reference">'+escape(card.reference)+'</strong><small>'+escape(card.warning)+'</small></article>';
}
let recoveryOcrWorker=null,activeRecovery=null,currentEvidenceFile=null;
function mountAccessRecovery(){
 const root=$('#accessRecoveryPanel');if(!root)return;
 root.innerHTML='<form id="accessRecoveryLookupForm" class="inline-form"><label>Correo o número de cuenta<input name="identifier" required placeholder="correo@cliente.mx / cuenta"></label><button class="primary" type="submit">Buscar cliente</button></form><div id="accessRecoveryMatches" class="mt-3"></div><div id="accessRecoveryCurrent" class="mt-3"></div><div id="accessRecoveryList" class="mt-4"></div>';
 $('#accessRecoveryLookupForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const rows=await api('/staff/access-recovery/lookup',{method:'POST',body:JSON.stringify({identifier:new FormData(form).get('identifier')})});$('#accessRecoveryMatches').innerHTML=rows.length?rows.map(row=>'<article class="panel mt-2"><b>'+escape(row.legal_name)+'</b><p>'+escape(row.email)+' · '+escape(row.account_masked)+' · '+escape(row.kind)+'</p><button class="primary" type="button" data-recovery-account="'+escape(row.account_id)+'">Iniciar recuperación</button></article>').join(''):'<p>No se encontraron cuentas.</p>';$('#accessRecoveryMatches').querySelectorAll('[data-recovery-account]').forEach(btn=>btn.onclick=()=>startAccessRecovery(btn.dataset.recoveryAccount));}catch(ex){$('#accessRecoveryMatches').textContent=ex.message;}finally{button.disabled=false;}};
 loadAccessRecoveryRequests();
}
async function startAccessRecovery(accountId){
 const reason=prompt('Describe el motivo de recuperación (pérdida de acceso, cambio de dispositivo, etc.):');if(!reason||reason.trim().length<8)return;
 try{const request=await api('/staff/access-recovery',{method:'POST',body:JSON.stringify({accountId,reason:reason.trim()})});activeRecovery=request;renderActiveRecovery(request);loadAccessRecoveryRequests();notify('Solicitud creada. Imprime el oficio y solicita la firma del titular.');}
 catch(e){notify(e.message);}
}
function printRecoveryOffice(request){
 const w=window.open('','_blank');if(!w){notify('Permite ventanas emergentes para imprimir el oficio.');return;}
 const date=new Date(request.created_at||Date.now()).toLocaleString('es-MX',{dateStyle:'long',timeStyle:'short'}),holder=escape(request.holder||request.legal_name||'Titular no especificado'),email=escape(request.email||request.contact_email||'No disponible'),account=escape(request.account_masked||'••••'),reason=escape(request.reason||'No especificado'),folio=escape(request.folio||'');
 w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Oficio de recuperación · ${folio}</title><style>
 @page{size:A4;margin:17mm 19mm 18mm}*{box-sizing:border-box}html,body{margin:0;padding:0;color:#1d2d3c;font-family:Arial,Helvetica,sans-serif;font-size:10.5pt;line-height:1.55}.page{position:relative;min-height:260mm;padding-bottom:18mm;page-break-after:always;break-after:page}.page:last-child{page-break-after:auto;break-after:auto}
 .masthead{display:flex;justify-content:space-between;border-bottom:3px solid #b69a50;padding-bottom:12px;margin-bottom:22px}.brand{font-size:15pt;font-weight:800;letter-spacing:.12em;color:#17334a}.brand small{display:block;font-size:7pt;letter-spacing:.18em;color:#167b78;margin-top:4px}.folio{font-size:9pt;font-weight:700;text-align:right;color:#17334a}.folio small{display:block;color:#647887;font-weight:400;margin-top:4px}
 .doc-title{font-size:14pt;line-height:1.25;text-align:center;margin:18px 0 4px;color:#17334a}.doc-subtitle{text-align:center;font-size:8pt;letter-spacing:.14em;color:#167b78;text-transform:uppercase;margin-bottom:24px}.place-date{text-align:right;margin:0 0 22px;font-size:9.5pt}.to{margin:0 0 18px}.to b{display:block;text-transform:uppercase}p{margin:10px 0;text-align:justify}
 .subject{border:1px solid #d5dde3;padding:10px 13px;margin:15px 0;background:#f7f9fa}.subject b{display:block;font-size:8pt;letter-spacing:.1em;color:#667987;margin-bottom:3px}.data-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:15px 0}.field{border:1px solid #d9e0e5;padding:9px 11px;min-height:53px;break-inside:avoid}.field.wide{grid-column:1/-1}.field label{display:block;text-transform:uppercase;font-size:7pt;letter-spacing:.09em;color:#6c7c87;margin-bottom:3px}.field strong{font-size:9.5pt}
 .section-title{font-size:9pt;text-transform:uppercase;letter-spacing:.08em;color:#173b50;border-bottom:1px solid #b8c9d1;padding-bottom:5px;margin:18px 0 8px}.notice{border-left:3px solid #16827c;background:#f1f7f6;padding:11px 13px;margin:15px 0;font-size:9pt}.declaration{border:1px solid #d9e0e5;padding:12px 14px;margin:16px 0}.signature-grid{display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-top:42px}.signature{border-top:1px solid #425665;padding-top:7px;text-align:center;font-size:8pt;min-height:48px}.signature small{display:block;color:#73838e;margin-top:3px}.internal{background:#f7f9fa;border:1px solid #d9e0e5;padding:13px;margin-top:18px}.checkline{margin:9px 0;font-size:9pt}.footer{position:absolute;bottom:0;left:0;right:0;border-top:1px solid #d7dfe4;padding-top:7px;display:flex;justify-content:space-between;font-size:7pt;color:#71818c}.watermark{position:absolute;right:0;top:46%;transform:rotate(-28deg);font-size:25pt;font-weight:800;letter-spacing:.13em;color:rgba(20,62,80,.055)}
 @media screen{body{background:#e9eef1;padding:18px}.page{max-width:210mm;margin:0 auto 18px;background:#fff;padding:17mm 19mm 25mm;box-shadow:0 8px 30px #102b3d18;min-height:297mm}}@media print{body{background:#fff}.page{min-height:260mm}}
 </style></head><body>
 <section class="page"><div class="watermark">ENTORNO SIMULADO</div><header class="masthead"><div class="brand">✦ BANCO AURORA<small>ÁREA DE ATENCIÓN Y SERVICIOS AL CLIENTE</small></div><div class="folio">FOLIO: ${folio}<small>Documento de trámite interno</small></div></header>
 <h1 class="doc-title">SOLICITUD DE RECUPERACIÓN DE ACCESO</h1><div class="doc-subtitle">Oficio de manifestación y autorización del titular</div><div class="place-date">Fecha de emisión: ${escape(date)}</div><div class="to"><b>A la Gerencia de Atención de Banco Aurora</b>Presente.</div>
 <p>Por medio de este escrito, la persona titular solicita formalmente el restablecimiento de su acceso al entorno digital de Banco Aurora mediante el procedimiento interno de identificación, revisión documental y autorización de sucursal.</p>
 <div class="subject"><b>ASUNTO</b>Solicitud de recuperación de credenciales y renovación de factores de autenticación.</div><h2 class="section-title">I. Datos de identificación del titular</h2>
 <div class="data-grid"><div class="field wide"><label>Nombre completo</label><strong>${holder}</strong></div><div class="field"><label>Correo registrado</label><strong>${email}</strong></div><div class="field"><label>Cuenta asociada</label><strong>${account}</strong></div><div class="field wide"><label>Folio de seguimiento</label><strong>${folio}</strong></div></div>
 <h2 class="section-title">II. Motivo de la solicitud</h2><div class="field wide"><label>Manifestación del titular</label><strong>${reason}</strong></div><h2 class="section-title">III. Declaración y autorización</h2>
 <div class="declaration"><p>Declaro que solicito voluntariamente la recuperación del acceso asociado a la cuenta señalada y que la información asentada corresponde a mi solicitud. Autorizo que, una vez revisada y aprobada la evidencia, se invaliden las sesiones digitales anteriores y se restablezcan los factores de autenticación conforme al procedimiento de seguridad de Banco Aurora.</p><p>Reconozco que estableceré personalmente una contraseña nueva en el portal seguro mediante un código temporal de un solo uso entregado por separado. La contraseña, el NIP, la Clave Polar y los códigos de autenticación nunca deberán escribirse en este oficio.</p></div>
 <div class="notice"><b>Medida de seguridad:</b> este oficio no contiene contraseñas ni códigos secretos. El código temporal vence en 20 minutos y solo permite iniciar el procedimiento una vez.</div><div class="signature-grid"><div class="signature">Firma autógrafa del titular<small>Nombre y fecha</small></div><div class="signature">Nombre y firma del operador<small>Sucursal y número de empleado</small></div></div>
 <footer class="footer"><span>Banco Aurora · Documento interno de entorno simulado</span><span>${folio} · Página 1 de 2</span></footer></section>
 <section class="page"><div class="watermark">USO INTERNO</div><header class="masthead"><div class="brand">✦ BANCO AURORA<small>CONTROL DOCUMENTAL Y VALIDACIÓN</small></div><div class="folio">FOLIO: ${folio}<small>Continuación del trámite</small></div></header>
 <h1 class="doc-title">CONSTANCIA DE REVISIÓN Y CONTROL</h1><div class="doc-subtitle">Sección para uso exclusivo del personal autorizado</div><p>El personal de sucursal verificará que el documento firmado corresponda al folio abierto y que la evidencia se encuentre íntegra, legible y asociada al titular correcto.</p>
 <h2 class="section-title">IV. Lista de verificación documental</h2><div class="checkline">□ Identidad del titular contrastada con el expediente registrado.</div><div class="checkline">□ Cuenta localizada y estado operativo confirmado.</div><div class="checkline">□ Firma del titular presente y legible.</div><div class="checkline">□ Folio del oficio coincide con el folio electrónico.</div><div class="checkline">□ Evidencia digital cargada y asociada al expediente.</div><div class="checkline">□ Autorización del operador realizada con su autenticador.</div>
 <h2 class="section-title">V. Resultado de la revisión</h2><div class="data-grid"><div class="field"><label>Resultado</label><strong>□ Aprobado　 □ Rechazado　 □ Pendiente</strong></div><div class="field"><label>Fecha y hora de revisión</label><strong>____________________________</strong></div><div class="field wide"><label>Observaciones del operador</label><strong style="display:block;height:52px"></strong></div><div class="field"><label>Nombre del operador</label><strong>____________________________</strong></div><div class="field"><label>Identificador de sucursal</label><strong>____________________________</strong></div></div>
 <div class="internal"><b>Registro electrónico:</b><p>El sistema conservará el folio, la huella SHA-256 de la evidencia, el estado del trámite, la fecha de autorización y el identificador del operador. La evidencia se almacena con acceso restringido y no se publica.</p><p>El código temporal no debe anotarse ni conservarse fuera del procedimiento autorizado. Al completar la recuperación, las sesiones previas quedarán invalidadas y el cliente deberá configurar su autenticador y activar nuevamente su Clave Polar.</p></div>
 <div class="signature-grid"><div class="signature">Revisión documental<small>Nombre, firma y fecha</small></div><div class="signature">Autorización de sucursal<small>Nombre, firma y fecha</small></div></div><footer class="footer"><span>Banco Aurora · Uso interno · No constituye documento bancario oficial</span><span>${folio} · Página 2 de 2</span></footer></section>
 <script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250));</script></body></html>`);
 w.document.close();w.focus();
}
async function getRecoveryOcr(){
 if(!window.Tesseract)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';s.onload=resolve;s.onerror=()=>reject(Error('No se pudo cargar OCR; captura el folio manualmente.'));document.head.appendChild(s);});
 if(!recoveryOcrWorker)recoveryOcrWorker=await window.Tesseract.createWorker('spa');
 return recoveryOcrWorker;
}
async function renderActiveRecovery(request){
 activeRecovery=request;currentEvidenceFile=null;
 const root=$('#accessRecoveryCurrent');if(!root)return;
 const canUpload=request.status==='pending_evidence',canApprove=request.status==='pending_approval';
 root.innerHTML='<article class="panel"><div class="flex justify-between gap-2 flex-wrap"><div><span class="eyebrow dark">TRÁMITE DE RECUPERACIÓN</span><h3>'+escape(request.folio)+'</h3><p>'+escape(request.holder||request.legal_name||'')+' · '+escape(request.account_masked||'')+'</p></div><span class="status-pill">'+escape(request.status)+'</span></div><p class="small-muted mt-2">'+escape(request.reason)+'</p><div class="flex flex-wrap gap-2 mt-3"><button type="button" class="subtle" id="recoveryPrintOffice">Imprimir oficio para firma</button>'+(request.evidence_uploaded_at?'<button type="button" class="subtle" id="recoveryViewEvidence">Ver respaldo firmado</button>':'')+'</div>'+
 (canUpload?'<form id="recoveryEvidenceForm" class="mt-4"><label>Fotografía o PDF del oficio firmado<input class="input mt-1" id="recoveryEvidenceFile" type="file" accept="image/jpeg,image/png,application/pdf" capture="environment" required></label><p id="recoveryOcrStatus" class="small-muted mt-1">El OCR verificará el folio localmente; el archivo se guardará como respaldo restringido.</p><label>Folio reconocido<input class="input mt-1" id="recoveryEvidenceFolio" value="" placeholder="Folio AUR-RC-…" required></label><button class="primary mt-2" type="submit">Guardar respaldo firmado</button></form>':'')+
 (canApprove?'<form id="recoveryApproveForm" class="mt-4"><label>Código del autenticador de sucursal<input class="input mt-1" name="code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required></label><button class="primary mt-2" type="submit">Autorizar y emitir código temporal</button></form>':'')+
 (request.status==='approved'?'<p class="small-muted mt-3">Código temporal emitido. Por seguridad no puede volver a mostrarse. El cliente debe utilizarlo antes de su vencimiento.</p>':'')+
 (request.status==='completed'?'<p class="small-muted mt-3">Acceso restablecido. Las sesiones anteriores quedaron invalidadas.</p>':'')+
 (request.status==='rejected'?'<p class="small-muted mt-3">Solicitud rechazada: '+escape(request.rejection_reason||'')+'</p>':'')+
 ((canUpload||canApprove)?'<button type="button" class="danger mt-3" id="recoveryReject">Rechazar solicitud</button>':'')+
 '<div id="recoveryTokenOutput" class="mt-3"></div></article>';
 $('#recoveryPrintOffice')?.addEventListener('click',()=>printRecoveryOffice(request));
 $('#recoveryViewEvidence')?.addEventListener('click',()=>window.open('/api/staff/access-recovery/'+encodeURIComponent(request.id)+'/evidence','_blank','noopener'));
 $('#recoveryEvidenceFile')?.addEventListener('change',async e=>{
  const file=e.target.files?.[0];currentEvidenceFile=file||null;if(!file)return;
  const status=$('#recoveryOcrStatus');status.textContent='Leyendo folio localmente…';
  try{const worker=await getRecoveryOcr(),result=await worker.recognize(file),raw=String(result.data?.text||'').toUpperCase(),compact=raw.replace(/[^A-Z0-9]/g,''),key=String(request.folio).toUpperCase().replace(/[^A-Z0-9]/g,'');if(compact.includes(key)){$('#recoveryEvidenceFolio').value=request.folio;status.textContent='Folio reconocido. Confirma que el oficio esté firmado y legible.';}else status.textContent='No se reconoció el folio automáticamente. Corrige el campo manualmente después de revisar el oficio.';}
  catch(e){status.textContent='OCR no disponible. Puedes capturar el folio manualmente.';}
 });
 $('#recoveryEvidenceForm')?.addEventListener('submit',uploadRecoveryEvidence);
 $('#recoveryReject')?.addEventListener('click',async()=>{const reason=prompt('Motivo del rechazo (mínimo 8 caracteres):');if(!reason||reason.trim().length<8)return;try{await api('/staff/access-recovery/'+encodeURIComponent(request.id)+'/reject',{method:'POST',body:JSON.stringify({reason})});notify('Solicitud rechazada.');await openRecoveryRequest(request.id);loadAccessRecoveryRequests();}catch(e){notify(e.message);}});
 $('#recoveryApproveForm')?.addEventListener('submit',approveRecovery);
}
async function uploadRecoveryEvidence(event){
 event.preventDefault();const file=currentEvidenceFile,folio=$('#recoveryEvidenceFolio').value.trim();
 if(!file||!['image/jpeg','image/png','application/pdf'].includes(file.type)||file.size>5242880){notify('Selecciona una foto JPEG/PNG o PDF de máximo 5 MiB.');return;}
 if(folio!==activeRecovery.folio){notify('El folio leído debe coincidir con el folio del trámite.');return;}
 const button=event.currentTarget.querySelector('button');button.disabled=true;
 try{const r=await fetch('/api/staff/access-recovery/'+encodeURIComponent(activeRecovery.id)+'/evidence',{method:'POST',credentials:'same-origin',headers:{'Content-Type':file.type},body:file});let data={};try{data=await r.json();}catch{}if(!r.ok)throw Error(data.error||'No se pudo guardar el respaldo.');notify('Oficio firmado guardado como respaldo.');await openRecoveryRequest(activeRecovery.id);loadAccessRecoveryRequests();}
 catch(e){notify(e.message);}finally{button.disabled=false;}
}
async function approveRecovery(event){
 event.preventDefault();const form=event.currentTarget,code=new FormData(form).get('code'),button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/staff/access-recovery/'+encodeURIComponent(activeRecovery.id)+'/approve',{method:'POST',body:JSON.stringify({code})});const output=$('#recoveryTokenOutput');output.innerHTML='<div class="notice"><b>Código temporal de un solo uso</b><code class="block break-all mt-2">'+escape(result.resetToken)+'</code><p class="small-muted mt-2">Entrégalo personalmente al titular. Vence en 20 minutos. No lo escribas en el oficio ni lo guardes en la evidencia.</p><button type="button" class="subtle mt-2" id="copyRecoveryToken">Copiar código</button><a class="subtle mt-2 inline-block" target="_blank" rel="noopener" href="/recover?token='+encodeURIComponent(result.resetToken)+'">Abrir portal de recuperación</a></div>';$('#copyRecoveryToken').onclick=()=>navigator.clipboard?.writeText(result.resetToken).then(()=>notify('Código copiado.'));notify('Recuperación autorizada. Entrega el código temporal al titular.');form.remove();loadAccessRecoveryRequests();}
 catch(e){notify(e.message);}finally{button.disabled=false;}
}
async function openRecoveryRequest(id){try{const request=await api('/staff/access-recovery/'+encodeURIComponent(id));await renderActiveRecovery(request);}catch(e){notify(e.message);}}
async function loadAccessRecoveryRequests(){
 const root=$('#accessRecoveryList');if(!root)return;
 try{const rows=await api('/staff/access-recovery');root.innerHTML='<h4 class="mt-3">Historial de solicitudes</h4>'+(rows.length?rows.map(x=>'<div class="flex flex-wrap justify-between items-center gap-2 border-b py-2"><div><b>'+escape(x.folio)+'</b><p class="small-muted">'+escape(x.legal_name)+' · '+escape(x.account_masked)+' · '+escape(x.status)+'</p></div><button type="button" class="subtle" data-recovery-open="'+escape(x.id)+'">Abrir trámite</button></div>').join(''):'<p class="small-muted">No hay solicitudes registradas.</p>');root.querySelectorAll('[data-recovery-open]').forEach(btn=>btn.onclick=()=>openRecoveryRequest(btn.dataset.recoveryOpen));}
 catch(e){root.textContent=e.message;}
}
function printAccountCard(card){
 const w=window.open('','_blank');if(!w){notify('Permite las ventanas emergentes para imprimir el tarjetón.');return;}
 w.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tarjetón Banco Aurora</title><style>body{font-family:Arial,sans-serif;background:#eef2f6;padding:24px;color:#102a43}.aurora-account-credential{width:340px;max-width:100%;margin:20px auto;background:#102a43;color:#fff;border-radius:18px;padding:22px;box-sizing:border-box;box-shadow:0 8px 28px #0f172a22}.aurora-account-credential-brand{font-weight:800;letter-spacing:.12em;color:#d4af37}.aurora-account-credential-brand span{display:block;font-size:9px;letter-spacing:.18em;margin-top:5px;color:#b8c7d9}.aurora-account-credential h2{font-size:19px;margin:26px 0 5px}.aurora-account-credential p{color:#d4af37;font-size:12px}.account-card-meta{display:flex;justify-content:space-between;font-size:10px;color:#b8c7d9;margin:16px 0}.aurora-account-credential svg{display:block;width:100%;height:auto;background:#fff;padding:10px 5px;box-sizing:border-box;border-radius:5px}.account-card-reference{display:block;text-align:center;font-family:monospace;margin-top:8px;color:#fff}.aurora-account-credential small{display:block;text-align:center;font-size:9px;color:#b8c7d9;margin-top:14px;line-height:1.4}@media print{body{background:#fff;padding:0}.aurora-account-credential{margin:0;box-shadow:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body>'+accountCardMarkup(card)+'</body></html>');
 w.document.close();w.focus();setTimeout(()=>w.print(),300);
}
async function openAccountCard(id,targetId='accountCardResult'){
 try{const card=await api('/account-card/'+encodeURIComponent(id));const target=document.getElementById(targetId);if(target){target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';document.querySelector('#accountCardPrint')?.addEventListener('click',()=>printAccountCard(card));}else printAccountCard(card);}
 catch(e){notify(e.message);}
}
$('#recoveryResetForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,values=formObject(form);if(values.newPassword!==values.confirmPassword){notify('Las contraseñas no coinciden.');return;}
 const button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/recover-access',{method:'POST',body:JSON.stringify({token:values.token,newPassword:values.newPassword})});form.hidden=true;$('#recoveryResetResult').innerHTML='<div class="panel recovery-secret"><h3>Acceso restablecido</h3><p>Abre tu aplicación de autenticación y escanea este QR. Si no puedes escanearlo, utiliza la semilla manual. El QR y la semilla solo se muestran una vez.</p><img class="authenticator-qr" alt="QR para configurar Banco Aurora" src="'+escape(result.totpQrDataUrl)+'"><label>Semilla manual del autenticador</label><code class="block break-all">'+escape(result.totpSecret)+'</code><label class="mt-2">URI de configuración</label><code class="block break-all">'+escape(result.totpUri)+'</code><button type="button" class="subtle mt-2" id="copyNewTotp">Copiar semilla</button><a class="primary full mt-3 inline-block" href="/login">Ir a iniciar sesión</a></div>';$('#copyNewTotp').onclick=()=>navigator.clipboard?.writeText(result.totpSecret).then(()=>notify('Semilla copiada.'));notify('Acceso restablecido. Configura el autenticador antes de iniciar sesión.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#loginForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;$('#loginAlert').hidden=true;try{const u=await api('/login',{method:'POST',body:JSON.stringify({...formObject(form),portal:location.pathname==='/access/admin'?'staff':'client'})});currentRole=u.role;mustChange=u.must_change_password;const next=new URLSearchParams(location.search).get('returnTo');route(u.role==='client'&&/^\/checkout\/[0-9a-f-]{36}$/i.test(next||'')?next:u.role==='staff'?'/access/admin':'/app');form.reset();}catch(ex){showAlert('#loginAlert',ex.message);}finally{btn.disabled=false;}};
$$('.logout').forEach(el=>el.onclick=async()=>{try{await api('/logout',{method:'POST',body:'{}'});}catch{}currentRole=null;route('/');});
async function refreshCustomer(){try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;$('#customerEmail').textContent=me.email;$('#forcePassword').hidden=!mustChange;$('#transferPanel').hidden=mustChange;$('#historyPanel').hidden=mustChange;$('#accountsPanel').hidden=mustChange;$('#cardsPanel').hidden=mustChange;$('#polarPanel').hidden=mustChange;$('#creditPanel').hidden=mustChange;$('#contractsPanel').hidden=mustChange;if(mustChange)return;const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);refreshCards();refreshPolarStatus();refreshClientCreditApplications();contractUI?.loadClient().catch(e=>notify(e.message));customerAccounts=accounts;$('#customerAccounts').innerHTML=accounts.map(a=>`<article class="account-tile"><div><small>${escape(a.legal_name)} · ${escape(a.kind)}</small><div class="account-identifier">Cuenta de ventanilla · ${escape(a.branch_account_no)}</div><div class="account-identifier">Cuenta interna · ${escape(a.account_no)}</div><div class="account-identifier">Interbancario Aurora · ${escape(a.interbank_demo_id)}</div><div class="account-identifier">Código de sucursal · ${escape(a.branch_route_demo)}</div><div class="account-identifier">Código internacional de Aurora (compartido) · ${escape(a.bic_demo)}</div>${a.account_credential_requested?'<button type="button" class="subtle" data-account-card="'+escape(a.id)+'">▥ Ver tarjetón informativo</button>':'<small class="account-identifier">Tarjetón no solicitado</small>'}</div><div><small>Saldo disponible · MXN</small><br><strong>${Number(a.balance).toLocaleString('es-MX',{minimumFractionDigits:2})}</strong></div></article>`).join('')||'<p>No se encontraron cuentas</p>';$('#customerAccounts').querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));$('#transferSource').innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');$('#customerHistory').innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';$('#customerHistory').querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));}catch(ex){notify(ex.message);}}
$('#reloadCustomer').onclick=refreshCustomer;
async function refreshCards(){try{const cards=await api('/cards'),list=$('#customerCards');const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)}"><div class="virtual-card-brand">BANCO AURORA <span>✦</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small></span><button class="reveal-card" data-card-id="${escape(c.id)}" type="button">Ver datos</button></div></article>`).join(''):'<p>Tu cuenta todavía no tiene tarjetas virtuales. Solicítala en sucursal.</p>';list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));}catch(e){notify(e.message);}}
async function revealCard(id){
 const code=prompt('Introduce tu código del autenticador para mostrar los datos de la tarjeta');
 if(!code)return;
 try{const r=await api('/cards/'+encodeURIComponent(id)+'/reveal',{method:'POST',body:JSON.stringify({code})});
  const area=$('#cardReveal');area.hidden=false;
  $('#cardRevealDetails').textContent='Titular registrado: '+r.holder+' · Número: '+r.number+' · Vence: '+String(r.expiresMonth).padStart(2,'0')+'/'+r.expiresYear+' · Código de seguridad: '+r.cvc;
  area.scrollIntoView({behavior:'smooth',block:'center'});
 }catch(e){notify(e.message);}
}
$('#hideCard').onclick=()=>{$('#cardReveal').hidden=true;$('#cardRevealDetails').textContent='';};
$('#reloadCards').onclick=refreshCards;

async function refreshPolarStatus(){
 try{
  const v=await api('/polar/status');
  $('#polarStatus').textContent=v.lockedUntil?'Bloqueada temporalmente':v.enrolled?'Activa':'Pendiente';
  $('#polarForm').hidden=v.enrolled;
  $('#polarEnrolled').hidden=!v.enrolled;
  if(v.lockedUntil)$('#polarMessage').textContent='Bloqueada hasta '+new Date(v.lockedUntil).toLocaleString('es-MX')+'. Puedes recuperarla con tu autenticador.';
  else $('#polarMessage').textContent='';
 }catch(e){$('#polarStatus').textContent='No disponible';}
}
$('#polarForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
 try{await api('/polar/enroll',{method:'POST',body:JSON.stringify(formObject(form))});
  form.reset();notify('Clave Polar activada');await refreshPolarStatus();}
 catch(e){$('#polarMessage').textContent=e.message;}finally{btn.disabled=false;}
};
$('#polarRecoveryForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
 try{await api('/polar/recover',{method:'POST',body:JSON.stringify(formObject(form))});
  form.reset();notify('Clave Polar restablecida; puedes activar una nueva.');await refreshPolarStatus();}
 catch(e){$('#polarMessage').textContent=e.message;}finally{btn.disabled=false;}
};
$('#passwordForm').onsubmit=async e=>{e.preventDefault();const el=e.currentTarget;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(el))});notify('Contraseña actualizada');await refreshCustomer();}catch(ex){notify(ex.message);}};
const key=()=>crypto.randomUUID().replace(/-/g,'');
async function showReceipt(reference,title){
 if(!reference){notify(title);return;}
 notify(title+' · Comprobante disponible');
 try{await receiptUI.open(reference);}
 catch(e){notify('Movimiento confirmado, pero no se pudo abrir el comprobante: '+e.message);}
}

$('#copyReceipt').onclick=async()=>{const ref=$('#receiptReference').textContent;
 try{await navigator.clipboard.writeText(ref);notify('Referencia copiada');}catch{notify('Selecciona la referencia para copiarla');}
};
$('#staffReceiptLookup').onsubmit=async e=>{
 e.preventDefault();
 const reference=String(e.currentTarget.elements.reference.value||'').trim().toUpperCase();
 try{await receiptUI.open(reference);}catch(error){notify(error.message);}
};
$('#verifyReceiptForm').onsubmit=async e=>{
 e.preventDefault();const reference=e.currentTarget.elements.reference.value.trim().toUpperCase();
 try{const r=await api('/receipts/'+encodeURIComponent(reference));$('#verifyResult').textContent='Confirmado · '+r.amount+' '+r.currency+' · '+new Date(r.createdAt).toLocaleString('es-MX');}
 catch(err){$('#verifyResult').textContent=err.message;}
};

$('#transferForm').onsubmit=async e=>{e.preventDefault();const el=e.currentTarget;const btn=el.querySelector('button');btn.disabled=true;$('#transferAlert').hidden=true;try{const data={...formObject(el),key:key()};const r=await api('/transfer',{method:'POST',body:JSON.stringify(data)});el.reset();await refreshCustomer();await showReceipt(r.reference,'Transferencia exitosa');}catch(ex){showAlert('#transferAlert',ex.message);}finally{btn.disabled=false;}};
async function refreshStaff(){try{const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);currentRole=me.role;$('#staffAccounts').innerHTML=accounts.map(a=>`<div class="staff-account"><span><strong>${escape(a.legal_name)}</strong><br>${escape(a.account_no)} · ${escape(a.kind)}</span><strong>$${escape(a.balance)}</strong></div>`).join('')||'No hay cuentas todavía';}catch(ex){notify(ex.message);}}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:String(new FormData(form).get('reference')||'').trim()})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
};
async function loadStaffCardEligibility(){
 const form=$('#issueCardForm');if(!form)return;const accountNo=form.elements.accountNo.value.trim(),panel=$('#staffCardEligibility'),select=$('#staffCardProduct'),submit=form.querySelector('button[type="submit"]');
 if(accountNo.length<8){panel.innerHTML='<p class="small-muted">Captura una cuenta para consultar sus tarjetas y productos disponibles.</p>';select.innerHTML='<option value="">Primero consulta una cuenta</option>';submit.disabled=true;return;}
 panel.textContent='Consultando titular, tarjetas actuales y elegibilidad…';submit.disabled=true;
 try{const data=await api('/staff/cards/eligibility?accountNo='+encodeURIComponent(accountNo));
 const benefit=p=>Number(p.cashback_bps)>0?'Cashback '+(Number(p.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(p.annual_yield_bps)>0?'Rendimiento anual simulado '+(Number(p.annual_yield_bps)/100).toLocaleString('es-MX')+'%':'Sin recompensa adicional';
 const active=data.existingCards.filter(c=>c.status==='active');
 const old=active.length?'<div class="staff-card-existing"><strong>Tarjetas que ya tiene este cliente</strong>'+active.map(c=>'<div class="staff-card-existing-row"><b>'+escape(c.display_name)+'</b><span>'+escape(c.product_code)+' · '+escape(benefit(c))+'</span><small>Se conserva activa; no se reemplazará.</small></div>').join('')+'</div>':'<p class="small-muted">Este cliente todavía no tiene tarjetas activas.</p>';
 const rows=data.products.map(p=>'<div class="staff-card-product '+(p.eligible?'is-eligible':'is-ineligible')+'"><div><b>'+escape(p.name)+'</b><span>'+escape(p.description)+'</span><small>'+escape(benefit({cashback_bps:p.cashbackBps,annual_yield_bps:p.annualYieldBps}))+'</small></div><strong>'+(p.eligible?'Disponible':'No disponible')+'</strong><small>'+escape(p.eligible?'Score '+data.score+' · cumple requisitos':p.reasons.join(' · '))+'</small></div>').join('');
 panel.innerHTML='<div class="staff-card-account"><b>'+escape(data.account.holder)+'</b><span>Cuenta '+escape(data.account.number)+' · '+escape(data.account.kind)+' · Score '+escape(data.score)+'</span></div>'+old+'<div class="staff-card-product-list"><strong>Productos que puede contratar</strong>'+rows+'</div>';
 select.innerHTML='<option value="">Selecciona un producto elegible</option>'+data.products.map(p=>'<option value="'+escape(p.code)+'" '+(p.eligible?'':'disabled')+'>'+escape(p.name)+(p.eligible?'':' · No elegible')+'</option>').join('');
 const firstEligible=data.products.find(p=>p.eligible);select.value=firstEligible?.code||'';submit.disabled=!firstEligible;
 }catch(e){panel.textContent=e.message;select.innerHTML='<option value="">No se pudo consultar la cuenta</option>';submit.disabled=true;}
}
const staffCardAccount=$('#issueCardForm')?.elements.accountNo;staffCardAccount?.addEventListener('change',loadStaffCardEligibility);staffCardAccount?.addEventListener('blur',loadStaffCardEligibility);
$('#issueCardForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');if(btn.disabled)return;btn.disabled=true;try{const r=await api('/staff/cards',{method:'POST',body:JSON.stringify(formObject(form))});notify('Nueva tarjeta '+r.productCode+' emitida. Las tarjetas anteriores permanecen activas.');const account=form.elements.accountNo.value;form.elements.code.value='';await loadStaffCardEligibility();form.elements.accountNo.value=account;}catch(e){notify(e.message);}finally{btn.disabled=false;}};

$('#merchantForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
 try{const r=await api('/staff/merchants',{method:'POST',body:JSON.stringify(formObject(form))});
  $('#merchantCredential').hidden=false;
  $('#merchantCredential').textContent='Convenio creado: '+r.merchant_key+'. Clave secreta (guárdala en Vercel Jaguar, no la publiques): '+r.apiKey;
  notify('Convenio creado. La clave solo aparecerá esta vez.');form.reset();
 }catch(e){notify(e.message);}finally{btn.disabled=false;}
};

// Productos y elegibilidad transparentes. Nunca ofrecen tarjeta automática a business.
let cachedCardProducts=[];
async function loadCardCatalog(){try{const result=await api('/card-products');cachedCardProducts=result.products||[];const select=$('#staffCardProduct'),guide=$('#newCardTierGuide');if(select)select.innerHTML='<option value="">Primero consulta una cuenta</option>';if(guide)guide.innerHTML=cachedCardProducts.map(p=>'<div class="tier-line"><strong>'+escape(p.display_name)+'</strong><span>'+escape(p.description)+' · Score '+escape(p.min_score)+' · '+escape(p.min_age_days)+' días</span></div>').join('');}catch(e){notify('No se pudo consultar el catálogo de tarjetas: '+e.message);}}
const signup=$('#customerForm');
function adjustSignupProducts(){
 const kind=signup.elements.kind.value;
 const box=$('#newDebitChoice');
 const chosen=$('#newCardChoice');
 if(kind==='business'){box.hidden=true;chosen.value='no';$('#newCardOptions').hidden=true;signup.elements.accountKind.value='business';}
 else{box.hidden=false;if(signup.elements.accountKind.value==='business')signup.elements.accountKind.value='checking';
 $('#newCardOptions').hidden=chosen.value!=='yes';}
}
signup.elements.kind.onchange=adjustSignupProducts;
$('#newCardChoice').onchange=adjustSignupProducts;
adjustSignupProducts();
loadCardCatalog();
$('#depositPurpose').onchange=()=>{
 const inst=$('#depositPurpose').value==='ithla_cash_transfer';
 $('#depositStaffOtp').hidden=!inst;const field=$('#depositStaffOtp input');
 field.required=inst;if(!inst)field.value='';
};
async function refreshClientCreditApplications(){
 try{
  const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>
   '<div class="credit-record"><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+'</span></div>').join('')
   :'<p>No hay solicitudes de crédito pendientes.</p>';
 }catch(e){notify(e.message);}
}
$('#creditApplyForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const result=await api('/credit/applications',{method:'POST',body:JSON.stringify(formObject(form))});
  form.reset();notify('Solicitud registrada para evaluación · Score de simulación '+result.score);await refreshClientCreditApplications();
 }catch(err){notify(err.message);}finally{button.disabled=false;}
};
async function refreshStaffCreditApplications(){
 try{
  const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>
   '<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+
   ' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+'</span></div>'+
   (v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved">Aprobar revisión</button></div>':'')+'</article>').join('')
   :'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');
 if(!code)return;
 try{
  await api('/staff/credit/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify({decision,code})});
  notify('Decisión de solicitud registrada. No se desembolsaron fondos.');await refreshStaffCreditApplications();
 }catch(e){notify(e.message);}
}
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p><p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code><button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
$('#depositForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});form.reset();await refreshStaff();await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};



async function refreshCheckout(){
 const id=location.pathname.split('/')[2];
 $('#checkoutResult').textContent='';
 try{
  const p=await api('/checkout/'+encodeURIComponent(id));
  $('#checkoutMerchant').textContent=p.merchant;
  $('#checkoutAmount').textContent='$'+Number(p.amount).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN';
  $('#checkoutState').textContent=p.state==='authorized'?'Pago confirmado':p.state==='expired'?'Enlace vencido':'Enlace de pago pendiente';
  $('#checkoutPayMethods').hidden=p.state!=='created';
  setCheckoutMethod(checkoutMethod);
  if(p.state!=='created'){
   $('#checkoutForm').hidden=true;
   $('#checkoutAccountForm').hidden=true;
  }
 }catch(e){
  $('#checkoutResult').textContent=e.message;
  $('#checkoutPayMethods').hidden=true;
  $('#checkoutForm').hidden=true;
  $('#checkoutAccountForm').hidden=true;
 }
}
document.querySelectorAll('[data-checkout-method]').forEach(button=>{
 button.addEventListener('click',()=>setCheckoutMethod(button.dataset.checkoutMethod));
});
$('#checkoutForm').onsubmit=async e=>{
 e.preventDefault();
 const form=e.currentTarget,btn=form.querySelector('button');
 btn.disabled=true;
 const id=location.pathname.split('/')[2];
 try{
  const r=await api('/checkout/'+encodeURIComponent(id)+'/authorize-card',{method:'POST',body:JSON.stringify(formObject(form))});
  form.reset();
  await refreshCheckout();
  const reward=Number(r.cashback)>0?' · Cashback acreditado: $'+Number(r.cashback).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN':'';
  $('#checkoutResult').textContent='Pago aprobado con tarjeta Aurora. Referencia: '+r.reference+reward;
 }catch(err){
  $('#checkoutResult').textContent=err.message;
 }finally{btn.disabled=false;}
};
$('#checkoutAccountForm').onsubmit=async e=>{
 e.preventDefault();
 const form=e.currentTarget,btn=form.querySelector('button');
 btn.disabled=true;
 const id=location.pathname.split('/')[2];
 try{
  const r=await api('/checkout/'+encodeURIComponent(id)+'/authorize-account',{method:'POST',body:JSON.stringify(formObject(form))});
  form.reset();
  await refreshCheckout();
  const reward=Number(r.cashback)>0?' · Cashback acreditado: $'+Number(r.cashback).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN':'';
  $('#checkoutResult').textContent='Pago aprobado desde tu cuenta Aurora. Referencia: '+r.reference+reward;
 }catch(err){
  $('#checkoutResult').textContent=err.message;
 }finally{btn.disabled=false;}
};

let setupToken='';
async function verifySetupAvailable(){
 try{const r=await api('/setup/status');if(!r.enabled){$('#setupStartPanel').hidden=true;$('#setupVerifyPanel').hidden=true;showAlert('#setupMessage','El acceso maestro ya está activado o el código temporal ha vencido.');}}
 catch(e){showAlert('#setupMessage',e.message);}
}
$('#setupStartForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;$('#setupMessage').hidden=true;
 try{const data=formObject(form);setupToken=data.token;const r=await api('/setup/start',{method:'POST',body:JSON.stringify(data)});
   $('#setupTotpSecret').textContent=r.totpSecret;$('#setupVerifyPanel').hidden=false;
   $('#setupStartPanel').hidden=true;form.reset();notify('Añade esta clave al autenticador y confirma el código.');}
 catch(e){showAlert('#setupMessage',e.message);}finally{button.disabled=false;}
};
$('#setupVerifyForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;$('#setupMessage').hidden=true;
 try{await api('/setup/activate',{method:'POST',body:JSON.stringify({token:setupToken,code:form.elements.code.value})});
   setupToken='';$('#setupTotpSecret').textContent='';form.reset();$('#setupVerifyPanel').hidden=true;
   showAlert('#setupMessage','Administrador activado. Ya puedes acceder a tu sucursal con correo, contraseña y código TOTP.');
   setTimeout(()=>route('/access/admin'),1800);}
 catch(e){showAlert('#setupMessage',e.message);}finally{button.disabled=false;}
};

receiptUI=configureReceipts(api,notify);
contractUI=initAuroraContracts({api,notify});
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
