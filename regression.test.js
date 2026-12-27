'use strict';
const {scan}=require('./check.js');
const assert=require('node:assert/strict');
// Synthetic regression checks added after studying ambiguous input formats.
assert.equal(scan('log OR = -0.3 (95% CI -0.8 to 0.2)').length,0);
assert.equal(scan('ln(RR 1.23 (95% CI 0.90 to 1.71), P < 0.001)').length,0);
assert.equal(scan('SMD=0.32; 95% CI 0–0. 64').length,0);
const m=scan('RR = 1.56, 95% CI 1.2 to 1.9, P < 0. 003');
assert.equal(m.length,1);
assert.equal(m[0].issues.length,0);
assert.equal(m[0].excerpt.includes('P'),false);
const {analyze}=require('./pool.js');
function recalculate(events) {
  return analyze([[12,120,19,118],[27,160,events,164],[8,90,21,91]].map(
    ([events1,total1,events0,total0],i)=>({study:'ABC'[i],events1,total1,events0,total0})));
}
assert.ok(recalculate(38).upper<1 && recalculate(18).upper>1);
console.log('Scale, broken decimals, and synthetic data-entry scenario passed.');
