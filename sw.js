const C='ankommen-ddc43bc311',F=['./','lexend.woff2','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ankommen-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Seite: zuerst Netz, damit Updates beim naechsten Oeffnen da sind; ohne Netz aus dem Speicher.
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 if(e.request.mode==='navigate')e.respondWith(fetch(e.request,{cache:'no-cache',signal:AbortSignal.timeout(4000)}).then(r=>{if(!r.ok)throw 0;const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put('./',k)));return r}).catch(()=>caches.match('./')));
 else e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
// Die Morgennachricht entsteht auf dem Handy aus dem dort gespeicherten Plan. Darin stehen nur Uhrzeiten, keine Inhalte.
const morgen=async()=>{let p=null;try{p=await(await(await caches.open('sanft-plan')).match('./tagesplan')).json()}catch{}
 const n=new Date(),y=x=>String(x).padStart(2,'0'),d=p&&(p.t?.[n.getFullYear()+'-'+y(n.getMonth()+1)+'-'+y(n.getDate())]||p.w[(n.getDay()+6)%7]);if(!p||!d&&!Object.keys(p.w).length)return'Magst du heute eure Woche planen? Es geht in kleinen Schritten.';
 const m=new Date(n.getFullYear(),n.getMonth(),n.getDate()-(n.getDay()+6)%7),z=x=>String(x).padStart(2,'0'),neu=p.wk!==m.getFullYear()+'-'+z(m.getMonth()+1)+'-'+z(m.getDate());
 return(d?`Heute um ${d.u} Uhr: ${d.s?'Zeit für dich':'Zeit zu zweit'}. Dazu drei kleine Momente.`:'Heute ist nichts Großes geplant. Drei kleine Momente reichen, zusammen etwa 5 Minuten.')+(neu?' Passt euer Wochenplan noch?':'')};
// Die Vorwarnung gilt nur, wenn der Termin heute noch so im Plan steht.
const gilt=async u=>{try{const p=await(await(await caches.open('sanft-plan')).match('./tagesplan')).json(),n=new Date(),y=x=>String(x).padStart(2,'0'),h=n.getFullYear()+'-'+y(n.getMonth()+1)+'-'+y(n.getDate()),d=p.t?.[h]||p.w[(n.getDay()+6)%7];return p.x!==h&&p.r!=='er'&&!!d&&!d.s&&d.u===u}catch{return true}};
// Ein Weckruf ohne Inhalt kommt vom anderen Handy. Die App holt das Neue dann selbst ab.
self.addEventListener('push',e=>{let neu=null;try{const j=e.data?.json();if(j?.art==='neu')neu=j}catch{}if(!e.data||neu){e.waitUntil((async()=>{let offen=false;for(const c of await self.clients.matchAll({type:'window'})){c.postMessage('#holen');offen||=c.visibilityState==='visible'}if(!offen)self.navigator.setAppBadge?.().catch(()=>{});if(!offen)await self.registration.showNotification(neu?.titel||'Neues in Ankommen',{body:neu?.text||'Tippe, um es anzusehen.',icon:'icon-192.png',tag:neu&&!neu.c?'neues-plan':'neues',renotify:true,data:'#neues'})})());return}
 let d={};try{d=e.data.json()}catch{}const f=d.art==='morgen',vor=d.art==='vor';e.waitUntil((async()=>{if(vor&&!await gilt(d.u))return;return self.registration.showNotification(d.titel||'Ein Rätsel wartet',{body:f?await morgen():d.text||'Magst du kurz knobeln?',icon:'icon-192.png',tag:f?'morgen':vor?'vor':'raetsel',renotify:vor,data:d.ziel||''})})())});
self.addEventListener('notificationclick',e=>{e.notification.close();const h=e.notification.data;e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>{if(l[0]){l[0].postMessage(h);return l[0].focus()}return self.clients.openWindow('./'+h)}))});
