const C='glider-v8',F=['./','index.html','style.css','app.js','mission.html','mission.js','mission.css','connect.html','weather.html','weather.js','overview.html','overview.js','simulator.html','simulator.js','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F))));
self.addEventListener('fetch',e=>{if(new URL(e.request.url).origin===location.origin)e.respondWith(fetch(e.request).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
