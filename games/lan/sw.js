// 离线联机试验页的离线缓存。只管 games/lan/ 这一个目录（注册时 scope 就是这里），
// 不接管博客和其他游戏页面；缓存名都以 "lan-" 开头，升级时只删自己的旧缓存。
// 有网时先取网络（3 秒没回就用本机副本），断网时直接用本机副本。
"use strict";

const VERSION = "lan-2026121301";
const FILES = ["./", "./index.html", "./lan.css", "./lan.js", "../js/vendor/qrcode.js", "../js/vendor/jsqr.js"];
const URLS = new Set(FILES.map((f) => new URL(f, self.registration.scope).href));

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(FILES.map((f) => new Request(new URL(f, self.registration.scope), { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("lan-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  url.search = "";
  url.hash = "";
  if (!URLS.has(url.href)) return; // 不是本页的文件，照常走网络
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const res = await withTimeout(fetch(req, { cache: "no-cache" }), 3000);
      if (res.ok) cache.put(url.href, res.clone());
      return res;
    } catch {
      const hit = await cache.match(url.href);
      if (hit) return hit;
      throw new Error("offline and not cached");
    }
  })());
});

// 页面问「离线副本齐不齐」
self.addEventListener("message", (e) => {
  if (e.data !== "status" || !e.ports[0]) return;
  caches.open(VERSION)
    .then((c) => Promise.all([...URLS].map((u) => c.match(u))))
    .then((hits) => e.ports[0].postMessage({ version: VERSION, ready: hits.every(Boolean) }))
    .catch(() => e.ports[0].postMessage({ version: VERSION, ready: false }));
});
