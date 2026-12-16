'use strict';
const $ = id => document.getElementById(id);
const all = s => [...document.querySelectorAll(s)];
const fmt = (n, p = 2) => n.toFixed(p).replace('.', ',').replace('-', '−');
const tabs = ['id', 'noise', 'line'];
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

function render() {
  const page=tabs.includes(location.hash.slice(1))?location.hash.slice(1):'id';
  const index=tabs.indexOf(page);
  tabs.forEach(t=>$(t).hidden=t!==page);
  const links=all('nav a');
  links.forEach((a,i)=>i===index?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('number').textContent='Опыт 0'+(index+1)+' / 03';
  const next=links[(index+1)%tabs.length];
  $('next').href=next.hash;
  $('next').textContent=next.textContent+' →';
  document.title=links[index].textContent+' · P6 Signal Lab';
  [identify,noise,reflect][index]();
}
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0)});
window.addEventListener('resize',render);
window.addEventListener('load',()=>window.scrollTo(0,0));
render();
