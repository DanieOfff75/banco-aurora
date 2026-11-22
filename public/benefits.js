/* Aurora optional card tier and yield UI: all values verified by the server. */
const $=s=>document.querySelector(s);
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function request(path,options={}){
 const response=await fetch('/api'+path,{credentials:'same-origin',headers:{'Content-Type':'application/json'},...options});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||'Error de consulta');
 return data;
}
function say(text){
 const node=$('#toast');if(node){node.textContent=text;node.classList.add('show');
  setTimeout(()=>node.classList.remove('show'),5500);}
}
const yieldButton=$('#claimYield');
if(yieldButton)yieldButton.addEventListener('click',async()=>{
 yieldButton.disabled=true;
 try{
  const accounts=await request('/accounts');
  const account=accounts.find(a=>a.status==='active');
  if(!account)throw new Error('No tienes cuentas activas');
  const result=await request('/yields/claim',{method:'POST',body:JSON.stringify({accountId:account.id})});
  say(result.repeat?'Rendimiento del día ya aplicado':'Rendimiento virtual acreditado: $'+result.reward+' MXN');
  const refresh=$('#reloadCustomer');if(refresh)refresh.click();
 }catch(e){say(e.message);}
 finally{yieldButton.disabled=false;}
});
const staffInput=$('#issueCardForm')?.elements?.accountNo;
if(staffInput){
 let pending;
 staffInput.addEventListener('input',()=>{
  clearTimeout(pending);
  const account=staffInput.value.trim();
  const guide=$('#staffCardEligibility');
  if(!/^[0-9]{12,18}$/.test(account)){guide.textContent='Introduce una cuenta para consultar la elegibilidad';return;}
  pending=setTimeout(async()=>{
   try{
    const data=await request('/staff/card-eligibility?accountNo='+encodeURIComponent(account));
    if(staffInput.value.trim()!==account)return;
    guide.innerHTML='<p class="small-muted">Score virtual: '+escape(data.score)+' · '+escape(data.kind)+'</p>'+
      (data.products||[]).map(p=>'<div class="tier-line"><strong>'+escape(p.name)+'</strong><span>'+
      (p.eligible?'✓ Disponible':'No elegible: '+escape((p.reasons||[]).join('; ')))+'</span></div>').join('');
    const select=$('#staffCardProduct');
    select.innerHTML=(data.products||[]).map(p=>'<option value="'+escape(p.code)+'"'+(p.eligible?'':' disabled')+'>'+
      escape(p.name)+'</option>').join('');
   }catch(e){guide.textContent=e.message;}
  },300);
 });
}
