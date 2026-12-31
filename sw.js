const CACHE = 'quickquote-pdf16-20261230';
const ASSETS = ['./','./index.html','./styles.css?v=pdf16','./app.js?v=pdf16','./pdf-brand-v1.js','./OFL-Montserrat.txt','./manifest.webmanifest?v=brand8','./am-icon-192-v8.png','./am-icon-512-v8.png','./apple-touch-icon-am-v8.png','./am-header-mark-v6.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(f=>new Request(new URL(f,self.location.href),{cache:"reload"})))).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('quickquote-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 e.respondWith(fetch(e.request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(e.request,copy)).catch(()=>{});}return response;}).catch(async()=>await caches.match(e.request)||(e.request.mode==='navigate'?await caches.match('./index.html'):Response.error())));
});
