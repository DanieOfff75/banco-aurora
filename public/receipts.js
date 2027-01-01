/* Banco Aurora: comprobantes diferenciados, siempre consultados a la API.
 * Depósitos: ticket térmico de 80 mm.
 * Transferencias: constancia digital con identidad boreal de Banco Aurora.
 */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtMoney=v=>Number(v).toLocaleString('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:2});
const fmtDate=v=>new Date(v).toLocaleString('es-MX',{dateStyle:'long',timeStyle:'short'});
const labels={deposit:'Depósito en ventanilla',internal:'Transferencia entre cuentas',external:'Transferencia externa virtual'};
let current=null;
const $=s=>document.querySelector(s);
function dataRows(r){return [
 ['Fecha y hora',fmtDate(r.createdAt)],
 ['Tipo de movimiento',labels[r.operationType]||'Operación bancaria virtual'],
 ['Importe',fmtMoney(r.amount)],
 ['Estado','Confirmada'],
 ['Descripción',r.description||'—'],
 ['Destino',r.destination||'Cuenta Aurora'],
 ['Referencia',r.reference]
];}
const rowHtml=(rows)=>rows.map(([l,v])=>`<div class="receipt-datarow"><span>${esc(l)}</span><strong>${esc(v)}</strong></div>`).join('');
function printHtml(r){
 const isDeposit=r.operationType==='deposit';
 const title=isDeposit?'TICKET DE DEPÓSITO':'COMPROBANTE DE TRANSFERENCIA';
 const styles=isDeposit?`
 @page{size:80mm auto;margin:5mm}
 body{font:12px Arial,sans-serif;color:#1c343d;margin:0;background:#fff}
 main{width:100%;max-width:75mm;margin:auto;padding:10px 5px}
 .head{text-align:center;border-bottom:1px dashed #888;padding-bottom:15px}
 .brand{font-size:20px;letter-spacing:.1em;font-weight:900}
 h1{text-align:center;font-size:14px;margin:18px 0 4px}
 h2{text-align:center;font-size:27px;margin:7px 0 16px}
 .line{display:flex;justify-content:space-between;align-items:start;gap:8px;padding:9px 0;border-bottom:1px dashed #ccc}
 .line span{color:#647079}.line b{text-align:right;overflow-wrap:anywhere}
 footer{text-align:center;font-size:10px;margin-top:20px;color:#657780}
 `:`
 @page{size:A4;margin:14mm}
 body{font:14px Arial,sans-serif;color:#1b3644;background:#f4f7fb;margin:0}
 main{max-width:700px;margin:20px auto;border-radius:17px;background:#fff;overflow:hidden;box-shadow:0 8px 35px #0d284a1b}
 .head{background:linear-gradient(110deg,#0c223a,#175f60,#3b4279);color:white;padding:35px 40px}
 .brand{font-weight:800;letter-spacing:.19em;font-size:23px}
 h1{font-size:26px;letter-spacing:-.04em;margin:36px 40px 10px}
 h2{font-size:44px;color:#165f5d;margin:0 40px 25px}
 .content{padding:0 40px 34px}.receipt-table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0}.receipt-table th,.receipt-table td{padding:13px 15px;border:1px solid #dce5e9;vertical-align:middle;text-align:center;overflow-wrap:anywhere}.receipt-table th{width:35%;background:#f0f4f5;color:#526b78;font-size:11px;font-weight:700;letter-spacing:.04em}.receipt-table td{color:#1b3644;font-size:12px;font-weight:600}.line{padding:15px 0;border-bottom:1px solid #e2ecf0;display:flex;justify-content:space-between;gap:18px}
 .line span{color:#6d808f}.line b{text-align:right;overflow-wrap:anywhere}
 footer{padding:25px 40px;background:#f5f8fb;color:#617889;font-size:12px;text-align:center}
 @media print{body{background:white}main{box-shadow:none;margin:0;max-width:none}}
 `;
 return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>Aurora - ${esc(title)} - ${esc(r.reference)}</title><style>*{box-sizing:border-box}${styles}
 .sim{font-size:10px;opacity:.7;margin-top:9px}.ref{font:700 10px monospace;overflow-wrap:anywhere;margin-top:15px}
 button{display:block;margin:20px auto;padding:12px 20px;border:0;background:#143b47;color:#fff;border-radius:8px}
 @media print{button{display:none}}
 </style></head><body><main><div class="head"><div class="brand">✦ BANCO AURORA</div>
 <div class="sim">OPERACIONES VIRTUALES · ENTORNO DE SIMULACIÓN</div></div>
 <h1>✓ ${esc(title)} EXITOSO</h1><h2>${esc(fmtMoney(r.amount))}</h2>
 <div class="content"><table class="receipt-table"><tbody>${dataRows(r).filter(x=>x[0]!=='Importe').map(([l,v])=>`<tr><th scope="row">${esc(l)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>
 <footer>Conserva tu referencia para consultas posteriores.<div class="ref">${esc(r.reference)}</div>
 <p>No representa movimiento de fondos reales ni operación SPEI.</p></footer></main>
 <button onclick="window.print()">Imprimir / Guardar como PDF</button></body></html>`;
}
function downloadJpg(r,notify){
 const deposit=r.operationType==='deposit';
 const w=deposit?410:900,h=deposit?800:1050,scale=2;
 const canvas=document.createElement('canvas');canvas.width=w*scale;canvas.height=h*scale;
 const c=canvas.getContext('2d');if(!c){notify('No se pudo crear la imagen');return;}
 c.scale(scale,scale);c.fillStyle='#fff';c.fillRect(0,0,w,h);
 const rows=dataRows(r).filter(x=>x[0]!=='Importe');
 if(!deposit){
  const grad=c.createLinearGradient(0,0,w,270);grad.addColorStop(0,'#0c2745');grad.addColorStop(.58,'#1b7470');grad.addColorStop(1,'#4b4985');
  c.fillStyle=grad;c.fillRect(0,0,w,265);
  c.fillStyle='#ecfef4';c.textAlign='left';c.font='bold 35px Arial';c.fillText('✦ BANCO AURORA',55,93);
  c.font='15px Arial';c.fillText('BANCA DIGITAL  •  COMPROBANTE DE TRANSFERENCIA',55,143);
  c.fillStyle='#183b4a';c.font='bold 29px Arial';c.fillText('✓ Transferencia exitosa',55,330);
  c.fillStyle='#125c5a';c.font='bold 58px Arial';c.fillText(fmtMoney(r.amount),55,425);
  let y=497;
  for(const [label,value] of rows){
   c.fillStyle='#697f8c';c.font='18px Arial';c.fillText(String(label),55,y);
   c.fillStyle='#1d3b49';c.font='bold 18px Arial';
   const v=String(value); const maxWidth=800;
   if(c.measureText(v).width>maxWidth){c.font='bold 14px monospace';}
   c.fillText(v,55,y+32,maxWidth);
   c.strokeStyle='#e3eaee';c.beginPath();c.moveTo(55,y+49);c.lineTo(845,y+49);c.stroke();
   y+=68;
  }
  c.fillStyle='#f1f6f8';c.fillRect(0,950,w,100);c.textAlign='center';c.fillStyle='#536b79';c.font='14px Arial';c.fillText('Banco Aurora · comprobante exclusivamente virtual',w/2,1002);
 }else{
  c.textAlign='center';c.fillStyle='#143a46';c.font='bold 24px Arial';c.fillText('✦ BANCO AURORA',w/2,55);
  c.font='12px Arial';c.fillText('TICKET DE VENTANILLA',w/2,80);
  c.strokeStyle='#92a4a9';c.setLineDash([4,5]);c.beginPath();c.moveTo(20,100);c.lineTo(w-20,100);c.stroke();c.setLineDash([]);
  c.fillStyle='#195d50';c.font='bold 18px Arial';c.fillText('✓ DEPÓSITO EXITOSO',w/2,141);
  c.fillStyle='#143744';c.font='bold 33px Arial';c.fillText(fmtMoney(r.amount),w/2,192);
  let y=238;c.textAlign='left';
  for(const [label,value] of rows){
   c.fillStyle='#71858b';c.font='12px Arial';c.fillText(label,25,y);
   c.fillStyle='#1a3945';c.font='bold 12px Arial';const v=String(value);
   if(c.measureText(v).width>360)c.font='10px monospace';
   c.fillText(v,25,y+20,360);y+=70;
  }
  c.textAlign='center';c.fillStyle='#6b7f86';c.font='12px Arial';c.fillText('Operación virtual, sin fondos reales',w/2,h-34);
 }
 const link=document.createElement('a');link.download='Aurora-'+r.reference+'.jpg';
 link.href=canvas.toDataURL('image/jpeg',0.95);link.click();
}
export function configureReceipts(api,notify){
 const overlay=$('#bankReceiptOverlay');
 const close=()=>{overlay.hidden=true;document.body.classList.remove('receipt-open');};
 $('#receiptClose').onclick=close;
 overlay.onclick=e=>{if(e.target===overlay)close();};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden)close();});
 async function open(reference){
  if(!/^AU-[a-f0-9]{32}$/i.test(String(reference||'')))throw Error('Referencia inválida');
  const r=await api('/receipts/'+encodeURIComponent(reference));
  if(r.status!=='confirmed')throw Error('El comprobante todavía no está confirmado');
  current=r;
  const deposit=r.operationType==='deposit';
  const ticket=$('#receiptTicket');
  ticket.classList.toggle('transfer-proof',!deposit);
  ticket.classList.toggle('deposit-ticket',deposit);
  ticket.replaceChildren();
  const status=document.createElement('div');status.className='proof-status';status.textContent=deposit?'✓ DEPÓSITO EXITOSO':'✓ TRANSFERENCIA EXITOSA';
  const brand=document.createElement('div');brand.className='proof-brand';brand.textContent='✦ BANCO AURORA';
  const info=document.createElement('div');info.className='proof-category';info.textContent=deposit?'COMPROBANTE DE VENTANILLA':'COMPROBANTE DIGITAL DE TRANSFERENCIA';
  const hero=document.createElement('div');hero.className='proof-hero';hero.textContent=fmtMoney(r.amount);
  const rows=document.createElement('div');rows.className='proof-rows';
  const table=document.createElement('table');table.className='proof-table';
  const body=document.createElement('tbody');
  for(const [label,value] of dataRows(r).filter(x=>x[0]!=='Importe')){
   const item=document.createElement('tr');
   const a=document.createElement('th'),b=document.createElement('td');a.scope='row';a.textContent=label;b.textContent=String(value||'—');item.append(a,b);body.append(item);
  }
  table.append(body);rows.append(table);
  const foot=document.createElement('div');foot.className='proof-footer';
  foot.textContent='Conserva este comprobante para futuras consultas. Simulación financiera: no representa fondos reales.';
  ticket.append(brand,info,status,hero,rows,foot);
  overlay.hidden=false;document.body.classList.add('receipt-open');overlay.scrollTop=0;$('#receiptClose').focus();
  return r;
 }
 $('#receiptPdf').onclick=()=>{
  if(!current)return;
  const w=window.open('','_blank');if(!w){notify('Activa las ventanas emergentes para imprimir o guardar PDF');return;}
  w.document.open();w.document.write(printHtml(current));w.document.close();w.focus();w.setTimeout(()=>w.print(),400);
 };
 $('#receiptPng').onclick=()=>{if(current)downloadJpg(current,notify);};
 return {open};
}
