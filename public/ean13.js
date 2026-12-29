const LEFT=[
'0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const LEFT_G=[
'0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const RIGHT=[
'1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
const PARITY=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function ean13Value(value){
 const digits=String(value??'').replace(/\s/g,'');
 if(!/^\d{12}$/.test(digits))throw new Error('El número de cliente debe tener exactamente 12 dígitos para EAN-13');
 const sum=[...digits].reduce((n,d,i)=>n+Number(d)*(i%2===0?1:3),0);
 return digits+String((10-sum%10)%10);
}
export function ean13Svg(value,{height=58,moduleWidth=1.5,quiet=11}={}){
 const full=ean13Value(value),first=Number(full[0]);let bits='101';
 for(let i=1;i<=6;i++)bits+=(PARITY[first][i-1]==='L'?LEFT:LEFT_G)[Number(full[i])];
 bits+='01010';
 for(let i=7;i<=12;i++)bits+=RIGHT[Number(full[i])];
 bits+='101';
 const total=bits.length+quiet*2;let bars='';
 for(let i=0;i<bits.length;i++)if(bits[i]==='1'){
  const guard=i<3||i>=45&&i<50||i>=92;
  bars+='<rect x="'+(quiet+i)+'" y="0" width="1" height="'+(guard?height:height-7)+'"/>';
 }
 const label=full[0]+' '+full.slice(1,7)+' '+full.slice(7);
 return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Código EAN-13 '+esc(full)+'" viewBox="0 0 '+total+' '+(height+15)+'" width="'+(total*moduleWidth)+'" height="'+(height+15)+'" shape-rendering="crispEdges"><rect width="'+total+'" height="'+(height+15)+'" fill="#fff"/><g fill="#111827">'+bars+'</g><text x="'+(total/2)+'" y="'+(height+12)+'" font-family="monospace" font-size="9" text-anchor="middle" fill="#111827">'+esc(label)+'</text></svg>';
}
