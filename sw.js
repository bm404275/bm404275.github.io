/* MOLOTOF X service worker. HTML is never cached: pages always come from the network.
   Only static assets are cached. Bump VERSION to drop every old cache. */
var VERSION='mx-v1';
var CACHE='mx-assets-'+VERSION;
var SHELL=['/offline.html','/mx-mark.png','/favicon.png','/icon-192.png','/icon-512.png','/apple-touch-icon.png'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(SHELL.map(function(p){
      return fetch(p,{cache:'reload'}).then(function(res){
        if(!res.ok)throw new Error(p);
        // Cloudflare redirects /offline.html to /offline; a redirected response cannot answer a navigation, so store a clean copy
        return res.blob().then(function(b){return c.put(p,new Response(b,{status:200,headers:{'Content-Type':res.headers.get('Content-Type')||'application/octet-stream'}}))});
      });
    }));
  }).then(function(){return self.skipWaiting()}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});
var STATIC=/\.(?:png|jpe?g|svg|webp|gif|ico|woff2?|webmanifest)$/i;
self.addEventListener('fetch',function(e){
  var r=e.request;
  if(r.method!=='GET')return;
  var u=new URL(r.url);
  if(u.origin!==location.origin)return;               // Supabase, fonts, YouTube: untouched
  if(/\.(?:apk|pdf|mp4)$/i.test(u.pathname)||r.headers.has('range'))return;
  if(r.mode==='navigate'||r.destination==='document'){
    e.respondWith(fetch(r,{cache:'no-store'}).catch(function(){
      return caches.match('/offline.html').then(function(m){return m||new Response('Offline',{status:503})});
    }));
    return;
  }
  if(u.pathname==='/sw.js')return;
  if(STATIC.test(u.pathname)){
    // cache first, refresh in the background so an edited image shows up on the next visit
    e.respondWith(caches.open(CACHE).then(function(c){
      return c.match(r).then(function(hit){
        var net=fetch(r).then(function(res){if(res&&res.ok)c.put(r,res.clone());return res}).catch(function(){return hit});
        return hit||net;
      });
    }));
  }
});
