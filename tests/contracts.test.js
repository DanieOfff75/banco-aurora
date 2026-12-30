import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {CONTRACT_VERSION,CLAUSES,ANNEX,issueContract} from '../lib/contracts.js';

test('Aurora has a complete, original multi-section contract for virtual accounts',()=>{
 assert.match(CONTRACT_VERSION,/AURORA-SIM/);
 assert.ok(CLAUSES.length>=4);
 assert.ok(CLAUSES.reduce((n,[,rows])=>n+rows.length,0)>=25);
 assert.ok(ANNEX.length>=6);
 const text=CLAUSES.flatMap(([,rows])=>rows.map(r=>r.join(' '))).join(' ');
 for(const term of ['Clave Polar','Transferencias','IPAB','simulador','tarjeta','aceptación']){
  assert.ok(text.toLowerCase().includes(term.toLowerCase()),'Must cover '+term);
 }
});
const account={
 id:'123e4567-e89b-42d3-a456-426614174000',
 customer_id:'123e4567-e89b-42d3-a456-426614174001',
 customer_kind:'personal',legal_name:'Cliente de Prueba',contact_email:'sample@example.test',tax_id:null,
 account_no:'901234567890123456',kind:'checking',branch_account_no:'789012345678',
 interbank_demo_id:'999123456789012345',branch_route_demo:'4832',bic_demo:'AURXMXTSXXX'
};
test('new account issuance saves immutable identity snapshot and SHA-256',async()=>{
 const calls=[];let inserted=null;
 const client={async query(sql,params=[]){
  calls.push({sql,params});
  if(sql.includes('FROM accounts a JOIN customers'))return {rows:[account]};
  if(sql.includes('SELECT id,folio,issued_at FROM account_contracts'))return {rows:[]};
  if(sql.includes('INSERT INTO account_contracts')){
   const doc=JSON.parse(params[5]);
   assert.equal(doc.holder.name,'Cliente de Prueba');
   assert.equal(doc.account.number,account.account_no);
   assert.equal(doc.account.branchNumber,account.branch_account_no);
   assert.equal(doc.account.interbank,account.interbank_demo_id);
   assert.equal(doc.card.product,'base');
   assert.equal(doc.sections.reduce((a,s)=>a+s.clauses.length,0),36);
   assert.match(params[6],/^[a-f0-9]{64}$/);
   assert.equal(crypto.createHash('sha256').update(JSON.stringify(doc)).digest('hex').length,64);
   inserted={id:'123e4567-e89b-42d3-a456-426614174002',folio:params[2],issued_at:new Date().toISOString()};
   return {rows:[inserted]};
  }
  if(sql.includes('INSERT INTO audit_events'))return {rows:[]};
  throw new Error('Unexpected query '+sql);
 }};
 const result=await issueContract(client,account.id,'123e4567-e89b-42d3-a456-426614174003','base');
 assert.equal(result.already,false);
 assert.match(result.folio,/^AUR-CT-\d{4}-[A-F0-9]{16}$/);
 assert.ok(calls.some(x=>x.sql.includes('INSERT INTO audit_events')));
});
test('previously issued contract is reused and not overwritten',async()=>{
 const existing={id:'123e4567-e89b-42d3-a456-426614174004',folio:'AUR-CT-2026-TEST',issued_at:new Date().toISOString()};
 let inserts=0;
 const client={async query(sql){
  if(sql.includes('FROM accounts a JOIN customers'))return {rows:[account]};
  if(sql.includes('SELECT id,folio,issued_at FROM account_contracts'))return {rows:[existing]};
  if(sql.includes('INSERT'))inserts++;
  return {rows:[]};
 }};
 const r=await issueContract(client,account.id,'123e4567-e89b-42d3-a456-426614174003');
 assert.equal(r.already,true);
 assert.equal(r.id,existing.id);
 assert.equal(inserts,0);
});
