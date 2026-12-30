/* Banco Aurora · Portal de contratación y operación Business. */
(()=>{
 'use strict';
 const $=s=>document.querySelector(s);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let agreementNo='';
 async function api(path,options={}){
  const r=await fetch('/api'+path,{credentials:'same-origin',headers:{'Content-Type':'application/json'},...options});
  let d={};try{d=await r.json();}catch{}
  if(!r.ok)throw Error(d.error||'No se pudo completar la operación.');
  return d;
 }
 function notify(message){
  const toast=$('#toast');if(toast){toast.textContent=message;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),4500);}else alert(message);
 }
 async function load(no=''){
  const root=$('#businessGatewayContent');if(!root)return;
  root.innerHTML='<p class="small-muted">Consultando el servicio empresarial…</p>';
  try{
   const d=await api('/business/gateway'+(no?'?agreementNo='+encodeURIComponent(no):''));
   agreementNo=no;
   if(d.requiresAgreementNumber){
    root.innerHTML='<div class="panel"><h4>Convenio de pasarela registrado</h4><p>Esta cuenta ya tiene un convenio activo. Introduce el número de convenio proporcionado por Banco Aurora para abrir el centro empresarial.</p><form id="bgAgreement" class="two-col mt-3"><label class="full-row">Número de convenio<input name="agreementNo" autocomplete="off" required maxlength="50" placeholder="AUR-BUS-2027-001"></label><div class="full-row"><button class="primary">Continuar al panel empresarial</button></div></form></div>';
    $('#bgAgreement').onsubmit=e=>{e.preventDefault();load(e.currentTarget.elements.agreementNo.value.trim());};
    return;
   }
   if(d.contract&&!d.requiresAgreementNumber){dashboard(d);return;}
   if(d.request&&['pending','in_review','approved'].includes(d.request.status)){
    root.innerHTML='<div class="panel"><span class="product-mini-badge">'+esc(d.request.status==='pending'?'En revisión':d.request.status==='in_review'?'En revisión':'Aprobada')+'</span><h4 class="mt-2">Solicitud de contratación recibida</h4><p>Tu solicitud está en estado: <strong>'+esc(d.request.status)+'</strong>.</p><p class="small-muted">Actividad: '+esc(d.request.business_activity||'—')+' · Fecha: '+esc(new Date(d.request.requested_at).toLocaleString('es-MX'))+'</p>'+(d.request.review_note?'<p>'+esc(d.request.review_note)+'</p>':'')+'<p>Cuando Banco Aurora autorice el servicio, recibirás el número de convenio para activar este panel.</p></div>';
    return;
   }
   application(d);
  }catch(e){
   root.innerHTML='<div class="panel"><p class="error-text">'+esc(e.message)+'</p><button class="subtle" id="bgRetry">Reintentar</button></div>';
   $('#bgRetry')?.addEventListener('click',()=>load(no));
  }
 }
 function application(d){
  const a=d.account||{};
  $('#businessGatewayContent').innerHTML='<div class="panel"><span class="eyebrow dark">SOLICITUD DE CONTRATACIÓN</span><h4>Recibe pagos digitales con Aurora</h4><p>Solicita la activación de la pasarela para tu cuenta empresarial. Nuestro equipo revisará tu actividad y volumen estimado antes de emitir un convenio.</p><div class="profile-summary mt-3"><div><small>Cuenta empresarial</small><strong>•••• '+esc(String(a.branch_account_no||'').slice(-4)||'—')+'</strong></div><div><small>Vigencia de enlace</small><strong>30 minutos</strong></div><div><small>Canales habilitados</small><strong>Tarjeta y cuenta Aurora</strong></div></div><h4 class="mt-3">¿Qué incluye?</h4><ul class="small-muted"><li>Enlaces de pago temporales y compartibles.</li><li>Código QR para cada enlace.</li><li>Consulta de cobros, saldo y movimientos.</li><li>Conciliación de pagos en tu cuenta empresarial.</li></ul><p class="small-muted mt-2">Actualmente se aceptan tarjetas virtuales Aurora y cuentas Aurora. Las tarjetas físicas de otros bancos requieren integrar un adquirente externo y no están incluidas todavía.</p><form id="bgRequest" class="two-col mt-3"><label>Actividad comercial<input name="businessActivity" required maxlength="160" placeholder="Ej. Comercio minorista"></label><label>Sitio web (opcional)<input name="website" type="url" placeholder="https://tuempresa.mx"></label><label>Volumen mensual estimado (MXN)<input name="monthlyVolume" type="number" min="0" step="0.01" required></label><label>Ticket promedio (MXN)<input name="averageTicket" type="number" min="0" step="0.01" required></label><label>Operaciones mensuales estimadas<input name="monthlyTransactions" type="number" min="0" step="1" required></label><label class="full-row">Describe tu negocio y cómo usarás la pasarela<textarea name="description" minlength="20" maxlength="2000" rows="4" required></textarea></label><div class="full-row"><button class="primary">Enviar solicitud de contratación</button></div></form></div>';
  $('#bgRequest').onsubmit=async e=>{
   e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
   try{const body=Object.fromEntries(new FormData(form));body.accountId=a.account_id;const r=await api('/business/gateway/request',{method:'POST',body:JSON.stringify(body)});notify('Solicitud enviada a Banco Aurora. Folio: '+r.request.id);await load();}
   catch(ex){notify(ex.message);}finally{btn.disabled=false;}
  };
 }
 function dashboard(d){
  const intents=d.intents||[],months={};
  for(const p of intents.filter(x=>x.state==='authorized')){const m=String(p.paid_at||p.created_at||'').slice(0,7)||'—';months[m]=(months[m]||0)+Number(p.amount||0);}
  const entries=Object.entries(months).sort((a,b)=>a[0].localeCompare(b[0])).slice(-6),max=Math.max(1,...entries.map(x=>x[1]));
  const bars=entries.length?entries.map(([m,v])=>'<div class="chart-bar-item"><div class="chart-bar-track"><span style="height:'+Math.max(4,v/max*100)+'%"></span></div><small>'+esc(m)+'</small><b>$'+v.toLocaleString('es-MX',{maximumFractionDigits:0})+'</b></div>').join(''):'<p class="small-muted">Aún no hay cobros confirmados para graficar.</p>';
  const rows=intents.slice(0,30).map(x=>'<tr><td>'+esc(x.external_charge_ref)+'</td><td>
  $('#businessGatewayContent').innerHTML='<div class="profile-summary"><div><small>Ingresos brutos cobrados</small><strong>$'+Number(d.collected||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Saldo de la cuenta</small><strong>$'+Number(d.balance||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Pagos confirmados</small><strong>'+Number(d.paidCount||0)+'</strong></div></div><div class="panel mt-3"><div class="section-head"><div><span class="eyebrow dark">CONVENIO '+esc(d.contract?.merchantKey||'')+'</span><h4>'+esc(d.contract?.displayName||'Pasarela empresarial Aurora')+'</h4></div><button class="subtle" id="bgRefresh">Actualizar</button></div><form id="bgCreateLink" class="two-col"><label>Importe a cobrar (MXN)<input name="amount" type="number" min="0.01" step="0.01" required></label><div class="flex items-end"><button class="primary">Generar nuevo enlace</button></div></form><div id="bgNewLink" class="mt-3"></div></div><div class="panel mt-3"><h4>Ingresos por mes</h4><div class="business-chart">'+bars+'</div></div><div class="panel mt-3"><h4>Enlaces de pago</h4><div class="scroll"><table class="data-table"><thead><tr><th>Referencia</th><th>Importe</th><th>Estado</th><th>Creado</th><th>Enlace</th><th>Comprobante</th></tr></thead><tbody>'+rows+'</tbody></table></div></div><div class="panel mt-3"><h4>Movimientos de la cuenta empresarial</h4><div class="scroll"><table class="data-table"><thead><tr><th>Referencia</th><th>Tipo</th><th>Descripción</th><th>Importe</th><th>Fecha</th></tr></thead><tbody>'+movementRows+'</tbody></table></div></div>';
  $('#bgRefresh').onclick=()=>load(agreementNo);
  $('#bgCreateLink').onsubmit=async e=>{
   e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
   try{
    const r=await api('/business/gateway/intents',{method:'POST',body:JSON.stringify({accountId:d.account.account_id,agreementNo:d.contract.merchantKey,amount:form.elements.amount.value})});
    const node=$('#bgNewLink');node.innerHTML='<div class="panel"><strong>Nuevo enlace de pago</strong><p>$'+Number(r.amount).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN · vence '+esc(new Date(r.expiresAt).toLocaleString('es-MX'))+'</p><label>URL completa<input class="full-row" readonly value="'+esc(r.checkoutUrl)+'"></label><a class="primary" target="_blank" rel="noopener noreferrer" href="'+esc(r.checkoutUrl)+'">Abrir enlace</a><div id="bgQr" class="qr-preview mt-3"></div></div>';
    try{const qr=await import('https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm');const img=document.createElement('img');img.alt='Código QR del enlace de pago';img.width=220;img.height=220;img.src=await qr.toDataURL(r.checkoutUrl,{width:440,margin:3});$('#bgQr').replaceChildren(img);}catch{$('#bgQr').textContent='El enlace está listo; el QR no pudo generarse en este navegador.';}
    notify('Nuevo enlace creado. El QR y la URL están listos para compartir. Actualiza el panel cuando quieras consultar el historial.');
   }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
  };
 }
 function syncTab(){
  const kind=$('#profileKind')?.textContent||'';
  const tab=$('#businessGatewayTab');
  if(tab)tab.hidden=!kind.includes('Business');
 }
 function init(){
  const profile=$('#profileKind'),tab=$('#businessGatewayTab');
  if(profile){new MutationObserver(syncTab).observe(profile,{childList:true,subtree:true,characterData:true});}
  syncTab();
  tab?.addEventListener('click',()=>setTimeout(()=>load(agreementNo),0));
  if(tab){const observer=new MutationObserver(()=>{if(!tab.hidden&&$('#businessGatewayPanel')&&!$('#businessGatewayPanel').hidden)load(agreementNo);});observer.observe($('#businessGatewayPanel'),{attributes:true,attributeFilter:['hidden']});}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();+Number(x.amount||0).toLocaleString('es-MX',{minimumFractionDigits:2})+'</td><td>'+esc(x.state)+'</td><td>'+esc(new Date(x.created_at).toLocaleString('es-MX'))+'</td><td><a href="/checkout/'+encodeURIComponent(x.id)+'" target="_blank" rel="noopener noreferrer">Abrir enlace ↗</a></td><td>'+(x.receipt_reference?esc(x.receipt_reference):'—')+'</td></tr>').join('')||'<tr><td colspan="6">Todavía no hay enlaces de pago.</td></tr>';
  const movementRows=(d.movements||[]).slice(0,30).map(x=>'<tr><td>'+esc(x.receipt_reference||'—')+'</td><td>'+esc(x.operation_type)+'</td><td>'+esc(x.description||'—')+'</td><td>
  $('#businessGatewayContent').innerHTML='<div class="profile-summary"><div><small>Ingresos brutos cobrados</small><strong>$'+Number(d.collected||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Saldo de la cuenta</small><strong>$'+Number(d.balance||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Pagos confirmados</small><strong>'+Number(d.paidCount||0)+'</strong></div></div><div class="panel mt-3"><div class="section-head"><div><span class="eyebrow dark">CONVENIO '+esc(d.contract?.merchantKey||'')+'</span><h4>'+esc(d.contract?.displayName||'Pasarela empresarial Aurora')+'</h4></div><button class="subtle" id="bgRefresh">Actualizar</button></div><form id="bgCreateLink" class="two-col"><label>Importe a cobrar (MXN)<input name="amount" type="number" min="0.01" step="0.01" required></label><div class="flex items-end"><button class="primary">Generar nuevo enlace</button></div></form><div id="bgNewLink" class="mt-3"></div></div><div class="panel mt-3"><h4>Ingresos por mes</h4><div class="business-chart">'+bars+'</div></div><div class="panel mt-3"><h4>Enlaces y movimientos recientes</h4><div class="scroll"><table class="data-table"><thead><tr><th>Referencia</th><th>Importe</th><th>Estado</th><th>Creado</th><th>Enlace</th><th>Comprobante</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
  $('#bgRefresh').onclick=()=>load(agreementNo);
  $('#bgCreateLink').onsubmit=async e=>{
   e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
   try{
    const r=await api('/business/gateway/intents',{method:'POST',body:JSON.stringify({accountId:d.account.account_id,agreementNo:d.contract.merchantKey,amount:form.elements.amount.value})});
    const node=$('#bgNewLink');node.innerHTML='<div class="panel"><strong>Nuevo enlace de pago</strong><p>$'+Number(r.amount).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN · vence '+esc(new Date(r.expiresAt).toLocaleString('es-MX'))+'</p><label>URL completa<input class="full-row" readonly value="'+esc(r.checkoutUrl)+'"></label><a class="primary" target="_blank" rel="noopener noreferrer" href="'+esc(r.checkoutUrl)+'">Abrir enlace</a><div id="bgQr" class="qr-preview mt-3"></div></div>';
    try{const qr=await import('https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm');const img=document.createElement('img');img.alt='Código QR del enlace de pago';img.width=220;img.height=220;img.src=await qr.toDataURL(r.checkoutUrl,{width:440,margin:3});$('#bgQr').replaceChildren(img);}catch{$('#bgQr').textContent='El enlace está listo; el QR no pudo generarse en este navegador.';}
    await load(agreementNo);
   }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
  };
 }
 function syncTab(){
  const kind=$('#profileKind')?.textContent||'';
  const tab=$('#businessGatewayTab');
  if(tab)tab.hidden=!kind.includes('Business');
 }
 function init(){
  const profile=$('#profileKind'),tab=$('#businessGatewayTab');
  if(profile){new MutationObserver(syncTab).observe(profile,{childList:true,subtree:true,characterData:true});}
  syncTab();
  tab?.addEventListener('click',()=>setTimeout(()=>load(agreementNo),0));
  if(tab){const observer=new MutationObserver(()=>{if(!tab.hidden&&$('#businessGatewayPanel')&&!$('#businessGatewayPanel').hidden)load(agreementNo);});observer.observe($('#businessGatewayPanel'),{attributes:true,attributeFilter:['hidden']});}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();+Number(x.amount||0).toLocaleString('es-MX',{minimumFractionDigits:2})+'</td><td>'+esc(new Date(x.created_at).toLocaleString('es-MX'))+'</td></tr>').join('')||'<tr><td colspan="5">Todavía no hay movimientos registrados.</td></tr>';
  $('#businessGatewayContent').innerHTML='<div class="profile-summary"><div><small>Ingresos brutos cobrados</small><strong>$'+Number(d.collected||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Saldo de la cuenta</small><strong>$'+Number(d.balance||0).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN</strong></div><div><small>Pagos confirmados</small><strong>'+Number(d.paidCount||0)+'</strong></div></div><div class="panel mt-3"><div class="section-head"><div><span class="eyebrow dark">CONVENIO '+esc(d.contract?.merchantKey||'')+'</span><h4>'+esc(d.contract?.displayName||'Pasarela empresarial Aurora')+'</h4></div><button class="subtle" id="bgRefresh">Actualizar</button></div><form id="bgCreateLink" class="two-col"><label>Importe a cobrar (MXN)<input name="amount" type="number" min="0.01" step="0.01" required></label><div class="flex items-end"><button class="primary">Generar nuevo enlace</button></div></form><div id="bgNewLink" class="mt-3"></div></div><div class="panel mt-3"><h4>Ingresos por mes</h4><div class="business-chart">'+bars+'</div></div><div class="panel mt-3"><h4>Enlaces y movimientos recientes</h4><div class="scroll"><table class="data-table"><thead><tr><th>Referencia</th><th>Importe</th><th>Estado</th><th>Creado</th><th>Enlace</th><th>Comprobante</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
  $('#bgRefresh').onclick=()=>load(agreementNo);
  $('#bgCreateLink').onsubmit=async e=>{
   e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;
   try{
    const r=await api('/business/gateway/intents',{method:'POST',body:JSON.stringify({accountId:d.account.account_id,agreementNo:d.contract.merchantKey,amount:form.elements.amount.value})});
    const node=$('#bgNewLink');node.innerHTML='<div class="panel"><strong>Nuevo enlace de pago</strong><p>$'+Number(r.amount).toLocaleString('es-MX',{minimumFractionDigits:2})+' MXN · vence '+esc(new Date(r.expiresAt).toLocaleString('es-MX'))+'</p><label>URL completa<input class="full-row" readonly value="'+esc(r.checkoutUrl)+'"></label><a class="primary" target="_blank" rel="noopener noreferrer" href="'+esc(r.checkoutUrl)+'">Abrir enlace</a><div id="bgQr" class="qr-preview mt-3"></div></div>';
    try{const qr=await import('https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm');const img=document.createElement('img');img.alt='Código QR del enlace de pago';img.width=220;img.height=220;img.src=await qr.toDataURL(r.checkoutUrl,{width:440,margin:3});$('#bgQr').replaceChildren(img);}catch{$('#bgQr').textContent='El enlace está listo; el QR no pudo generarse en este navegador.';}
    await load(agreementNo);
   }catch(ex){notify(ex.message);}finally{btn.disabled=false;}
  };
 }
 function syncTab(){
  const kind=$('#profileKind')?.textContent||'';
  const tab=$('#businessGatewayTab');
  if(tab)tab.hidden=!kind.includes('Business');
 }
 function init(){
  const profile=$('#profileKind'),tab=$('#businessGatewayTab');
  if(profile){new MutationObserver(syncTab).observe(profile,{childList:true,subtree:true,characterData:true});}
  syncTab();
  tab?.addEventListener('click',()=>setTimeout(()=>load(agreementNo),0));
  if(tab){const observer=new MutationObserver(()=>{if(!tab.hidden&&$('#businessGatewayPanel')&&!$('#businessGatewayPanel').hidden)load(agreementNo);});observer.observe($('#businessGatewayPanel'),{attributes:true,attributeFilter:['hidden']});}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();