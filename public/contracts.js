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
@page{size:A4;margin:13mm 14mm}
*{box-sizing:border-box}
html,body{margin:0;background:white;color:#1b2e41;font-family:Georgia,"Times New Roman",serif}
.aurora-contract-paper{max-width:210mm;margin:auto}
.contract-cover{min-height:235mm;padding:32mm 19mm;background:linear-gradient(135deg,#071323,#153f4b,#242c58);color:white;display:flex;flex-direction:column;justify-content:center;page-break-after:always;position:relative}
.contract-brand{font:800 23px Arial,sans-serif;letter-spacing:.21em}
.contract-top-label{font:13px Arial,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#b6e8d9}
.contract-cover h1{font:bold 38px Georgia,serif;line-height:1.22;margin:50px 0 20px}
.contract-cover-sub{font:18px Georgia,serif;color:#c6ebed}
.contract-folio{font:bold 14px Arial,sans-serif;margin-top:70px;padding-top:20px;border-top:1px solid #b8eadb66}
.contract-warning{border:1px solid #c9e9d47f;color:#d7f6e5;padding:12px;font:11px Arial,sans-serif;letter-spacing:.07em;margin-top:28px}
.contract-main{padding:5mm}
.contract-kicker{font:700 11px Arial,sans-serif;color:#007a72;letter-spacing:.17em}
.contract-lead h2,.contract-terms-title{color:#173f50;font-size:26px;margin:18px 0 12px}
.contract-lead p,.contract-chapter p{font-size:12.5px;line-height:1.68;text-align:justify}
.aurora-contract-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px 18px;margin:24px 0}
.aurora-contract-detail{border-bottom:1px solid #d8e3e8;padding:8px 0;overflow-wrap:anywhere}
.aurora-contract-detail dt{font:10px Arial,sans-serif;color:#69808c;text-transform:uppercase;letter-spacing:.05em}
.aurora-contract-detail dd{margin:6px 0 0;font:600 12px Arial,sans-serif;color:#173f4a}
.contract-important{padding:14px;border-left:4px solid #0ca891;background:#eef8f7;margin:20px 0}
.contract-important strong{font:bold 13px Arial,sans-serif;color:#165a54}
.contract-important p{font-size:11px;line-height:1.6;margin:8px 0}
.contract-terms-title{padding-top:24px;page-break-before:always}
.contract-chapter{margin:26px 0 20px}
.contract-chapter h3{font:bold 16px Arial,sans-serif;color:#174f54;padding:10px 0;border-bottom:2px solid #8fd0c5;page-break-after:avoid}
.contract-clause{margin:18px 0;break-inside:avoid-page;page-break-inside:avoid}
.contract-clause h4{font:bold 12.5px Arial,sans-serif;color:#132d3f;margin:0 0 5px}
.contract-clause p{margin:0;color:#263b47}
.contract-signatures{display:flex;gap:30px;margin:48px 0;page-break-inside:avoid}
.contract-signatures>div{border-top:1px solid #5f8792;padding-top:14px;flex:1;font:10px Arial,sans-serif;line-height:1.7;color:#617e89}
.contract-signatures strong{color:#1c4651}
.contract-end{margin:35px 0;text-align:center;color:#607786;font:10px Arial,sans-serif}
.aurora-account-credential{max-width:440px;margin:18px auto;padding:20px;border:1px solid #d4af37;border-radius:12px;background:#102a43;color:#fff;break-inside:avoid;page-break-inside:avoid}
.aurora-account-credential-brand{font:800 12px Arial,sans-serif;letter-spacing:.14em;color:#d4af37}
.aurora-account-credential-brand span{display:block;margin-top:5px;color:#b8c7d9;font-size:8px;letter-spacing:.18em}
.aurora-account-credential h2{margin:22px 0 5px;font:700 18px Arial,sans-serif;color:#fff}
.aurora-account-credential p{margin:0;color:#d4af37;font:11px Arial,sans-serif}
.aurora-account-credential svg{display:block;width:100%;height:auto;margin:15px 0 8px;padding:8px;background:#fff;border-radius:4px}
.aurora-account-credential strong{display:block;text-align:center;color:#fff;font:700 11px monospace}
.aurora-account-credential small{display:block;margin-top:12px;text-align:center;color:#b8c7d9;font:9px Arial,sans-serif}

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
