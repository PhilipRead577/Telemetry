const base={speed:48,bank:8,climb:0,wind:0,from:270,drain:1,interf:0,motor:true,gps:true};
const scenarios={'Calm morning':{},'Strong crosswind':{wind:35,from:0},'Low battery':{drain:8},'Weak radio link':{interf:55},'Motor failure':{motor:false},'GPS loss':{gps:false},'Steep dive':{climb:-8,speed:90},'Thermal lift':{climb:3,bank:25}};
const ranges=[['speed','Airspeed km/h',0,120],['bank','Bank °',-45,45],['climb','Extra climb m/s',-10,10],['wind','Wind km/h',0,60],['from','Wind from °',0,359],['drain','Battery drain ×',1,15],['interf','Interference %',0,100]];
const ch=new BroadcastChannel('glider-sim'),P={...base},box=document.getElementById('ctl');
const send=()=>ch.postMessage({p:P});
function build(){
  box.innerHTML=ranges.map(([k,n,a,b])=>`<label class="row">${n} <b>${P[k]}</b><input type="range" data-k="${k}" min="${a}" max="${b}" value="${P[k]}"></label>`).join('')
   +[['motor','Motor working'],['gps','GPS working']].map(([k,n])=>`<label class="row"><span><input type="checkbox" data-k="${k}" ${P[k]?'checked':''}> ${n}</span></label>`).join('');
}
box.oninput=e=>{const i=e.target,k=i.dataset.k;P[k]=i.type==='checkbox'?i.checked:+i.value;
  if(i.type==='range')i.parentNode.querySelector('b').textContent=i.value;send()};
for(const [n,v] of Object.entries(scenarios)){const b=document.createElement('button');b.className='ghost';b.textContent=n;
  b.onclick=()=>{Object.assign(P,base,v);build();send()};document.getElementById('sc').append(b,' ')}
document.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>ch.postMessage({cmd:b.dataset.c}));
ch.onmessage=e=>{if(e.data.hello)send()};
build();send();
