/* CARE SCALE service worker（ビルド時に生成）
 * - 公開済みのアプリ・コンテンツだけを版付きで precache
 * - /api/ と blob はキャッシュしない（network only / no-store）
 * - 更新時は古いキャッシュを削除
 */
const VERSION = "__VERSION__";
const CACHE = "carescale-" + VERSION;
const PRECACHE = __PRECACHE__;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("carescale-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // AIゲート等はキャッシュしない

  // コンテンツ manifest：ネット優先（失効・更新を早く反映）、オフライン時はキャッシュ
  if (url.pathname === "/content/manifest.json") {
    e.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("/content/manifest.json", copy)); }
          return res;
        })
        .catch(() => caches.match("/content/manifest.json", { ignoreVary: true })),
    );
    return;
  }

  // 画面遷移（SPA）：キャッシュ済みの index を返す
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match("/", { ignoreVary: true })));
    return;
  }

  e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req)));
});

self.addEventListener("message", (e) => {
  if (e.data === "clear-cache") {
    e.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
  }
});
