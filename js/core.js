/* BRAS TELUR - Sistem Toko
   core.js: alat bantu, database (Firebase atau mode demo), login, hak akses, navigasi. */

/* ================= alat bantu ================= */
var $ = function (id) { return document.getElementById(id); };
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function p2(n) { return String(n).padStart(2, '0'); }
function nz(n) { n = Number(n); return isFinite(n) ? n : 0; }
function r2(n) { return Math.round(nz(n) * 100) / 100; }
function rq(n) { return Math.round(nz(n) * 1e6) / 1e6; } // jumlah stok: lebih teliti (1 liter beras = 0,0332 karung)
function rp(n) { n = Math.round(nz(n)); return (n < 0 ? '-Rp' : 'Rp') + Math.abs(n).toLocaleString('id-ID'); }
function num(n, d) { return nz(n).toLocaleString('id-ID', { maximumFractionDigits: d == null ? 2 : d }); }
function pct(n) { return num(n * 100, 1) + '%'; }
function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function dk(ts) { var d = new Date(ts); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function fdate(ts) { if (!ts) return '-'; var d = new Date(ts); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2); }
function ftime(ts) { var d = new Date(ts); return p2(d.getHours()) + ':' + p2(d.getMinutes()); }
function fdt(ts) { return fdate(ts) + ' ' + ftime(ts); }
function dayStart(ts) { var d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
function fromDk(s) { if (!s) return 0; var a = s.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]).getTime(); }
var DAY = 86400000;
function daysBetween(a, b) { return Math.round((dayStart(b) - dayStart(a)) / DAY); }
function sum(arr, f) { var t = 0; arr.forEach(function (x, i) { t += nz(f ? f(x, i) : x); }); return t; }
function groupBy(arr, f) { var m = {}; arr.forEach(function (x) { var k = f(x); (m[k] = m[k] || []).push(x); }); return m; }
function sortBy(arr, f, desc) { return arr.slice().sort(function (a, b) { var x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1); }); }
function waLink(phone, text) {
  var p = String(phone || '').replace(/\D/g, ''); if (p.indexOf('0') === 0) p = '62' + p.slice(1);
  return 'https://wa.me/' + p + (text ? '?text=' + encodeURIComponent(text) : '');
}
var toastT;
function toast(m, bad) { var t = $('toast'); t.textContent = m; t.className = bad ? 'bad' : ''; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(function () { t.style.display = 'none'; }, bad ? 5000 : 3000); }
function opt(list, val, blank) {
  var h = blank != null ? '<option value="">' + esc(blank) + '</option>' : '';
  list.forEach(function (o) { var v = typeof o === 'object' ? o.v : o, l = typeof o === 'object' ? o.l : o; h += '<option value="' + esc(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(l) + '</option>'; });
  return h;
}
function formData(root) {
  var o = {};
  (typeof root === 'string' ? $(root) : root).querySelectorAll('[name]').forEach(function (el) {
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else if (el.type === 'number') o[el.name] = el.value === '' ? '' : Number(el.value);
    else o[el.name] = el.value.trim();
  });
  return o;
}
function fld(label, inner) { return '<label class="f"><span>' + esc(label) + '</span>' + inner + '</label>'; }
function inp(name, val, type, extra) { return '<input name="' + name + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '"' + (type === 'number' ? ' step="any"' : '') + ' ' + (extra || '') + '>'; }
function empty(t) { return '<div class="empty">' + esc(t) + '</div>'; }
function downloadFile(name, text, type) {
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
  a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function toCSV(rows) { return rows.map(function (r) { return r.map(function (c) { c = c == null ? '' : String(c); return /[",;\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n'); }
function resizeImage(file, max, cb) {
  var fr = new FileReader();
  fr.onload = function () {
    var im = new Image();
    im.onload = function () {
      var s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', 0.75));
    };
    im.src = fr.result;
  };
  fr.readAsDataURL(file);
}

/* ================= database =================
   Satu antarmuka untuk dua tempat penyimpanan:
   - "firebase": Firestore, data sama di semua HP/laptop.
   - "local"   : mode demo, data di browser ini saja.
   Semua perubahan dikirim lewat DB.commit(ops) sekaligus, supaya satu transaksi
   (misal penjualan) memperbarui stok, kas, pelanggan, dan laporan bersamaan. */
var DB = {
  mode: 'local', cache: {}, fs: null, unsubs: [], since: 0,
  COLS: ['settings', 'users', 'products', 'batches', 'accounts', 'suppliers', 'customers', 'employees', 'promos', 'content', 'tasks', 'sops', 'kasbon', 'purchases',
    'sales', 'moves', 'cash', 'returns', 'repacks', 'perf', 'checks', 'shifts', 'antar', 'audit'],
  DATED: ['sales', 'moves', 'cash', 'returns', 'repacks', 'perf', 'checks', 'shifts', 'antar', 'audit'],
  inc: function (n) { return { __inc: nz(n) }; },
  all: function (c) { var m = DB.cache[c] || {}; return Object.keys(m).map(function (k) { return m[k]; }); },
  get: function (c, id) { return id && DB.cache[c] ? DB.cache[c][id] || null : null; },
  onChange: null
};
DB.COLS.forEach(function (c) { DB.cache[c] = {}; });

DB.apply = function (op) { // terapkan ke cache memori
  var m = DB.cache[op.c] || (DB.cache[op.c] = {});
  if (op.t === 'del') { delete m[op.id]; return; }
  var cur = op.t === 'set' ? {} : Object.assign({}, m[op.id] || {});
  Object.keys(op.d).forEach(function (k) {
    var v = op.d[k];
    if (v && typeof v === 'object' && '__inc' in v) cur[k] = r2(nz(cur[k]) + v.__inc);
    else cur[k] = v;
  });
  cur.id = op.id; m[op.id] = cur;
};
// terapkan op di dalam transaksi Firestore (dipakai untuk pencairan QRIS supaya tidak dobel antar perangkat)
DB.txApply = function (tx, op) {
  var FV = firebase.firestore.FieldValue, ref = DB.fs.collection(op.c).doc(op.id);
  if (op.t === 'del') return tx.delete(ref);
  var d = {};
  Object.keys(op.d).forEach(function (k) { var v = op.d[k]; d[k] = v && typeof v === 'object' && '__inc' in v ? FV.increment(v.__inc) : JSON.parse(JSON.stringify(v === undefined ? null : v)); });
  if (op.t === 'set') tx.set(ref, d); else if (op.t === 'rep') tx.update(ref, d); else tx.set(ref, d, { merge: true });
};
DB.commit = function (ops) {
  if (!ops.length) return Promise.resolve();
  if (DB.mode === 'local') {
    ops.forEach(DB.apply); DB.saveLocal(); DB.changed();
    return Promise.resolve();
  }
  // Firestore menolak nilai undefined di mana pun (termasuk di dalam array/objek): ganti dengan null
  function fsClean(v) {
    if (v === undefined) return null;
    if (Array.isArray(v)) return v.map(fsClean);
    if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) { var o = {}; Object.keys(v).forEach(function (k) { o[k] = fsClean(v[k]); }); return o; }
    return v;
  }
  var fs = DB.fs, FV = firebase.firestore.FieldValue, chunks = [];
  for (var i = 0; i < ops.length; i += 450) chunks.push(ops.slice(i, i + 450));
  var ps = chunks.map(function (ch) {
    var b = fs.batch();
    ch.forEach(function (op) {
      var ref = fs.collection(op.c).doc(op.id);
      if (op.t === 'del') { b.delete(ref); return; }
      var d = {};
      Object.keys(op.d).forEach(function (k) {
        var v = op.d[k];
        d[k] = v && typeof v === 'object' && '__inc' in v ? FV.increment(v.__inc) : fsClean(v);
      });
      if (op.t === 'set') b.set(ref, d);
      else if (op.t === 'rep') b.update(ref, d); // ganti isi field seluruhnya (untuk map yang ada kunci terhapus)
      else b.set(ref, d, { merge: true });
    });
    return b.commit();
  });
  var all = Promise.all(ps);
  // Saat offline, Firestore menyimpan dulu di HP dan mengirim nanti. Jangan biarkan kasir menunggu.
  return Promise.race([all, new Promise(function (res) { setTimeout(function () { res('pending'); }, 2500); })]).then(function (r) {
    if (r === 'pending') toast('Tersimpan di perangkat. Akan dikirim saat internet tersambung.');
  });
};
DB.set = function (c, id, d) { return DB.commit([{ t: 'set', c: c, id: id, d: d }]); };
DB.upd = function (c, id, d) { return DB.commit([{ t: 'upd', c: c, id: id, d: d }]); };
DB.del = function (c, id) { return DB.commit([{ t: 'del', c: c, id: id }]); };

var chT;
DB.changed = function () { clearTimeout(chT); chT = setTimeout(function () { if (DB.onChange) DB.onChange(); }, 120); };

DB.LKEY = 'bt_toko_demo_v2';
DB.loadLocal = function () {
  try { var o = JSON.parse(localStorage.getItem(DB.LKEY) || 'null'); if (o) DB.COLS.forEach(function (c) { DB.cache[c] = o[c] || {}; }); return !!o; }
  catch (e) { return false; }
};
var saveT;
DB.saveLocal = function () {
  clearTimeout(saveT);
  saveT = setTimeout(function () {
    try { localStorage.setItem(DB.LKEY, JSON.stringify(DB.cache)); }
    catch (e) { toast('Penyimpanan browser penuh. Hapus foto produk atau pakai Firebase.', true); }
  }, 200);
};

DB.listen = function () {
  var fs = DB.fs, loaded = 0, total = 0;
  DB.since = Date.now() - nz(S().historyDays || 400) * DAY;
  return new Promise(function (resolve) {
    function sub(q, c, key) {
      total++;
      var done = false;
      DB.unsubs.push(q.onSnapshot(function (snap) {
        snap.docChanges().forEach(function (ch) {
          if (ch.type === 'removed') {
            // dari daftar "piutang terbuka": hapus dari memori hanya kalau transaksinya juga di luar rentang tanggal yang dimuat
            var old = DB.cache[c][ch.doc.id];
            if (!key || (old && nz(old.date) < DB.since)) delete DB.cache[c][ch.doc.id];
          }
          else { var d = ch.doc.data(); d.id = ch.doc.id; DB.cache[c][ch.doc.id] = d; }
        });
        if (!done) { done = true; loaded++; if (loaded === total) resolve(); }
        DB.changed();
      }, function (e) {
        console.warn(c, e);
        if (!done) { done = true; loaded++; if (loaded === total) resolve(); }
        if (e.code === 'permission-denied') $('banner').textContent = 'Akses data "' + c + '" ditolak. Periksa aturan Firestore (firestore.rules).';
      }));
    }
    DB.COLS.forEach(function (c) {
      if (c === 'users' && !ME.isOwner) { // karyawan hanya membaca data dirinya
        total++; var once = false;
        DB.unsubs.push(fs.collection('users').doc(ME.email).onSnapshot(function (d) {
          if (d.exists) { var x = d.data(); x.id = d.id; DB.cache.users[d.id] = x; } else delete DB.cache.users[ME.email];
          if (!once) { once = true; loaded++; if (loaded === total) resolve(); }
          DB.changed();
        }, function () { if (!once) { once = true; loaded++; if (loaded === total) resolve(); } }));
        return;
      }
      if (c === 'batches') sub(fs.collection(c).where('rem', '>', 0), c); // hanya lot yang masih ada stoknya
      else if (c === 'kasbon' && !isBoss()) sub(fs.collection(c).where('email', '==', ME.email), c); // karyawan hanya melihat kasbonnya sendiri
      else if (DB.DATED.indexOf(c) >= 0) sub(fs.collection(c).where('date', '>=', DB.since), c);
      else sub(fs.collection(c), c);
    });
    // penjualan lama yang masih punya piutang tetap dimuat
    sub(fs.collection('sales').where('due', '>', 0), 'sales', 'open');
  });
};

/* ================= pengaturan ================= */
var MODULES = [
  { id: 'dashboard', l: 'Dashboard' }, { id: 'pos', l: 'Kasir (POS)' }, { id: 'products', l: 'Produk' }, { id: 'inventory', l: 'Persediaan' },
  { id: 'purchases', l: 'Pembelian & Supplier' }, { id: 'finance', l: 'Keuangan' }, { id: 'customers', l: 'Pelanggan' }, { id: 'resellers', l: 'Reseller & Dropship' },
  { id: 'terima', l: 'Barang masuk (input cepat)' }, { id: 'kemas', l: 'Kemas ulang / sortir' }, { id: 'marketing', l: 'Pemasaran' }, { id: 'team', l: 'Karyawan' }, { id: 'control', l: 'Kontrol tugas' }, { id: 'kasbon', l: 'Kasbon' }, { id: 'setor', l: 'Setor tunai (petugas)' }, { id: 'cekstok', l: 'Cek stok & rencana pesan' }, { id: 'antar', l: 'Pengantaran' }, { id: 'mytasks', l: 'Tugas saya' }, { id: 'sop', l: 'SOP & alur kerja' }, { id: 'ops', l: 'Operasional' },
  { id: 'reports', l: 'Laporan' }, { id: 'settings', l: 'Pengaturan' }
];
/* Tiga tingkat pengguna:
   - Owner   : semua menu, di HP/tablet/laptop.
   - Manager : dashboard lengkap & menu yang diizinkan owner, di HP/tablet/laptop.
   - Karyawan: tampilan sederhana khusus kasir (POS), tugas, SOP, dan checklist. */
var ROLE_NAMES = { owner: 'Owner', manager: 'Manager', karyawan: 'Karyawan' };
function normRole(r) { return r === 'owner' ? 'owner' : (r === 'manager' || r === 'admin' || r === 'keuangan') ? 'manager' : r ? 'karyawan' : ''; }
var DEFAULT_SETTINGS = { orderTpl: 'Assalamualaikum {nama}, {toko} ingin memesan{no}:\n{daftar}\n\nMohon info ketersediaan & total harganya. Terima kasih 🙏',
  storeName: window.NAMA_TOKO || 'BRAS TELUR', address: '', phone: '', receiptFooter: 'Terima kasih sudah berbelanja 🙏',
  taxRate: 0, taxName: 'PPN',
  prefix: { sale: 'PJ', purchase: 'PB', po: 'PO', ret: 'RT', repack: 'KM' },
  units: ['pcs', 'butir', '½ rak', 'rak', 'gram', 'kg', 'karung', 'ons', 'ml', 'liter', 'pack', 'dus', 'botol', 'toples', 'box'],
  categories: ['Telur', 'Beras', 'Kurma', 'Sembako', 'Lainnya'],
  ageDays: {},
  channels: ['Toko', 'WhatsApp', 'Instagram', 'Shopee', 'TikTok', 'Reseller', 'Dropship'],
  custCats: ['Retail', 'Grosir', 'Reseller', 'Dropshipper', 'Pelanggan Tetap'],
  resellerLevels: [{ n: 'Bronze', rate: 2 }, { n: 'Silver', rate: 3 }, { n: 'Gold', rate: 5 }],
  expenseCats: ['Gaji', 'Sewa', 'Listrik & Air', 'Internet & Pulsa', 'Transport', 'Iklan', 'Kemasan', 'Perawatan', 'Komisi', 'Lain-lain'],
  branches: ['Pusat'],
  payMap: { tunai: '', transfer: '', qris: '' },
  pointPer: 10000, pointValue: 0,
  repeatDays: 30, historyDays: 400, dueWarnDays: 7, expWarnDays: 30,
  sheetsUrl: '', sheetsToken: '', sheetsAuto: false, absensiUrl: '',
  ownerWa: '', printWidth: '58', qrisFee: 0.3, staffStockQty: true,
  taskTemplates: [{ t: 'Kebersihan toko (lantai, etalase, rak)', photo: true, repeat: 'harian' }, { t: 'Stock opname telur', kind: 'opname' }, { t: 'Stock opname semua barang', kind: 'opname' },
    { t: 'Cek kualitas telur (retak/busuk)', photo: true }, { t: 'Rapikan gudang', photo: true }, { t: 'Buang sampah & bersihkan area depan', repeat: 'harian' }],
  kasbonMax: 0,
  staffCekStok: true,
  kkOn: false, kkFrom: 0, kkMeta: null, kkDef: null,
  arCashBasis: true,
  roles: {
    manager: { mods: MODULES.map(function (m) { return m.id; }).filter(function (x) { return x !== 'settings'; }), cost: true, price: true },
    karyawan: { mods: ['pos', 'terima', 'kemas', 'antar', 'mytasks', 'sop', 'ops', 'kasbon', 'cekstok'], cost: false, price: false }
  },
  checklists: {
    buka: ['Buka rolling door & nyalakan lampu', 'Cek uang modal di laci', 'Bersihkan lantai & etalase', 'Cek stok etalase', 'Nyalakan HP/laptop kasir'],
    tutup: ['Hitung uang laci', 'Setor kelebihan uang ke rekening', 'Rapikan barang', 'Matikan listrik yang tidak perlu', 'Kunci pintu'],
    kebersihan: ['Lantai bersih', 'Rak & etalase bersih', 'Tempat sampah dikosongkan', 'Area gudang rapi'],
    kualitas: ['Cek telur retak/busuk', 'Cek kurma berjamur/kering', 'Cek beras berkutu', 'Cek tanggal kedaluwarsa']
  }
};
function S() {
  var s = DB.get('settings', 'main') || {}, o = {};
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) { o[k] = s[k] != null ? s[k] : DEFAULT_SETTINGS[k]; });
  o.prefix = Object.assign({}, DEFAULT_SETTINGS.prefix, s.prefix || {});
  o.payMap = Object.assign({}, DEFAULT_SETTINGS.payMap, s.payMap || {});
  o.roles = { manager: Object.assign({}, DEFAULT_SETTINGS.roles.manager, (s.roles || {}).manager || {}), karyawan: Object.assign({}, DEFAULT_SETTINGS.roles.karyawan, (s.roles || {}).karyawan || {}) };
  o.checklists = Object.assign({}, DEFAULT_SETTINGS.checklists, s.checklists || {});
  return o;
}
function branch() { var b = localStorage.getItem('bt_branch'), list = S().branches; return list.indexOf(b) >= 0 ? b : list[0]; }

/* ================= pengguna & hak akses ================= */
var ME = { email: '', name: '', role: '', isOwner: false };
function isStaffMode() { return ME.role === 'karyawan'; }
function isBoss() { return ME.role === 'owner' || ME.role === 'manager'; }
function can(mod) {
  if (ME.role === 'owner' || mod === 'panduan') return true;
  if (mod === 'settings') return false;
  if (mod === 'setor') return typeof canAtm === 'function' && (canAtm() || canRecv());
  if (mod === 'cekstok') return ME.role === 'manager' || S().staffCekStok !== false;
  var r = S().roles[ME.role]; return !!(r && r.mods.indexOf(mod) >= 0);
}
function canCost() { return ME.role === 'owner' || !!(S().roles[ME.role] || {}).cost; }
function canPrice() { return ME.role === 'owner' || !!(S().roles[ME.role] || {}).price; }

/* ================= tampilan: navigasi, modal, aksi ================= */
var PAGES = {}, ACT = {}, CUR = { page: '', q: {} };
var NAV = [
  { g: 'Utama', items: ['dashboard', 'pos'] },
  { g: 'Panduan', items: ['panduan'] },
  { g: 'Barang', items: ['products', 'inventory', 'cekstok', 'kemas', 'purchases', 'terima'] },
  { g: 'Uang', items: ['finance', 'setor', 'reports'] },
  { g: 'Orang', items: ['customers', 'resellers', 'marketing', 'team', 'control', 'kasbon'] },
  { g: 'Toko', items: ['ops', 'antar', 'mytasks', 'sop', 'settings'] }
];
function page(id, def) { PAGES[id] = def; }
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
function parseHash() {
  var h = location.hash.replace(/^#\/?/, ''), i = h.indexOf('?'), q = {};
  var p = i >= 0 ? h.slice(0, i) : h;
  if (i >= 0) h.slice(i + 1).split('&').forEach(function (kv) { var a = kv.split('='); if (a[0]) q[decodeURIComponent(a[0])] = decodeURIComponent(a[1] || ''); });
  return { page: p || 'dashboard', q: q };
}
function link(p, q) { var s = '#/' + p, k = Object.keys(q || {}).filter(function (x) { return q[x] !== '' && q[x] != null; }); if (k.length) s += '?' + k.map(function (x) { return encodeURIComponent(x) + '=' + encodeURIComponent(q[x]); }).join('&'); return s; }
function tabs(p, cur, list, q) {
  return '<div class="tabs">' + list.map(function (t) { return '<a href="' + link(p, Object.assign({}, q || {}, { tab: t[0] })) + '" class="' + (cur === t[0] ? 'on' : '') + '">' + esc(t[1]) + '</a>'; }).join('') + '</div>';
}

function renderNav() {
  var badges = typeof navBadges === 'function' ? navBadges() : {};
  document.body.classList.toggle('staff', isStaffMode());
  // karyawan: menu ringkas di atas (tanpa panel samping), cocok untuk HP & tablet kasir
  $('staffNav').innerHTML = isStaffMode() ? MODULES.filter(function (m) { return PAGES[m.id] && can(m.id); }).map(function (m) {
    return '<a href="#/' + m.id + '" class="' + (CUR.page === m.id ? 'on' : '') + '"><i>' + PAGES[m.id].icon + '</i><span>' + esc(PAGES[m.id].short || PAGES[m.id].title) + '</span>' + (badges[m.id] ? '<b class="n">' + badges[m.id] + '</b>' : '') + '</a>';
  }).join('') : '';
  $('nav').innerHTML = NAV.map(function (g) {
    var items = g.items.filter(function (id) { return PAGES[id] && can(id); });
    if (!items.length) return '';
    return '<div class="grp">' + g.g + '</div>' + items.map(function (id) {
      if (id === 'panduan' && typeof navGuide === 'function') return navGuide();
      return '<a href="#/' + id + '" class="' + (CUR.page === id ? 'on' : '') + '"><span>' + PAGES[id].icon + '</span><span>' + esc(PAGES[id].title) + '</span>' + (badges[id] ? '<span class="n">' + badges[id] + '</span>' : '') + '</a>';
    }).join('');
  }).join('');
  $('storeName').textContent = S().storeName;
  $('staffWho').innerHTML = isStaffMode() ? '<span class="mu">' + esc(ME.name || ME.email) + '</span>' + (DB.mode === 'local' ? ' <button class="btn o sm" data-act="demoRole" data-r="owner">Kembali jadi Owner</button>' : ' <button class="btn o sm" data-act="logout">Keluar</button>') : '';
  $('who').innerHTML = '<b>' + esc(ME.name || ME.email) + '</b>' + esc(ROLE_NAMES[ME.role] || ME.role) + (S().branches.length > 1 ? ' · ' + esc(branch()) : '') +
    (DB.mode === 'local' ? '<div class="tag warn" style="margin-top:4px">MODE DEMO</div>' : '<br><button class="btn o sm" data-act="logout">Keluar</button>');
}
function render() {
  var h = parseHash();
  if (!PAGES[h.page] || (isStaffMode() && h.page === 'dashboard' && !location.hash.replace(/^#\/?/, ''))) h.page = isStaffMode() ? 'pos' : 'dashboard';
  if (!can(h.page)) h.page = MODULES.map(function (m) { return m.id; }).filter(can)[0] || '';
  CUR = h;
  var P = PAGES[h.page];
  $('shell').classList.remove('nav');
  if (!P) { $('app').innerHTML = '<div class="card">Akun Anda belum diberi akses menu apa pun. Hubungi owner.</div>'; renderNav(); return; }
  $('title').textContent = P.title;
  document.title = P.title + ' - ' + S().storeName;
  var sy = window.scrollY;
  try { $('app').innerHTML = P.render(h.q); var ta = document.querySelector('#app .tabs a.on'); if (ta && ta.parentNode.scrollWidth > ta.parentNode.clientWidth) ta.parentNode.scrollLeft = Math.max(0, ta.offsetLeft - 24); }
  catch (e) { console.error(e); $('app').innerHTML = '<div class="alert bad">Terjadi kesalahan saat menampilkan halaman: ' + esc(e.message) + '</div>'; }
  $('topRight').innerHTML = (P.top ? P.top(h.q) : '') + (h.page !== 'panduan' ? ' <a class="btn o sm" title="Panduan halaman ini" href="' + link('panduan', { pg: h.page }) + '">❓</a>' : '');
  if (P.after) P.after(h.q);
  if (CUR._same) window.scrollTo(0, sy);
  renderNav();
}
var dirty = false;
function rerender() { // dipanggil saat data berubah (dari perangkat lain atau setelah simpan)
  var a = document.activeElement;
  var typing = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && $('app').contains(a) && a.type !== 'checkbox';
  if (!$('modal').hidden || typing) { dirty = true; renderNav(); return; }
  dirty = false; CUR._same = true; render(); CUR._same = false;
}
document.addEventListener('focusout', function () { setTimeout(function () { if (dirty) rerender(); }, 300); });

function modal(title, html, wide) {
  $('mTitle').textContent = title; $('mBody').innerHTML = html;
  $('modal').querySelector('.mbox').className = 'mbox' + (wide ? ' wide' : '');
  $('modal').hidden = false;
  var f = $('mBody').querySelector('input:not([type=hidden]):not([readonly]),select,textarea'); if (f && window.innerWidth > 820) f.focus();
}
function closeModal() { $('modal').hidden = true; $('mBody').innerHTML = ''; if (dirty) rerender(); }
ACT.closeModal = closeModal;
$('modal').addEventListener('mousedown', function (e) { if (e.target === $('modal')) closeModal(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('modal').hidden) closeModal(); });
function confirmBox(text, yes, cb) {
  modal('Konfirmasi', '<p>' + text + '</p><div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn r" id="cfYes">' + esc(yes || 'Ya') + '</button></div>');
  $('cfYes').onclick = function () { closeModal(); cb(); };
}

function handle(ev, attr) {
  var el = ev.target.closest('[' + attr + ']'); if (!el) return;
  var name = el.getAttribute(attr), fn = ACT[name];
  if (!fn) return;
  if (attr === 'data-act' && (el.tagName === 'A' || el.tagName === 'BUTTON')) ev.preventDefault();
  try { fn(el, ev); } catch (e) { console.error(e); toast('Gagal: ' + e.message, true); }
}
document.addEventListener('click', function (e) { handle(e, 'data-act'); });
document.addEventListener('change', function (e) { handle(e, 'data-ch'); });
document.addEventListener('input', function (e) { handle(e, 'data-in'); });
document.addEventListener('keydown', function (e) { if (e.key === 'Enter') handle(e, 'data-enter'); });
// kolom cari di HP: kalau keyboard ditutup tanpa Enter, tetap jalankan pencarian (kecuali kasir/barcode)
document.addEventListener('change', function (e) { var el = e.target; if (el.tagName === 'INPUT' && el.dataset.enter && el.dataset.enter !== 'posEnter' && !el.dataset.ch) handle(e, 'data-enter'); });
$('menuBtn').onclick = function () { $('shell').classList.add('nav'); };
$('scrim').onclick = function () { $('shell').classList.remove('nav'); };
window.addEventListener('hashchange', render);

/* pilihan periode laporan */
function period(q) {
  var now = Date.now(), t0 = dayStart(now), d = new Date(t0), p = q.p || 'month', from, to = t0 + DAY;
  if (p === 'today') from = t0;
  else if (p === 'yesterday') { from = t0 - DAY; to = t0; }
  else if (p === '7d') from = t0 - 6 * DAY;
  else if (p === 'week') from = t0 - ((d.getDay() + 6) % 7) * DAY;
  else if (p === 'lastweek') { to = t0 - ((d.getDay() + 6) % 7) * DAY; from = to - 7 * DAY; }
  else if (p === '30d') from = t0 - 29 * DAY;
  else if (p === 'lastmonth') { from = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(); to = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); }
  else if (p === 'year') from = new Date(d.getFullYear(), 0, 1).getTime();
  else if (p === 'lastyear') { from = new Date(d.getFullYear() - 1, 0, 1).getTime(); to = new Date(d.getFullYear(), 0, 1).getTime(); }
  else if (p === 'all') { from = t0; (DB.all('sales') || []).forEach(function (s) { if (s.date < from) from = dayStart(s.date); }); }
  else if (p === 'custom') { from = fromDk(q.from) || t0; to = (fromDk(q.to) || t0) + DAY; }
  else { p = 'month'; from = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); }
  return { p: p, from: from, to: to, label: fdate(from) + ' – ' + fdate(to - 1) };
}
function periodBar(pg, q) {
  var pr = period(q);
  var ps = [['today', 'Hari ini'], ['yesterday', 'Kemarin'], ['week', 'Minggu ini'], ['lastweek', 'Minggu lalu'], ['7d', '7 hari'], ['30d', '30 hari'], ['month', 'Bulan ini'], ['lastmonth', 'Bulan lalu'], ['year', 'Tahun ini'], ['lastyear', 'Tahun lalu'], ['all', 'Semua waktu'], ['custom', 'Rentang tanggal']];
  return '<div class="row pbar" style="margin-bottom:12px"><select data-ch="periodSel" data-pg="' + pg + '" style="width:auto">' + opt(ps.map(function (x) { return { v: x[0], l: x[1] }; }), pr.p) + '</select>' +
    '<span class="row" style="gap:6px;flex-wrap:nowrap"><input type="date" id="pFrom" data-ch="periodDate" data-pg="' + pg + '" value="' + dk(pr.from) + '" max="' + dk(Date.now()) + '" style="width:auto" aria-label="Dari tanggal"><span class="mu">s/d</span>' +
    '<input type="date" id="pTo" data-ch="periodDate" data-pg="' + pg + '" value="' + dk(pr.to - 1) + '" style="width:auto" aria-label="Sampai tanggal"></span>' +
    '<span class="mu">' + Math.round((pr.to - pr.from) / DAY) + ' hari</span></div>';
}
ACT.periodDate = function (el) {
  var a = $('pFrom').value, b = $('pTo').value; if (!a || !b) return;
  if (a > b) { var t = a; a = b; b = t; }
  go(link(el.dataset.pg, Object.assign({}, CUR.q, { p: 'custom', from: a, to: b })));
};
ACT.periodSel = function (el) { go(link(el.dataset.pg, Object.assign({}, CUR.q, { p: el.value }, el.value === 'custom' ? { from: $('pFrom').value, to: $('pTo').value } : {}))); };
ACT.periodGo = function (el) { go(link(el.dataset.pg, Object.assign({}, CUR.q, { p: 'custom', from: $('pFrom').value, to: $('pTo').value }))); };
function inPeriod(ts, pr) { return ts >= pr.from && ts < pr.to; }
