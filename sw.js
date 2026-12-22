/**
 * 서비스워커 — 오프라인에서도 앱이 열리게 합니다.
 *
 * 앱은 파일 몇 개뿐이고 기록은 브라우저 저장소에 있으므로, 설치할 때 통째로
 * 받아 두고(캐시) 그다음부터는 캐시에서 바로 띄웁니다.
 *
 * **새 버전을 올릴 때는 아래 VERSION 을 꼭 올리세요.** 그래야 기기에 남아 있던
 * 옛 파일을 버리고 새것을 받습니다. (기록은 캐시가 아니라 localStorage 에 있어서
 * 캐시를 지워도 사라지지 않습니다.)
 */
var VERSION = 'v3';   // v3: 네잎클로버 테마 + 새 아이콘
var CACHE = 'woorijib-' + VERSION;

var ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) {
          return k === CACHE ? null : caches.delete(k);   // 옛 버전 캐시 치우기
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  /*
   * 화면 자체(HTML)는 **새것을 먼저** 받아 봅니다. 그래야 앱을 고쳤을 때
   * 바로 반영됩니다. 인터넷이 없으면 캐시에 있는 것으로 엽니다.
   */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(function (res) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
          return res;
        })
        .catch(function () {
          return caches.match('./index.html').then(function (r) {
            return r || caches.match('./');
          });
        })
    );
    return;
  }

  // 나머지(아이콘 등)는 캐시가 있으면 캐시로, 없으면 받아서 넣어 둡니다
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
