/* Service Worker VICTOIRE & MAT. Le marqueur de version ci-dessous est remplacé par une empreinte des fichiers (serveur ou scripts/stamp.js) :
   chaque nouvelle version crée un nouveau cache et attend l'accord de l'utilisateur avant d'être activée. */
const BUILD='__BUILD__';
const CACHE='vem-'+BUILD,FONTS='vem-fonts';
const ASSETS=['./','index.html','css/app.css','js/chess-core.js','js/engine-client.js','js/engine-worker.js','js/app.js','js/pwa.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png','icons/favicon.svg'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(u=>new Request(u,{cache:'reload'})))));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('vem-')&&k!==CACHE&&k!==FONTS).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting();if(e.data==='GET_BUILD'&&e.source)e.source.postMessage({build:BUILD});});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin===location.origin){
    if(u.pathname.startsWith('/api/')||u.pathname.includes('/api/'))return;      // l'API n'est jamais mise en cache
    if(r.mode==='navigate'){
      e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put('index.html',cp));}return res;}).catch(()=>caches.match('index.html')));
      return;
    }
    e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>hit||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp));}return res;})));
    return;
  }
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.open(FONTS).then(c=>c.match(r).then(hit=>{
      const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res;}).catch(()=>hit);
      return hit||net;
    })));
  }
});
