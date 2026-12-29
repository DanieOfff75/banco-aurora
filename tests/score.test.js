import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreFor} from '../lib/products.js';

test('new customer starts at 5.00 on Aurora score scale',()=>{
  assert.equal(scoreFor({createdAt:new Date().toISOString(),balanceCents:'0',operations:0}),'5.00');
});

test('Aurora score is capped at 10.00',()=>{
  const createdAt=new Date(Date.now()-3650*86400000).toISOString();
  assert.equal(scoreFor({createdAt,balanceCents:'2750000',operations:100,onTimePayments:20}),'10.00');
});

test('Aurora score never falls below 5.00 from the base model',()=>{
  assert.equal(scoreFor({createdAt:new Date().toISOString(),balanceCents:'0',operations:0}),'5.00');
});

test('on-time payments improve score and late payments reduce it',()=>{
  const createdAt=new Date().toISOString();
  const base={createdAt,balanceCents:'0',operations:0};
  assert.equal(scoreFor({...base,onTimePayments:2}),'5.10');
  assert.equal(scoreFor({...base,latePayments:2}),'4.50');
  assert.equal(scoreFor({...base,overduePayments:1}),'4.60');
});

test('prolonged inactivity has a small capped penalty',()=>{
  const createdAt=new Date().toISOString();
  const base={createdAt,balanceCents:'0',operations:0};
  assert.equal(scoreFor({...base,inactivityDays:120}),'4.85');
  assert.equal(scoreFor({...base,inactivityDays:1000}),'4.50');
});
