import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreFor,businessScoreFor} from '../lib/products.js';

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

test('Business has an independent score model with a 5.00 starting point',()=>{
  assert.equal(businessScoreFor({createdAt:new Date().toISOString(),balanceCents:'0',operations:0}),'5.00');
});

test('Business score gives greater weight to commercial repayment history',()=>{
  const createdAt=new Date().toISOString();
  const base={createdAt,balanceCents:'0',operations:0};
  assert.equal(businessScoreFor({...base,onTimePayments:2}),'5.20');
  assert.equal(scoreFor({...base,onTimePayments:2}),'5.10');
  assert.equal(businessScoreFor({...base,latePayments:2}),'4.30');
  assert.equal(scoreFor({...base,latePayments:2}),'4.50');
});

test('Business score uses its own liquidity, activity and inactivity weights',()=>{
  const createdAt=new Date(Date.now()-365*86400000).toISOString();
  const base={createdAt,balanceCents:'10000000',operations:20};
  assert.equal(businessScoreFor(base),'6.42');
  assert.equal(businessScoreFor({...base,inactivityDays:120}),'5.92');
});
