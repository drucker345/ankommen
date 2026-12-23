const C='ankommen-8e8895299b',F=['./','lexend.woff2','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ankommen-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Seite: zuerst Netz, damit Updates beim naechsten Oeffnen da sind; ohne Netz aus dem Speicher.
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 if(e.request.mode==='navigate')e.respondWith(fetch(e.request,{cache:'no-cache',signal:AbortSignal.timeout(4000)}).then(r=>{if(!r.ok)throw 0;const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put('./',k)));return r}).catch(()=>caches.match('./')));
 else e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(self.registration.showNotification(d.titel||'Ein Rätsel wartet',{body:d.text||'Magst du kurz knobeln?',icon:'icon-192.png',tag:'raetsel',data:d.ziel||''}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const h=e.notification.data;e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>{if(l[0]){l[0].postMessage(h);return l[0].focus()}return self.clients.openWindow('./'+h)}))});
