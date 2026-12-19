// Regression tests for the actual inline configuration logic of the offline page.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, 'docs/j3r/jumpers/index.html'), 'utf8');
const source = html.split('<script>')[1].split('const $=')[0];
const api = vm.runInNewContext(source + '\n({profiles,configuration,review,voltage})', {}, {timeout: 1000});
const expected = [
  ['150-256',60,2.5,'0100',9.9],
  ['166-512',66,2.5,'0010',11.2],
  ['180-256',60,3,'0010',10.1],
  ['200-256',66,3,'0010',11.2],
  ['200-512',66,3,'0010',12.4],
  ['200-1m',66,3,'0010',15]
];
const pairs = a => a.map(p=>p.join('-')).join(',');
assert.equal(api.profiles.length,expected.length);
let total = 0;
for(const [id,bus,ratio,vid,amps] of expected){
  for(const role of ['single','X','Y']){
    for(const mode of ['auto','fixed']){
      const cfg = api.configuration(id,role,mode);
      const c = cfg.cpu;
      assert.equal(c.id,id);
      assert.deepEqual([c.bus,c.ratio,c.vid,c.amps],[bus,ratio,vid,amps]);
      assert.equal(api.voltage(c.vid),id==='150-256'?'3,1 В':'3,3 В');
      assert.equal(pairs(cfg.jp1),bus===60?'':'3-5,4-6');
      assert.equal(pairs(cfg.jp2),role==='Y'?'2-3':'1-2');
      assert.equal(pairs(cfg.jp3),mode==='auto'?'1-2,4-5,7-8,10-11':
        vid==='0100'?'2-3,8-9,11-12':'2-3,5-6,11-12');
      // Reconstruct the levels reaching SLOT from CPU and GND for all 16 input codes.
      for(let i=0;i<16;i++){
        const input=i.toString(2).padStart(4,'0');
        const output=[2,5,8,11].map((slot,j)=>{
          const links=cfg.jp3.filter(p=>p.includes(slot));
          assert.ok(links.length<=1);
          return !links.length?'1':links[0].includes(slot-1)?input[j]:'0';
        }).join('');
        assert.equal(output,mode==='auto'?input:vid);
        assert.equal(api.review(cfg,input,'1','ok')[0],bus===60||vid!==input?'stop':'');
      }
      for(const [value,high,vrm] of [[vid,'0','ok'],[vid,'1','shared'],[vid,'1','bad'],['A010','1','ok'],['1111','1','ok']]){
        assert.equal(api.review(cfg,value,high,vrm)[0],'stop');
      }
      assert.equal(api.review(cfg,'','','')[0],bus===60?'stop':'care');
      total++;
    }
  }
}
for(const id of ['','od','unknown']){
  const cfg=api.configuration(id,'X','auto');
  assert.equal(cfg.jp1.length+cfg.jp2.length+cfg.jp3.length,0);
  assert.equal(api.review(cfg,'0010','1','ok')[0],'stop');
}
assert.equal(total,36);
console.log('Verified 36 jumper combinations, 576 VID paths, mismatch warnings and unsupported CPUs.');
