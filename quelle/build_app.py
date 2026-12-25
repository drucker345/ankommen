"""Erzeugt die installierbare Handy-Version aus index.html. Aufruf: python3 build_app.py ZIELORDNER"""
import sys, json, hashlib, pathlib
here = pathlib.Path(__file__).parent
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
s = (here / 'index.html').read_text()
def swap(a, b):
    global s
    assert s.count(a) == 1, a
    s = s.replace(a, b)
i = s.index('<meta name="claude:search"'); s = s[:i] + s[s.index('\n', i) + 1:]
i = s.index('<link rel="stylesheet"'); j = s.index('\n', i)
s = s[:i] + '''<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0e3a45">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">''' + s[j:]
swap('<style>', "<style>\n@font-face{font-family:Lexend;src:url(lexend.woff2) format('woff2');font-weight:100 900;font-display:swap}")
# Adresse des Vermittlers. Leere Datei: Die App bleibt beim Abgleich per WhatsApp-Link.
DIENST = (here / 'dienst.txt').read_text().strip()
swap('<main id="m"', f'<script>window.PUSH=true;window.DIENST={json.dumps(DIENST)}</script><main id="m"')
swap('</body>', "<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');navigator.storage?.persist?.().catch(()=>{})</script></body>")
(out / 'index.html').write_text(s)
for f in ('lexend.woff2', 'icon-192.png', 'icon-512.png'):
    (out / f).write_bytes((here / 'assets' / f).read_bytes())
(out / 'manifest.webmanifest').write_text(json.dumps({
    'name': 'Sanft ankommen', 'short_name': 'Ankommen', 'lang': 'de', 'id': './', 'start_url': './', 'scope': './',
    'display': 'standalone', 'background_color': '#0e3a45', 'theme_color': '#0e3a45',
    'icons': [{'src': f'icon-{n}.png', 'sizes': f'{n}x{n}', 'type': 'image/png', 'purpose': p} for n in (192, 512) for p in ('any', 'maskable')]}, ensure_ascii=False, indent=1))
v = hashlib.sha256(s.encode()).hexdigest()[:10]
(out / 'sw.js').write_text('''const C='ankommen-%s',F=['./','lexend.woff2','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ankommen-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Seite: zuerst Netz, damit Updates beim naechsten Oeffnen da sind; ohne Netz aus dem Speicher.
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 if(e.request.mode==='navigate')e.respondWith(fetch(e.request,{cache:'no-cache',signal:AbortSignal.timeout(4000)}).then(r=>{if(!r.ok)throw 0;const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put('./',k)));return r}).catch(()=>caches.match('./')));
 else e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
// Die Morgennachricht entsteht auf dem Handy aus dem dort gespeicherten Plan. Darin stehen nur Uhrzeiten, keine Inhalte.
const morgen=async()=>{let p=null;try{p=await(await(await caches.open('sanft-plan')).match('./tagesplan')).json()}catch{}
 const n=new Date(),y=x=>String(x).padStart(2,'0'),d=p&&(p.t?.[n.getFullYear()+'-'+y(n.getMonth()+1)+'-'+y(n.getDate())]||p.w[(n.getDay()+6)%%7]);if(!p||!d&&!Object.keys(p.w).length)return'Magst du heute eure Woche planen? Es geht in kleinen Schritten.';
 const m=new Date(n.getFullYear(),n.getMonth(),n.getDate()-(n.getDay()+6)%%7),z=x=>String(x).padStart(2,'0'),neu=p.wk!==m.getFullYear()+'-'+z(m.getMonth()+1)+'-'+z(m.getDate());
 return(d?`Heute um ${d.u} Uhr: ${d.s?'Zeit für dich':'Zeit zu zweit'}. Dazu drei kleine Momente.`:'Heute ist nichts Großes geplant. Drei kleine Momente reichen, zusammen etwa 5 Minuten.')+(neu?' Passt euer Wochenplan noch?':'')};
// Die Vorwarnung gilt nur, wenn der Termin heute noch so im Plan steht.
const gilt=async u=>{try{const p=await(await(await caches.open('sanft-plan')).match('./tagesplan')).json(),n=new Date(),y=x=>String(x).padStart(2,'0'),h=n.getFullYear()+'-'+y(n.getMonth()+1)+'-'+y(n.getDate()),d=p.t?.[h]||p.w[(n.getDay()+6)%%7];return p.x!==h&&p.r!=='er'&&!!d&&!d.s&&d.u===u}catch{return true}};
// Ein Weckruf ohne Inhalt kommt vom anderen Handy. Die App holt das Neue dann selbst ab.
self.addEventListener('push',e=>{let neu=null;try{const j=e.data?.json();if(j?.art==='neu')neu=j}catch{}if(!e.data||neu){e.waitUntil((async()=>{let offen=false;for(const c of await self.clients.matchAll({type:'window'})){c.postMessage('#holen');offen||=c.visibilityState==='visible'}if(!offen)self.navigator.setAppBadge?.().catch(()=>{});if(!offen)await self.registration.showNotification(neu?.titel||'Neues in Ankommen',{body:neu?.text||'Tippe, um es anzusehen.',icon:'icon-192.png',tag:neu&&!neu.c?'neues-plan':'neues',renotify:true,data:'#neues'})})());return}
 let d={};try{d=e.data.json()}catch{}const f=d.art==='morgen',vor=d.art==='vor';e.waitUntil((async()=>{if(vor&&!await gilt(d.u))return;return self.registration.showNotification(d.titel||'Ein Rätsel wartet',{body:f?await morgen():d.text||'Magst du kurz knobeln?',icon:'icon-192.png',tag:f?'morgen':vor?'vor':'raetsel',renotify:vor,data:d.ziel||''})})())});
self.addEventListener('notificationclick',e=>{e.notification.close();const h=e.notification.data;e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>{if(l[0]){l[0].postMessage(h);return l[0].focus()}return self.clients.openWindow('./'+h)}))});
''' % v)
(out / '.nojekyll').write_text('')
print('fertig', v)
