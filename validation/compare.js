'use strict';
const {strict: assert} = require('node:assert');
const {analyze}=require('../pool.js');
const reference=require('./expected.json');
const binary=[[12,120,19,118],[27,160,18,164],[8,90,21,91]]
  .map(([events1,total1,events0,total0],i)=>({study:'ABC'[i],events1,total1,events0,total0}));
const means=[[-.4,.15],[.2,.2],[-.6,.32]]
  .map(([estimate,se],i)=>({study:'ABC'[i],estimate,se}));
let maximum=0,checked=0;
assert.equal(new Set(reference.map(r=>r.measure+' '+r.model)).size,6);
for(const ref of reference) {
  const {measure,model}=ref;
  const result=analyze(measure==='MD'?means:binary,{measure,model});
  for(const key of ['estimate','lower','upper','p','q','i2','tau2']) {
    const diff=Math.abs(ref[key]-result[key]);
    assert.ok(diff<=1e-6,[measure,model,key,diff].join(' '));
    maximum=Math.max(maximum,diff);
    checked++;
  }
}
assert.equal(checked,42);
console.log('Base R comparison passed.',checked,'values. Maximum absolute difference',maximum);
