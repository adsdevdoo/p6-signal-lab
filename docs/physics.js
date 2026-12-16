'use strict';

// Units are ns, mm, nH, mA and mV. All examples are synthetic.
const SignalModels = (() => {
  const end = 12, steps = 2400;
  const step = u => u <= 0 ? 0 : u >= 1 ? 1 : (1 - Math.cos(Math.PI*u))/2;
  const slope = u => u <= 0 || u >= 1 ? 0 : Math.PI/2 * Math.sin(Math.PI*u);
  const pulse = (t, tr) => step((t-1)/tr) - step((t-7)/tr);

  function sample(read) {
    const waves = Array.from({length:3},()=>new Float64Array(steps+1));
    const peaks = [0,0,0], at = [0,0,0];
    for (let i=0;i<=steps;i++) {
      const values=read(i*end/steps);
      for (let j=0;j<3;j++) {
        const v=values[j];
        waves[j][i]=v;
        if(Math.abs(v)>peaks[j]) {peaks[j]=Math.abs(v);at[j]=i}
      }
    }
    return {waves,peaks,at};
  }

  // A 2 V Thevenin source through 50 ohms on line A, zero on B.
  // Each of the two modes therefore has a 1 V source and 50 ohm terminations.
  function crosstalk({gap,length,rise,balanced,height=.20}) {
    // Illustrative spacing-to-height law. At h = 0.20 mm it reduces
    // to the original single-pair example with a 0.45 mm scale.
    const kL=.32*Math.exp(-gap/(2.25*height));
    const kC=balanced ? kL : .70*kL;
    function mode(s) {
      const l=1+s*kL, c=1-s*kC;
      const z=50*Math.sqrt(l/c), delay=.006*length*Math.sqrt(l*c);
      const a=1000*z/(z+50), r=(50-z)/(50+z);
      function voltage(t) {
        // The launch plus all appreciable round trips, including the first
        // far-end arrival. Equal reflection coefficients at both boundaries.
        let near=a*pulse(t,rise), far=0, forward=a;
        for (let n=0; n<10 && Math.abs(forward)>1e-10; n++) {
          const arrive=t-(2*n+1)*delay;
          if(arrive<=1)break;
          far+=forward*(1+r)*pulse(arrive,rise);
          near+=forward*r*(1+r)*pulse(arrive-delay,rise);
          forward*=r*r;
        }
        return [near,far];
      }
      return {z,delay,voltage};
    }
    const even=mode(1), odd=mode(-1);
    const data=sample(t=>{
      if(length===0)return [1000*pulse(t,rise),0,0];
      const [e0,e1]=even.voltage(t), [o0,o1]=odd.voltage(t);
      return [e0+o0,e0-o0,e1-o1];
    });
    return {...data,kL,kC,evenDelay:even.delay,oddDelay:odd.delay};
  }

  function ground({count,inductance,rise,stagger}) {
    const data=sample(t=>{
      let current=0, derivative=0;
      for(let i=0;i<count;i++){
        const dt=t-(stagger ? .2*i : 0);
        current+=20*pulse(dt,rise);
        derivative+=20*(slope((dt-1)/rise)-slope((dt-7)/rise))/rise;
      }
      const bounce=.025*current + inductance*derivative;
      return [current,bounce,1200-bounce];
    });
    const low=Math.min(...data.waves[2]);
    return {...data,low,margin:low-900};
  }
  // Layer count labels the cross-section only. The two experiments are
  // independent. In particular the return L is an input, not inferred from h.
  function compareStacks({length,rise,count},four,six) {
    function simulate({gap,height,inductance}) {
      const pair=crosstalk({gap,height,length,rise,balanced:false});
      const gnd=ground({count,inductance,rise,stagger:false});
      return {
        waves:[pair.waves[1],pair.waves[2],gnd.waves[1]],
        peaks:[pair.peaks[1],pair.peaks[2],gnd.peaks[1]],
        at:[pair.at[1],pair.at[2],gnd.at[1]],
        margin:gnd.margin
      };
    }
    return [simulate(four),simulate(six)];
  }
  return {end,steps,crosstalk,ground,compareStacks};
})();
if(typeof module!=='undefined') module.exports=SignalModels;
