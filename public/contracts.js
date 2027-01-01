import {ean13Svg} from './ean13.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kind=k=>({checking:'Cuenta corriente',savings:'Cuenta de ahorro',business:'Cuenta empresarial'}[k]||k);
const date=d=>new Date(d).toLocaleDateString('es-MX',{year:'numeric',month:'long',day:'numeric'});
const detail=(key,value)=>'<div class="aurora-contract-detail"><dt>'+esc(key)+'</dt><dd>'+esc(value||'—')+'</dd></div>';
let current=null,currentRole='';
function documentHtml(d){
 const doc=d.document,h=doc.holder,a=doc.account;
 const credential=doc.accountCredential||{requested:false};
 const accountCardSection='<section class="contract-chapter"><h3>ANEXO C · Tarjetón informativo de cuenta</h3>'+
  (credential.requested?'<article class="aurora-account-credential"><div class="aurora-account-credential-brand">✦ BANCO AURORA <span>IDENTIFICACIÓN DE CLIENTE · EAN-13</span></div><h2>'+esc(h.name)+'</h2><p>Número de cliente · '+esc(h.customerNo||'—')+'</p>'+ean13Svg(h.customerNo,{height:42,moduleWidth:1.35})+'<strong>'+esc(h.customerNo)+'</strong><small>El código identifica al cliente. Ventanilla debe elegir una cuenta activa; no acredita identidad ni autoriza operaciones.</small></article>':'<p>El titular no solicitó el tarjetón informativo de cuenta.</p>')+'</section>';
 return '<article class="aurora-contract-paper">'+
 '<div class="contract-cover"><div class="contract-brand">✦ BANCO AURORA</div><p class="contract-top-label">Banca virtual · expediente de apertura</p>'+
 '<h1>CONTRATO DE<br>APERTURA DE CUENTA</h1><p class="contract-cover-sub">Convenio individual de uso del simulador</p>'+
 '<div class="contract-folio">FOLIO: '+esc(d.folio)+'</div><p class="contract-warning">'+esc(doc.warning)+'</p></div>'+
 '<div class="contract-main"><div class="contract-lead"><span class="contract-kicker">CARÁTULA DEL CONTRATO</span>'+
 '<h2>Datos del titular y producto</h2><p>Documento expedido en '+esc(date(d.issuedAt))+
 '. Esta carátula forma parte integral del presente convenio de simulación.</p></div>'+
 '<dl class="aurora-contract-grid">'+
 detail('Nombre o razón social',h.name)+detail('Tipo de titular',h.kind==='business'?'Persona moral':'Persona física')+
 detail('Correo de registro',h.email)+detail('RFC declarado',h.taxId||'No proporcionado')+detail('Número permanente de cliente',h.customerNo||'Pendiente')+detail('Tipo de cuenta',kind(a.kind))+
 detail('Cuenta de ventanilla',a.branchNumber)+detail('Cuenta interna',a.number)+
 detail('Interbancario de prueba',a.interbank)+detail('Código de sucursal',a.route)+
 detail('Identificador institucional ficticio',a.bic)+detail('Moneda de referencia',a.currency)+
 detail('Tarjeta de débito opcional',doc.card?.requested?'Solicitada · '+doc.card.product:'No solicitada')+detail('Tarjetón informativo',credential.requested?'Solicitado · EAN-13 '+h.customerNo:'No solicitado')+
 detail('Fecha de expedición',date(d.issuedAt))+'</dl>'+
 '<div class="contract-important"><strong>Advertencia importante</strong><p>Banco Aurora es un simulador. No recibe depósitos reales, no emite instrumentos válidos en redes bancarias y no tiene supervisión de autoridades financieras. Este contrato no sirve como documento bancario oficial.</p></div>'+
 '<h2 class="contract-terms-title">Cláusulas generales</h2>'+
 doc.sections.map(section=>'<section class="contract-chapter"><h3>'+esc(section.heading)+'</h3>'+
 section.clauses.map(x=>'<div class="contract-clause"><h4>'+esc(x.title)+'</h4><p>'+esc(x.text)+'</p></div>').join('')+'</section>').join('')+
 '<section class="contract-chapter"><h3>ANEXO A · Condiciones del producto</h3><dl class="aurora-contract-grid">'+
 doc.annex.map(x=>detail(x.name,x.value)).join('')+'</dl></section>'+
 '<section class="contract-chapter"><h3>ANEXO B · Expedición y constancia</h3>'+
 '<p>El presente ejemplar se genera mediante un procedimiento automatizado de Banco Aurora. Su emisión no constituye firma del cliente. La aceptación se conserva por separado cuando el titular la confirma mediante Clave Polar o, mientras no esté activada, mediante el autenticador inicial.</p>'+
 '<dl class="aurora-contract-grid">'+detail('Folio documental',d.folio)+detail('Versión',d.version)+
 detail('Huella SHA-256',d.sha256)+detail('Fecha de expedición',date(d.issuedAt))+
 detail('Constancia de aceptación',d.acceptedAt?'Aceptado el '+date(d.acceptedAt):'Pendiente de aceptación')+
 detail('Medio de aceptación',d.acceptanceMethod||'Aún no registrado')+'</dl>'+
 '<div class="contract-signatures"><div>EXPEDIDO POR<br><strong>BANCO AURORA · SISTEMA VIRTUAL</strong></div>'+
 '<div>CONSTANCIA DEL TITULAR<br><strong>'+(d.acceptedAt?'CONFIRMADA ELECTRÓNICAMENTE':'PENDIENTE · SIN FIRMA')+'</strong></div></div>'+
 '</section><p class="contract-end">FIN DEL DOCUMENTO · CONTRATO PRIVADO DE SIMULACIÓN · '+esc(d.folio)+'</p></div>'+
 '</article>';
}
const printStyle=`
@page{size:A4;margin:16mm 17mm 18mm}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:#243746;font-family:Georgia,"Times New Roman",serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.aurora-contract-paper{width:100%;max-width:176mm;margin:0 auto}
.contract-cover{min-height:258mm;padding:27mm 22mm 24mm;background:linear-gradient(145deg,#10283b 0%,#16484c 58%,#24395a 100%);color:#fff;display:flex;flex-direction:column;justify-content:center;position:relative;overflow:hidden;page-break-after:always;break-after:page}
.contract-cover:before{content:"";position:absolute;inset:10mm;border:1px solid #d4af3777;pointer-events:none}
.contract-cover:after{content:"";position:absolute;left:22mm;right:22mm;top:19mm;height:3px;background:#d4af37}
.contract-brand{font:800 18px Arial,sans-serif;letter-spacing:.22em;color:#e6d2a9;text-align:center}
.contract-top-label{font:9px Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#c5d9d7;text-align:center;margin:10mm 0 0}
.contract-cover h1{font:bold 32px/1.28 Georgia,serif;text-align:center;margin:27mm 0 7mm;letter-spacing:.025em}
.contract-cover-sub{font:15px Georgia,serif;color:#d7e7e4;text-align:center}
.contract-folio{font:bold 11px Arial,sans-serif;letter-spacing:.12em;text-align:center;margin:26mm auto 0;padding:5mm 10mm;border-top:1px solid #d4af37;border-bottom:1px solid #d4af37;color:#f2dfb4}
.contract-warning{max-width:125mm;margin:15mm auto 0;border:1px solid #d4af3777;color:#e4eeea;padding:5mm 7mm;font:9px/1.55 Arial,sans-serif;text-align:center}
.contract-main{padding:0}
.contract-kicker{display:block;font:700 9px Arial,sans-serif;color:#087c78;letter-spacing:.18em;text-align:center}
.contract-lead h2,.contract-terms-title{color:#173b50;font:bold 21px Georgia,serif;text-align:center;margin:5mm 0 3mm}
.contract-lead p,.contract-chapter p{font-size:10.5px;line-height:1.65;text-align:justify;color:#354858}
.aurora-contract-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 10mm;margin:8mm 0 9mm;border:1px solid #d5dfe3}
.aurora-contract-detail{min-width:0;border-bottom:1px solid #e0e7e9;padding:3.2mm 4mm;overflow-wrap:anywhere;display:flex;flex-direction:column;justify-content:center;min-height:17mm}
.aurora-contract-detail:nth-child(odd){border-right:1px solid #e0e7e9}
.aurora-contract-detail dt{font:700 7.5px Arial,sans-serif;color:#607681;text-transform:uppercase;letter-spacing:.08em;text-align:center}
.aurora-contract-detail dd{margin:2mm 0 0;font:10px Arial,sans-serif;color:#173b50;text-align:center;line-height:1.4;overflow-wrap:anywhere}
.contract-important{padding:5mm 7mm;border:1px solid #c6dcd7;border-left:4px solid #0c8980;background:#f1f7f5;margin:8mm 0}
.contract-important strong{display:block;font:bold 10px Arial,sans-serif;color:#165a54;text-align:center;letter-spacing:.08em;text-transform:uppercase}
.contract-important p{font-size:9px;line-height:1.55;margin:2mm 0 0;text-align:justify;color:#455d64}
.contract-terms-title{padding-top:8mm;margin-top:12mm;border-top:2px solid #d4af37;page-break-before:always;break-before:page}
.contract-chapter{margin:9mm 0 7mm}
.contract-chapter h3{font:bold 11px Arial,sans-serif;color:#174f54;text-align:center;letter-spacing:.09em;padding:4mm 5mm;background:#eef4f3;border-top:1px solid #cbdedb;border-bottom:1px solid #8fbcb5;page-break-after:avoid;break-after:avoid}
.contract-clause{margin:5mm 2mm 6mm;break-inside:avoid-page;page-break-inside:avoid}
.contract-clause h4{font:bold 9.5px Arial,sans-serif;color:#173b50;margin:0 0 2mm}
.contract-clause p{margin:0;font-size:9.5px;line-height:1.58}
.contract-signatures{display:flex;gap:15mm;margin:16mm 2mm 10mm;page-break-inside:avoid;break-inside:avoid}
.contract-signatures>div{border-top:1px solid #58727d;padding:4mm 2mm 0;flex:1;text-align:center;font:8px/1.6 Arial,sans-serif;color:#617783}
.contract-signatures strong{display:block;margin-top:2mm;color:#1c4651;font-size:9px}
.contract-end{margin:10mm 0 0;padding-top:4mm;border-top:1px solid #d9e1e5;text-align:center;color:#607786;font:8px Arial,sans-serif;letter-spacing:.06em}
.aurora-account-credential{max-width:115mm;margin:8mm auto;padding:8mm;border:1px solid #d4af37;background:#102a43;color:#fff;break-inside:avoid;page-break-inside:avoid;text-align:center}
.aurora-account-credential-brand{font:800 10px Arial,sans-serif;letter-spacing:.14em;color:#d4af37}
.aurora-account-credential-brand span{display:block;margin-top:2mm;color:#b8c7d9;font-size:7px;letter-spacing:.18em}
.aurora-account-credential h2{margin:7mm 0 2mm;font:700 15px Arial,sans-serif;color:#fff}
.aurora-account-credential p{margin:0;color:#d4af37;font:9px Arial,sans-serif}
.aurora-account-credential svg{display:block;width:80%;height:auto;margin:5mm auto;padding:3mm;background:#fff;border-radius:2px}
.aurora-account-credential strong{display:block;text-align:center;color:#fff;font:700 10px monospace}
.aurora-account-credential small{display:block;margin-top:4mm;text-align:center;color:#b8c7d9;font:7px/1.5 Arial,sans-serif}
@media screen{body{background:#e9eef1;padding:12mm 0}.aurora-contract-paper{background:#fff;box-shadow:0 8px 34px #102a4320}.contract-cover{min-height:245mm}}
@media print{.aurora-contract-paper{max-width:none}.contract-cover{min-height:255mm}.contract-chapter h3,.contract-important,.aurora-account-credential{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
`;
function printContract(){
 if(!current)return;
 const page='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Contrato '+esc(current.folio)+'</title><style>'+printStyle+'</style></head><body>'+documentHtml(current)+'</body></html>';
 const win=window.open('','_blank');
 if(!win){alert('Activa las ventanas emergentes para guardar el contrato como PDF.');return;}
 win.document.open();win.document.write(page);win.document.close();win.focus();
 setTimeout(()=>win.print(),350);
}
export function initAuroraContracts({api,notify}){
 const overlay=document.querySelector('#contractOverlay'),paper=document.querySelector('#contractDocument'),
  acceptBox=document.querySelector('#contractAcceptance');
 function close(){if(currentRole==='client'&&current&&!current.acceptedAt&&current.version==='AURORA-SIM-2026.3'){notify('Debes aceptar el contrato actualizado para continuar.');return;}overlay.hidden=true;document.body.classList.remove('contract-open');}
 document.querySelector('#contractClose').onclick=close;
 overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
 document.querySelector('#contractPrint').onclick=printContract;
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden)close();});
 async function open(id){
  const result=await api('/contracts/'+encodeURIComponent(id));current=result;
  paper.innerHTML=documentHtml(result);
  acceptBox.hidden=currentRole!=='client'||!!result.acceptedAt;
  overlay.hidden=false;document.body.classList.add('contract-open');overlay.scrollTop=0;
  document.querySelector('#contractClose').focus();
 }
 function listRow(c){
  const title=esc(c.legal_name)+' · '+esc(kind(c.kind));
  return '<article class="aurora-contract-item"><div><span class="contract-mini">CONTRATO · '+esc(c.folio)+'</span>'+
   '<strong>'+title+'</strong><small>Cuenta '+esc(c.account_no)+' · '+esc(date(c.issued_at))+'</small>'+
   '<span class="contract-state '+(c.accepted_at?'is-accepted':'')+'">'+(c.accepted_at?'✓ Aceptado':'Pendiente de aceptación')+'</span></div>'+
   '<button type="button" class="subtle" data-contract-open="'+esc(c.id)+'">Ver contrato y PDF</button></article>';
 }
 function bindRows(root){
  root.querySelectorAll('[data-contract-open]').forEach(btn=>btn.addEventListener('click',()=>open(btn.dataset.contractOpen).catch(e=>notify(e.message))));
 }
 async function loadClient(){
  currentRole='client';const el=document.querySelector('#customerContracts');
  const rows=await api('/contracts');el.innerHTML=rows.length?rows.map(listRow).join(''):'<p>Aún no tienes contratos expedidos. Consulta a sucursal para cuentas antiguas.</p>';bindRows(el);return rows;
 }
 async function loadStaff(){
  currentRole='staff';const el=document.querySelector('#staffContracts');
  const [rows,accounts]=await Promise.all([api('/contracts'),api('/accounts')]);
  el.innerHTML=rows.length?rows.map(listRow).join(''):'<p>No hay contratos emitidos.</p>';
  bindRows(el);
  const select=document.querySelector('#oldContractAccount');
  select.innerHTML='<option value="">Selecciona una cuenta</option>'+accounts.map(a=>
   '<option value="'+esc(a.id)+'">'+esc(a.legal_name)+' · '+esc(a.account_no)+'</option>').join('');
 }
 document.querySelector('#reloadContracts').onclick=()=>loadClient().catch(e=>notify(e.message));
 document.querySelector('#staffContractsReload').onclick=()=>loadStaff().catch(e=>notify(e.message));
 document.querySelector('#contractAcceptForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
  try{
   const code=String(new FormData(form).get('code')||'');
   await api('/contracts/'+encodeURIComponent(current.id)+'/accept',{method:'POST',body:JSON.stringify({accept:true,code})});
   form.reset();notify('Contrato confirmado con tu autenticador.');
   const id=current.id;await open(id);const rows=await loadClient();const next=rows.find(x=>x.version==='AURORA-SIM-2026.3'&&!x.accepted_at);if(next)await open(next.id);else document.dispatchEvent(new CustomEvent('aurora:terms-accepted'));
  }catch(e){notify(e.message);}finally{button.disabled=false;}
 };
 document.querySelector('#issueOldContractForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
  try{
   const body=Object.fromEntries(new FormData(form));
   const r=await api('/staff/contracts/issue',{method:'POST',body:JSON.stringify(body)});
   form.elements.code.value='';notify(r.already?'La cuenta ya tenía contrato emitido.':'Contrato histórico emitido.');
   await loadStaff();await open(r.id);
  }catch(e){notify(e.message);}finally{button.disabled=false;}
 };
 return {loadClient,loadStaff,open};
}
