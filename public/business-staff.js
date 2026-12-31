(()=>{
 const $=s=>document.querySelector(s);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 async function api(path,body){const r=await fetch('/api'+path,{credentials:'same-origin',headers:{'Content-Type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'No se pudo completar la solicitud.');return d;}
 function toast(message){const t=$('#toast');if(t){t.textContent=message;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),4500);}else alert(message);}
 async function load(){
  const root=$('#merchantServiceRequests');if(!root)return;root.textContent='Consultando solicitudes…';
  try{
   const rows=await api('/staff/merchant-service-requests');
   if(!rows.length){root.textContent='No hay solicitudes pendientes de revisión.';return;}
   root.innerHTML=rows.map(r=>'<article class="history-item"><strong>'+esc(r.legal_name)+' · '+esc(r.customer_no)+'</strong><p><b>Origen:</b> '+esc(r.request_source==='branch'?'Iniciada en sucursal':'Aplicación Business')+' · <b>Cuenta beneficiaria:</b> '+esc(r.branch_account_no)+' </p><p>'+esc(r.business_activity)+' · '+esc(r.expected_monthly_transactions)+' operaciones/mes · Volumen $'+esc(r.estimated_monthly_volume)+' MXN · Ticket $'+esc(r.average_ticket)+' MXN</p><p class="small-muted">'+esc(r.business_description)+'</p><form class="merchant-review-form two-col" data-id="'+esc(r.id)+'"><label>Número de convenio<input name="merchantKey" required pattern="[A-Z0-9_-]{4,50}" value="AUR-BUS-'+esc(String(r.customer_no||'').slice(-6))+'"></label><label>Nombre comercial<input name="displayName" required minlength="8" maxlength="160" value="'+esc(r.legal_name)+'"></label><label>Representante legal que firma<input name="signedBy" required minlength="5" maxlength="160" placeholder="Nombre completo"></label><label>Cargo del representante<input name="signerPosition" required minlength="2" maxlength="120" placeholder="Representante legal / apoderado"></label><label>Nota de sucursal<input name="note" maxlength="1000"></label><div class="full-row merchant-contract-terms"><b>Resumen de cláusulas a revisar presencialmente</b><ul><li>Servicio de cobro digital mediante enlaces temporales y QR.</li><li>Los pagos autorizados se abonan a la cuenta empresarial vinculada al convenio.</li><li>El comercio responde por la legitimidad, importes y atención de sus cobros.</li><li>Comisiones, límites, liquidación y contracargos se establecen en las condiciones particulares entregadas en sucursal.</li><li>La pasarela y el convenio pertenecen a Banco Aurora; los socios comerciales no administran la operación.</li></ul><label class="merchant-terms-accept"><input type="checkbox" name="acceptedTerms" required> Confirmo que el representante revisó las cláusulas, recibió las condiciones particulares y firmó presencialmente el convenio con Banco Aurora.</label></div><label>Código de autenticador de sucursal<input name="code" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6"></label><button class="primary" type="submit">Registrar convenio firmado y activar pasarela</button><button class="danger" type="button" data-reject>Rechazar</button></form></article>').join('');
   root.querySelectorAll('.merchant-review-form').forEach(form=>{
    form.addEventListener('submit',async e=>{e.preventDefault();const btn=form.querySelector('button[type="submit"]');btn.disabled=true;try{const body=Object.fromEntries(new FormData(form));body.acceptedTerms=!!form.elements.acceptedTerms.checked;body.decision='approve';const out=await api('/staff/merchant-service-requests/'+encodeURIComponent(form.dataset.id)+'/resolve',body);const key=document.createElement('div');key.className='credential-result';key.textContent='Clave API (solo se muestra una vez): '+out.apiKey;form.closest('article').replaceChildren(key);}catch(ex){toast(ex.message);}finally{btn.disabled=false;}});
    form.querySelector('[data-reject]').addEventListener('click',async()=>{const note=form.elements.note.value.trim(),code=form.elements.code.value.trim();if(note.length<8||!code){toast('Escribe el motivo del rechazo y el código del autenticador.');return;}if(!confirm('¿Rechazar esta solicitud?'))return;try{await api('/staff/merchant-service-requests/'+encodeURIComponent(form.dataset.id)+'/resolve',{decision:'reject',note,code});toast('Solicitud rechazada.');await load();}catch(ex){toast(ex.message);}});
   });
  }catch(e){root.textContent='No se pudieron cargar las solicitudes: '+e.message;}
 }
 const branchForm=$('#branchMerchantRequestForm');
 branchForm?.addEventListener('submit',async e=>{
  e.preventDefault();const button=branchForm.querySelector('button[type="submit"]'),status=$('#branchMerchantRequestStatus');
  button.disabled=true;status.textContent='Registrando solicitud…';
  try{const body=Object.fromEntries(new FormData(branchForm));await api('/staff/merchant-service-requests',body);status.textContent='Solicitud registrada y vinculada a la cuenta empresarial. Ya aparece en el seguimiento de sucursal.';branchForm.reset();await load();}
  catch(ex){status.textContent=ex.message;}
  finally{button.disabled=false;}
 });
 const tab=$('.staff-tab[data-staff-section="merchants"]');
 tab?.addEventListener('click',()=>setTimeout(load,0));
 $('#reloadMerchantRequests')?.addEventListener('click',load);
})();