import test from 'node:test';
import assert from 'node:assert/strict';
import {ean13Value,ean13Svg} from '../public/ean13.js';

test('EAN-13 calculates the standard check digit',()=>{
 assert.equal(ean13Value('400638133393'),'4006381333931');
 assert.equal(ean13Value('145698785220').length,13);
});
test('EAN-13 rejects malformed customer identifiers',()=>{
 assert.throws(()=>ean13Value('12345'),/12 dígitos/);
 assert.throws(()=>ean13Value('12345678901A'),/12 dígitos/);
});
test('EAN-13 SVG contains the generated 13 digit value',()=>{
 const svg=ean13Svg('400638133393');
 assert.match(svg,/4006381333931/);
 assert.match(svg,/<svg/);
});
