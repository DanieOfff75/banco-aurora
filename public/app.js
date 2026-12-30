import {ean13Svg,ean13Value} from './ean13.js';
import {configureReceipts} from './receipts.js';
import {initAuroraContracts} from './contracts.js';
const $=s=>document.querySelector(s);const $$=s=>Array.from(document.querySelectorAll(s));
let currentRole=null;let customerAccounts=[];let customerCreditAgreements=[];let customerCardsCache=[];let customerCreditCardApps=[];let mustChange=false;let checkoutMethod='card';
let receiptUI=null;
let contractUI=null;let businessGatewayAgreement='';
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
function operationLabel(type){return ({deposit:'Depósito',internal:'Transferencia interna',external:'Transferencia externa',card_payment:'Cargo vía tarjeta Aurora',card_refund:'Reembolso de tarjeta',automatic_payment:'Pago automático',loan_disbursement:'Disposición de crédito',credit_card_interest:'Interés de tarjeta',cashback:'Cashback Aurora',yield:'Rendimiento Aurora'})[type]||type;}
function setCheckoutMethod(method){checkoutMethod=method==='account'?'account':'card';document.querySelectorAll('[data-checkout-method]').forEach(b=>{const active=b.dataset.checkoutMethod===checkoutMethod;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});const pending=!document.querySelector('#checkoutPayMethods')?.hidden;$('#checkoutForm').hidden=!pending||checkoutMethod!=='card';$('#checkoutAccountForm').hidden=!pending||checkoutMethod!=='account';}
async function api(url,options={}){const r=await fetch('/api'+url,{credentials:'same-origin',headers:{'Content-Type':'application/json'},...options});let d;try{d=await r.json()}catch{d={error:'Respuesta inesperada'}}if(!r.ok)throw Error(d.error||'Ocurrió un error');return d;}
function notify(s){const x=$('#toast');x.textContent=s;x.classList.add('show');setTimeout(()=>x.classList.remove('show'),5000);}
let activeNotification=null,pendingTermsContract=null;
function closeNotification(){const overlay=$('#notificationOverlay');if(overlay)overlay.hidden=true;activeNotification=null;}
async function markNotificationRead(item){if(!item||item.required)return;try{await api('/notifications/'+encodeURIComponent(item.id)+'/read',{method:'POST',body:'{}'});}catch(e){console.warn('Notification read:',e.message);}}
function openNotification(item,contract){if(!item)return;activeNotification=item;pendingTermsContract=contract||null;$('#notificationTitle').textContent=item.title;$('#notificationBody').textContent=item.body;$('#notificationDate').textContent=new Date(item.created_at).toLocaleString('es-MX');$('#notificationLater').hidden=!!item.required;$('#notificationAction').textContent=item.notification_type==='contract'?'Leer y firmar contrato →':item.notification_type==='credit_offer'?'Ver oferta →':'Entendido';$('#notificationOverlay').hidden=false;}
$('#notificationLater').onclick=async()=>{await markNotificationRead(activeNotification);closeNotification();};
$('#notificationAction').onclick=async()=>{const item=activeNotification,contract=pendingTermsContract;closeNotification();if(item?.notification_type==='contract'&&contract){await contractUI?.open(contract.id);return;}await markNotificationRead(item);if(item?.action_path){const target=new URL(item.action_path,location.origin);const section=target.searchParams.get('section');if(section)showCustomerSection(section);else route('/app');return;}if(item?.notification_type==='credit_offer'){showCustomerSection(/tarjeta/i.test((item.title||'')+' '+(item.body||''))?'wallet':'credits');return;}}
function showAlert(selector,message){const x=$(selector);x.hidden=false;x.textContent=message;}
function showView(name){$$('.view').forEach(el=>el.hidden=true);$('#'+name+'View').hidden=false;window.scrollTo(0,0);}
function showCustomerSection(name){
 if(mustChange)return;
 const tabs=$$('.customer-tab'),sections=$$('#customerView .portal-content > section[data-customer-section]');
 if(!tabs.some(t=>t.dataset.customerSection===name))name='accounts';
 tabs.forEach(t=>{const active=t.dataset.customerSection===name;t.classList.toggle('active',active);t.setAttribute('aria-pressed',String(active));});
 sections.forEach(s=>{if(s.id==='receiptPanel')return;s.hidden=s.dataset.customerSection!==name;});
 if(name==='wallet'){refreshCards();refreshCreditCardStatements();}
 if(name==='credits'){refreshClientCreditApplications();refreshCreditAgreements();refreshCreditCardApplications();}
 if(name==='disputes'){refreshDisputes();refreshDisputeEligible();}
 if(name==='payments')refreshPaymentAgreements();
 if(name==='businessGateway')loadBusinessGateway(businessGatewayAgreement);
  if(name==='profile'){refreshCustomerProfile();refreshCustomerNotifications();}
}
$$('.customer-tab').forEach(t=>t.addEventListener('click',()=>showCustomerSection(t.dataset.customerSection)));

async function loadMerchantServiceRequests(){
 const root=$('#merchantServiceRequests');if(!root)return;
 root.textContent='Consultando solicitudes…';
 try{
  const rows=await api('/staff/merchant-service-requests');
  if(!rows.length){root.innerHTML='<p class="small-muted">No hay solicitudes pendientes de revisión.</p>';return;}
  root.innerHTML=rows.map(r=>'<article class="history-item"><div><strong>'+escape(r.legal_name)+' · '+escape(r.customer_no)+'</strong><small>'+escape(r.contact_email)+' · Cuenta •••• '+escape(String(r.branch_account_no||'').slice(-4))+'</small><p>'+escape(r.business_activity)+' · '+escape(r.expected_monthly_transactions)+' operaciones/mes · Volumen 
 const tabs=$$('.staff-tab'),allowed=tabs.map(x=>x.dataset.staffSection);
 if(!allowed.includes(name))name='registration';
 tabs.forEach(t=>{const active=t.dataset.staffSection===name;t.classList.toggle('active',active);t.setAttribute('aria-pressed',String(active));});
 $$('.staff-panel').forEach(p=>{p.hidden=p.dataset.section!==name;});
 const legacy=$('#staffReceipt');if(legacy)legacy.hidden=true;
 if(name==='credits'&&currentRole==='staff'){refreshStaffCreditApplications();refreshStaffCreditCardApplications();}
 if(name==='disputes'&&currentRole==='staff')refreshStaffDisputes();
 if(name==='merchants'&&currentRole==='staff')loadMerchantServiceRequests();
 if(name==='payments'&&currentRole==='staff')refreshStaffPaymentAgreements();
 if(name==='phone'&&currentRole==='staff')refreshStaffIvrCalls();
 if(name==='contracts'&&currentRole==='staff')contractUI?.loadStaff().catch(e=>notify(e.message));
 if(name==='recovery'&&currentRole==='staff')mountAccessRecovery();
}
$$('.staff-tab').forEach(t=>t.onclick=()=>switchStaffSection(t.dataset.staffSection));
function route(path,replace=false){if(replace)history.replaceState({},'',path);else history.pushState({},'',path);render();}
function render(){const p=location.pathname;if(p==='/recover'){showView('recovery');$('#recoveryToken').value=new URLSearchParams(location.search).get('token')||'';return;}if(/^\/checkout\/[0-9a-f-]{36}$/i.test(p)){showView('checkout');refreshCheckout();return;}if(p==='/setup'){showView('setup');verifySetupAvailable();return;}if(p==='/access/admin'){if(currentRole==='staff'){showView('staff');switchStaffSection('registration');refreshStaff();}else{showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL DE SUCURSAL';$('#loginTitle').textContent='Acceso de operadores';}}else if(p==='/app'){if(currentRole==='client'){showView('customer');refreshCustomer();}else{showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL';$('#loginTitle').textContent='Ingresa a tu cuenta';}}else if(p==='/login'){showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL';$('#loginTitle').textContent='Ingresa a tu cuenta';}else showView('home');}
$('#loginNav').onclick=()=>route('/login');$('#heroLogin').onclick=()=>route('/login');const checkoutLogin=$('#checkoutLogin');if(checkoutLogin)checkoutLogin.onclick=()=>route('/login?returnTo='+encodeURIComponent(location.pathname));$$('[data-route]').forEach(el=>el.onclick=()=>route(el.dataset.route));window.addEventListener('popstate',render);
function formObject(form){return Object.fromEntries(new FormData(form));}
function accountTileMarkup(a){
 const balance=Number(a.balance).toLocaleString('es-MX',{minimumFractionDigits:2});
 return `<article class="account-tile"><div class="account-tile-top"><div><small>${escape(a.kind==='business'?'CUENTA EMPRESARIAL':a.kind==='savings'?'CUENTA DE AHORRO':'CUENTA CORRIENTE')} · ${escape(a.status==='active'?'ACTIVA':a.status)}</small><div class="account-primary-number">${escape(a.branch_account_no||a.account_no)}</div><span class="account-primary-label">Número de cuenta de ventanilla</span></div><div class="account-balance"><small>Saldo disponible · MXN</small><strong>${balance}</strong></div></div><details class="account-details" data-account-details="${escape(a.id)}"><summary>Ver identificadores y datos de cuenta</summary><dl><div><dt>Cuenta interna</dt><dd>${escape(a.account_no)}</dd></div><div><dt>Interbancario Aurora</dt><dd>${escape(a.interbank_demo_id||'No disponible')}</dd></div><div><dt>Código de sucursal</dt><dd>${escape(a.branch_route_demo||'No disponible')}</dd></div><div><dt>Código internacional Aurora</dt><dd>${escape(a.bic_demo||'No disponible')}</dd></div></dl></details>${a.account_credential_requested?'<button type="button" class="subtle account-credential-action" data-account-card="'+escape(a.id)+'">▥ Ver tarjetón EAN-13</button>':'<small class="account-credential-pending">Tarjetón no solicitado</small>'}</article>`;
}
function accountCardMarkup(card){
 const number=String(card.customerNo||'');return '<article class="aurora-account-credential"><div class="aurora-account-credential-brand">✦ BANCO AURORA <span>TARJETÓN DE IDENTIFICACIÓN DE CLIENTE · EAN-13</span></div><div class="credential-card-kicker">EXPEDIENTE PERSONAL</div><h2>'+escape(card.holder)+'</h2><div class="credential-customer-number"><small>NÚMERO ÚNICO Y PERMANENTE DE CLIENTE</small><strong>'+escape(number)+'</strong></div><div class="credential-barcode-label">Código de barras EAN-13 · identifica al cliente</div>'+ean13Svg(number,{height:66,moduleWidth:1.8,quiet:12})+'<div class="account-card-meta"><span>Cuenta asociada: '+escape(card.accountMasked)+'</span><span>Estado: '+escape(card.status)+'</span></div><small>'+escape(card.warning)+'</small></article>';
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
async function printRecoveryOffice(request){
 try{
  const response=await fetch('/api/staff/access-recovery/'+encodeURIComponent(request.id)+'/office.pdf',{credentials:'same-origin',headers:{Accept:'application/pdf'}});
  if(!response.ok){let data={};try{data=await response.json();}catch{}throw Error(data.error||'No se pudo generar el oficio PDF.');}
  const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='Oficio-'+String(request.folio||'Aurora')+'.pdf';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }catch(e){notify(e.message);}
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
 root.innerHTML='<article class="panel"><div class="flex justify-between gap-2 flex-wrap"><div><span class="eyebrow dark">TRÁMITE DE RECUPERACIÓN</span><h3>'+escape(request.folio)+'</h3><p>'+escape(request.holder||request.legal_name||'')+' · '+escape(request.account_masked||'')+'</p></div><span class="status-pill">'+escape(request.status)+'</span></div><p class="small-muted mt-2">'+escape(request.reason)+'</p><div class="flex flex-wrap gap-2 mt-3"><button type="button" class="subtle" id="recoveryPrintOffice">Descargar oficio PDF para firma</button>'+(request.evidence_uploaded_at?'<button type="button" class="subtle" id="recoveryViewEvidence">Ver respaldo firmado</button>':'')+'</div>'+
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
 w.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tarjetón Banco Aurora</title><style>body{font-family:Arial,sans-serif;background:#eef2f6;padding:24px;color:#102a43}.aurora-account-credential{width:340px;max-width:100%;margin:20px auto;background:#102a43;color:#fff;border-radius:18px;padding:22px;box-sizing:border-box;box-shadow:0 8px 28px #0f172a22}.aurora-account-credential-brand{font-weight:800;letter-spacing:.12em;color:#d4af37}.aurora-account-credential-brand span{display:block;font-size:9px;letter-spacing:.18em;margin-top:5px;color:#b8c7d9}.aurora-account-credential h2{font-size:19px;margin:26px 0 5px}.aurora-account-credential p{color:#d4af37;font-size:12px}.account-card-meta{display:flex;justify-content:space-between;font-size:10px;color:#b8c7d9;margin:16px 0}.aurora-account-credential svg{display:block;width:100%;height:auto;background:#fff;padding:10px 5px;box-sizing:border-box;border-radius:5px}.account-card-reference{display:block;text-align:center;font-family:monospace;margin-top:8px;color:#fff}.aurora-account-credential small{display:block;text-align:center;font-size:9px;color:#b8c7d9;margin-top:14px;line-height:1.4}.credential-card-kicker{margin-top:24px;font-size:9px;letter-spacing:.2em;color:#9ad8c7;font-weight:900}.credential-customer-number{display:flex;flex-direction:column;gap:5px;padding:12px 14px;border:1px solid #d7c28a66;border-radius:12px;background:#ffffff0b}.credential-customer-number small,.credential-barcode-label{font-size:8px;letter-spacing:.13em;color:#d5c38f;font-weight:800}.credential-customer-number strong{font-size:23px;letter-spacing:.12em;color:#fff}.credential-barcode-label{text-align:center;margin:15px 0 7px}.aurora-account-credential svg{display:block;width:100%;height:auto;background:#fff;padding:10px;border-radius:7px}.aurora-account-credential .account-card-meta{display:flex;justify-content:space-between;gap:8px;color:#c4d6df;font-size:10px;margin:13px 0 8px}@media print{body{background:#fff;padding:0}.aurora-account-credential{margin:0;box-shadow:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body>'+accountCardMarkup(card)+'</body></html>');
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
$$('.logout').forEach(el=>el.onclick=async()=>{stopCustomerLiveRefresh();try{await api('/logout',{method:'POST',body:'{}'});}catch{}currentRole=null;route('/');});
async function refreshCustomer(){
 try{
  const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;
  $('#customerEmail').textContent=me.email;$('#forcePassword').hidden=!mustChange;
  $('.customer-menu').hidden=mustChange;
  for(const id of ['transferPanel','historyPanel','accountsPanel','cardsPanel','polarPanel','creditPanel','contractsPanel','disputesPanel','paymentAgreementsPanel','profilePanel'])$('#'+id).hidden=mustChange;
  if(mustChange)return;
  const contracts=await contractUI?.loadClient()||[];
  const [profile,notifications,closures]=await Promise.all([api('/profile'),api('/notifications'),api('/closures')]);
  renderCustomerProfile(profile);renderCustomerNotifications(notifications);renderCustomerClosures(closures);
  const pending=contracts.find(x=>x.version==='AURORA-SIM-2026.3'&&!x.accepted_at);
  const first=notifications.find(x=>!x.read_at);
  if(pending){openNotification(first?.notification_type==='contract'?first:{id:'terms-'+pending.id,notification_type:'contract',title:'Firma requerida: contrato actualizado',body:'Debes revisar y aceptar la versión vigente del contrato antes de realizar operaciones.',severity:'warning',required:true,created_at:pending.issued_at},pending);return;}
  if(first)openNotification(first,null);
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  refreshCards();refreshCreditCardStatements();refreshPolarStatus();refreshClientCreditApplications();refreshCreditAgreements();refreshCreditCardApplications();refreshDisputes();refreshDisputeEligible();refreshPaymentAgreements();
  customerAccounts=accounts;showCustomerSection('accounts');
  $('#customerAccounts').innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
  $('#customerAccounts').querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  $('#transferSource').innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');
  $('#paymentDebitAccount').innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');
  $('#customerHistory').innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
  $('#customerHistory').querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  startCustomerLiveRefresh();
 }catch(ex){notify(ex.message);}
}

async function loadBusinessGateway(agreementNo=''){
 const root=$('#businessGatewayContent');if(!root)return;
 root.innerHTML='<p class="small-muted">Consultando el servicio empresarial…</p>';
 try{
  const query=agreementNo?'?agreementNo='+encodeURIComponent(agreementNo):'';
  const d=await api('/business/gateway'+query);
  businessGatewayAgreement=agreementNo;
  if(d.requiresAgreementNumber){
   root.innerHTML='<div class="panel"><h4>Convenio de pasarela registrado</h4><p>Esta cuenta ya tiene un convenio activo. Introduce el número de convenio que te proporcionó Banco Aurora para abrir el centro empresarial.</p><form id="businessAgreementForm" class="two-col mt-3"><label class="full-row">Número de convenio<input name="agreementNo" autocomplete="off" required maxlength="50" placeholder="Ej. AUR-BUS-2027-001"></label><div class="full-row"><button class="primary">Continuar al panel empresarial</button></div></form></div>';
   $('#businessAgreementForm').onsubmit=e=>{e.preventDefault();loadBusinessGateway(e.currentTarget.elements.agreementNo.value.trim());};
   return;
  }
  if(d.contract&&!d.requiresAgreementNumber){renderBusinessGatewayDashboard(d);return;}
  if(d.request){
   const status=({pending:'En revisión',in_review:'En revisión',approved:'Aprobada',rejected:'Requiere ajustes',cancelled:'Cancelada'})[d.request.status]||d.request.status;
   root.innerHTML='<div class="panel"><span class="product-mini-badge">'+escape(status)+'</span><h4 class="mt-2">Solicitud de contratación recibida</h4><p>Tu solicitud se encuentra en estado: <strong>'+escape(status)+'</strong>.</p><p class="small-muted">Actividad: '+escape(d.request.business_activity||'—')+' · Fecha: '+escape(new Date(d.request.requested_at).toLocaleString('es-MX'))+'</p>'+(d.request.review_note?'<p>'+escape(d.request.review_note)+'</p>':'')+'<p>Cuando Banco Aurora autorice el servicio, recibirás el número de convenio para activar este panel.</p></div>';
   return;
  }
  renderBusinessGatewayApplication(d);
 }catch(e){root.innerHTML='<div class="panel"><p class="error-text">'+escape(e.message)+'</p><button class="subtle" id="businessGatewayRetry">Reintentar</button></div>';$('#businessGatewayRetry')?.addEventListener('click',()=>loadBusinessGateway(agreementNo));}
}
function renderBusinessGatewayApplication(d){
 const a=d.account||{},offer=d.offer||{};
 $('#businessGatewayContent').innerHTML='<div class="panel"><span class="eyebrow dark">SOLICITUD DE CONTRATACIÓN</span><h4>Recibe pagos digitales con Aurora</h4><p>Solicita la activación de la pasarela para tu cuenta empresarial. Nuestro equipo revisará tu actividad y el volumen estimado antes de emitir un convenio.</p><div class="profile-summary mt-3"><div><small>Cuenta empresarial</small><strong>•••• '+escape(a.branch_account_no?.slice(-4)||'—')+'</strong></div><div><small>Vigencia de enlace</small><strong>30 minutos</strong></div><div><small>Canales habilitados</small><strong>Tarjeta y cuenta Aurora</strong></div></div><h4 class="mt-3">¿Qué incluye?</h4><ul class="small-muted"><li>Enlaces de pago temporales y compartibles.</li><li>Código QR para cada enlace.</li><li>Consulta de cobros, saldo y movimientos.</li><li>Conciliación de pagos en tu cuenta empresarial.</li></ul><p class="small-muted mt-2">Importante: actualmente los medios disponibles son tarjetas virtuales Aurora y cuentas Aurora. La aceptación de tarjetas físicas de otros bancos requiere integrar un adquirente externo y no está incluida en este servicio.</p><form id="businessGatewayRequestForm" class="two-col mt-3"><label>Actividad comercial<input name="businessActivity" required maxlength="160" placeholder="Ej. Comercio minorista"></label><label>Sitio web (opcional)<input name="website" type="url" placeholder="https://tuempresa.mx"></label><label>Volumen mensual estimado (MXN)<input name="monthlyVolume" type="number" min="0" step="0.01" required></label><label>Ticket promedio (MXN)<input name="averageTicket" type="number" min="0" step="0.01" required></label><label>Operaciones mensuales estimadas<input name="monthlyTransactions" type="number" min="0" step="1" required></label><label class="full-row">Describe tu negocio y cómo usarás la pasarela<textarea name="description" minlength="20" maxlength="2000" rows="4" required></textarea></label><div class="full-row"><button class="primary">Enviar solicitud de contratación</button></div></form></div>';
 $('#businessGatewayRequestForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
  try{const body=Object.fromEntries(new FormData(form));body.accountId=a.account_id;const r=await api('/business/gateway/request',{method:'POST',body:JSON.stringify(body)});notify('Solicitud enviada a Banco Aurora. Folio: '+r.request.id);await loadBusinessGateway();}
  catch(ex){notify(ex.message);}finally{btn.disabled=false;}
 };
}
function renderBusinessGatewayDashboard(d){
 const intents=d.intents||[],months={};
 for(const p of intents.filter(x=>x.state==='authorized')){const month=String(p.paid_at||p.created_at||'').slice(0,7)||'—';months[month]=(months[month]||0)+Number(p.amount||0);}
 const entries=Object.entries(months).sort((a,b)=>a[0].localeCompare(b[0])).slice(-6),max=Math.max(1,...entries.map(x=>x[1]));
 const bars=entries.length?entries.map(([month,value])=>'<div class="chart-bar-item"><div class="chart-bar-track"><span style="height:'+Math.max(4,value/max*100)+'%"></span></div><small>'+escape(month)+'</small><b>$'+value.toLocaleString('es-MX',{maximumFractionDigits:0})+'</b></div>').join(''):'<p class="small-muted">Aún no hay cobros confirmados para graficar.</p>';
 const recent=intents.slice(0,20).map(x=>'<tr><td>'+escape(x.external_charge_ref)+'</td><td>$'+Number(x.amount||0).toLocaleString('es-MX',{minimumFractionDigits:2})+'</td><td>'+escape(x.state)+'</td><td>'+escape(new Date(x.created_at).toLocaleString('es-MX'))+'</td><td><a href="/checkout/'+encodeURIComponent(x.id)+'" target="_blank" rel="noopener noreferrer">Abrir enlace ↗</a></td><td>'+(x.receipt_reference?escape(x.receipt_reference):'—')+'</td></tr>').join('')||'<tr><td colspan="6">Todavía no hay enlaces de pago.</td></tr>';
 $('#businessGatewayContent').innerHTML='<div class="profile-summary"><div><small>Ingresos brutos cobrados</small><strong>$'+Number(d.collected||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Saldo de la cuenta</small><strong>$'+Number(d.balance||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Pagos confirmados</small><strong>'+Number(d.paidCount||0)+'</strong></div></div><div class="panel mt-3"><div class="section-head"><div><span class="eyebrow dark">CONVENIO '+escape(d.contract?.merchantKey||'')+'</span><h4>'+escape(d.contract?.displayName||'Pasarela empresarial Aurora')+'</h4></div><button class="subtle" id="businessGatewayRefresh">Actualizar</button></div><form id="businessCreateLinkForm" class="two-col"><label>Importe a cobrar (MXN)<input name="amount" type="number" min="0.01" step="0.01" required></label><div class="flex items-end"><button class="primary">Generar nuevo enlace</button></div></form><div id="businessNewPaymentLink" class="mt-3"></div></div><div class="panel mt-3"><h4>Ingresos por mes</h4><div class="business-chart">'+bars+'</div></div><div class="panel mt-3"><h4>Enlaces y movimientos recientes</h4><div class="scroll"><table class="data-table"><thead><tr><th>Referencia</th><th>Importe</th><th>Estado</th><th>Creado</th><th>Enlace</th><th>Comprobante</th></tr></thead><tbody>'+recent+'</tbody></table></div></div>';
 $('#businessGatewayRefresh').onclick=()=>loadBusinessGateway(businessGatewayAgreement);
 $('#businessCreateLinkForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
  try{
   const r=await api('/business/gateway/intents',{method:'POST',body:JSON.stringify({accountId:d.account.account_id,agreementNo:d.contract.merchantKey,amount:form.elements.amount.value})});
   const node=$('#businessNewPaymentLink');
   node.innerHTML='<div class="panel"><strong>Nuevo enlace de pago</strong><p>$'+Number(r.amount).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN · vence '+escape(new Date(r.expiresAt).toLocaleString('es-MX'))+'</p><label>URL completa<input class="full-row" readonly value="'+escape(r.checkoutUrl)+'"></label><a class="primary" target="_blank" rel="noopener noreferrer" href="'+escape(r.checkoutUrl)+'">Abrir enlace</a><div id="businessPaymentQr" class="qr-preview mt-3"></div></div>';
   try{const qr=await import('https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm');const img=document.createElement('img');img.alt='Código QR del enlace de pago';img.width=220;img.height=220;img.src=await qr.toDataURL(r.checkoutUrl,{width:440,margin:3});$('#businessPaymentQr').replaceChildren(img);}catch{$('#businessPaymentQr').textContent='El enlace está listo; el QR no pudo generarse en este navegador.';}
   await loadBusinessGateway(businessGatewayAgreement);
  }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
 };
}
function renderCustomerProfile(profile){
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+Number(r.estimated_monthly_volume||0).toLocaleString('es-MX')+' MXN · Ticket 
 const tabs=$$('.staff-tab'),allowed=tabs.map(x=>x.dataset.staffSection);
 if(!allowed.includes(name))name='registration';
 tabs.forEach(t=>{const active=t.dataset.staffSection===name;t.classList.toggle('active',active);t.setAttribute('aria-pressed',String(active));});
 $$('.staff-panel').forEach(p=>{p.hidden=p.dataset.section!==name;});
 const legacy=$('#staffReceipt');if(legacy)legacy.hidden=true;
 if(name==='credits'&&currentRole==='staff'){refreshStaffCreditApplications();refreshStaffCreditCardApplications();}
 if(name==='disputes'&&currentRole==='staff')refreshStaffDisputes();
 if(name==='payments'&&currentRole==='staff')refreshStaffPaymentAgreements();
 if(name==='phone'&&currentRole==='staff')refreshStaffIvrCalls();
 if(name==='contracts'&&currentRole==='staff')contractUI?.loadStaff().catch(e=>notify(e.message));
 if(name==='recovery'&&currentRole==='staff')mountAccessRecovery();
}
$$('.staff-tab').forEach(t=>t.onclick=()=>switchStaffSection(t.dataset.staffSection));
function route(path,replace=false){if(replace)history.replaceState({},'',path);else history.pushState({},'',path);render();}
function render(){const p=location.pathname;if(p==='/recover'){showView('recovery');$('#recoveryToken').value=new URLSearchParams(location.search).get('token')||'';return;}if(/^\/checkout\/[0-9a-f-]{36}$/i.test(p)){showView('checkout');refreshCheckout();return;}if(p==='/setup'){showView('setup');verifySetupAvailable();return;}if(p==='/access/admin'){if(currentRole==='staff'){showView('staff');switchStaffSection('registration');refreshStaff();}else{showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL DE SUCURSAL';$('#loginTitle').textContent='Acceso de operadores';}}else if(p==='/app'){if(currentRole==='client'){showView('customer');refreshCustomer();}else{showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL';$('#loginTitle').textContent='Ingresa a tu cuenta';}}else if(p==='/login'){showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL';$('#loginTitle').textContent='Ingresa a tu cuenta';}else showView('home');}
$('#loginNav').onclick=()=>route('/login');$('#heroLogin').onclick=()=>route('/login');const checkoutLogin=$('#checkoutLogin');if(checkoutLogin)checkoutLogin.onclick=()=>route('/login?returnTo='+encodeURIComponent(location.pathname));$$('[data-route]').forEach(el=>el.onclick=()=>route(el.dataset.route));window.addEventListener('popstate',render);
function formObject(form){return Object.fromEntries(new FormData(form));}
function accountTileMarkup(a){
 const balance=Number(a.balance).toLocaleString('es-MX',{minimumFractionDigits:2});
 return `<article class="account-tile"><div class="account-tile-top"><div><small>${escape(a.kind==='business'?'CUENTA EMPRESARIAL':a.kind==='savings'?'CUENTA DE AHORRO':'CUENTA CORRIENTE')} · ${escape(a.status==='active'?'ACTIVA':a.status)}</small><div class="account-primary-number">${escape(a.branch_account_no||a.account_no)}</div><span class="account-primary-label">Número de cuenta de ventanilla</span></div><div class="account-balance"><small>Saldo disponible · MXN</small><strong>${balance}</strong></div></div><details class="account-details" data-account-details="${escape(a.id)}"><summary>Ver identificadores y datos de cuenta</summary><dl><div><dt>Cuenta interna</dt><dd>${escape(a.account_no)}</dd></div><div><dt>Interbancario Aurora</dt><dd>${escape(a.interbank_demo_id||'No disponible')}</dd></div><div><dt>Código de sucursal</dt><dd>${escape(a.branch_route_demo||'No disponible')}</dd></div><div><dt>Código internacional Aurora</dt><dd>${escape(a.bic_demo||'No disponible')}</dd></div></dl></details>${a.account_credential_requested?'<button type="button" class="subtle account-credential-action" data-account-card="'+escape(a.id)+'">▥ Ver tarjetón EAN-13</button>':'<small class="account-credential-pending">Tarjetón no solicitado</small>'}</article>`;
}
function accountCardMarkup(card){
 const number=String(card.customerNo||'');return '<article class="aurora-account-credential"><div class="aurora-account-credential-brand">✦ BANCO AURORA <span>TARJETÓN DE IDENTIFICACIÓN DE CLIENTE · EAN-13</span></div><div class="credential-card-kicker">EXPEDIENTE PERSONAL</div><h2>'+escape(card.holder)+'</h2><div class="credential-customer-number"><small>NÚMERO ÚNICO Y PERMANENTE DE CLIENTE</small><strong>'+escape(number)+'</strong></div><div class="credential-barcode-label">Código de barras EAN-13 · identifica al cliente</div>'+ean13Svg(number,{height:66,moduleWidth:1.8,quiet:12})+'<div class="account-card-meta"><span>Cuenta asociada: '+escape(card.accountMasked)+'</span><span>Estado: '+escape(card.status)+'</span></div><small>'+escape(card.warning)+'</small></article>';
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
async function printRecoveryOffice(request){
 try{
  const response=await fetch('/api/staff/access-recovery/'+encodeURIComponent(request.id)+'/office.pdf',{credentials:'same-origin',headers:{Accept:'application/pdf'}});
  if(!response.ok){let data={};try{data=await response.json();}catch{}throw Error(data.error||'No se pudo generar el oficio PDF.');}
  const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='Oficio-'+String(request.folio||'Aurora')+'.pdf';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }catch(e){notify(e.message);}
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
 root.innerHTML='<article class="panel"><div class="flex justify-between gap-2 flex-wrap"><div><span class="eyebrow dark">TRÁMITE DE RECUPERACIÓN</span><h3>'+escape(request.folio)+'</h3><p>'+escape(request.holder||request.legal_name||'')+' · '+escape(request.account_masked||'')+'</p></div><span class="status-pill">'+escape(request.status)+'</span></div><p class="small-muted mt-2">'+escape(request.reason)+'</p><div class="flex flex-wrap gap-2 mt-3"><button type="button" class="subtle" id="recoveryPrintOffice">Descargar oficio PDF para firma</button>'+(request.evidence_uploaded_at?'<button type="button" class="subtle" id="recoveryViewEvidence">Ver respaldo firmado</button>':'')+'</div>'+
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
 w.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tarjetón Banco Aurora</title><style>body{font-family:Arial,sans-serif;background:#eef2f6;padding:24px;color:#102a43}.aurora-account-credential{width:340px;max-width:100%;margin:20px auto;background:#102a43;color:#fff;border-radius:18px;padding:22px;box-sizing:border-box;box-shadow:0 8px 28px #0f172a22}.aurora-account-credential-brand{font-weight:800;letter-spacing:.12em;color:#d4af37}.aurora-account-credential-brand span{display:block;font-size:9px;letter-spacing:.18em;margin-top:5px;color:#b8c7d9}.aurora-account-credential h2{font-size:19px;margin:26px 0 5px}.aurora-account-credential p{color:#d4af37;font-size:12px}.account-card-meta{display:flex;justify-content:space-between;font-size:10px;color:#b8c7d9;margin:16px 0}.aurora-account-credential svg{display:block;width:100%;height:auto;background:#fff;padding:10px 5px;box-sizing:border-box;border-radius:5px}.account-card-reference{display:block;text-align:center;font-family:monospace;margin-top:8px;color:#fff}.aurora-account-credential small{display:block;text-align:center;font-size:9px;color:#b8c7d9;margin-top:14px;line-height:1.4}.credential-card-kicker{margin-top:24px;font-size:9px;letter-spacing:.2em;color:#9ad8c7;font-weight:900}.credential-customer-number{display:flex;flex-direction:column;gap:5px;padding:12px 14px;border:1px solid #d7c28a66;border-radius:12px;background:#ffffff0b}.credential-customer-number small,.credential-barcode-label{font-size:8px;letter-spacing:.13em;color:#d5c38f;font-weight:800}.credential-customer-number strong{font-size:23px;letter-spacing:.12em;color:#fff}.credential-barcode-label{text-align:center;margin:15px 0 7px}.aurora-account-credential svg{display:block;width:100%;height:auto;background:#fff;padding:10px;border-radius:7px}.aurora-account-credential .account-card-meta{display:flex;justify-content:space-between;gap:8px;color:#c4d6df;font-size:10px;margin:13px 0 8px}@media print{body{background:#fff;padding:0}.aurora-account-credential{margin:0;box-shadow:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body>'+accountCardMarkup(card)+'</body></html>');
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
$$('.logout').forEach(el=>el.onclick=async()=>{stopCustomerLiveRefresh();try{await api('/logout',{method:'POST',body:'{}'});}catch{}currentRole=null;route('/');});
async function refreshCustomer(){
 try{
  const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;
  $('#customerEmail').textContent=me.email;$('#forcePassword').hidden=!mustChange;
  $('.customer-menu').hidden=mustChange;
  for(const id of ['transferPanel','historyPanel','accountsPanel','cardsPanel','polarPanel','creditPanel','contractsPanel','disputesPanel','paymentAgreementsPanel','profilePanel'])$('#'+id).hidden=mustChange;
  if(mustChange)return;
  const contracts=await contractUI?.loadClient()||[];
  const [profile,notifications,closures]=await Promise.all([api('/profile'),api('/notifications'),api('/closures')]);
  renderCustomerProfile(profile);renderCustomerNotifications(notifications);renderCustomerClosures(closures);
  const pending=contracts.find(x=>x.version==='AURORA-SIM-2026.3'&&!x.accepted_at);
  const first=notifications.find(x=>!x.read_at);
  if(pending){openNotification(first?.notification_type==='contract'?first:{id:'terms-'+pending.id,notification_type:'contract',title:'Firma requerida: contrato actualizado',body:'Debes revisar y aceptar la versión vigente del contrato antes de realizar operaciones.',severity:'warning',required:true,created_at:pending.issued_at},pending);return;}
  if(first)openNotification(first,null);
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  refreshCards();refreshCreditCardStatements();refreshPolarStatus();refreshClientCreditApplications();refreshCreditAgreements();refreshCreditCardApplications();refreshDisputes();refreshDisputeEligible();refreshPaymentAgreements();
  customerAccounts=accounts;showCustomerSection('accounts');
  $('#customerAccounts').innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
  $('#customerAccounts').querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  $('#transferSource').innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');
  $('#paymentDebitAccount').innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');
  $('#customerHistory').innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
  $('#customerHistory').querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  startCustomerLiveRefresh();
 }catch(ex){notify(ex.message);}
}

async function loadBusinessGateway(agreementNo=''){
 const root=$('#businessGatewayContent');if(!root)return;
 root.innerHTML='<p class="small-muted">Consultando el servicio empresarial…</p>';
 try{
  const query=agreementNo?'?agreementNo='+encodeURIComponent(agreementNo):'';
  const d=await api('/business/gateway'+query);
  businessGatewayAgreement=agreementNo;
  if(d.requiresAgreementNumber){
   root.innerHTML='<div class="panel"><h4>Convenio de pasarela registrado</h4><p>Esta cuenta ya tiene un convenio activo. Introduce el número de convenio que te proporcionó Banco Aurora para abrir el centro empresarial.</p><form id="businessAgreementForm" class="two-col mt-3"><label class="full-row">Número de convenio<input name="agreementNo" autocomplete="off" required maxlength="50" placeholder="Ej. AUR-BUS-2027-001"></label><div class="full-row"><button class="primary">Continuar al panel empresarial</button></div></form></div>';
   $('#businessAgreementForm').onsubmit=e=>{e.preventDefault();loadBusinessGateway(e.currentTarget.elements.agreementNo.value.trim());};
   return;
  }
  if(d.contract&&!d.requiresAgreementNumber){renderBusinessGatewayDashboard(d);return;}
  if(d.request){
   const status=({pending:'En revisión',in_review:'En revisión',approved:'Aprobada',rejected:'Requiere ajustes',cancelled:'Cancelada'})[d.request.status]||d.request.status;
   root.innerHTML='<div class="panel"><span class="product-mini-badge">'+escape(status)+'</span><h4 class="mt-2">Solicitud de contratación recibida</h4><p>Tu solicitud se encuentra en estado: <strong>'+escape(status)+'</strong>.</p><p class="small-muted">Actividad: '+escape(d.request.business_activity||'—')+' · Fecha: '+escape(new Date(d.request.requested_at).toLocaleString('es-MX'))+'</p>'+(d.request.review_note?'<p>'+escape(d.request.review_note)+'</p>':'')+'<p>Cuando Banco Aurora autorice el servicio, recibirás el número de convenio para activar este panel.</p></div>';
   return;
  }
  renderBusinessGatewayApplication(d);
 }catch(e){root.innerHTML='<div class="panel"><p class="error-text">'+escape(e.message)+'</p><button class="subtle" id="businessGatewayRetry">Reintentar</button></div>';$('#businessGatewayRetry')?.addEventListener('click',()=>loadBusinessGateway(agreementNo));}
}
function renderBusinessGatewayApplication(d){
 const a=d.account||{},offer=d.offer||{};
 $('#businessGatewayContent').innerHTML='<div class="panel"><span class="eyebrow dark">SOLICITUD DE CONTRATACIÓN</span><h4>Recibe pagos digitales con Aurora</h4><p>Solicita la activación de la pasarela para tu cuenta empresarial. Nuestro equipo revisará tu actividad y el volumen estimado antes de emitir un convenio.</p><div class="profile-summary mt-3"><div><small>Cuenta empresarial</small><strong>•••• '+escape(a.branch_account_no?.slice(-4)||'—')+'</strong></div><div><small>Vigencia de enlace</small><strong>30 minutos</strong></div><div><small>Canales habilitados</small><strong>Tarjeta y cuenta Aurora</strong></div></div><h4 class="mt-3">¿Qué incluye?</h4><ul class="small-muted"><li>Enlaces de pago temporales y compartibles.</li><li>Código QR para cada enlace.</li><li>Consulta de cobros, saldo y movimientos.</li><li>Conciliación de pagos en tu cuenta empresarial.</li></ul><p class="small-muted mt-2">Importante: actualmente los medios disponibles son tarjetas virtuales Aurora y cuentas Aurora. La aceptación de tarjetas físicas de otros bancos requiere integrar un adquirente externo y no está incluida en este servicio.</p><form id="businessGatewayRequestForm" class="two-col mt-3"><label>Actividad comercial<input name="businessActivity" required maxlength="160" placeholder="Ej. Comercio minorista"></label><label>Sitio web (opcional)<input name="website" type="url" placeholder="https://tuempresa.mx"></label><label>Volumen mensual estimado (MXN)<input name="monthlyVolume" type="number" min="0" step="0.01" required></label><label>Ticket promedio (MXN)<input name="averageTicket" type="number" min="0" step="0.01" required></label><label>Operaciones mensuales estimadas<input name="monthlyTransactions" type="number" min="0" step="1" required></label><label class="full-row">Describe tu negocio y cómo usarás la pasarela<textarea name="description" minlength="20" maxlength="2000" rows="4" required></textarea></label><div class="full-row"><button class="primary">Enviar solicitud de contratación</button></div></form></div>';
 $('#businessGatewayRequestForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
  try{const body=Object.fromEntries(new FormData(form));body.accountId=a.account_id;const r=await api('/business/gateway/request',{method:'POST',body:JSON.stringify(body)});notify('Solicitud enviada a Banco Aurora. Folio: '+r.request.id);await loadBusinessGateway();}
  catch(ex){notify(ex.message);}finally{btn.disabled=false;}
 };
}
function renderBusinessGatewayDashboard(d){
 const intents=d.intents||[],months={};
 for(const p of intents.filter(x=>x.state==='authorized')){const m=String(p.paid_at||p.created_at||'').slice(0,7)||'—';months[m]=(months[m]||0)+Number(p.amount||0);}
 const entries=Object.entries(months).sort((a,b)=>a[0].localeCompare(b[0])).slice(-6),max=Math.max(1,...entries.map(x=>x[1]));
 const bars=entries.map(([m,v])=>'<div class="chart-bar-item"><div class="chart-bar-track"><span style="height:'+Math.max(4,v/max*100)+'%"></span></div><small>'+escape(m)+'</small><b>
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const businessTab=$('#businessGatewayTab');if(businessTab)businessTab.hidden=!business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+v.toLocaleString('es-MX',{maximumFractionDigits:0})+'</b></div>').join('')||'<p class="small-muted">Aún no hay cobros confirmados para graficar.</p>';
 const recent=intents.slice(0,20).map(x=>'<tr><td>'+escape(x.external_charge_ref)+'</td><td>
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+Number(x.amount||0).toLocaleString('es-MX',{minimumFractionDigits:2})+'</td><td>'+escape(x.state)+'</td><td>'+escape(new Date(x.created_at).toLocaleString('es-MX'))+'</td><td>'+(x.receipt_reference?escape(x.receipt_reference):'—')+'</td></tr>').join('')||'<tr><td colspan="5">Todavía no hay enlaces de pago.</td></tr>';
 $('#businessGatewayContent').innerHTML='<div class="profile-summary"><div><small>Ingresos brutos cobrados</small><strong>
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+Number(d.collected||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Saldo de la cuenta</small><strong>
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+Number(d.balance||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Pagos confirmados</small><strong>'+Number(d.paidCount||0)+'</strong></div></div><div class="panel mt-3"><div class="section-head"><div><span class="eyebrow dark">CONVENIO '+escape(d.contract?.merchantKey||'')+'</span><h4>'+escape(d.contract?.displayName||'Pasarela empresarial Aurora')+'</h4></div><button class="subtle" id="businessGatewayRefresh">Actualizar</button></div><form id="businessCreateLinkForm" class="two-col"><label>Importe a cobrar (MXN)<input name="amount" type="number" min="0.01" step="0.01" required></label><div class="flex items-end"><button class="primary">Generar nuevo enlace</button></div></form><div id="businessNewPaymentLink" class="mt-3"></div></div><div class="panel mt-3"><h4>Ingresos por mes</h4><div class="business-chart">'+bars+'</div></div><div class="panel mt-3"><h4>Enlaces y movimientos recientes</h4><div class="scroll"><table class="data-table"><thead><tr><th>Referencia</th><th>Importe</th><th>Estado</th><th>Creado</th><th>Comprobante</th></tr></thead><tbody>'+recent+'</tbody></table></div></div>';
 $('#businessGatewayRefresh').onclick=()=>loadBusinessGateway(businessGatewayAgreement);
 $('#businessCreateLinkForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
  try{const r=await api('/business/gateway/intents',{method:'POST',body:JSON.stringify({accountId:d.account.account_id,agreementNo:d.contract.merchantKey,amount:form.elements.amount.value})});const node=$('#businessNewPaymentLink');node.innerHTML='<div class="panel"><strong>Nuevo enlace de pago</strong><p>
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+Number(r.amount).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN · vence '+escape(new Date(r.expiresAt).toLocaleString('es-MX'))+'</p><label>URL completa<input class="full-row" readonly value="'+escape(r.checkoutUrl)+'"></label><a class="primary" target="_blank" rel="noopener noreferrer" href="'+escape(r.checkoutUrl)+'">Abrir enlace</a><div id="businessPaymentQr" class="qr-preview mt-3"></div></div>';
   try{const qr=await import('https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm');const img=document.createElement('img');img.alt='Código QR del enlace de pago';img.width=220;img.height=220;img.src=await qr.toDataURL(r.checkoutUrl,{width:440,margin:3});$('#businessPaymentQr').replaceChildren(img);}catch{ $('#businessPaymentQr').textContent='El enlace está listo; el QR no pudo generarse en este navegador.';}
   await loadBusinessGateway(d.contract.merchantKey);
  }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
 };
}

function renderCustomerProfile(profile){
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+Number(r.average_ticket||0).toLocaleString('es-MX')+' MXN</p><p class="small-muted">'+escape(r.business_description)+'</p>'+(r.website_url?'<a href="'+escape(r.website_url)+'" target="_blank" rel="noopener noreferrer">Sitio web ↗</a>':'')+'</div><form class="merchant-review-form two-col mt-3" data-request-id="'+escape(r.id)+'"><label>Número de convenio<input name="merchantKey" required pattern="[A-Z0-9_-]{4,50}" value="AUR-BUS-'+escape(String(r.customer_no||'').slice(-6))+'"></label><label>Nombre comercial / razón social<input name="displayName" required minlength="8" maxlength="160" value="'+escape(r.legal_name)+'"></label><label class="full-row">Nota de resolución (opcional)<input name="note" maxlength="1000" placeholder="Condiciones, observaciones o motivo de rechazo"></label><label class="full-row">Código de autenticador<input name="code" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6"></label><div class="full-row flex flex-wrap gap-2"><button class="primary" name="decision" value="approve">Aprobar y crear convenio</button><button class="danger" type="button" data-reject-request="'+escape(r.id)+'">Rechazar solicitud</button></div></form></article>').join('');
  root.querySelectorAll('.merchant-review-form').forEach(form=>form.addEventListener('submit',async e=>{
   e.preventDefault();const btn=form.querySelector('button[name="decision"]');btn.disabled=true;
   try{const body=Object.fromEntries(new FormData(form));body.decision='approve';const out=await api('/staff/merchant-service-requests/'+encodeURIComponent(form.dataset.requestId)+'/resolve',{method:'POST',body:JSON.stringify(body)});notify('Convenio autorizado: '+out.merchant.merchant_key+'. '+(out.apiKey?'Guarda la clave API ahora; solo se mostrará una vez.':''));if(out.apiKey){const note=document.createElement('div');note.className='credential-result';const label=document.createElement('strong');label.textContent='Clave API · solo se muestra una vez';const field=document.createElement('input');field.readOnly=true;field.value=out.apiKey;field.className='full-row';const copy=document.createElement('button');copy.type='button';copy.className='subtle';copy.textContent='Copiar clave';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(field.value);notify('Clave API copiada. Guárdala en un gestor seguro.');}catch{field.focus();field.select();notify('Selecciona y copia la clave.');}});note.append(label,field,copy);form.closest('article').replaceChildren(note);}else await loadMerchantServiceRequests();}
   catch(ex){notify(ex.message);}finally{btn.disabled=false;}
  }));
  root.querySelectorAll('[data-reject-request]').forEach(btn=>btn.addEventListener('click',async()=>{
   const form=btn.closest('.merchant-review-form'),note=form.elements.note.value.trim(),code=form.elements.code.value.trim();
   if(note.length<8||!code){notify('Para rechazar, escribe un motivo de al menos 8 caracteres y el código del autenticador.');return;}
   if(!confirm('¿Rechazar esta solicitud de contratación?'))return;btn.disabled=true;
   try{await api('/staff/merchant-service-requests/'+encodeURIComponent(btn.dataset.rejectRequest)+'/resolve',{method:'POST',body:JSON.stringify({decision:'reject',note,code})});notify('Solicitud rechazada.');await loadMerchantServiceRequests();}
   catch(ex){notify(ex.message);}finally{btn.disabled=false;}
  }));
 }catch(e){root.textContent='No se pudieron cargar las solicitudes: '+e.message;}
}
$('#reloadMerchantRequests')?.addEventListener('click',loadMerchantServiceRequests);

function switchStaffSection(name){
 const tabs=$$('.staff-tab'),allowed=tabs.map(x=>x.dataset.staffSection);
 if(!allowed.includes(name))name='registration';
 tabs.forEach(t=>{const active=t.dataset.staffSection===name;t.classList.toggle('active',active);t.setAttribute('aria-pressed',String(active));});
 $$('.staff-panel').forEach(p=>{p.hidden=p.dataset.section!==name;});
 const legacy=$('#staffReceipt');if(legacy)legacy.hidden=true;
 if(name==='credits'&&currentRole==='staff'){refreshStaffCreditApplications();refreshStaffCreditCardApplications();}
 if(name==='disputes'&&currentRole==='staff')refreshStaffDisputes();
 if(name==='payments'&&currentRole==='staff')refreshStaffPaymentAgreements();
 if(name==='phone'&&currentRole==='staff')refreshStaffIvrCalls();
 if(name==='contracts'&&currentRole==='staff')contractUI?.loadStaff().catch(e=>notify(e.message));
 if(name==='recovery'&&currentRole==='staff')mountAccessRecovery();
}
$$('.staff-tab').forEach(t=>t.onclick=()=>switchStaffSection(t.dataset.staffSection));
function route(path,replace=false){if(replace)history.replaceState({},'',path);else history.pushState({},'',path);render();}
function render(){const p=location.pathname;if(p==='/recover'){showView('recovery');$('#recoveryToken').value=new URLSearchParams(location.search).get('token')||'';return;}if(/^\/checkout\/[0-9a-f-]{36}$/i.test(p)){showView('checkout');refreshCheckout();return;}if(p==='/setup'){showView('setup');verifySetupAvailable();return;}if(p==='/access/admin'){if(currentRole==='staff'){showView('staff');switchStaffSection('registration');refreshStaff();}else{showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL DE SUCURSAL';$('#loginTitle').textContent='Acceso de operadores';}}else if(p==='/app'){if(currentRole==='client'){showView('customer');refreshCustomer();}else{showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL';$('#loginTitle').textContent='Ingresa a tu cuenta';}}else if(p==='/login'){showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL';$('#loginTitle').textContent='Ingresa a tu cuenta';}else showView('home');}
$('#loginNav').onclick=()=>route('/login');$('#heroLogin').onclick=()=>route('/login');const checkoutLogin=$('#checkoutLogin');if(checkoutLogin)checkoutLogin.onclick=()=>route('/login?returnTo='+encodeURIComponent(location.pathname));$$('[data-route]').forEach(el=>el.onclick=()=>route(el.dataset.route));window.addEventListener('popstate',render);
function formObject(form){return Object.fromEntries(new FormData(form));}
function accountTileMarkup(a){
 const balance=Number(a.balance).toLocaleString('es-MX',{minimumFractionDigits:2});
 return `<article class="account-tile"><div class="account-tile-top"><div><small>${escape(a.kind==='business'?'CUENTA EMPRESARIAL':a.kind==='savings'?'CUENTA DE AHORRO':'CUENTA CORRIENTE')} · ${escape(a.status==='active'?'ACTIVA':a.status)}</small><div class="account-primary-number">${escape(a.branch_account_no||a.account_no)}</div><span class="account-primary-label">Número de cuenta de ventanilla</span></div><div class="account-balance"><small>Saldo disponible · MXN</small><strong>${balance}</strong></div></div><details class="account-details" data-account-details="${escape(a.id)}"><summary>Ver identificadores y datos de cuenta</summary><dl><div><dt>Cuenta interna</dt><dd>${escape(a.account_no)}</dd></div><div><dt>Interbancario Aurora</dt><dd>${escape(a.interbank_demo_id||'No disponible')}</dd></div><div><dt>Código de sucursal</dt><dd>${escape(a.branch_route_demo||'No disponible')}</dd></div><div><dt>Código internacional Aurora</dt><dd>${escape(a.bic_demo||'No disponible')}</dd></div></dl></details>${a.account_credential_requested?'<button type="button" class="subtle account-credential-action" data-account-card="'+escape(a.id)+'">▥ Ver tarjetón EAN-13</button>':'<small class="account-credential-pending">Tarjetón no solicitado</small>'}</article>`;
}
function accountCardMarkup(card){
 const number=String(card.customerNo||'');return '<article class="aurora-account-credential"><div class="aurora-account-credential-brand">✦ BANCO AURORA <span>TARJETÓN DE IDENTIFICACIÓN DE CLIENTE · EAN-13</span></div><div class="credential-card-kicker">EXPEDIENTE PERSONAL</div><h2>'+escape(card.holder)+'</h2><div class="credential-customer-number"><small>NÚMERO ÚNICO Y PERMANENTE DE CLIENTE</small><strong>'+escape(number)+'</strong></div><div class="credential-barcode-label">Código de barras EAN-13 · identifica al cliente</div>'+ean13Svg(number,{height:66,moduleWidth:1.8,quiet:12})+'<div class="account-card-meta"><span>Cuenta asociada: '+escape(card.accountMasked)+'</span><span>Estado: '+escape(card.status)+'</span></div><small>'+escape(card.warning)+'</small></article>';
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
async function printRecoveryOffice(request){
 try{
  const response=await fetch('/api/staff/access-recovery/'+encodeURIComponent(request.id)+'/office.pdf',{credentials:'same-origin',headers:{Accept:'application/pdf'}});
  if(!response.ok){let data={};try{data=await response.json();}catch{}throw Error(data.error||'No se pudo generar el oficio PDF.');}
  const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='Oficio-'+String(request.folio||'Aurora')+'.pdf';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }catch(e){notify(e.message);}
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
 root.innerHTML='<article class="panel"><div class="flex justify-between gap-2 flex-wrap"><div><span class="eyebrow dark">TRÁMITE DE RECUPERACIÓN</span><h3>'+escape(request.folio)+'</h3><p>'+escape(request.holder||request.legal_name||'')+' · '+escape(request.account_masked||'')+'</p></div><span class="status-pill">'+escape(request.status)+'</span></div><p class="small-muted mt-2">'+escape(request.reason)+'</p><div class="flex flex-wrap gap-2 mt-3"><button type="button" class="subtle" id="recoveryPrintOffice">Descargar oficio PDF para firma</button>'+(request.evidence_uploaded_at?'<button type="button" class="subtle" id="recoveryViewEvidence">Ver respaldo firmado</button>':'')+'</div>'+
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
 w.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tarjetón Banco Aurora</title><style>body{font-family:Arial,sans-serif;background:#eef2f6;padding:24px;color:#102a43}.aurora-account-credential{width:340px;max-width:100%;margin:20px auto;background:#102a43;color:#fff;border-radius:18px;padding:22px;box-sizing:border-box;box-shadow:0 8px 28px #0f172a22}.aurora-account-credential-brand{font-weight:800;letter-spacing:.12em;color:#d4af37}.aurora-account-credential-brand span{display:block;font-size:9px;letter-spacing:.18em;margin-top:5px;color:#b8c7d9}.aurora-account-credential h2{font-size:19px;margin:26px 0 5px}.aurora-account-credential p{color:#d4af37;font-size:12px}.account-card-meta{display:flex;justify-content:space-between;font-size:10px;color:#b8c7d9;margin:16px 0}.aurora-account-credential svg{display:block;width:100%;height:auto;background:#fff;padding:10px 5px;box-sizing:border-box;border-radius:5px}.account-card-reference{display:block;text-align:center;font-family:monospace;margin-top:8px;color:#fff}.aurora-account-credential small{display:block;text-align:center;font-size:9px;color:#b8c7d9;margin-top:14px;line-height:1.4}.credential-card-kicker{margin-top:24px;font-size:9px;letter-spacing:.2em;color:#9ad8c7;font-weight:900}.credential-customer-number{display:flex;flex-direction:column;gap:5px;padding:12px 14px;border:1px solid #d7c28a66;border-radius:12px;background:#ffffff0b}.credential-customer-number small,.credential-barcode-label{font-size:8px;letter-spacing:.13em;color:#d5c38f;font-weight:800}.credential-customer-number strong{font-size:23px;letter-spacing:.12em;color:#fff}.credential-barcode-label{text-align:center;margin:15px 0 7px}.aurora-account-credential svg{display:block;width:100%;height:auto;background:#fff;padding:10px;border-radius:7px}.aurora-account-credential .account-card-meta{display:flex;justify-content:space-between;gap:8px;color:#c4d6df;font-size:10px;margin:13px 0 8px}@media print{body{background:#fff;padding:0}.aurora-account-credential{margin:0;box-shadow:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body>'+accountCardMarkup(card)+'</body></html>');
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
$$('.logout').forEach(el=>el.onclick=async()=>{stopCustomerLiveRefresh();try{await api('/logout',{method:'POST',body:'{}'});}catch{}currentRole=null;route('/');});
async function refreshCustomer(){
 try{
  const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;
  $('#customerEmail').textContent=me.email;$('#forcePassword').hidden=!mustChange;
  $('.customer-menu').hidden=mustChange;
  for(const id of ['transferPanel','historyPanel','accountsPanel','cardsPanel','polarPanel','creditPanel','contractsPanel','disputesPanel','paymentAgreementsPanel','profilePanel'])$('#'+id).hidden=mustChange;
  if(mustChange)return;
  const contracts=await contractUI?.loadClient()||[];
  const [profile,notifications,closures]=await Promise.all([api('/profile'),api('/notifications'),api('/closures')]);
  renderCustomerProfile(profile);renderCustomerNotifications(notifications);renderCustomerClosures(closures);
  const pending=contracts.find(x=>x.version==='AURORA-SIM-2026.3'&&!x.accepted_at);
  const first=notifications.find(x=>!x.read_at);
  if(pending){openNotification(first?.notification_type==='contract'?first:{id:'terms-'+pending.id,notification_type:'contract',title:'Firma requerida: contrato actualizado',body:'Debes revisar y aceptar la versión vigente del contrato antes de realizar operaciones.',severity:'warning',required:true,created_at:pending.issued_at},pending);return;}
  if(first)openNotification(first,null);
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  refreshCards();refreshCreditCardStatements();refreshPolarStatus();refreshClientCreditApplications();refreshCreditAgreements();refreshCreditCardApplications();refreshDisputes();refreshDisputeEligible();refreshPaymentAgreements();
  customerAccounts=accounts;showCustomerSection('accounts');
  $('#customerAccounts').innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
  $('#customerAccounts').querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  $('#transferSource').innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');
  $('#paymentDebitAccount').innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');
  $('#customerHistory').innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
  $('#customerHistory').querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  startCustomerLiveRefresh();
 }catch(ex){notify(ex.message);}
}

async function loadBusinessGateway(agreementNo=''){
 const root=$('#businessGatewayContent');if(!root)return;
 root.innerHTML='<p class="small-muted">Consultando el servicio empresarial…</p>';
 try{
  const query=agreementNo?'?agreementNo='+encodeURIComponent(agreementNo):'';
  const d=await api('/business/gateway'+query);
  businessGatewayAgreement=agreementNo;
  if(d.requiresAgreementNumber){
   root.innerHTML='<div class="panel"><h4>Convenio de pasarela registrado</h4><p>Esta cuenta ya tiene un convenio activo. Introduce el número de convenio que te proporcionó Banco Aurora para abrir el centro empresarial.</p><form id="businessAgreementForm" class="two-col mt-3"><label class="full-row">Número de convenio<input name="agreementNo" autocomplete="off" required maxlength="50" placeholder="Ej. AUR-BUS-2027-001"></label><div class="full-row"><button class="primary">Continuar al panel empresarial</button></div></form></div>';
   $('#businessAgreementForm').onsubmit=e=>{e.preventDefault();loadBusinessGateway(e.currentTarget.elements.agreementNo.value.trim());};
   return;
  }
  if(d.contract&&!d.requiresAgreementNumber){renderBusinessGatewayDashboard(d);return;}
  if(d.request){
   const status=({pending:'En revisión',in_review:'En revisión',approved:'Aprobada',rejected:'Requiere ajustes',cancelled:'Cancelada'})[d.request.status]||d.request.status;
   root.innerHTML='<div class="panel"><span class="product-mini-badge">'+escape(status)+'</span><h4 class="mt-2">Solicitud de contratación recibida</h4><p>Tu solicitud se encuentra en estado: <strong>'+escape(status)+'</strong>.</p><p class="small-muted">Actividad: '+escape(d.request.business_activity||'—')+' · Fecha: '+escape(new Date(d.request.requested_at).toLocaleString('es-MX'))+'</p>'+(d.request.review_note?'<p>'+escape(d.request.review_note)+'</p>':'')+'<p>Cuando Banco Aurora autorice el servicio, recibirás el número de convenio para activar este panel.</p></div>';
   return;
  }
  renderBusinessGatewayApplication(d);
 }catch(e){root.innerHTML='<div class="panel"><p class="error-text">'+escape(e.message)+'</p><button class="subtle" id="businessGatewayRetry">Reintentar</button></div>';$('#businessGatewayRetry')?.addEventListener('click',()=>loadBusinessGateway(agreementNo));}
}
function renderBusinessGatewayApplication(d){
 const a=d.account||{},offer=d.offer||{};
 $('#businessGatewayContent').innerHTML='<div class="panel"><span class="eyebrow dark">SOLICITUD DE CONTRATACIÓN</span><h4>Recibe pagos digitales con Aurora</h4><p>Solicita la activación de la pasarela para tu cuenta empresarial. Nuestro equipo revisará tu actividad y el volumen estimado antes de emitir un convenio.</p><div class="profile-summary mt-3"><div><small>Cuenta empresarial</small><strong>•••• '+escape(a.branch_account_no?.slice(-4)||'—')+'</strong></div><div><small>Vigencia de enlace</small><strong>30 minutos</strong></div><div><small>Canales habilitados</small><strong>Tarjeta y cuenta Aurora</strong></div></div><h4 class="mt-3">¿Qué incluye?</h4><ul class="small-muted"><li>Enlaces de pago temporales y compartibles.</li><li>Código QR para cada enlace.</li><li>Consulta de cobros, saldo y movimientos.</li><li>Conciliación de pagos en tu cuenta empresarial.</li></ul><p class="small-muted mt-2">Importante: actualmente los medios disponibles son tarjetas virtuales Aurora y cuentas Aurora. La aceptación de tarjetas físicas de otros bancos requiere integrar un adquirente externo y no está incluida en este servicio.</p><form id="businessGatewayRequestForm" class="two-col mt-3"><label>Actividad comercial<input name="businessActivity" required maxlength="160" placeholder="Ej. Comercio minorista"></label><label>Sitio web (opcional)<input name="website" type="url" placeholder="https://tuempresa.mx"></label><label>Volumen mensual estimado (MXN)<input name="monthlyVolume" type="number" min="0" step="0.01" required></label><label>Ticket promedio (MXN)<input name="averageTicket" type="number" min="0" step="0.01" required></label><label>Operaciones mensuales estimadas<input name="monthlyTransactions" type="number" min="0" step="1" required></label><label class="full-row">Describe tu negocio y cómo usarás la pasarela<textarea name="description" minlength="20" maxlength="2000" rows="4" required></textarea></label><div class="full-row"><button class="primary">Enviar solicitud de contratación</button></div></form></div>';
 $('#businessGatewayRequestForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
  try{const body=Object.fromEntries(new FormData(form));body.accountId=a.account_id;const r=await api('/business/gateway/request',{method:'POST',body:JSON.stringify(body)});notify('Solicitud enviada a Banco Aurora. Folio: '+r.request.id);await loadBusinessGateway();}
  catch(ex){notify(ex.message);}finally{btn.disabled=false;}
 };
}
function renderBusinessGatewayDashboard(d){
 const intents=d.intents||[],months={};
 for(const p of intents.filter(x=>x.state==='authorized')){const m=String(p.paid_at||p.created_at||'').slice(0,7)||'—';months[m]=(months[m]||0)+Number(p.amount||0);}
 const entries=Object.entries(months).sort((a,b)=>a[0].localeCompare(b[0])).slice(-6),max=Math.max(1,...entries.map(x=>x[1]));
 const bars=entries.map(([m,v])=>'<div class="chart-bar-item"><div class="chart-bar-track"><span style="height:'+Math.max(4,v/max*100)+'%"></span></div><small>'+escape(m)+'</small><b>
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const businessTab=$('#businessGatewayTab');if(businessTab)businessTab.hidden=!business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+v.toLocaleString('es-MX',{maximumFractionDigits:0})+'</b></div>').join('')||'<p class="small-muted">Aún no hay cobros confirmados para graficar.</p>';
 const recent=intents.slice(0,20).map(x=>'<tr><td>'+escape(x.external_charge_ref)+'</td><td>
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+Number(x.amount||0).toLocaleString('es-MX',{minimumFractionDigits:2})+'</td><td>'+escape(x.state)+'</td><td>'+escape(new Date(x.created_at).toLocaleString('es-MX'))+'</td><td>'+(x.receipt_reference?escape(x.receipt_reference):'—')+'</td></tr>').join('')||'<tr><td colspan="5">Todavía no hay enlaces de pago.</td></tr>';
 $('#businessGatewayContent').innerHTML='<div class="profile-summary"><div><small>Ingresos brutos cobrados</small><strong>
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+Number(d.collected||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Saldo de la cuenta</small><strong>
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+Number(d.balance||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Pagos confirmados</small><strong>'+Number(d.paidCount||0)+'</strong></div></div><div class="panel mt-3"><div class="section-head"><div><span class="eyebrow dark">CONVENIO '+escape(d.contract?.merchantKey||'')+'</span><h4>'+escape(d.contract?.displayName||'Pasarela empresarial Aurora')+'</h4></div><button class="subtle" id="businessGatewayRefresh">Actualizar</button></div><form id="businessCreateLinkForm" class="two-col"><label>Importe a cobrar (MXN)<input name="amount" type="number" min="0.01" step="0.01" required></label><div class="flex items-end"><button class="primary">Generar nuevo enlace</button></div></form><div id="businessNewPaymentLink" class="mt-3"></div></div><div class="panel mt-3"><h4>Ingresos por mes</h4><div class="business-chart">'+bars+'</div></div><div class="panel mt-3"><h4>Enlaces y movimientos recientes</h4><div class="scroll"><table class="data-table"><thead><tr><th>Referencia</th><th>Importe</th><th>Estado</th><th>Creado</th><th>Comprobante</th></tr></thead><tbody>'+recent+'</tbody></table></div></div>';
 $('#businessGatewayRefresh').onclick=()=>loadBusinessGateway(businessGatewayAgreement);
 $('#businessCreateLinkForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
  try{const r=await api('/business/gateway/intents',{method:'POST',body:JSON.stringify({accountId:d.account.account_id,agreementNo:d.contract.merchantKey,amount:form.elements.amount.value})});const node=$('#businessNewPaymentLink');node.innerHTML='<div class="panel"><strong>Nuevo enlace de pago</strong><p>
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
+Number(r.amount).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN · vence '+escape(new Date(r.expiresAt).toLocaleString('es-MX'))+'</p><label>URL completa<input class="full-row" readonly value="'+escape(r.checkoutUrl)+'"></label><a class="primary" target="_blank" rel="noopener noreferrer" href="'+escape(r.checkoutUrl)+'">Abrir enlace</a><div id="businessPaymentQr" class="qr-preview mt-3"></div></div>';
   try{const qr=await import('https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm');const img=document.createElement('img');img.alt='Código QR del enlace de pago';img.width=220;img.height=220;img.src=await qr.toDataURL(r.checkoutUrl,{width:440,margin:3});$('#businessPaymentQr').replaceChildren(img);}catch{ $('#businessPaymentQr').textContent='El enlace está listo; el QR no pudo generarse en este navegador.';}
   await loadBusinessGateway(d.contract.merchantKey);
  }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
 };
}

function renderCustomerProfile(profile){
 $('#profileCustomerNo').textContent=profile.customer_no||'—';
 const business=profile.kind==='business';
 const score=Math.max(0,Math.min(10,Number(profile.score||5)));
 const personalCaption=score>=9.6?'VIP Aurora':score>=9?'Perfil sólido':score>=8?'Buen comportamiento':score>=7?'Comportamiento estable':score>=6?'En desarrollo':'Score inicial';
 const businessCaption=score>=9.6?'Business Prime':score>=9?'Business sólido':score>=8?'Buen desempeño':score>=7?'Operación estable':score>=6?'En desarrollo':'Historial inicial';
 const caption=business?businessCaption:personalCaption;
 $('#profileScore').textContent=score.toFixed(2)+' / 10.00';$('#profileScoreBar').style.width=(score*10)+'%';$('#profileScoreCaption').textContent=caption;
 const dn=$('#dashboardCustomerNo'),ds=$('#dashboardScore'),db=$('#dashboardScoreBar'),dc=$('#dashboardScoreCaption');if(dn)dn.textContent=profile.customer_no||'—';if(ds)ds.textContent=score.toFixed(2)+' / 10.00';if(db)db.style.width=(score*10)+'%';if(dc)dc.textContent=caption;
 $('#profileKind').textContent=business?'Cliente Business · Empresa':'Persona física';
 const months=$('#creditApplyForm select[name="months"]'),vip=!business&&score>=9.6;
 if(months){
  let option=months.querySelector('option[value="120"]');
  if(vip&&!option){option=document.createElement('option');option.value='120';option.textContent='120 meses · 120 MSI VIP Aurora';months.append(option);}
  if(!vip&&option){if(option.selected)months.value='60';option.remove();}
 }
 const vipNotice=$('#creditVipNotice');if(vipNotice)vipNotice.hidden=!vip;
 const personalCards=$('#personalCardServices');if(personalCards)personalCards.hidden=business;
 const labels={
  monthlyIncome:business?'Ingresos mensuales comprobables del negocio (MXN)':'Ingreso mensual neto (MXN)',
  monthlyExpenses:business?'Gastos operativos mensuales (MXN)':'Gastos mensuales (MXN)',
  existingDebt:business?'Obligaciones financieras mensuales (MXN)':'Pagos mensuales de otras deudas (MXN)',
  employmentType:business?'Tipo de actividad empresarial':'Situación laboral',
  employmentMonths:business?'Antigüedad operativa del negocio (meses)':'Antigüedad laboral (meses)',
  purpose:business?'Destino del financiamiento empresarial':'Destino del crédito'
 };
 Object.entries(labels).forEach(([key,value])=>{const node=$('[data-credit-label="'+key+'"]');if(node)node.textContent=value;});
 const employment=$('#creditApplyForm select[name="employmentType"]');
 if(employment){
  employment.innerHTML=business
   ?'<option value="business_owner">Empresa constituida</option><option value="self_employed">Actividad empresarial independiente</option><option value="other">Otra estructura empresarial</option>'
   :'<option value="salaried">Empleado con sueldo</option><option value="self_employed">Independiente</option><option value="business_owner">Dueño de negocio</option><option value="student">Estudiante</option><option value="retired">Pensionado</option><option value="other">Otra</option>';
 }
 const intro=$('#creditProductIntro');
 if(intro)intro.textContent=business
  ?'Financiamiento Business: la evaluación considera ingresos comprobables, gastos operativos, obligaciones, antigüedad y flujo libre del negocio. Los montos empresariales tienen un límite distinto al crédito personal y requieren revisión humana y validación documental. Las empresas no pueden contratar tarjetas.'
  :'Tu solicitud se analiza con ingresos, gastos, compromisos, antigüedad y capacidad estimada. La aprobación requiere revisión humana; el dinero solo se deposita cuando aceptas la oferta.';
 $('#profileEmailForm').elements.email.value=profile.email||'';
}
function renderCustomerNotifications(items){
 const root=$('#customerNotifications');if(!root)return;
 root.innerHTML=items.length?items.map(n=>`<article class="notification-row ${n.read_at?'is-read':''}"><div><span class="notification-tag ${escape(n.severity)}">${escape(({contract:'CONTRATO',maintenance:'MANTENIMIENTO',credit_offer:'OFERTA',security:'SEGURIDAD',general:'AVISO'})[n.notification_type]||'AVISO')}</span><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${new Date(n.created_at).toLocaleString('es-MX')}${n.required?' · Requiere atención':''}</small></div>${!n.read_at&&!n.required?'<button type="button" class="subtle" data-notification-read="'+escape(n.id)+'">Marcar leído</button>':''}</article>`).join(''):'<p>No tienes avisos nuevos.</p>';
 root.querySelectorAll('[data-notification-read]').forEach(b=>b.onclick=async()=>{try{await api('/notifications/'+encodeURIComponent(b.dataset.notificationRead)+'/read',{method:'POST',body:'{}'});await refreshCustomerNotifications();}catch(e){notify(e.message);}});
}
async function refreshCustomerProfile(){try{renderCustomerProfile(await api('/profile'));}catch(e){notify(e.message);}}
async function refreshCustomerNotifications(){try{renderCustomerNotifications(await api('/notifications'));}catch(e){notify(e.message);}}
async function refreshCustomerClosures(){try{renderCustomerClosures(await api('/closures'));}catch(e){notify(e.message);}}
function renderCustomerClosures(items){
 const root=$('#customerClosures');if(!root)return;
 root.innerHTML=items.length?items.map(x=>{
  const a=x.document_json?.account||{},pending=x.status==='pending_signature';
  const doc=x.document_json||{};
  return '<article class="closure-row"><div><span class="contract-mini">'+escape(x.folio)+'</span><strong>Cuenta '+escape(a.branchNumber||a.number||'—')+'</strong><small>'+escape(({pending_signature:'Pendiente de firma',scheduled:'Cierre programado',blocked:'Requiere revisión',completed:'Cerrada',rejected:'Rechazada'})[x.status]||x.status)+'</small><p>'+(x.effective_at?'Fecha programada: '+new Date(x.effective_at).toLocaleString('es-MX'):pending?'Firma pendiente del titular':'')+'</p>'+(x.closure_note?'<small>'+escape(x.closure_note)+'</small>':'')+'<details class="closure-document"><summary>Leer oficio y condiciones</summary><p>'+escape(doc.warning||'')+'</p><p>Fecha de solicitud: '+escape(doc.requestedAt||'')+'</p><p>Plazo de aviso: '+escape(doc.noticeDays||7)+' días naturales desde la firma.</p><p>'+escape(doc.effectiveRule||'')+'</p><p>'+escape(doc.retention||'')+'</p><p>'+escape(doc.signature||'')+'</p></details></div>'+(pending?'<form class="closure-sign-form" data-closure-id="'+escape(x.id)+'"><label><input type="checkbox" name="accept" required> Leí el oficio y autorizo el cierre diferido de esta cuenta.</label><label>Código de seguridad<input name="code" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required></label><button class="primary" type="submit">Firmar oficio</button></form>':'')+'</article>';
 }).join(''):'<p>No tienes solicitudes de cierre.</p>';
 root.querySelectorAll('[data-closure-id]').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();const target=e.currentTarget,button=target.querySelector('button');button.disabled=true;
  try{if(!target.elements.accept.checked)throw Error('Debes confirmar que leíste el oficio.');await api('/closures/'+encodeURIComponent(target.dataset.closureId)+'/sign',{method:'POST',body:JSON.stringify({accept:true,code:target.elements.code.value})});notify('Oficio firmado. El plazo de aviso de siete días comenzó.');await refreshCustomerClosures();}
  catch(ex){notify(ex.message);}finally{button.disabled=false;}
 });
}
$('#reloadClosures').onclick=refreshCustomerClosures;


let customerLiveRefreshTimer=null,customerLiveRefreshBusy=false;
async function refreshCustomerActivity(){
 if(customerLiveRefreshBusy||currentRole!=='client'||mustChange||location.pathname!=='/app'||document.hidden)return;
 customerLiveRefreshBusy=true;
 try{
  const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);
  customerAccounts=accounts;
  const accountNode=$('#customerAccounts');
  if(accountNode){
   const expandedAccounts=new Set([...accountNode.querySelectorAll('.account-details[open]')].map(x=>x.dataset.accountDetails));
   accountNode.innerHTML=accounts.map(accountTileMarkup).join('')||'<p>No se encontraron cuentas</p>';
   accountNode.querySelectorAll('.account-details').forEach(x=>x.open=expandedAccounts.has(x.dataset.accountDetails));
   accountNode.querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));
  }
  const historyNode=$('#customerHistory');
  if(historyNode){
   historyNode.innerHTML=ops.map(o=>`<div class="history-item ${o.operation_type==='card_payment'?'history-card-payment':o.operation_type==='cashback'?'history-cashback':''}"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(operationLabel(o.operation_type))}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';
   historyNode.querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));
  }
  const source=$('#transferSource'),debit=$('#paymentDebitAccount');
  if(source){const selected=source.value;source.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');if([...source.options].some(o=>o.value===selected))source.value=selected;}
  if(debit){const selected=debit.value;debit.innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.id)}">${escape(a.branch_account_no||a.account_no)}</option>`).join('');if([...debit.options].some(o=>o.value===selected))debit.value=selected;}
 }catch(ex){console.warn('Aurora live account refresh:',ex.message);}
 finally{customerLiveRefreshBusy=false;}
}
function startCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=setInterval(refreshCustomerActivity,5000);
}
function stopCustomerLiveRefresh(){
 if(customerLiveRefreshTimer)clearInterval(customerLiveRefreshTimer);
 customerLiveRefreshTimer=null;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCustomerActivity()});
window.addEventListener('focus',refreshCustomerActivity);
$('#reloadCustomer').onclick=refreshCustomer;
document.addEventListener('aurora:terms-accepted',()=>refreshCustomer());
async function refreshCards(){try{
 const cards=await api('/cards'),list=$('#customerCards');customerCardsCache=cards;
 const benefit=c=>Number(c.cashback_bps)>0?'Cashback '+(Number(c.cashback_bps)/100).toLocaleString('es-MX')+'%':Number(c.annual_yield_bps)>0?'Rendimiento '+(Number(c.annual_yield_bps)/100).toLocaleString('es-MX')+'% anual':'Débito virtual';
 list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card card-${escape(c.product_code)} ${c.card_type==='credit'?'credit-card':''} ${c.status==='frozen'?'is-frozen':''}"><div class="virtual-card-brand">BANCO AURORA <span>${c.card_type==='credit'?'CRÉDITO':'DÉBITO'}</span></div><div class="virtual-card-product">${escape(c.product_name)}</div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year} · ${escape(benefit(c))}</small>${c.card_type==='credit'?'<br><small>Línea: $'+(Number(c.credit_limit_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Utilizado: $'+(Number(c.credit_balance_cents||0)/100).toLocaleString('es-MX',{minimumFractionDigits:2})+' · Corte día '+c.billing_cycle_day+' / pago día '+c.payment_due_day+'</small>':''}<br><small class="card-status-label">${c.status==='active'?'ACTIVA':c.status==='frozen'?'BLOQUEADA':escape(c.status).toUpperCase()}</small></span><div class="card-actions">${c.status==='active'?'<button class="reveal-card" data-card-id="'+escape(c.id)+'" type="button">Ver datos</button><button class="card-lock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="frozen" type="button">Bloquear</button>':c.status==='frozen'?'<button class="card-unlock-button" data-card-toggle="'+escape(c.id)+'" data-next-status="active" type="button">Desbloquear</button>':'<small>No disponible</small>'}</div></div></article>`).join(''):'<p>Tu cartera está vacía. Puedes solicitar una tarjeta en sucursal.</p>';
 list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 list.querySelectorAll('[data-card-toggle]').forEach(button=>button.onclick=async()=>{const id=button.dataset.cardToggle,next=button.dataset.nextStatus;if(next==='frozen'&&!confirm('¿Bloquear esta tarjeta? No podrá utilizarse hasta que la desbloquees.'))return;const code=next==='active'?prompt('Para desbloquear, introduce el código de tu autenticador de seis dígitos.'):'';if(next==='active'&&!code)return;button.disabled=true;try{await api('/cards/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status:next,code:code||''})});notify(next==='frozen'?'Tarjeta bloqueada correctamente.':'Tarjeta desbloqueada correctamente.');await refreshCards();}catch(e){notify(e.message);}finally{button.disabled=false;}});updatePaymentTargets();
 }catch(e){notify(e.message);}}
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
function staffCustomerHistoryMarkup(data){
 const x=data.customer;
 const section=(title,items,render)=>'<section class="history-file-section"><h4>'+title+' <span>'+items.length+'</span></h4>'+(items.length?items.map(render).join(''):'<p>Sin registros.</p>')+'</section>';
 return '<article class="customer-file"><header><span class="eyebrow dark">EXPEDIENTE AURORA</span><h3>'+escape(x.legal_name)+'</h3><strong>No. de cliente · '+escape(x.customer_no)+'</strong><p>'+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+' · RFC '+escape(x.tax_id||'No registrado')+'</p><small>Alta: '+new Date(x.created_at).toLocaleString('es-MX')+' · Score '+escape(x.score)+'/10</small></header>'+
 section('Cuentas',data.accounts,(a)=>'<article class="history-file-row"><b>'+escape(a.kind)+' · '+escape(a.branch_account_no)+'</b><span>'+escape(a.status)+' · Saldo $'+escape(a.balance)+'</span><small>Cuenta interna '+escape(a.account_no)+' · Interbancario '+escape(a.interbank_demo_id)+'</small></article>')+
 section('Tarjetas',data.cards,(a)=>'<article class="history-file-row"><b>'+escape(a.display_name||a.product_code)+' · '+escape(a.card_type==='credit'?'Crédito':'Débito')+'</b><span>•••• '+escape(a.last4)+' · '+escape(a.status)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+'</small></article>')+
 section('Contratos',data.contracts,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.version)+'</b><span>'+(a.accepted_at?'Aceptado':'Pendiente')+'</span><small>Expedido '+new Date(a.issued_at).toLocaleString('es-MX')+'</small></article>')+
 section('Movimientos',data.operations,(a)=>'<article class="history-file-row"><b>'+escape(operationLabel(a.operation_type))+' · $'+escape(a.amount)+'</b><span>'+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'Sin folio')+'</small></article>')+
 section('Solicitudes de crédito',data.creditApplications,(a)=>'<article class="history-file-row"><b>$'+escape(a.requested_cents)+' · '+escape(a.term_months)+' meses</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.note||'')+'</small></article>')+
 section('Solicitudes de tarjeta de crédito',data.creditCardApplications,(a)=>'<article class="history-file-row"><b>Línea solicitada $'+escape(a.requested_limit_cents)+'</b><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+'</span><small>'+new Date(a.created_at).toLocaleDateString('es-MX')+' · '+escape(a.purpose)+'</small></article>')+
 section('Créditos vigentes e históricos',data.creditAgreements,(a)=>'<article class="history-file-row"><b>Principal $'+escape(a.principal_cents)+' · Saldo $'+escape(a.outstanding_cents)+'</b><span>'+escape(a.status)+' · '+escape(a.term_months)+' meses</span><small>Próximo pago '+escape(a.next_due_date||'—')+'</small></article>')+
 section('Mensualidades y pagos de crédito',data.installments,(a)=>'<article class="history-file-row"><b>Mensualidad '+escape(a.installment_no)+' · '+escape(a.status)+'</b><span>Vence '+escape(a.due_date)+' · Total '+escape(a.total_cents)+' · Pagado '+escape(a.paid_cents)+'</span></article>')+
 section('Estados de cuenta de tarjeta',data.creditCardStatements,(a)=>'<article class="history-file-row"><b>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.status)+'</b><span>Periodo '+escape(a.period_start)+' a '+escape(a.period_end)+' · Vence '+escape(a.due_date)+'</span><small>Saldo '+escape(a.statement_balance_cents)+' · Pagado '+escape(a.paid_cents)+'</small></article>')+
 section('Movimientos de tarjeta',data.creditCardTransactions,(a)=>'<article class="history-file-row"><b>'+escape(a.transaction_type)+' · '+escape(a.amount)+'</b><span>Tarjeta •••• '+escape(a.last4)+' · '+escape(a.description)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.receipt_reference||'')+'</small></article>')+
 section('Reclamaciones',data.disputes,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>'+escape(a.reason)+' · '+escape(a.amount)+'</span><small>'+new Date(a.opened_at).toLocaleString('es-MX')+' · '+escape(a.resolution_note||'Sin resolución')+'</small></article>')+
 section('Acuerdos de pago programado',data.paymentAgreements,(a)=>'<article class="history-file-row"><b>'+escape(a.payment_mode)+' · '+escape(a.status)+'</b><span>Cuenta de cargo '+escape(a.branch_account_no)+' · Próximo '+escape(a.next_run_date)+'</span><small>Sobregiro '+(a.allow_overdraft?'autorizado':'no autorizado')+'</small></article>')+
 section('Solicitudes de cierre',data.closures,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.status)+'</b><span>Solicitado '+new Date(a.requested_at).toLocaleString('es-MX')+'</span><small>'+escape(a.closure_note||'')+'</small></article>')+
 section('Bitácora de auditoría',data.auditTrail,(a)=>'<article class="history-file-row"><b>'+escape(a.action)+'</b><span>'+escape(a.operator||'Sistema')+'</span><small>'+new Date(a.at).toLocaleString('es-MX')+'</small></article>')+
 section('Eventos de reclamación',data.disputeEvents,(a)=>'<article class="history-file-row"><b>'+escape(a.folio)+' · '+escape(a.event_type)+'</b><span>'+escape(a.from_status||'—')+' → '+escape(a.to_status||'—')+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.operator||'Sistema')+' · '+escape(a.note||'')+'</small></article>')+
 section('Avisos enviados',data.notifications,(a)=>'<article class="history-file-row"><b>'+escape(a.title)+'</b><span>'+escape(a.notification_type)+' · '+escape(a.severity)+'</span><small>'+new Date(a.created_at).toLocaleString('es-MX')+' · '+escape(a.body||'')+'</small></article>')+'</article>';
}
async function openStaffCustomerHistory(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#staffCustomerHistory').innerHTML=staffCustomerHistoryMarkup(data);$('#staffCustomerHistory').scrollIntoView({behavior:'smooth',block:'start'});}
$('#staffCustomerHistoryForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),matches=$('#staffCustomerHistoryMatches');button.disabled=true;matches.innerHTML='<p>Buscando expedientes…</p>';try{const rows=await api('/staff/customers/search',{method:'POST',body:JSON.stringify({identifier:form.elements.customerNo.value.trim()})});matches.innerHTML=rows.length?rows.map(x=>'<button type="button" class="customer-search-result" data-open-customer="'+escape(x.customer_no)+'"><span><strong>'+escape(x.legal_name)+'</strong><small>No. cliente '+escape(x.customer_no)+' · '+(x.kind==='business'?'Persona moral':'Persona física')+' · '+escape(x.contact_email||'Sin correo')+'</small></span><b>'+escape(x.account_count)+' cuentas →</b></button>').join(''):'<p>No se encontraron expedientes con esos datos.</p>';matches.querySelectorAll('[data-open-customer]').forEach(b=>b.onclick=()=>openStaffCustomerHistory(b.dataset.openCustomer).catch(ex=>notify(ex.message)));if(rows.length===1)await openStaffCustomerHistory(rows[0].customer_no);}catch(ex){matches.textContent=ex.message;$('#staffCustomerHistory').innerHTML='';}finally{button.disabled=false;}};
$('#staffClosureForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const id=form.elements.accountId.value;if(!id)throw Error('Selecciona una cuenta activa.');const result=await api('/staff/accounts/'+encodeURIComponent(id)+'/closure',{method:'POST',body:JSON.stringify({code:form.elements.code.value})});$('#staffClosureResult').innerHTML='<div class="closure-result"><strong>Oficio generado · '+escape(result.folio)+'</strong><p>El titular debe ingresar a su perfil, revisar el documento y firmarlo. Después de la firma comienza el plazo de aviso de siete días.</p><code>'+escape(JSON.stringify(result.document,null,2))+'</code></div>';form.elements.code.value='';notify('Oficio listo para la firma del titular.');}
 catch(ex){notify(ex.message);$('#staffClosureResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#staffNotificationForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{const result=await api('/staff/notifications',{method:'POST',body:JSON.stringify(formObject(form))});$('#staffNotificationResult').textContent='Aviso publicado a '+result.delivered+' clientes con cuentas activas.';form.reset();notify('Aviso publicado correctamente.');}
 catch(ex){$('#staffNotificationResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#profileEmailForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const result=await api('/profile/email',{method:'PATCH',body:JSON.stringify(formObject(form))});notify('Correo actualizado correctamente.');form.elements.email.value=result.email;form.elements.password.value='';form.elements.code.value='';$('#customerEmail').textContent=result.email;}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#profilePasswordForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');
 if(form.elements.newPassword.value.length<12){notify('La nueva contraseña debe tener al menos 12 caracteres.');return;}
 button.disabled=true;try{await api('/password',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Contraseña actualizada correctamente.');}
 catch(ex){notify(ex.message);}finally{button.disabled=false;}
};
$('#openProfileSecurity').onclick=()=>showCustomerSection('security');
$('#openIdentityProfile')?.addEventListener('click',()=>showCustomerSection('profile'));
$('#reloadNotifications').onclick=refreshCustomerNotifications;
async function refreshStaff(){
 try{
  const [me,accounts]=await Promise.all([api('/me'),api('/accounts')]);
  currentRole=me.role;
  $('#staffAccounts').innerHTML=accounts.map(a=>'<div class="staff-account"><span><strong>'+escape(a.legal_name)+'</strong><br>'+escape(a.customer_no)+' · '+escape(a.account_no)+' · '+escape(a.kind)+'</span><strong>'+escape(a.balance)+'</strong></div>').join('')||'No hay cuentas todavía';
  const select=$('#staffClosureAccount');
  if(select)select.innerHTML='<option value="">Selecciona una cuenta activa</option>'+accounts.filter(a=>a.status==='active').map(a=>'<option value="'+escape(a.id)+'">'+escape(a.legal_name)+' · '+escape(a.branch_account_no)+' · saldo '+escape(a.balance)+'</option>').join('');
 }catch(ex){notify(ex.message);}
}
$('#reloadStaff').onclick=refreshStaff;
$('#accountCardGenerateForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const result=await api('/staff/account-card/issue',{method:'POST',body:JSON.stringify(formObject(form))});const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:result.reference})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<p class="small-muted mt-2">Tarjetón emitido para una cuenta existente. El contrato original no se modificó.</p><button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);notify('Tarjetón generado correctamente.');}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{
  const raw=String(new FormData(form).get('reference')||'').trim().replace(/\s/g,'');
  let customerNo=null;
  if(/^\d{13}$/.test(raw)){if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');customerNo=raw.slice(0,12);}
  else if(/^\d{12}$/.test(raw))customerNo=raw;
  if(customerNo){const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');$('#accountCardResult').innerHTML=staffCustomerHistoryMarkup(data);}
  else{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:raw})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 }catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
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
 try{const items=await api('/credit/applications');
  $('#customerCreditApplications').innerHTML=items.length?items.map(v=>'<div class="credit-record"><div><strong>'+escape(v.requested)+' MXN</strong><span>'+escape(v.term_months)+' meses · '+escape(v.status)+' · Score '+escape(v.score_at_application)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(v.decision_reason||v.credit_purpose||'Solicitud registrada para revisión.')+'</small></div></div>').join(''):'<p>No hay solicitudes de crédito.</p>';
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
 try{const records=await api('/credit/applications');
  $('#staffCreditApplications').innerHTML=records.length?records.map(v=>'<article class="credit-record"><div><strong>'+escape(v.legal_name)+'</strong><span>'+escape(v.requested)+' MXN · '+escape(v.term_months)+' meses · Score '+escape(v.score_at_application)+' · '+escape(v.status)+' · Capacidad '+(Number(v.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>Ingreso '+(v.monthly_income_cents?(Number(v.monthly_income_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Gastos '+(v.monthly_expenses_cents?(Number(v.monthly_expenses_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · Deudas '+(v.existing_debt_payment_cents?(Number(v.existing_debt_payment_cents)/100).toLocaleString('es-MX',{minimumFractionDigits:2}):'—')+' · '+escape(v.employment_type||'—')+' · '+escape(v.credit_purpose||'')+'</small></div>'+(v.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit="'+escape(v.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit="'+escape(v.id)+'" data-decision="approved" data-term="'+escape(v.term_months)+'">Crear oferta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de crédito.</p>';
  $$('#staffCreditApplications [data-credit]').forEach(btn=>btn.onclick=()=>decideCredit(btn.dataset.credit,btn.dataset.decision,Number(btn.dataset.term)));
 }catch(e){notify(e.message);}
}
$('#staffCreditReload').onclick=refreshStaffCreditApplications;
async function decideCredit(id,decision,termMonths){
 const code=prompt('Código de seis dígitos del autenticador de sucursal');if(!code)return;
 const note=prompt('Motivo y observaciones de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){if(Number(termMonths)===120){payload.annualRateBps=0;}else{const rateText=prompt('Tasa anual en puntos base (2400 = 24%). Sugerencia: 2400','2400');if(rateText===null)return;payload.annualRateBps=rateText.trim()===''?2400:Number(rateText);if(!Number.isInteger(payload.annualRateBps))return;}const amount=prompt('Monto aprobado en MXN (vacío para usar el solicitado)');if(amount===null)return;if(amount.trim())payload.approvedAmount=amount.trim();}
 try{const r=await api('/staff/credit/'+encodeURIComponent(id)+'/underwrite',{method:'POST',body:JSON.stringify(payload)});notify(decision==='approved'?(r.msi?'Oferta VIP Aurora aprobada: 120 MSI sin intereses de '+r.monthlyPayment+' MXN al mes.':'Oferta creada: '+r.monthlyPayment+' MXN al mes.')+' El cliente debe aceptarla para recibir fondos.':'Solicitud rechazada.');await refreshStaffCreditApplications();}
 catch(e){notify(e.message);}
}

async function refreshCreditCardStatements(){
 try{const rows=await api('/credit-card/statements');$('#customerCreditCardStatements').innerHTML=rows.length?rows.map(s=>'<article class="credit-record"><div><strong>'+escape(s.product_name)+' · •••• '+escape(s.last4)+'</strong><span>Corte '+escape(s.closing_date)+' · Pagar antes del '+escape(s.due_date)+' · '+escape(s.status)+'</span><small>Saldo al corte $'+escape(s.balance)+' · Pago mínimo $'+escape(s.minimum)+' · Pagado $'+escape(s.paid)+'</small></div></article>').join(''):'<p>Tus estados de cuenta aparecerán aquí al llegar la fecha de corte de tu tarjeta.</p>';}catch(e){notify(e.message);}
}
$('#reloadCreditStatements').onclick=refreshCreditCardStatements;
async function refreshCreditAgreements(){
 try{customerCreditAgreements=await api('/credit/agreements');
  $('#customerCreditAgreements').innerHTML=customerCreditAgreements.length?customerCreditAgreements.map(a=>'<article class="credit-record"><div><strong>Crédito '+escape(a.principal)+' MXN</strong><span>'+escape(a.term_months)+' meses · '+escape(a.status)+' · Pago mensual '+escape(a.installment)+' · Saldo '+escape(a.outstanding)+'</span><small>Tasa anual '+(Number(a.annual_rate_bps)/100).toFixed(2)+'% · Próximo pago '+escape(a.next_due_date||'—')+'</small><details><summary>Ver calendario de pagos</summary>'+(a.installments||[]).map(i=>'<small>Pago '+escape(i.number)+' · '+escape(i.dueDate)+' · '+escape(i.amount)+' MXN · '+escape(i.status)+'</small>').join('')+'</details></div>'+(a.status==='approved'?'<button class="primary" type="button" data-accept-loan="'+escape(a.id)+'">Revisar y aceptar oferta</button>':'')+'</article>').join(''):'<p>No tienes ofertas ni créditos activos.</p>';
  $$('#customerCreditAgreements [data-accept-loan]').forEach(b=>b.onclick=()=>acceptLoanOffer(b.dataset.acceptLoan));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptLoanOffer(id){const code=prompt('Introduce tu Clave Polar para aceptar la oferta y recibir el depósito en tu cuenta.');if(!code)return;try{const r=await api('/credit/agreements/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Crédito aceptado y depositado. Referencia: '+r.reference);await refreshCustomer();}catch(e){notify(e.message);}}
async function refreshCreditCardApplications(){
 try{customerCreditCardApps=await api('/credit-card/applications');
  $('#customerCreditCardApplications').innerHTML=customerCreditCardApps.length?customerCreditCardApps.map(a=>'<article class="credit-record"><div><strong>Tarjeta Aurora Crédito · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.decision_note||'Solicitud enviada a revisión.')+'</small></div>'+(a.status==='approved'&&a.card_id&&!a.accepted_at?'<button class="primary" type="button" data-accept-credit-card="'+escape(a.card_id)+'">Aceptar y activar tarjeta</button>':'')+'</article>').join(''):'<p>No tienes solicitudes de tarjeta de crédito.</p>';
  $$('#customerCreditCardApplications [data-accept-credit-card]').forEach(b=>b.onclick=()=>acceptCreditCard(b.dataset.acceptCreditCard));updatePaymentTargets();
 }catch(e){notify(e.message);}
}
async function acceptCreditCard(id){const code=prompt('Introduce tu Clave Polar para aceptar las condiciones y activar tu tarjeta de crédito.');if(!code)return;try{await api('/credit-card/'+encodeURIComponent(id)+'/accept',{method:'POST',body:JSON.stringify({code})});notify('Tarjeta de crédito activada y agregada a tu cartera.');await refreshCards();await refreshCreditCardApplications();}catch(e){notify(e.message);}}
async function refreshDisputeEligible(){
 try{const rows=await api('/disputes/eligible');$('#disputeOperation').innerHTML='<option value="">Selecciona un cargo con tarjeta</option>'+rows.map(x=>'<option value="'+escape(x.operation_id)+'">'+escape(x.merchant)+' · '+escape(x.amount)+' MXN · '+new Date(x.created_at).toLocaleDateString('es-MX')+' · •••• '+escape(x.last4)+'</option>').join('');}catch(e){$('#disputeOperation').innerHTML='<option value="">No fue posible cargar los cargos</option>';}
}
async function refreshDisputes(){
 try{const rows=await api('/disputes');$('#customerDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.resolution_note||d.description)+'</small></div><button class="subtle" type="button" data-dispute-events="'+escape(d.id)+'">Ver seguimiento</button></article>').join(''):'<p>No tienes reclamos registrados.</p>';
  $$('#customerDisputes [data-dispute-events]').forEach(b=>b.onclick=()=>showDisputeTimeline(b.dataset.disputeEvents));
 }catch(e){notify(e.message);}
}
async function showDisputeTimeline(id){
 try{const rows=await api('/disputes/'+encodeURIComponent(id)+'/events'),names={claim_submitted:'Reclamo recibido',status_changed:'Estado actualizado',refund_issued:'Reembolso emitido'};
  $('#customerDisputeTimeline').innerHTML='<h4>Seguimiento del reclamo</h4>'+rows.map(x=>'<article class="credit-record"><div><strong>'+escape(names[x.event_type]||x.event_type)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · '+escape(x.from_status||'')+(x.to_status?' → '+escape(x.to_status):'')+'</span><small>'+escape(x.note||'')+'</small></div></article>').join('');
 }catch(e){notify(e.message);}
}
async function refreshPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#customerPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta de crédito •••• '+escape(p.card_last4||'—'))+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+' · Sobregiro '+(p.allow_overdraft?'autorizado hasta $'+escape(p.overdraftLimit):'no autorizado')+'</span></div><div class="credit-actions">'+(p.status==='active'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="paused">Pausar</button>':'')+(['paused','past_due'].includes(p.status)?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="active">Reactivar</button>':'')+(p.status!=='cancelled'?'<button class="subtle" type="button" data-payment-status="'+escape(p.id)+'" data-status="cancelled">Cancelar</button>':'')+'</div></article>').join(''):'<p>Aún no tienes acuerdos de pago.</p>';
  $$('#customerPaymentAgreements [data-payment-status]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='cancelled'&&!confirm('¿Cancelar este acuerdo de pago?'))return;try{await api('/payment-agreements/'+encodeURIComponent(b.dataset.paymentStatus),{method:'PATCH',body:JSON.stringify({status:b.dataset.status})});await refreshPaymentAgreements();notify('Acuerdo actualizado.');}catch(e){notify(e.message);}});
 }catch(e){notify(e.message);}
}
function updatePaymentTargets(){
 const type=$('#paymentTargetType')?.value||'loan',select=$('#paymentTargetId');if(!select)return;
 const items=type==='loan'?customerCreditAgreements.filter(a=>['active','delinquent'].includes(a.status)).map(a=>({id:a.id,label:'Crédito '+a.principal+' · saldo '+a.outstanding})):customerCardsCache.filter(a=>a.card_type==='credit'&&a.status==='active').map(a=>({id:a.id,label:'Tarjeta •••• '+a.last4+' · '+a.product_name}));
 select.innerHTML=items.length?items.map(x=>'<option value="'+escape(x.id)+'">'+escape(x.label)+'</option>').join(''):'<option value="">No hay productos elegibles</option>';
}
$('#paymentTargetType').addEventListener('change',updatePaymentTargets);
$('#creditCardApplyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/credit-card/applications',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Solicitud de tarjeta recibida · Score '+r.score_at_application+' · pago estimado '+r.estimatedMonthlyPayment);await refreshCreditCardApplications();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#disputeForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const r=await api('/disputes',{method:'POST',body:JSON.stringify(formObject(form))});form.reset();notify('Reclamo registrado con folio '+r.folio);await refreshDisputes();await refreshDisputeEligible();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadDisputes').onclick=()=>{refreshDisputes();refreshDisputeEligible();};
$('#paymentAgreementForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;try{const v=formObject(form),type=$('#paymentTargetType').value,target=$('#paymentTargetId').value,payload={debitAccountId:v.debitAccountId,paymentMode:v.paymentMode,fixedAmount:v.fixedAmount,debitDay:Number(v.debitDay)};if(type==='loan')payload.creditAgreementId=target;else payload.creditCardId=target;await api('/payment-agreements',{method:'POST',body:JSON.stringify(payload)});form.reset();notify('Acuerdo de pago creado.');await refreshPaymentAgreements();updatePaymentTargets();}catch(ex){notify(ex.message);}finally{button.disabled=false;}};
$('#reloadPaymentAgreements').onclick=refreshPaymentAgreements;
async function refreshStaffDisputes(){
 try{const rows=await api('/disputes');$('#staffDisputes').innerHTML=rows.length?rows.map(d=>'<article class="credit-record"><div><strong>'+escape(d.folio)+' · '+escape(d.customer_name||'Titular')+' · '+escape(d.amount)+' MXN</strong><span>'+escape(d.status)+' · '+escape(d.reason)+' · '+new Date(d.opened_at).toLocaleString('es-MX')+'</span><small>'+escape(d.description)+'</small></div><div class="credit-actions">'+['under_review','awaiting_evidence','approved','rejected'].filter(s=>!['approved','rejected','closed'].includes(d.status)).map(s=>'<button class="'+(s==='approved'?'primary':'subtle')+'" type="button" data-dispute="'+escape(d.id)+'" data-status="'+s+'">'+({under_review:'Investigar',awaiting_evidence:'Solicitar evidencia',approved:'Reembolsar',rejected:'Rechazar'}[s])+'</button>').join('')+'</div></article>').join(''):'<p>No hay reclamos en cola.</p>';
  $$('#staffDisputes [data-dispute]').forEach(b=>b.onclick=()=>reviewDispute(b.dataset.dispute,b.dataset.status));
 }catch(e){notify(e.message);}
}
async function reviewDispute(id,status){const note=prompt('Registra la validación y fundamento de esta decisión (mínimo 8 caracteres).');if(!note||note.trim().length<8)return;const code=prompt('Código de seis dígitos del autenticador de sucursal.');if(!code)return;try{const r=await api('/staff/disputes/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status,note:note.trim(),code})});notify(status==='approved'?'Reclamo aprobado. Reembolso: '+r.refundReference:'Estado del reclamo actualizado.');await refreshStaffDisputes();}catch(e){notify(e.message);}}
async function refreshStaffCreditCardApplications(){
 try{const rows=await api('/credit-card/applications');$('#staffCreditCardApplications').innerHTML=rows.length?rows.map(a=>'<article class="credit-record"><div><strong>'+escape(a.legal_name)+' · Línea solicitada '+escape(a.requestedLimit)+' MXN</strong><span>'+escape(a.status)+' · Score '+escape(a.score_at_application)+' · Capacidad '+(Number(a.affordability_ratio_bps||0)/100).toFixed(1)+'%</span><small>'+escape(a.purpose||'')+'</small></div>'+(a.status==='pending'?'<div class="credit-actions"><button class="subtle" data-credit-card-app="'+escape(a.id)+'" data-decision="declined">Rechazar</button><button class="primary" data-credit-card-app="'+escape(a.id)+'" data-decision="approved">Aprobar y emitir tarjeta</button></div>':'')+'</article>').join(''):'<p>Sin solicitudes de tarjeta de crédito.</p>';
  $$('#staffCreditCardApplications [data-credit-card-app]').forEach(b=>b.onclick=()=>decideCreditCardApplication(b.dataset.creditCardApp,b.dataset.decision));
 }catch(e){notify(e.message);}
}
async function decideCreditCardApplication(id,decision){
 const code=prompt('Código del autenticador de sucursal');if(!code)return;const note=prompt('Fundamento de la decisión (mínimo 8 caracteres)');if(!note||note.trim().length<8)return;
 const payload={decision,code,note:note.trim()};
 if(decision==='approved'){const limit=prompt('Línea aprobada en MXN (máximo la solicitada; vacío para usar la solicitada)');if(limit===null)return;if(limit.trim())payload.approvedLimit=limit.trim();const rate=prompt('Tasa anual en puntos base (3600 = 36%)','3600');if(rate===null)return;payload.annualInterestBps=rate.trim()===''?3600:Number(rate);if(!Number.isInteger(payload.annualInterestBps))return;const cut=prompt('Día de corte (1 a 28)','5');if(cut===null)return;payload.billingCycleDay=cut.trim()===''?5:Number(cut);if(!Number.isInteger(payload.billingCycleDay))return;const due=prompt('Día de pago (posterior al corte)','25');if(due===null)return;payload.paymentDueDay=due.trim()===''?25:Number(due);if(!Number.isInteger(payload.paymentDueDay))return;}
 try{await api('/staff/credit-card-applications/'+encodeURIComponent(id)+'/decision',{method:'POST',body:JSON.stringify(payload)});notify('Resolución de tarjeta registrada. Si fue aprobada, el titular debe aceptar para activarla.');await refreshStaffCreditCardApplications();}catch(e){notify(e.message);}
}
$('#staffCreditCardReload').onclick=refreshStaffCreditCardApplications;
$('#staffDisputesReload').onclick=refreshStaffDisputes;
async function refreshStaffPaymentAgreements(){
 try{const rows=await api('/payment-agreements');$('#staffPaymentAgreements').innerHTML=rows.length?rows.map(p=>'<article class="credit-record"><div><strong>'+escape(p.customer_name||'Titular')+' · '+escape(p.payment_mode)+'</strong><span>Cuenta '+escape(p.branch_account_no)+' · '+escape(p.status)+' · Próximo cargo '+escape(p.next_run_date)+'</span><small>'+(p.credit_agreement_id?'Crédito personal':'Tarjeta •••• '+escape(p.card_last4||'—'))+' · Sobregiro '+(p.allow_overdraft?'autorizado $'+escape(p.overdraftLimit):'no autorizado')+'</small></div><div class="credit-actions">'+(p.allow_overdraft?'<button class="subtle" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="false">Revocar sobregiro</button>':'<button class="primary" type="button" data-overdraft="'+escape(p.id)+'" data-enabled="true">Autorizar sobregiro</button>')+'</div></article>').join(''):'<p>No hay acuerdos de pago registrados.</p>';
  $$('#staffPaymentAgreements [data-overdraft]').forEach(b=>b.onclick=()=>authorizePaymentOverdraft(b.dataset.overdraft,b.dataset.enabled==='true'));
 }catch(e){notify(e.message);}
}
async function authorizePaymentOverdraft(id,enabled){const code=prompt('Código del autenticador de sucursal.');if(!code)return;let limit='0.00';if(enabled){limit=prompt('Límite máximo de saldo negativo autorizado (MXN). Máximo $50,000.','1000.00');if(!limit)return;}try{await api('/staff/payment-agreements/'+encodeURIComponent(id)+'/overdraft',{method:'POST',body:JSON.stringify({enabled,limit,code})});notify(enabled?'Sobregiro autorizado con límite de '+limit+' MXN.':'Sobregiro revocado.');await refreshStaffPaymentAgreements();}catch(e){notify(e.message);}}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
async function refreshStaffIvrCalls(){
 try{const data=await api('/staff/ivr/calls');$('#staffIvrStatus').textContent=data.configured?(data.agentConfigured?'Contestadora conectada · asesor configurado':'Contestadora lista · falta configurar el número de atención'):'Webhook preparado · falta configurar la clave de firma del proveedor telefónico.';$('#staffIvrWebhook').textContent=data.webhook;
  $('#staffIvrCalls').innerHTML=data.calls.length?data.calls.map(x=>'<article class="credit-record"><div><strong>'+escape(x.caller_number_masked||'Número privado')+' · '+escape(x.call_status)+'</strong><span>'+new Date(x.created_at).toLocaleString('es-MX')+' · Opción '+escape(x.menu_selection||'sin selección')+'</span><small>Destino '+escape(x.dialed_number_masked||'—')+' · Duración '+escape(x.duration_seconds??'—')+' s · '+escape(x.provider_call_id||'sin ID')+'</small></div></article>').join(''):'<p>Aún no hay llamadas registradas.</p>';
 }catch(e){notify(e.message);}
}
$('#staffPaymentAgreementsReload').onclick=refreshStaffPaymentAgreements;
$('#staffIvrReload').onclick=refreshStaffIvrCalls;
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p><strong>No. de cliente: ${escape(r.customerNo||'—')}</strong></p><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p>${r.credentialsIssued?`<p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><p class="small-muted">Escanea este QR con tu aplicación de autenticación:</p><img class="authenticator-qr" alt="QR de configuración TOTP" src="${escape(r.totpQrDataUrl)}"><code>Semilla de respaldo: ${escape(r.totpSecret)}</code>`:'<p>Cliente existente: se conservó su número de cliente y su acceso actual. No se generaron credenciales nuevas.</p>'}<button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>{switchStaffSection('identification');openAccountCard(r.accountCredential.accountId,'accountCardResult');};form.reset();adjustSignupProducts();notify(r.credentialsIssued?(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta'):'Nueva cuenta vinculada al cliente existente');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
async function resolveCustomerNumber(value){
 const raw=String(value||'').trim().replace(/\s/g,'');
 if(/^\d{13}$/.test(raw)){
  if(ean13Value(raw.slice(0,12))!==raw)throw Error('El dígito de control EAN-13 no coincide.');
  return raw.slice(0,12);
 }
 if(/^\d{12}$/.test(raw))return raw;
 throw Error('Escanea un EAN-13 válido o captura los 12 dígitos del cliente.');
}
async function loadDepositCustomer(){
 const input=$('#depositCustomerNo'),button=$('#depositCustomerLookup'),accountInput=$('#depositAccountId'),picker=$('#depositAccountPicker'),hint=$('#depositAccountHint'),choices=$('#depositAccountChoices'),summary=$('#depositCustomerSummary');
 button.disabled=true;hint.textContent='Consultando expediente y cuentas activas…';
 try{
  const customerNo=await resolveCustomerNumber(input.value);
  const data=await api('/staff/customers/'+encodeURIComponent(customerNo)+'/history');
  const active=data.accounts.filter(a=>a.status==='active');
  if(!active.length)throw Error('El cliente no tiene cuentas activas donde recibir depósitos.');
  input.value=customerNo;accountInput.value='';
  summary.innerHTML='<strong>'+escape(data.customer.legal_name)+'</strong><span>Cliente '+escape(customerNo)+' · '+(data.customer.kind==='business'?'Business · Cuenta empresarial':'Personal')+'</span>';
  choices.innerHTML=active.map((a,index)=>{
   const number=a.branch_account_no||a.account_no||'Cuenta sin número visible';
   const kind=a.kind==='business'?'Cuenta empresarial':a.kind==='savings'?'Cuenta de ahorro':'Cuenta de cheques';
   return '<button type="button" class="deposit-account-option" data-deposit-account="'+escape(a.id)+'" aria-pressed="false"><span class="deposit-account-option-top"><strong>'+escape(number)+'</strong><span class="deposit-account-status">Activa</span></span><span class="deposit-account-option-meta">'+escape(kind)+' · '+escape(a.currency||'MXN')+'</span><span class="deposit-account-option-balance">Saldo actual: '+escape(a.balance)+' MXN</span><small>'+(index===0?'Cuenta más reciente':'Cuenta disponible')+'</small></button>';
  }).join('');
  picker.hidden=false;
  hint.textContent=active.length===1?'Se encontró una cuenta activa. Pregunta al depositante y selecciónala para confirmar el destino.':'Se encontraron '+active.length+' cuentas activas. Pregunta al depositante cuál prefiere y selecciona una.';
 }catch(ex){picker.hidden=true;accountInput.value='';choices.innerHTML='';summary.textContent='';hint.textContent=ex.message;throw ex;}
 finally{button.disabled=false;}
}
$('#depositCustomerLookup').onclick=()=>loadDepositCustomer().catch(e=>notify(e.message));
$('#depositCustomerNo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();loadDepositCustomer().catch(x=>notify(x.message));}});
$('#depositCustomerNo').addEventListener('input',()=>{
 $('#depositAccountPicker').hidden=true;$('#depositAccountId').value='';
 $('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
 $('#depositAccountHint').textContent='Vuelve a consultar el número de cliente para mostrar sus cuentas.';
});
$('#depositAccountChoices').addEventListener('click',e=>{
 const option=e.target.closest('[data-deposit-account]');if(!option)return;
 const accountInput=$('#depositAccountId');
 accountInput.value=option.dataset.depositAccount;
 $('#depositAccountChoices').querySelectorAll('[data-deposit-account]').forEach(item=>{
  const selected=item===option;item.setAttribute('aria-pressed',selected?'true':'false');
 });
 const number=option.querySelector('.deposit-account-option-top strong')?.textContent||'';
 $('#depositAccountHint').textContent='Cuenta seleccionada: '+number+'. Confirma verbalmente con el depositante que esta es la cuenta correcta antes de registrar.';
});
$('#depositForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
 if(!$('#depositAccountId').value){notify('Consulta al cliente, pregunta cuál cuenta prefiere y selecciona el destino antes de continuar.');return;}
 btn.disabled=true;
 try{
  const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});
  form.reset();$('#depositAccountPicker').hidden=true;$('#depositAccountChoices').innerHTML='';$('#depositCustomerSummary').textContent='';
  $('#depositAccountHint').textContent='Consulta nuevamente el expediente para otro depósito.';
  await refreshStaff();
  await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');
 }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
};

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
render();
(async()=>{try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;}catch{}render();})();
