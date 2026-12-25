/* Keeps the big files on the phone so the game opens fast. Versioned files (?v=) never change, so they come from
   the cache; the page itself always asks the network first, so updates still arrive right away. */
const BOX='dodge-knife-9';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('dodge-knife-')&&n!==BOX).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const keep=r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(BOX).then(b=>b.put(e.request,c)))}return r};
  if(u.searchParams.has('v'))e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(keep)));
  else if(e.request.mode==='navigate')e.respondWith(fetch(e.request).then(keep).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
