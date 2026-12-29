import test from 'node:test';
import assert from 'node:assert/strict';
import {closureBlockReason} from '../lib/closure-policy.js';
const clean={balance:0n,loanDebt:0n,cardDebt:0n,paymentAgreements:0};
test('zero balance and no outstanding obligations allow closure',()=>assert.equal(closureBlockReason(clean),null));
test('positive account balance blocks closure',()=>assert.match(closureBlockReason({...clean,balance:1n}),/\$0\.00/));
test('any outstanding loan debt blocks closure',()=>assert.match(closureBlockReason({...clean,loanDebt:1n}),/adeudos/));
test('net credit-card debt blocks closure but a credit balance does not',()=>{
 assert.match(closureBlockReason({...clean,cardDebt:1n}),/adeudos/);
 assert.equal(closureBlockReason({...clean,cardDebt:-1n}),null);
});
test('active scheduled payment agreements block closure',()=>assert.match(closureBlockReason({...clean,paymentAgreements:1}),/acuerdos/));
