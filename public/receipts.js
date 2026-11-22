/* Banco Aurora · Comprobantes de operaciones.
 * Solo recibe detalles confirmados por la API del propio banco.
 * La exportación PDF utiliza la opción de impresión del dispositivo.
 */
const E=(s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const typeLabel={deposit:'Depósito en ventanilla',internal:'Transferencia entre cuentas',external:'Transferencia externa virtual'};
const toMXN=v=>Number(v).toLocaleString('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:2,maximumFractionDigits:2});
const toDate=v=>new Date(v).toLocaleString('es-MX',{dateStyle:'long',timeStyle:'short'});
let active=null;
function fieldsFor(r){
 return [
 ['Tipo de operación',typeLabel[r.operationType]||'Movimiento'],
 ['Fecha y hora',toDate(r.createdAt)],
 ['Moneda',r.currency||'MXN'],
 ['Estado',r.status==='confirmed'?'CONFIRMADA':String(r.status||'')],
 ['Concepto',r.description||'—'],
 ['Destino',r.destination||'Cuenta Aurora'],
 ['Referencia',r.reference]
 ];
}
function $ (s){return document.querySelector(s)}
export function configureReceipts(api,notify){
 const overlay=$('#bankReceiptOverlay');
 const close=()=>{overlay.hidden=true;document.body.classList.remove('receipt-open');};
 $('#receiptClose').onclick=close;
 overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden)close();});
 async function open(reference){
  if(!/^AU-[a-f0-9]{32}$/i.test(String(reference||'')))throw Error('Referencia inválida');
  const r=await api('/receipts/'+encodeURIComponent(reference));
  if(r.status!=='confirmed')throw Error('La operación no está confirmada');
  active=r;
  $('#receiptAmount').textContent=toMXN(r.amount);
  $('#receiptCode').textContent=r.reference;
  $('#receiptFields').replaceChildren();
  for(const [label,value] of fieldsFor(r)){
   const row=document.createElement('div');row.className='ticket-row';
   const l=document.createElement('span'),v=document.createElement('strong');
   l.textContent=label;v.textContent=String(value||'—');row.append(l,v);
   $('#receiptFields').append(row);
  }
  overlay.hidden=false;document.body.classList.add('receipt-open');
  overlay.scrollTop=0;$('#receiptClose').focus();
  return r;
 }
 $('#receiptPdf').onclick=()=>{
  if(!active)return;
  const rows=fieldsFor(active).map(([label,value])=>`<div class="row"><span>${E(label)}</span><b>${E(value)}</b></div>`).join('');
  const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Comprobante Aurora ${E(active.reference)}</title><style>
  @page{size:80mm auto;margin:5mm}*{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#172f38;margin:0}
  main{max-width:350px;margin:auto;padding:12px}.brand{text-align:center;font-weight:800;font-size:18px;letter-spacing:.14em}
  .sub{text-align:center;font-size:10px;color:#60737a;margin:10px 0 18px}.rule{border-top:1px dashed #8da0a5;margin:15px 0}
  h1{text-align:center;font-size:13px}h2{text-align:center;font-size:28px}.row{display:flex;justify-content:space-between;gap:12px;font-size:11px;padding:8px 0;border-bottom:1px solid #e8ebed}
  .row span{color:#66777a}.row b{text-align:right;overflow-wrap:anywhere}.ref{text-align:center;font:700 10px monospace;overflow-wrap:anywhere}
  .foot{text-align:center;font-size:10px;line-height:1.5;color:#5c6870}button{display:block;margin:15px auto;padding:12px}
  @media print{button{display:none}main{padding:0}}
  </style></head><body><main><div class="brand">✦ BANCO AURORA</div><div class="sub">Comprobante de movimiento · Banca virtual</div>
  <div class="rule"></div><h1>✓ OPERACIÓN EXITOSA</h1><h2>${E(toMXN(active.amount))}</h2>${rows}
  <div class="rule"></div><p class="ref">${E(active.reference)}</p>
  <p class="foot">Conserva tu referencia para consultas posteriores.<br>Operación del entorno cerrado: no representa transferencia de fondos reales.</p>
  <button onclick="window.print()">Imprimir / Guardar PDF</button></main></body></html>`;
  const w=window.open('','_blank');
  if(!w){notify('Permite ventanas emergentes para guardar el comprobante en PDF.');return;}
  w.document.open();w.document.write(html);w.document.close();w.focus();
  w.setTimeout(()=>w.print(),450);
 };
 $('#receiptPng').onclick=()=>{
  if(!active)return;
  const scale=2,w=390,rows=fieldsFor(active),h=275+rows.length*52+116;
  const canvas=document.createElement('canvas');canvas.width=w*scale;canvas.height=h*scale;
  const c=canvas.getContext('2d');if(!c){notify('No se pudo crear la imagen.');return;}
  c.scale(scale,scale);c.fillStyle='#fff';c.fillRect(0,0,w,h);
  c.fillStyle='#143843';c.font='bold 21px Arial';c.textAlign='center';c.fillText('✦ BANCO AURORA',w/2,47);
  c.font='12px Arial';c.fillStyle='#60777a';c.fillText('Comprobante de movimiento · Banca virtual',w/2,70);
  c.strokeStyle='#95abb2';c.setLineDash([5,5]);c.beginPath();c.moveTo(24,94);c.lineTo(w-24,94);c.stroke();c.setLineDash([]);
  c.fillStyle='#277367';c.font='bold 16px Arial';c.fillText('✓ OPERACIÓN EXITOSA',w/2,130);
  c.fillStyle='#153944';c.font='bold 33px Arial';c.fillText(toMXN(active.amount),w/2,180);
  c.textAlign='left';let y=222;
  for(const [label,value] of rows){
   c.fillStyle='#697e84';c.font='11px Arial';c.fillText(label,24,y);
   c.fillStyle='#1a3540';c.font='bold 11px Arial';const v=String(value||'—');
   const maxWidth=w-48;
   if(c.measureText(v).width>maxWidth){
    // Keep the full identifier readable by splitting in two short lines.
    const midpoint=Math.ceil(v.length/2);c.fillText(v.slice(0,midpoint),24,y+17);c.fillText(v.slice(midpoint),24,y+32);
   }else c.fillText(v,24,y+18);
   y+=52;
  }
  c.strokeStyle='#dce5e6';c.beginPath();c.moveTo(24,y);c.lineTo(w-24,y);c.stroke();
  c.textAlign='center';c.fillStyle='#57767b';c.font='10px Arial';
  c.fillText('Banco Aurora · comprobante virtual',w/2,y+31);
  c.fillText('No representa fondos reales ni operaciones SPEI',w/2,y+47);
  const a=document.createElement('a');a.download='Aurora-'+active.reference+'.jpg';a.href=canvas.toDataURL('image/jpeg',0.96);a.click();
 };
 return {open};
}
