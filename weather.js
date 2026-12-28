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
async function weather(){
  try{
    const f='temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,precipitation,surface_pressure,relative_humidity_2m';
    const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent($('lat').value)}&longitude=${encodeURIComponent($('lon').value)}&current=${f}&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,cloud_cover,precipitation_probability&daily=sunrise&forecast_hours=12&timezone=auto`);
    if(!r.ok)throw 0;
    const d=await r.json(),c=d.current,h=d.hourly;
    $('stamp').textContent='Last checked '+new Date().toLocaleTimeString();
    const good=c.wind_speed_10m<20&&c.wind_gusts_10m<30&&c.precipitation===0;
    $('verdict').textContent=good?'Conditions look flyable':'Better to stay grounded';
    $('verdict').style.color=col(good?'--ok':'--bad');
    const next=d.daily.sunrise.find(s=>s>c.time)||d.daily.sunrise.at(-1);
    tiles('now',[['Next sunrise',next.slice(11)],['Temp',c.temperature_2m+' °C'],['Wind km/h',c.wind_speed_10m],['Gusts km/h',c.wind_gusts_10m],['Wind from',c.wind_direction_10m+'°'],['Cloud',c.cloud_cover+'%'],['Rain mm',c.precipitation],['Pressure hPa',c.surface_pressure],['Humidity',c.relative_humidity_2m+'%']]);
    $('hours').innerHTML='<tr><th>Time<th>°C<th>Wind<th>Gust<th>Cloud %<th>Rain %</tr>'+h.time.map((t,i)=>`<tr><td>${t.slice(11)}<td>${h.temperature_2m[i]}<td>${h.wind_speed_10m[i]}<td>${h.wind_gusts_10m[i]}<td>${h.cloud_cover[i]}<td>${h.precipitation_probability[i]}</tr>`).join('');
  }catch(e){
    $('verdict').textContent='Weather did not load. Check your internet and coordinates, then tap Load weather.';
    $('verdict').style.color=col('--bad');
  }
}


async function models(){
  const M=[['ECMWF','ecmwf_ifs025','--acc'],['GFS','gfs_seamless','--ok'],['ICON','icon_seamless','--bad']];
  const lat=(+$('lat').value).toFixed(4),lon=(+$('lon').value).toFixed(4);
  try{const d=await(await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=wind_speed_10m&forecast_hours=24&models=${M.map(m=>m[1])}`)).json();
    chart('cmp',M.map(m=>d.hourly['wind_speed_10m_'+m[1]].filter(v=>v!=null)),M.map(m=>m[2]));
  }catch(e){$('met').textContent='Model comparison did not load.'}
  try{const d=await(await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`)).json();
    const c=d.properties.timeseries[0].data.instant.details;
    $('met').textContent=`MET Norway: ${c.air_temperature} °C, wind ${Math.round(c.wind_speed*3.6)} km/h, cloud ${c.cloud_area_fraction}%`;
  }catch(e){$('met').textContent='MET Norway did not load.'}
  const day=new Date(Date.now()-864e5).toISOString().slice(0,10);
  $('nasa').src=`https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=VIIRS_NOAA20_CorrectedReflectance_TrueColor&STYLES=&CRS=EPSG:4326&BBOX=${+lat-6},${+lon-9},${+lat+6},${+lon+9}&WIDTH=900&HEIGHT=600&FORMAT=image/jpeg&TIME=${day}`;
  $('windy').src=`https://embed.windy.com/embed2.html?lat=${lat}&lon=${lon}&zoom=6&overlay=satellite`;
}
const all=()=>{weather();models()};
$('load').onclick=all;all();
let busy=false;
setInterval(async()=>{if(busy||document.hidden)return;busy=true;await weather();busy=false},5000);
setInterval(()=>{if(!document.hidden)models()},600000);

const esc=t=>String(t).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function warn(text,c){$('alert').textContent=text;$('alert').style.color=col(c)}
async function traffic(){
  try{
    const r=await fetch(`flights?lat=${encodeURIComponent($('lat').value)}&lon=${encodeURIComponent($('lon').value)}`,{signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw 0;
    const d=await r.json();
    if(!d.ok.length)throw 0;
    const near=d.planes.filter(p=>p.km<=10&&(p.alt===null||p.alt<3500));
    if(near.length)warn(`WARNING: ${near.length} low or unknown-height aircraft within 10 km. Do not launch; land if flying.`,'--bad');
    else if(d.planes.length)warn(`Caution: ${d.planes.length} aircraft reported within about 50 km.`,'--gAmp');
    else warn('No aircraft reported. This does not mean the sky is clear. Keep watching.','--mute');
    document.title=near.length?'⚠ Aircraft nearby':'Glider weather';
    $('planes').innerHTML=d.planes.length?'<tr><th>Flight<th>Distance km<th>Height m (sea level)</tr>'+d.planes.slice(0,8).map(p=>`<tr><td>${esc(p.call||p.id)}<td>${p.km}<td>${p.alt??'unknown'}</tr>`).join(''):'';
    $('src').textContent=`Sources answering: ${d.ok.join(', ')}. Not answering: ${d.failed.join(', ')||'none'}. Checked ${new Date().toLocaleTimeString()}`;
  }catch(e){
    warn('FLIGHT DATA UNAVAILABLE. Do not assume the sky is clear. Run the app with python server.py','--bad');
    $('planes').innerHTML='';$('src').textContent='';
  }
  setTimeout(traffic,15000);
}
traffic();
