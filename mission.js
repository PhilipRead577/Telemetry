const $=i=>document.getElementById(i);
// key, label, unit ('spd' follows the unit selector), modes, gauge maximum
const M=[['alt','Altitude','m','rp',1000],['gnd','Ground speed','spd','rp',150],['air','Airspeed','spd','p',40],['g','G force','g','r'],['vs','Climb (+) / sink (−)','m/s','rp'],['baro','Barometer','m','r'],['gps','GPS altitude','m','rp'],
['roll','Roll / bank','°','rp'],['pitch','Pitch','°','rp'],['yaw','Yaw / heading','°','rp'],['aoa','Angle of attack','°','p'],['glide','Glide ratio',':1','p'],['dist','Distance from pad','m','rp'],['rssi','RSSI','','rp'],['loss','Packet loss','%','rp'],
['burn','Burn time','s','r'],['coast','Coast time','s','r'],['temp','Motor / ESC temp','°C','p'],['rpm','RPM','','p'],['ail','Aileron','µs','p'],['elev','Elevator','µs','p'],['thr','Throttle','µs','p'],['rud','Rudder','µs','p']];
let data=[],events=[],timer,flight={},pad=null,expanded=null;
const mode=()=>$('mode').value,unit=()=>+$('unit').value;
const show=(m,v)=>v==null?'–':(m[2]==='spd'?v*unit():v).toFixed(['g','glide'].includes(m[0])?1:0);
const uname=m=>m[2]==='spd'?$('unit').selectedOptions[0].text:m[2];

function build(){
  $('tiles').innerHTML=M.filter(m=>m[3].includes(mode()[0])).map(m=>`<button class="tile" data-k="${m[0]}"><span>${m[1]}</span>${m[4]?'<svg viewBox="0 0 120 66"><path d="M10 60A50 50 0 0 1 110 60"/><path class="v" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" d="M10 60A50 50 0 0 1 110 60"/></svg>':''}<b id="v_${m[0]}">–</b></button>`).join('');
}
$('tiles').onclick=e=>{const t=e.target.closest('.tile');if(!t)return;expanded=M.find(m=>m[0]===t.dataset.k);$('big').showModal();graph(data.length)};
function graph(n){
  if(!expanded||!$('big').open)return;
  const d=data.slice(0,n).map(p=>p[expanded[0]]).filter(v=>v!=null).map(v=>expanded[2]==='spd'?v*unit():v),g=$('bc').getContext('2d');
  g.clearRect(0,0,800,320);$('bt').textContent=`${expanded[1]} (${uname(expanded)})`;g.fillStyle='#949ba4';g.font='18px system-ui';
  if(!d.length){g.fillText('No data from this sensor yet',40,160);return}
  const lo=Math.min(...d),hi=Math.max(...d,lo+1);g.fillText(hi.toFixed(1),0,20);g.fillText(lo.toFixed(1),0,315);
  g.strokeStyle='#00a8fc';g.lineWidth=3;g.beginPath();d.forEach((v,i)=>g.lineTo(60+i*730/Math.max(1,d.length-1),300-(v-lo)*280/(hi-lo)));g.stroke();
}

let map,path,dot,pin;
if(window.L){map=L.map('map').setView([-1.286,36.817],14);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);
  path=L.polyline([],{color:'#eb459e',weight:4}).addTo(map);dot=L.circleMarker([0,0],{radius:7,color:'#fff'});pin=L.marker([0,0])}
else $('map').textContent='Map needs internet.';

function render(n){
  const p=data[n-1]||{};
  for(const m of M){const el=$('v_'+m[0]);if(!el)continue;el.textContent=show(m,p[m[0]])+' '+uname(m);
    if(m[4])el.parentNode.querySelector('.v').style.strokeDashoffset=100-Math.min(100,Math.max(0,(p[m[0]]||0)/m[4]*100))}
  if(map){const pts=data.slice(0,n).filter(q=>q.lat!=null).map(q=>[q.lat,q.lon]);path.setLatLngs(pts);
    if(pts.length){dot.setLatLng(pts.at(-1)).addTo(map);pin.setLatLng(pts[0]).addTo(map).bindTooltip('Launch pad');if(!map.getBounds().contains(pts.at(-1)))map.panTo(pts.at(-1))}}
  $('events').innerHTML=events.filter(e=>e.t<=(p.t??0)).map(e=>`<li>T+${e.t.toFixed(1)} s: ${e.text.replace(/</g,'&lt;')}</li>`).join('');
  graph(n);
}
const log=(text,key=text)=>{if(flight[key])return;flight[key]=data.at(-1).t||.001;events.push({t:data.at(-1).t,text})};

function add(p){
  if(!pad&&p.lat!=null){pad=[p.lat,p.lon];wind()}
  p.dist=pad&&p.lat!=null?Math.hypot(p.lat-pad[0],(p.lon-pad[1])*Math.cos(pad[0]*Math.PI/180))*111320:null;
  const old=data.at(-1);
  if(p.vs==null&&old&&p.alt!=null&&p.t>old.t)p.vs=(old.vs||0)*.6+(p.alt-old.alt)/(p.t-old.t)*.4;
  if(p.g==null&&old&&p.vs!=null&&old.vs!=null&&p.t>old.t)p.g=1+(p.vs-old.vs)/(p.t-old.t)/9.81;
  p.glide=mode()==='plane'&&p.vs<-.3&&p.gnd!=null?p.gnd/-p.vs:null;
  data.push(p);
  flight.max=Math.max(flight.max||0,p.alt||0);
  if(mode()==='rocket'){
    if(p.alt>10&&p.vs>15)log('Liftoff detected','up');
    if(flight.up&&p.g<.5)log('Motor burnout','out');
    if(flight.up&&p.vs<0&&p.alt<flight.max-3)log(`Apogee, ${flight.max.toFixed(0)} m`,'top');
    if(flight.top&&p.vs<-12)flight.fast=1;
    if(flight.fast&&p.vs>-9&&p.alt>20)log('Descent slowed (main chute?)','main');
    p.burn=flight.up?(flight.out||p.t)-flight.up:null;p.coast=flight.out?(flight.top||p.t)-flight.out:null;
  }else if(p.alt>5)log('Airborne','up');
  if(flight.up&&p.alt<3&&Math.abs(p.vs)<.7&&p.t-flight.up>8)log('Landed','down');
  if(p.loss>20)log('High packet loss','lossy');
  if(p.temp>80)log('Motor or ESC hot','hot');
  if(p.event)log(p.event);
  render(data.length);$('scrub').max=$('scrub').value=data.length;
}

function reset(){clearInterval(timer);timer=0;data=[];events=[];flight={};pad=null;build();render(0)}
const noise=a=>(Math.random()-.5)*a;
$('sim').onclick=()=>{
  reset();let t=0,h=0,v=0,x=0,y=0,drogue=0,main=0,fused=0;const rocket=mode()==='rocket';
  timer=setInterval(()=>{
    const dt=.2;t+=dt;let a=0,event=null,hd;
    if(rocket){
      a=t<1?0:t<3.5?60:-9.81-.002*v*Math.abs(v);v+=a*dt;
      if(!drogue&&t>4&&v<0){drogue=1;event='Drogue deployed (simulated)'}
      if(drogue&&!main&&h<150){main=1;event='Main deployed (simulated)'}
      if(drogue)v=main?-6:-22;
      h=Math.max(0,h+v*dt);if(!h&&t>5)v=0;hd=60;x+=h>0?4*dt:0;y+=h>0?2*dt:0;
    }else{
      v=t<20?3:t<50?0:-1.2;h=Math.max(0,h+v*dt);if(!h&&t>50)v=0;hd=(t*4)%360;
      if(h){x+=Math.sin(hd*Math.PI/180)*14*dt;y+=Math.cos(hd*Math.PI/180)*14*dt}
    }
    const baro=h+noise(2),gps=h+noise(8);fused=.8*(fused+v*dt)+.15*baro+.05*gps;
    const flying=h>0,motor=!rocket&&t<50;
    add({t,alt:Math.max(0,fused),baro,gps,vs:v,g:rocket?(drogue||!flying?1:t<1?1:1+a/9.81):1+noise(.1),lat:-1.286+y/111320,lon:36.817+x/111320,
      gnd:!flying?0:rocket?Math.abs(v):14+noise(1),air:rocket||!flying?null:15+noise(1),aoa:rocket?null:4+noise(1),roll:rocket?noise(6):flying?20+noise(3):0,pitch:rocket?(drogue?noise(20):88+noise(2)):v*3,yaw:hd,
      rssi:Math.round(180-Math.hypot(x,y)/10+noise(8)),loss:Math.max(0,noise(4)+Math.hypot(x,y)/200),temp:rocket?null:motor?35+t:Math.max(30,85-(t-50)),rpm:rocket?null:motor?8200+noise(200):0,
      ail:rocket?null:1540,elev:rocket?null:1500+v*20,thr:rocket?null:motor?1750:1000,rud:rocket?null:1500,event});
    if(flight.down)$('stop').click();
  },200);
};
$('live').onclick=()=>{
  reset();const start=Date.now();let seen='';
  timer=setInterval(async()=>{
    let s;try{s=await(await fetch('telemetry')).json()}catch(e){s={status:'No server. Run server.py or the Windows app.'}}
    if(s.lat==null&&s.alt==null){$('events').textContent=s.status+'. Use the app’s connect page first.';return}
    if(s.age>5){$('events').textContent='Vehicle signal lost';return}
    const sv=s.servo||[],event=s.text&&s.text!==seen?(seen=s.text):null;
    add({t:(Date.now()-start)/1000,alt:s.alt,baro:s.baro,gps:s.gpsalt,lat:s.lat,lon:s.lon,gnd:s.speed==null?null:s.speed/3.6,air:s.air,vs:s.climb,g:s.g,aoa:s.aoa,roll:s.roll,pitch:s.pitch,yaw:s.yaw??s.heading,rssi:s.rssi,loss:s.loss,temp:s.temp,rpm:s.rpm,ail:sv[0],elev:sv[1],thr:sv[2],rud:sv[3],event});
  },500);
};

const sessions=()=>{try{return JSON.parse(localStorage.getItem('flights'))||[]}catch(e){return []}};
function list(){$('history').innerHTML='<option value="">Saved sessions</option>'+sessions().map((s,i)=>`<option value="${i}">${s.name}</option>`).join('')}
$('stop').onclick=()=>{
  if(!timer)return;clearInterval(timer);timer=0;if(!data.length)return;
  const k=Math.ceil(data.length/1500),s={name:new Date().toLocaleString()+' '+mode(),mode:mode(),events,data:data.filter((_,i)=>i%k===0)};
  try{localStorage.setItem('flights',JSON.stringify([s,...sessions()].slice(0,8)));list()}catch(e){alert('Could not save. Export the flight as JSON.')}
};
$('history').onchange=e=>{const s=sessions()[e.target.value];if(!s)return;reset();$('mode').value=s.mode;build();data=s.data;events=s.events;pad=data[0].lat!=null?[data[0].lat,data[0].lon]:null;$('scrub').max=$('scrub').value=data.length;render(data.length)};
$('scrub').oninput=e=>{clearInterval(timer);timer=0;render(+e.target.value)};
$('play').onclick=()=>{if(!data.length)return;clearInterval(timer);let i=1;timer=setInterval(()=>{$('scrub').value=i;render(i);if(++i>data.length){clearInterval(timer);timer=0}},200)};
function save(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=name;a.click()}
$('json').onclick=()=>save('flight.json',JSON.stringify({events,data}));
$('csv').onclick=()=>{if(!data.length)return;const keys=['t','lat','lon',...M.map(m=>m[0])];save('flight.csv',[keys,...data.map(p=>keys.map(k=>p[k]??''))].join('\n'))};
$('mode').onchange=reset;$('unit').onchange=()=>render(data.length);

async function wind(){
  const at=pad||[-1.286,36.817],H=[10,80,120,180];
  try{const c=(await(await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${at[0]}&longitude=${at[1]}&current=${H.map(h=>`wind_speed_${h}m,wind_direction_${h}m`)}`)).json()).current;
    $('wind').innerHTML=H.map(h=>`<div><span>${h} m above ground</span><span>${c[`wind_speed_${h}m`]??'–'} km/h from ${c[`wind_direction_${h}m`]??'–'}°</span></div>`).join('');
  }catch(e){$('wind').textContent='Wind did not load.'}
}
build();list();wind();setInterval(wind,600000);
