/* 산단맵 서비스 워커 — 앱 화면·자료를 이 기기에 보관해 끊겨도 마지막 화면은 열리게
   · 앱 화면(index.html)·자료(data/*.json): 인터넷 먼저 — 4초 안에 안 오면 보관본, 받을 때마다 보관본 갱신
   · maplibre-gl.js·아이콘: 보관본 먼저(판 번호가 바뀌면 새로 받음) · ver.json·지도 타일·글꼴(다른 주소)은 손대지 않음 */
'use strict';
const BUILD = "544d61ac6bdb";
const SHELL = 'sdm-' + BUILD;
/* 0.9.11 자료는 판과 상관없는 칸에 — 전에는 판(매시 자동 갱신마다 바뀜)이 바뀔 때 옛 칸과 함께 지워져, 끊기면 '자료를 못 받았어요'만 나왔음 */
const DATA = 'sdm-data';
const BASE = new URL('./', self.location.href).href;
const ICONS = ['maplibre-gl.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png', 'data/sdm_core.wasm'];   /* 0.9.14 계산 파일(러스트)도 화면 판과 짝을 맞춰 보관 */

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => Promise.all([c.add(BASE)].concat(ICONS.map((f) => c.add(new URL(f, BASE).href).catch(() => { /* 없어도 앱은 열림 */ })))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.indexOf('sdm-') === 0 && k !== SHELL && k !== DATA).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
function netFirst(req, key, box) {
  return caches.open(box || SHELL).then((c) => new Promise((resolve) => {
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
  if (p.indexOf('tour/') === 0) return;   /* 산단 투어는 따로 도는 화면 */
  if (req.mode === 'navigate' || p === '' || p === 'index.html') { e.respondWith(netFirst(req, BASE)); return; }
  if (/^data\/[a-z]+\.json$/.test(p)) { e.respondWith(netFirst(req, BASE + p, DATA)); return; }
  /* 0.9.11 화면은 maplibre-gl.js?v=… 로 부르는데 보관은 물음표 없는 주소라 못 찾아서, 끊기면 앱이 통째로 안 열렸음 → 물음표 뒤는 안 봄(판마다 칸이 새로 생겨 옛 부품이 남지 않음) */
  if (ICONS.indexOf(p) >= 0) e.respondWith(caches.open(SHELL).then((c) => c.match(BASE + p, { ignoreSearch: true })).then((r) => r || fetch(req)));
});
