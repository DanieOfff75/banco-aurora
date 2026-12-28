import {code128Svg} from './code128.js';
import {configureReceipts} from './receipts.js';
import {initAuroraContracts} from './contracts.js';
const $=s=>document.querySelector(s);const $$=s=>Array.from(document.querySelectorAll(s));
let currentRole=null;let customerAccounts=[];let mustChange=false;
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
}
$$('.staff-tab').forEach(t=>t.onclick=()=>switchStaffSection(t.dataset.staffSection));
function route(path,replace=false){if(replace)history.replaceState({},'',path);else history.pushState({},'',path);render();}
function render(){const p=location.pathname;if(/^\/checkout\/[0-9a-f-]{36}$/i.test(p)){showView('checkout');refreshCheckout();return;}if(p==='/setup'){showView('setup');verifySetupAvailable();return;}if(p==='/access/admin'){if(currentRole==='staff'){showView('staff');switchStaffSection('registration');refreshStaff();}else{showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL DE SUCURSAL';$('#loginTitle').textContent='Acceso de operadores';}}else if(p==='/app'){if(currentRole==='client'){showView('customer');refreshCustomer();}else{showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL';$('#loginTitle').textContent='Ingresa a tu cuenta';}}else if(p==='/login'){showView('login');$('#loginEyebrow').textContent='ACCESO PERSONAL';$('#loginTitle').textContent='Ingresa a tu cuenta';}else showView('home');}
$('#loginNav').onclick=()=>route('/login');$('#heroLogin').onclick=()=>route('/login');$$('[data-route]').forEach(el=>el.onclick=()=>route(el.dataset.route));window.addEventListener('popstate',render);
function formObject(form){return Object.fromEntries(new FormData(form));}
function accountCardMarkup(card){
 return '<article class="aurora-account-credential"><div class="aurora-account-credential-brand">✦ BANCO AURORA <span>TARJETÓN INFORMATIVO</span></div><h2>'+escape(card.holder)+'</h2><p>'+escape(card.kind)+' · '+escape(card.accountMasked)+'</p><div class="account-card-meta"><span>Estado: '+escape(card.status)+'</span><span>Moneda: '+escape(card.currency)+'</span></div>'+code128Svg(card.reference,{height:44,moduleWidth:1.25})+'<strong class="account-card-reference">'+escape(card.reference)+'</strong><small>'+escape(card.warning)+'</small></article>';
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
$('#loginForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;$('#loginAlert').hidden=true;try{const u=await api('/login',{method:'POST',body:JSON.stringify({...formObject(form),portal:location.pathname==='/access/admin'?'staff':'client'})});currentRole=u.role;mustChange=u.must_change_password;const next=new URLSearchParams(location.search).get('returnTo');route(u.role==='client'&&/^\/checkout\/[0-9a-f-]{36}$/i.test(next||'')?next:u.role==='staff'?'/access/admin':'/app');form.reset();}catch(ex){showAlert('#loginAlert',ex.message);}finally{btn.disabled=false;}};
$$('.logout').forEach(el=>el.onclick=async()=>{try{await api('/logout',{method:'POST',body:'{}'});}catch{}currentRole=null;route('/');});
async function refreshCustomer(){try{const me=await api('/me');currentRole=me.role;mustChange=me.must_change_password;$('#customerEmail').textContent=me.email;$('#forcePassword').hidden=!mustChange;$('#transferPanel').hidden=mustChange;$('#historyPanel').hidden=mustChange;$('#accountsPanel').hidden=mustChange;$('#cardsPanel').hidden=mustChange;$('#polarPanel').hidden=mustChange;$('#creditPanel').hidden=mustChange;$('#contractsPanel').hidden=mustChange;if(mustChange)return;const [accounts,ops]=await Promise.all([api('/accounts'),api('/operations')]);refreshCards();refreshPolarStatus();refreshClientCreditApplications();contractUI?.loadClient().catch(e=>notify(e.message));customerAccounts=accounts;$('#customerAccounts').innerHTML=accounts.map(a=>`<article class="account-tile"><div><small>${escape(a.legal_name)} · ${escape(a.kind)}</small><div class="account-identifier">Cuenta de ventanilla · ${escape(a.branch_account_no)}</div><div class="account-identifier">Cuenta interna · ${escape(a.account_no)}</div><div class="account-identifier">Interbancario Aurora · ${escape(a.interbank_demo_id)}</div><div class="account-identifier">Código de sucursal · ${escape(a.branch_route_demo)}</div><div class="account-identifier">Código internacional de Aurora (compartido) · ${escape(a.bic_demo)}</div>${a.account_credential_requested?'<button type="button" class="subtle" data-account-card="'+escape(a.id)+'">▥ Ver tarjetón informativo</button>':'<small class="account-identifier">Tarjetón no solicitado</small>'}</div><div><small>Saldo disponible · MXN</small><br><strong>${Number(a.balance).toLocaleString('es-MX',{minimumFractionDigits:2})}</strong></div></article>`).join('')||'<p>No se encontraron cuentas</p>';$('#customerAccounts').querySelectorAll('[data-account-card]').forEach(button=>button.onclick=()=>openAccountCard(button.dataset.accountCard,'customerAccountCard'));$('#transferSource').innerHTML=accounts.filter(a=>a.status==='active').map(a=>`<option value="${escape(a.account_no)}">${escape(a.account_no)}</option>`).join('');$('#customerHistory').innerHTML=ops.map(o=>`<div class="history-item"><div><strong>${escape(o.description)}</strong><small>${new Date(o.created_at).toLocaleString('es-MX')} · ${escape(o.operation_type)}</small></div><div class="history-actions"><b>${escape(o.amount)}</b>${o.receipt_reference?`<button type="button" class="receipt-history-button" data-receipt="${escape(o.receipt_reference)}">Abrir comprobante</button>`:''}</div></div>`).join('')||'<p>Aún no hay movimientos</p>';$('#customerHistory').querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>receiptUI.open(b.dataset.receipt).catch(e=>notify(e.message)));}catch(ex){notify(ex.message);}}
$('#reloadCustomer').onclick=refreshCustomer;
async function refreshCards(){
 try{
  const cards=await api('/cards');
  const list=$('#customerCards');
  list.innerHTML=cards.length?cards.map(c=>`<article class="aurora-virtual-card"><div class="virtual-card-brand">AURORA <span>✦</span></div><div class="virtual-card-digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; ${escape(c.last4)}</div><div class="virtual-card-bottom"><span>${escape(c.legal_name)}<br><small>${String(c.expires_month).padStart(2,'0')}/${c.expires_year}</small></span><button class="reveal-card" data-card-id="${escape(c.id)}" type="button">Ver datos</button></div></article>`).join(''):'<p>Tu cuenta todavía no tiene tarjetas virtuales. Solicítala en sucursal.</p>';
  list.querySelectorAll('.reveal-card').forEach(button=>button.onclick=()=>revealCard(button.dataset.cardId));
 }catch(e){notify(e.message);}
}
async function revealCard(id){
 const code=prompt('Introduce tu código del autenticador para mostrar los datos de la tarjeta');
 if(!code)return;
 try{const r=await api('/cards/'+encodeURIComponent(id)+'/reveal',{method:'POST',body:JSON.stringify({code})});
  const area=$('#cardReveal');area.hidden=false;
  $('#cardRevealDetails').textContent='Número: '+r.number+' · Vence: '+String(r.expiresMonth).padStart(2,'0')+'/'+r.expiresYear+' · Código de seguridad: '+r.cvc;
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
$('#accountCardLookupForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
 try{const card=await api('/staff/account-card/lookup',{method:'POST',body:JSON.stringify({reference:String(new FormData(form).get('reference')||'').trim()})});const target=$('#accountCardResult');target.innerHTML=accountCardMarkup(card)+'<button type="button" class="primary mt-2" id="accountCardPrint">Imprimir tarjetón</button>';$('#accountCardPrint').onclick=()=>printAccountCard(card);}
 catch(ex){$('#accountCardResult').textContent=ex.message;}finally{button.disabled=false;}
};
$('#issueCardForm').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
 try{const r=await api('/staff/cards',{method:'POST',body:JSON.stringify(formObject(form))});
  notify('Tarjeta '+r.productCode+' emitida · Score '+r.score);form.reset();
 }catch(e){notify(e.message);}finally{btn.disabled=false;}
};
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
async function loadCardCatalog(){
 try{
  const result=await api('/card-products');
  cachedCardProducts=result.products||[];
  const tiers=$('#newCardTierGuide'),select=$('#staffCardProduct');
  tiers.innerHTML=cachedCardProducts.map(p=>
   '<div class="tier-line"><strong>'+escape(p.display_name)+'</strong><span>'+escape(p.description)+
   ' · Score '+escape(p.min_score)+' · '+escape(p.min_age_days)+' días'+
   (p.code==='base'?' · Disponible al abrir':' · Sujeto a evaluación')+'</span></div>').join('');
  select.innerHTML=cachedCardProducts.map(p=>'<option value="'+escape(p.code)+'">'+escape(p.display_name)+'</option>').join('');
 }catch(e){notify('No se pudo consultar el catálogo de tarjetas: '+e.message);}
}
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
$('#customerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/customers',{method:'POST',body:JSON.stringify(formObject(form))});const box=$('#newCredentials');box.hidden=false;box.innerHTML=`<strong>Cuenta creada: ${escape(r.account)}</strong><p>Contrato expedido: <strong>${escape(r.contract?.folio||'—')}</strong></p><p>Entregar las credenciales solamente a su titular. Esta información se muestra una sola vez.</p><code>Usuario: ${escape(r.email)}</code><code>Contraseña temporal: ${escape(r.temporaryPassword)}</code><code>Semilla TOTP: ${escape(r.totpSecret)}</code><code>URI de autenticador: ${escape(r.totpUri)}</code><button type="button" class="primary" id="newContractOpen">📜 Consultar contrato y guardar PDF</button>${r.accountCredential?.requested?'<button type="button" class="subtle" id="newAccountCardOpen">▥ Imprimir tarjetón informativo</button>':''}`;$('#newContractOpen').onclick=()=>contractUI.open(r.contract.id).catch(e=>notify(e.message));if(r.accountCredential?.requested)$('#newAccountCardOpen').onclick=()=>openAccountCard(r.accountCredential.accountId,'accountCardResult');form.reset();adjustSignupProducts();notify(r.card?'Cuenta y tarjeta '+r.card.productCode+' registradas':'Cuenta abierta sin tarjeta');await refreshStaff();}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};
$('#depositForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const btn=form.querySelector('button');btn.disabled=true;try{const r=await api('/staff/deposit',{method:'POST',body:JSON.stringify({...formObject(form),key:key()})});form.reset();await refreshStaff();await showReceipt(r.reference,r.institutionalCashDeposit?'Depósito institucional ITHLA confirmado':'Depósito exitoso');}catch(ex){notify(ex.message);}finally{btn.disabled=false;}};


async function refreshCheckout(){
 const id=location.pathname.split('/')[2];
 $('#checkoutResult').textContent='';
 try{
  const p=await api('/checkout/'+encodeURIComponent(id));
  $('#checkoutMerchant').textContent=p.merchant;
  $('#checkoutAmount').textContent='$'+Number(p.amount).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN';
  $('#checkoutState').textContent=p.state==='authorized'?'Cobro confirmado':p.state==='expired'?'Solicitud vencida':'Solicitud de pago pendiente';
  $('#checkoutLoginNotice').hidden=currentRole==='client'||p.state!=='created';
  $('#checkoutForm').hidden=currentRole!=='client'||p.state!=='created';
 }catch(e){$('#checkoutResult').textContent=e.message;$('#checkoutForm').hidden=true;}
}
$('#checkoutLogin').onclick=()=>route('/login?returnTo='+encodeURIComponent(location.pathname));
$('#checkoutForm').onsubmit=async e=>{
 e.preventDefault();
 const form=e.currentTarget,btn=form.querySelector('button');
 btn.disabled=true;
 const id=location.pathname.split('/')[2];
 try{
  const r=await api('/checkout/'+encodeURIComponent(id)+'/authorize',{method:'POST',body:JSON.stringify(formObject(form))});
  form.reset();
  await refreshCheckout();
  $('#checkoutResult').textContent='Pago aprobado. Referencia: '+r.reference;
 }catch(err){$('#checkoutResult').textContent=err.message;}finally{btn.disabled=false;}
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
