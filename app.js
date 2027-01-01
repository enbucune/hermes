// ===== CẤU HÌNH: URL Web App của Apps Script (kết thúc /exec) =====
const API_URL = 'https://script.google.com/macros/s/AKfycbxWzYaiYmEQiVrl4oNgFCBBxOHUnX8_nIZK396IrXbFDx-H0sz-BAhhozyo14wrWLAs/exec';

// BẢO MẬT: không cho trang khác nhúng web này vào khung ẩn để lừa bấm nút (clickjacking). GitHub Pages không đặt được header nên chặn bằng JS.
if (window.top !== window.self) { document.documentElement.innerHTML = ''; try { window.top.location = window.self.location.href; } catch (e) { /* bỏ qua */ } throw new Error('Không chạy trong khung'); }
let DATA = null, CUR = null;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function msg(t, cls) { // cls: ok / warn (xong nhưng có lỗi) / err / info; trống = đang chạy (có vòng xoay)
  const el = $('msg');
  el.className = cls || ''; el.textContent = t || '';
  // điện thoại: có kết quả mà dòng thông báo đang khuất dưới màn hình thì cuộn xuống cho thấy
  if ((cls === 'ok' || cls === 'warn' || cls === 'err') && t && window.innerWidth < 760) {
    const r = el.getBoundingClientRect();
    if (r.top > window.innerHeight - 60 || r.bottom < 0) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
}
// ===== LỖI HỆ THỐNG (03/12/2026, anh dặn): người dùng không cần đọc lỗi kỹ thuật =====
// Lỗi lập trình trên trình duyệt (TypeError...) -> web chỉ hiện LOI_CHUNG, nội dung đủ gửi về tab Log (máy chủ: action 'loiweb').
// Lỗi hệ thống phía máy chủ thì máy chủ đã tự đổi thành câu chung + mã (Web.gs: web_loiHeThong_). Lỗi người dùng vẫn hiện như cũ.
const LOI_CHUNG = 'Web đang gặp lỗi, thử lại sau ít phút. Đã ghi lại để kiểm tra.';
const LOI_JS = /^(TypeError|ReferenceError|RangeError|SyntaxError|URIError|EvalError)$/;
const LOI_DA = {};
let LOI_N = 0;
function baoLoi(e, noi) {   // gửi 1 lỗi về tab Log; mỗi lỗi 1 lần, tối đa 5 lỗi / lần mở web; không bao giờ làm hỏng việc đang làm
  try {
    const t = String((e && (e.stack || e.message)) || e).slice(0, 600);
    if (LOI_DA[t.slice(0, 160)] || ++LOI_N > 5) return;
    LOI_DA[t.slice(0, 160)] = 1;
    if (!(USER_MODE ? getSid() : getKey())) return;   // chưa vào web: chưa có mã để gửi
    apiOnce({ action: 'loiweb', noi: String(noi || (typeof MODE !== 'undefined' ? MODE : '') || 'trang').slice(0, 40), loi: t, ua: navigator.userAgent.slice(0, 120) }, 20000).catch(function () { /* bỏ */ });
  } catch (x) { /* bỏ */ }
}
/** Câu lỗi để hiện cho người dùng: lỗi lập trình -> câu chung (và gửi về log); còn lại giữ nguyên. */
function loiTen(e) {
  if (e && LOI_JS.test(e.name)) { baoLoi(e); return LOI_CHUNG; }
  return (e && e.message) || String(e || 'Lỗi không xác định');
}
window.addEventListener('error', function (ev) { if (ev.error) baoLoi(ev.error, 'trang'); });
window.addEventListener('unhandledrejection', function (ev) { if (ev.reason && LOI_JS.test(ev.reason.name)) baoLoi(ev.reason, 'promise'); });
const busy = () => document.body.classList.contains('is-busy');   // đang chạy 1 thao tác (nút bị khoá)
function xoaMan() { $('out').innerHTML = ''; $('stats').innerHTML = ''; }
// Hàng chip số liệu (không bấm được): [tên, số, class màu]
const chipHtml = list => list.map(x => '<div class="stat' + (x[2] ? ' ' + x[2] : '') + '"><b>' + x[1] + '</b>' + x[0] + '</div>').join('');
const isoNgay = d => String(d || '').split('/').reverse().join('-');   // dd/mm/yyyy -> yyyy-mm-dd
// Link lấy từ Sheet / máy chủ: chỉ cho http(s), chặn "javascript:..." (ai sửa ô Sheet thành mã độc thì bấm link cũng không chạy)
const safeUrl = u => /^https?:\/\//i.test(String(u || '').trim()) ? esc(String(u).trim()) : '#';
// Mất chuyến (xe KHÔNG chạy: tài xế/tiếp viên "Mất Chuyến") khác Đề xuất mất chuyến (xe CÓ chạy, có giờ đi/đến, chờ duyệt)
const isDx = m => m.loai === 'dexuat' || /đề xuất/i.test(m.trangThai || '');
const clip = (lines, n) => lines.length > n ? lines.slice(0, n).concat(['… và ' + (lines.length - n) + ' dòng nữa']) : lines;
const typePill = m => isDx(m) ? '<span class="pill p-dx" title="Xe có chạy, bị đề xuất tính mất chuyến (chờ duyệt)">Đề xuất mất chuyến</span>'
                              : '<span class="pill p-mat" title="Xe không chạy chuyến này">Mất chuyến</span>';

// Google Cloud OAuth Client ID (loại Web application) để mỗi người lưu ảnh GPS vào Google của họ.
// Để trống = ảnh GPS lưu vào Drive/Sheet chung như cũ.
const GOOGLE_CLIENT_ID = '';

// CÔNG TẮC TÀI KHOẢN: false = TẮT đăng ký / đăng nhập, dùng mã truy cập (WEB_KEY) như cũ.
// KHOÁ 2 (27/11/2026): bấm xe buýt 5 lần + mã mở khoá Điều hành như cũ -> khung 👤 có nút "👤 Thử tài khoản"
// (máy chủ USER_MODE = test) -> RIÊNG máy này vào chế độ tài khoản (két CityBus + EBMS + GPS3); người khác vẫn dùng mã truy cập.
// Bật cho mọi người sau này: đổi USER_MODE_ALL = true + Script Property USER_MODE = on.
const USER_MODE_ALL = false;
const USER_MODE = USER_MODE_ALL || (function () { try { return localStorage.getItem('web_tk2') === '1'; } catch (e) { return false; } })();
function tk2Thoat() {
  const xong = function () { ['web_tk2', 'web_tk2k'].forEach(function (k) { localStorage.removeItem(k); }); matXoa('web_sid'); matXoa('web_vk'); location.reload(); };
  // 03/12/2026: báo máy chủ xoá phiên trước (trước chỉ xoá trên máy -> phiên nằm lại mãi trong kho của máy chủ)
  if (getSid()) apiPost({ action: 'logout' }, 15000).then(xong, xong); else xong();
}

// ===== KHO MẬT TRÊN MÁY (01/01/2027) =====
// Trước đây mã truy cập, mã mở khoá, phiên FUTA, tài khoản + mật khẩu Bình Anh nằm CHỮ THƯỜNG trong localStorage: ai mở máy cũng đọc / chép được.
// Giờ khoá bằng AES-GCM 256. Chìa do trình duyệt tự sinh, cất trong IndexedDB ở dạng KHÔNG XUẤT RA ĐƯỢC (extractable = false):
// chép localStorage sang máy khác là vô dụng, sửa trộm 1 ký tự là không mở được (GCM tự phát hiện) và bị bỏ.
// Trang mở kho 1 lần lúc khởi động rồi giữ bản đã mở trong biến MAT (đóng trang là mất).
// KHÔNG chặn được: người ngồi ngay trước trình duyệt đang vào web sẵn. Máy dùng chung vẫn phải Đăng xuất.
const MAT_TEN = ['web_key', 'web_sid', 'web_vk', 'edit_key', 'futa_fs', 'g3tk'];
const MAT = {};
let MAT_K = null;   // chìa của máy này; null = chưa mở được kho (trình duyệt quá cũ / chặn IndexedDB): chỉ nhớ tới khi đóng trang, không ghi chữ thường ra máy
function matDoc(ten) { return MAT[ten] || ''; }
function matLuu(ten, v) {
  if (!v) { matXoa(ten); return Promise.resolve(false); }
  MAT[ten] = String(v);
  if (!MAT_K) try { localStorage.removeItem(ten); localStorage.removeItem('mat_' + ten); } catch (e) { /* bỏ */ }
  return matGhi(ten);
}
function matXoa(ten) { delete MAT[ten]; try { localStorage.removeItem('mat_' + ten); localStorage.removeItem(ten); } catch (e) { /* bỏ */ } }
function matGhi(ten) {
  const v = MAT[ten]; if (!MAT_K || !v) return Promise.resolve(false);
  const enc = new TextEncoder(), iv = crypto.getRandomValues(new Uint8Array(12));
  return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: enc.encode(ten) }, MAT_K, enc.encode(v)).then(function (ct) {
    if (MAT[ten] !== v) return false;   // vừa đổi / đăng xuất trong lúc khoá: bỏ bản này
    localStorage.setItem('mat_' + ten, 'm1.' + b64(iv) + '.' + b64(ct)); localStorage.removeItem(ten);   // cất xong bản khoá mới xoá bản chữ thường cũ
    return true;
  }).catch(function () { return false; });
}
function matGiai(ten, goi) {
  return Promise.resolve().then(function () {
    const a = String(goi).split('.'); if (a[0] !== 'm1' || a.length !== 3) throw new Error('kho');
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(a[1]), additionalData: new TextEncoder().encode(ten) }, MAT_K, unb64(a[2]));
  }).then(function (pt) { return new TextDecoder().decode(pt); });
}
function matChia() {   // lấy chìa của máy này, chưa có thì sinh (2 tab cùng mở lần đầu: tab sau dùng chìa tab trước)
  if (!(window.crypto && crypto.subtle && window.indexedDB)) return Promise.reject(new Error('kho'));
  return new Promise(function (ok, loi) {
    const r = indexedDB.open('webedit-kho', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('chia'); };
    r.onsuccess = function () { ok(r.result); }; r.onerror = function () { loi(r.error); };
  }).then(function (db) {
    const lay = moi => new Promise(function (ok, loi) {
      const tx = db.transaction('chia', moi ? 'readwrite' : 'readonly'), st = tx.objectStore('chia'), g = st.get('may'); let k = null;
      g.onsuccess = function () { k = g.result || null; if (!k && moi) { st.put(moi, 'may'); k = moi; } };
      tx.oncomplete = function () { ok(k); }; tx.onerror = tx.onabort = function () { loi(tx.error); };
    });
    return lay(null).then(function (k) { return k || crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']).then(lay); })
      .finally(function () { db.close(); });
  });
}
function matMo() {   // không bao giờ lỗi; quá 3 giây chưa mở được thì web vẫn chạy, kho mở xong sau cũng tự cất
  try { MAT_TEN.forEach(function (t) { const v = localStorage.getItem(t); if (v) MAT[t] = v; }); } catch (e) { /* bỏ */ }   // bản chữ thường của web cũ: dùng luôn, khoá lại bên dưới
  const mo = matChia().then(function (k) {
    MAT_K = k;
    return Promise.all(MAT_TEN.map(function (t) {
      if (MAT[t]) return matGhi(t);
      const goi = localStorage.getItem('mat_' + t); if (!goi) return null;
      return matGiai(t, goi).then(function (v) { if (!MAT[t]) MAT[t] = v; }, function () { if (localStorage.getItem('mat_' + t) === goi) localStorage.removeItem('mat_' + t); });
    }));
  }).catch(function () { /* không có kho: xem MAT_K */ });
  return Promise.race([mo, new Promise(function (r) { setTimeout(r, 3000); })]);
}
window.addEventListener('storage', function (ev) {   // tab khác vừa đăng nhập / đăng xuất
  if (ev.key === null) { MAT_TEN.forEach(function (t) { delete MAT[t]; }); return; }
  const t = String(ev.key).replace(/^mat_/, ''); if (ev.key !== 'mat_' + t || MAT_TEN.indexOf(t) < 0) return;
  if (!ev.newValue) delete MAT[t];
  else if (MAT_K) matGiai(t, ev.newValue).then(function (v) { MAT[t] = v; }, function () { /* bỏ */ });
});

// ===== MÃ TRUY CẬP + TÊN (khi tắt tài khoản, mã khớp Script Property WEB_KEY): nhập 1 lần ở khung "Vào web", lưu trên máy này =====
function getKey() { return matDoc('web_key'); }
function getWho() { try { return localStorage.getItem('web_who') || ''; } catch (e) { return ''; } }
function authParam() { return USER_MODE ? { sid: getSid(), src: 'web' } : { key: getKey(), who: getWho(), src: 'web' }; }

// ===== ĐĂNG NHẬP (tài khoản web, gắn tài khoản FUTA riêng) =====
function getSid() { return matDoc('web_sid'); }
let ME = null;

// ===== KÉT TÀI KHOẢN (27/11/2026): mỗi người dùng CHÍNH tài khoản CityBus + EBMS + GPS3 của mình =====
// Mật khẩu web không gửi lên máy chủ. Trình duyệt tính PBKDF2(mật khẩu, SĐT) ra 2 nửa:
//   auth = "mã đăng nhập" gửi lên thay mật khẩu; key = CHÌA KÉT, chỉ nằm trên máy này (localStorage web_vk).
// Tài khoản EBMS + GPS3 khoá bằng chìa (AES-GCM) rồi mới gửi lên -> máy chủ chỉ cất cục đã khoá (ME.v), không đọc được.
// Máy khác: đăng nhập web -> tính lại chìa từ mật khẩu -> mở được két. Cần EBMS: mở két, gửi kèm yêu cầu (POST, cred).
const KDF_N = 150000;
function b64(buf) { let s = ''; new Uint8Array(buf).forEach(function (x) { s += String.fromCharCode(x); }); return btoa(s); }
function unb64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
function sdt(s) { return String(s || '').replace(/[\s.\-]/g, ''); }
function kdf(phone, pass) {
  if (!(window.crypto && crypto.subtle)) return Promise.reject(new Error('Trình duyệt không hỗ trợ mã hoá — mở web bằng Chrome / Safari bản mới (địa chỉ https)'));
  const enc = new TextEncoder();
  return crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits'])
    .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('webedit-ket-v1|' + sdt(phone)), iterations: KDF_N }, k, 512); })
    .then(function (bits) { const a = new Uint8Array(bits); return { auth: b64(a.slice(0, 32)), key: b64(a.slice(32)) }; });
}
function aesKey(k64) { return crypto.subtle.importKey('raw', unb64(k64), 'AES-GCM', false, ['encrypt', 'decrypt']); }
function ketKhoa(k64, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return aesKey(k64).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(JSON.stringify(obj))); })
    .then(function (ct) { return 'v1.' + b64(iv) + '.' + b64(ct); });
}
function ketMo(k64, v) {
  const a = String(v || '').split('.');
  if (a[0] !== 'v1' || a.length !== 3 || !k64) return Promise.reject(new Error('két'));
  return aesKey(k64).then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(a[1]) }, k, unb64(a[2])); })
    .then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
}
function getVk() { return matDoc('web_vk'); }
/** Tài khoản EBMS + GPS3 của người đang đăng nhập (mở két trên máy này). Thiếu -> lỗi e.cred, mở khung 🔐. */
// kind 'g3' (Chụp GPS, 03/12/2026): chỉ cần GPS3 của chính người dùng; bỏ trống = cần cả EBMS + GPS3 (So sánh EBMS)
function getCred(kind) {
  return ketMo(getVk(), ME && ME.v).catch(function () {
    const ten = kind === 'g3' ? 'GPS3' : 'EBMS / GPS3';
    const e = new Error(ME && ME.v ? 'Máy này chưa mở được két tài khoản — đăng xuất rồi đăng nhập lại' : 'Chưa có tài khoản ' + ten + ' của bạn — nhập ở 👤 Tài khoản, dòng ' + ten + ' bấm Thêm');
    e.cred = kind || 'eb'; showKet(e.message, ME && ME.v ? '' : (kind || 'ket'));
    throw e;
  });
}
// 03/12/2026: két lưu được riêng EBMS hoặc riêng GPS3 (Chụp GPS chỉ cần GPS3). Bên nào nhập thì phải đủ tên + mật khẩu.
function credTu(v) {
  const c = {};
  if (v.ebUser && v.ebPass) c.eb = { u: v.ebUser, p: v.ebPass };
  if (v.g3User && v.g3Pass) c.g3 = { u: v.g3User, p: v.g3Pass };
  return c;
}
function credTrong(v) { return !v.ebUser && !v.ebPass && !v.g3User && !v.g3Pass; }
/** can: 'eb' / 'g3' = bên đang đổi bắt buộc phải có; bỏ trống = ít nhất 1 bên. */
function credThieu(v, can) {
  const coEb = !!(v.ebUser || v.ebPass), coG3 = !!(v.g3User || v.g3Pass);
  if ((coEb || can === 'eb') && (!v.ebUser || !v.ebPass)) return { field: 'cred_eb', message: 'Chưa nhập đủ tài khoản EBMS' };
  if ((coG3 || can === 'g3') && (!v.g3User || !v.g3Pass)) return { field: 'cred_g3', message: 'Chưa nhập đủ tài khoản GPS3' };
  if (!coEb && !coG3) return { field: 'cred_eb', message: 'Chưa nhập tài khoản EBMS hoặc GPS3' };
  return null;
}

// ===== GỌI MÁY CHỦ (tự thử lại khi lỗi kết nối) =====
// Gọi bằng fetch KHÔNG gửi cookie Google (credentials 'omit'): trình duyệt đăng nhập nhiều tài khoản Google /
// cookie Google cũ làm script.google.com chuyển hướng vòng vèo -> trang chậm, đổi trình duyệt mới hết.
// fetch lỗi mạng thì mới dùng JSONP (cách cũ) làm dự phòng.
// 01/01/2027: đường dự phòng JSONP để MỌI THỨ trên URL và là GỬI LẠI lần 2, nên chỉ cho lệnh CHỈ ĐỌC, không mang mã phiên FUTA / mã mở khoá /
// phiên tài khoản. Lưu, ký, hoàn tác, bật ca: mất mạng thì báo, không bao giờ tự gửi lại (máy chủ có thể đã làm rồi, ký thì không gỡ được).
let _n = 0;
const JSONP_DUOC = { routes: 1, load: 1, lvc: 1, lvcday: 1, nv: 1, con: 1, bangtai: 1, ebms: 1, gpsstatus: 1, cachu: 1 };
const laGhi = p => p.action === 'autosave' || p.action === 'kysave' || (p.action === 'undo' && p.op === 'run') || (p.action === 'veben' && !!p.set) ||
  (p.action === 'ca2' && /^(on1?|off1?|run)$/.test(p.op || ''));
function apiOnce(params, timeoutMs) {
  // Bật tài khoản: So sánh EBMS chạy bằng tài khoản EBMS + GPS3 trong két của chính người dùng
  if (USER_MODE && params.action === 'ebms' && !params.cred) return getCred().then(function (c) { return apiOnce(Object.assign({}, params, { cred: c }), timeoutMs); });
  const duPhong = !USER_MODE && !params.cred && !!JSONP_DUOC[params.action], ghi = laGhi(params);
  const netErr = function () {
    const x = new Error(ghi ? 'Mất kết nối giữa chừng, CHƯA RÕ máy chủ đã làm xong chưa. Kiểm tra lại (bấm Lấy mới hoặc mở Hoàn tác) trước khi bấm lần nữa.'
                            : 'Không kết nối được tới máy chủ, thử lại sau ít giây.');
    x.net = !ghi; throw x;
  };
  if (!window.fetch) return duPhong ? apiJsonp(params, timeoutMs) : Promise.resolve().then(netErr);
  const ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, timeoutMs || 120000);
  // BẢO MẬT (05/11/2026): gửi bằng POST, mã truy cập / mã mở khoá / phiên FUTA nằm trong thân yêu cầu, KHÔNG nằm trên URL
  // (URL hay bị lưu lại ở lịch sử, nhật ký proxy / máy chủ). doPost (Gps.gs) chuyển sang web_handle_ y như doGet.
  return fetch(API_URL, { method: 'POST', body: JSON.stringify(Object.assign(authParam(), params)), credentials: 'omit', cache: 'no-store', signal: ctl.signal })
    .then(function (r) { return r.json(); })
    .then(function (data) { if (!data || !data.ok) throw apiErr(data); return data; }, function (e) {
      if (e.name === 'AbortError') throw new Error('Hết thời gian chờ');
      if (!duPhong) netErr();
      return apiJsonp(params, timeoutMs); // lệnh chỉ đọc: lỗi mạng / CORS / máy chủ không trả JSON thì thử lại 1 lần bằng JSONP (lần sau vẫn đi POST)
    })
    .finally(function () { clearTimeout(timer); });
}
function apiJsonp(params, timeoutMs) {
  return new Promise(function (resolve, reject) {
    const cb = '__cb' + (++_n) + '_' + Date.now();
    const q = new URLSearchParams(Object.assign(authParam(), { callback: cb }, params));
    const script = document.createElement('script');
    let done = false, timer;
    const clean = function () { done = true; delete window[cb]; script.remove(); clearTimeout(timer); };
    window[cb] = function (data) { clean(); data && data.ok ? resolve(data) : reject(apiErr(data)); };
    script.onerror = function () {
      if (!done) {
        clean();
        const e = new Error('Không kết nối được tới máy chủ (Google hoặc mạng đang chập chờn). Thử lại sau ít giây; nếu vẫn lỗi, mở trang bằng cửa sổ ẩn danh.');
        e.net = true;
        reject(e);
      }
    };
    timer = setTimeout(function () { if (!done) { clean(); reject(new Error('Hết thời gian chờ')); } }, timeoutMs || 120000);
    script.src = API_URL + '?' + q.toString();
    document.body.appendChild(script);
  });
}

// Lỗi từ server: data.login -> hiện màn đăng nhập; data.futa -> phiên FUTA hết hạn, nhập lại ở mục Tài khoản
function apiErr(data) {
  const e = new Error((data && data.error) || 'Lỗi không xác định');
  e.srv = !!(data && data.error);   // máy chủ trả lời hẳn hoi (khác với mất mạng / hết giờ chờ)
  if (data && data.login && USER_MODE) { e.login = true; showAuth('login'); }
  if (data && data.futa) e.futa = true;
  if (data && data.futaLogin) e.futaLogin = true;   // ⚡ Tự chỉnh: chưa đăng nhập FUTA riêng / hết phiên
  if (data && data.field) e.field = data.field;
  if (data && data.cred && USER_MODE) { e.cred = data.cred; showKet(e.message, data.cred); }   // thiếu / sai tài khoản EBMS hoặc GPS3
  return e;
}

// POST (mật khẩu, token Google không nằm trên URL). Apps Script trả CORS cho body text/plain.
function apiPost(params, timeoutMs) {
  const ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, timeoutMs || 120000);
  return fetch(API_URL, { method: 'POST', body: JSON.stringify(Object.assign(authParam(), params)), credentials: 'omit', signal: ctl.signal })
    .then(function (r) { return r.json(); }, function (e) {
      throw new Error(e.name === 'AbortError' ? 'Hết thời gian chờ' : 'Không kết nối được tới máy chủ, thử lại sau ít giây.');
    })
    .then(function (data) { if (!data || !data.ok) throw apiErr(data); return data; })
    .finally(function () { clearTimeout(timer); });
}

// apiLap tự gọi lại chính nó (không gọi api): api bị bọc ở mục KHOÁ NÚT, gọi lại qua đó thì lượt thử lại của lệnh đọc nền bị tính là thao tác và khoá nút
function api(params, timeoutMs, tries) { return apiLap(params, timeoutMs, tries == null ? 2 : tries); } // thử lại tối đa 2 lần
function apiLap(params, timeoutMs, tries) {
  return apiOnce(params, timeoutMs).catch(function (e) {
    if (e.net && tries > 0) {
      msg('Kết nối chập chờn, đang thử lại...');
      return new Promise(function (r) { setTimeout(r, 1500); })
        .then(function () { return apiLap(params, timeoutMs, tries - 1); });
    }
    throw e;
  });
}

// ===== NGÀY: hiện dd/mm/yyyy, tính theo giờ Việt Nam =====
function vnToday() { // dd/mm/yyyy theo giờ VN, bất kể máy để múi giờ nào
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
}
function isoDate() { // dd/mm/yyyy (gõ tắt dd/mm hoặc dd/mm/yy cũng được) -> yyyy-mm-dd cho server, rỗng nếu gõ sai
  const m = $('date').value.trim().match(/^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2}|\d{4}))?$/);
  if (!m) return '';
  const y = !m[3] ? vnToday().slice(-4) : m[3].length === 2 ? '20' + m[3] : m[3];
  const d = new Date(Date.UTC(+y, +m[2] - 1, +m[1]));
  if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[1]) return '';   // ngày không có thật (31/02, 99/99)
  return y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
}
// Chưa chọn đúng tuyến / ngày: báo đúng lỗi, đưa con trỏ tới ô cần sửa. Trả true nếu còn thiếu.
function thieuSel(s) {
  if (!ROUTES.length) { msg('Danh sách tuyến đang tải, chờ vài giây rồi bấm lại.', 'info'); return true; }
  if (!s.id) { msg('❌ Chọn tuyến trước.', 'err'); $('route').focus(); return true; }
  if (!isoDate()) { msg('❌ Ngày chưa đúng, gõ dạng dd/mm/yyyy.', 'err'); $('date').focus(); return true; }
  return false;
}

// ===== KHỞI TẠO =====
$('date').value = vnToday();

let ROUTES = [];
let FAV_CODES = []; // tuyến cụm (Script Property FB_ROUTES)
const RP = {};      // ô chọn nhiều tuyến dùng chung (GPS, về bến): tên -> { set, change }, xem rpHtml
const routeText = r => r.code + (r.name ? ' — ' + r.name : '');

// MỞ WEB HIỆN NGAY (03/12/2026): danh sách tuyến lần trước lưu trên máy (routes_luu) -> mở web là có tuyến, tự xem Tổng quan luôn,
// không phải chờ máy chủ trả danh sách (1–3 giây). Máy chủ trả bản mới thì thay vào + lưu lại cho lần sau.
const ROUTES_LUU = 'routes_luu';
let MO_DAU_XONG = false;
function routesDung(res) {
  const favSet = new Set(res.fav); FAV_CODES = (res.fav || []).slice();
  // tuyến "Hay dùng" lên đầu danh sách gợi ý
  ROUTES = res.routes.filter(r => favSet.has(r.code)).concat(res.routes.filter(r => !favSet.has(r.code)));
  const last = localStorage.getItem('last_route');
  if (last && !$('route').value) $('route').value = last;
  $('route').placeholder = 'Bấm để chọn, hoặc gõ số / tên tuyến (vd: 30, 01, cong vien)';
  if (RB) rbDraw(); // đang mở danh sách lúc tuyến tải xong
  if (!MO_DAU_XONG) { MO_DAU_XONG = true; moDau(); }   // chỉ 1 lần: bản lưu trên máy chạy trước thì bản máy chủ khỏi chạy lại
}
function loadRoutes() {
  if (USER_MODE && !getSid()) { showAuth('login'); return; }
  if (!USER_MODE && (!getKey() || !getWho())) { openHello(); return; }
  try {
    const luu = JSON.parse(localStorage.getItem(ROUTES_LUU) || 'null');
    if (luu && Array.isArray(luu.routes) && luu.routes.length && !ROUTES.length) routesDung(luu);
  } catch (e) { localStorage.removeItem(ROUTES_LUU); }
  api({ action: 'routes' }).then(function (res) {
    setMe(res.me);
    routesDung(res);
    try { localStorage.setItem(ROUTES_LUU, JSON.stringify({ routes: res.routes, fav: res.fav || [] })); } catch (e) { /* máy hết chỗ: lần sau tải như cũ */ }
    if (/Danh sách tuyến đang tải|Kết nối chập chờn/.test($('msg').textContent)) msg('');
  }).catch(function (e) {
    if (e.login) return;
    if (!USER_MODE && /mã truy cập/i.test(e.message)) { openHello(e.message.replace(' (key)', '')); return; }
    msg('❌ ' + loiTen(e), 'err');
  });
}
// loadRoutes() được gọi ở khoiDong() cuối file. Trước gọi ngay tại đây: biến RB khai báo ở dưới chưa có -> lỗi -> danh sách tuyến lưu trên máy bị xoá,
// "mở web hiện ngay" không bao giờ chạy.

// Đổi chữ người dùng gõ thành tuyến: khớp đúng cả dòng, hoặc đúng mã tuyến (gõ "1" cũng ra "01"), hoặc chỉ có 1 tuyến chứa chữ đó
// (không phân biệt dấu: "cong vien" = "Công viên")
function findRoute(text) {
  const v = norm(text);
  if (!v || !ROUTES.length) return null;
  const nz = x => norm(x).replace(/^0+(?=\d)/, '');
  let r = ROUTES.find(x => norm(routeText(x)) === v) ||
          ROUTES.find(x => norm(x.code) === v) ||
          ROUTES.find(x => nz(x.code) === nz(v));
  if (!r) {
    const m = ROUTES.filter(x => norm(routeText(x)).indexOf(v) !== -1);
    if (m.length === 1) r = m[0];
  }
  return r || null;
}
function sel() {
  const r = findRoute($('route').value);
  if (!r) return {};
  localStorage.setItem('last_route', routeText(r));
  return { id: String(r.id), code: r.code };
}

// Enter ở ô Tuyến / Ngày: làm việc chính của thẻ đang mở. Thẻ Kiểm tra: chạy lại đúng việc đang xem (đang xem EBMS thì so EBMS...), chưa xem gì thì Bảng xe
function rerunCheck() {
  ovNen();
  if (MODE === 'gps') { if (GPSR.size) gpsFind(); return; }
  $(CUR_BTN[MODE] || 'btnOv').click();
}
function enterRun(e) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  DAY_DA = isoDate();
  if (TAB === 'xem' && MODE === 'cum' && (e.target.id === 'date' || !$('route').value.trim())) { cumMo(); return; }
  if (TAB === 'xem') rerunCheck(); else if (TAB === 'bt') btRun(); else if (TAB === 'lap') $('btnLap').click();
}
$('route').onkeydown = enterRun;
$('date').onkeydown = enterRun;
// Đổi tuyến / ngày: tự xem lại màn đang mở, khỏi bấm nút lần nữa
function rerunCurrent(doiTuyen) {
  DAY_DA = isoDate();
  if (TAB === 'bt') { if (!doiTuyen && BTR.size) btRun(); return; }   // Bảng tài có ô chọn tuyến riêng
  if (TAB === 'xem' && MODE === 'cum') { if (!doiTuyen) cumMo(); else if (sel().id) $('btnOv').click(); return; }   // cả cụm: đổi ngày = đọc lại cụm, chọn tuyến = mở tuyến đó
  if (TAB !== 'xem' || !sel().id || !isoDate()) return;
  if (MODE === 'gps') { ovNen(); if (!doiTuyen && GPSR.size) gpsFind(); return; }   // GPS có ô chọn tuyến riêng
  if (MODE === 'auto') { ovNen(); auHoiCa(); return; }   // đổi tuyến / ngày ở màn Chỉnh lệnh: hỏi lại ca
  if (MODE === 'ky') { ovNen(); kyPlan(''); return; }
  rerunCheck();
}
// Vừa mở web / vừa tải xong danh sách tuyến: hiện luôn màn của mục đang mở
function moDau() {
  if (TAB === 'xem' && !$('out').children.length && sel().id && isoDate()) $('btnOv').click();
  else if (TAB === 'bt') openBt();
}

// ===== BẤM VÀO Ô LÀ BÔI ĐEN SẴN (gõ đè luôn, khỏi xoá từng chữ) =====
// Chrome / Safari: select() lúc focus bị lần nhả chuột (mouseup) bỏ bôi đen -> chặn đúng lần mouseup đầu tiên sau khi focus.
function selectAll(el) {
  try { el.select(); } catch (e) { return; }
  const up = function (e) { e.preventDefault(); el.removeEventListener('mouseup', up); };
  el.addEventListener('mouseup', up);
  setTimeout(function () {
    el.removeEventListener('mouseup', up);
    if (document.activeElement === el && el.selectionStart === el.selectionEnd) try { el.setSelectionRange(0, el.value.length); } catch (e) { /* iPhone */ }
  }, 0);
}
const SELECT_ON_FOCUS = '#date, #plate, #q';
document.addEventListener('focusin', function (e) {
  const el = e.target;
  if (el.matches && el.matches(SELECT_ON_FOCUS)) selectAll(el);
});
// Nút × trong ô: xoá sạch, giữ con trỏ trong ô (ô tuyến hiện lại danh sách, ô lọc vẽ lại bảng)
document.addEventListener('mousedown', function (e) { if (e.target.closest && e.target.closest('.clr')) e.preventDefault(); });
document.addEventListener('click', function (e) {
  const b = e.target.closest && e.target.closest('.clr');
  if (!b) return;
  const el = $(b.dataset.clr); if (!el) return;
  el.value = ''; el.focus();
  el.dispatchEvent(new Event('input', { bubbles: true }));
});

// ===== Ô CHỌN TUYẾN: gõ tìm + danh sách xổ xuống (thay datalist của trình duyệt) =====
// Dùng cho mọi ô có data-route: "Tuyến" (one), Bảng tài 1-3 (bt), "Thêm tuyến" ở GPS / về bến (multi).
// - Bấm vào ô: bôi đen sẵn + hiện TẤT CẢ tuyến (tuyến cụm lên đầu), không bị lọc theo chữ cũ trong ô.
// - Gõ: lọc theo mã hoặc tên, không cần dấu ("cong vien" ra "Công viên..."); mã đúng / bắt đầu bằng chữ gõ lên đầu.
// - ↑ ↓ chọn, Enter lấy tuyến đang sáng (ô Tuyến: lấy xong tải bảng xe luôn như trước), Esc đóng, bấm chuột chọn.
// - Ô "Thêm tuyến": chọn là thêm luôn vào danh sách tick, ô trống lại để chọn tiếp.
const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
function routeMatches(q) {
  const v = norm(q), nz = x => x.replace(/^0+(?=\d)/, '');
  if (!v) return ROUTES.slice();
  const out = [];
  ROUTES.forEach(function (r, i) {
    const c = norm(r.code), n = norm(r.name), all = c + ' — ' + n;
    const s = (c === v || nz(c) === nz(v) || all === v) ? 0 : (c.indexOf(v) === 0 || nz(c).indexOf(nz(v)) === 0) ? 1
            : (' ' + n).indexOf(' ' + v) !== -1 ? 2 : all.indexOf(v) !== -1 ? 3 : -1;
    if (s >= 0) out.push({ r: r, s: s, i: i });
  });
  out.sort((a, b) => a.s - b.s || a.i - b.i);
  return out.map(x => x.r);
}
const RBL = document.createElement('div');
RBL.className = 'rb-list'; RBL.hidden = true; RBL.setAttribute('role', 'listbox');
document.body.appendChild(RBL);
let RB = null; // { el, items, act, typed }
const rbMulti = el => el.dataset.route === 'multi';
const rbQuery = el => rbMulti(el) ? el.value.split(/[,;]/).pop() : el.value;
function rbOpen(el, typed) {
  const q = typed ? rbQuery(el) : '';
  const items = routeMatches(q).slice(0, 120);
  RB = { el: el, items: items, act: typed && q.trim() && items.length ? 0 : -1, typed: typed };
  rbDraw();
}
function rbClose() { RB = null; RBL.hidden = true; RBL.innerHTML = ''; }
function rbDraw() {
  if (!RB || !RB.el.isConnected) { rbClose(); return; }
  const fav = new Set(FAV_CODES), name = RB.el.dataset.rpInput;
  const chosen = name && RP[name] ? RP[name].set() : new Set();
  RBL.innerHTML = !ROUTES.length ? '<div class="rb-empty">Đang tải danh sách tuyến...</div>'
    : RB.items.length ? RB.items.map((r, i) => '<div class="rb-it' + (i === RB.act ? ' on' : '') + '" data-i="' + i + '" role="option"><b>' + esc(r.code) + '</b><span>' + esc(r.name) +
        '</span>' + (chosen.has(r.code) ? '<em class="ok">✓ đã chọn</em>' : fav.has(r.code) ? '<em>cụm</em>' : '') + '</div>').join('')
    : '<div class="rb-empty">Không thấy tuyến "' + esc(rbQuery(RB.el).trim()) + '"</div>';
  const b = RB.el.getBoundingClientRect(), vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  const w = Math.min(Math.max(b.width, 320), window.innerWidth - 16), below = vh - b.bottom - 8, above = b.top - 8;
  RBL.style.width = w + 'px';
  RBL.style.left = Math.max(8, Math.min(b.left, window.innerWidth - w - 8)) + 'px';
  if (below < 200 && above > below) { RBL.style.top = ''; RBL.style.bottom = (window.innerHeight - b.top + 4) + 'px'; RBL.style.maxHeight = Math.min(380, above) + 'px'; }
  else { RBL.style.bottom = ''; RBL.style.top = (b.bottom + 4) + 'px'; RBL.style.maxHeight = Math.min(380, Math.max(below, 140)) + 'px'; }
  RBL.hidden = false;
  const on = RBL.querySelector('.rb-it.on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
// Lấy 1 tuyến. Trả true nếu phím Enter được làm tiếp việc cũ của ô (ô Tuyến: tải bảng xe).
function rbPick(r, viaEnter) {
  const el = RB && RB.el; if (!el || !r) return false;
  if (rbMulti(el)) { // thay chữ đang gõ dở bằng mã tuyến rồi bấm ➕ Thêm (các tuyến gõ trước dấu phẩy cũng được thêm)
    const parts = el.value.split(/[,;]/); parts[parts.length - 1] = r.code;
    el.value = parts.map(x => x.trim()).filter(Boolean).join(', ');
    rbClose();
    const add = document.querySelector('[data-rp-act="add"][data-rp="' + el.dataset.rpInput + '"]');
    if (add) add.click();
    return false;
  }
  el.value = routeText(r);
  rbClose();
  if (el.id === 'route') {
    localStorage.setItem('last_route', routeText(r));
    $('plate').value = ''; $('q').value = '';   // biển số / ô lọc là của tuyến cũ
    if (!viaEnter && !busy()) rerunCurrent(true);   // chọn bằng chuột / chạm: xem luôn (Enter thì enterRun làm)
    return viaEnter;
  }
  return false;
}
document.addEventListener('focusin', function (e) {
  const el = e.target;
  if (!el.matches || !el.matches('input[data-route]')) return;
  if (el._keep) { const t = el._keep.typed; delete el._keep; rbOpen(el, t); return; } // vẽ lại bảng: giữ nguyên chữ đang gõ
  selectAll(el); rbOpen(el, false);
});
// Ô đang có con trỏ sẵn (vừa Enter / Esc) mà bấm lại: danh sách đang đóng thì bôi đen + mở lại
document.addEventListener('click', function (e) {
  const el = e.target;
  if (!el.matches || !el.matches('input[data-route]') || (RB && RB.el === el && !RBL.hidden)) return;
  selectAll(el); rbOpen(el, false);
});
document.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('input[data-route]')) rbOpen(e.target, !!e.target.value.trim()); });
document.addEventListener('focusout', function (e) {
  if (!RB || e.target !== RB.el) return;
  setTimeout(function () { if (RB && document.activeElement !== RB.el) rbClose(); }, 150);
});
RBL.addEventListener('mousedown', function (e) { e.preventDefault(); }); // bấm vào danh sách không làm ô mất con trỏ
RBL.addEventListener('click', function (e) { const it = e.target.closest('.rb-it'); if (it && RB) rbPick(RB.items[+it.dataset.i], false); });
document.addEventListener('keydown', function (e) {
  if (!RB || e.target !== RB.el || RBL.hidden) return;
  const n = RB.items.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (!n) return;
    RB.act = e.key === 'ArrowDown' ? (RB.act + 1) % n : (RB.act <= 0 ? n - 1 : RB.act - 1); rbDraw();
  } else if (e.key === 'Escape') { e.preventDefault(); rbClose(); }
  else if (e.key === 'Enter' && RB.act >= 0 && RB.items[RB.act]) {
    if (!rbPick(RB.items[RB.act], true)) { e.preventDefault(); e.stopImmediatePropagation(); }
  } else if (e.key === 'Enter') rbClose();
}, true);
window.addEventListener('resize', function () { if (RB) rbDraw(); });
document.addEventListener('scroll', function (e) { if (RB && e.target !== RBL) rbDraw(); }, true);

// Vẽ lại #out (GPS / về bến) mà KHÔNG làm mất chữ đang gõ trong ô "Thêm tuyến" (trước: lúc đang chụp GPS cứ 10 giây vẽ lại là mất chữ)
// Giữ luôn các mục thu gọn đang mở (details có data-k), màn tự cập nhật không làm gập lại.
function setOut(html) {
  const a = document.activeElement, name = a && a.dataset && a.dataset.rpInput;
  const st = name ? { v: a.value, s: a.selectionStart, e: a.selectionEnd, typed: !!(RB && RB.el === a && RB.typed) } : null;
  const mo = Array.from($('out').querySelectorAll('details[open][data-k]')).map(function (d) { return d.dataset.k; });
  $('out').innerHTML = html;
  mo.forEach(function (k) { const d = $('out').querySelector('details[data-k="' + k + '"]'); if (d) d.open = true; });
  if (!st) return;
  const n = document.querySelector('[data-rp-input="' + name + '"]');
  if (!n) return;
  n.value = st.v; n._keep = { typed: st.typed }; n.focus();
  try { n.setSelectionRange(st.s, st.e); } catch (e) { /* bỏ qua */ }
}

$('btnUser').onclick = function () { if (!USER_MODE) { openMe(); return; } showAuth(ME ? 'acc' : 'login'); };

// ===== DỮ LIỆU DÙNG CHUNG CHO CÁC Ô: mỗi loại chỉ tải 1 lần cho 1 tuyến + ngày, giữ 2 phút; đang tải thì dùng chung lượt đó =====
// Đọc chạy nền, không khoá nút nên bấm sang ô khác thoải mái. VIEW_ID: kết quả về muộn của màn đã rời thì bỏ.
const NAP = {}, NAP_TTL = 120000;
const NAP_LUU = { load: v => { DATA = v; }, lvc: v => { LV = v; }, ebms: v => { EB = v; }, nv: v => { NV = v; } };
let VIEW_ID = 0, LV_LOI = '';
function curKey() { const s = sel(); return s.id && isoDate() ? s.id + '|' + isoDate() : ''; }
function nap(action, s, extra, ms) {
  const key = s.id + '|' + isoDate(), c = NAP[action];
  if (c && c.key === key && (c.cho || Date.now() - c.at < NAP_TTL) && Date.now() >= FRESH_UNTIL) return c.p;
  const me = { key: key, cho: true, at: Date.now() };
  me.p = api(Object.assign({ _nen: 1, action: action, routeId: s.id, label: s.code, date: isoDate() }, extra || {}), ms).then(function (res) {
    res._key = key; me.cho = false;
    if (NAP[action] === me) NAP_LUU[action](res);
    return res;
  }, function (e) { if (NAP[action] === me) delete NAP[action]; throw e; });
  NAP[action] = me; ovCards();
  return me.p;
}
function napBo(list) { list.forEach(function (a) { delete NAP[a]; }); }
function moXem(mode, action, cho, ve, extra, ms) {
  const s = sel(); if (thieuSel(s)) return;
  const id = ++VIEW_ID;
  MODE = mode; xoaMan(); msg(cho); syncView();
  nap(action, s, extra, ms).then(function (res) { ovCards(); if (id === VIEW_ID) { if (res.at) showDataAt(res.at); ve(res, s); } })
    .catch(function (e) { ovCards(); if (id === VIEW_ID) msg('❌ ' + loiTen(e), 'err'); });   // bắt cả lỗi ném ra lúc vẽ
}
// Tải ngầm giờ chạy + lệnh để các ô có số và màn Tổng quan ghép được theo xe
function ovNen() {
  dayNen();
  const s = sel(); if (!s.id || !isoDate()) return;
  const xong = function (res) { ovCards(); if (MODE !== 'ov') return; if (res && res.at && res._key === curKey()) showDataAt(res.at); renderOv(); };
  const key = curKey();
  LV_LOI = '';
  nap('load', s).then(xong, function (e) { ovCards(); if (MODE === 'ov' && curKey() === key) msg('❌ ' + loiTen(e), 'err'); });
  nap('lvc', s, null, 180000).then(xong, function () { if (curKey() === key) LV_LOI = key; xong(); });
}
// ===== ĐẨY LỆNH (anh dặn 18/11/2026): lệnh ngày D phải ĐẨY ("Đã xác nhận hoàn thành" trên trang Lệnh vận chuyển điện tử) trước 12:00 ngày D+2.
// Chọn / đổi tuyến: đọc ngầm lệnh HÔM KIA (tính theo HÔM NAY, không theo ô ngày) rồi báo lệnh nào chưa đẩy. Chỉ đọc, không bấm gì trên FUTA.
// Máy chủ cũ (chưa có lvcday) trả không có "ngay" -> ẩn dải, web vẫn chạy bình thường.
const DAY = {}, DAY_TTL = 120000;
let DAY_KEY = '';   // tuyến + hôm nay đang hiện trên dải: kết quả của tuyến cũ về muộn thì bỏ
function vnTodayIso() { const t = vnToday(); return t.slice(6) + '-' + t.slice(3, 5) + '-' + t.slice(0, 2); }
function dayNen() {
  const s = sel(), bar = $('dayBar');
  if (!s.id) { DAY_KEY = ''; bar.hidden = true; return; }
  const hn = vnTodayIso(), key = DAY_KEY = s.id + '|' + hn, c = DAY[key];
  if (c && c.res && Date.now() - c.at < DAY_TTL && Date.now() >= FRESH_UNTIL) { dayVe(c.res, s); return; }
  bar.hidden = false; bar.className = 'day-bar busy'; bar.textContent = '📤 Đang xem lệnh hôm kia của tuyến ' + s.code + ' đã đẩy chưa...';
  if (c && c.cho) return;   // đang đọc rồi: chờ lượt đó vẽ
  const me = DAY[key] = { cho: true, at: Date.now() };
  api({ _nen: 1, action: 'lvcday', routeId: s.id, label: s.code, date: hn }, 90000, 1).then(function (res) {
    me.cho = false; me.at = Date.now();
    if (!res.ngay) { delete DAY[key]; if (DAY_KEY === key) bar.hidden = true; return; }   // máy chủ cũ
    me.res = res;
    if (DAY_KEY === key) dayVe(res, s);
  }).catch(function (e) {
    if (DAY[key] === me) delete DAY[key];
    if (DAY_KEY === key) { bar.className = 'day-bar err'; bar.textContent = '📤 Chưa xem được lệnh hôm kia đã đẩy chưa: ' + loiTen(e); }
  });
}
function dayVe(r, s) {
  const bar = $('dayBar'), dau = '📤 Lệnh ngày <b>' + esc(r.ngay.slice(0, 5)) + '</b> · tuyến ' + esc(s.code) + ': ';
  bar.hidden = false;
  if (!r.total) { bar.className = 'day-bar'; bar.innerHTML = dau + 'không có lệnh'; return; }
  if (!r.chua.length) { bar.className = 'day-bar ok'; bar.innerHTML = dau + '✅ đã đẩy đủ ' + r.total + ' lệnh'; return; }
  const nhom = {};
  r.chua.forEach(function (x) { (nhom[x.ten] = nhom[x.ten] || []).push(x); });
  bar.className = 'day-bar ' + (r.qua ? 'err' : 'warn');
  bar.innerHTML = '<details data-k="day"' + (DAY_MO ? ' open' : '') + '><summary>' + dau + '<b>' + r.chua.length + '/' + r.total + ' lệnh chưa đẩy</b> · ' +
    (r.qua ? '⛔ đã quá hạn ' : '⏳ hạn ') + esc(r.han) + '</summary><div class="day-list">' +
    Object.keys(nhom).map(function (t) {
      return '<div><span class="day-tag">' + esc(t) + ' ' + nhom[t].length + '</span>' + nhom[t].map(function (x) {
        const so = (String(x.code).split('-')[2] || '');
        return '<span class="day-it" title="' + esc(x.code) + '">' + esc(x.xe) + (so ? ' <i>#' + esc(so) + '</i>' : '') + '</span>';
      }).join('') + '</div>';
    }).join('') + '<small>Đẩy trên FUTA: Lệnh vận chuyển điện tử → Xác nhận hoàn thành. Web chỉ xem, không bấm gì.</small></div></details>';
}
$('dayBar').addEventListener('toggle', function (ev) { if (ev.target.dataset && ev.target.dataset.k === 'day') DAY_MO = ev.target.open; }, true);
let DAY_MO = false;
function ovThe(id, n, sub, muc) { $('n' + id).textContent = n; $('s' + id).textContent = sub; $('btn' + id).dataset.m = muc || ''; }
function ovCards() {
  const key = curKey(), co = x => x && x._key === key && key, cho = a => NAP[a] && NAP[a].key === key && NAP[a].cho;
  if (co(DATA)) {
    const st = DATA.stats, nDx = DATA.missed.filter(isDx).length, nMat = DATA.missed.length - nDx, x = ovXe().filter(b => b.diem).length;
    ovThe('Ov', x, x ? 'xe cần xử lý' : 'không có việc', x ? 'bad' : 'ok');
    ovThe('Load', st.warn, st.warn ? 'lỗi / ' + st.total + ' chuyến' : st.total + ' chuyến đúng', st.warn ? 'bad' : 'ok');
    ovThe('Gps', nMat, nDx ? '+ ' + nDx + ' đề xuất' : nMat ? 'chụp GPS' : 'không có', nMat ? 'bad' : nDx ? 'warn' : 'ok');
  } else {
    const c = cho('load');
    ovThe('Ov', c ? '…' : '–', c ? 'đang tải' : 'xe cần xử lý'); ovThe('Load', c ? '…' : '–', c ? 'đang tải' : 'chuyến lỗi'); ovThe('Gps', c ? '…' : '–', c ? 'đang tải' : 'chụp GPS');
  }
  if (co(LV)) {
    const bad = LV.rows.filter(r => r.level === 'bad').length, cb = LV.rows.filter(r => r.level === 'warn').length;
    ovThe('Lvc', bad + cb, bad || cb ? bad + ' lỗi · ' + cb + ' cảnh báo' : LV.rows.length + ' lệnh đạt', bad ? 'bad' : cb ? 'warn' : 'ok');
  } else ovThe('Lvc', cho('lvc') ? '…' : '–', cho('lvc') ? 'đang kiểm tra' : LV_LOI === key && key ? 'lỗi, bấm thử lại' : 'bấm kiểm tra');
  if (co(EB)) { const n = EB.results.filter(r => catOf(r.loai) !== 'ok').length; ovThe('Ebms', n, n ? 'dòng cần xem' : 'khớp hết', n ? 'bad' : 'ok'); }
  else ovThe('Ebms', cho('ebms') ? '…' : '–', cho('ebms') ? 'đang so sánh' : 'bấm so sánh');
  if (co(NV)) ovThe('Nv', NV.stats.total, 'nhân viên'); else ovThe('Nv', cho('nv') ? '…' : '–', cho('nv') ? 'đang trích xuất' : 'bấm trích xuất');
}

// ===== TỔNG QUAN: ghép giờ chạy + mất chuyến + lệnh theo TỪNG XE, xe nặng nhất lên đầu. Bấm 1 xe = xem chuyến của xe đó, ô biển số điền sẵn để ⚡ / ✍️ =====
const plateK = x => String(x || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
let OVX = null;   // { d, l, list }: kết quả ghép của đúng cặp DATA + LV này, khỏi ghép lại mỗi lần vẽ / gõ ô tìm
function ovXe() {
  const key = curKey(), m = new Map(), lv = LV && LV._key === key ? LV : null;
  if (OVX && OVX.d === DATA && OVX.l === lv) return OVX.list;
  const lay = function (x) {
    const k = plateK(x); if (!k) return null;
    if (!m.has(k)) m.set(k, { xe: x, n: 0, red: 0, yellow: 0, green: 0, purple: 0, mat: 0, dx: 0, lenh: [] });
    return m.get(k);
  };
  DATA.rows.forEach(function (r) { const b = lay(r.xe); if (!b) return; b.n++; WHY_KEYS.forEach(function (k) { if (r.k.indexOf(k) !== -1) b[k]++; }); });
  DATA.missed.forEach(function (t) { const b = lay(t.xe); if (b) { if (isDx(t)) b.dx++; else b.mat++; } });
  if (lv) lv.rows.forEach(function (r) { const b = lay(r.xe); if (b) b.lenh.push(r); });
  const list = Array.from(m.values());
  list.forEach(function (b) {
    b.bad = b.lenh.filter(r => r.level === 'bad').length; b.cb = b.lenh.filter(r => r.level === 'warn').length;
    b.diem = b.bad * 100 + b.mat * 50 + b.red * 10 + b.cb * 5 + b.yellow + b.green + b.purple + b.dx;
  });
  list.sort((a, b) => b.diem - a.diem || String(a.xe).localeCompare(String(b.xe)));
  OVX = { d: DATA, l: lv, list: list };
  return list;
}
function renderOv() {
  const key = curKey();
  $('stats').innerHTML = '';
  if (!DATA || DATA._key !== key) { $('out').innerHTML = ''; return; }
  if (!$('msg').className) msg('');
  const lv = LV && LV._key === key ? LV : null, q = plateK($('q').value);
  const all = ovXe().filter(b => !q || plateK(b.xe).indexOf(q) !== -1), viec = all.filter(b => b.diem), sach = all.filter(b => !b.diem);
  const gio = b => ['red', 'yellow', 'green', 'purple'].filter(k => b[k]).map(k => '<span class="ov-c ov-' + k + '">' + b[k] + '</span>').join('') || '<span class="ov-ok">✓</span>';
  const mat = b => (b.mat ? '<span class="pill p-mat">' + b.mat + ' mất</span> ' : '') + (b.dx ? '<span class="pill p-dx">' + b.dx + ' đề xuất</span>' : '') || '<span class="ov-ok">✓</span>';
  const lenh = function (b) {
    if (!lv) return '<span class="muted">' + (LV_LOI === key ? 'chưa đọc được' : '…') + '</span>';
    if (!b.lenh.length) return '<span class="muted">không có lệnh</span>';
    const x = b.lenh.filter(r => r.level === 'bad')[0] || b.lenh.filter(r => r.level === 'warn')[0];
    if (!x) return '<span class="ov-ok">✓</span>';
    return (x.level === 'bad' ? '🔴 ' : '🟠 ') + esc(x.loi[0] || x.cb[0] || '') + (x.loi.length + x.cb.length > 1 ? ' <span class="muted">+' + (x.loi.length + x.cb.length - 1) + '</span>' : '');
  };
  let out = cumNut();   // 03/12/2026: nút mở bảng cả cụm
  if (viec.length) out += '<table class="ov"><thead><tr><th>Xe</th><th>Chuyến</th><th>Giờ chạy</th><th>Mất chuyến</th><th>Lệnh</th></tr></thead><tbody>' +
    viec.map(b => '<tr class="ov-r" data-xe="' + esc(b.xe) + '"><td><button type="button" class="ov-xe">' + esc(b.xe) + '</button></td><td>' + b.n + '</td><td>' + gio(b) + '</td><td>' + mat(b) + '</td><td class="notes">' + lenh(b) + '</td></tr>').join('') + '</tbody></table>';
  else if (all.length) out += '<div class="panel-note ok">✅ Không có xe nào cần xử lý.</div>';
  else out += '<div class="panel-note">Không có xe nào.</div>';
  if (sach.length && viec.length) out += '<details class="more" data-k="ov-sach"><summary>✅ ' + sach.length + ' xe không có gì cần xử lý</summary><div class="ov-list">' + sach.map(b => esc(b.xe)).join(' · ') + '</div></details>';
  setOut(out);
}
$('out').addEventListener('click', function (ev) {
  const r = ev.target.closest && ev.target.closest('tr[data-xe]');
  if (!r || MODE !== 'ov') return;
  $('plate').value = r.dataset.xe;
  $('btnLoad').click();
  $('q').value = r.dataset.xe;   // đặt sau click: nút đổi màn tự xoá ô lọc
});

$('btnOv').onclick = function () {
  const s = sel();
  if (!s.id && !$('route').value.trim() && ROUTES.length && cumTuyen().length > 1) { cumMo(); return; }   // ô Tuyến trống: xem cả cụm
  if (thieuSel(s)) return;
  ++VIEW_ID; MODE = 'ov'; syncView();
  if (!DATA || DATA._key !== curKey()) { xoaMan(); msg('Đang tải...'); }
  else msg('');
  ovNen(); renderOv();
};
$('btnLoad').onclick = function () {
  moXem('trips', 'load', 'Đang tải...', function (res, s) { CUR = s; msg(''); render(); });   // số liệu đã có ở ô + hàng chip, không nhắc lại
};

// ===== CẢ CỤM (03/12/2026): 1 bảng mọi tuyến cụm (Script Property FB_ROUTES) — giờ chạy lỗi, mất chuyến, xe cần xem, lệnh hôm kia chưa đẩy =====
// Mỗi tuyến đọc y như ô Tổng quan (load) + dải lệnh hôm kia (lvcday); 3 lượt cùng lúc cho máy chủ đỡ dồn, đọc tới đâu hiện tới đó.
// Chưa tính ô Lệnh (kiểm tra lệnh nặng, ~1–3 phút / tuyến): bấm 1 tuyến = mở Tổng quan tuyến đó (số đã đọc dùng luôn, khỏi tải lại).
// Mở: nút "Cả cụm" đầu màn Tổng quan, hoặc xoá trống ô Tuyến rồi bấm ô Tổng quan.
const CUM_SONG = 3;
let CUM = null;   // { ngay, hn, at, ds: [{ r, load, day, loiLoad, loiDay }] }
function cumTuyen() { return FAV_CODES.map(function (c) { return ROUTES.find(function (r) { return r.code === c; }); }).filter(Boolean); }
function cumNut() {
  const n = cumTuyen().length;
  return n > 1 ? '<div class="cum-mo"><button type="button" class="btn-soft" data-cum-mo="1">🗺 Cả cụm · ' + n + ' tuyến</button></div>' : '';
}
function cumMo(lamMoi) {
  if (!ROUTES.length) { msg('Danh sách tuyến đang tải, chờ vài giây rồi bấm lại.', 'info'); return; }
  if (!isoDate()) { msg('❌ Ngày chưa đúng, gõ dạng dd/mm/yyyy.', 'err'); $('date').focus(); return; }
  const ds = cumTuyen();
  if (!ds.length) { msg('Chưa có danh sách tuyến cụm (Script Property FB_ROUTES), báo người quản lý web.', 'info'); return; }
  const ngay = isoDate();
  ++VIEW_ID; MODE = 'cum'; LAST_RO = 'btnOv'; $('q').value = ''; xoaMan(); msg(''); syncView();
  if (!lamMoi && CUM && CUM.ngay === ngay && CUM.hn === vnTodayIso() && Date.now() - CUM.at < NAP_TTL) { renderCum(); return; }
  // lệnh hôm kia tính theo HÔM NAY (không theo ô ngày): đổi ngày thì dùng lại số vừa đọc (2 phút), khỏi đọc lại
  const cu = !lamMoi && CUM && CUM.hn === vnTodayIso() ? CUM : null;
  const me = CUM = { ngay: ngay, hn: vnTodayIso(), at: Date.now(), ds: ds.map(function (r) {
    const o = cu && cu.ds.find(function (x) { return x.r.id === r.id && x.day && Date.now() - x.dayAt < DAY_TTL; });
    return o ? { r: r, day: o.day, dayAt: o.dayAt } : { r: r };
  }) };
  const them = lamMoi ? { nocache: '1' } : {};
  const viec = me.ds.map(function (x) {   // giờ chạy + mất chuyến các tuyến trước, lệnh hôm kia sau
    return function () {
      return api(Object.assign({ _nen: 1, action: 'load', routeId: String(x.r.id), label: x.r.code, date: me.ngay }, them), 90000, 1)
        .then(function (res) { x.load = res; }, function (e) { x.loiLoad = loiTen(e); });
    };
  }).concat(me.ds.filter(function (x) { return !x.day; }).map(function (x) {
    return function () {
      return api(Object.assign({ _nen: 1, action: 'lvcday', routeId: String(x.r.id), label: x.r.code, date: me.hn }, them), 90000, 1)
        .then(function (res) { x.day = res.ngay ? res : null; x.dayAt = Date.now(); if (!res.ngay) x.loiDay = 'máy chủ cũ'; }, function (e) { x.loiDay = loiTen(e); });
    };
  }));
  let i = 0;
  const chay = function () {
    if (CUM !== me || i >= viec.length) return null;
    return viec[i++]().then(function () { if (CUM === me && MODE === 'cum') renderCum(); return chay(); });
  };
  for (let k = 0; k < CUM_SONG; k++) chay();
  renderCum();
}
function cumSo(d) {   // số của 1 tuyến từ kết quả load — như ô Tổng quan nhưng chưa tính lệnh
  const xe = new Set(), mau = { red: 0, yellow: 0, green: 0, purple: 0 };
  d.rows.forEach(function (r) {
    let co = false;
    WHY_KEYS.forEach(function (k) { if (r.k.indexOf(k) !== -1) { mau[k]++; co = true; } });
    if (co && plateK(r.xe)) xe.add(plateK(r.xe));
  });
  d.missed.forEach(function (t) { if (plateK(t.xe)) xe.add(plateK(t.xe)); });
  const dx = d.missed.filter(isDx).length;
  return { total: d.stats.total, warn: d.stats.warn, mau: mau, mat: d.missed.length - dx, dx: dx, xe: xe.size };
}
function renderCum() {
  const C = CUM; if (!C) return;
  const q = norm($('q').value);
  const dangDoc = C.ds.reduce(function (n, x) { return n + (x.load || x.loiLoad ? 0 : 1) + (x.day || x.loiDay ? 0 : 1); }, 0);
  const cho = '<span class="muted">…</span>', loi = function (t) { return '<span class="pill p-warn" title="' + esc(t) + '">chưa đọc được</span>'; };
  const ok = '<span class="ov-ok">✓</span>';
  let coViec = 0, nMat = 0, chuaDay = 0, han = '', ngayLenh = '';
  C.ds.forEach(function (x) {
    if (x.load) { const s = x.so = x.so || cumSo(x.load); if (s.xe) coViec++; nMat += s.mat; }
    if (x.day) { ngayLenh = x.day.ngay.slice(0, 5); han = x.day.han; if (x.day.chua.length) chuaDay++; }
  });
  const rows = C.ds.map(function (x, i) { return { x: x, i: i }; })
    .filter(function (o) { return !q || norm(routeText(o.x.r)).indexOf(q) !== -1; });
  const nd = C.ngay.slice(8) + '/' + C.ngay.slice(5, 7);
  let out = '<div class="panel-note ' + (dangDoc ? 'busy' : coViec || chuaDay ? '' : 'ok') + '">🗺 <b>Cả cụm · ' + C.ds.length + ' tuyến · ngày ' + nd + '</b>' +
    (dangDoc ? ' — đang đọc, còn ' + dangDoc + ' lượt…' : ': ' + (coViec ? coViec + ' tuyến có xe cần xem' : 'không tuyến nào có xe cần xem') +
      (nMat ? ' · ' + nMat + ' mất chuyến' : '') + (ngayLenh ? ' · lệnh ' + ngayLenh + ': ' + (chuaDay ? chuaDay + ' tuyến chưa đẩy đủ (hạn ' + esc(han) + ')' : 'đã đẩy đủ') : '')) +
    '. Bấm 1 tuyến để mở Tổng quan tuyến đó.</div>';
  out += '<table class="ov cum"><thead><tr><th>Tuyến</th><th>Chuyến</th><th>Giờ chạy</th><th>Mất chuyến</th><th title="Xe có giờ chạy lỗi hoặc mất chuyến (chưa tính lệnh)">Xe cần xem</th><th>Lệnh ' +
    (ngayLenh || 'hôm kia') + ' chưa đẩy</th></tr></thead><tbody>' + rows.map(function (o) {
      const x = o.x, s = x.so, d = x.day;
      const gio = !s ? (x.loiLoad ? loi(x.loiLoad) : cho) : !s.warn ? ok :
        WHY_KEYS.filter(function (k) { return s.mau[k]; }).map(function (k) { return '<span class="ov-c ov-' + k + '">' + s.mau[k] + '</span>'; }).join('');
      const mat = !s ? (x.loiLoad ? '' : cho) : (s.mat ? '<span class="pill p-mat">' + s.mat + ' mất</span> ' : '') + (s.dx ? '<span class="pill p-dx">' + s.dx + ' đề xuất</span>' : '') || ok;
      const xe = !s ? (x.loiLoad ? '' : cho) : s.xe ? '<b class="cum-n">' + s.xe + '</b>' : ok;
      const lenh = !d ? (x.loiDay ? loi(x.loiDay) : cho) : !d.total ? '<span class="muted">không có lệnh</span>' :
        !d.chua.length ? '<span class="ov-ok">✓ ' + d.total + '</span>' : '<span class="pill ' + (d.qua ? 'p-err' : 'p-warn') + '">' + d.chua.length + '/' + d.total + '</span>';
      return '<tr class="ov-r' + (s && (s.xe || s.warn) || d && d.chua.length ? '' : ' cum-sach') + '" data-cum="' + o.i + '"><td><button type="button" class="ov-xe">' + esc(x.r.code) + '</button>' +
        (x.r.name ? ' <span class="cum-ten">' + esc(x.r.name) + '</span>' : '') + '</td><td>' + (s ? s.total : x.loiLoad ? '' : cho) + '</td><td>' + gio + '</td><td>' + mat + '</td><td>' + xe + '</td><td>' + lenh + '</td></tr>';
    }).join('') + '</tbody></table>';
  if (!rows.length) out += '<div class="panel-note">Không có tuyến nào khớp ô lọc.</div>';
  setOut(out);
  if (!dangDoc) {
    const at = C.ds.map(function (x) { return x.load && x.load.at; }).filter(Boolean);
    if (at.length) showDataAt(Math.min.apply(null, at));
  }
}
$('out').addEventListener('click', function (ev) {
  if (!ev.target.closest) return;
  if (ev.target.closest('[data-cum-mo]')) { cumMo(); return; }
  const tr = MODE === 'cum' && ev.target.closest('tr[data-cum]'), x = tr && CUM && CUM.ds[+tr.dataset.cum];
  if (!x) return;
  // mở Tổng quan tuyến đó, dùng luôn số vừa đọc (đúng ngày đang chọn) cho khỏi tải lại
  const key = String(x.r.id) + '|' + CUM.ngay;
  if (x.load && CUM.ngay === isoDate()) { x.load._key = key; NAP.load = { key: key, cho: false, at: CUM.at, p: Promise.resolve(x.load) }; NAP_LUU.load(x.load); }
  if (x.day && CUM.hn === vnTodayIso()) DAY[String(x.r.id) + '|' + CUM.hn] = { cho: false, at: x.dayAt, res: x.day };
  $('route').value = routeText(x.r); localStorage.setItem('last_route', routeText(x.r));
  $('plate').value = ''; $('q').value = '';
  $('btnOv').click();
});

// 03/12/2026: ô lọc chờ ngừng gõ 150 ms mới vẽ lại bảng (bảng dài trên điện thoại: vẽ lại theo từng phím làm gõ bị khựng)
let Q_HEN = 0;
$('q').oninput = function () { clearTimeout(Q_HEN); Q_HEN = setTimeout(rerender, 150); };
$('onlyWarn').onchange = function () { clearTimeout(Q_HEN); rerender(); };

// ===== SO SÁNH EBMS =====
let EB = null, MODE = 'none';
let NV = null;
let LV = null;
let BT = null;
let GP = null;
let UD = null; // màn Hoàn tác
let KY = null; // màn Điều hành ký
let C2 = null; // màn Ca 2 tự động
function rerender() {
  if (MODE === 'ebms' && EB) renderEbms();
  else if (MODE === 'nv' && NV) renderNv();
  else if (MODE === 'lvc' && LV) renderLvc();
  else if (MODE === 'auto') { if (AU) renderAuto(); }
  else if (MODE === 'bt' && BT) renderBt();
  else if (MODE === 'gps' && GP) renderGps();
  else if (MODE === 'undo') { if (UD) renderUndo(); }
  else if (MODE === 'ky') { if (KY) renderKy(); }
  else if (MODE === 'ca2') { if (C2) renderCa2(); }
  else if (MODE === 'lap') { if (window.renderLap) window.renderLap(); }
  else if (MODE === 'trips' && DATA) render();
  else if (MODE === 'ov') renderOv();
  else if (MODE === 'cum') renderCum();
}

function catOf(loai) {
  loai = String(loai || '');
  if (loai.includes('KHỚP')) return 'ok';
  if (loai.includes('LỆCH GIỜ KẾ HOẠCH')) return 'plan';
  if (loai.includes('LỆCH')) return 'warn';
  if (loai.includes('KHÔNG CÓ PHÂN CÔNG')) return 'nopc';
  if (loai.includes('THIẾU EBMS')) return 'noebms';
  return '';
}

function ebMsg(res) {
  const nLech = res.results.filter(r => catOf(r.loai) !== 'ok').length;
  // GPS đọc lỗi / chưa cấu hình / đang hỏi cũng báo vàng: cột GPS đang thiếu
  const goiY = res.gps && !g3Tk() && /lỗi|không vào được/i.test(res.gps) ? ' — bấm 🛰 Bình Anh để hỏi GPS3 từ máy này' : '';
  msg('PC ' + res.pcCount + ' · EBMS ' + res.ebmsCount + (res.gps ? ' · 🛰 ' + res.gps + goiY : ''), nLech || /lỗi|chưa cấu hình|không vào được|đang hỏi/i.test(res.gps || '') ? 'warn' : 'ok');
}
$('btnEbms').onclick = function () {
  moXem('ebms', 'ebms', 'Đang so sánh EBMS (có thể mất 20-40 giây)...', function (res, s) {
    if (!res.results) throw new Error('Server chưa có action "ebms". Thêm dòng router vào Web.gs, dán Ebms.gs, rồi Deploy lại BẢN MỚI.');
    ebMsg(res);
    renderEbms();
    if (res.g3) g3Them(res, s);
  }, g3Tk() ? { g3tb: 1 } : null, 180000);
};

// ===== GPS3 HỎI TỪ MÁY NÀY (16/12/2026, anh chọn "cách b") =====
// Bình Anh chặn mọi máy ở nước ngoài (máy chủ Google, GitHub) từ khoảng 14/12/2026. Máy ở Việt Nam vào được, và API GPS3 cho web gọi thẳng.
// Máy nào lưu tài khoản Bình Anh (kho mật 'g3tk', KHÔNG gửi lên máy chủ web) thì So sánh EBMS gửi g3tb=1:
//   máy chủ so CityBus – EBMS như cũ rồi trả res.g3 = {ngay, xe: {biển: {id, companyId} | 0 | null}} (null = chưa biết mã xe GPS3)
//   -> web đăng nhập GPS3, tra mã xe còn thiếu (danh sách xe), lấy ra/vào trạm + dừng đỗ từng xe, gửi lên 'ebmsgps' để máy chủ tính như cũ.
// Máy chưa lưu tài khoản: như cũ (máy chủ tự hỏi GPS3; đang bị chặn thì dòng 🛰 báo).
const G3_API = 'https://gps3.binhanh.vn/api/v1';
let G3_TOK = null;   // { t: token, at: lúc lấy } — chỉ giữ trong trang, 45 phút
function g3Tk() { try { const x = JSON.parse(matDoc('g3tk') || 'null'); return x && x.u && x.p ? x : null; } catch (e) { return null; } }
function g3Post(duong, body, tok) {
  const h = { 'Content-Type': 'application/json' };
  if (tok) h.Authorization = 'Bearer ' + tok;
  return fetch(G3_API + duong, { method: 'POST', headers: h, body: JSON.stringify(body), credentials: 'omit', cache: 'no-store' });
}
function g3Login(force, thu) {   // thu = { u, p }: đăng nhập thử tài khoản vừa gõ, chưa lưu
  if (!force && G3_TOK && Date.now() - G3_TOK.at < 45 * 60000) return Promise.resolve(G3_TOK.t);
  const tk = thu || g3Tk();
  if (!tk) return Promise.reject(new Error('máy này chưa lưu tài khoản Bình Anh'));
  return g3Post('/authentication/login', { UserName: tk.u, Password: tk.p, IPClient: '127.0.0.1', AppType: 0, ClientType: 1 })
    .then(function (r) { return r.json(); }).then(function (j) {
      const d = j && j.data;
      if (!d || d['0'] !== 1 || !d['9']) { const e = new Error('sai tài khoản hoặc mật khẩu Bình Anh'); e.g3mk = true; throw e; }
      G3_TOK = { t: d['9'], at: Date.now() };
      return d['9'];
    });
}
function g3Goi(duong, body) {   // có token; GPS3 báo hết hạn (401) thì đăng nhập lại 1 lần
  return g3Login(false).then(function (t) { return g3Post(duong, body, t); })
    .then(function (r) { return r.status !== 401 ? r : g3Login(true).then(function (t) { return g3Post(duong, body, t); }); });
}
const g3Bien = x => String(x || '').toUpperCase().replace(/[^0-9A-Z]/g, '');   // giống ebms_plate_ (Ebms.gs)
function g3DsXe() {   // danh sách xe GPS3 rút gọn (~1.400 xe), cách đọc giống gps3_ids_ (Ebms.gs)
  return g3Goi('/vehicleonline/list', { getObd2: false }).then(function (r) { return r.json(); }).then(function (j) {
    const veh = [];
    (function walk(x) {
      if (Array.isArray(x)) x.forEach(walk);
      else if (x && typeof x === 'object') {
        if (x.id != null && ('vehiclePlate' in x || 'privateCode' in x))
          veh.push({ id: x.id, companyId: x.companyId == null ? null : x.companyId, privateCode: x.privateCode || '', vehiclePlate: x.vehiclePlate || '' });
        Object.keys(x).forEach(function (k) { if (x[k] && typeof x[k] === 'object') walk(x[k]); });
      }
    })(j);
    return veh;
  });
}
function g3TimXe(veh, bien) {   // đúng thứ tự tìm của gps3_ids_: mã riêng -> đúng biển số -> biển số bắt đầu bằng
  const k = g3Bien(bien);
  return veh.find(v => g3Bien(v.privateCode) === k) || veh.find(v => g3Bien(v.vehiclePlate) === k) ||
         veh.find(v => g3Bien(v.vehiclePlate).indexOf(k) === 0) || null;
}
function g3Hoi(g3) {   // -> { items: {biển: {io, stop, loi} | null}, veh: danh sách xe (chỉ khi phải tra) }
  const xe = g3.xe || {}, bien = Object.keys(xe);
  return g3Login(false).then(function () { return bien.some(b => xe[b] === null) ? g3DsXe() : null; }).then(function (veh) {
    const ids = {}, items = {};
    bien.forEach(function (b) {
      items[b] = null;
      if (xe[b]) ids[b] = xe[b];
      else if (xe[b] === null && veh) { const v = g3TimXe(veh, b); if (v) ids[b] = { id: v.id, companyId: v.companyId }; }
    });
    const bc = function (duong, v) {   // 1 báo cáo của 1 xe trong ngày; null = đọc lỗi, [] = không có dữ liệu
      const body = { pageIndex: 0, pageSize: 1000, fromDate: g3.ngay + 'T00:00:00', toDate: g3.ngay + 'T23:59:59', vehicleIds: [v.id], vehicleId: v.id, languageId: 1 };
      if (v.companyId != null) body.companyId = v.companyId;
      return g3Goi(duong, body).then(function (r) { return r.status >= 400 ? null : r.text(); }).then(function (t) {
        if (t == null) return null;
        if (!t) return [];
        const d = JSON.parse(t).data;
        return Array.isArray(d) ? d : (d && d.items) || [];
      }).catch(function () { return null; });
    };
    return Promise.all(Object.keys(ids).map(function (b) {
      return Promise.all([bc('/stationsinout/page', ids[b]), bc('/stop-report/page', ids[b])]).then(function (a) {
        // chỉ gửi các trường máy chủ dùng (gps3_stays_ / gps3_stops_) cho nhẹ
        items[b] = { io: (a[0] || []).map(x => ({ landMarkName: x.landMarkName, timeInStation: x.timeInStation, timeOutStation: x.timeOutStation })),
                     stop: (a[1] || []).map(x => ({ coordinate: x.coordinate, startLatitude: x.startLatitude, startLongitude: x.startLongitude, startTime: x.startTime, endTime: x.endTime })),
                     loi: !a[0] || !a[1] };
      });
    })).then(function () { return { items: items, veh: veh }; });
  });
}
function g3Loi(e) { return e && e.g3mk ? e.message : e && e.name === 'TypeError' ? 'không vào được GPS3 (mạng hoặc Bình Anh lỗi)' : loiTen(e); }
function g3Them(res, s) {   // đã vẽ bảng EBMS; giờ hỏi GPS3 từ máy này rồi vẽ lại có cột GPS
  if (res._g3) return;   // kết quả này đang / đã hỏi (bấm lại trong 2 phút dùng lại kết quả cũ)
  res._g3 = 1;
  const g3 = res.g3, xong = function () { delete res.g3; if (EB === res && MODE === 'ebms') { ebMsg(res); renderEbms(); } };
  g3Hoi(g3).then(function (k) {
    const body = { action: 'ebmsgps', routeId: s.id, label: s.code, date: g3.ngay, results: res.results, items: k.items };
    if (k.veh) body.veh = k.veh;
    return apiPost(body, 120000);
  }).then(function (r2) {
    if (!r2.results) throw new Error(MAY_CHU_CU);
    res.results = r2.results; res.gps = r2.gps; xong();
  }).catch(function (e) {
    res.results.forEach(function (r) { delete r.hoiGps; });
    res.gps = 'GPS3 từ máy này lỗi: ' + g3Loi(e) + ' — vẫn so CityBus với EBMS';
    if (e && e.g3mk) G3_TOK = null;
    xong();
  });
}
function g3Form() {
  const tk = g3Tk();
  $('g3User').value = tk ? tk.u : ''; $('g3Pass').value = ''; $('g3Err').textContent = '';
  $('g3Pass').placeholder = tk ? '(đã lưu — nhập để đổi)' : '';
  $('g3Xoa').hidden = !tk;
  openBox('g3');
  setTimeout(function () { ($('g3User').value ? $('g3Pass') : $('g3User')).focus(); }, 50);
}
$('btnG3').onclick = g3Form;
$('fG3').onsubmit = function (ev) {
  ev.preventDefault();
  const u = $('g3User').value.trim(), cu = g3Tk(), pw = $('g3Pass').value || (cu && cu.u === u ? cu.p : '');
  if (!u || !pw) { $('g3Err').textContent = '❌ Nhập đủ tài khoản và mật khẩu Bình Anh'; return; }
  $('g3Err').textContent = ''; $('g3Btn').disabled = true; $('g3Btn').textContent = 'Đang thử đăng nhập Bình Anh...';
  G3_TOK = null;
  g3Login(true, { u: u, p: pw }).then(function () {   // đăng nhập được mới lưu; sai thì tài khoản cũ còn nguyên
    matLuu('g3tk', JSON.stringify({ u: u, p: pw }));
    $('g3Pass').value = ''; closeBox(); napBo(['ebms']);
    msg('✅ Đã lưu tài khoản Bình Anh trên máy này. Bấm So sánh EBMS để xem cột GPS3.', 'ok');
  }).catch(function (e) {
    G3_TOK = null;
    $('g3Err').textContent = '❌ ' + g3Loi(e);
  }).then(function () { $('g3Btn').disabled = false; $('g3Btn').textContent = 'Lưu trên máy này'; });
};
$('g3Xoa').onclick = function () {
  matXoa('g3tk'); G3_TOK = null; closeBox(); napBo(['ebms']);
  msg('Đã xoá tài khoản Bình Anh khỏi máy này.', 'ok');
};

// Chỉ ĐỌC để tra tay. Cột xếp theo từng thứ cần so, 3 nguồn EBMS · PC (CityBus) · GPS đứng cạnh nhau; giờ VỀ in đậm (thứ cần soi nhất).
// [tên cột, cách lấy, class ('g' = vạch ngăn nhóm, 'gv' = giờ về), 1 = cột GPS (ẩn khi máy chủ không gửi dữ liệu GPS)]
const ebCo = v => !!v && v !== '-';
const ebLichEb = r => ebCo(r.khDi) || ebCo(r.khDen) ? (ebCo(r.khDi) ? r.khDi : '') + '-' + (ebCo(r.khDen) ? r.khDen : '') : '-';
// 28/11/2026: mọi nhóm cùng thứ tự CityBus · EBMS · GPS như bảng gọn (trước là EBMS · PC · GPS)
const EB_COT = [
  ['Lịch CityBus', r => r.lichChayPC, 'g'], ['Lịch EBMS', ebLichEb],
  ['Xe CityBus', r => r.xePC, 'g'], ['Xe EBMS', r => ebCo(r.thXe) ? r.thXe : r.khXe],
  ['Đi CityBus', r => r.gioDiPC, 'g'], ['Đi EBMS', r => r.thDi], ['Đi GPS', r => r.gpsDi, '', 1],
  ['Về CityBus', r => r.gioDenPC, 'g gv'], ['Về EBMS', r => r.thDen, 'gv'], ['Về GPS', r => r.gpsVe, 'gv', 1],
  ['Lệch đi', r => r.chenhLechDi, 'g'], ['Lệch về', r => r.chenhLechDen], ['CityBus−GPS (đi/về)', r => r.pcGps, '', 1], ['EBMS−GPS (đi/về)', r => r.ebGps, '', 1],
  ['TT EBMS', r => r.trangThaiEBMS, 'g'], ['Xe KH EBMS', r => r.khXe], ['Bến CityBus', r => r.benXuatPhatPC], ['Bến EBMS', r => r.benDau], ['So bến', r => r.soBen]
];
// ô đầu mỗi dòng (cả 2 bảng): lịch chạy + biển số, cố định bên trái khi kéo ngang
const ebLich = r => ebCo(r.lichChayPC) ? r.lichChayPC : ebLichEb(r);
const ebXe = r => ebCo(r.xePC) ? r.xePC : ebCo(r.thXe) ? r.thXe : ebCo(r.khXe) ? r.khXe : '';
const ebChuyen = r => '<td class="ch"><b>' + esc(ebLich(r)).replace('-', '-<wbr>') + '</b>' + (ebXe(r) ? '<small>' + esc(ebXe(r)) + '</small>' : '') + '</td>';
// GPS3 chỉ được hỏi cho chuyến CityBus lệch EBMS (từ 7 phút). Máy chủ ghi kết luận ở đầu dòng ghi chú "🛰 <NHÃN>: ..." (GPS3_KQ trong ebms.gs)
// và gửi r.gpsKq = sua / ok / ro cho cả dòng. Mỗi kết luận vẽ thành 1 khung màu theo nhãn; dòng 🛰 không có nhãn (máy chủ cũ) để khung trung tính.
const GPS_KQ = { 'XEM LẠI CITYBUS': 'sua', 'CITYBUS ĐÚNG': 'ok', 'CHƯA RÕ': 'ro' };
function ebGhi(ghi) {
  return String(ghi || '').split(' | ').filter(Boolean).map(function (s) {
    if (s.indexOf('🛰') !== 0) return '<div>' + esc(s) + '</div>';
    const m = s.match(/^🛰\s*([^:]+): ([\s\S]*)$/), k = m && GPS_KQ[m[1]];
    return '<div class="gk' + (k ? ' gk-' + k : '') + '">' + (k ? '<b>🛰 ' + esc(m[1]) + '</b>' + esc(m[2]) : '🛰 ' + esc(s.replace(/^🛰\s*/, ''))) + '</div>';
  }).join('');
}
function renderEbms() {
  const R = EB.results, cnt = { ok: 0, warn: 0, plan: 0, nopc: 0, noebms: 0 };
  const coGhiGps = r => String(r.ghi || '').indexOf('🛰') !== -1, gpsSua = r => r.gpsKq === 'sua', gpsOk = r => r.gpsKq === 'ok', gpsRo = r => r.gpsKq === 'ro';
  R.forEach(function (r) { const c = catOf(r.loai); if (cnt[c] != null) cnt[c]++; });
  // 28/11/2026: chip xếp theo mức cần xử lý, nói KẾT LUẬN (không nói quá trình kiểm tra như "Lệch giờ", "Đã hỏi GPS")
  $('stats').innerHTML = statHtml([['Tổng chuyến', R.length, '', 'all'], ['Cần xử lý', R.length - cnt.ok, 'e-warn', 'canxem'],
    ['Xem lại CityBus', R.filter(gpsSua).length, 'e-nopc', 'gpssua'], ['CityBus đúng', R.filter(gpsOk).length, 'e-ok', 'gpsok'],
    ['GPS chưa rõ', R.filter(gpsRo).length, 'e-n', 'gpsro'],
    ['Thiếu phân công', cnt.nopc, 'e-nopc', 'nopc'], ['Thiếu EBMS', cnt.noebms, 'e-noebms', 'noebms'],
    ['Khớp EBMS', cnt.ok, 'e-ok', 'ok']].filter(x => x[1] || x[3] === 'all' || x[3] === FIL));

  const coGps = R.some(r => r.gpsDi), cols = coGps ? EB_COT : EB_COT.filter(x => !x[3]);
  const q = norm($('q').value);
  const hit = (r, c) => !FIL || FIL === 'all' || FIL === c || (FIL === 'canxem' && c !== 'ok') || (FIL === 'lech' && (c === 'warn' || c === 'plan')) ||
    (FIL === 'gps' && coGhiGps(r)) || (FIL === 'gpssua' && gpsSua(r)) || (FIL === 'gpsok' && gpsOk(r)) || (FIL === 'gpsro' && gpsRo(r));
  const cls = x => x[2] ? ' class="' + x[2] + '"' : '';
  let html = '';
  R.forEach(function (r, i) {
    const c = catOf(r.loai);
    if (!hit(r, c)) return;
    const v = cols.map(x => x[1](r) || '');
    if (q && norm(r.loai + ' ' + r.ghi + ' ' + v.join(' ')).indexOf(q) === -1) return;   // bảng gọn cũng tìm trên đủ cột: gõ biển số vẫn ra
    // Chi tiết: "Ghi chú" (lý do lệch) ngay sau cột Loại cho khỏi kéo ngang; mỗi ý 1 dòng, kết luận của GPS đóng khung
    html += '<tr class="e-' + c + ' eb-r" data-i="' + i + '" title="Bấm để xem đủ chi tiết chuyến">' + ebChuyen(r) +
      (EB_FULL ? '<td class="loai">' + esc(r.loai) + '</td><td class="notes">' + ebGhi(r.ghi) + '</td>' +
      (function () { const to = ebToRow(r); return v.map(function (t, i) { const g = EB_COT_GIO[cols[i][0]];
        return '<td' + cls(cols[i]) + '>' + (g && to[g[0]][g[1]] ? ebO(t === '-' ? '' : t, true) : esc(t)) + '</td>'; }).join(''); })() : ebGon(r, coGps)) + '</tr>';
  });
  const nGio = coGps ? 3 : 2, thGio = '<th class="g">CityBus</th><th>EBMS</th>' + (coGps ? '<th>GPS</th>' : '');
  $('btnEbFull').textContent = EB_FULL ? '📋 Thu gọn' : '📋 Chi tiết';
  $('out').innerHTML = (EB_FULL
    ? '<table class="t-ebms t-full"><thead><tr><th class="ch">Chuyến</th><th>Loại</th><th>Ghi chú</th>' + cols.map(x => '<th' + cls(x) + '>' + x[0] + '</th>').join('') + '</tr>'
    : '<table class="t-ebms t-gon' + (coGps ? '' : ' g2') + '"><thead><tr><th rowspan="2" class="ch">Chuyến</th><th rowspan="2">Đầu bến</th><th colspan="' + nGio + '" class="g">Giờ đi</th>' +
      '<th colspan="' + nGio + '" class="g">Giờ đến</th><th rowspan="2" class="g">Kết quả</th></tr><tr>' + thGio + thGio + '</tr>') + '</thead><tbody>' +
    (html || '<tr><td colspan="' + (EB_FULL ? cols.length + 3 : nGio * 2 + 3) + '">' + emptyText() + '</td></tr>') + '</tbody></table>';
}
// BẤM 1 CHUYẾN = mở đủ chi tiết trong khung nổi (28/11/2026): khỏi kéo ngang bảng chi tiết để tìm 1 ô
function ebChiTiet(r) {
  const v = x => ebCo(x) ? esc(x) : '<span class="muted">—</span>', to = ebToRow(r), coGps = EB.results.some(x => x.gpsDi);
  const gio = function (m, ten) {
    const k = EB_GIO[m];
    return '<tr><th>' + ten + '</th>' + [0, 1].map(j => '<td>' + (to[m][j] ? ebO(ebCo(r[k[j]]) ? r[k[j]] : '', true) : v(r[k[j]])) + '</td>').join('') +
      (coGps ? '<td>' + v(r[k[2]]) + '</td>' : '') + '</tr>';
  };
  const dong = (ten, x) => ebCo(x) ? '<div><span>' + ten + '</span><b>' + esc(x) + '</b></div>' : '';
  $('ebctT').textContent = ebLich(r) + (ebXe(r) ? ' · ' + ebXe(r) : '');
  $('ebctB').innerHTML = '<div class="ect-loai e-' + catOf(r.loai) + '">' + esc(r.loai) + '</div>' +
    '<table class="ect-gio"><thead><tr><th></th><th>CityBus</th><th>EBMS</th>' + (coGps ? '<th>GPS</th>' : '') + '</tr></thead><tbody>' +
    '<tr><th>Lịch</th><td>' + v(r.lichChayPC) + '</td><td>' + v(ebLichEb(r)) + '</td>' + (coGps ? '<td></td>' : '') + '</tr>' +
    '<tr><th>Xe</th><td>' + v(r.xePC) + '</td><td>' + v(ebCo(r.thXe) ? r.thXe : r.khXe) + '</td>' + (coGps ? '<td></td>' : '') + '</tr>' +
    gio(0, 'Giờ đi') + gio(1, 'Giờ đến') + '</tbody></table>' +
    '<div class="ect-kv">' + dong('Bến CityBus', r.benXuatPhatPC) + dong('Bến EBMS', r.benDau) + dong('So bến', r.soBen) + dong('Trạng thái EBMS', r.trangThaiEBMS) +
      dong('Xe kế hoạch EBMS', r.khXe) + dong('Lệch đi / về', [r.chenhLechDi, r.chenhLechDen].filter(ebCo).join(' / ')) +
      dong('CityBus − GPS', r.pcGps) + dong('EBMS − GPS', r.ebGps) + '</div>' +
    (String(r.ghi || '').trim() ? '<div class="ect-ghi">' + ebGhi(r.ghi) + '</div>' : '');
  openBox('ebct');
}
$('out').addEventListener('click', function (ev) {
  if (MODE !== 'ebms' || !EB || (ev.target.closest && ev.target.closest('a, button, input'))) return;
  const tr = ev.target.closest && ev.target.closest('tr.eb-r[data-i]');
  if (tr && EB.results[+tr.dataset.i]) ebChiTiet(EB.results[+tr.dataset.i]);
});
// Bảng GỌN (mặc định, anh dặn 11/11/2026): chỉ Lịch chạy · Đầu bến · Giờ đi · Giờ đến, mỗi giờ 3 nguồn CityBus · EBMS · GPS đứng cạnh nhau, cuối dòng là kết quả.
// Nút "📋 Chi tiết" trên thanh lọc mở bảng đủ cột (EB_COT); không nhớ qua lần mở web sau, lần nào vào cũng là bảng gọn.
let EB_FULL = (function () { try { return localStorage.getItem('eb_full') === '1'; } catch (e) { return false; } })();   // nhớ chế độ xem trên máy này
const EB_LECH = 7;   // phút, như EBMS_ACTUAL_TOL trong ebms.gs: 2 nguồn cách nhau từ ngần này thì tô ô giờ
const EB_GIO = [['gioDiPC', 'thDi', 'gpsDi'], ['gioDenPC', 'thDen', 'gpsVe']];   // [CityBus, EBMS, GPS] của giờ đi, giờ đến
const ebPhut = s => { const m = /^(\d{1,2}):(\d{2})/.exec(String(s || '')); return m ? m[1] * 60 + +m[2] : null; };
const ebLech = (a, b) => { a = ebPhut(a); b = ebPhut(b); if (a == null || b == null) return false; const d = Math.abs(a - b); return Math.min(d, 1440 - d) >= EB_LECH; };
// TÔ ĐỎ Ô GIỜ SAI (24/11/2026: trước chỉ tô khi 2 bên đều có giờ, bên trống thì không tô; bảng Chi tiết không tô) -> [CityBus, EBMS]:
//   - 2 bên đều có giờ, lệch từ EB_LECH phút: có giờ GPS thì tô bên cách GPS từ EB_LECH phút (bên sai), GPS không phân xử được thì tô cả 2.
//   - 1 bên có giờ, bên kia TRỐNG, mà dòng không khớp (⚠️ LỆCH / 🔴 EBMS chưa xác nhận / 🟠...): tô ô TRỐNG (ghi "thiếu").
//     Dòng ✅ KHỚP (vd xe vừa về, EBMS chưa kịp có giờ) và dòng thiếu hẳn 1 nguồn (THIẾU EBMS / KHÔNG CÓ PHÂN CÔNG) thì không tô ô trống.
function ebTo(pc, eb, gps, r) {
  const co = v => ebPhut(v) != null;
  if (co(pc) && co(eb)) {
    if (!ebLech(pc, eb)) return [false, false];
    const a = co(gps) && ebLech(pc, gps), b = co(gps) && ebLech(eb, gps);
    return a || b ? [a, b] : [true, true];
  }
  const loai = String((r && r.loai) || '');
  if (co(pc) === co(eb) || catOf(loai) === 'ok' || /THIẾU EBMS|KHÔNG CÓ PHÂN CÔNG/.test(loai)) return [false, false];
  return [!co(pc), !co(eb)];
}
// ô giờ đã tô: giờ in đỏ đóng khung; ô trống ghi "thiếu"
const ebO = (t, to) => to ? '<b class="lg">' + esc(t || 'thiếu') + '</b>' : esc(t);
// bảng Chi tiết: cột nào là giờ CityBus / EBMS của mốc nào ([mốc 0 = đi, 1 = đến], [0 = CityBus, 1 = EBMS])
const EB_COT_GIO = { 'Đi CityBus': [0, 0], 'Đi EBMS': [0, 1], 'Về CityBus': [1, 0], 'Về EBMS': [1, 1] };
function ebToRow(r) {
  return EB_GIO.map(k => { const v = k.map(x => ebCo(r[x]) ? r[x] : ''); return ebTo(v[0], v[1], v[2], r); });
}
function ebGon(r, coGps) {
  const o = function (t, to, c) { return '<td' + (c ? ' class="' + c + '"' : '') + '>' + ebO(t, to) + '</td>'; };
  // ô Chuyến (lịch + biển số) do renderEbms vẽ (ebChuyen); kq "tron": chuyến không có ghi chú
  return '<td class="ben">' + esc(ebCo(r.benDau) ? r.benDau : ebCo(r.benXuatPhatPC) ? r.benXuatPhatPC : '') + '</td>' +
    EB_GIO.map(function (k, i) {
      const v = k.map(x => ebCo(r[x]) ? r[x] : ''), to = ebTo(v[0], v[1], v[2], r), gv = i ? ' gv' : '';
      return o(v[0], to[0], 'g' + gv) + o(v[1], to[1], gv.trim()) + (coGps ? o(v[2], false, gv.trim()) : '');
    }).join('') +
    '<td class="notes g kq' + (String(r.ghi || '').trim() ? '' : ' tron') + '"><b>' + esc(r.loai) + '</b>' + ebGhiGon(r.ghi) + '</td>';
}
// Kết quả GỌN (28/11/2026): có kết luận GPS thì chỉ hiện kết luận đó (việc phải làm); không thì 1 ý đầu. Ý còn lại: bấm dòng xem đủ.
function ebGhiGon(ghi) {
  const ds = String(ghi || '').split(' | ').filter(Boolean), gps = ds.filter(s => s.indexOf('🛰') === 0);
  const hien = gps.length ? gps : ds.slice(0, 1), con = ds.length - hien.length;
  return ebGhi(hien.join(' | ')) + (con > 0 ? '<i class="eb-them">+' + con + ' ghi chú · bấm dòng để xem</i>' : '');
}
$('btnEbFull').onclick = function () { EB_FULL = !EB_FULL; try { localStorage.setItem('eb_full', EB_FULL ? '1' : ''); } catch (e) {} if (MODE === 'ebms' && EB) renderEbms(); };

// ===== RENDER =====
const WHY_KEYS = ['red', 'yellow', 'green', 'purple'];

function render() {
  const st = DATA.stats, nDx = DATA.missed.filter(isDx).length;
  // 1 hàng duy nhất: số liệu + màu + lọc (bấm là chỉ xem loại đó). Loại nào bằng 0 thì không hiện.
  const nk = { red: 0, yellow: 0, green: 0, purple: 0 };
  DATA.rows.forEach(function (r) { WHY_KEYS.forEach(function (k) { if (r.k.indexOf(k) !== -1) nk[k]++; }); });
  $('stats').innerHTML = statHtml([['Tất cả', st.total, '', 'all'], ['Có cảnh báo', st.warn, 'e-warn', 'warn'],
    ['Đỏ · trễ, lệch ≥ 6 phút', nk.red, 'c-r', 'red'], ['Vàng · lệch 5 phút', nk.yellow, 'c-y', 'yellow'], ['Xanh · đi khác lịch', nk.green, 'c-g', 'green'], ['Tím · trùng giờ', nk.purple, 'c-p', 'purple'],
    ['Mất chuyến', st.missed - nDx, 'e-nopc', 'mat'], ['Đề xuất mất chuyến', nDx, 'e-warn', 'mat']].filter(x => x[1] || x[3] === 'all'));

  const q = norm($('q').value);
  const hit = r => !FIL || FIL === 'all' || FIL === 'mat' || (FIL === 'warn' ? !!r.k.join('') : r.k.indexOf(FIL) !== -1);
  let band = false, prev = null, html = '';
  DATA.rows.forEach(function (r) {
    if (r.xe !== prev) { band = !band; prev = r.xe; }
    if (q && norm(r.xe + ' ' + r.lich).indexOf(q) === -1) return;
    if (!hit(r)) return;
    const cells = r.t.map((v, i) => '<td class="' + r.k[i] + '"' + (r.n[i] ? ' title="' + esc(r.n[i]) + '"' : '') + '>' + esc(v) + '</td>').join('');
    const ch = r.chenh == null ? '' : (r.chenh > 0 ? '+' : '') + r.chenh + ' phút';
    html += '<tr class="' + (band ? 'bandB' : '') + '"><td>' + esc(r.xe) + '</td><td>' + esc(r.lich) + '</td>' + cells +
      '<td class="' + (r.k[1] === 'green' ? 'green' : '') + '">' + ch + '</td></tr>';
  });
  $('out').innerHTML = '<table><thead><tr><th>Xe</th><th>Lịch chạy</th><th>Giờ điều xe</th><th>Giờ đi</th><th>Giờ đến</th><th>Giờ về bến</th><th>Chênh lệch giờ đi</th></tr></thead><tbody>' +
    (html || '<tr><td colspan="7">' + emptyText() + '</td></tr>') + '</tbody></table>';
}

// ===== TRÍCH XUẤT NHÂN VIÊN =====
(function () { const v = localStorage.getItem('nguoi_do'); if (v) $('nguoiDo').value = v; })();
// Ô "Người đo cồn" chỉ hiện ở màn Nhân viên: đổi tên là đổi luôn trong bảng + khi copy, khỏi trích xuất lại
$('nguoiDo').oninput = function () {
  const nd = $('nguoiDo').value.trim(); localStorage.setItem('nguoi_do', nd);
  if (MODE === 'nv' && NV) { NV.rows.forEach(function (r) { r.nguoiDo = nd; }); renderNv(); }
};

$('btnNv').onclick = function () {
  const nd = $('nguoiDo').value.trim(); localStorage.setItem('nguoi_do', nd);
  moXem('nv', 'nv', 'Đang trích xuất nhân viên...', function (res, s) {
    if (!res.rows) throw new Error('Server chưa có action "nv". Thêm dòng router vào Web.gs, dán Nv.gs, rồi Deploy lại BẢN MỚI.');
    res.tuyen = s.code;
    if (res.conCho && !res._conDa) { res._conDa = true; nvCon(s, res); }   // link đo cồn chưa có sẵn: tải ngầm, không bắt chờ danh sách nhân viên
    msg(''); renderNv();
  }, { nguoiDo: nd });
};

// Link file đo cồn (máy chủ mở file tổng rất chậm, 20 giây – 5 phút): tải NGẦM sau khi đã hiện nhân viên, không khoá nút.
// Xong thì vẽ lại nút "📝 Nhập đo cồn" nếu vẫn đang xem đúng bảng nhân viên đó.
function nvCon(s, nv) {
  nv.conLoading = true;
  api({ action: 'con', routeId: s.id, label: s.code, date: isoDate() }, 330000, 0).then(function (r) {
    nv.con = r.con || []; nv.conAll = r.conAll || nv.conAll;
  }).catch(function () { nv.conFail = true; })
    .then(function () { nv.conLoading = false; if (MODE === 'nv' && NV === nv) renderNv(); });
}

function nvVisible() {
  const q = norm($('q').value);
  return NV.rows.filter(r => !q || norm(r.ten + ' ' + r.chucVu).indexOf(q) !== -1);
}

function renderNv() {
  const st = NV.stats;
  $('stats').innerHTML = chipHtml([['Tổng nhân viên', st.total], ['Lái xe', st.drivers], ['Tiếp viên', st.attendants], ['Trùng tên khác SĐT', st.ambiguous]]);
  const body = nvVisible().map(r => '<tr class="' + (r.isAmbiguous ? 'e-amb' : '') + '"><td>' + esc(r.ngay) + '</td><td>' + esc(r.tuyen) + '</td><td>' + esc(r.gioDi) +
    '</td><td>' + esc(r.gioXuatBen) + '</td><td>' + esc(r.thoiGianDo) + '</td><td class="left">' + esc(r.ten) + '</td><td>' + esc(r.chucVu) +
    '</td><td>' + (r.trangThai ? '✅' : '⬜') + '</td><td>' + (r.viPham ? '⚠️' : '⬜') + '</td><td>' + esc(r.nguoiDo) + '</td></tr>').join('');
  // nút mở file báo cáo đo nồng độ cồn của tuyến (đọc từ tab DS của file tổng, xem Con.gs)
  const con = (NV.con || []).map(x => '<a class="link-btn" href="' + safeUrl(x.url) + '" target="_blank" rel="noopener">📝 Nhập đo cồn tuyến ' + esc(x.tuyen) + '</a>').join('') ||
    (NV.conLoading ? '<span class="edit-hint">⏳ Đang tìm file đo cồn của tuyến ' + esc(NV.tuyen || '') + '... (file tổng mở chậm, vẫn copy / làm việc khác được)</span>'
      : NV.conFail ? '<span class="edit-hint">Chưa lấy được link file đo cồn, bấm 👥 Trích xuất nhân viên lại sau ít phút.</span>'
      : NV.conAll ? '<span class="edit-hint">Chưa thấy file đo cồn của tuyến ' + esc(NV.tuyen || '') + ' trong tab DS.</span>' : '');
  const bar = con || NV.conAll ? '<div class="panel-bar"><div class="pb-left">' + con + '</div>' +
    (NV.conAll ? '<a class="link-btn soft" href="' + safeUrl(NV.conAll) + '" target="_blank" rel="noopener">📊 File tổng đo cồn</a>' : '') + '</div>' : '';
  $('out').innerHTML = bar + '<table><thead><tr>' + ['Ngày', 'Tuyến', 'Giờ đi', 'Giờ xuất bến', 'Thời gian đo', 'Tên', 'Chức vụ', 'Trạng thái', 'Vi phạm', 'Người đo']
    .map(x => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' + (body || '<tr><td colspan="10">Không có nhân viên nào</td></tr>') + '</tbody></table>';
}

$('btnCopy').onclick = function () {
  if (MODE === 'bt' && BT) { copyText(btGrid().map(r => r.join('\t')).join('\n'), '📋 Đã copy bảng tài, qua Google Sheet bấm Ctrl+V'); return; }
  if (!NV) return;
  const clean = v => String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ');
  const rows = nvVisible();
  const text = rows.map(r => [r.ngay, r.tuyen, r.gioDi, r.gioXuatBen, r.thoiGianDo, r.ten, r.chucVu,
    r.trangThai ? 'TRUE' : 'FALSE', r.viPham ? 'TRUE' : 'FALSE', r.nguoiDo].map(clean).join('\t')).join('\n');
  copyText(text, '📋 Đã copy ' + rows.length + ' dòng, qua Google Sheet bấm Ctrl+V');
};
function copyText(text, okMsg) {
  const done = function () { msg(okMsg, 'ok'); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done).catch(function (e) { msg('❌ Không copy được (trình duyệt đang chặn), thử bấm lại.', 'err'); });
  else { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { msg('❌ Không copy được', 'err'); } ta.remove(); }
}

// ===== KIỂM TRA LỆNH VẬN CHUYỂN (chỉ tuyến + ngày đang chọn) =====
$('btnLvc').onclick = function () {
  moXem('lvc', 'lvc', 'Đang kiểm tra lệnh (có thể mất 20-40 giây)...', function (res) {
    if (!res.rows) throw new Error('Server chưa có action "lvc". Thêm dòng router vào Web.gs, dán Lvc.gs, rồi Deploy lại BẢN MỚI.');
    if (res.rows.length) msg(''); else msg('⚠️ Không có lệnh vận chuyển nào', 'err');
    renderLvc();
  }, null, 180000);
};

function renderLvc() {
  const c = { ok: 0, warn: 0, bad: 0 };
  LV.rows.forEach(function (r) { c[r.level]++; });
  // 🎫 Vé = 0 (24/11/2026): số CHUYẾN đã chạy mà sản lượng vé = 0 (máy chủ gửi r.ve0), bấm để chỉ xem các lệnh đó
  const ve0 = r => (r.ve0 || []).length, nVe0 = LV.rows.reduce((s, r) => s + ve0(r), 0);
  // ✍️ Giờ ký (29/12/2026): tiếp viên ký trước lái xe, cách nhau tối đa 5 phút, cả hai sau giờ đến chuyến cuối (máy chủ gửi r.ky)
  const kySai = r => !!(r.ky && r.ky.sai), gioKy = (r, t) => !r.ky ? '' : !t ? 'chưa ký' : r.ky.sai ? '<b>' + esc(t) + '</b>' : esc(t);
  $('stats').innerHTML = statHtml([['Tất cả', LV.rows.length, '', 'all'], ['Lỗi', c.bad, 'e-nopc', 'bad'], ['Cảnh báo', c.warn, 'e-warn', 'warn'],
    ['✍️ Giờ ký sai', LV.rows.filter(kySai).length, 'e-nopc', 'kysai'], ['🎫 Chuyến vé = 0', nVe0, 'e-nopc', 've0'], ['Đạt', c.ok, 'e-ok', 'ok']].filter(x => x[1] || x[3] === 'all'));

  const q = norm($('q').value);
  const tag = { ok: '✅ ĐẠT', warn: '🟠 CẢNH BÁO', bad: '🔴 LỖI' }, cls = { ok: 'e-ok', warn: 'e-warn', bad: 'e-nopc' };
  let html = '';
  // lỗi lên đầu, rồi cảnh báo, rồi đạt (giữ thứ tự cũ trong cùng mức)
  const ord = { bad: 0, warn: 1, ok: 2 };
  LV.rows.map((r, i) => [r, i]).sort((a, b) => (ord[a[0].level] - ord[b[0].level]) || (a[1] - b[1])).forEach(function (x) {
    const r = x[0];
    if (FIL && FIL !== 'all' && (FIL === 've0' ? !ve0(r) : FIL === 'kysai' ? !kySai(r) : FIL !== r.level)) return;
    if (q && norm([r.xe, r.code, r.lai, r.loi.join(' '), r.cb.join(' ')].join(' ')).indexOf(q) === -1) return;
    const notes = r.loi.map(x => '<div>❌ ' + esc(x) + '</div>').concat(r.cb.map(x => '<div>⚠️ ' + esc(x) + '</div>')).join('');
    html += '<tr class="' + cls[r.level] + '"><td>' + esc(r.xe) + '</td><td>' + esc(r.code) + '</td><td class="left">' + esc(r.lai) +
      '</td><td>' + (r.soChuyen == null ? '' : r.soChuyen) + '</td><td>' + esc(r.ky ? r.ky.den : '') + '</td><td>' + gioKy(r, r.ky && r.ky.tv.join(', ')) +
      '</td><td>' + gioKy(r, r.ky && r.ky.lx) + '</td><td>' + tag[r.level] + '</td><td class="notes">' + notes + '</td></tr>';
  });
  // khung tóm tắt trên bảng: xe nào, lệnh nào, chuyến nào vé = 0 (theo biển số)
  const dsVe0 = LV.rows.filter(ve0).slice().sort((a, b) => a.xe < b.xe ? -1 : a.xe > b.xe ? 1 : (a.code < b.code ? -1 : 1));
  const tomVe0 = dsVe0.length ? '<div class="ord-warn"><div><b>🎫 ' + nVe0 + ' chuyến sản lượng vé = 0</b></div>' + dsVe0.map(r =>
    '<div>Xe <b>' + esc(r.xe) + '</b> · lệnh ' + esc(r.code) + ' · ' + r.ve0.map(x => 'chuyến ' + x.stt + ' (' + esc(x.lich) + ')').join(', ') + '</div>').join('') + '</div>' : '';
  $('out').innerHTML = tomVe0 + '<table><thead><tr>' + ['Biển số', 'Mã lệnh', 'Lái xe', 'Số chuyến', 'Đến cuối', 'Tiếp viên ký', 'Lái xe ký', 'Kết quả', 'Chi tiết'].map(x => '<th>' + x + '</th>').join('') +
    '</tr></thead><tbody>' + (html || '<tr><td colspan="9">' + emptyText() + '</td></tr>') + '</tbody></table>';
}

// ===== LỌC NHANH (bảng xe / EBMS / lệnh): bấm ô thống kê hoặc chú thích màu = chỉ xem loại đó, bấm lại = bỏ lọc =====
let FIL = '';
const FIL_TEN = { warn: 'có cảnh báo', red: 'màu đỏ', yellow: 'màu vàng', green: 'màu xanh lá', purple: 'trùng giờ (tím)', ok: 'đạt / khớp', lech: 'lệch giờ', nopc: 'thiếu phân công', noebms: 'thiếu EBMS', bad: 'lỗi', canxem: 'cần xem', gps: 'đã hỏi GPS', gpssua: 'GPS bảo xem lại CityBus', gpsok: 'GPS xác nhận CityBus đúng', gpsro: 'GPS chưa rõ', ve0: 'có chuyến vé = 0', kysai: 'giờ ký sai' };
function statHtml(list) { // [tên, số, class màu, khoá lọc]
  return list.map(x => '<div class="stat st-f ' + (x[2] || '') + (FIL === x[3] || (!FIL && x[3] === 'all') ? ' on' : '') + '" data-f="' + x[3] + '" role="button" tabindex="0" title="' +
    (x[3] === 'mat' ? 'Bấm để mở màn Mất chuyến (chụp GPS)' : 'Bấm để chỉ xem loại này, bấm lại để bỏ lọc') + '"><b>' + x[1] + '</b>' + x[0] + '</div>').join('');
}
function emptyText() {
  return FIL && FIL !== 'all' && FIL !== 'mat' ? 'Không có dòng nào ' + esc(FIL_TEN[FIL] || '') : ($('q').value.trim() ? 'Không có dòng nào khớp bộ lọc' : 'Không có dòng nào');
}
// Nhớ bộ lọc (chip) của từng màn kiểm tra trên máy này (28/11/2026): mở lại màn là lọc như lần trước
const FIL_NHO = { ebms: 'btnEbms', trips: 'btnLoad', lvc: 'btnLvc' };
function filNho(btnId) {
  const m = Object.keys(FIL_NHO).filter(k => FIL_NHO[k] === btnId)[0];
  try { return m ? localStorage.getItem('fil_' + m) || '' : ''; } catch (e) { return ''; }
}
function setFil(f) {
  if (f === 'mat') { $('btnGps').click(); return; }   // mất chuyến xem chung với chụp GPS
  FIL = (f === 'all' || f === FIL) ? '' : f;
  try { if (FIL_NHO[MODE]) localStorage.setItem('fil_' + MODE, FIL); } catch (e) {}   // nhớ bộ lọc của màn này trên máy này
  rerender();
}
document.addEventListener('click', function (ev) {
  const b = ev.target.closest && ev.target.closest('#stats .st-f[data-f]');
  if (b && (MODE === 'trips' || MODE === 'ebms' || MODE === 'lvc')) setFil(b.dataset.f);
});
$('stats').addEventListener('keydown', function (ev) {
  const b = (ev.key === 'Enter' || ev.key === ' ') && ev.target.closest && ev.target.closest('.st-f[data-f]');
  if (b && (MODE === 'trips' || MODE === 'ebms' || MODE === 'lvc')) { ev.preventDefault(); setFil(b.dataset.f); }
});

// ===== 3 MỤC: 🚌 Tuyến (kiểm tra + chỉnh + ký) · 🌙 Tự động (ca 1, ca 2, về bến) · 🗂 Bảng tài (ghép + lập) =====
// Mỗi thẻ có màn kết quả riêng: đổi thẻ là cất màn cũ, hiện lại đúng màn của thẻ đó (không gọi lại máy chủ). Nhớ thẻ đang mở trên máy này.
let TAB = 'xem';
const TAB_OF = { ov: 'xem', cum: 'xem', trips: 'xem', ebms: 'xem', lvc: 'xem', nv: 'xem', gps: 'xem', auto: 'xem', undo: 'xem', ky: 'xem', ca2: 'ca', bt: 'bt', lap: 'lap' };
const TAB_VIEW = {};   // thẻ -> { mode, m, c, at, ro }: màn + dòng thông báo + giờ dữ liệu đang có
function viewCat() {
  TAB_VIEW[TAB] = { mode: TAB_OF[MODE] === TAB && $('out').children.length ? MODE : '', m: $('msg').className ? $('msg').textContent : '', c: $('msg').className, at: $('dataAt').textContent, ro: LAST_RO };
}
function viewHien(t) {
  const v = TAB_VIEW[t] || {};
  $('q').value = ''; $('onlyWarn').checked = false;
  $('dataAt').textContent = v.at || ''; LAST_RO = v.ro || null; $('btnFresh').hidden = !v.ro;
  $('msg').className = v.m ? v.c : ''; $('msg').textContent = v.m || '';
  if (v.mode) { MODE = v.mode; rerender(); }
  else { MODE = 'none'; xoaMan(); }
  syncView();
}
function setTab(t) {
  const btn = document.querySelector('.tab[data-tab="' + t + '"]');
  const want = t;
  if (!btn || btn.hidden) t = 'xem';   // thẻ Điều hành chưa mở khoá: tạm hiện thẻ Kiểm tra, vẫn nhớ thẻ muốn mở (mở khoá xong tự về lại)
  const doi = t !== TAB;
  if (doi) { viewCat(); VIEW_ID++; }
  TAB = t; document.body.dataset.tab = t;
  const chinh = t === 'lap' ? 'bt' : t;
  document.querySelectorAll('.tab').forEach(function (b) { const on = b.dataset.tab === (b.classList.contains('sub') ? t : chinh); b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  document.querySelectorAll('.pane').forEach(function (p) { p.hidden = p.dataset.pane !== t; });
  $('btSub').hidden = $('tabLap').hidden || chinh !== 'bt';
  if (doi) viewHien(t);
  if (want === t) try { localStorage.setItem('web_tab', t); } catch (e) { /* bỏ qua */ }
  if (t === 'ca') setTimeout(openCa, 0);   // bấm là hiện màn luôn
  if (t === 'bt') setTimeout(openBt, 0);
  if (t === 'xem' && doi && !$('out').children.length && ROUTES.length) moDau();
}
document.querySelectorAll('.tab').forEach(function (b) { b.onclick = function () { setTab(b.dataset.tab); }; });
function tabDau() { try { return localStorage.getItem('web_tab') || 'xem'; } catch (e) { return 'xem'; } }   // thẻ lạ / đang ẩn: setTab tự về 'xem'
// setTab(tabDau()) được gọi ở khoiDong() cuối file; trước đó index.html để sẵn thẻ Tuyến

// ===== TÍNH NĂNG ẨN: ĐIỀU HÀNH =====
// Mở khoá: bấm 5 lần liên tiếp vào biểu tượng 🚌 ở đầu trang, nhập EDIT_KEY. Mã được server kiểm tra (không chỉ ẩn nút).
function getEkey() { return matDoc('edit_key'); }
function setUnlocked(on) {
  $('btnKy').hidden = !on; $('tabLap').hidden = !on; $('meDh').hidden = !on;   // mở khoá = hiện thêm ✍️ Ký, 🅿️ Về bến, 📅 Lập bảng tài; khoá lại ở khung tài khoản
  $('btSub').hidden = !on || (TAB !== 'bt' && TAB !== 'lap');
  if (on) { if (TAB === 'ca' && C2) vebenCall({}, true); return; }
  if (TAB === 'lap') setTab('bt');
  delete TAB_VIEW.lap; VB = null; KY = null;
  if (MODE === 'ky') { MODE = 'none'; xoaMan(); }
  if (MODE === 'ca2' && C2) renderCa2();
}
function tryUnlock(ekey, silent) {
  return api({ action: 'editauth', ekey: ekey }, 30000, 1).then(function () {
    if (matDoc('edit_key') !== ekey) matLuu('edit_key', ekey); setUnlocked(true);
    if (!silent) msg('🔓 Đã mở: ✍️ Ký, 🅿️ Về bến, 📅 Lập bảng tài' + (USER_MODE ? '' : ' · 👤 Thử tài khoản ở khung 👤'), 'ok');
    else if (localStorage.getItem('web_tab') === 'lap') setTab('lap');
  }).catch(function (e) {
    if (silent) { if (e.srv && !e.login && !/tạm khoá|đang gặp lỗi/i.test(e.message)) { matXoa('edit_key'); setUnlocked(false); } return; } // chưa đăng nhập thì giữ mã
    msg('❌ ' + loiTen(e), 'err');
  });
}
(function () {
  let n = 0, timer = null;
  $('brandMark').onclick = function () {
    n++; clearTimeout(timer); timer = setTimeout(function () { n = 0; }, 3000);
    if (n < 5) return;
    n = 0;
    const input = prompt('Nhập mã mở khoá:');
    if (input && input.trim()) tryUnlock(input.trim(), false);
  };
  // Khoá 2: đã mở khoá Điều hành -> thử chế độ tài khoản trên máy này (máy chủ kiểm lại mã + USER_MODE = test)
  $('btnTk2').onclick = function () {
    apiPost({ action: 'tk2auth', tk2: getEkey() }, 30000).then(function () {
      localStorage.setItem('web_tk2', '1'); location.reload();
    }).catch(function (e) { closeBox(); msg('❌ ' + loiTen(e), 'err'); });
  };
  $('btnLock').onclick = function () { matXoa('edit_key'); setUnlocked(false); closeBox(); msg('🔒 Đã khoá lại', 'ok'); };
})();

// ===== CHUYỂN NGÀY TRƯỚC / SAU =====
function shiftDay(n) {
  const v = isoDate(); if (!v) return;
  const p = v.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  $('date').value = String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear();
}
// Đổi ngày (‹ › hoặc gõ): tự xem lại việc đang mở (bấm liền nhiều lần chỉ chạy 1 lần)
let DAY_T = null, DAY_DA = isoDate();   // DAY_DA: ngày vừa xem, gõ lại đúng ngày đó thì thôi
function dayRerun() {
  clearTimeout(DAY_T);
  if (MODE === 'lap' && TAB === 'lap') { $('date').dispatchEvent(new Event('change')); return; } // 📅 Lập bảng tài: đổi ngày là xoay lại ngay (lapbt.js)
  DAY_T = setTimeout(function () { if (!busy()) rerunCurrent(); }, 700);
}
$('btnPrev').onclick = function () { shiftDay(-1); dayRerun(); };
$('btnNext').onclick = function () { shiftDay(1); dayRerun(); };
$('date').addEventListener('change', function () {   // gõ tay: đổi về đủ dd/mm/yyyy (gõ tắt 10/11 cũng được), rồi xem lại
  if (TAB === 'lap') return;   // lapbt.js tự xử
  const v = isoDate(); if (!v) return;
  $('date').value = v.split('-').reverse().join('/');
  if (v !== DAY_DA) dayRerun();
});

// ===== Ẩn / hiện đồ phụ theo màn đang xem: chỉ hiện thứ màn đó dùng tới =====
const CUR_BTN = { ov: 'btnOv', cum: 'btnOv', trips: 'btnLoad', ebms: 'btnEbms', lvc: 'btnLvc', gps: 'btnGps', nv: 'btnNv' };
// ❓ cạnh thanh lọc: mở đúng mục hướng dẫn của màn đang xem (huongdan.html)
const HD_MUC = { ov: 'tongquan', cum: 'cacum', trips: 'giochay', gps: 'matchuyen', lvc: 'lenh', ebms: 'ebms', nv: 'nhanvien', auto: 'chinhlenh', undo: 'hoantac', bt: 'bangtai' };
function syncView() {
  const co = $('out').children.length > 0;
  document.body.dataset.mode = MODE;   // CSS ẩn/hiện ô "Chỉ dòng cần xem" theo màn đang xem
  $('toolbar').hidden = !co || MODE === 'none' || MODE === 'ca2' || (MODE === 'bt' && !BT);
  $('btnCopy').hidden = !co || !((MODE === 'bt' && BT) || MODE === 'nv');
  $('btnXlsx').hidden = !co || MODE !== 'bt' || !BT;
  $('btnEbFull').hidden = !co || MODE !== 'ebms';
  $('btnG3').hidden = MODE !== 'ebms';
  $('ndBox').hidden = MODE !== 'nv';
  const hd = HD_MUC[MODE]; $('btnQ').hidden = !co || !hd; if (hd) $('btnQ').href = 'huongdan.html#' + hd;
  $('lvcRules').hidden = !co || MODE !== 'lvc';
  document.querySelectorAll('#actions .act').forEach(function (b) { b.classList.toggle('cur', b.id === CUR_BTN[MODE]); });
  $('q').placeholder = { gps: 'Lọc theo tuyến, xe, lịch, bến, tài xế...', undo: 'Lọc theo người lưu, tuyến, xe...', nv: 'Lọc theo tên, chức vụ...',
    auto: 'Lọc theo xe, mã chuyến, lịch...', bt: 'Tìm biển số xe...', ov: 'Tìm xe...', cum: 'Lọc tuyến...' }[MODE] || 'Lọc theo xe, tên, bến...';
}
new MutationObserver(syncView).observe($('out'), { childList: true });

// ===== TỰ CHỈNH THEO LUẬT (gọi autoplan / autosave trong edit.gs) =====
// Ô "Biển số" trống = cả tuyến; có biển = chỉ xe đó.
// Luật: cặp chuyến (trước, sau), đến >= lịch - 1p = quay đầu: về bến = đến, điều xe = đi = đến + 1p;
// ngược lại: về bến = đến + 1p, điều xe = lịch - 1p, đi = lịch. Đầu ngày: điều xe = lịch - 1p, đi = lịch.
// Cuối ngày: về bến = đến + 1p. Về bến trống (chưa xác nhận) để nguyên.
// Đồng giờ (điều xe = đi = đến = về bến, lệnh đỏ): đến = về bến = đi + 1p — trường hợp duy nhất đổi Giờ đến (cột "Giờ đến").
let AU = null;

// ⚡ Tự chỉnh dùng TÀI KHOẢN FUTA CỦA NGƯỜI BẤM: đăng nhập 1 lần -> máy chủ giữ phiên tới khi đăng xuất (không lưu mật khẩu; bỏ hạn 6 giờ từ 28/11/2026), web nhớ mã phiên.
function getFs() { const v = matDoc('futa_fs'); return /^[0-9a-f]{64}$/.test(v) ? v : ''; }
function setFs(r) {
  // đổi / thoát tài khoản: không để lại màn ca của người trước (ca đang bật trên máy chủ vẫn chạy)
  if (!r || r.futa !== localStorage.getItem('futa_user')) {
    C2 = null; ca2Mini(); delete TAB_VIEW.ca;
    if (MODE === 'ca2') { MODE = 'none'; xoaMan(); }
  }
  if (r) { matLuu('futa_fs', r.fs); localStorage.setItem('futa_user', r.futa); localStorage.setItem('futa_het', r.het || ''); }
  else { matXoa('futa_fs'); ['futa_user', 'futa_het'].forEach(function (k) { localStorage.removeItem(k); }); }
  futaMe();
  if (!r && TAB === 'ca') caCanFuta();
}
function futaMe() {
  const u = localStorage.getItem('futa_user') || '';
  const on = !!(getFs() && u);
  $('meFuta').innerHTML = on ? 'FUTA <b>' + esc(u) + '</b> · giữ tới khi đăng xuất' : 'Chưa đăng nhập FUTA';
  $('btnFutaOut').hidden = !getFs(); $('btnFutaIn').hidden = on;
}
// máy chủ Apps Script chưa dán bản 36 (không biết action futalogin -> trả "Web App đang chạy", không có mã phiên)
// Máy chủ chưa lên bản mới (03/12/2026: người dùng chỉ thấy câu ngắn; hướng dẫn cho người quản lý ghi vào tab Log qua baoLoi):
// dán đè user.gs, web.gs, edit.gs rồi Triển khai → Quản lý triển khai → ✏️ Sửa → Phiên bản mới → Triển khai.
const MAY_CHU_CU = 'Máy chủ chưa cập nhật bản mới, báo người quản lý web giúp.';
function mayChuCu() { baoLoi('Máy chủ Apps Script CHƯA lên bản mới (thiếu futalogin / autoplan): dán đè user.gs, web.gs, edit.gs rồi triển khai phiên bản mới', 'may-chu-cu'); return MAY_CHU_CU; }

// ===== KHUNG NỔI: vào web lần đầu / đăng nhập FUTA / tài khoản =====
let FU_NEXT = null;   // việc chờ sau khi đăng nhập FUTA xong
function openBox(ten, khongDong) {
  document.querySelectorAll('#box [data-box]').forEach(function (el) { el.hidden = el.dataset.box !== ten; });
  $('boxX').hidden = !!khongDong;
  $('box').hidden = false;
}
function closeBox() { $('box').hidden = true; FU_NEXT = null; CP = null; }
$('boxX').onclick = closeBox;
$('box').addEventListener('mousedown', function (ev) { if (ev.target === $('box') && !$('boxX').hidden) closeBox(); });
document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !ev.defaultPrevented && !$('box').hidden && !$('boxX').hidden) closeBox(); });

function openHello(loi) {
  $('hKey').value = getKey(); $('hWho').value = getWho(); $('hErr').textContent = loi ? '❌ ' + loi : '';
  openBox('hello', !!loi || !getKey() || !getWho());
  setTimeout(function () { (loi || !getKey() ? $('hKey') : $('hWho')).focus(); }, 50);
}
$('fHello').onsubmit = function (ev) {
  ev.preventDefault();
  const k = $('hKey').value.trim(), w = $('hWho').value.trim().slice(0, 60);
  if (!k) { $('hErr').textContent = '❌ Nhập mã truy cập'; return; }
  if (!w) { $('hErr').textContent = '❌ Nhập tên của bạn'; return; }
  matLuu('web_key', k); localStorage.setItem('web_who', w);
  closeBox(); setMe(ME); loadRoutes();
};
function openMe() { $('meName').textContent = getWho(); futaMe(); openBox('me'); }
$('btnChange').onclick = function () { openHello(); };

function futaForm(why, next) {
  FU_NEXT = next || null;
  $('fuWhy').textContent = why || ''; $('fuWhy').hidden = !why; $('fuErr').textContent = '';
  $('fuUser').value = localStorage.getItem('futa_user') || ''; $('fuPass').value = '';
  openBox('futa');
  setTimeout(function () { ($('fuUser').value ? $('fuPass') : $('fuUser')).focus(); }, 50);
}
$('fFutaIn').onsubmit = function (ev) {
  ev.preventDefault();
  const u = $('fuUser').value.trim(), pw = $('fuPass').value;
  if (!u || !pw) { $('fuErr').textContent = '❌ Nhập đủ tài khoản và mật khẩu FUTA'; return; }
  $('fuErr').textContent = ''; $('fuBtn').disabled = true; $('fuBtn').textContent = 'Đang đăng nhập...';
  apiPost({ action: 'futalogin', futaUser: u, futaPass: pw }, 60000).then(function (r) {
    $('fuPass').value = '';
    if (!r.fs) throw new Error(mayChuCu());
    setFs(r);
    const next = FU_NEXT; closeBox();
    if (next) next(); else msg('✅ Đã đăng nhập FUTA ' + r.futa, 'ok');
  }).catch(function (e) { $('fuErr').textContent = '❌ ' + loiTen(e); })
    .then(function () { $('fuBtn').disabled = false; $('fuBtn').textContent = 'Đăng nhập'; });
};
$('btnFutaIn').onclick = function () { futaForm(''); };
$('btnFutaOut').onclick = function () {
  const fs = getFs(); setFs(null); closeBox();
  if (fs) api({ action: 'futalogout', fs: fs }, 30000, 0).catch(function () {});
  msg('Đã đăng xuất FUTA trên máy này.', 'ok');
};

$('btnAuto').onclick = function () {
  if (!getFs()) { futaForm('', auHoiCa); return; }
  auHoiCa();
};

// CHIA CA (24/11/2026): bấm ⚡ Chỉnh lệnh là HỎI CA TRƯỚC (khung "Chỉnh lệnh ca nào?"), chọn xong mới tính.
// Ca 1 = mọi CHUYẾN lịch 04:00-13:59 (kể cả trong lệnh có chuyến chiều); Ca 2 = mọi CHUYẾN lịch 14:00-02:00 hôm sau; "Cả ngày" = cả 2 ca.
// Ca 2 lọc theo CHUYẾN (16/12/2026, không còn cả lệnh). Máy chủ lọc (auto_caLoc_ trong edit.gs). AU_CA giữ ca vừa chọn cho lượt tính lại sau khi lưu.
const AU_CA_TEN = { '1': 'ca 1 (04:00–13:59)', '2': 'ca 2 (14:00–02:00)' };
let AU_CA = '';
function auHoiCa() {
  const s = sel();
  if (thieuSel(s)) return;
  const plate = $('plate').value.trim().toUpperCase();
  $('auCaNote').textContent = 'Tuyến ' + s.code + (plate ? ' · xe ' + plate : ' · cả tuyến') + ' · ngày ' + $('date').value + '. Chọn xong mới tính, chưa ghi gì.';
  openBox('auca');
}
document.querySelectorAll('[data-auca]').forEach(function (b) {
  b.onclick = function () { AU_CA = b.dataset.auca === 'all' ? '' : b.dataset.auca; closeBox(); autoPlan(''); };
});
function autoPlan(prefix) {
  const s = sel();
  if (thieuSel(s)) return Promise.resolve();
  const plate = $('plate').value.trim().toUpperCase(), pre = prefix ? prefix + '\n' : '';
  const key = s.id + '|' + isoDate(), ngay = $('date').value;
  const ca = AU_CA, caTen = AU_CA_TEN[ca] ? ', ' + AU_CA_TEN[ca] : ', cả ngày';
  ++VIEW_ID; MODE = 'auto'; AU = null; xoaMan(); syncView();   // nhận màn ngay: kết quả đọc nền của màn trước (EBMS, lệnh...) về muộn không vẽ đè lên
  $('btnAuto').disabled = true;
  msg(pre + 'Đang tính ' + (plate ? 'xe ' + plate : 'tuyến ' + s.code) + caTen + ' theo luật (chưa ghi gì)...');
  return api({ action: 'autoplan', fs: getFs(), routeId: s.id, label: s.code, date: isoDate(), plate: plate, ca: ca }, 180000).then(function (res) {
    if (!res.stats) throw new Error('Server chưa có action "autoplan". Dán edit.gs mới, thêm router vào web.gs, rồi Deploy lại BẢN MỚI.');
    AU = res; AU.sel = s; AU.key = key; AU.ten = 'tuyến ' + s.code + (plate ? ' · xe ' + plate : '') + ' · ' + ngay; AU.caTen = AU_CA_TEN[ca] || 'cả ngày (cả 2 ca)';
    renderAuto();
    const st = res.stats;
    if (ca && res.ca !== ca) throw new Error('Máy chủ chưa lên bản chia ca: dán đè edit.gs + ca2.gs rồi Triển khai phiên bản mới.');
    if (res.dang) {   // máy chủ đang edit dần tuyến này (mở lại trang / người khác vừa Lưu): chưa cho Lưu, theo dõi tới khi xong
      msg(pre + '⏳ Tuyến ' + s.code + ': máy chủ ' + res.dang + '. Xong sẽ hiện kết quả + ↩️ Hoàn tác ở đây.', 'info');
      auTheoDoi(AU);
      return;
    }
    msg(pre + (st.sua ? 'Tuyến ' + s.code + ': sẽ sửa ' + st.sua + ' chuyến' + caTen + ', chưa ghi gì.' : '✅ Tuyến ' + s.code + ': không còn gì cần sửa' + caTen + '.') +
      (st.canXem ? ' ' + st.canXem + ' chuyến cần xem.' : '') + (st.loi ? ' ' + st.loi + ' lỗi.' : ''), st.canXem || st.loi ? 'warn' : 'ok');
  }).catch(function (e) {
    if (e.futaLogin) { setFs(null); futaForm(e.message, function () { autoPlan(prefix); }); return; }
    if (/Sai mã mở khoá/.test(e.message)) { msg('❌ ' + mayChuCu(), 'err'); return; }
    msg(pre + '❌ ' + loiTen(e), 'err');
  }).then(function () { $('btnAuto').disabled = false; });
}

function renderAuto() {
  const st = AU.stats;
  $('stats').innerHTML = chipHtml([['Xe', st.xe, ''], ['Sẽ sửa', st.sua, 'e-warn'], ['Đã đúng', st.dung, 'e-ok'], ['Cần xem / lỗi', st.canXem + st.loi, 'e-nopc']]);

  const q = norm($('q').value);
  const hit = function (r) { return !q || norm(r.plate + ' ' + r.code + ' ' + r.sched).indexOf(q) !== -1; };
  const cell = function (r, label) {
    const d = r.diff.filter(function (x) { return x.label === label; })[0];
    return d ? '<td class="green">' + esc(d.from) + ' → ' + esc(d.to) + '</td>' : '<td></td>';
  };

  let out = '<div class="panel-note">⚡ Đang chỉnh: <b>' + esc(AU.ten) + ' · ' + esc(AU.caTen || 'cả ngày') + '</b> · bấm ⚡ Chỉnh lệnh để chọn ca khác</div>';
  if (AU.errors.length || AU.problems.length) {
    out += '<h3>⚠️ Cần xem / lỗi (không tự sửa)</h3><div class="ord-warn">' +
      AU.errors.map(function (e) { return '<div>❌ ' + esc(e) + '</div>'; }).join('') +
      AU.problems.map(function (r) { return '<div>⚠️ ' + esc(r.plate + ' lệnh ' + r.lenh + ' chuyến ' + r.stt + ' (' + r.code + '): ' + r.reason) + '</div>'; }).join('') +
      '</div>';
  }
  if (AU.warns.length) out += '<div class="ord-warn">' + AU.warns.map(function (w) { return '<div>⚠️ ' + esc(w) + '</div>'; }).join('') + '</div>';
  if (AU.dang) {
    out += '<div class="panel-note">⏳ Máy chủ ' + esc(AU.dang) + '. Đóng trang vẫn chạy.</div>';
  } else if (AU.done) {
    out += '<div class="panel-note ok">✅ Đã lưu lên FUTA và kiểm khớp.</div>';
  } else if (AU.planId) {
    // 28/11/2026: 2 cách lưu — 🐇 nhanh (lưu hết ngay) / 🐢 chậm (mỗi lệnh cách 1p – 1p30, mỗi tuyến 1 hàng riêng, đóng trang vẫn chạy)
    out += '<div class="edit-bar"><button class="edit-btn big" data-auto="save" data-nhanh="1">🐇 Lưu nhanh ' + st.sua + ' chuyến</button>' +
      '<button class="edit-btn big soft" data-auto="save" data-nhanh="">🐢 Lưu chậm</button>' +
      '<span class="edit-hint">Nhanh: lưu hết ngay. Chậm: mỗi lệnh cách 1 phút – 1 phút 30, đóng trang vẫn chạy. Lưu xong vẫn ↩️ Hoàn tác được tới 23:55.</span></div>';
  }
  let body = '', band = false, prev = null;
  AU.changes.forEach(function (r) {
    if (!hit(r)) return;
    if (r.plate !== prev) { band = !band; prev = r.plate; }
    body += '<tr class="' + (band ? 'bandB' : '') + '"><td>' + esc(r.plate) + '</td><td>' + esc(r.lenh) + '</td><td>' + r.stt + '</td><td>' + esc(r.code) +
      '</td><td>' + esc(r.sched) + '</td><td class="left">' + esc(r.mode) + '</td>' +
      cell(r, 'Giờ điều xe') + cell(r, 'Giờ đi') + cell(r, 'Giờ đến') + cell(r, 'Giờ về bến') +
      '<td class="notes">' + esc([r.note, r.warn && '⚠️ ' + r.warn].filter(Boolean).join(' | ')) + '</td></tr>';
  });
  out += '<table><thead><tr>' + ['Xe', 'Lệnh', 'STT', 'Mã chuyến', 'Lịch', 'Chế độ', 'Giờ điều xe', 'Giờ đi', 'Giờ đến', 'Giờ về bến', 'Ghi chú']
    .map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' +
    (body || '<tr><td colspan="11">Không có chuyến nào cần sửa</td></tr>') + '</tbody></table>';
  $('out').innerHTML = out;
}

$('out').addEventListener('click', function (ev) {
  const b = ev.target.closest && ev.target.closest('button[data-auto="save"]');
  if (!b || MODE !== 'auto' || !AU || !AU.planId) return;
  // Không hỏi lại: bảng xem trước đã là bước xác nhận, lưu xong có thanh ↩️ Hoàn tác ngay bên trên.
  // Riêng khi ô Tuyến / Ngày đã đổi sang chỗ khác mà bảng vẫn là của tuyến cũ thì phải hỏi, kẻo lưu nhầm tuyến.
  if (curKey() !== AU.key && !confirm('Bảng này là của ' + AU.ten + ', KHÁC với tuyến / ngày đang chọn ở trên.\n\nVẫn lưu cho ' + AU.ten + '?')) return;
  $('out').querySelectorAll('button').forEach(function (x) { x.disabled = true; });
  $('btnAuto').disabled = true;
  const nhanh = b.dataset.nhanh === '1';
  msg(nhanh ? '🐇 Đang lưu nhanh ' + AU.stats.sua + ' chuyến (lưu hết các lệnh ngay, có thể mất 1–3 phút)...'
            : '🐢 Đang lưu lệnh đầu (' + AU.stats.sua + ' chuyến cả tuyến; các lệnh sau máy chủ tự lưu dần, mỗi lệnh cách 1 phút – 1 phút 30)...');
  const au = AU;
  api({ action: 'autosave', fs: getFs(), planId: au.planId, label: au.sel.code, date: isoNgay(au.ngay), nhanh: nhanh ? '1' : '' }, 360000, 0).then(function (r) {
    napBo(['load', 'lvc']); ovNen();   // giờ đã đổi: cập nhật số trên các ô
    if (r.dang) {   // EDIT DẦN (edit.gs Phần 4): lệnh đầu đã lưu, các lệnh sau máy chủ tự lưu, đóng trang vẫn chạy
      au.done = true; au.planId = ''; au.dang = r.dang; $('btnAuto').disabled = false;
      if (MODE === 'auto' && AU === au) renderAuto();
      msg('⏳ Tuyến ' + au.sel.code + ': đã lưu lệnh 1/' + r.nLenh + ' (' + r.saved + ' chuyến). Máy chủ ' + r.dang +
        '. Đóng trang vẫn chạy; xong sẽ hiện kết quả + ↩️ Hoàn tác ở đây.', 'info');
      auTheoDoi(au);
      return;
    }
    const bad = r.verifyBad.concat(r.failed, r.skipped);
    const line = (bad.length || r.stopped ? '⚠️ ' : '✔ ') + 'Tuyến ' + au.sel.code + ': đã lưu + kiểm khớp ' + r.saved + ' chuyến (' + r.elapsed + 's)' +
      (r.verifyBad.length ? ', VERIFY LỆCH ' + r.verifyBad.length : '') + (r.failed.length ? ', lỗi lưu ' + r.failed.length : '') +
      (r.skipped.length ? ', bỏ qua ' + r.skipped.length : '') + (r.stopped ? ', chưa kịp lưu ' + r.stopped + ' (hết giờ, bấm lại)' : '') +
      (bad.length ? '\n' + bad.join('\n') : '');
    showUndo(r.undoId, 'Đã lưu ' + r.saved + ' chuyến theo luật. Lỡ tay?');
    // Lưu khớp hết + không còn gì cần sửa: hiện luôn danh sách vừa lưu, KHỎI đọc lại cả tuyến lần nữa (đỡ tải FUTA / Apps Script)
    if (!bad.length && !r.stopped && r.left === 0) {
      au.done = true; au.planId = ''; au.undoId = r.undoId; $('btnAuto').disabled = false;
      if (MODE === 'auto' && AU === au) renderAuto();
      msg(line + '. Không còn chuyến nào cần sửa.', 'ok');
      return;
    }
    return autoPlan(line); // còn lỗi / còn chuyến cần sửa: lập lại kế hoạch để xem
  }).catch(function (e) {
    $('btnAuto').disabled = false;
    if (e.futaLogin) { setFs(null); futaForm(e.message, function () { autoPlan(''); }); return; }
    msg('❌ ' + loiTen(e), 'err');
  });
});

// Theo dõi edit dần (30 giây hỏi 1 lần) tới khi tuyến lưu xong hết lệnh; đổi màn / tuyến khác thì thôi theo dõi.
let AU_Q_T = null;
function auTheoDoi(au) {
  clearTimeout(AU_Q_T);
  AU_Q_T = setTimeout(function () {
    if (MODE !== 'auto' || AU !== au) return;
    api({ action: 'autoq', fs: getFs(), routeId: au.sel.id }, 60000).then(function (q) {
      if (MODE !== 'auto' || AU !== au) return;
      if (q.dang) {
        au.dang = q.dang; renderAuto();
        msg('⏳ Tuyến ' + au.sel.code + ': máy chủ ' + q.dang + '. Đóng trang vẫn chạy.', 'info'); auTheoDoi(au); return;
      }
      au.dang = '';
      napBo(['load', 'lvc']); ovNen();
      const k = q.kq;
      if (!k) { autoPlan('✔ Tuyến ' + au.sel.code + ': edit dần đã xong.'); return; }
      const bad = k.verifyBad.concat(k.failed, k.skipped);
      if (k.undoId) showUndo(k.undoId, 'Đã lưu ' + k.saved + ' chuyến theo luật (edit dần ' + k.nLenh + ' lệnh). Lỡ tay?');
      autoPlan((bad.length ? '⚠️ ' : '✔ ') + 'Tuyến ' + au.sel.code + ': edit dần XONG lúc ' + k.at + ' — ' + k.nLenh + ' lệnh, lưu + kiểm khớp ' + k.saved + ' chuyến' +
        (k.verifyBad.length ? ', VERIFY LỆCH ' + k.verifyBad.length : '') + (k.failed.length ? ', lỗi lưu ' + k.failed.length : '') +
        (k.skipped.length ? ', bỏ qua ' + k.skipped.length : '') + (bad.length ? '\n' + bad.join('\n') : ''));
    }).catch(function () { auTheoDoi(au); });   // mạng chập chờn: 30 giây sau hỏi lại
  }, 30000);
}

// ===== ĐIỀU HÀNH KÝ XÁC NHẬN (gọi kyplan / kysave trong ky.gs) =====
// = mở chi tiết lệnh trên FUTA, bấm "Điều hành ký xác nhận" rồi "Đồng ý". KHÔNG đẩy lệnh. Ký rồi KHÔNG gỡ được.
// Chỉ ký lệnh đã edit xong (không còn chuyến cần Tự chỉnh / chuyến FUTA báo sai giờ), đủ giờ về bến, sau giờ về bến chuyến cuối.
// Ô "Biển số xe" trống = cả tuyến; có biển = chỉ xe đó.
$('btnKy').onclick = function () { kyPlan(''); };
$('plate').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); $('btnAuto').click(); } };

function kyPlan(prefix) {
  const s = sel();
  if (thieuSel(s)) return Promise.resolve();
  const plate = $('plate').value.trim().toUpperCase(), pre = prefix ? prefix + '\n' : '';
  ++VIEW_ID; MODE = 'ky'; KY = null; xoaMan(); syncView();   // như autoPlan
  $('btnKy').disabled = true;
  msg(pre + 'Đang đọc lệnh ' + (plate ? 'xe ' + plate : 'tuyến ' + s.code) + ' (chưa ký gì)...');
  return api({ action: 'kyplan', ekey: getEkey(), routeId: s.id, label: s.code, date: isoDate(), plate: plate }, 180000).then(function (res) {
    if (!res.stats) throw new Error('Server chưa có action "kyplan". Dán ky.gs + web.gs + user.gs mới, rồi Deploy lại BẢN MỚI.');
    KY = res; KY.sel = s;
    renderKy();
    const st = res.stats;
    msg(pre + (st.kyDuoc ? st.kyDuoc + ' lệnh ký được' + (prefix ? '.' : ', chưa ký gì.') : 'Không còn lệnh nào ký được lúc này.'), st.chuaDuoc ? 'info' : 'ok');
  }).catch(function (e) { msg(pre + '❌ ' + loiTen(e), 'err'); })
    .then(function () { $('btnKy').disabled = false; });
}

function renderKy() {
  const st = KY.stats;
  $('stats').innerHTML = chipHtml([['Lệnh', st.lenh, ''], ['Ký được', st.kyDuoc, 'e-ok'], ['Đã ký', st.daKy, ''], ['Chưa ký được', st.chuaDuoc, 'e-nopc']]);
  const q = norm($('q').value), only = $('onlyWarn').checked;
  let out = '';
  if (KY.result) {
    const r = KY.result, bad = r.failed.concat(r.verifyBad, r.skipped);
    out += '<div class="panel-note ' + (bad.length || r.stopped ? 'err' : 'ok') + '">' + (bad.length || r.stopped ? '⚠️ ' : '✅ ') +
      'Đã ký ' + r.signed.length + ' lệnh và đọc lại thấy chữ ký điều hành' + (r.stopped ? ' · DỪNG, còn ' + r.stopped + ' lệnh chưa ký' : '') +
      bad.map(function (x) { return '<div>' + esc(x) + '</div>'; }).join('') + '</div>';
  } else if (KY.kyId) {
    out += '<div class="edit-bar"><button class="edit-btn big" data-ky="save">✍️ Ký ' + st.kyDuoc + ' lệnh</button>' +
      '<span class="edit-hint">Ký rồi không gỡ được.</span></div>';
  }
  if (st.chuaDuoc && KY.rows.some(function (v) { return v.lyDo.some(function (x) { return /Tự chỉnh/.test(x); }); }))
    out += '<div class="ord-warn"><div>⚠️ Có lệnh chưa chỉnh xong: bấm ⚡ Chỉnh lệnh, lưu xong ký lại.</div></div>';
  let body = '';
  KY.rows.forEach(function (v) {
    const state = v.daKy ? 'da' : v.ok ? 'ok' : 'chua';
    if (only && state !== 'chua') return;
    if (q && norm([v.xe, v.code, v.lai, v.lyDo.join(' ')].join(' ')).indexOf(q) === -1) return;
    const tag = { da: '✔ Đã ký', ok: '✅ Ký được', chua: '🔴 Chưa ký được' }[state];
    const notes = (state === 'da' ? [] : v.lyDo.map(function (x) { return '<div>❌ ' + esc(x) + '</div>'; }))
      .concat(v.canhBao.map(function (x) { return '<div>⚠️ ' + esc(x) + '</div>'; })).join('');
    body += '<tr class="' + (state === 'ok' ? 'e-ok' : state === 'chua' ? 'e-nopc' : '') + '"><td>' + esc(v.xe) + '</td><td>' + esc(v.code) + '</td><td class="left">' + esc(v.lai) +
      '</td><td>' + (v.soChuyen == null ? '' : v.soChuyen) + '</td><td>' + esc(v.cuoi) + '</td><td>' + tag + (v.daKy ? '<br><small>' + esc(v.daKy) + '</small>' : '') +
      '</td><td class="notes">' + notes + '</td></tr>';
  });
  out += '<table><thead><tr>' + ['Biển số', 'Mã lệnh', 'Lái xe', 'Số chuyến', 'Về bến cuối', 'Trạng thái', 'Lý do / ghi chú']
    .map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' +
    (body || '<tr><td colspan="7">Không có dòng nào</td></tr>') + '</tbody></table>';
  $('out').innerHTML = out;
}

$('out').addEventListener('click', function (ev) {
  const b = ev.target.closest && ev.target.closest('button[data-ky="save"]');
  if (!b || MODE !== 'ky' || !KY || !KY.kyId) return;
  const ok = KY.rows.filter(function (v) { return v.ok; });
  const late = ok.some(function (v) { return v.canhBao.length; });
  if (!confirm('Ký ' + ok.length + ' lệnh · tuyến ' + KY.sel.code + ' · ' + KY.ngay + '?\n' +
               (late ? 'Ký khác ngày vận chuyển: FUTA sẽ gắn cờ "ký lệnh trễ qua ngày".\n' : '') +
               'Ký rồi không gỡ được.\n\n' +
               ok.map(function (v) { return v.code; }).join('\n'))) return;
  $('out').querySelectorAll('button').forEach(function (x) { x.disabled = true; });
  $('btnKy').disabled = true;
  msg('Đang ký ' + ok.length + ' lệnh (mỗi lệnh kiểm lại trước khi ký, đừng đóng trang)...');
  const ky = KY;
  api({ action: 'kysave', ekey: getEkey(), kyId: ky.kyId, label: ky.sel.code, date: isoNgay(ky.ngay) }, 360000, 0).then(function (r) {
    napBo(['lvc']); ovNen();
    const bad = r.failed.length + r.verifyBad.length + r.skipped.length;
    const line = (bad || r.stopped ? '⚠️ ' : '✔ ') + 'Đã ký ' + r.signed.length + ' lệnh (' + r.elapsed + 's)' +
      (r.skipped.length ? ', bỏ qua ' + r.skipped.length : '') + (r.failed.length ? ', FUTA từ chối ' + r.failed.length : '') +
      (r.verifyBad.length ? ', ĐỌC LẠI LỆCH ' + r.verifyBad.length : '') + (r.stopped ? ', DỪNG còn ' + r.stopped + ' lệnh chưa ký' : '');
    ky.result = r;
    return kyPlan(line).then(function () { if (KY && KY !== ky) { KY.result = r; if (MODE === 'ky') renderKy(); } });
  }).catch(function (e) { msg('❌ ' + loiTen(e), 'err'); $('btnKy').disabled = false; });
});

// ===== TỰ XÁC NHẬN XE VỀ BẾN (gọi veben trong veben.gs): thẻ thứ 3 ở màn 🌙 Tự động, chỉ hiện khi đã mở khoá =====
// Bật = quét + xác nhận ngay 1 lần, rồi máy chủ tự quét mỗi 1 giờ. Chỉ bấm chuyến đã Kết thúc + đã có giờ đến. Dùng chung ô chọn tuyến với ca.
let VB = null, VB_XEM = null;
const vebenCo = () => !$('tabLap').hidden && !!getEkey();
function vebenCall(extra, bg) {
  if (!vebenCo()) return Promise.resolve();
  const xem = C2 && C2.pick ? Array.from(C2.pick).join(',') : '';
  const q = Object.assign({ action: 'veben', ekey: getEkey(), label: sel().code || '' }, xem ? { xem: xem } : {}, extra, bg ? { bg: '1' } : {});
  const ve = function (res) { if (!res.log) throw new Error('Server chưa có action "veben". Dán veben.gs + web.gs mới, rồi Deploy lại BẢN MỚI.'); VB = res; if (MODE === 'ca2' && C2) renderCa2(); };
  if (bg) return api(q, 120000, 1).then(ve).catch(function () { /* lỗi mạng: lần sau đọc lại */ });
  msg(extra.set === 'on' ? 'Đang bật và quét về bến lần đầu (có thể mất ~30 giây)...' : 'Đang tắt...');
  return api(q, 180000, 0).then(function (res) {
    ve(res);
    if (res.on && !res.lich) msg('⚠️ Chưa cài lịch nên chưa tự chạy: chạy veben_cai_dat() trong Apps Script', 'err');
    else msg(extra.set === 'on' ? '🟢 Đã bật về bến' : '⚪ Đã tắt về bến', 'ok');
  }).catch(function (e) { msg('❌ ' + loiTen(e), 'err'); });
}
const VB_TEN = { xong: 'ĐÃ VỀ BẾN', veben: 'CHỜ XÁC NHẬN', chay: 'ĐANG CHẠY' };
// Công tắc bật / tắt: ns = 'vb' | 'c2', act = việc khi bấm
function swHtml(on, ns, act, ten) {
  return '<button type="button" class="sw' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" data-' + ns + '="' + act + '"><i></i><span>' + (ten ? ten + (on ? ' đang bật' : ' đang tắt') : (on ? 'Đang bật' : 'Đang tắt')) + '</span></button>';
}
// Phần về bến thu gọn dưới màn Tự động: xe chưa về + nhật ký
function vebenChiTiet() {
  if (!VB || !vebenCo()) return '';
  let out = '';
  if (VB.xe) {
    const dem = k => (VB.xe.routes || []).reduce(function (n, b) { return n + (((b.nhom || {})[k]) || []).length; }, 0);
    out += '<details class="more" data-k="vb-xe"><summary>🅿️ Xe chưa về bến · ' + dem('chay') + ' đang chạy · ' + dem('veben') + ' chờ xác nhận</summary>' +
      ca2Board(VB.xe, 'Xe theo tuyến', { ten: VB_TEN, gon: { xong: 1 }, head: b => ' · ' + (b.n || 0) + ' xe' }) + '</details>';
  }
  const body = VB.log.map(function (x) {
    return '<tr class="' + (x.kq === 'OK' ? '' : 'e-nopc') + '"><td>' + esc(x.at) + '</td><td>' + esc(x.tuyen) + '</td><td>' + esc(x.lich) + '</td><td>' + esc(x.xe) +
      '</td><td>' + esc(x.code) + '</td><td class="left">' + esc(x.chieu) + '</td><td>' + esc(x.di) + '</td><td>' + esc(x.den) + '</td><td>' + esc(x.ve || '') + '</td><td class="notes">' + esc(x.kq) + '</td></tr>';
  }).join('');
  return out + '<details class="more" data-k="vb-log"><summary>📜 Nhật ký về bến' + (VB.last ? ' · quét gần nhất ' + esc(VB.last.at) : '') + '</summary>' +
    (VB.last ? '<div class="panel-note">' + esc((VB.last.sum || []).join(' | ') || 'không có tuyến') + '</div>' : '') +
    '<div class="tb-x"><table><thead><tr>' + ['Lúc bấm', 'Tuyến', 'Lịch', 'Xe', 'Mã chuyến', 'Chiều', 'Đi', 'Đến', 'Về bến', 'Kết quả'].map(x => '<th>' + x + '</th>').join('') +
    '</tr></thead><tbody>' + (body || '<tr><td colspan="10">Chưa bấm chuyến nào</td></tr>') + '</tbody></table></div></details>';
}
$('out').addEventListener('click', function (ev) {
  const b = ev.target.closest && ev.target.closest('button[data-vb]');
  if (!b || MODE !== 'ca2' || !C2) return;
  if (b.getAttribute('data-vb') === 'off') { if (confirm('Tắt tự xác nhận về bến?')) vebenCall({ set: 'off' }); return; }
  caHoi('vb');
});

// ===== CA 2 TỰ ĐỘNG (gọi ca2 trong ca2.gs) — MỤC RIÊNG, không chung nhóm nút Sửa lệnh =====
// NGUYÊN TẮC CỨNG (16/12/2026): ☀️ Ca 1 (14:00 + mỗi 30 phút xem lại xe chưa về) edit HẾT chuyến lịch tới 13:59, KHÔNG BAO GIỜ KÝ.
// 🌙 Ca 2 chỉ edit CHUYẾN lịch 14:00-02:00 (từ 14:00 xe đã về hết, 10 phút/lần); lệnh ĐỎ thì từ 22:00 edit cả lệnh. Từ 22:00 CHỈ CA 2 KÝ:
// mọi lệnh (cả lệnh ca 1) của xe ĐÃ VỀ HẾT, xe về trước ký trước, về sau cùng ký sau cùng.
// Bật ca 1 / ca 2 = bật luôn 🅿️ tự xác nhận về bến (1 giờ/lần). Máy chủ quét: từ 22:00 mỗi 20 phút, từ 23:00 mỗi 10 phút, từ 23:30 mỗi 5 phút, từ 23:50 canh mỗi phút.
// Mỗi lượt: xác nhận về bến -> XE NÀO VỀ HẾT thì edit chuyến ca 2 (+ lệnh bị đỏ: cả lệnh) rồi ký; xe đang chạy để yên. Ký hết thì tự tắt.
const C2_NHOM = [['tre', 'c2-tre'], ['chay', 'c2-chay'], ['chua_chay', 'c2-chua'], ['veben', 'c2-veben'], ['xong', 'c2-xong'], ['seky', 'c2-xong'], ['loi', 'c2-loi'], ['ky', 'c2-ky']];
const C2_TEN = { seky: 'SẼ KÝ (xem thử)', loi: 'ĐÃ VỀ BẾN, chưa ký được' };
let C2_TIMER = null, C2_MOC = null;   // C2_MOC: giờ quét đang sửa dở (màn tự cập nhật không làm mất)
document.addEventListener('input', function (ev) { if (ev.target.id === 'ca2Moc') C2_MOC = ev.target.value; });
// Bấm thẻ 🌙 Tự động: đã có màn thì hiện ngay rồi cập nhật ngầm, chưa có thì tải
function openCa() {
  if (TAB !== 'ca') return;
  if (C2 && getFs()) { MODE = 'ca2'; renderCa2(); ca2Call({}, true); vebenCall({}, true); return; }
  if (getFs()) ca2Call({}); else caCanFuta(true);   // chưa đăng nhập FUTA: cho xem ai đang bật trước, không bật khung đăng nhập che mất
}
// AI ĐANG BẬT CA NÀO, TUYẾN NÀO (anh dặn 11/11/2026: hiện ngay trên thẻ ca cho mọi người cùng theo dõi).
// ds = sổ tuyến chung của máy chủ (ca_chu_xem_ trong ca2.gs): [{ tuyen, ten = tài khoản FUTA, minh = của mình }]. Gộp theo người, mình đứng đầu.
function caAi(ds) {
  const g = {};
  (ds || []).forEach(function (e) { const k = (e.minh ? '0' : '1') + e.ten; (g[k] = g[k] || { ten: e.ten, minh: e.minh, tuyen: [] }).tuyen.push(String(e.tuyen)); });
  const ks = Object.keys(g).sort();
  if (!ks.length) return '<div class="ca-ai none">Chưa ai bật</div>';
  return '<div class="ca-ai"><small>Đang bật</small>' + ks.map(function (k) {
    const x = g[k];
    return '<div><span class="ca-ng' + (x.minh ? ' minh' : '') + '"' + (x.minh ? '' : ' title="Chỉ tài khoản này tắt được"') + '>' + (x.minh ? '🟢 ' : '🔒 ') + esc(x.ten) + (x.minh ? ' (bạn)' : '') + '</span>' +
      x.tuyen.sort(function (a, b) { return a.localeCompare(b, 'vi', { numeric: true }); }).map(function (t) { return '<i>' + esc(t) + '</i>'; }).join('') + '</div>';
  }).join('') + '</div>';
}
// Chưa đăng nhập FUTA: vẫn XEM được ai đang bật ca (action "cachu", chỉ đọc, chỉ cần mã truy cập) + 1 nút đăng nhập để bật / tắt.
// Máy chủ chưa có "cachu" (web.gs cũ) thì chỉ hiện nút đăng nhập như trước. hoiLuon: vừa bấm vào thẻ — không xem được thì bật khung đăng nhập luôn như bản cũ.
let CA_XEM = null;
function caCanFuta(hoiLuon) {
  MODE = 'none'; $('stats').innerHTML = ''; msg('');
  const ve = function () {
    $('out').innerHTML = (CA_XEM ? '<div class="ca-cards ca-xem">' + [['☀️ Ca 1', CA_XEM.ca1], ['🌙 Ca 2', CA_XEM.ca2]].map(function (x) {
      return '<div class="ca-card"><div class="ca-h"><b>' + x[0] + '</b></div>' + caAi(x[1]) + '</div>';
    }).join('') + '</div>' : '') + '<div class="cta"><button type="button" class="edit-btn big" data-fu="ca">🔑 Đăng nhập FUTA để ' + (CA_XEM ? 'bật / tắt ca' : 'dùng Tự động') + '</button></div>';
  };
  ve();
  const conCho = function () { return TAB === 'ca' && MODE === 'none' && !getFs() && $('out').querySelector('button[data-fu="ca"]'); };   // vẫn đang ở màn chờ đăng nhập
  apiOnce({ action: 'cachu' }, 30000).then(function (res) {
    if (res.chu) CA_XEM = res.chu;
    if (!conCho()) return;
    if (res.chu) ve(); else if (hoiLuon && $('box').hidden) ca2Call({});
  }).catch(function () { if (hoiLuon && conCho() && $('box').hidden) ca2Call({}); });   // không xem được thì thôi, đăng nhập vẫn dùng bình thường
}
$('out').addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('button[data-fu="ca"]')) ca2Call({}); });

function ca2Call(extra, bg) {
  const op = extra.op || 'status';
  if (!bg) msg({ on1: 'Đang bật ca 1...', off1: 'Đang tắt ca 1...', xem1: 'Đang xem thử ca 1 (không ghi gì)...', on: 'Đang bật ca 2...', off: 'Đang tắt ca 2...', xem: 'Đang xem thử ca 2 (không ghi gì, có thể mất 1 phút)...',
                 run: 'Đang chạy 1 lượt (có thể mất 1–3 phút, đừng đóng trang)...' }[op] || 'Đang tải...');
  const fs = getFs();
  if (!fs) {   // ca chạy bằng FUTA của chính người bật: chưa đăng nhập thì đăng nhập trước
    if (!bg) { caCanFuta(); futaForm('', function () { ca2Call(extra); }); }
    return Promise.resolve();
  }
  return api(Object.assign({ action: 'ca2', fs: fs }, extra, bg ? { bg: '1' } : {}), op === 'run' || op === 'xem' || op === 'xem1' ? 360000 : 120000, op === 'status' ? 1 : 0)
    .then(function (res) {
      if (!res.moc || !res.chu) throw new Error('Máy chủ chưa lên bản 50: dán ca2.gs + web.gs + user.gs mới rồi Deploy lại BẢN MỚI.');
      const keep = C2 && C2.pick && op !== 'on' && op !== 'on1' ? C2.pick : null, keepXem = op === 'status' && C2 ? C2.xem : null, keepXem1 = op === 'status' && C2 ? C2.xem1 : null;
      C2 = Object.assign(res, { pick: keep }); if (keepXem && !C2.xem) C2.xem = keepXem; if (keepXem1 && !C2.xem1) C2.xem1 = keepXem1;
      if (op === 'on') C2_MOC = null;
      if (TAB !== 'ca' || (bg && (MODE !== 'ca2' || (document.activeElement && document.activeElement.dataset && document.activeElement.dataset.rpInput)))) { ca2Mini(); ca2Bao(); ca2Poll(); return; }   // đang ở mục khác / màn khác / đang gõ thêm tuyến: chỉ cập nhật chấm báo + báo trễ
      MODE = 'ca2';
      renderCa2(); ca2Mini(); ca2Bao(); ca2Poll();
      if (!VB && vebenCo()) vebenCall({}, true);
      if (!bg) msg({ on1: '☀️ Đã bật ca 1', off1: '⚪ Đã tắt ca 1', xem1: '👀 Xem thử ca 1 xong, chưa ghi gì.',
                     on: '🌙 Đã bật ca 2, quét lần tới lúc ' + (res.sau || '—'), off: '⚪ Đã tắt ca 2', xem: '👀 Xem thử xong, chưa ghi gì.', run: '▶️ Đã chạy xong 1 lượt.' }[op] || '', 'ok');
    }).catch(function (e) {
      if (e.futaLogin) {   // phiên FUTA không còn dùng được (đổi mật khẩu FUTA...): ca đã bật trên máy chủ vẫn chạy bằng phiên đã giữ
        setFs(null);
        if (!bg) futaForm('Hết phiên đăng nhập. Ca đang bật vẫn chạy trên máy chủ.', function () { ca2Call(extra); });
        return;
      }
      if (!bg) msg('❌ ' + loiTen(e), 'err');
    });
}

// Màn Ca 2 đang mở + đang bật: tự hỏi trạng thái mỗi 60 giây (không khoá nút), có xe trễ mới thì kêu ting + thông báo
function ca2Poll() {
  clearTimeout(C2_TIMER);
  if (C2 && C2.on) C2_TIMER = setTimeout(function () { if (C2 && C2.on && !document.hidden) ca2Call({}, true); else ca2Poll(); }, MODE === 'ca2' ? 60000 : 120000);
}
function ca2Mini() {   // chấm xanh trên thẻ 🌙 Tự động khi có ca đang bật
  const on1 = !!(C2 && C2.ca1 && C2.ca1.on), on2 = !!(C2 && C2.on);
  $('caDot').hidden = !(on1 || on2);
  $('caDot').title = (on1 ? 'Ca 1 đang bật ' : '') + (on2 ? 'Ca 2 đang bật' : '');
}
function ca2Bao() {   // xe CHƯA XUẤT BẾN mới (so với lần trước trên máy này) -> ting + thông báo
  if (!C2 || !C2.board) return;
  let seen = []; try { seen = JSON.parse(localStorage.getItem('ca2_bao') || '[]'); } catch (e) { seen = []; }
  const moi = [];
  (C2.board.routes || []).forEach(function (b) {
    ((b.nhom || {}).tre || []).forEach(function (x) { const k = C2.ngay + ' ' + b.code + ' ' + x.replace(/\(trễ \d+ phút\)/, ''); if (seen.indexOf(k) < 0) { seen.push(k); moi.push(b.code + ' ' + x); } });
  });
  if (moi.length) { localStorage.setItem('ca2_bao', JSON.stringify(seen.slice(-100))); notifyDone('⚠️ Ca 2: xe CHƯA XUẤT BẾN', moi.join('\n')); }
}

// Bảng tình trạng xe theo nhóm, dùng chung cho 🌙 Ca 2 và 🅿️ Tự xác nhận về bến.
// o (tuỳ chọn): { ten: nhãn nhóm, head: b -> html sau "Tuyến X", gon: nhóm hiện gọn 1 dòng chữ }
function ca2Board(board, title, o) {
  if (!board || !board.routes) return '';
  o = o || {};
  const gon = o.gon || { ky: 1 };
  let out = '<div class="c2-board"><div class="c2-bhead">' + esc(title) + ' — lúc ' + esc(board.at || '') + (board.head ? ' · ' + esc(board.head) : '') + '</div>';
  board.routes.forEach(function (b) {
    const nh = b.nhom || {}, nKy = (nh.ky || []).length;
    out += '<div class="c2-route"><div class="c2-rhead"><b>Tuyến ' + esc(b.code) + '</b>' + (b.loi ? ' <span class="c2-loi-t">' + esc(b.loi) + '</span>'
      : o.head ? o.head(b) : ' · ' + (b.n || 0) + ' xe · <span class="c2-ok-t">đã ký ' + nKy + '</span>') + '</div>';
    C2_NHOM.forEach(function (g) {
      const list = nh[g[0]] || [];
      if (!list.length) return;
      const ten = (o.ten && o.ten[g[0]]) || C2_TEN[g[0]] || (C2 && C2.nhom && C2.nhom[g[0]]) || g[0];
      out += '<div class="c2-grp ' + g[1] + '"><span class="c2-tag">' + esc(ten) + ' ' + list.length + '</span>' +
        (gon[g[0]] ? '<span class="c2-list">' + esc(list.join(', ')) + '</span>' : list.map(function (x) { return '<span class="c2-chip">' + esc(x) + '</span>'; }).join('')) + '</div>';
    });
    out += '</div>';
  });
  return out + '</div>';
}

function renderCa2() {
  const nChua = (C2.board && C2.board.routes || []).reduce(function (n, b) {
    return n + ['tre', 'chay', 'chua_chay', 'veben', 'xong', 'loi'].reduce(function (m, k) { return m + ((b.nhom || {})[k] || []).length; }, 0);
  }, 0);
  const nTre = (C2.board && C2.board.routes || []).reduce(function (n, b) { return n + ((b.nhom || {}).tre || []).length; }, 0);
  const c1 = C2.ca1 || { on: false, tuyen: [], gio: '14:00' };
  $('stats').innerHTML = '';   // trạng thái đã nằm trên 2 thẻ ca, số xe nằm ở tiêu đề bảng tình trạng
  if (!C2.pick) C2.pick = new Set(C2.tuyen.length ? C2.tuyen : c1.tuyen.length ? c1.tuyen : (sel().code ? [sel().code] : []));
  let out = '';
  // Cảnh báo: chỉ hiện khi có chuyện
  if (!C2.lich) out += '<div class="panel-note err">⚠️ Máy chủ chưa cài lịch nên bật lên cũng không tự chạy. Báo người quản lý chạy hàm <b>ca2_cai_dat</b> 1 lần trong Apps Script.</div>';
  if (C2.stopKy === true) out += '<div class="panel-note err">⛔ FUTA từ chối ký nên ca 2 đã dừng ký cả buổi (vẫn về bến + chỉnh lệnh). Xem nhật ký, ký tay trên FUTA.</div>';
  else if (C2.stopKy && C2.stopKy.length) out += '<div class="panel-note err">⛔ FUTA từ chối ký 3 lần, ca 2 thôi ký: <b>' + esc(C2.stopKy.join(', ')) + '</b>. Ký tay trên FUTA, xe khác vẫn ký bình thường.</div>';
  if (nTre) out += '<div class="panel-note err">⏰ ' + nTre + ' xe quá lịch chưa xuất bến.</div>';

  // Tuyến chọn trong khung hỏi khi bấm bật (caHoi, tối đa CA_MAX tuyến) — không còn hàng chọn tuyến chung trên màn (18/11/2026)
  // Thẻ ca 1 / ca 2 có khung "Đang bật": mọi tài khoản đang chạy ca đó + tuyến của từng người (tuyến của người khác thì mình không bật tắt được).
  // Ca của mình đang bật mà sổ tuyến chưa có tên mình (hiếm) thì tự thêm cho khỏi thiếu.
  const ai = function (ca, on, tuyen) {
    const ds = ((C2.chu || {})[ca] || []).slice();
    if (on && !ds.some(function (e) { return e.minh; })) tuyen.forEach(function (t) { ds.push({ tuyen: t, ten: C2.futa || '', minh: true }); });
    return caAi(ds);
  };
  const caThe = function (o) {
    return '<div class="ca-card' + (o.on ? ' on' : '') + '"><div class="ca-h"><b>' + o.ten + '</b>' + swHtml(o.on, o.ns || 'c2', o.on ? o.tat : o.bat, '') + '</div>' +
      '<p>' + o.mo + '</p>' + (o.ai || '') + (o.on && o.tt ? '<p class="ca-tt">' + o.tt + '</p>' : '') +
      '<div class="ca-btns">' + (o.on ? '<button type="button" class="edit-btn soft" data-' + (o.ns || 'c2') + '="' + o.bat + '">✏️ Đổi tuyến</button>' : '') +
      (o.xem ? '<button type="button" class="edit-btn soft" data-c2="' + o.xem + '">👀 Xem thử</button>' : '') + (o.them || '') + '</div></div>';
  };
  out += '<div class="ca-cards">' +
    caThe({ ten: '☀️ Ca 1', on: c1.on, bat: 'on1', tat: 'off1', xem: 'xem1', tuyen: c1.tuyen, ai: ai('ca1', c1.on, c1.tuyen),
      mo: esc(c1.gio) + ' tự về bến và chỉnh lệnh ca 1. Không ký.' }) +
    caThe({ ten: '🌙 Ca 2', on: C2.on, bat: 'on', tat: 'off', xem: 'xem', tuyen: C2.tuyen, ai: ai('ca2', C2.on, C2.tuyen),
      mo: 'Từ 14:00, xe về bến hết chuyến là tự chỉnh lệnh. 22:00 mới ký.', tt: 'Ca của bạn: ' + (C2.sau ? 'quét tới ' + esc(C2.sau) : 'đang canh xe về'),
      them: C2.on ? '<button type="button" class="edit-btn soft" data-c2="run">▶️ Chạy ngay</button>' : '' }) +
    (VB && vebenCo() ? caThe({ ten: '🅿️ Về bến', ns: 'vb', on: VB.on, bat: 'on', tat: 'off', tuyen: VB.tuyen,
      mo: 'Mỗi 1 giờ tự xác nhận chuyến đã kết thúc, có giờ đến.', tt: 'Tuyến ' + esc(VB.tuyen.join(', ')) + (VB.sau ? ' · lượt sau ' + esc(VB.sau) : '') }) : '') + '</div>';

  if (C2.xem1) out += '<div class="ord-warn"><div><b>👀 Xem thử ca 1 (chưa ghi gì) · ' + esc(C2.xem1.at || '') + '</b></div>' +
    C2.xem1.sum.concat(C2.xem1.log).map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>';
  if (C2.xem) {
    out += ca2Board({ at: C2.xem.at, routes: C2.xem.routes }, '👀 Xem thử ca 2 (chưa ghi gì)');
    if (C2.xem.log && C2.xem.log.length) out += '<div class="ord-warn">' + C2.xem.log.map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>';
  }
  out += ca2Board(C2.board, '🚌 Tình trạng xe' + (nChua ? ' · ' + nChua + ' xe chưa ký' : ''));

  // Phần ít dùng: thu gọn
  const mocCuoi = C2.moc.length - 1;
  out += vebenChiTiet();
  out += '<details class="more" data-k="ca-log"><summary>📜 Nhật ký</summary><div class="c2-log">' +
    (C2.log.length ? C2.log.map(function (l) { return '<div class="' + (/✘|⚠️|⛔/.test(l) ? 'bad' : /✍️|✅/.test(l) ? 'good' : /⏰|LƯỢT/.test(l) ? 'head' : '') + '">' + esc(l) + '</div>'; }).join('') : '<div>Chưa có gì</div>') + '</div></details>';
  out += '<details class="more" data-k="ca-moc"><summary>⏱ Giờ quét ca 2</summary><div class="c2-cfg"><label for="ca2Moc">Các mốc cách nhau dấu phẩy. Từ 23:50 tự canh mỗi phút.</label>' +
    '<input type="text" id="ca2Moc" value="' + esc(C2_MOC != null ? C2_MOC : C2.moc.join(', ')) + '" autocomplete="off" spellcheck="false">' +
    '<div class="c2-mocs">' + C2.moc.map(function (m, i) {
      const done = C2.done.indexOf(m) >= 0, next = C2.on && m === C2.sau;
      return '<span class="c2-moc' + (done ? ' done' : '') + (next ? ' next' : '') + (i === mocCuoi ? ' last' : '') + '">' + (done ? '✓ ' : next ? '⏰ ' : '') + esc(m) + '</span>';
    }).join('') + '<span class="c2-now">bây giờ ' + esc(C2.bayGio || '') + '</span></div>' + (C2.on ? '<div><button type="button" class="edit-btn" data-c2="on">Lưu giờ quét</button></div>' : '') + '</div></details>';
  out += '<details class="more" data-k="ca-help"><summary>ℹ️ Ca chạy thế nào?</summary><ul class="more-ul">' +
    '<li>Chạy trên máy chủ bằng FUTA <b>' + esc(C2.futa || '') + '</b>, đóng web vẫn chạy. Máy chủ không lưu mật khẩu.</li>' +
    '<li>Tuyến bạn bật thì chỉ tài khoản này tắt được.</li>' +
    '<li>Trong lúc bật: mỗi 1 giờ tự xác nhận về bến.</li>' +
    '<li><b>Ca 1:</b> ' + esc(c1.gio) + ' về bến rồi chỉnh luôn các chuyến đã chạy có lịch trước ' + esc(c1.gio) + ', kể cả lệnh còn chuyến chiều. Không bao giờ ký. Chuyến về sau ' + esc(c1.gio) + ' thì Ca 2 chỉnh: tuyến đã có người bật Ca 2 là Ca 1 giao lại rồi tự tắt; chưa ai bật thì Ca 1 chờ xe về, 18:00 soát lần cuối. Đóng web vẫn chạy, máy chủ giữ đăng nhập FUTA tới khi xong.</li>' +
    '<li><b>Ca 2:</b> chỉnh chuyến lịch 14:00–02:00 và chuyến ca 1 <b>về bến từ 14:00</b>, kể cả trong lệnh đã ký sớm. Từ 14:00, mỗi 10 phút: xe nào đã về bến và hết chuyến thì chỉnh ngay, chưa ký.</li>' +
    '<li><b>Ca 2 từ 22:00:</b> ký mọi lệnh (cả lệnh ca 1) của xe đã về hết (sau về bến chuyến cuối ≥ 10 phút), xe về trước ký trước, về sau cùng ký sau cùng. Xe chưa về hết thì chưa ký. Lệnh bị đỏ thì chỉnh cả lệnh rồi mới ký.</li>' +
    '<li><b>Từ 23:50:</b> xe chưa về thì chỉnh trước, canh mỗi phút, về hết là ký ngay (muộn nhất 02:00).</li>' +
    '<li>Xe đang chạy, chưa chạy, lệnh không có xe đi, chuyến Mất Chuyến: bỏ qua. Chuyến đã xác nhận không về bến: không chờ về bến. Không đẩy lệnh.</li>' +
    '<li>Ký hết thì tự tắt. Chỉnh lệnh có Hoàn tác, ký thì không gỡ được.</li></ul></details>';
  setOut(out);
}

$('out').addEventListener('click', function (ev) {
  const b = ev.target.closest && ev.target.closest('button[data-c2]');
  if (!b || MODE !== 'ca2' || !C2) return;
  const act = b.getAttribute('data-c2');
  if (act === 'off') { if (confirm('Tắt ca 2?')) ca2Call({ op: 'off' }); return; }
  if (act === 'off1') { if (confirm('Tắt ca 1?')) ca2Call({ op: 'off1' }); return; }
  if (act === 'run') {
    if (!confirm('Chạy ngay 1 lượt ca 2 cho tuyến ' + C2.tuyen.join(', ') + '?\nXe về hết sẽ được chỉnh và KÝ. Ký rồi không gỡ được.')) return;
    ca2Call({ op: 'run' }); return;
  }
  if (act === 'on' && C2.on && b.closest('.c2-cfg')) { ca2Call({ op: 'on', tuyen: C2.tuyen.join(', '), moc: ($('ca2Moc') || {}).value || '' }); return; }   // Lưu giờ quét: giữ tuyến
  caHoi(act);   // bật / đổi tuyến / xem thử: hiện khung hỏi + chọn tuyến
});

// KHUNG HỎI KHI BẬT CA (anh dặn 18/11/2026): bấm bật ca 1 / ca 2 / về bến (hoặc Đổi tuyến, Xem thử) -> khung nổi hỏi lại + chọn tuyến, TỐI ĐA CA_MAX tuyến.
// Dùng lại ô chọn tuyến chung (RP 'cap': bấm số tuyến để chọn / bỏ, ô "+ Thêm tuyến" có gợi ý). Đủ CA_MAX thì các tuyến còn lại mờ đi, ô thêm ẩn.
const CA_MAX = 3;
let CP = null;   // { act, t, mo, ok, set, goi }
RP.cap = { set: () => (CP ? CP.set : new Set()), change: function () { cpVe(); } };
function caHoi(act) {
  const c1 = C2.ca1 || { on: false, tuyen: [], gio: '14:00' }, vb = VB || { on: false, tuyen: [] };
  const moc = function () { return ($('ca2Moc') || {}).value || ''; };
  const cfg = {
    on1: { t: '☀️ ' + (c1.on ? 'Đổi tuyến ca 1' : 'Bật ca 1'), tuyen: c1.tuyen, ok: c1.on ? 'Lưu tuyến ca 1' : 'Bật ca 1',
           mo: (c1.gio || '14:00') + ' tự về bến và chỉnh lệnh ca 1 cho các tuyến dưới đây. Không ký.', goi: t => ca2Call({ op: 'on1', tuyen: t }) },
    on:  { t: '🌙 ' + (C2.on ? 'Đổi tuyến ca 2' : 'Bật ca 2'), tuyen: C2.tuyen, ok: C2.on ? 'Lưu tuyến ca 2' : 'Bật ca 2',
           mo: 'Từ 14:00, xe về bến hết chuyến là tự chỉnh lệnh. Từ 22:00 tự <b>KÝ</b>. Ký rồi không gỡ được.', goi: t => ca2Call({ op: 'on', tuyen: t, moc: moc() }) },
    xem1: { t: '👀 Xem thử ca 1', tuyen: c1.tuyen, ok: 'Xem thử', mo: 'Chỉ xem ca 1 sẽ làm gì, không ghi gì lên FUTA.', goi: t => ca2Call({ op: 'xem1', tuyen: t }) },
    xem:  { t: '👀 Xem thử ca 2', tuyen: C2.tuyen, ok: 'Xem thử', mo: 'Chỉ xem ca 2 sẽ làm gì, không ghi gì (có thể mất 1 phút).', goi: t => ca2Call({ op: 'xem', tuyen: t, moc: moc() }) },
    vb:   { t: '🅿️ ' + (vb.on ? 'Đổi tuyến về bến' : 'Bật tự xác nhận về bến'), tuyen: vb.tuyen, ok: vb.on ? 'Lưu tuyến' : 'Bật về bến',
           mo: 'Mỗi 1 giờ tự xác nhận chuyến đã kết thúc, có giờ đến. Đã xác nhận thì không huỷ kết thúc chuyến được nữa.', goi: t => vebenCall({ set: 'on', tuyen: t }) }
  }[act];
  if (!cfg) return;
  const dau = (cfg.tuyen && cfg.tuyen.length ? cfg.tuyen : C2.pick && C2.pick.size ? Array.from(C2.pick) : sel().code ? [sel().code] : []).slice(0, CA_MAX);
  CP = Object.assign({ act: act, set: new Set(dau), loi: '' }, cfg);
  $('cpT').textContent = cfg.t; $('cpMo').innerHTML = cfg.mo; $('cpOk').textContent = cfg.ok;
  cpVe(); openBox('ca');
}
function cpVe() {
  if (!CP) return;
  const a = Array.from(CP.set);
  if (a.length > CA_MAX) { a.slice(CA_MAX).forEach(c => CP.set.delete(c)); CP.loi = 'Chỉ chọn tối đa ' + CA_MAX + ' tuyến'; }
  const seen = RP_SEEN.cap = RP_SEEN.cap || new Set();
  CP.set.forEach(c => seen.add(c));
  const c1 = (C2 && C2.ca1 && C2.ca1.tuyen) || [], all = FAV_CODES.concat((C2 && C2.tuyen) || [], c1, sel().code ? [sel().code] : [], Array.from(seen));
  const du = CP.set.size >= CA_MAX;
  const chips = all.filter((c, i) => c && all.indexOf(c) === i).map(function (c) {
    const r = ROUTES.find(x => x.code === c), on = CP.set.has(c), tat = du && !on;
    return '<label class="rp-chip' + (on ? ' on' : '') + (tat ? ' tat' : '') + '" title="' + esc(r ? routeText(r) : c) + '"><input type="checkbox" data-rp="cap" data-code="' + esc(c) + '"' +
      (on ? ' checked' : '') + (tat ? ' disabled' : '') + '>' + esc(c) + '</label>';
  }).join('');
  $('cpChips').innerHTML = '<div class="rp cp-rp">' + chips +
    (du ? '' : '<input type="text" class="rp-in" data-route="multi" data-rp-input="cap" placeholder="+ Thêm tuyến" aria-label="Thêm tuyến" autocomplete="off" spellcheck="false">' +
      '<button type="button" data-rp-act="add" data-rp="cap" hidden></button>') + '</div>' +
    '<small class="box-note">Đã chọn <b>' + CP.set.size + '/' + CA_MAX + '</b> tuyến' + (CP.set.size ? ': ' + esc(Array.from(CP.set).join(', ')) : '') + '</small>';
  $('cpErr').textContent = CP.loi ? '❌ ' + CP.loi : ''; CP.loi = '';
  $('cpOk').disabled = !CP.set.size;
}
$('cpOk').onclick = function () {
  if (!CP || !CP.set.size) return;
  const x = CP, tuyen = Array.from(x.set).join(', ');
  closeBox(); CP = null;
  if (C2) C2.pick = new Set(x.set);
  if (x.act === 'on' || x.act === 'on1') askNotify();
  x.goi(tuyen);
};

// ===== BẢNG TÀI GHÉP TUYẾN (gọi bangtai trong bangtai.gs) =====
// Chọn 2-3 tuyến + ngày ở trên -> ghép ngang thành 1 bảng: mỗi bến 2 cột GIỜ XB | BKS, 1 cột trống giữa các bến.
const BTR = new Set((function () {
  try { const v = JSON.parse(localStorage.getItem('bt_routes') || 'null'); if (v) return v; } catch (e) { /* bỏ qua */ }
  return ['bt1', 'bt2', 'bt3'].map(id => String(localStorage.getItem('bt_' + id) || '').split(' ')[0]).filter(Boolean);   // chọn cũ ở 3 ô tuyến
})());
let BT_T = null;
RP.bt = { set: () => BTR, change: function () {
  localStorage.setItem('bt_routes', JSON.stringify(Array.from(BTR)));
  if (MODE !== 'bt') return;
  renderBt(); btHen();
} };
function btHen() { clearTimeout(BT_T); BT_T = setTimeout(function () { if (MODE !== 'bt') return; if (busy()) btHen(); else btRun(); }, 900); }
function openBt() {
  if (TAB !== 'bt' || (MODE === 'bt' && BT)) return;
  MODE = 'bt'; renderBt(); syncView();
  if (BTR.size && ROUTES.length) btRun(); else if (!BTR.size) msg('Chọn tuyến cần ghép.', 'info');
}
function btRun() {
  if (!isoDate()) { msg('❌ Ngày gõ dạng dd/mm/yyyy.', 'err'); return; }
  if (!ROUTES.length) return;
  const list = Array.from(BTR).map(c => ROUTES.find(r => r.code === c)).filter(Boolean).map(r => ({ id: String(r.id), code: r.code }));
  if (!list.length) { BT = null; $('stats').innerHTML = ''; renderBt(); msg('Chọn tuyến cần ghép.', 'info'); return; }
  const iso = isoDate();
  LAST_RO = 'bt';
  msg('Đang lấy lịch chạy ' + list.map(x => x.code).join(', ') + '...');
  Promise.all(list.map(s => api({ action: 'bangtai', routeId: s.id, label: s.code, date: iso }, 180000))).then(function (res) {
    if (!res[0].ben) throw new Error('Server chưa có action "bangtai". Dán bangtai.gs, thêm dòng vào RO trong Web.gs, rồi Deploy lại BẢN MỚI.');
    BT = { ngay: res[0].ngay, iso: iso, routes: res };
    const empty = res.filter(r => !r.ben.length).map(r => r.tuyen);
    msg(empty.length ? '⚠️ Tuyến ' + empty.join(', ') + ' không có chuyến nào.' : '✅ Đã ghép ' + res.map(r => r.tuyen).join(' + '), empty.length ? 'err' : 'ok');
    if (MODE === 'bt') renderBt();
  }).catch(function (e) { msg('❌ ' + loiTen(e), 'err'); });
}

// Màu theo đầu xuất phát: xe chạy chuyến đầu ngày ở bến nào thì mang màu bến đó cả ngày (kể cả lúc chạy ở đầu kia)
const BT_COLORS = ['CFE2FF', 'FFDDB0', 'C8F0D4', 'F9D2E4', 'E3D7FB', 'FFF1A8'];
function btBlocks() { // mỗi bến của mỗi tuyến = 1 khối 2 cột, theo thứ tự Tuyến 1 -> 3
  const out = [];
  BT.routes.forEach(function (r) {
    const home = {}, first = {}, base = out.length;
    r.ben.forEach(function (b, bi) {
      b.rows.forEach(function (x) { if (x.xe && (first[x.xe] == null || x.gio < first[x.xe])) { first[x.xe] = x.gio; home[x.xe] = bi; } });
    });
    r.ben.forEach(function (b, bi) {
      out.push({
        tuyen: r.tuyen, ten: b.ten, mau: BT_COLORS[(base + bi) % BT_COLORS.length],
        nXe: Object.keys(home).filter(x => home[x] === bi).length,
        rows: b.rows.map(x => ({ gio: x.gio, xe: x.xe, mau: x.xe ? BT_COLORS[(base + home[x.xe]) % BT_COLORS.length] : '' }))
      });
    });
  });
  return out;
}

// Lưới 2 chiều dùng chung cho màn hình, copy và Excel. Dòng 0: "161 · Văn Thánh", dòng 1: GIỜ XB | BKS, sau đó là dữ liệu.
function btGrid(bl) {
  bl = bl || btBlocks();
  const n = Math.max(0, ...bl.map(b => b.rows.length));
  const row = f => { const a = []; bl.forEach(function (b, i) { if (i) a.push(''); a.push.apply(a, f(b)); }); return a; };
  const g = [row(b => [b.tuyen + ' · ' + b.ten + ' (' + b.nXe + ' xe)', '']), row(() => ['GIỜ XB', 'BKS'])];
  for (let k = 0; k < n; k++) g.push(row(b => b.rows[k] ? [b.rows[k].gio, b.rows[k].xe] : ['', '']));
  return g;
}

function renderBt() {
  const top = '<div class="gp-top">' + rpHtml('bt', BTR, [], 'Tuyến') + '</div>';
  if (!BT) { $('stats').innerHTML = ''; setOut(top); return; }
  const bl = btBlocks();
  $('stats').innerHTML = BT.routes.map(r => '<div class="stat e-n"><b>' + r.ben.reduce((s, b) => s + b.rows.length, 0) + '</b>Chuyến tuyến ' + esc(r.tuyen) + '</div>').join('');
  const q = $('q').value.trim().toLowerCase().replace(/[\s.\-]/g, '');
  const gap = '<th class="bt-gap"></th>', gapd = '<td class="bt-gap"></td>';
  let head1 = '', head2 = '';
  bl.forEach(function (b, i) {
    head1 += (i ? gap : '') + '<th class="bt-ben" colspan="2" style="background:#' + b.mau + '">' + esc(b.tuyen + ' · ' + b.ten + ' (' + b.nXe + ' xe)') + '</th>';
    head2 += (i ? gap : '') + '<th>GIỜ XB</th><th>BKS</th>';
  });
  let body = '';
  btGrid(bl).slice(2).forEach(function (r, k) {
    body += '<tr>' + r.map(function (v, j) {
      const c = j % 3; // 0 = giờ, 1 = BKS, 2 = cột trống
      if (c === 2) return gapd;
      const hit = c === 1 && q && v && v.toLowerCase().replace(/[\s.\-]/g, '').indexOf(q) !== -1;
      const x = c === 1 && bl[(j - 1) / 3].rows[k];
      return '<td class="' + (c === 0 ? 'bt-gio' : '') + (hit ? ' bt-hit' : '') + '"' + (x && x.mau ? ' style="background:#' + x.mau + '"' : '') + '>' + esc(v) + '</td>';
    }).join('') + '</tr>';
  });
  setOut(top + (bl.length
    ? '<table class="bt"><thead><tr>' + head1 + '</tr><tr>' + head2 + '</tr></thead><tbody>' + body + '</tbody></table>'
    : '<table><tbody><tr><td>Không có chuyến nào</td></tr></tbody></table>'));
}

// --- Tải Excel (ExcelJS chỉ nạp khi bấm lần đầu) ---
let _xl = null;
function loadExcelJS() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  if (_xl) return _xl;
  _xl = new Promise(function (resolve, reject) {
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
    // BẢO MẬT: kiểm tra đúng file gốc (mã băm cdnjs công bố) — CDN bị sửa file thì trình duyệt không chạy
    sc.integrity = 'sha512-dlPw+ytv/6JyepmelABrgeYgHI0O+frEwgfnPdXDTOIZz+eDgfW07QXG02/O8COfivBdGNINy+Vex+lYmJ5rxw==';
    sc.crossOrigin = 'anonymous'; sc.referrerPolicy = 'no-referrer';
    sc.onload = function () { resolve(window.ExcelJS); };
    sc.onerror = function () { _xl = null; reject(new Error('Không tải được thư viện Excel, kiểm tra mạng rồi bấm lại')); };
    document.head.appendChild(sc);
  });
  return _xl;
}

$('btnXlsx').onclick = function () {
  if (MODE !== 'bt' || !BT) return;
  $('btnXlsx').disabled = true; msg('Đang tạo file Excel...');
  loadExcelJS().then(function (ExcelJS) {
    const bl = btBlocks(), g = btGrid(bl), nBlk = bl.length;
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Bảng tài', { views: [{ state: 'frozen', ySplit: 2 }] });
    const font = { name: 'Times New Roman', size: 12 }, mid = { horizontal: 'center', vertical: 'middle' };
    const fill = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + argb } });
    g.forEach(function (r, i) {
      const row = ws.getRow(i + 1);
      r.forEach(function (v, j) {
        const c = j % 3;
        if (c === 2) return;
        const cell = row.getCell(j + 1);
        if (i >= 2 && c === 0 && v) { // giờ lưu dạng thời gian thật để Excel tính/sắp được
          const p = v.split(':'); cell.value = (+p[0] * 60 + +p[1]) / 1440; cell.numFmt = 'h:mm';
        } else cell.value = v;
        cell.font = Object.assign({}, font, { bold: i < 2 || c === 0 });
        cell.alignment = mid;
        const b = bl[(j - c) / 3], x = i >= 2 && c === 1 && b.rows[i - 2];
        if (i === 0) cell.fill = fill(b.mau); // tiêu đề bến mang màu của xe xuất phát ở bến đó
        else if (x && x.mau) cell.fill = fill(x.mau);
      });
      row.height = i === 0 ? 30 : 18;
    });
    for (let k = 0; k < nBlk; k++) {
      ws.mergeCells(1, k * 3 + 1, 1, k * 3 + 2);
      ws.getCell(1, k * 3 + 1).alignment = Object.assign({ wrapText: true }, mid);
      ws.getColumn(k * 3 + 1).width = 9; ws.getColumn(k * 3 + 2).width = 13;
      if (k < nBlk - 1) ws.getColumn(k * 3 + 3).width = 3;
    }
    ws.pageSetup = { fitToPage: true, fitToWidth: 1, fitToHeight: 0, orientation: 'portrait', paperSize: 9 };
    return wb.xlsx.writeBuffer();
  }).then(function (buf) {
    const name = 'bang-tai_' + BT.routes.map(r => r.tuyen).join('-') + '_' + BT.ngay.replace(/\//g, '-') + '.xlsx';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    msg('⬇️ Đã tải ' + name, 'ok');
  }).catch(function (e) { msg('❌ ' + loiTen(e), 'err'); })
    .then(function () { $('btnXlsx').disabled = false; });
};

// ===== Ô CHỌN NHIỀU TUYẾN (dùng chung: chụp GPS, tự xác nhận về bến) =====
// Ô tick cho tuyến cụm (FB_ROUTES) + tuyến đã chọn + tuyến đang mở; ô gõ thêm tuyến (nhiều tuyến cách nhau dấu phẩy).
// RP[tên] = { set: () => Set mã tuyến, change: () => vẽ lại } (khai báo ở đầu file).
const RP_SEEN = {}; // tuyến từng chọn trong lần mở web: bỏ tick vẫn giữ ô để tick lại (không biến mất)
function rpHtml(name, set, extra, title) {
  const seen = RP_SEEN[name] = RP_SEEN[name] || new Set();
  set.forEach(c => seen.add(c));
  const all = FAV_CODES.concat(extra || [], Array.from(seen));
  const codes = all.filter((c, i) => c && all.indexOf(c) === i);
  const chips = codes.map(function (c) {
    const r = ROUTES.find(x => x.code === c), on = set.has(c);
    return '<label class="rp-chip' + (on ? ' on' : '') + '" title="' + esc(r ? routeText(r) : c) + '"><input type="checkbox" data-rp="' + name + '" data-code="' + esc(c) + '"' +
      (on ? ' checked' : '') + '>' + esc(c) + '</label>';
  }).join('');
  // 1 hàng: bấm số tuyến để chọn / bỏ, ô "+ Thêm tuyến" cho tuyến ngoài cụm. Nút data-rp-act="add" ẩn, chỉ để ô gõ gọi (Enter / chọn trong danh sách).
  return '<div class="rp"><b class="rp-t">' + title + '</b>' + chips +
    '<input type="text" class="rp-in" data-route="multi" data-rp-input="' + name + '" placeholder="+ Thêm tuyến" aria-label="Thêm tuyến" autocomplete="off" spellcheck="false">' +
    '<button type="button" data-rp-act="add" data-rp="' + name + '" hidden></button>' +
    (FAV_CODES.length ? '<button type="button" class="rp-mini" data-rp-act="fav" data-rp="' + name + '">Cả cụm</button>' : '') +
    '<button type="button" class="rp-mini" data-rp-act="none" data-rp="' + name + '">Bỏ hết</button></div>';
}
document.addEventListener('change', function (ev) {
  const el = ev.target;
  if (!el.matches || !el.matches('input[data-rp][data-code]') || !RP[el.dataset.rp]) return;
  const set = RP[el.dataset.rp].set();
  if (el.checked) set.add(el.dataset.code); else set.delete(el.dataset.code);
  RP[el.dataset.rp].change();
});
document.addEventListener('click', function (ev) {
  const b = ev.target.closest && ev.target.closest('[data-rp-act]');
  if (!b || !RP[b.dataset.rp]) return;
  const set = RP[b.dataset.rp].set(), act = b.dataset.rpAct;
  if (act === 'fav') FAV_CODES.forEach(c => set.add(c));
  else if (act === 'none') set.clear();
  else if (act === 'add') {
    const inp = document.querySelector('[data-rp-input="' + b.dataset.rp + '"]');
    const parts = String(inp ? inp.value : '').split(/[,;]+/).map(x => x.trim()).filter(Boolean), bad = [];
    if (!parts.length) { msg('❌ Gõ mã tuyến cần thêm (nhiều tuyến cách nhau dấu phẩy)', 'err'); return; }
    parts.forEach(function (v) {
      const r = findRoute(v);
      if (r) { set.add(r.code); return; }
      const words = v.split(/\s+/), rs = words.map(findRoute); // "30 55 152" gõ cách nhau dấu cách
      if (words.length > 1 && rs.every(Boolean)) rs.forEach(x => set.add(x.code)); else bad.push(v);
    });
    if (bad.length) msg('❌ Không thấy tuyến: ' + bad.join(', '), 'err');
    else if (inp) inp.value = ''; // thêm xong: ô trống lại, danh sách hiện lại để chọn tiếp
  }
  RP[b.dataset.rp].change();
});
document.addEventListener('keydown', function (ev) { // Enter trong ô thêm tuyến = bấm ➕ Thêm
  const el = ev.target;
  if (ev.key !== 'Enter' || !el.matches || !el.matches('input[data-rp-input]')) return;
  ev.preventDefault();
  const b = document.querySelector('[data-rp-act="add"][data-rp="' + el.dataset.rpInput + '"]');
  if (b) b.click();
});

// ===== CHỤP GPS MẤT CHUYẾN (gọi gps / gpsstatus trong gps.gs -> GitHub Actions) =====
// Chọn 1 hoặc NHIỀU tuyến (ô tick, nhớ lại lần sau) -> liệt kê chuyến mất của mọi tuyến đã chọn trong ngày, gom theo tuyến.
// 2 loại khác nhau: MẤT CHUYẾN (xe không chạy) tick sẵn; ĐỀ XUẤT MẤT CHUYẾN (xe có chạy, chờ duyệt) không tick sẵn.
// Bấm "Chụp": gửi GitHub 1 LẦN cho tất cả tuyến (đăng nhập GPS 1 lần), ảnh lên Drive, link ghi vào Google Sheet.
let GPS_RUN = null; // lần chụp GPS đang chạy ngầm (GitHub), xong báo ở dòng thông báo
const GPSR = new Set((function () { try { return JSON.parse(localStorage.getItem('gps_routes') || '[]'); } catch (e) { return []; } })());
let GPS_T = null;
function gpsAuto() {   // đổi tuyến là tự tìm lại (đợi chút cho chọn xong nhiều tuyến)
  clearTimeout(GPS_T);
  GPS_T = setTimeout(function () {
    if (MODE !== 'gps') return;
    if (busy()) { gpsAuto(); return; }
    if (GPSR.size) gpsFind(); else { GP = null; renderGps(); }
  }, 900);
}
RP.gps = { set: () => GPSR, change: function () { localStorage.setItem('gps_routes', JSON.stringify(Array.from(GPSR))); if (MODE === 'gps') { renderGps(); gpsAuto(); } } };
function gpsRoutes() { // tuyến đã chọn -> [{id, code}] (bỏ mã không còn trong danh sách tuyến)
  return Array.from(GPSR).map(c => ROUTES.find(r => r.code === c)).filter(Boolean).map(r => ({ id: String(r.id), code: r.code }));
}
const gpsCodes = list => list.map(r => r.code).join(', ');

$('btnGps').onclick = function () {
  if (GPS_RUN) { ++VIEW_ID; GP = GPS_RUN; MODE = 'gps'; renderGps(); msg('🛰 Đang chụp GPS tuyến ' + GP.sent.codes + ', xong sẽ báo ở đây.', 'info'); return; }
  if (!isoDate()) { msg('❌ Ngày gõ dạng dd/mm/yyyy.', 'err'); return; }
  if (!ROUTES.length) { msg('Danh sách tuyến đang tải, chờ vài giây rồi bấm lại.', 'info'); return; }
  const s = sel();
  if (s.code && !GPSR.has(s.code)) GPSR.add(s.code); // tuyến đang mở luôn được chọn thêm
  localStorage.setItem('gps_routes', JSON.stringify(Array.from(GPSR)));
  ++VIEW_ID; MODE = 'gps';
  if (GP && GP.iso !== isoDate()) GP = null;
  if (!GPSR.size) { GP = null; renderGps(); msg('Chọn tuyến cần chụp GPS.', 'info'); return; }
  gpsFind();
};

function gpsFind() {
  const list = gpsRoutes(), iso = isoDate();
  if (!iso) { msg('❌ Ngày gõ dạng dd/mm/yyyy.', 'err'); return; }
  if (!list.length) { msg('❌ Chưa chọn tuyến nào để chụp GPS.', 'err'); return; }
  const id = ++VIEW_ID; MODE = 'gps';
  if (!GP || GP.iso !== iso) { GP = null; $('stats').innerHTML = ''; }
  renderGps();
  msg('Đang tìm chuyến mất của ' + gpsCodes(list) + '...');
  gToken(50).then(function (gtok) { // xin token Google ngay lúc bấm (đủ dài cho cả lần chụp sau)
    return apiPost({ action: 'gps', dry: '1', gtok: gtok, routes: JSON.stringify(list), routeId: list[0].id, label: list.map(r => r.code).join('+'), date: iso }, 180000);
  }).then(function (res) {
    if (!res.trips) throw new Error('Server chưa có action "gps". Dán gps.gs, thêm router vào Web.gs, rồi Deploy lại BẢN MỚI.');
    if (!res.routes) throw new Error('Máy chủ chưa có bản chụp GPS nhiều tuyến. Dán gps.gs + web.gs mới, rồi Deploy lại BẢN MỚI.');
    if (id !== VIEW_ID) return;   // đã sang màn khác (lúc chờ cửa sổ Google nút chưa khoá)
    const old = GP && GP.iso === iso ? GP : null;
    GP = res; GP.iso = iso; GP.list = list; GP.run = null; GP.filter = old ? old.filter : 'all';
    GP.pick = new Set(res.trips.filter(t => t.chup && !t.daCo && !t.matGps && !t.dangChup && !isDx(t)).map(t => t.key)); // tick sẵn: mất chuyến chưa có ảnh
    if (!res.trips.length) msg('✅ Không có chuyến mất nào.', 'ok');
    else msg('Đã tick sẵn ' + GP.pick.size + ' chuyến chưa có ảnh, bấm 🛰 Chụp.', 'ok');
  }).catch(function (e) { if (id === VIEW_ID) msg('❌ ' + loiTen(e), 'err'); })
    .then(function () { if (id === VIEW_ID && MODE === 'gps') renderGps(); });
}

const MAT_CHUYEN_URL = 'https://docs.google.com/spreadsheets/d/1ysOVfyktQ5p-zlI0L2ZduG8uPneZkJZ3ZHoI7ZZ1KBg/edit?gid=1226700115#gid=1226700115'; // báo cáo mất chuyến
function gpsVisible(t) {
  const q = norm($('q').value);
  if (GP.filter === 'mat' && isDx(t)) return false;
  if (GP.filter === 'dexuat' && !isDx(t)) return false;
  return !q || norm([t.tuyen, t.xe, t.lich, t.ben, t.ma, t.taiXe, t.tiepVien].join(' ')).indexOf(q) !== -1;
}
function renderGps() {
  // 1) ô chọn tuyến (đổi tuyến là tự tìm lại)
  let out = '<div class="gp-top">' + rpHtml('gps', GPSR, sel().code ? [sel().code] : [], 'Tuyến') + '</div>';
  if (!GP) { $('stats').innerHTML = ''; setOut(out); return; }

  // 2) số liệu: mất chuyến / đề xuất đã có ở nút lọc, ở đây chỉ thêm khi có
  const T = GP.trips, nDx = T.filter(isDx).length, daCo = T.filter(t => t.daCo).length, nMatGps = T.filter(t => t.matGps).length;
  $('stats').innerHTML = chipHtml([['Đã có ảnh', daCo, 'e-ok'], ['Mất GPS', nMatGps, 'e-noebms']].filter(x => x[1]));

  // 3) thanh nút: link Sheet + lọc loại + nút Chụp
  const r = GP.run, sheet = GP.sheet || (r && r.sheet), other = GPS_RUN && GPS_RUN !== GP;
  const picked = T.filter(t => t.chup && GP.pick.has(t.key));
  const canGo = (!r || r.status === 'completed') && !other && T.some(t => t.chup);
  const fb = (k, label, n) => '<button type="button" class="gp-f' + (GP.filter === k ? ' on' : '') + '" data-gpf="' + k + '">' + label + ' <b>' + n + '</b></button>';
  out += '<div class="panel-bar"><div class="pb-left">' +
    (sheet ? '<a class="link-btn soft" href="' + safeUrl(sheet) + '" target="_blank" rel="noopener">📄 Sheet GPS' + (GP.rieng ? ' của bạn' : '') + '</a>' : '') +
    '<a class="link-btn soft" href="' + MAT_CHUYEN_URL + '" target="_blank" rel="noopener">📋 Báo cáo mất chuyến</a>' +
    '<span class="gp-fs">' + fb('all', 'Tất cả', T.length) + fb('mat', '🔴 Mất chuyến', T.length - nDx) + fb('dexuat', '🟠 Đề xuất', nDx) + '</span></div>' +
    (canGo ? '<button class="edit-btn big" data-gps="go"' + (picked.length ? '' : ' disabled') + '>🛰 Chụp ' + picked.length + ' chuyến</button>' : '') + '</div>';
  if (r && r.status === 'completed') {
    out += '<div class="panel-note ' + (r.conclusion === 'success' ? 'ok' : 'err') + '">' + (r.conclusion === 'success' ? '✅ Chụp xong, link ảnh đã ghi vào Google Sheet.' : '⚠️ Có chuyến chụp lỗi, xem Google Sheet (hoặc tick chụp lại).') + '</div>';
  } else if (r) {
    out += '<div class="panel-note busy">⏳ Đang chụp ' + esc(GP.sent ? GP.sent.n + ' chuyến' : '') + (r.n > 1 ? ', xong ' + (r.xong || 0) + '/' + r.n + ' phần' : '') +
      '. Vẫn bấm được nút khác, xong sẽ báo.' + (r.url ? ' <a href="' + safeUrl(r.url) + '" target="_blank" rel="noopener">Xem trên GitHub</a>' : '') + '</div>';
  } else if (other) {
    out += '<div class="panel-note busy">⏳ Đang có lần chụp khác (tuyến ' + esc(GPS_RUN.sent ? GPS_RUN.sent.codes : '') + '), chờ xong rồi chụp tiếp.</div>';
  }

  // 4) bảng gom theo tuyến
  const COLS = 9, vis = T.filter(gpsVisible), allChup = vis.filter(t => t.chup);
  const allOn = allChup.length && allChup.every(t => GP.pick.has(t.key));
  let body = '';
  GP.routes.forEach(function (rt) {
    const rows = vis.filter(t => t.tuyen === rt.code), mine = T.filter(t => t.tuyen === rt.code);
    if (!rows.length && (GP.filter !== 'all' || $('q').value.trim()) && mine.length) return;
    const ch = rows.filter(t => t.chup), on = ch.length && ch.every(t => GP.pick.has(t.key));
    body += '<tr class="gp-grp"><td>' + (ch.length ? '<input type="checkbox" class="gps-grp" data-tuyen="' + esc(rt.code) + '" title="Chọn cả tuyến"' + (on ? ' checked' : '') + '>' : '') +
      '</td><td colspan="' + (COLS - 1) + '" class="left"><b>Tuyến ' + esc(rt.code) + '</b>' + (rt.ten ? ' <span class="muted">' + esc(rt.ten) + '</span>' : '') +
      ' · <span class="pill p-mat">' + rt.mat + ' mất chuyến</span>' + (rt.dexuat ? ' <span class="pill p-dx">' + rt.dexuat + ' đề xuất</span>' : '') +
      ' · ' + mine.filter(t => t.daCo).length + ' đã có ảnh</td></tr>';
    if (!mine.length) body += '<tr><td></td><td colspan="' + (COLS - 1) + '" class="left muted">Không có chuyến mất nào</td></tr>';
    rows.forEach(function (t) {
      const anh = t.matGps ? '📡 mất GPS' : t.daCo ? '✅ đã có' : t.dangChup ? '⏳ đang chụp' : t.chup ? '⬜ chưa' : '❌ không có xe';
      body += '<tr class="' + (!t.chup ? 'e-nopc' : t.daCo ? 'e-ok' : isDx(t) ? 'gp-dx' : '') + '"><td>' +
        (t.chup ? '<input type="checkbox" class="gps-pick" data-key="' + esc(t.key) + '"' + (GP.pick.has(t.key) ? ' checked' : '') + '>' : '') + '</td><td>' + anh +
        (t.matGps ? '<br><small>' + esc(t.matGps) + '</small>' : '') + '</td><td>' + typePill(t) + '</td><td>' + esc(t.lich) + '</td><td>' + esc(t.xe || '(không có xe)') +
        '</td><td>' + (isDx(t) ? esc(t.di || '?') + ' → ' + esc(t.den || '?') : '—') + '</td><td class="left">' + esc(t.ben) + '</td><td>' + esc(t.ma) +
        '</td><td class="left">' + (isDx(t) ? esc([t.taiXe, t.tiepVien].filter(Boolean).join(' / ')) : '<span class="muted">—</span>') + '</td></tr>'; // mất chuyến: tài xế/tiếp viên là "Mất Chuyến", khỏi lặp
    });
  });
  out += '<table class="gp-tb"><thead><tr><th><input type="checkbox" class="gps-all" title="Chọn tất cả chuyến đang hiện"' + (allOn ? ' checked' : '') + '></th>' +
    ['Ảnh GPS', 'Loại', 'Lịch chạy', 'Xe', 'Đi → đến thực tế', 'Bến', 'Mã chuyến', 'Tài xế / Tiếp viên'].map(x => '<th>' + x + '</th>').join('') +
    '</tr></thead><tbody>' + (body || '<tr><td colspan="' + COLS + '">Không có chuyến nào</td></tr>') + '</tbody></table>';
  setOut(out); // giữ chữ đang gõ trong ô Thêm tuyến
}

// Tìm / lọc loại / Chụp
$('out').addEventListener('click', function (ev) {
  if (MODE !== 'gps') return;
  const f = ev.target.closest && ev.target.closest('[data-gpf]');
  if (f && GP) { GP.filter = f.dataset.gpf; renderGps(); return; }
  const b = ev.target.closest && ev.target.closest('button[data-gps]');
  if (!b) return;
  if (b.dataset.gps !== 'go' || !GP) return;
  const picked = GP.trips.filter(t => t.chup && GP.pick.has(t.key));
  if (!picked.length) { msg('Chưa tick chuyến nào.', 'err'); return; }
  const routes = GP.list.filter(r => picked.some(t => t.tuyen === r.code));
  // Không hỏi lại: chỉ chụp ảnh + ghi link, danh sách tick đã hiện ngay trên màn
  b.disabled = true; msg('Đang gửi lệnh chụp ' + picked.length + ' chuyến...'); askNotify();
  const g = GP;
  // 03/12/2026 (bật tài khoản): phải có GPS3 của chính mình, máy chủ đăng nhập thử đúng mới gửi chụp (chụp vẫn chạy GitHub như cũ)
  (USER_MODE ? getCred('g3') : Promise.resolve(null)).then(function (cred) {
    return gToken(40).then(function (gtok) {
      const q = { action: 'gps', gtok: gtok, routes: JSON.stringify(routes), routeId: routes[0].id, label: routes.map(r => r.code).join('+'),
                  date: g.iso, keys: picked.map(t => t.key).join('\n') };
      if (cred) q.cred = cred;
      return apiPost(q, 180000);
    });
  }).then(function (res) {
    if (!res.started) { msg('⚠️ Không có chuyến nào để chụp (danh sách vừa đổi, bấm 🔄 Lấy mới).', 'err'); b.disabled = false; return; }
    g.sent = { n: res.nChup, codes: gpsCodes(routes), routes: routes, picked: picked };
    g.run = { status: 'queued', n: res.runs || 1 }; GPS_RUN = g;
    picked.forEach(t => { if (!t.daCo) t.dangChup = true; });
    if (MODE === 'gps' && GP === g) renderGps();
    msg('🛰 Đang chụp ' + res.nChup + ' chuyến, vẫn bấm được nút khác. Xong sẽ báo.', 'ok');
    const title = res.title || (routes.map(r => r.code).join('+') + ' ' + res.ngay), t0 = Date.now();
    (function poll() {
      // chạy ngầm: bấm sang việc khác vẫn theo dõi tới khi xong, chỉ vẽ bảng khi đang xem bảng GPS
      api({ action: 'gpsstatus', since: res.since, title: title, n: res.runs || 1 }, 60000).then(function (st) {
        g.run = st; if (MODE === 'gps' && GP === g) renderGps();
        if (st.status === 'completed') { GPS_RUN = null; gpsReport(g, st); }
        else if (Date.now() - t0 < 90 * 60000) setTimeout(poll, 10000);
        else { GPS_RUN = null; msg('⚠️ Chụp GPS đã chờ 90 phút chưa xong, mở Google Sheet để kiểm tra.', 'err'); }
      }).catch(function () { if (Date.now() - t0 < 90 * 60000) setTimeout(poll, 15000); else GPS_RUN = null; });
    })();
  }).catch(function (e) { msg(e.cred ? '🔐 ' + e.message + ', xong bấm Chụp lại.' : '❌ ' + loiTen(e), 'err'); b.disabled = false; });
});

// Tick chọn chuyến GPS (giữ lựa chọn khi lọc / vẽ lại bảng)
$('out').addEventListener('change', function (ev) {
  if (MODE !== 'gps' || !GP) return;
  const el = ev.target, set = (t, on) => { if (t.chup) { if (on) GP.pick.add(t.key); else GP.pick.delete(t.key); } };
  if (el.classList.contains('gps-pick')) { if (el.checked) GP.pick.add(el.dataset.key); else GP.pick.delete(el.dataset.key); }
  else if (el.classList.contains('gps-grp')) GP.trips.filter(t => t.tuyen === el.dataset.tuyen && gpsVisible(t)).forEach(t => set(t, el.checked));
  else if (el.classList.contains('gps-all')) GP.trips.filter(gpsVisible).forEach(t => set(t, el.checked));
  else return;
  renderGps();
});

// ===== HOÀN TÁC (gọi undo trong edit.gs) =====
// Mỗi lần lưu lên FUTA (sửa 1 ô, Lưu tất cả, Tự chỉnh theo luật) máy chủ nhớ giá trị TRƯỚC khi lưu, giữ tới 23:55 ngày lưu.
// Hoàn tác = ghi lại giá trị cũ; ô nào đã bị đổi tiếp sau lần lưu đó thì không đụng. Hoàn tác nhầm thì "Làm lại".
// "Xác nhận về bến" không hoàn tác được (FUTA không cho huỷ kết thúc chuyến).
$('btnUndo').onclick = function () { undoList(); };

function undoList(note, cls) {
  ++VIEW_ID;   // như autoPlan: bỏ kết quả đọc nền của màn trước
  msg(note ? note + '\nĐang tải danh sách lần lưu...' : 'Đang tải danh sách lần lưu...');
  return api({ action: 'undo', op: 'list', ekey: getEkey(), fs: getFs() }, 60000).then(function (res) {
    if (!res.list) throw new Error('Server chưa có action "undo". Dán edit.gs + web.gs mới, rồi Deploy lại BẢN MỚI.');
    UD = res; MODE = 'undo';
    renderUndo();
    msg(note || '', cls || 'info');
  }).catch(function (e) {
    if (e.futaLogin) { setFs(null); futaForm(e.message, function () { undoList(note, cls); }); return; }
    msg((note ? note + '\n' : '') + '❌ ' + loiTen(e), 'err');
  });
}

function renderUndo() {
  const L = UD.list, done = L.filter(x => x.done).length;
  $('stats').innerHTML = chipHtml([['Lần lưu', L.length, 'e-n'], ['Hoàn tác được', L.length - done, 'e-warn'], ['Đã hoàn tác', done, 'e-ok']]);
  const q = norm($('q').value);
  let body = '';
  L.forEach(function (x) {
    if (q && norm([x.who, x.kind, x.tuyen, x.ngay, x.xe, x.of].join(' ')).indexOf(q) === -1) return;
    const st = x.done ? '✅ Đã hoàn tác ' + x.done + (x.doneWho ? ' (' + x.doneWho + ')' : '') : x.of ? '↩️ Là lần hoàn tác của: ' + x.of : 'Có thể hoàn tác';
    body += '<tr class="' + (x.done ? 'e-ok' : '') + '"><td>' + esc(x.at) + '<br><small class="muted">hạn ' + esc(x.het || '23:55') + '</small></td><td class="left">' + esc(x.who) + '</td><td class="left">' + esc(x.kind) +
      '</td><td>' + esc(x.tuyen) + '</td><td>' + esc(x.ngay) + '</td><td class="left">' + esc(x.xe) + '</td><td>' + esc(x.nTrip) + ' chuyến · ' + esc(x.nField) + ' ô' +
      '</td><td class="notes">' + esc(st) + '</td><td class="edcell"><button class="edit-btn soft" data-undo-view="' + esc(x.id) + '">👁 Xem</button>' +
      (x.done ? '' : '<button class="edit-btn red" data-undo="' + esc(x.id) + '">' + (x.of ? '↪️ Làm lại' : '↩️ Hoàn tác') + '</button>') + '</td></tr>';
    if (UD.view && UD.view.entry.id === x.id) {
      body += '<tr class="ud-detail"><td colspan="9" class="left"><div class="ud-list">' + UD.view.items.map(function (it) {
        return '<div>• <b>' + esc([it.xe, it.lenh && 'lệnh ' + it.lenh, it.stt && 'chuyến ' + it.stt].filter(Boolean).join(' · ')) + '</b> (' + esc(it.code) + '): ' +
          it.f.map(f => esc(f.label) + ' <span class="ud-now">' + esc(f.now) + '</span> → hoàn tác về <span class="ud-back">' + esc(f.back) + '</span>').join(', ') + '</div>';
      }).join('') + '</div></td></tr>';
    }
  });
  $('out').innerHTML = '<div class="panel-note">Trả lại giá trị trước lần lưu, được tới <b>23:55</b>. Ô đã bị đổi tiếp thì không đụng. Xác nhận về bến không hoàn tác được.</div>' +
    '<table><thead><tr>' + ['Lúc lưu', 'Người lưu', 'Loại', 'Tuyến', 'Ngày', 'Xe', 'Số lượng', 'Trạng thái', ''].map(x => '<th>' + x + '</th>').join('') +
    '</tr></thead><tbody>' + (body || '<tr><td colspan="9">Hôm nay chưa có lần lưu nào</td></tr>') + '</tbody></table>';
}

// 👁 Xem chi tiết 1 lần lưu (bấm lại thì ẩn)
$('out').addEventListener('click', function (ev) {
  const b = ev.target.closest && ev.target.closest('[data-undo-view]');
  if (!b || MODE !== 'undo' || !UD) return;
  const id = b.dataset.undoView;
  if (UD.view && UD.view.entry.id === id) { UD.view = null; renderUndo(); return; }
  api({ action: 'undo', op: 'view', id: id, ekey: getEkey(), fs: getFs() }, 60000).then(function (v) { UD.view = v; renderUndo(); msg('', ''); })
    .catch(function (e) { msg('❌ ' + loiTen(e), 'err'); });
});

// ↩️ Hoàn tác / ↪️ Làm lại (ở màn Hoàn tác hoặc thanh "Lỡ tay?" ngay sau khi lưu)
document.addEventListener('click', function (ev) {
  const b = ev.target.closest && ev.target.closest('[data-undo]');
  if (!b || busy()) return;
  undoRun(b.dataset.undo);
});
function undoRun(id) {
  msg('Đang đọc chi tiết lần lưu...');
  api({ action: 'undo', op: 'view', id: id, ekey: getEkey(), fs: getFs() }, 60000).then(function (v) {
    const e = v.entry;
    if (e.done) { msg('Lần lưu này đã được hoàn tác lúc ' + e.done + (e.doneWho ? ' (' + e.doneWho + ')' : '') + '.', 'err'); return; }
    const lines = v.items.map(it => '• ' + [it.xe, it.lenh && 'lệnh ' + it.lenh, it.stt && 'chuyến ' + it.stt].filter(Boolean).join(' · ') + ' (' + it.code + '): ' +
      it.f.map(f => f.label + ' ' + f.now + ' → ' + f.back).join(', '));
    if (!confirm((e.of ? 'LÀM LẠI (huỷ lần hoàn tác)' : 'HOÀN TÁC') + ': ' + e.kind + ' lúc ' + e.at + ' (' + e.who + ')\nTuyến ' + e.tuyen + ' · ' + e.ngay + (e.xe ? ' · ' + e.xe : '') +
      '\n\nGhi lại giá trị cũ cho ' + v.items.length + ' chuyến:\n\n' + clip(lines, 40).join('\n'))) { msg('Đã huỷ, chưa ghi gì.', 'info'); return; }
    msg('Đang hoàn tác ' + v.items.length + ' chuyến (đọc lại → ghi giá trị cũ → đọc lại kiểm, đừng đóng trang)...');
    return api({ action: 'undo', op: 'run', id: id, ekey: getEkey(), fs: getFs() }, 360000, 0).then(function (r) {
      napBo(['load', 'lvc']); ovNen();
      const bad = r.verifyBad.concat(r.failed, r.skipped);
      const line = (bad.length || r.stopped ? '⚠️ ' : '✅ ') + (e.of ? 'Đã làm lại ' : 'Đã hoàn tác ') + r.restored + '/' + r.total + ' chuyến (' + r.elapsed + 's)' +
        (r.verifyBad.length ? ', KIỂM LỆCH ' + r.verifyBad.length : '') + (r.failed.length ? ', lỗi ghi ' + r.failed.length : '') +
        (r.skipped.length ? ', không khôi phục ' + r.skipped.length : '') + (r.stopped ? ', chưa kịp ' + r.stopped + ' (hết giờ, bấm lại)' : '') +
        (bad.length ? '\n' + bad.join('\n') : '');
      const cls = bad.length || r.stopped ? 'err' : 'ok';
      if (r.redoId) showUndo(r.redoId, e.of ? 'Đã làm lại. Đổi ý?' : 'Đã hoàn tác. Hoàn tác nhầm?', e.of ? '↩️ Hoàn tác lại' : '↪️ Làm lại (ghi lại giá trị vừa bỏ)');
      else hideUndo();
      if (MODE === 'auto' && AU) return autoPlan(line);
      return undoList(line, cls);
    });
  }).catch(function (e) {
    if (e.futaLogin) { setFs(null); futaForm(e.message, function () { undoRun(id); }); return; }
    msg('❌ ' + loiTen(e), 'err');
  });
}

// Thanh "Lỡ tay?" hiện ngay dưới dòng thông báo sau mỗi lần lưu; ẩn khi bấm sang tác vụ khác hoặc bấm ×
function showUndo(id, text, label) {
  if (!id) return;
  $('undoBar').innerHTML = '<span>↩️ ' + esc((text || 'Lỡ tay?') + ' (được tới 23:55)') + '</span><button class="edit-btn red" data-undo="' + esc(id) + '">' + esc(label || '↩️ Hoàn tác lần lưu vừa rồi') +
    '</button><button type="button" class="ub-x" title="Ẩn" aria-label="Ẩn">×</button>';
  $('undoBar').hidden = false;
}
function hideUndo() { $('undoBar').hidden = true; $('undoBar').innerHTML = ''; }
$('undoBar').addEventListener('click', function (ev) { if (ev.target.closest('.ub-x')) hideUndo(); });

// ===== NÚT TÁC VỤ: vòng xoay trên nút đang chạy, ẩn khung tiêu chí / Excel / "Lỡ tay?" khi đổi tác vụ, nhớ tác vụ để "🔄 Lấy mới" =====
let LAST_BTN = null, LAST_RO = null, FRESH_UNTIL = 0, LAST_CHECK = null;
const RO_BTN = { btnOv: 1, btnLoad: 1, btnEbms: 1, btnNv: 1, btnLvc: 1, btnGps: 1 };   // tác vụ chỉ đọc (máy chủ dùng chung kết quả 30–60 giây)
const RO_ACT = { load: 1, ebms: 1, nv: 1, lvc: 1, bangtai: 1, gps: 1 };
document.addEventListener('click', function (e) {
  if (!e.target.closest || busy() || e.target.closest('#box')) return;
  const nb = e.target.closest('.act, .edit-btn.big, [data-undo]');
  if (nb) LAST_BTN = nb;
  const b = e.target.closest('.act');
  if (!b) return;
  if (b.id !== LAST_CHECK) { FIL = filNho(b.id); $('q').value = ''; }   // đổi sang việc kiểm tra khác thì bỏ lọc; chạy lại cùng việc (ngày khác) thì giữ lọc
  LAST_CHECK = b.id;
  if (b.id !== 'btnUndo') hideUndo();
  if (!RO_BTN[b.id]) { $('dataAt').textContent = ''; $('btnFresh').hidden = true; }
  else LAST_RO = b.id;
}, true);
$('btnFresh').onclick = function () {
  if (busy()) return;
  FRESH_UNTIL = Date.now() + 3000; // các lượt gọi trong 3 giây tới bỏ cache (nocache=1)
  if (MODE === 'cum') { cumMo(true); return; }   // cả cụm: mọi lượt đọc của cụm đều bỏ cache
  if (MODE === 'gps' && LAST_RO === 'btnGps') gpsFind();
  else if (MODE === 'bt') btRun();
  else if (LAST_RO && $(LAST_RO)) $(LAST_RO).click();
};

// ===== GOOGLE: lưu ảnh GPS vào Drive / Sheet của chính người dùng (quyền drive.file: chỉ file do web tạo) =====
let GTOK = null, GCLIENT = null, GWAIT = null;
if (GOOGLE_CLIENT_ID) {
  const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; document.head.appendChild(sc);
}
// Gọi NGAY trong lúc bấm nút để trình duyệt không chặn cửa sổ Google. minLeft: token phải còn ít nhất bấy nhiêu phút.
function gToken(minLeft) {
  if (!GOOGLE_CLIENT_ID) return Promise.resolve('');
  if (GTOK && GTOK.exp > Date.now() + minLeft * 60000) return Promise.resolve(GTOK.t);
  if (!(window.google && google.accounts && google.accounts.oauth2)) return Promise.reject(new Error('Đăng nhập Google chưa tải xong, bấm lại sau vài giây'));
  if (!GCLIENT) GCLIENT = google.accounts.oauth2.initTokenClient({
    client_id: GOOGLE_CLIENT_ID, scope: 'https://www.googleapis.com/auth/drive.file',
    callback: function (r) {
      const w = GWAIT; GWAIT = null; if (!w) return;
      if (r.error || !r.access_token) w.reject(new Error('Google từ chối: ' + (r.error_description || r.error || 'không có token')));
      else { GTOK = { t: r.access_token, exp: Date.now() + Number(r.expires_in || 3600) * 1000 }; w.resolve(GTOK.t); }
    },
    error_callback: function (e) {
      const w = GWAIT; GWAIT = null;
      if (w) w.reject(new Error(e && e.type === 'popup_failed_to_open' ? 'Trình duyệt chặn cửa sổ Google, cho phép popup rồi bấm lại' : 'Chưa đăng nhập Google nên chưa lưu được ảnh GPS'));
    }
  });
  return new Promise(function (resolve, reject) { GWAIT = { resolve: resolve, reject: reject }; GCLIENT.requestAccessToken({ prompt: '' }); });
}

// ===== TÀI KHOẢN: đăng nhập / đăng ký / cập nhật FUTA / đổi mật khẩu =====
function setMe(me) {
  ME = me || null;
  const ten = !USER_MODE ? (getWho() || 'Vào web') : ME ? ME.name : 'Đăng nhập';
  $('btnUser').innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-user"/></svg><span>' + esc(ten) + '</span>';
  $('btnUser').title = ten;   // tên dài bị cắt "…" thì rê chuột xem đủ
}
setMe(null);
// ===== GIAO DIỆN SÁNG / TỐI (28/11/2026): theme.js đặt lúc mở trang (theo máy nếu chưa chọn), nút trên thanh đầu trang đổi + nhớ =====
function themeIc() { $('btnTheme').innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-' + (document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon') + '"/></svg>'; }
themeIc();
$('btnTheme').onclick = function () {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('web_theme', t); } catch (e) {}
  themeIc();
};
function showAuth(tab) {
  $('auth').hidden = false;
  $('authX').hidden = !ME;                 // chưa đăng nhập thì không đóng được
  $('authTabs').hidden = tab === 'acc';
  document.querySelectorAll('#auth [data-pane]').forEach(function (el) { el.hidden = el.dataset.pane !== tab; });
  $('authTabs').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
  document.querySelectorAll('#auth .fe, #auth .auth-err').forEach(function (el) { el.textContent = ''; el.classList.remove('ok'); });
  if (tab === 'acc' && ME) {
    $('accInfo').innerHTML = '<b>' + esc(ME.name) + '</b><span>SĐT: ' + esc(ME.phone) + '</span>';
    $('fFuta').hidden = $('fKet').hidden = true;
    const me = ME;
    KET_CU = null; KET_TT = ME.v ? 'cho' : 'chua'; accTk();
    KET_P = !ME.v ? Promise.resolve() : ketMo(getVk(), ME.v).then(function (c) { if (ME === me) { KET_CU = c; KET_TT = 'co'; accTk(); } },
      function () { if (ME === me) { KET_TT = 'khong'; accTk(); } });
    return;   // ô nhập đang ẩn: khỏi đặt con trỏ
  }
  const f = document.querySelector('#auth [data-pane="' + tab + '"] input');
  if (f) setTimeout(function () { f.focus(); }, 50);
}
// ===== TÀI KHOẢN ĐÃ LƯU (03/12/2026): FUTA / EBMS / GPS3 đã có thì hiện "✅ Đã có" + nút Thay đổi, bấm mới mở ô nhập =====
// EBMS + GPS3 nằm chung 1 két: đổi riêng 1 bên thì bên kia lấy lại từ két đang lưu (KET_CU), máy chủ đăng nhập thử bên nào có rồi mới cất.
// Két có thể chỉ có GPS3 (03/12/2026: Chụp GPS chỉ cần GPS3), So sánh EBMS vẫn cần đủ cả hai.
let KET_CU = null, KET_TT = 'chua', KET_P = Promise.resolve();   // KET_TT: cho (đang mở két) / co / chua (chưa lưu) / khong (máy này chưa mở được)
function accTk() {
  const dong = function (ten, u, ghi, nut) {
    return '<div class="acc-row"><span class="acc-ten">' + ten + '</span><span class="acc-tt">' +
      (u ? '<b>' + esc(u) + '</b><i class="acc-co">✅ Đã có</i>' : '<i class="acc-chua">' + ghi + '</i>') + '</span>' +
      (nut ? '<button type="button" class="btn-soft" data-doi="' + nut[0] + '">' + nut[1] + '</button>' : '') + '</div>';
  };
  const c = KET_CU, vk = !!getVk();
  const ket = function (k, ten) {
    if (KET_TT === 'co') return dong(ten, c[k] && c[k].u, 'Chưa có', ['' + k, c[k] && c[k].u ? 'Thay đổi' : 'Thêm']);
    if (KET_TT === 'cho') return dong(ten, '', 'Đang mở két…', null);
    if (KET_TT === 'chua') return dong(ten, '', 'Chưa có', ['' + k, 'Thêm']);
    return dong(ten, '', vk ? 'Đã lưu nhưng máy này chưa mở được' : 'Đã lưu · đăng xuất rồi đăng nhập lại để mở', vk ? ['ket', 'Nhập lại'] : null);
  };
  $('accTk').innerHTML = dong('FUTA', ME && ME.futa, 'Chưa có', ['futa', ME && ME.futa ? 'Thay đổi' : 'Thêm']) +
    ket('eb', 'EBMS') + ket('g3', 'GPS3');
}
/** Mở ô nhập để đổi: futa / eb (chỉ EBMS) / g3 (chỉ GPS3) / ket (cả EBMS + GPS3). Tên tài khoản điền sẵn, chỉ cần gõ mật khẩu. */
function accDoi(k) {
  if (!ME) return;
  $('accOk').textContent = ''; $('accOk').classList.remove('ok');
  const futa = k === 'futa', f = futa ? $('fFuta') : $('fKet');
  $('fFuta').hidden = !futa; $('fKet').hidden = futa;
  f.reset(); f.querySelectorAll('.fe, .auth-err').forEach(function (el) { el.textContent = ''; el.classList.remove('ok'); });
  if (futa) f.elements.futaUser.value = ME.futa || '';
  else {
    if ((k === 'eb' || k === 'g3') && !KET_CU && KET_TT !== 'chua') k = 'ket';   // có két mà máy này chưa mở được: nhập lại cả hai
    f.dataset.nhom = k;
    f.querySelectorAll('[data-nhom]').forEach(function (g) { g.hidden = k !== 'ket' && g.dataset.nhom !== k; });
    const moi = !(KET_CU && KET_CU[k] && KET_CU[k].u);
    $('ketT').textContent = k === 'eb' ? (moi ? '🔐 Thêm tài khoản EBMS' : '🔐 Đổi tài khoản EBMS') : k === 'g3' ? (moi ? '🔐 Thêm tài khoản GPS3' : '🔐 Đổi tài khoản GPS3') : '🔐 Nhập EBMS / GPS3';
    $('ketLuu').textContent = k === 'eb' ? 'Lưu EBMS' : k === 'g3' ? 'Lưu GPS3' : 'Lưu';
    if (KET_CU) { f.elements.ebUser.value = (KET_CU.eb && KET_CU.eb.u) || ''; f.elements.g3User.value = (KET_CU.g3 && KET_CU.g3.u) || ''; }
  }
  setTimeout(function () {
    const o = Array.prototype.filter.call(f.querySelectorAll('input'), function (i) { return !i.closest('[hidden]'); });
    const i = o.filter(function (x) { return !x.value; })[0] || o[0];
    f.scrollIntoView({ block: 'nearest' }); if (i) i.focus();
  }, 50);
}
function accXong(text) {   // lưu xong: gập ô nhập, vẽ lại 3 dòng, báo xanh
  showAuth('acc'); $('accOk').textContent = text; $('accOk').classList.add('ok');
}
/** Đổi riêng EBMS hoặc GPS3: bên không đổi lấy từ két đang lưu. */
function ketGop(v) {
  const n = $('fKet').dataset.nhom, c = KET_CU;
  if (n === 'eb') return Object.assign({}, v, c && c.g3 ? { g3User: c.g3.u, g3Pass: c.g3.p } : { g3User: '', g3Pass: '' });
  if (n === 'g3') return Object.assign({}, v, c && c.eb ? { ebUser: c.eb.u, ebPass: c.eb.p } : { ebUser: '', ebPass: '' });
  return v;
}
$('accTk').addEventListener('click', function (ev) { const b = ev.target.closest('[data-doi]'); if (b) accDoi(b.dataset.doi); });
document.querySelectorAll('#auth [data-huy]').forEach(function (b) {
  b.onclick = function () { const f = b.closest('form'); f.reset(); f.hidden = true; };
});
/** Mở mục Tài khoản ở khung 🔐 EBMS & GPS3, kèm lý do. */
function showKet(why, kind) {
  if (!USER_MODE || !ME) return;
  showAuth('acc');
  KET_P.then(function () {
    accDoi(kind === 'eb' || kind === 'g3' ? kind : 'ket');
    $('fKet').querySelector('.auth-err').textContent = why ? '⚠️ ' + why : '';
  });
}
function authOk(form, text) { const el = form.querySelector('.auth-err'); el.textContent = text; el.classList.add('ok'); }
function hideAuth() { $('auth').hidden = true; }
function okPass(pw) { return /[A-Z]/.test(pw) && (pw.match(/[a-z]/g) || []).length >= 5; }
const PASS_RULE = 'Mật khẩu cần ít nhất 1 chữ viết hoa và 5 chữ thường';

// Gắn xử lý cho 1 form: check() trả lỗi {field, message} hoặc null; send() trả Promise
function authForm(form, busyText, check, send, done) {
  form.onsubmit = function (ev) {
    ev.preventDefault();
    form.querySelectorAll('.fe, .auth-err').forEach(function (el) { el.textContent = ''; el.classList.remove('ok'); });
    const v = {}; form.querySelectorAll('input[name]').forEach(function (i) { v[i.name] = i.value.trim(); });
    const showErr = function (e) {
      const fe = e.field && form.querySelector('.fe[data-for="' + e.field + '"]');
      const el = (fe && !fe.closest('[hidden]') ? fe : null) || form.querySelector('.auth-err');
      el.textContent = '❌ ' + loiTen(e);
    };
    const bad = check(v); if (bad) { showErr(bad); return; }
    const btn = form.querySelector('button[type=submit]'), label = btn.textContent;
    btn.disabled = true; btn.textContent = busyText;
    send(v).then(function (res) { form.reset(); done(res); }).catch(showErr)
      .then(function () { btn.disabled = false; btn.textContent = label; });
  };
}
function onLogin(res) {
  matLuu('web_sid', res.sid); if (res._vk) matLuu('web_vk', res._vk);
  setMe(res.user); hideAuth();
  msg('✅ Xin chào ' + res.user.name, 'ok'); loadRoutes();
  if (getEkey()) tryUnlock(getEkey(), true); // mở lại tính năng sửa lệnh nếu đã nhập mã trước đó
}

authForm($('fLogin'), 'Đang đăng nhập...', function (v) {
  if (!v.phone) return { field: 'phone', message: 'Chưa nhập số điện thoại' };
  if (!v.pass) return { field: 'pass', message: 'Chưa nhập mật khẩu' };
  return null;
}, function (v) {
  return kdf(v.phone, v.pass).then(function (k) {
    return apiPost({ action: 'login', phone: v.phone, pass: k.auth }, 60000).then(function (res) { res._vk = k.key; return res; });
  });
}, onLogin);

authForm($('fReg'), 'Đang kiểm tra tài khoản FUTA...', function (v) {
  if (!/^0\d{9}$/.test(v.phone.replace(/[\s.\-]/g, ''))) return { field: 'phone', message: 'Số điện thoại phải gồm 10 số, bắt đầu bằng 0' };
  if (!v.name) return { field: 'name', message: 'Chưa nhập họ tên' };
  if (!okPass(v.pass)) return { field: 'pass', message: PASS_RULE };
  if (v.pass !== v.pass2) return { field: 'pass2', message: 'Nhập lại mật khẩu không khớp' };
  if (!v.futaUser || !v.futaPass) return { field: 'futa', message: 'Chưa nhập đủ tài khoản và mật khẩu FUTA' };
  if (credTrong(v)) return null;   // 03/12/2026: EBMS + GPS3 không bắt buộc, nhập sau ở 👤 Tài khoản → 🔐 cũng được
  const thieu = credThieu(v);
  if (thieu) thieu.message += ', hoặc bỏ trống cả EBMS lẫn GPS3';
  return thieu;
}, function (v) {
  const cred = credTrong(v) ? null : credTu(v);
  return kdf(v.phone, v.pass).then(function (k) {
    return (cred ? ketKhoa(k.key, cred) : Promise.resolve('')).then(function (ket) {
      const q = { action: 'register', phone: v.phone, name: v.name, pass: k.auth, futaUser: v.futaUser, futaPass: v.futaPass,
        tk2: getEkey() };   // máy chủ USER_MODE = test: đăng ký cần mã mở khoá Điều hành (khoá 2)
      if (cred) { q.v = ket; q.cred = cred; }
      return apiPost(q, 120000);
    }).then(function (res) { res._vk = k.key; return res; });
  });
}, onLogin);

// 🔐 Cập nhật tài khoản EBMS + GPS3 (đổi mật khẩu EBMS / GPS3, hoặc máy chủ báo sai): thử đăng nhập rồi mới cất két
authForm($('fKet'), 'Đang thử đăng nhập...', function (v) {
  const n = $('fKet').dataset.nhom;
  return credThieu(ketGop(v), n === 'eb' || n === 'g3' ? n : '');
}, function (v) {
  if (!getVk()) return Promise.reject(new Error('Máy này chưa có chìa két — đăng xuất rồi đăng nhập lại'));
  const cred = credTu(ketGop(v));
  return ketKhoa(getVk(), cred).then(function (ket) { return apiPost({ action: 'ket', v: ket, cred: cred }, 90000); });
}, function (res) {
  const n = $('fKet').dataset.nhom;
  const c = (res.luu || []).map(function (k) { return k === 'eb' ? 'EBMS' : 'GPS3'; }).join(' + ');
  setMe(res.user); accXong('✅ Đã lưu tài khoản ' + (n === 'eb' ? 'EBMS' : n === 'g3' ? 'GPS3' : c || 'EBMS / GPS3') + ' (đã khoá bằng mật khẩu web của bạn)');
});

authForm($('fFuta'), 'Đang kiểm tra tài khoản FUTA...', function (v) {
  return v.futaUser && v.futaPass ? null : { field: 'futa', message: 'Chưa nhập đủ tài khoản và mật khẩu FUTA' };
}, function (v) { return apiPost({ action: 'futa', futaUser: v.futaUser, futaPass: v.futaPass }, 90000); },
function (res) { setMe(res.user); accXong('✅ Đã cập nhật tài khoản FUTA'); });

authForm($('fPw'), 'Đang đổi...', function (v) {
  if (!v.old) return { field: 'old', message: 'Chưa nhập mật khẩu cũ' };
  if (!okPass(v.pass)) return { field: 'pass', message: PASS_RULE };
  if (v.pass !== v.pass2) return { field: 'pass2', message: 'Nhập lại mật khẩu không khớp' };
  return null;
}, function (v) {
  // chìa két đổi theo mật khẩu: mở két bằng chìa tính từ mật khẩu CŨ, khoá lại bằng chìa MỚI
  return Promise.all([kdf(ME.phone, v.old), kdf(ME.phone, v.pass)]).then(function (k) {
    const lai = ME.v ? ketMo(k[0].key, ME.v).then(function (c) { return ketKhoa(k[1].key, c); }, function () { return ''; }) : Promise.resolve('');
    return lai.then(function (ket) {
      return apiPost({ action: 'doimk', old: k[0].auth, pass: k[1].auth, v: ket }, 60000);
    }).then(function (res) { matLuu('web_vk', k[1].key); return res; });
  });
}, function (res) { if (res.user) setMe(res.user); authOk($('fPw'), '✅ Đã đổi mật khẩu. Các máy khác đã bị đăng xuất.'); });

$('authTabs').onclick = function (ev) { const b = ev.target.closest('button[data-tab]'); if (b) showAuth(b.dataset.tab); };
$('authX').onclick = hideAuth;
$('btnTk2Out').hidden = !USER_MODE || USER_MODE_ALL;   // đang thử tài khoản bằng khoá 2: luôn có đường quay về mã truy cập
$('btnTk2Out').onclick = function () { if (confirm('Thoát chế độ thử tài khoản, quay về dùng mã truy cập?')) tk2Thoat(); };
$('btnLogout').onclick = function () {
  apiPost({ action: 'logout' }, 30000).catch(function () {});
  // thoát luôn FUTA trên máy này: trước còn sót lại, người đăng nhập sau sẽ sửa lệnh bằng FUTA của người trước (ca đang bật trên máy chủ vẫn chạy)
  const fs = getFs(); if (fs) { setFs(null); api({ action: 'futalogout', fs: fs }, 30000, 0).catch(function () {}); }
  matXoa('web_sid'); matXoa('web_vk'); setMe(null);   // giữ mã mở khoá: màn đăng ký cần (tk2)
  xoaMan(); msg('Đã đăng xuất');
  showAuth('login');
};

// ===== KHOÁ NÚT: đang chạy 1 thao tác thì khoá các nút khác (bấm nhiều nút cùng lúc dễ quá tải máy chủ / FUTA) =====
(function () {
  const FREE = { routes: 1, gpsstatus: 1, editauth: 1, con: 1, futame: 1, futalogout: 1 }; // chạy nền (hỏi tiến độ GPS, kiểm tra mã, tải link đo cồn, kiểm phiên FUTA): không khoá
  const BTN = '.act, .edit-btn, .sw, .tab, [data-gps="go"]';   // đang chạy thì không đổi thẻ: kết quả về phải đúng màn của thẻ đó
  let n = 0, timer = null;
  let runBtn = null;
  const mark = function () {
    clearTimeout(timer);
    if (n > 0) {
      document.body.classList.add('is-busy');
      if (!runBtn && LAST_BTN) { runBtn = LAST_BTN; runBtn.classList.add('is-run'); } // vòng xoay trên nút vừa bấm
    } else timer = setTimeout(function () { // giữa 2 bước của 1 thao tác không mở khoá
      document.body.classList.remove('is-busy');
      if (runBtn) { runBtn.classList.remove('is-run'); runBtn = null; }
      LAST_BTN = null;
    }, 200);
  };
  const wrap = function (fn) {
    return function (params) {
      const track = !(params && (FREE[params.action] || params.bg || params._nen)); // bg: hỏi trạng thái chạy nền (Ca 2); _nen: đọc dữ liệu cho các ô
      if (track) { n++; mark(); }
      const args = Array.prototype.slice.call(arguments);
      if (params && params._nen) { args[0] = Object.assign({}, params); delete args[0]._nen; }
      if (params && RO_ACT[params.action] && Date.now() < FRESH_UNTIL) args[0] = Object.assign({}, args[0], { nocache: '1' }); // 🔄 Lấy mới
      return Promise.resolve(fn.apply(this, args)).then(function (res) {
        if (res && res.at && !(params && (params._nen || params.action === 'routes'))) showDataAt(res.at);   // đọc nền: màn nào vẽ thì màn đó tự ghi giờ
        return res;
      }).finally(function () { if (track) { n--; mark(); } });
    };
  };
  api = wrap(api); apiPost = wrap(apiPost);
  // chặn cả bấm chuột lẫn Enter (Enter gọi .click() nên cũng đi qua đây)
  document.addEventListener('click', function (ev) {
    const b = ev.target.closest && ev.target.closest(BTN);
    if (!b || b.hasAttribute('data-rp-act') || !busy()) return; // nút chọn tuyến chỉ đổi lựa chọn trên máy, không khoá
    ev.preventDefault(); ev.stopImmediatePropagation();
  }, true);
})();

// ===== GIỜ DỮ LIỆU: cho biết đang xem dữ liệu lấy lúc nào (máy chủ dùng chung kết quả 30 giây, EBMS 60 giây; "🔄 Lấy mới" để đọc mới) =====
function showDataAt(at) {
  const t = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(at));
  const ago = Math.round((Date.now() - at) / 1000);
  $('dataAt').textContent = t + (ago >= 5 ? ' (' + ago + ' giây trước)' : '');   // chữ "🕒 Dữ liệu lúc" nằm ở style.css (điện thoại chỉ hiện 🕒)
  $('btnFresh').hidden = !LAST_RO;
}

// ===== THÔNG BÁO KHI CHỤP GPS XONG: tiếng "ting" + thông báo góc màn hình (chỉ máy người bấm chụp) =====
function askNotify() { try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* bỏ qua */ } }
function notifyDone(title, body) {
  try { // tiếng ting 2 nốt
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    [880, 1320].forEach(function (f, i) {
      const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + i * 0.18;
      o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      o.start(t0); o.stop(t0 + 0.32);
    });
  } catch (e) { /* không phát được tiếng thì thôi */ }
  try { if (window.Notification && Notification.permission === 'granted') new Notification(title, { body: body }); } catch (e) { /* bỏ qua */ }
}

// ===== Chụp GPS xong: đọc lại Sheet để báo chuyến có ảnh / XE MẤT GPS (bỏ qua, không chụp được) / chuyến lỗi =====
function gpsReport(g, st) {
  const sent = g.sent || { routes: g.list || [], picked: [], codes: '' }, routes = sent.routes, picked = sent.picked;
  const gt = GTOK && GTOK.exp > Date.now() + 60000 ? GTOK.t : '';
  apiPost({ action: 'gps', dry: '1', gtok: gt, routes: JSON.stringify(routes), routeId: routes[0].id, label: routes.map(r => r.code).join('+'), date: g.iso }, 180000).then(function (res) {
    const by = {}; res.trips.forEach(function (t) { by[t.key] = t; });
    // cập nhật lại danh sách (tuyến chụp có thể chỉ là 1 phần các tuyến đang xem)
    const keep = (g.trips || []).filter(t => !routes.some(r => r.code === t.tuyen));
    g.trips = keep.concat(res.trips).sort((a, b) => g.routes.findIndex(r => r.code === a.tuyen) - g.routes.findIndex(r => r.code === b.tuyen));
    const mat = [], err = []; let ok = 0;
    picked.forEach(function (t) {
      const x = by[t.key] || t;
      if (x.matGps) mat.push(x.tuyen + ' ' + x.xe); else if (x.daCo) ok++; else err.push(x.tuyen + ' ' + x.lich + ' ' + x.xe);
      if (x.daCo || x.matGps) g.pick.delete(t.key);
    });
    const text = '🛰 Chụp GPS xong ' + routes.length + ' tuyến (' + sent.codes + ') ' + res.ngay + ': ' + ok + '/' + picked.length + ' chuyến có ảnh' +
      (mat.length ? ' · 📡 Xe mất GPS (bỏ qua): ' + mat.join(', ') : '') + (err.length ? ' · ⚠️ Lỗi, tick chụp lại: ' + err.join(', ') : '');
    msg(text, err.length ? 'err' : 'ok');
    notifyDone(err.length ? '⚠️ Chụp GPS có chuyến lỗi' : '🛰 Chụp GPS xong', 'Tuyến ' + sent.codes + ': ' + ok + ' có ảnh' + (mat.length ? ', mất GPS: ' + mat.length : '') + (err.length ? ', lỗi ' + err.length : ''));
    if (MODE === 'gps' && GP === g) renderGps();
  }).catch(function () { // không đọc lại được Sheet thì báo theo kết quả GitHub như cũ
    msg(st.conclusion === 'success' ? '✅ Chụp GPS xong tuyến ' + sent.codes + '. Mở Google Sheet để xem link ảnh.' : '⚠️ Có chuyến chụp lỗi, mở Google Sheet xem chuyến nào ghi "LỖI" rồi tick chụp lại.', st.conclusion === 'success' ? 'ok' : 'err');
    notifyDone(st.conclusion === 'success' ? '🛰 Chụp GPS xong' : '⚠️ Chụp GPS có chuyến lỗi', 'Tuyến ' + sent.codes);
  });
}

// ===== TỰ BIẾT CÓ BẢN MỚI (28/11/2026) =====
// Trang đang mở không tự lấy code mới. Web tự đọc lại index.html trên GitHub (không qua bộ nhớ đệm) và so số ?v= của các file
// (app.js, style.css, icons.js...) với bản đang chạy. KHÔNG cần sửa tay gì: đổi file nào thì tăng ?v= file đó như vẫn làm.
// Mỗi 5 phút + mỗi lần quay lại tab: khác ->
//   tab đang ẩn + không làm dở việc gì -> tự tải lại; còn lại -> hiện thanh "Có bản mới" để người dùng bấm.
function verKy(html) {   // "app.js=73|icons.js=1|style.css=65|..." từ các thẻ <script src> / <link href> có ?v=
  const o = {}, re = /(?:src|href)\s*=\s*["']([^"'?]+\.(?:js|css))\?v=([\w.-]+)["']/gi;
  let m; while ((m = re.exec(html))) o[m[1].split('/').pop()] = m[2];
  return Object.keys(o).sort().map(function (k) { return k + '=' + o[k]; }).join('|');
}
// đếm LÚC HỎI (không đếm ngay): app.js chạy khi các thẻ <script> phía dưới (lapbt.js) chưa được đọc tới
let WEB_VER = '';
function verNay() {
  if (!WEB_VER) WEB_VER = verKy(Array.prototype.map.call(document.querySelectorAll('script[src],link[href]'), function (el) { return el.outerHTML; }).join('\n'));
  return WEB_VER;
}
let VER_MOI = '';
function verAnToan() {   // tải lại lúc này có làm mất gì không
  return !busy() && $('box').hidden && TAB !== 'bt' && !(typeof GPS_RUN !== 'undefined' && GPS_RUN) &&
    !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.value);
}
function verTaiLai() {
  try { sessionStorage.setItem('ver_reload', VER_MOI); } catch (e) { /* bỏ */ }
  location.reload();
}
function verThanh() {
  let bar = $('verBar');
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'verBar'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>🔄 Web có bản mới. Cập nhật để dùng giao diện và chức năng mới nhất.</span>' +
      '<button type="button" class="edit-btn" id="verOk">Cập nhật</button><button type="button" class="ub-x" id="verX" aria-label="Để sau">×</button>';
    document.body.appendChild(bar);
    $('verOk').onclick = verTaiLai;
    $('verX').onclick = function () { bar.hidden = true; };
  }
  bar.hidden = false;
}
function verHoi() {
  if (!verNay() || location.protocol === 'file:') return;
  fetch(location.pathname + '?ver=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
    const t = verKy(html);
    if (!t || t === WEB_VER) return;   // đọc lỗi / trang lạ / chưa có gì mới
    VER_MOI = t;
    let daThu = '';
    try { daThu = sessionStorage.getItem('ver_reload') || ''; } catch (e) { /* bỏ */ }
    // tab ẩn: tự tải lại (mỗi bản chỉ tự tải 1 lần, lỡ GitHub còn trả trang cũ thì khỏi tải lại mãi)
    if (document.hidden && daThu !== t && verAnToan()) verTaiLai(); else verThanh();
  }).catch(function () { /* mất mạng: lần sau hỏi */ });
}
setInterval(verHoi, 5 * 60 * 1000);
setTimeout(verHoi, 20000);
document.addEventListener('visibilitychange', function () {
  if (!document.hidden) verHoi();
  else if (VER_MOI && verAnToan()) {
    let daThu = ''; try { daThu = sessionStorage.getItem('ver_reload') || ''; } catch (e) { /* bỏ */ }
    if (daThu !== VER_MOI) verTaiLai();
  }
});

// ===== CÀI NHƯ APP (PWA, 03/12/2026) =====
// Điện thoại: Chrome ⋮ -> "Cài đặt ứng dụng" / Safari Chia sẻ -> "Thêm vào MH chính". Bộ chạy ngầm sw.js chỉ lo vỏ web
// (luôn lấy bản mới trên mạng trước, mất mạng mới mở bản đã lưu) — không đụng tới lời gọi Apps Script.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* trình duyệt chặn: web vẫn chạy như cũ */ }); });
}

// ===== KHỞI ĐỘNG (01/01/2027): mở kho mật trên máy xong mới chạy, lúc này mọi biến trong file đã có =====
function khoiDong() {
  syncView(); setTab(tabDau()); futaMe();
  setTimeout(loadRoutes, 0);   // sau openBt của setTab: thẻ Bảng tài chỉ tải 1 lượt
  if (getEkey() && (getSid() || !USER_MODE)) setTimeout(function () { if (getEkey()) tryUnlock(getEkey(), true); }, 800); // mã cũ còn đúng thì tự mở lại
  if (!getFs()) return;
  setTimeout(function () {   // phiên còn dùng được không (đổi mật khẩu FUTA thì hết)
    if (getFs()) api({ action: 'futame', fs: getFs() }, 30000, 0).then(function (r) { if (!r.futa) setFs(null); }).catch(function () {});
  }, 1200);
  setTimeout(function () { ca2Call({}, true); }, 1500);   // đọc trạng thái ca của tài khoản này để hiện dòng nhỏ dưới nút
}
matMo().then(khoiDong);
