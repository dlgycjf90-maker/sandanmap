/* 산단맵 서비스 워커 — 앱 화면·자료를 이 기기에 보관해 끊겨도 마지막 화면은 열리게
   · 앱 화면(index.html)·자료(data/*.json): 인터넷 먼저 — 4초 안에 안 오면 보관본, 받을 때마다 보관본 갱신
   · maplibre-gl.js·아이콘: 보관본 먼저(판 번호가 바뀌면 새로 받음) · ver.json·지도 타일·글꼴(다른 주소)은 손대지 않음 */
'use strict';
const BUILD = "704e3e40edc6";
const SHELL = 'sdm-' + BUILD;
const BASE = new URL('./', self.location.href).href;
const ICONS = ['maplibre-gl.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => Promise.all([c.add(BASE)].concat(ICONS.map((f) => c.add(new URL(f, BASE).href).catch(() => { /* 없어도 앱은 열림 */ })))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.indexOf('sdm-') === 0 && k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
function netFirst(req, key) {
  return caches.open(SHELL).then((c) => new Promise((resolve) => {
    let done = false;
    const fall = () => c.match(key, { ignoreSearch: true }).then((r) => { if (!done && r) { done = true; resolve(r); } });
    const t = setTimeout(fall, 4000);
    fetch(req).then((r) => {
      clearTimeout(t);
      if (r.ok) c.put(key, r.clone());
      if (!done) { done = true; resolve(r); }
    }).catch(() => { clearTimeout(t); c.match(key, { ignoreSearch: true }).then((r) => { if (!done) { done = true; resolve(r || Response.error()); } }); });
  }));
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.url.indexOf(BASE) !== 0) return;
  const u = new URL(req.url);
  const p = u.pathname.slice(new URL(BASE).pathname.length);
  if (req.mode === 'navigate' || p === '' || p === 'index.html') { e.respondWith(netFirst(req, BASE)); return; }
  if (/^data\/[a-z]+\.json$/.test(p)) { e.respondWith(netFirst(req, BASE + p)); return; }
  if (ICONS.indexOf(p) >= 0) e.respondWith(caches.match(req).then((r) => r || fetch(req)));
});
