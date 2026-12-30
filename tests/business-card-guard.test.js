import test from 'node:test';
import assert from 'node:assert/strict';
import {eligibility,issueCard} from '../lib/products.js';

test('Business account cannot receive any card through the issuance service', async()=>{
  const calls=[];
  const client={query:async(sql)=>{
    calls.push(sql);
    if(sql.includes('FROM accounts a JOIN customers c'))
      return {rows:[{id:'account-1',customer_id:'customer-1',kind:'business',status:'active',
        customer_created_at:new Date().toISOString(),customer_kind:'business',
        balance_cents:'0',ops:0,last_activity:null}]};
    if(sql.includes('FROM credit_installments'))
      return {rows:[{on_time:0,late_paid:0,overdue:0}]};
    if(sql.includes('FROM credit_card_statements'))
      return {rows:[{late:0}]};
    if(sql.includes('FROM card_products'))
      return {rows:[]};
    throw new Error('Unexpected query in business card guard test');
  }};
  await assert.rejects(
    issueCard(client,{accountId:'account-1',productCode:'base',actorId:'staff-1'}),
    /Business no admiten tarjetas de ningún tipo/
  );
  assert.equal(calls.some(sql=>sql.includes('INSERT INTO virtual_cards')),false);
});

test('Business eligibility exposes no card products and uses the Business score model',async()=>{
  const calls=[];
  const client={query:async(sql)=>{
    calls.push(sql);
    if(sql.includes('FROM accounts a JOIN customers c'))
      return {rows:[{id:'account-1',customer_id:'customer-1',kind:'business',status:'active',
        customer_created_at:new Date().toISOString(),customer_kind:'business',
        balance_cents:'0',ops:0,last_activity:null}]};
    if(sql.includes('FROM credit_installments'))
      return {rows:[{on_time:0,late_paid:0,overdue:0}]};
    throw new Error('Business eligibility must not query card tables');
  }};
  const result=await eligibility(client,'account-1');
  assert.equal(result.kind,'business');
  assert.equal(result.scoreModel,'business');
  assert.deepEqual(result.products,[]);
  assert.equal(calls.some(sql=>sql.includes('credit_card_statements')||sql.includes('card_products')),false);
});
