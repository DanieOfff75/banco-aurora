import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const source=fs.readFileSync(path.resolve(import.meta.dirname,'../server.js'),'utf8');
const start=source.indexOf("office.pdf");
const routeStart=source.lastIndexOf("app.get(",start);
const routeEnd=source.indexOf("app.post(",start+10);
const route=source.slice(routeStart,routeEnd);
test('el oficio de recuperación usa dos páginas controladas y sin saltos automáticos',()=>{
 assert.ok(routeStart>=0&&routeEnd>routeStart);
 assert.match(route,/new PDFDocument\(\{size:'A4',margin:0/);
 assert.equal((route.match(/doc\.addPage\(/g)||[]).length,1);
 assert.match(route,/function fit\(/);
 assert.match(route,/function footer\(/);
 assert.match(route,/signatures\(766/);
 assert.doesNotMatch(route,/moveDown\(/);
});
test('el oficio conserva identidad, motivo, medidas de seguridad y revisión',()=>{
 for(const term of ['Nombre completo','Correo registrado','Cuenta asociada','Motivo de la solicitud','MEDIDA DE SEGURIDAD','Lista de verificación documental','Resultado de la revisión','Registro electrónico y custodia']){
  assert.ok(route.includes(term),'Falta sección: '+term);
 }
});
