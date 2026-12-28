const key='nextrun-v1', root=self.registration.scope;
const files=['./','index.html','draw.js','calcs.js','dash-shim.js','app.webmanifest','data/acts.json','https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js'].map(x=>new URL(x,root).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const url=e.request.url.split('?')[0];
 if(e.request.method!=='GET'||!files.includes(url))return;
 e.respondWith((async()=>{
 const c=await caches.open(key);
 try{
 const r=await fetch(e.request);
 if(r.ok||r.type==='opaque'){try{await c.put(url,r.clone())}catch{} return r}
 throw Error();
 }catch{
 const old=await c.match(url);
 if(!old)return Response.error();
 if(url.endsWith('acts.json'))return new Response(await old.text(),{headers:{'Content-Type':'application/json','X-Offline':'1'}});
 return old;
 }
 })());
});
