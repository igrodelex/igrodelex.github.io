/* Service worker «Однозадачность»
   Стратегия: cache-first с фоновым обновлением.
   Приложение полностью клиентское, поэтому кэш покрывает весь офлайн-сценарий. */

var CACHE = 'single-task-v1.6.1';
var ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(cache){
      /* каждый ресурс кладём отдельно: отсутствие одного не ломает установку */
      return Promise.all(ASSETS.map(function(url){
        return cache.add(new Request(url, { cache: 'reload' })).catch(function(){ return null; });
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;

  /* навигация: всегда отдаём index.html из кэша — приложение одноэкранное */
  if (req.mode === 'navigate'){
    e.respondWith(
      caches.match('./index.html').then(function(hit){
        var net = fetch(req).then(function(res){
          if (res && res.ok){
            caches.open(CACHE).then(function(c){ c.put('./index.html', res.clone()); });
          }
          return res;
        }).catch(function(){ return hit; });
        return hit || net;
      })
    );
    return;
  }

  if (req.method !== 'GET') return;

  e.respondWith(
    caches.match(req).then(function(hit){
      if (hit){
        fetch(req).then(function(res){
          if (res && res.ok){
            caches.open(CACHE).then(function(c){ c.put(req, res.clone()); });
          }
        }).catch(function(){});
        return hit;
      }
      return fetch(req).then(function(res){
        if (res && res.ok && res.type === 'basic'){
          caches.open(CACHE).then(function(c){ c.put(req, res.clone()); });
        }
        return res;
      }).catch(function(){
        return caches.match('./index.html');
      });
    })
  );
});

self.addEventListener('message', function(e){
  if (e.data === 'skip-waiting') self.skipWaiting();
});
