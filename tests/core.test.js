import test from 'node:test';import assert from 'node:assert/strict';
import {hashPassword,checkPassword,newTotpSecret,totp,verifyTotp,parseCents,centsToMoney} from '../crypto.js';
test('password hashing',()=>{const h=hashPassword('Una-clave-distinta-2026');assert.ok(checkPassword('Una-clave-distinta-2026',h));assert.ok(!checkPassword('Otra-clave-distinta-2026',h));});
test('totp',()=>{const secret=newTotpSecret();assert.ok(verifyTotp(secret,totp(secret)));assert.ok(!verifyTotp(secret,'abcdef'));});
test('integer money',()=>{assert.equal(parseCents('129.90'),12990n);assert.equal(centsToMoney(12990), '129.90');assert.throws(()=>parseCents('-1'));assert.throws(()=>parseCents('1.999'));});
