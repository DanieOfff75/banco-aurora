import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCheckoutOrigin} from '../lib/checkout-origin.js';

test('checkout uses production fallback and preview deployment URL',()=>{
 assert.equal(resolveCheckoutOrigin({}),'https://banco-aurora.vercel.app');
 assert.equal(resolveCheckoutOrigin({vercelEnv:'preview',vercelUrl:'aurora-preview.vercel.app'}),'https://aurora-preview.vercel.app');
});
test('explicit HTTPS origin takes precedence and is normalized',()=>{
 assert.equal(resolveCheckoutOrigin({publicOrigin:'https://aurora.example///'}),'https://aurora.example');
});
test('checkout origin rejects insecure and path-bearing values',()=>{
 for(const publicOrigin of ['http://aurora.example','https://user:pass@aurora.example','https://aurora.example/path','https://aurora.example?q=1'])
  assert.throws(()=>resolveCheckoutOrigin({publicOrigin}),/origen HTTPS/);
});
