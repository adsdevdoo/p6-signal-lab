'use strict';
const $ = id => document.getElementById(id);
const all = s => [...document.querySelectorAll(s)];
const fmt = (n, p = 2) => n.toFixed(p).replace('.', ',').replace('-', '−');
const tabs = ['id', 'noise', 'line', 'crosstalk', 'ground', 'layers'];
const ids = [0, 3, 2, 1, null];
let pins = [0, 3];

function result(key, title, description, warn) {
  const text = $(key);
  text.parentElement.classList.toggle('warn', warn);
  text.textContent = title;
  text.nextElementSibling.textContent = description;
}

for (const [i,name] of ['X','Y'].entries()) {
  const cpu = document.createElement('div');
  cpu.className = 'cpu';
  cpu.innerHTML = '<div class="name">CPU ' + name + '<b></b></div><div class="pins"></div>';
  for (let p = 0; p <= 4; p++) {
    const button = document.createElement('button');
    button.textContent = p === 4 ? 'Отключить вход' : 'BR' + p + '#';
    button.setAttribute('aria-label', 'CPU ' + name + ' · ' + button.textContent);
    button.onclick = () => { pins[i] = p; identify(); };
    cpu.lastElementChild.append(button);
  }
  $('processors').append(cpu);
}

function identify() {
  const [x,y] = pins.map(p => ids[p]);
  const wire = document.querySelector('.wire');
  wire.classList.toggle('offX', x===null);
  wire.classList.toggle('offY', y===null);
  all('[data-case]').forEach(b => b.setAttribute('aria-pressed', b.dataset.case === pins.join(',')));
  all('.cpu').forEach((cpu,i) => {
    cpu.querySelector('button:last-child').textContent = pins[i]===4?'Вход отключён':'Отключить вход';
    cpu.querySelector('b').textContent = 'ID ' + (ids[pins[i]] ?? '?');
    cpu.querySelectorAll('button').forEach((button,p) =>
      button.setAttribute('aria-pressed', pins[i] === p));
  });
  const label = 'X ' + (x ?? '?') + ' / Y ' + (y ?? '?');
  if (x === null || y === null) {
    result('ids',label,'Без активного входа номер определить нельзя. Отсутствие сигнала само по себе не означает ID 0.',true);
  } else if (x === y) {
    result('ids',label,'Оба процессора видят активный сигнал на одном и том же входе. Для раздельных номеров переключите один вход.',true);
  } else {
    result('ids',label,'У X активен BR' + pins[0] + '#, у Y активен BR' + pins[1] + '#. Номера различаются. Проверка полной схемы подключения шины выходит за рамки опыта.',false);
  }
}
all('[data-case]').forEach(b => b.onclick = () => { pins = b.dataset.case.split(',').map(Number); identify(); });

function scope(id) {
  const canvas = $(id), c = canvas.getContext('2d');
  const w = canvas.clientWidth, h = canvas.clientHeight, d = window.devicePixelRatio || 1;
  canvas.width = Math.round(w*d);
  canvas.height = Math.round(h*d);
  c.scale(d,d);
  c.font = '13px Segoe UI, sans-serif';
  function path(points,color,width=1.2) {
    c.beginPath(); c.strokeStyle=color; c.lineWidth=width; c.lineJoin='round';
    for (const [x,y] of points) c.lineTo(x,y);
    c.stroke();
  }
  function label(x,y,text,color='#b6ccdf',align='left') {
    c.textAlign=align; c.fillStyle=color; c.fillText(text,x,y);
  }
  return {w,h,c,path,label};
}

function noise() {
  const a = +$('amp').value, t = +$('delay').value, v = +$('threshold').value;
  $('ao').textContent = a + ' мВ';
  $('to').textContent = fmt(t,1) + ' нс';
  $('vo').textContent = fmt(v/1000) + ' В';
  all('[data-stress]').forEach(b => b.setAttribute('aria-pressed', b.dataset.stress === [a,t].join(',') && v===950));
  const signal = u => 400 + a*Math.exp(-0.5*((u-t)/0.75)**2);
  const max = signal(Math.max(-.4,Math.min(.4,t)));
  const min = Math.min(signal(-.4),signal(.4));
  const status = max <= v-50 ? 'Низкий уровень' : min >= v+50 ? 'Высокий уровень' : 'Неопределённо';
  result('read',status,'В окне проверки от ' + fmt(min/1000,3) + ' до ' + fmt(max/1000,3) +
    ' В. Приёмник уверенно различает уровни ниже ' + fmt((v-50)/1000) + ' В и выше ' + fmt((v+50)/1000) + ' В.',max>v-50);
  const {w,h,c,path,label} = scope('trace');
  const x = u => 42 + (u+8)*(w-60)/16, y = n => h-30-n*(h-50)/1400;
  for(let n=0;n<=1400;n+=200) {
    path([[x(-8),y(n)],[x(8),y(n)]],'#274358');
    label(30,y(n)+4,fmt(n/1000,1),'#bbccdb','right');
  }
  for(let n=-8;n<=8;n+=w<600?4:2) {
    path([[x(n),16],[x(n),h-30]],'#29465c');
    label(x(n),h-8,n+' нс','#c4d8ea','center');
  }
  label(3,15,'В');
  c.fillStyle='#c5eff624';c.fillRect(x(-.4),16,x(.4)-x(-.4),h-46);
  c.fillStyle='#ffbf5420';c.fillRect(x(-8),y(v+50),x(8)-x(-8),y(v-50)-y(v+50));
  c.setLineDash([5,5]);path([[x(-8),y(v)],[x(8),y(v)]],'#ffc460',1.7);c.setLineDash([]);
  path(Array.from({length:801},(_,i)=>[x(i/50-8),y(signal(i/50-8))]),'#62e9c1',2.7);
  c.beginPath();c.arc(x(0),y(signal(0)),4,0,2*Math.PI);c.fillStyle='#fff';c.fill();
}
all('[data-stress]').forEach(b => b.onclick = () => {
  [$('amp').value,$('delay').value] = b.dataset.stress.split(',');
  $('threshold').value = 950;noise();
});
all('#noise input').forEach(b=>b.oninput=noise);

function reflect() {
  const z = +$('z').value, r = +$('r').value, k = (r-z)/(r+z);
  $('zo').textContent = z + ' Ом'; $('ro').textContent = r + ' Ом';
  all('[data-ohms]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.ohms===[z,r].join(',')));
  $('match').setAttribute('aria-pressed',k===0);
  result('answer',k===0?'Отражения нет':'Отражение '+fmt(Math.abs(k)*100,1)+'%',
    'Γ = ('+r+' − '+z+') / ('+r+' + '+z+') = '+fmt(k,3)+'. Приёмник видит '+fmt(1+k,3)+' В. '+
    (k===0?'Нагрузка согласована.':k>0?'Волны складываются.':'Отражённая волна уменьшает напряжение.'),false);
  const {w,h,path,label}=scope('pulse'),s=(h-20)/3;
  const pos=t=>6+(w-24)*(t+1.5)/10;
  for(let i=-1;i<=8;i++)path([[pos(i),1],[pos(i),h-21]],'#223e56');
  for(let i=0;i<=8;i+=w<500?2:1)label(pos(i),h-4,i+' нс','#bbccdb','center');
  const waves=[['Падающая волна',1,'#68c4ff'],['Отражённая волна',k,'#ffb654'],['Напряжение на нагрузке',1+k,'#56e0bc']];
  waves.forEach(([name,value,col],i)=>{
    const mid=s*i+(i===1?43:61);
    label(6,s*i+13,name,col);label(w-5,s*i+13,(i===1&&value>0?'+':'')+fmt(value,3)+' В',col,'right');
    path([[6,mid],[w-12,mid]],'#48657d');
    path([[-1.5,0],[0,0],[.6,1],[5,1],[5.6,0],[8.5,0]].map(([t,n])=>[pos(t),mid-value*n*22]),col,2.3);
  });
}
$('match').onclick=()=>{$('r').value=$('z').value;reflect()};
all('[data-ohms]').forEach(b=>b.onclick=()=>{[$('z').value,$('r').value]=b.dataset.ohms.split(',');reflect()});
$('z').oninput=$('r').oninput=reflect;

const blue='#7bcbff', gold='#ffb956', mint='#60e3bd';
const number=id=>Number($(id).value);
const crossView={id:'crossScope',caption:'crossCaption',button:'pinCross',values:null,cursor:null};
const groundView={id:'groundScope',caption:'groundCaption',button:'pinGround',values:null,cursor:null};

function tracks(gap,length) {
  const {w,h,c,path,label}=scope('tracks');
  const mid=w/2, a=19, b=w-8, top=29, low=h-24;
  const run=(b-a-24)*length/160, left=(a+b-run)/2,right=left+run;
  const y=top+21+gap*17;
  c.fillStyle='#18455a';
  c.fillRect(left,top-8,run,y-top+16);
  label(a,top-13,'A  →',blue);label(b,top-13,length+' мм','#d7ebf7','right');
  path([[a,top],[b,top]],blue,4);
  path([[a,low],[left, y],[right,y],[b,low]],mint,4);
  for (const [x,col] of [[a,gold],[b,mint]]) {
    c.fillStyle=col;c.beginPath();c.arc(x,low,5,0,Math.PI*2);c.fill();
  }
  label(0,low+4,'B',mint);
  label(mid+5,(top+y)/2+4,fmt(gap)+' мм','#fff','center');
  label(3,h-3,'Ближний',gold);label(w,h-3,'Дальний',mint,'right');
}

function returnPath(count,inductance,stagger) {
  const {w,h,c,path,label}=scope('returnPath'),m=w/2;
  for(let i=0;i<count;i++){
    const x=count===1?m:7+i*(w-14)/(count-1);
    const y=stagger?5+i*10/Math.max(1,count-1):7;
    c.fillStyle=blue;c.fillRect(x-3,y,6,6);
    path([[x,y+6],[x,28],[m,28]],blue,1.4);
  }
  path([[m,28],[m,41]],gold,2);
  if(inductance>0) {
    c.beginPath();c.moveTo(m,41);c.strokeStyle=gold;c.lineWidth=2;
    for(let i=0;i<4;i++)c.arc(m,45+8*i,4,-Math.PI/2,Math.PI/2);
    c.stroke();
  } else path([[m,41],[m,73]],gold,2);
  path([[m,73],[m,76],[m-4,79],[m+4,83],[m-4,87],[m+4,91],[m,94],[m,h-9]],mint,2);
  for(let i=0;i<3;i++)path([[m-11+i*4,h-9+4*i],[m+11-i*4,h-9+4*i]],mint,1.7);
  label(m-10,49,'GND',gold,'right');
  label(m-10,63,'чипа',gold,'right');
  label(m+10,61,fmt(inductance)+' нГн',gold);
  label(m+10,90,'25 мОм',mint);
}

function plotView(view) {
  const {id,current,reference,cursor}=view;
  const {w,h,c,path,label}=scope(id), {steps,end}=SignalModels;
  const cross=view===crossView;
  const left=40,right=w-16, row=(h-23)/3;
  const x=i=>left+(right-left)*i/steps;
  const at=cursor??current.at[1];
  const peak=j=>Math.max(current.peaks[j],reference?.peaks[j]||0);
  const bound=n=>[1,2,5,10,20,30,50,75,100,125,150,200,250,300,400,500,600,800,1000,1500,2000].find(b=>b>=n);
  const lim=bound(cross?Math.max(peak(1),peak(2)):peak(1));
  const scales=cross?[[0,1100],[-lim,lim],[-lim,lim]]:[[0,bound(peak(0))],[-lim,lim],[Math.min(600,1200-lim),Math.max(1500,1200+lim)]];
  const lines=cross?['A · у источника','B · ближний конец','B · дальний конец']:['Общий ток','Смещение GND','Вход приёмника'];
  c.font='12px Segoe UI, sans-serif';
  for(let t=0;t<=end;t+=w<450?3:1){
    const pos=x(t*steps/end);
    path([[pos,21],[pos,h-23]],'#27445c',1);
    label(pos,h-5,String(t),'#b8d5e9','center');
  }
  label(4,h-5,'нс');
  scales.forEach(([lo,hi],j)=>{
    const color=[blue,gold,mint][j], top=j*row+23, bottom=(j+1)*row-5;
    const y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
    const unit=!cross&&j===0?' мА':' мВ';
    c.fillStyle='#10283fe6'; c.fillRect(0,j*row,w,19);
    label(3,j*row+14,lines[j],color);
    label(w-3,j*row+14,fmt(current.waves[j][at],1)+unit,color,'right');
    for(const v of (lo<0 && j===1?[lo,0,hi]:[lo,hi])){
      path([[left,y(v)],[right,y(v)]],v===0?'#4d6f87':'#233e56',1);
      label(left-6,y(v)+4,String(v),'#acc7dc','right');
    }
    if(!cross && j===2) {
      c.setLineDash([4,4]);path([[left,y(900)],[right,y(900)]],'#ffad7c',1.4);c.setLineDash([]);
      if(y(900)-y(hi)>12&&y(lo)-y(900)>12)label(left-6,y(900)+4,'900','#ffad7c','right');
    }
    function trace(wave,ink,width){
      c.beginPath();c.strokeStyle=ink;c.lineWidth=width;c.lineJoin='round';
      for(let i=0;i<=steps;i++)c.lineTo(x(i),y(wave[i]));
      c.stroke();
    }
    if(reference) {
      c.setLineDash([6,4]);trace(reference.waves[j],'#d3e1ecb3',1.5);c.setLineDash([]);
    }
    trace(current.waves[j],color,2.1);
    path([[x(at),top],[x(at),bottom]],'#f8ffff96',1.1);
    c.beginPath();c.arc(x(at),y(current.waves[j][at]),3.4,0,2*Math.PI);c.fillStyle='#fff';c.fill();
  });
  $(view.caption).textContent='Курсор '+fmt(at*end/steps,3)+' нс · '+(reference?'Серый пунктир — закреплённый опыт':cross?'Выберите точку на графике':'Оранжевый пунктир — порог 900 мВ');
}

function setView(view,current,params) {
  current.params=params;view.current=current;
  const button=$(view.button);
  button.setAttribute('aria-pressed',!!view.reference);
  button.textContent=view.reference?'Убрать сравнение':'Зафиксировать графики';
  plotView(view);
}
function compareText(view) {
  if(!view.reference)return '';
  const ref=view.reference;
  const change=view.current.peaks[1]-ref.peaks[1];
  return ' Закреплено '+ref.params+'. Пик '+(view===crossView?'на ближнем конце':'GND')+
    ' был '+fmt(ref.peaks[1],1)+' мВ, изменение '+(change>=.05?'+':'')+fmt(Math.abs(change)<.05?0:change,1)+' мВ.';
}
function showCross() {
  const gap=number('gap'),length=number('coupled'),rise=number('edge'),balanced=$('balanced').checked;
  $('gapOut').textContent=fmt(gap)+' мм';
  $('lengthOut').textContent=length+' мм';
  $('edgeOut').textContent=fmt(rise)+' нс';
  all('[data-cross]').forEach(b=>b.setAttribute('aria-pressed',!balanced&&b.dataset.cross===[gap,length,rise].join(',')));
  const data=SignalModels.crosstalk({gap,length,rise,balanced});
  const peak=v=>fmt(v<1e-7?0:v,1)+' мВ';
  $('nextPeak').textContent=peak(data.peaks[1]);
  $('farPeak').textContent=peak(data.peaks[2]);
  tracks(gap,length);
  setView(crossView,data,[fmt(gap)+' мм',length+' мм',fmt(rise)+' нс',balanced?'скорости равны':'скорости различаются'].join(' · '));
  const dt=1000*Math.abs(data.evenDelay-data.oddDelay);
  const note=length===0?'Длина общего участка равна нулю. В этой модели наводки нет.':balanced?
    'На дальнем конце волны компенсируются. На ближнем остаётся наводка из-за разных волновых сопротивлений мод.':
    'Разница времени прихода двух мод на дальнем конце составляет '+fmt(dt,1)+' пс. '+(data.peaks[1]>data.peaks[2]?'Пик больше у источника.':'Пик больше у приёмника.');
  result('crossResult','Пик на B · '+peak(Math.max(data.peaks[1],data.peaks[2])),note+compareText(crossView),false);
}
function showGround() {
  const count=number('count'),inductance=number('inductance'),rise=number('slew'),stagger=$('stagger').checked;
  $('countOut').textContent=count+' · '+(count*20)+' мА';
  $('indOut').textContent=fmt(inductance)+' нГн';
  $('slewOut').textContent=fmt(rise)+' нс';
  all('[data-return]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.return===[count,inductance,rise,+stagger].join(',')));
  const data=SignalModels.ground({count,inductance,rise,stagger});
  $('groundPeak').textContent=fmt(data.peaks[1],1)+' мВ';
  $('inputLow').textContent=fmt(data.low/1000,3)+' В';
  returnPath(count,inductance,stagger);
  setView(groundView,data,[count+' вых.',fmt(inductance)+' нГн',fmt(rise)+' нс',stagger?'со сдвигом':'вместе'].join(' · '));
  const margin=data.margin;
  const message='Максимальный ток '+fmt(data.peaks[0],0)+' мА. '+(margin<0?
    'Напряжение опускается ниже порога 0,9 В. Результат зависит от момента считывания.':
    'Минимальное напряжение на входе остаётся не ниже порога 0,9 В.');
  result('groundResult',(margin<0?'Ниже порога на ':'Запас ')+fmt(Math.abs(margin),1)+' мВ',message+compareText(groundView),margin<0);
}
function connect(view,show,section) {
  const canvas=$(view.id);
  all('#'+section+' input').forEach(el=>el.oninput=show);
  $(view.button).onclick=()=>{view.reference=view.reference?null:view.current;show()};
  const setCursor=i=>{
    view.cursor=Math.max(0,Math.min(SignalModels.steps,Math.round(i)));
    plotView(view);
  };
  canvas.onpointerdown=canvas.onpointermove=e=>setCursor((e.offsetX-40)*SignalModels.steps/(canvas.clientWidth-56));
  canvas.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();setCursor((view.cursor??view.current.at[1])+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?20:1));
    }
    if(e.key==='Escape'){view.cursor=null;plotView(view)}
  };
}
connect(crossView,showCross,'crosstalk');
connect(groundView,showGround,'ground');
all('[data-cross]').forEach(b=>b.onclick=()=>{
  [$('gap').value,$('coupled').value,$('edge').value]=b.dataset.cross.split(',');
  $('balanced').checked=false;crossView.cursor=null;showCross();
});
all('[data-return]').forEach(b=>b.onclick=()=>{
  const [n,l,tr,s]=b.dataset.return.split(',');
  $('count').value=n;$('inductance').value=l;$('slew').value=tr;$('stagger').checked=s==='1';
  groundView.cursor=null;showGround();
});

// Presets describe assumed layouts, never an intrinsic benefit per layer.
const stackPresets = {
  base:   [.25,.24,.85, .25,.12,.35],
  equal:  [.25,.24,.85, .25,.24,.85],
  height: [.25,.24,.85, .25,.12,.85],
  return: [.25,.24,.85, .25,.24,.35],
  reverse:[.40,.12,.35, .25,.24,.85]
};
const geometryIds=['gap4','height4','return4','gap6','height6','return6'];
const stackState={cursor:null,data:null};

function crossSection(n,params) {
  const {w,h,c,label,path}=scope('board'+n);
  c.font=(w<165?'10':'11')+'px Segoe UI,sans-serif';
  const x=40,span=w-x-4,mid=x+span/2,thick=5;
  const top=21, second=top+12+params.height*57;
  const layers=n===4?['SIG','GND','PWR','SIG']:['SIG','GND','SIG','PWR','GND','SIG'];
  c.fillStyle='#243f54';c.fillRect(x,top,span,h-top-10);
  const color=n===4?gold:mint;
  layers.forEach((type,i)=>{
    const y=i===0?top:second+(i-1)*(h-10-second)/(n-2);
    const ink=type==='SIG'?color:type==='GND'?'#a0bbd1':'#d38caa';
    label(1,y+4,type,ink);
    c.fillStyle=ink;
    if(i===0){
      const dist=span*(.08+.34*params.gap);
      for(const sign of [-1,1]){
        const center=mid+sign*(dist/2+.075*span);
        c.fillRect(center-.075*span,y-3,.15*span,6);
        label(center,y-8,sign===-1?'A':'B',ink,'center');
      }
      path([[mid,top],[mid,second]],'#edf8ff');
      for(const p of [top,second])path([[mid-3,p],[mid+3,p]],'#edf8ff');
    } else if(type==='SIG') {
      for(let j=0;j<4;j++)c.fillRect(x+span*(.04+j*.25),y-thick/2,span*.17,thick);
    } else c.fillRect(x,y-thick/2,span,thick);
  });
}

function drawStack() {
  const {steps,end}=SignalModels,{data,cursor}=stackState;
  const {w,h,c,path,label}=scope('stackScope');
  const left=43,right=w-17,row=(h-25)/3;
  const pos=i=>left+i*(right-left)/steps, at=cursor??data[0].at[1];
  c.font='12px Segoe UI,sans-serif';
  for(let t=0;t<=end;t+=w<510?3:1){
    const x=pos(t*steps/end);
    path([[x,20],[x,h-25]],'#294357');
    label(x,h-6,String(t),'#c9dfef','center');
  }
  label(4,h-6,'нс');
  ['NEXT · ближний','FEXT · дальний','Смещение GND'].forEach((name,j)=>{
    const top=j*row+24, bottom=(j+1)*row-6;
    const max=Math.max(...data.map(d=>d.peaks[j]));
    const limit=[.1,.2,.5,1,2,5,10,20,30,50,75,100,125,150,200,300,400,500,600,800,1000,1500].find(v=>v>=max)||2000;
    const y=v=>top+(bottom-top)*(.5-v/(2*limit));
    c.fillStyle='#0d2236';c.fillRect(0,j*row,w,18);
    label(2,j*row+13,name,'#e1eefa');
    for(const v of [-limit,0,limit]){
      label(left-6,y(v)+4,String(v).replace('.',','),'#a8c7df','right');
      path([[left,y(v)],[right,y(v)]],v===0?'#527189':'#243f55');
    }
    path([[pos(at),top],[pos(at),bottom]],'#e4f4ff99');
    data.forEach((d,b)=>{
      const arr=d.waves[j],color=b?mint:gold;
      label(w-3-(1-b)*(w<450?65:88),j*row+13,fmt(arr[at],1),color,'right');
      c.beginPath();c.lineWidth=b?2.2:2.7;c.strokeStyle=color;
      c.setLineDash(b?[6,4]:[]);
      for(let i=0;i<=steps;i++)c.lineTo(pos(i),y(arr[i]));
      c.stroke();c.setLineDash([]);
      c.beginPath();c.arc(pos(at),y(arr[at]),b?2.4:4,0,2*Math.PI);c.fillStyle=color;c.fill();
    });
  });
  $('stackCursor').textContent='Курсор '+fmt(at*end/steps,3)+' нс · Выберите точку или используйте клавиши ← →';
}
function showStacks() {
  const shared={length:number('runLength'),rise:number('runRise'),count:number('runCount')};
  $('runLabel').textContent=shared.length+' мм';
  $('riseLabel').textContent=fmt(shared.rise)+' нс';
  $('outputsLabel').textContent=shared.count+' · '+shared.count*20+' мА';
  all('[data-stack]').forEach(b=>b.setAttribute('aria-pressed',
    stackPresets[b.dataset.stack].every((v,i)=>v===number(geometryIds[i]))));
  const settings=[4,6].map(n=>{
    const p={height:number('height'+n),gap:number('gap'+n),inductance:number('return'+n)};
    $('gap'+n+'Out').textContent=fmt(p.gap)+' мм';
    $('height'+n+'Out').textContent=fmt(p.height)+' мм';
    $('return'+n+'Out').textContent=fmt(p.inductance)+' нГн';
    crossSection(n,p);
    return p;
  });
  const [a,b]=stackState.data=SignalModels.compareStacks(shared,...settings);
  const rows=['Ближняя наводка','Дальняя наводка','Смещение GND','Запас на входе'];
  const metrics=d=>[...d.peaks,d.margin], four=metrics(a),six=metrics(b);
  const signed=v=>(v>.049?'+':'')+fmt(Math.abs(v)<.05?0:v,1);
  const measured=v=>fmt(v,Math.abs(v)>0&&Math.abs(v)<.1?3:1);
  $('metrics').replaceChildren(...rows.map((key,j)=>{
    const x=four[j],y=six[j],delta=y-x;
    const small=Math.abs(delta)<1e-8;
    const unit=j<3 && x>=.1 && Math.abs(delta)<10*x?'%':' мВ';
    const diff=small?'0':signed(unit==='%'?100*delta/x:delta)+unit;
    const tr=document.createElement('tr');
    const header=document.createElement('th');header.scope='row';header.textContent=key;tr.append(header);
    for(const val of [measured(x),measured(y),diff]){
      const cell=document.createElement('td');cell.textContent=val;tr.append(cell);
    }
    tr.lastChild.className=small?'unchanged':(j===3?delta>0:delta<0)?'better':'worse';
    return tr;
  }));
  const who=(x,y)=>Math.abs(x-y)<1e-8?'одинаков':x<y?'ниже на четырёхслойной плате':'ниже на шестислойной плате';
  const pair=who(Math.max(...a.peaks.slice(0,2)),Math.max(...b.peaks.slice(0,2)));
  const bounce=who(a.peaks[2],b.peaks[2]);
  const risk=[4,6].filter((_,i)=>stackState.data[i].margin<0);
  const extra=risk.length?' Вход опускается ниже порога '+(risk.length===2?'в обоих вариантах.':'на плате с '+(risk[0]===4?'четырьмя':'шестью')+' слоями.'):' Порог 0,9 В не пересечён.';
  result('stackTitle',risk.length?'Порог пересечён':'Запас сохранён',
    (pair===bounce?'Оба пика '+(pair==='одинаков'?'одинаковы':pair)+'.':'Пик наводки '+pair+'. Пик смещения земли '+bounce+'.')+extra,risk.length>0);
  drawStack();
}
function loadStack(key) {
  geometryIds.forEach((id,i)=>$(id).value=stackPresets[key][i]);
  stackState.cursor=null;showStacks();
}
all('[data-stack]').forEach(b=>b.onclick=()=>loadStack(b.dataset.stack));
all('#layers input').forEach(input=>input.oninput=showStacks);
$('resetStack').onclick=()=>{
  all('.shared input').forEach(el=>el.value=el.defaultValue);
  loadStack('base');
};
function stackCursor(i){
  stackState.cursor=Math.max(0,Math.min(SignalModels.steps,Math.round(i)));
  drawStack();
}
const stackCanvas=$('stackScope');
stackCanvas.onpointerdown=stackCanvas.onpointermove=e=>stackCursor((e.offsetX-43)*SignalModels.steps/(stackCanvas.clientWidth-60));
stackCanvas.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    stackCursor((stackState.cursor??stackState.data[0].at[1])+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?20:1));
  }
  if(e.key==='Escape'){stackState.cursor=null;drawStack()}
};

function render() {
  const page=tabs.includes(location.hash.slice(1))?location.hash.slice(1):'id';
  const index=tabs.indexOf(page);
  tabs.forEach(t=>$(t).hidden=t!==page);
  const links=all('nav a');
  links.forEach((a,i)=>i===index?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('number').textContent='Опыт 0'+(index+1)+' / 0'+tabs.length;
  const next=links[(index+1)%tabs.length];
  $('next').href=next.hash;
  $('next').textContent=next.textContent+' →';
  document.title=links[index].textContent+' · P6 Signal Lab';
  [identify,noise,reflect,showCross,showGround,showStacks][index]();
}
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0)});
window.addEventListener('resize',render);
window.addEventListener('load',()=>window.scrollTo(0,0));
render();
