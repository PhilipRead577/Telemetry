const $=i=>document.getElementById(i);
const tiles=(el,a)=>$(el).innerHTML=a.map(([k,v])=>`<div class="t"><span>${k}</span><b>${v}</b></div>`).join('');
const col=v=>getComputedStyle(document.documentElement).getPropertyValue(v);


function chart(id,series,cols){
  const c=$(id),g=c.getContext('2d'),all=series.flat();g.clearRect(0,0,c.width,c.height);
  if(!all.length)return;
  const lo=Math.floor(Math.min(...all)),hi=Math.max(Math.ceil(Math.max(...all)),lo+1);
  g.font='18px system-ui';g.lineWidth=1;
  for(let i=0;i<3;i++){const y=20+i*80;g.strokeStyle=col('--line');g.beginPath();g.moveTo(50,y);g.lineTo(600,y);g.stroke();
    g.fillStyle=col('--mute');g.fillText(Math.round((hi-(hi-lo)*i/2)*10)/10,0,y+6)}
  series.forEach((d,n)=>{g.strokeStyle=col(cols[n]);g.lineWidth=3;g.beginPath();
    d.forEach((v,i)=>g[i?'lineTo':'moveTo'](50+i*550/Math.max(1,d.length-1),180-(v-lo)*160/(hi-lo)));g.stroke()});
}

const G=[['gAlt','alt_m'],['gSpd','speed_kmh'],['gVolt','volts'],['gAmp','amps'],['gLink','link_pct']];
let pose=()=>{};
if(window.THREE){
  const el=$('view'),R=new THREE.WebGLRenderer({antialias:true,alpha:true}),S=new THREE.Scene(),C=new THREE.PerspectiveCamera(40,2,.1,100);
  el.appendChild(R.domElement);C.position.set(5,3,8);C.lookAt(0,0,0);
  S.add(new THREE.HemisphereLight(0xffffff,0x222244,1.1),new THREE.GridHelper(14,14,0x5865f2,0x2b2d31).translateY(-2.2));
  const m=(geo,c,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:c,flatShading:true}));o.position.set(x,y,z);return o};
  const box=(w,h,d,...p)=>m(new THREE.BoxGeometry(w,h,d),...p),cyl=(a,b,h,...p)=>m(new THREE.CylinderGeometry(a,b,h,20),...p);
  const plane=new THREE.Group(),body=cyl(.22,.1,3.2,0xf2f3f5);body.rotation.x=-Math.PI/2;
  plane.add(body,box(5.6,.07,.7,0xf2f3f5,0,.1,-.2),box(1.8,.06,.4,0x5865f2,0,.05,1.5),box(.06,.7,.45,0x5865f2,0,.4,1.5),box(.9,.06,.08,0x23a55a,0,0,-1.65));
  const rocket=new THREE.Group();rocket.add(cyl(.35,.35,2.6,0xf2f3f5),cyl(0,.35,.8,0x5865f2,0,1.7,0),box(1.5,.7,.06,0x5865f2,0,-1,0),box(.06,.7,1.5,0x5865f2,0,-1,0));
  rocket.visible=false;S.add(plane,rocket);
  const want=new THREE.Euler(0,0,0,'YXZ'),rad=Math.PI/180;
  pose=l=>{const roll=l.roll||0,pitch=l.pitch||0,head=l.heading??40;
    want.set(pitch*rad,-head*rad,-roll*rad);
    if(rocket.visible)want.set(pitch*rad/3,0,-roll*rad/4);
    $('att').textContent=rocket.visible?`Tilt ${Math.round(Math.hypot(pitch/3,roll/4))}° from vertical`:`Roll ${roll}°, pitch ${pitch}°, heading ${head}°`};
  $('model').onclick=e=>{rocket.visible=!rocket.visible;plane.visible=!rocket.visible;e.target.textContent=rocket.visible?'Show plane':'Show rocket';pose(log.at(-1)||{})};
  const q=new THREE.Quaternion();
  (function tick(){requestAnimationFrame(tick);const w=el.clientWidth;
    if(R.domElement.width!==w){R.setSize(w,w*.5,false);R.domElement.style.width='100%'}
    q.setFromEuler(want);plane.quaternion.slerp(q,.08);rocket.quaternion.slerp(q,.08);R.render(S,C)})();
}else $('att').textContent='3D view needs internet. Reload when online.';
let timer,log=[],s;
const reset=()=>{s={t:0,x:0,y:0,alt:0,hd:40,v:12.6,mah:0};log=[]};
const P={speed:48,bank:8,climb:0,wind:0,from:270,drain:1,interf:0,motor:true,gps:true};
function step(){
  s.t++;s.hd=(s.hd+P.bank*.3+Math.random()*4-2+360)%360;
  const climbing=P.motor&&s.t<30,rate=(P.motor?(climbing?4:0):-1.5)+P.climb;
  s.alt=Math.max(0,s.alt+rate+Math.random()-.5);
  const landed=!s.alt&&s.t>5&&rate<=0,air=landed?0:P.speed+Math.random()*4-2,rad=Math.PI/180;
  const vx=Math.sin(s.hd*rad)*air-(landed?0:Math.sin(P.from*rad)*P.wind);
  const vy=Math.cos(s.hd*rad)*air-(landed?0:Math.cos(P.from*rad)*P.wind);
  s.x+=vx/3.6;s.y+=vy/3.6;
  const amps=!P.motor?.3:climbing?12:Math.max(.5,3+P.climb+(P.speed-48)/10+Math.random());
  s.mah+=amps*P.drain/3.6;s.v=Math.max(9,12.6-s.mah/1000);
  const prev=log.at(-1),x=P.gps?s.x:prev?.x_m||0,y=P.gps?s.y:prev?.y_m||0,dist=Math.hypot(x,y);
  log.push({time_s:s.t,x_m:Math.round(x),y_m:Math.round(y),alt_m:Math.round(s.alt),speed_kmh:P.gps?Math.round(Math.hypot(vx,vy)):0,heading:Math.round(s.hd),volts:s.v.toFixed(2),amps:amps.toFixed(1),mah:Math.round(s.mah),link_pct:Math.max(0,Math.round(100-dist/40-P.interf-Math.random()*5)),roll:landed?0:Math.round(P.bank+Math.sin(s.t/3)*4),pitch:landed?0:Math.round(Math.max(-60,Math.min(60,rate*5))),dist_m:Math.round(dist)});
  draw();
}
function line(id,pts,home,c2='--acc'){
  const c=$(id),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);
  g.strokeStyle=col(c2);g.lineWidth=3;g.beginPath();
  pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke();
  if(home){g.fillStyle=col('--ink');g.beginPath();g.arc(...home,6,0,7);g.fill()}
}
function draw(){
  const l=log.at(-1)||{};
  tiles('tele',[['Time s',l.time_s||0],['Battery V',l.volts||'12.60'],['Current A',l.amps||0],['Used mAh',l.mah||0],['Altitude m',l.alt_m||0],['Speed km/h',l.speed_kmh||0],['Heading',(l.heading||0)+'°'],['Home dist m',l.dist_m||0],['Link',(l.link_pct??100)+'%']]);
  if(!live)$('warn').textContent=[!P.motor&&'Motor off',!P.gps&&'GPS lost',l.volts<10.5&&'Low battery: land now',l.link_pct<50&&'Weak link: turn back'].filter(Boolean).join(' · ');
  $('warn').style.color=col('--bad');
  const k=170/Math.max(100,...log.map(p=>Math.max(Math.abs(p.x_m),Math.abs(p.y_m))));
  line('map',[[300,180],...log.map(p=>[300+p.x_m*k,180-p.y_m*k])],[300,180],'--map');
  for(const [id,key] of G)chart(id,[log.map(p=>+p[key])],['--'+id]);
  pose(l);
}
$('run').onclick=e=>{
  if(timer){clearInterval(timer);timer=0;e.target.textContent='Resume flight'}
  else{timer=setInterval(step,1000);e.target.textContent='Pause flight'}
};
$('save').onclick=()=>{
  if(!log.length){$('warn').textContent='Start a flight first to record a log.';return}
  const csv=[Object.keys(log[0]),...log.map(Object.values)].map(r=>r.join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='flight-log.csv';a.click();
};
reset();draw();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');

const ch=new BroadcastChannel('glider-sim');
ch.onmessage=({data:m})=>{
  if(m.p){Object.assign(P,m.p);draw()}
  if((m.cmd==='start'&&!timer)||(m.cmd==='pause'&&timer))$('run').click();
  if(m.cmd==='reset'){if(timer)$('run').click();reset();draw();$('run').textContent='Start flight'}
};
ch.postMessage({hello:1});

let live=false,home=null;
const shown=draw;
draw=()=>{shown();if(!live)return;const l=log.at(-1);
  const v=(x,u='')=>x===''?'–':x+u;
  tiles('tele',[['Time s',l.time_s],['Battery V',v(l.volts)],['Current A',v(l.amps)],['Altitude m',v(l.alt_m)],['Speed km/h',v(l.speed_kmh)],['Heading',v(l.heading,'°')],['Home dist m',l.dist_m]]);
  $('warn').textContent=l.volts!==''&&l.volts<10.5?'Low battery: land now':'';};
setInterval(async()=>{
  let t;try{t=await(await fetch('telemetry')).json()}catch(e){t={status:'Not connected'}}
  if(t.lat==null){if(live){if(t.status.startsWith('Not')){live=false;reset();draw()}else $('warn').textContent='Vehicle link lost'}return}
  if(!live){live=true;if(timer)$('run').click();reset();home=null}
  if(t.age>5){$('warn').textContent='Vehicle signal lost: showing last values';return}
  home=home||[t.lat,t.lon];s.t++;
  const x=(t.lon-home[1])*111320*Math.cos(home[0]*Math.PI/180),y=(t.lat-home[0])*111320;
  const n=(a,d=0)=>a==null?'':+a.toFixed(d);
  log.push({time_s:s.t,x_m:Math.round(x),y_m:Math.round(y),alt_m:n(t.alt),speed_kmh:n(t.speed),heading:n(t.heading),volts:n(t.volts,2),amps:n(t.amps,1),mah:'',link_pct:'',roll:n(t.roll),pitch:n(t.pitch),dist_m:Math.round(Math.hypot(x,y))});
  if(log.length>600)log.shift();
  draw();
},1000);
