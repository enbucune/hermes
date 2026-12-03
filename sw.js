// BỘ CHẠY NGẦM cho web "cài như app" (PWA) — 03/12/2026
// - Chỉ lo phần vỏ web cùng địa chỉ GitHub (trang .html, .js, .css, ảnh .png, manifest).
//   Gọi Apps Script, Google, font chữ, ExcelJS... KHÔNG đi qua đây, chạy y như cũ.
// - Luôn lấy bản mới trên mạng trước. Chỉ khi mất mạng mới mở bản đã lưu, để app vẫn mở lên được (rồi báo mất mạng như cũ).
//   => cập nhật web vẫn như trước: đổi file nào tăng ?v= file đó, thanh "Có bản mới" vẫn hiện.
// - Mỗi file chỉ giữ 1 bản đã lưu (bản ?v= mới nhất), không phình bộ nhớ máy.
// Muốn GỠ HẲN bộ chạy ngầm khỏi máy mọi người: thay toàn bộ file này bằng 2 dòng dưới rồi đưa lên GitHub
//   self.addEventListener('install', function () { self.skipWaiting(); });
//   self.addEventListener('activate', function () { self.registration.unregister(); });
const KHO = 'vo-web-1';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== KHO; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;                      // Apps Script, Google, font...: không đụng
  const trang = req.mode === 'navigate';
  if (!trang && !/\.(js|css|png|webmanifest)$/.test(url.pathname)) return;
  const khoa = trang ? url.origin + url.pathname : req.url;            // trang: bỏ ?r=..., file: giữ ?v=
  e.respondWith(fetch(req).then(function (res) {
    if (res.ok && res.type === 'basic') {
      const ban = res.clone();
      e.waitUntil(caches.open(KHO).then(function (c) { return luu_(c, khoa, url.pathname, ban); }).catch(function () {}));
    }
    return res;
  }).catch(function (loi) {                                             // mất mạng: mở bản đã lưu
    return caches.open(KHO).then(function (c) {
      return c.match(khoa).then(function (r) { return r || c.match(khoa, { ignoreSearch: true }); });
    }).then(function (r) { if (r) return r; throw loi; });
  }));
});

function luu_(c, khoa, duong, res) {   // bỏ bản cũ cùng tên file (khác ?v=) rồi lưu bản vừa tải
  return c.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.url !== khoa && new URL(k.url).pathname === duong; })
      .map(function (k) { return c.delete(k); }));
  }).then(function () { return c.put(khoa, res); });
}
