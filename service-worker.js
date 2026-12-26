const CACHE="my-franchupb-shell-v45";
const CORE=["/","/index.html","/calendario.html","/ahorro.html","/horarios.html","/materias.html","/notas.html","/fechas.html","/cuenta.html","/filmoteca.html","/extras.html","/estilos.css","/premium.css","/premium-v2.css","/premium-v3.css","/theme.js","/index.js","/calendario.js","/ahorro.js","/horarios.js","/materias.js","/organizador.js","/cuenta.js","/filmoteca.js","/extras.js","/nube.js","/integraciones.js","/firebase-config.js","/manifest.json","/icono-app.svg","/icono-app-180.png"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting()));});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);if(req.method!=="GET"||url.origin!==self.location.origin)return;
 const asset=/\.(?:css|js|svg|png|webp|jpg|jpeg|woff2?)$/i.test(url.pathname);
 if(asset){event.respondWith(caches.open(CACHE).then(async cache=>{const cached=await cache.match(req,{ignoreSearch:true});if(cached)return cached;const res=await fetch(req);if(res.ok)await cache.put(url.pathname,res.clone());return res;}));return;}
 event.respondWith(fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(cache=>cache.put(req,copy));}return res;}).catch(()=>caches.match(req)||caches.match("/index.html")));
});