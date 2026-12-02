// 츠기 오프라인 캐시 (서비스 워커, 웹만). scripts/build-sw.mjs가 아래 두 목록을 채워 dist/sw.js로 낸다.
// 한 번 연 화면·콘텐츠·그림을 기기에 두어, 여행지에서 연결이 끊기거나 느려도 발견·상세·저장 화면이 뜬다.
// 지도 타일·글꼴·통계처럼 다른 사이트에서 오는 것은 건드리지 않는다(오프라인에서는 지도 대신 「목록으로 보기」).
//
//   첫 화면(/)·content.json   연결 먼저, TIMEOUT_MS 안에 답이 없거나 실패하면 캐시 (받은 것은 캐시에 덮어쓴다)
//   장소 페이지(/p/<id>/)     연결 먼저, 안 되면 캐시의 첫 화면 — 앱이 주소를 보고 그 장소를 연다(lib/router.ts adoptPathEntry)
//   /assets/ (이름에 해시)    캐시 먼저. 지금 빌드에 없는 파일은 새 워커가 켜질 때 지운다
//   /images/·아이콘           캐시를 바로 주고 뒤에서 새로 받아 둔다
//
// 문제가 생겨 끄려면: 이 파일을 `self.addEventListener('activate', () => self.registration.unregister())`와
// 캐시 삭제만 남긴 내용으로 바꿔 배포한다. 파일을 그냥 지우면 이미 설치된 기기에서는 계속 돈다.
const CORE = /*CORE*/ []; // 설치할 때 받아 둘 것: 첫 화면, 앱 JS·CSS, content.json, 아이콘
const ASSETS = /*ASSETS*/ []; // 지금 빌드의 /assets/ 파일 전부
const SHELL = 'tsugi-shell-v1';
const IMAGES = 'tsugi-images-v1';
const STATIC = ['/icon.svg', '/manifest.webmanifest', '/favicon-32.png', '/apple-touch-icon.png'];
const TIMEOUT_MS = 3000;
const PLACE_PAGE = /^\/p\/[a-z0-9][a-z0-9-]*\/$/;
// 캐시는 경로로만 찾는다. 서버가 Vary 헤더를 붙이면 설치 때 받은 것과 화면이 청하는 것이 서로 다른 응답으로 취급돼 찾지 못한다.
const lookup = (cache, path) => cache.match(path, { ignoreVary: true, ignoreSearch: true });

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await Promise.all(
        CORE.map(async (url) => {
          // 이름에 해시가 붙은 파일은 내용이 바뀌지 않으니 이미 있으면 다시 받지 않는다.
          if (url.startsWith('/assets/') && (await lookup(cache, url))) return;
          const res = await fetch(url, { cache: 'no-cache' });
          if (!res.ok) throw new Error(`${url} ${res.status}`);
          await cache.put(url, res);
        }),
      );
      // 캐시 규칙은 버전이 달라도 같아서, 열려 있는 화면을 기다리지 않고 바로 바꾼다.
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      for (const req of await cache.keys()) {
        const path = new URL(req.url).pathname;
        if (path.startsWith('/assets/') && !ASSETS.includes(path)) await cache.delete(req);
      }
      await self.clients.claim();
    })(),
  );
});

// 화면이 뜬 뒤 앱이 보낸다(lib/channel.ts registerOffline). 카드 그림을 미리 받아 두고, 없어진 카드의 그림은 지운다.
self.addEventListener('message', (event) => {
  if (event.data === 'warm-images') event.waitUntil(warmImages());
});

async function warmImages() {
  const res = await lookup(await caches.open(SHELL), '/content.json');
  if (!res) return;
  const content = await res.json();
  const wanted = new Set(content.places.filter((p) => p.image).map((p) => `/images/${p.image.file}`));
  const cache = await caches.open(IMAGES);
  const have = new Set((await cache.keys()).map((req) => new URL(req.url).pathname));
  for (const path of have) if (!wanted.has(path)) await cache.delete(path);
  const missing = [...wanted].filter((path) => !have.has(path));
  // 여섯 개씩 받는다 (화면이 쓰는 연결을 막지 않게).
  for (let i = 0; i < missing.length; i += 6) {
    await Promise.allSettled(
      missing.slice(i, i + 6).map(async (path) => {
        const r = await fetch(path);
        if (r.ok) await cache.put(path, r);
      }),
    );
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;
  if (req.mode === 'navigate') {
    if (path === '/' || path === '/index.html' || PLACE_PAGE.test(path)) event.respondWith(networkFirst(event, '/', path === '/' || path === '/index.html'));
    return;
  }
  if (path === '/content.json') event.respondWith(networkFirst(event, path, true));
  else if (path.startsWith('/assets/')) event.respondWith(cacheFirst(req));
  else if (path.startsWith('/images/')) event.respondWith(staleWhileRevalidate(event, IMAGES));
  else if (STATIC.includes(path)) event.respondWith(staleWhileRevalidate(event, SHELL));
});

// 연결 먼저. 캐시(key)가 있으면 TIMEOUT_MS만 기다리고, 실패하거나 늦으면 캐시를 준다.
// store가 true면 받은 응답을 key에 덮어쓴다 (장소 페이지는 캐시의 첫 화면을 빌려 쓸 뿐 덮어쓰지 않는다).
async function networkFirst(event, key, store) {
  const cache = await caches.open(SHELL);
  const cached = await lookup(cache, key);
  const fresh = fetch(event.request).then(async (res) => {
    if (store && res.ok) await cache.put(key, res.clone());
    return res;
  });
  if (!cached) return fresh;
  // 늦게 도착해도 캐시는 갱신되게 워커를 살려 둔다.
  event.waitUntil(fresh.catch(() => {}));
  const res = await Promise.race([fresh.catch(() => null), new Promise((done) => setTimeout(() => done(null), TIMEOUT_MS))]);
  // 끝에 /가 없는 주소 등 리다이렉트는 브라우저가 따라가게 그대로 돌려준다.
  return res && (res.ok || res.type === 'opaqueredirect') ? res : cached;
}

async function cacheFirst(request) {
  const cache = await caches.open(SHELL);
  const key = new URL(request.url).pathname;
  const cached = await lookup(cache, key);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) await cache.put(key, res.clone());
  return res;
}

async function staleWhileRevalidate(event, cacheName) {
  const cache = await caches.open(cacheName);
  const key = new URL(event.request.url).pathname;
  const cached = await lookup(cache, key);
  const fresh = fetch(event.request).then(async (res) => {
    if (res.ok) await cache.put(key, res.clone());
    return res;
  });
  if (!cached) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  return cached;
}
