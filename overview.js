$('reset').onclick=()=>{clearInterval(timer);timer=0;reset();draw();$('run').textContent='Start flight'};
setInterval(()=>{const l=log.at(-1)||{},t=l.time_s||0,r=l.roll||0,p=l.pitch||0;
  $('clock').textContent='T+'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
  $('phase').textContent=!t?'Pre-launch':!timer?'Paused':t<30?'Climb':t<=40?'Cruise':'Turning';
  tiles('surf',[['Left aileron',Math.round(r/2)+'°'],['Right aileron',Math.round(-r/2)+'°'],['Elevator',Math.round(p/2)+'°'],['Rudder',Math.round(r/5)+'°']]);
},500);
let waiting=false;
async function wx(){
  if(waiting||document.hidden)return;waiting=true;
  try{const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=-1.286&longitude=36.817&current=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,precipitation');
    if(!r.ok)throw 0;const c=(await r.json()).current;
    tiles('wxnow',[['Temp °C',c.temperature_2m],['Wind km/h',c.wind_speed_10m],['Gusts km/h',c.wind_gusts_10m],['From',c.wind_direction_10m+'°'],['Cloud %',c.cloud_cover],['Rain mm',c.precipitation]]);
    $('wxstamp').textContent='Nairobi, checked '+new Date().toLocaleTimeString();
  }catch(e){$('wxstamp').textContent='Weather did not load'}
  waiting=false;
}
wx();setInterval(wx,5000);
