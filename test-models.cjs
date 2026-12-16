'use strict';
const assert = require('node:assert/strict');
const {steps,end,crosstalk,ground} = require('./docs/physics.js');
function near(a,b,epsilon=1e-8) {
  assert.ok(Math.abs(a-b)<epsilon, a+' != '+b);
}
const at = ns => Math.round(ns*steps/end);
const cross = changes => crosstalk({gap:.2,length:90,rise:.8,balanced:false,...changes});
const bounce = changes => ground({count:8,inductance:1,rise:.6,stagger:false,...changes});

const original = cross({});
const zero = cross({length:0});
near(zero.peaks[1],0);
near(zero.peaks[2],0);
near(zero.waves[0][at(2)],1000);
const balanced = cross({balanced:true});
near(balanced.evenDelay,balanced.oddDelay);
near(balanced.peaks[2],0);
assert.ok(balanced.peaks[1]>0);
assert.ok(original.waves[1][at(1.8)]>0);
assert.ok(original.waves[2][at(1.9)]<0);
assert.ok(original.waves[1][at(7.8)]<0);
assert.ok(original.waves[2][at(7.9)]>0);
near(original.waves[1][at(6)],0,.01);
near(original.waves[2][at(6)],0,.01);
for(const options of [{gap:.8},{length:15},{rise:2.4}]) {
  for(const j of [1,2])assert.ok(cross(options).peaks[j]<original.peaks[j]);
}
// Before the first return a long balanced pair has a simple source divider.
const long = cross({length:160,rise:.2,balanced:true});
const ratio = Math.sqrt((1+long.kL)/(1-long.kL));
near(long.waves[1][at(1.3)],1000*(ratio-1)/(ratio+1));

const sync=bounce({}), offset=bounce({stagger:true});
near(sync.peaks[0],160);
near(offset.peaks[0],160);
near(sync.waves[1][at(1.3)],.025*80+160*Math.PI/1.2);
near(sync.waves[1][at(7.3)],.025*80-160*Math.PI/1.2);
near(sync.waves[1][at(4)],4);
near(bounce({inductance:0}).peaks[1],4);
near(bounce({count:1}).peaks[1]*8,sync.peaks[1]);
assert.ok(sync.margin<0 && offset.margin>0);
assert.ok(bounce({inductance:.2}).peaks[1]<sync.peaks[1]);
for (const data of [sync,offset,bounce({count:12,rise:.4,inductance:1.5,stagger:true})]) {
  for(let i=0;i<=steps;i++)near(data.waves[1][i]+data.waves[2][i],1200);
  near(data.waves[1][steps],0);
  near(data.margin,300-data.peaks[1]);
}
console.log('Modal delay, NEXT/FEXT signs, divider, superposition, R/L and threshold checks passed.');

const {compareStacks}=require('./docs/physics.js');
const stimulus={length:80,rise:.6,count:8};
const layout={height:.24,inductance:.85,gap:.25};
const closer={...layout,height:.12};
const shorter={...layout,inductance:.35};
const [a,equal]=compareStacks(stimulus,layout,layout);
assert.deepEqual(a,equal);
const [b,c]=compareStacks(stimulus,closer,shorter);
assert.ok(b.peaks[0]<a.peaks[0]&&b.peaks[1]<a.peaks[1]);
assert.deepEqual(b.waves[2],a.waves[2]);
assert.deepEqual(c.waves.slice(0,2),a.waves.slice(0,2));
assert.ok(a.margin<0 && c.margin>0);
assert.deepEqual(compareStacks(stimulus,shorter,closer),[c,b]);
console.log('Equal layouts, independent coupling and return, swapped boards OK.');
