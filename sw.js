/* Service worker : l'application fonctionne hors ligne après la première visite.
   Page : réseau d'abord (les mises à jour arrivent seules), cache en secours.
   Moteur Stockfish, icônes : cache d'abord (gros fichiers qui ne changent pas). */
const V='vem-v1';
const SHELL=['./','index.html','manifest.webmanifest','icons/192.png','icons/512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==location.origin)return;
  const heavy=/\/(engine|icons)\//.test(u.pathname);
  if(heavy){
    e.respondWith(caches.match(r).then(h=>h||fetch(r).then(x=>{if(x.ok){const c=x.clone();caches.open(V).then(k=>k.put(r,c));}return x;})));
  }else{
    e.respondWith(fetch(r).then(x=>{if(x.ok){const c=x.clone();caches.open(V).then(k=>k.put(r,c));}return x;}).catch(()=>caches.match(r).then(h=>h||caches.match('index.html'))));
  }
});
