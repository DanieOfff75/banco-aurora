import test from 'node:test';
import assert from 'node:assert/strict';
import {isTermsExemptPath} from '../lib/terms-gate.js';

test('API paths normalize before mandatory contract gate',()=>{
 for(const path of ['/api/contracts','/api/contracts/abc','/api/profile','/api/profile/email','/api/notifications','/api/me','/api/password','/api/polar/status'])assert.equal(isTermsExemptPath(path,'GET'),true,path);
});
test('closure documents can be reviewed but signing remains gated',()=>{
 assert.equal(isTermsExemptPath('/api/closures','GET'),true);
 assert.equal(isTermsExemptPath('/api/closures/abc','GET'),true);
 assert.equal(isTermsExemptPath('/api/closures/abc/sign','POST'),false);
});
test('financial routes remain blocked until current terms are accepted',()=>{
 for(const path of ['/api/accounts','/api/operations','/api/transfers','/api/cards'])assert.equal(isTermsExemptPath(path,'GET'),false,path);
});
