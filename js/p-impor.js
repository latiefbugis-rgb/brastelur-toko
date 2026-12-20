/* p-impor.js: impor penjualan lama dari spreadsheet (Excel / CSV / tempel dari Google Sheets).
   Penjualan dicatat sebagai "data lama": masuk laporan omzet, laba & produk terlaris pada tanggal aslinya,
   tanpa mengubah stok dan saldo hari ini (stok awal & saldo awal sudah mencerminkan kondisi sekarang). */
var IJ = null;
var IJ_KEY = {
  date: /^(tgl|tanggal|date|hari|waktu)/,
  nota: /(nota|invoice|faktur|struk|no\.?\s*(transaksi|trx)|^trx|^id transaksi)/,
  cost: /(modal|hpp|harga\s*beli|^hb$|^cost)/,
  price: /(harga\s*jual|harga\s*satuan|^harga$|^hj$|^price|harga\/)/,
  total: /(total|sub\s*total|omzet|omset|nilai|penjualan|^jumlah\s*(rp|harga|uang))/,
  qty: /(^qty|kuantitas|^jumlah|^jml|banyak|terjual|^laku|^pcs$|^volume)/,
  unit: /(satuan|^unit|^uom)/,
  cat: /(kategori|category|^jenis|^kelompok)/,
  name: /(nama|produk|barang|item|product|^menu)/,
  pay: /(metode|pembayaran|bayar|payment|^via\s*bayar)/,
  cust: /(pelanggan|customer|pembeli|konsumen)/,
  channel: /(kanal|channel|sumber|platform)/
};
var IJ_FIELDS = [['date', 'Tanggal'], ['name', 'Nama produk'], ['qty', 'Jumlah terjual'], ['price', 'Harga jual (per satuan)'], ['cost', 'Modal (per satuan)'], ['total', 'Total (Rp)'],
  ['cat', 'Kategori'], ['unit', 'Satuan'], ['nota', 'No. nota'], ['pay', 'Metode bayar'], ['cust', 'Pelanggan'], ['channel', 'Kanal']];
function ijNorm(s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' '); }
function ijHeader(table) {
  var best = { hi: -1, map: null, n: 0 };
  for (var i = 0; i < Math.min(12, table.length); i++) {
    var map = {}, n = 0;
    (table[i] || []).forEach(function (c, j) {
      var h = ijNorm(c); if (!h || h.length > 40) return;
      for (var k in IJ_KEY) { if (map[k] == null && IJ_KEY[k].test(h)) { map[k] = j; n++; break; } }
    });
    if (map.name != null && n > best.n) best = { hi: i, map: map, n: n };
  }
  if (best.hi < 0) return null;
  var hdr = (table[best.hi] || []).map(function (c) { return String(c == null ? '' : c).trim(); });
  return { hi: best.hi, hdr: hdr, map: best.map };
}
// nama sheet sebagai tanggal: "1", "Tgl 2", "03-12", "4 Des", "2026-12-05"
function ijSheetDate(name) {
  var s = ijNorm(name).replace(/^(tgl|tanggal|hari)\.?\s*/, ''), m = /^(\d{1,2})$/.exec(s);
  if (m) { var ym = (IJ && IJ.month) || dk(Date.now()).slice(0, 7), y = +ym.slice(0, 4), mo = +ym.slice(5, 7), d = +m[1]; if (d >= 1 && d <= 31) return new Date(y, mo - 1, d, 12).getTime(); return 0; }
  return mtDate(s);
}
function ijPay(v) {
  var s = ijNorm(v); if (!s) return 'tunai';
  if (/qris|qr\b/.test(s)) return 'qris';
  if (/tempo|hutang|utang|piutang|belum|kasbon|bon\b/.test(s)) return 'tempo';
  if (/tf|trf|transfer|bank|bca|bri|mandiri|bni|bsi|rek/.test(s)) return 'transfer';
  return 'tunai';
}
function ijSetTables(tables, label) {
  tables = tables.filter(function (t) { return t.rows && t.rows.length; });
  var sheets = [];
  tables.forEach(function (t) { var h = ijHeader(t.rows); if (h) sheets.push({ name: t.name, rows: t.rows, hi: h.hi, hdr: h.hdr, auto: h.map, on: true, sd: ijSheetDate(t.name) }); });
  if (!sheets.length) { toast('Tidak menemukan kolom nama produk. Pastikan baris judul kolom ikut (misal: Tanggal, Nama, Qty, Harga, Modal).', true); return; }
  var first = sheets[0], lab = {};
  Object.keys(first.auto).forEach(function (k) { lab[k] = ijNorm(first.hdr[first.auto[k]]); });
  IJ = { label: label, month: (IJ && IJ.month) || dk(Date.now()).slice(0, 7), sheets: sheets, lab: lab, group: first.auto.nota != null ? 'nota' : 'hari', match: {}, cat: {}, upCost: {}, def: '' };
  ijParse();
  render();
}
function ijMapOf(sh) { // kolom per sheet: cari judul kolom yang sama dengan pilihan; kalau tidak ada, pakai tebakan sheet itu
  var map = {}, hn = sh.hdr.map(ijNorm);
  IJ_FIELDS.forEach(function (f) {
    var k = f[0], lab = IJ.lab[k], j = -1;
    if (lab === '') return;
    if (lab) j = hn.indexOf(lab);
    if (j < 0 && sh.auto[k] != null) j = sh.auto[k];
    if (j >= 0) map[k] = j;
  });
  return map;
}
function ijParse() {
  var rows = [], warn = [], defTs = IJ.def ? new Date(IJ.def + 'T12:00').getTime() : 0;
  IJ.sheets.forEach(function (sh) {
    sh.sd = ijSheetDate(sh.name);
    if (!sh.on) return;
    var map = ijMapOf(sh), last = 0; sh.map = map; sh.n = 0;
    sh.rows.slice(sh.hi + 1).forEach(function (r, i) {
      var g = function (k) { return map[k] != null ? r[map[k]] : ''; };
      var name = String(g('name') == null ? '' : g('name')).trim();
      if (!name || /^(total|jumlah|grand total|sub ?total|subtotal)\b/i.test(name)) return;
      var ts = map.date != null ? mtDate(g('date')) : 0;
      if (!ts && map.date != null && String(g('date')).trim() === '' && last) ts = last; // sel tanggal digabung (merge) = sama dengan baris atas
      if (!ts) ts = sh.sd || defTs;
      if (ts) last = ts;
      var qty = mtAmt(g('qty')).v, price = mtAmt(g('price')).v, cost = mtAmt(g('cost')).v, total = mtAmt(g('total')).v;
      if (!qty && price && total) qty = r2(total / price);
      if (!price && qty && total) price = r2(total / qty);
      if (!qty && !total) return; // baris kosong / belum laku
      if (!qty) qty = 1;
      if (!ts) { warn.push(sh.name + ' baris ' + (sh.hi + i + 2) + ': tanggal tidak terbaca'); return; }
      if (dayStart(ts) > dayStart(Date.now())) { warn.push(sh.name + ' baris ' + (sh.hi + i + 2) + ': tanggal ' + fdate(ts) + ' belum lewat'); return; }
      var unit = String(g('unit') || '').trim();
      rows.push({ sheet: sh.name, line: sh.hi + i + 2, ts: ts, name: name, key: ijNorm(name) + '|' + ijNorm(unit), unit: unit, cat: String(g('cat') || '').trim(), qty: qty, price: price, cost: cost,
        nota: String(g('nota') || '').trim(), pay: ijPay(g('pay')), cust: String(g('cust') || '').trim(), channel: String(g('channel') || '').trim() });
      sh.n++;
    });
  });
  // ringkas per produk: harga mayoritas & riwayat modal
  var keys = {};
  rows.forEach(function (r) {
    var k = keys[r.key] = keys[r.key] || { key: r.key, name: r.name, unit: r.unit, cat: '', qty: 0, prices: {}, costs: [], n: 0 };
    k.qty = r2(k.qty + r.qty); k.n++; if (r.cat && !k.cat) k.cat = r.cat;
    if (r.price) k.prices[r.price] = r2((k.prices[r.price] || 0) + r.qty);
    if (r.cost) k.costs.push({ ts: r.ts, c: r.cost });
  });
  Object.keys(keys).forEach(function (kk) {
    var k = keys[kk], best = 0, bq = -1;
    Object.keys(k.prices).forEach(function (p) { var q = k.prices[p]; if (q > bq || (q === bq && +p > best)) { bq = q; best = +p; } });
    k.normal = best; k.priceN = Object.keys(k.prices).length;
    k.costs.sort(function (a, b) { return a.ts - b.ts; });
    k.lastCost = k.costs.length ? k.costs[k.costs.length - 1].c : 0;
    k.costChanges = k.costs.filter(function (x, i) { return i && x.c !== k.costs[i - 1].c; });
    if (!(kk in IJ.match)) IJ.match[kk] = ijGuess(k);
  });
  IJ.rows = rows; IJ.keys = keys; IJ.warn = warn;
}
// pisahkan "Beras Lahap (liter)", "Beras Lahap kg", "Beras Lahap 25 kg" → nama dasar + petunjuk satuan
function ijSplit(name, unitCol) {
  var nm = ijNorm(name), uc = ijNorm(unitCol), m;
  var tail = /\s*[\(\-\/]?\s*(?:per\s*|eceran\s*)?(kg|kilo|kiloan|kilogram|kgs|liter|litre|literan|ltr|lt)\s*\)?$/;
  if ((m = /\s*[\(\-]?\s*(\d+(?:[.,]\d+)?)\s*(kg|kilo|kilogram)\s*\)?$/.exec(nm))) return { base: nm.slice(0, m.index).trim(), kind: 'pack', n: parseFloat(m[1].replace(',', '.')) };
  if ((m = tail.exec(nm))) return { base: nm.slice(0, m.index).trim(), kind: /^l/.test(m[1]) ? 'liter' : 'kg' };
  if ((m = /\s+(\d+(?:[.,]\d+)?)\s*$/.exec(nm)) && +m[1].replace(',', '.') >= 2 && +m[1].replace(',', '.') <= 100 && nm.slice(0, m.index).trim()) return { base: nm.slice(0, m.index).trim(), kind: 'pack', n: parseFloat(m[1].replace(',', '.')) };
  if (/^(kg|kilo|kilogram)$/.test(uc)) return { base: nm, kind: 'kg' };
  if (/^(l|lt|ltr|liter|litre)$/.test(uc)) return { base: nm, kind: 'liter' };
  if (/^(karung|sak|zak)$/.test(uc)) return { base: nm, kind: 'karung' };
  return { base: nm, kind: '' };
}
var IJ_SACK = 25; // karung curah: dari karung ini diambil penjualan kg & liter. Karung 5 kg / 10 kg = produk sendiri
function ijIsSack(n) { return nz(n) >= IJ_SACK; }
function ijBase(s) { return ijNorm(s).replace(/^beras\s+/, '').replace(/[()]/g, '').trim(); }
// produk karung di aplikasi untuk nama dasar ini, misal "MMS 25" / "Beras MMS 25 kg" untuk "MMS (kg)"; pilih karung terbesar
function ijSack(base) {
  var b = ijBase(base), best = null;
  DB.all('products').forEach(function (p) { var sp = ijSplit(p.name, ''); if (sp.kind === 'pack' && ijIsSack(sp.n) && ijBase(sp.base) === b && (!best || sp.n > best.n)) best = { p: p, n: sp.n }; });
  return best;
}
function ijUnitKind(p, kind) { return unitsOf(p).filter(function (u) { return kind === 'kg' ? /^(kg|kilo)/i.test(u.n) : /^l(iter|tr|t)?$/i.test(u.n); })[0]; }
function ijGuess(k) { // cocokkan nama (dan satuan) dengan produk di aplikasi
  var nm = ijNorm(k.name), un = ijNorm(k.unit), ps = DB.all('products');
  var byCode = findByCode(k.name); // kode kasir (misal TRB) atau SKU
  if (byCode) return { pid: byCode.p.id, unit: byCode.u };
  var p = ps.filter(function (x) { return ijNorm(x.name) === nm; })[0];
  if (!p) { // nama lama produk yang sudah digabung (misal "TA Kampung Rak" → TA Kampung, satuan rak)
    var al = null; ps.some(function (x) { return (x.aliases || []).some(function (a) { if (ijNorm(a.n) === nm) { al = { p: x, u: a.u }; return true; } }); });
    if (al) { var ua = unitsOf(al.p).filter(function (x) { return ijNorm(x.n) === un; })[0] || unitOf(al.p, al.u); return { pid: al.p.id, unit: ua.n }; }
  }
  if (p) {
    var u0 = unitsOf(p).filter(function (x) { return ijNorm(x.n) === un; })[0], sp0 = ijSplit(k.name, '');
    if (!u0 && sp0.kind === 'pack') u0 = unitsOf(p).filter(function (x) { return /^(kg|kilo)/i.test(unitsOf(p)[0].n) ? Math.abs(x.f - sp0.n) < 1e-6 : x.f === 1; })[0]; // "MMS 25" = 1 karung
    u0 = u0 || unitOf(p, p.saleUnit); return { pid: p.id, unit: u0.n };
  }
  var sp = ijSplit(k.name, k.unit);
  if (sp.kind === 'pack') { // "MMS 25 kg" ↔ produk "MMS 25" (karung yang sama)
    var same = ps.filter(function (x) { var s2 = ijSplit(x.name, ''); return s2.kind === 'pack' && s2.n === sp.n && ijBase(s2.base) === ijBase(sp.base); })[0];
    if (same) { var kgBase = /^(kg|kilo)/i.test(unitsOf(same)[0].n), uf = unitsOf(same).filter(function (u) { return kgBase ? Math.abs(u.f - sp.n) < 1e-6 : u.f === 1; })[0] || unitOf(same, same.buyUnit); return { pid: same.id, unit: uf.n }; }
  }
  p = ps.filter(function (x) { return ijNorm(x.name) === sp.base || ijBase(x.name) === ijBase(sp.base); })[0];
  if (p && sp.kind) {
    var us = unitsOf(p), hit = null;
    if (sp.kind === 'pack') hit = !ijIsSack(sp.n) ? null : us.filter(function (u) { return Math.abs(u.f - sp.n) < 1e-6 && us[0] && /^(kg|kilo)/i.test(us[0].n); })[0];
    else if (sp.kind === 'karung') hit = us.filter(function (u) { return /karung|sak|zak/i.test(u.n); })[0];
    else hit = us.filter(function (u) { return sp.kind === 'kg' ? /^(kg|kilo)/i.test(u.n) : /^l(iter|tr|t)?$/i.test(u.n); })[0];
    if (hit) return { pid: p.id, unit: hit.n };
  }
  if (sp.kind === 'kg' || sp.kind === 'liter') { // "MMS (kg)" → produk karung "MMS 25"
    var sk = ijSack(sp.base);
    if (sk) { var hu = ijUnitKind(sk.p, sp.kind); if (hu) return { pid: sk.p.id, unit: hu.n }; return { pid: '', unit: sp.kind, need: sk.p.id }; }
  }
  var gen = null; // "Telur Besar rak", "Telur Sedang (½ rak)" → produk + satuan dengan nama itu
  ps.some(function (x) { var n2 = ijNorm(x.name); if (nm.indexOf(n2 + ' ') !== 0 && nm.indexOf(n2 + '(') !== 0) return false; var rest = nm.slice(n2.length).replace(/^[\s(\-\/]+|[\s)]+$/g, ''); var u = unitsOf(x).filter(function (y) { return ijNorm(y.n) === rest || (rest === '1/2 rak' && ijNorm(y.n) === '½ rak'); })[0]; if (u) { gen = { pid: x.id, unit: u.n }; return true; } return false; });
  if (gen) return gen;
  return { pid: '', unit: k.unit || (sp.kind === 'kg' || sp.kind === 'liter' ? sp.kind : sp.kind === 'pack' || sp.kind === 'karung' ? 'karung' : 'pcs') };
}
// baris baru yang sepertinya satu produk curah: nama dasar sama, ada versi kg/liter (dan karung)
function ijBulk() {
  var g = {};
  Object.keys(IJ.keys).forEach(function (kk) {
    if (IJ.match[kk].pid) return;
    var k = IJ.keys[kk], sp = ijSplit(k.name, k.unit); if (!sp.kind || !sp.base) return;
    if (sp.kind === 'pack' && !ijIsSack(sp.n)) return; // karung 5/10 kg: produk sendiri
    if (IJ.match[kk].need || ijSack(sp.base) || DB.all('products').some(function (x) { return ijNorm(x.name) === sp.base; })) return;
    (g[sp.base] = g[sp.base] || []).push({ k: k, sp: sp });
  });
  return Object.keys(g).filter(function (b) { return g[b].some(function (x) { return x.sp.kind === 'kg' || x.sp.kind === 'liter'; }) && g[b].length > 1; }).map(function (b) { return { base: b, list: g[b] }; });
}
// produk karung yang perlu satuan kg/liter agar baris kg/liter bisa masuk
function ijNeeds() {
  var g = {};
  Object.keys(IJ.keys).forEach(function (kk) { var m = IJ.match[kk]; if (m.pid || !m.need || !prod(m.need)) return; (g[m.need] = g[m.need] || []).push(IJ.keys[kk]); });
  return Object.keys(g).map(function (pid) { var p = prod(pid), sp = ijSplit(p.name, ''); return { p: p, n: sp.n || 25, list: g[pid] }; });
}
// nama produk gabungan mengikuti penulisan di spreadsheet, plus ukuran karungnya: "MMS 25"
function ijBulkName(g) {
  var src = g.list.filter(function (x) { return x.sp.kind === 'kg' || x.sp.kind === 'liter'; })[0] || g.list[0], raw = String(src.k.name).trim().replace(/\s+/g, ' ');
  var nm = raw.toLowerCase().indexOf(g.base) === 0 ? raw.slice(0, g.base.length).trim() : ijTitle(g.base);
  var sack = g.list.filter(function (x) { return x.sp.kind === 'pack' && ijIsSack(x.sp.n); }).sort(function (a, b) { return b.sp.n - a.sp.n; })[0];
  return nm + (sack ? ' ' + num(sack.sp.n) : '');
}
function ijTitle(s) { return s.replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
function ijHasStock(pid) { return lotsOf(pid).length > 0; }
function ijCostBase(pid, unitName) { var p = prod(pid); if (!p) return 0; var l = lotsOf(pid); return (l.length ? l[l.length - 1].cost : nz(p.cost)) * unitOf(p, unitName).f; }
// kelompokkan baris menjadi transaksi
function ijGroups() {
  var g = {}, order = [];
  IJ.rows.forEach(function (r) {
    var day = dk(r.ts), id = IJ.group === 'baris' ? r.sheet + '#' + r.line : IJ.group === 'nota' && r.nota ? 'n:' + r.nota : 'd';
    var key = day + '|' + id + '|' + r.pay + '|' + ijNorm(r.cust) + '|' + ijNorm(r.channel);
    if (!g[key]) { g[key] = { key: key, day: day, ts: r.ts, nota: r.nota, pay: r.pay, cust: r.cust, channel: r.channel, rows: [] }; order.push(key); }
    g[key].rows.push(r);
  });
  var list = order.map(function (k) { return g[k]; }).sort(function (a, b) { return a.ts - b.ts; });
  var used = {};
  list.forEach(function (x) { // jam unik per transaksi agar nomor nota tidak bentrok
    var t = x.ts; while (used[Math.floor(t / 1000)]) t += 60000; used[Math.floor(t / 1000)] = 1; x.ts = t;
    var tot = 0, disc = 0, hpp = 0;
    x.rows.forEach(function (r) { var k = IJ.keys[r.key], n = k.normal || r.price; tot += r.qty * r.price; if (r.price < n) disc += (n - r.price) * r.qty; hpp += r.qty * ijCost(r); });
    x.total = r2(tot); x.disc = r2(disc); x.hpp = r2(hpp);
    x.imp = 'imp|' + x.key + '|' + Math.round(x.total);
  });
  return list;
}
function ijCost(r) { // modal per satuan baris ini: dari spreadsheet, atau modal di aplikasi
  if (r.cost) return r.cost;
  var m = IJ.match[r.key]; return m && m.pid ? ijCostBase(m.pid, m.unit) : 0;
}
function ijDone() { var s = {}; DB.all('sales').forEach(function (x) { if (x.imp && x.status !== 'batal') s[x.imp] = 1; }); return s; }

/* ---------- tampilan ---------- */
function posImport() {
  if (!isBoss()) return '<div class="card">' + empty('Hanya owner / manager') + '</div>';
  var h = '<div class="card"><h3>Impor penjualan lama dari spreadsheet</h3><p class="mu">Untuk penjualan yang terjadi <b>sebelum memakai aplikasi</b>. Penjualan dicatat pada tanggal aslinya dan masuk ke laporan omzet, laba, dan produk terlaris, ' +
    'tetapi <b>tidak mengubah stok dan saldo hari ini</b> (karena stok awal dan saldo awal sudah sesuai kondisi sekarang). Tidak perlu data supplier atau barang masuk. Produk yang belum ada dibuat otomatis.</p>' +
    '<div class="row"><label class="btn a" style="cursor:pointer">📄 Pilih file (Excel / CSV)<input type="file" accept=".xlsx,.xls,.ods,.csv,.txt" data-ch="ijFile" style="display:none"></label>' +
    '<button class="btn o" data-act="ijPaste">📋 Tempel dari Google Sheets</button>' +
    (IJ ? '<span class="mu">' + esc(IJ.label) + '</span><button class="btn o sm" data-act="ijClear">Hapus</button>' : '') + '</div>' +
    '<p class="mu" style="margin-top:8px">Kolom yang dikenali: <b>Tanggal, Nama produk, Jumlah/Qty, Harga jual, Modal</b>, dan bila ada: Kategori, Satuan, Total, No. nota, Metode bayar, Pelanggan, Kanal. ' +
    'Kalau satu sheet = satu hari dan nama sheet berupa tanggal (misal <i>1</i>, <i>Tgl 2</i>, <i>03-12</i>), tanggal diambil dari nama sheet.</p></div>';
  if (!IJ) return h + ijHistory();
  ijParse();
  var sh0 = IJ.sheets[0], opts = sh0.hdr.map(function (x, j) { return { v: ijNorm(x), l: x || ('Kolom ' + (j + 1)) }; }).filter(function (o) { return o.v; });
  h += '<div class="card"><h3>Kolom yang dibaca</h3><div class="fr">' + IJ_FIELDS.map(function (f) {
    var cur = IJ.lab[f[0]] == null ? '' : IJ.lab[f[0]];
    return fld(f[1], '<select data-ch="ijMap" data-k="' + f[0] + '">' + opt(opts, cur, '— tidak ada —') + '</select>');
  }).join('') + '</div>';
  var multi = IJ.sheets.length > 1;
  h += '<div class="fr">' + (multi || IJ.sheets.some(function (s) { return /^\D*\d{1,2}$/.test(ijNorm(s.name)); }) ? fld('Bulan (untuk sheet bernama 1–31)', '<input type="month" value="' + IJ.month + '" data-ch="ijMonth">') : '') +
    (IJ.lab.date == null || IJ.lab.date === '' ? fld('Tanggal untuk baris tanpa tanggal', '<input type="date" value="' + esc(IJ.def) + '" max="' + dk(Date.now()) + '" data-ch="ijDef">') : '') + '</div>';
  if (multi) h += '<div class="tw"><table><tr><th></th><th>Sheet</th><th>Tanggal dari nama sheet</th><th class="num">Baris terbaca</th></tr>' + IJ.sheets.map(function (s, i) {
    return '<tr><td><input type="checkbox" data-ch="ijSheet" data-i="' + i + '"' + (s.on ? ' checked' : '') + '></td><td>' + esc(s.name) + '</td><td>' + (s.sd ? fdate(s.sd) : '<span class="mu">-</span>') + '</td><td class="num">' + (s.on ? s.n : '-') + '</td></tr>';
  }).join('') + '</table></div>';
  if (IJ.warn.length) h += '<div class="alert warn">' + IJ.warn.length + ' baris dilewati: ' + esc(IJ.warn.slice(0, 5).join('; ')) + (IJ.warn.length > 5 ? '; …' : '') + '</div>';
  h += '</div>';
  if (!IJ.rows.length) return h + '<div class="card">' + empty('Belum ada baris penjualan yang terbaca. Periksa pilihan kolom di atas.') + '</div>';

  // produk
  var keys = sortBy(Object.keys(IJ.keys).map(function (k) { return IJ.keys[k]; }), function (k) { return ijNorm(k.name); });
  var pOpts = [{ v: '', l: '＋ Buat produk baru' }].concat(sortBy(DB.all('products'), function (p) { return p.name; }).map(function (p) { return { v: p.id, l: p.name }; }));
  var nNew = keys.filter(function (k) { return !IJ.match[k.key].pid; }).length;
  var needs = ijNeeds();
  if (needs.length) h += '<div class="alert warn"><b>Masukkan ke produk karung:</b><br>' + needs.map(function (g, i) {
    return esc(g.list.map(function (k) { return k.name; }).join(', ')) + ' → <b>' + esc(g.p.name) + '</b> (1 karung = ' + num(g.n) + ' kg) <button class="btn sm" data-act="ijSackGo" data-i="' + i + '">Tambahkan satuan kg & liter ke ' + esc(g.p.name) + '</button>';
  }).join('<br>') + '<div class="mu" style="margin-top:4px">Penjualan per kg dan per liter akan mengurangi stok karung yang sama (misal 3 kg = 0,12 karung). Stok tampil seperti "8 karung 13 kg".</div></div>';
  var bulk = ijBulk();
  if (bulk.length) h += '<div class="alert warn"><b>Satu produk, beberapa satuan?</b> ' + bulk.map(function (g, i) {
    return esc(g.list.map(function (x) { return x.k.name; }).join(', ')) + ' <button class="btn sm" data-act="ijBulkGo" data-i="' + i + '">Jadikan satu produk "' + esc(ijBulkName(g)) + '"</button>';
  }).join('<br>') + '<div class="mu" style="margin-top:4px">Stok dicatat dalam kg. Penjualan per kg, per liter, dan per karung mengurangi stok yang sama.</div></div>';
  h += '<div class="card"><h3>Produk (' + keys.length + ')</h3><p class="mu">Nama di spreadsheet dicocokkan dengan produk di aplikasi. ' + (nNew ? '<b>' + nNew + ' produk baru</b> akan dibuat (stok 0, harga jual = harga yang paling sering dipakai, modal = modal terakhir). ' : '') +
    'Harga di bawah harga normal dicatat sebagai <b>potongan harga</b>.</p><div class="tw"><table class="stack"><tr><th>Di spreadsheet</th><th class="num">Terjual</th><th class="num">Harga normal</th><th>Modal</th><th>Masuk ke produk</th><th>Satuan</th><th>Kategori / modal di aplikasi</th></tr>' +
    keys.map(function (k, i) {
      var m = IJ.match[k.key], p = prod(m.pid), disc = k.priceN > 1 ? IJ.rows.filter(function (r) { return r.key === k.key && r.price < k.normal; }).length : 0;
      var cost = k.costs.length ? rp(k.costs[0].c) + (k.costChanges.length ? ' → ' + k.costChanges.map(function (x) { return rp(x.c) + ' <span class="mu">(' + fdate(x.ts) + ')</span>'; }).join(' → ') : '') : '<span class="mu">tidak ada</span>';
      var right;
      if (!p) right = '<input list="ijCats" value="' + esc(IJ.cat[k.key] || k.cat || '') + '" placeholder="Kategori" data-ch="ijCat" data-k="' + esc(k.key) + '" style="min-width:120px">';
      else {
        var appC = ijCostBase(p.id, m.unit), diff = k.lastCost && Math.abs(appC - k.lastCost) >= 1, stock = ijHasStock(p.id);
        var shared = Object.keys(IJ.match).filter(function (x) { return IJ.match[x].pid === p.id; }).length > 1;
        if (shared && unitOf(p, m.unit).f !== Math.max.apply(null, unitsOf(p).map(function (u) { return u.f; }))) diff = false; // beberapa baris ke produk yang sama: modal diubah dari baris karung saja
        if (!(k.key in IJ.upCost)) IJ.upCost[k.key] = !!diff;
        right = '<span class="mu">' + esc(p.cat || '') + ' · jual ' + rp(priceOf(p, m.unit, 'retail')) + ' · modal ' + rp(appC) + '</span>' + (diff ? '<label class="check" style="margin-top:4px"><input type="checkbox" data-ch="ijUp" data-k="' + esc(k.key) + '"' + (IJ.upCost[k.key] ? ' checked' : '') + '> Ubah modal ' + (stock ? 'stok sekarang' : 'produk') + ' menjadi ' + rp(k.lastCost) + '</label>' : '');
      }
      var units = p ? '<select data-ch="ijUnit" data-k="' + esc(k.key) + '">' + opt(unitsOf(p).map(function (u) { return u.n; }), m.unit) + '</select>' : '<input value="' + esc(m.unit) + '" data-ch="ijUnit" data-k="' + esc(k.key) + '" list="ijUnits" style="width:90px">';
      return '<tr><td class="stH"><b>' + esc(k.name) + '</b>' + (k.unit ? ' <span class="mu">' + esc(k.unit) + '</span>' : '') + '</td><td class="num" data-l="Terjual">' + num(k.qty, 2) + '</td><td class="num" data-l="Harga normal">' + rp(k.normal) + (disc ? '<div class="mu">' + disc + '× dipotong</div>' : '') + '</td><td data-l="Modal">' + cost + '</td>' +
        '<td data-l="Masuk ke produk" class="stW"><select data-ch="ijProd" data-k="' + esc(k.key) + '" title="' + esc(p ? p.name : 'Produk baru') + '">' + opt(pOpts, m.pid) + '</select>' + (p ? '<div class="stN">→ <b>' + esc(p.name) + '</b></div>' : '') + '</td><td data-l="Satuan" class="stW">' + units + '</td><td data-l="Di aplikasi" class="stW">' + right + '</td></tr>';
    }).join('') + '</table></div><datalist id="ijCats">' + opt(S().categories) + '</datalist><datalist id="ijUnits">' + opt(S().units) + '</datalist></div>';

  // transaksi
  var gs = ijGroups(), done = ijDone(), fresh = gs.filter(function (x) { return !done[x.imp]; });
  var days = {}; gs.forEach(function (x) { days[x.day] = 1; });
  var omzet = sum(fresh, function (x) { return x.total; }), disc = sum(fresh, function (x) { return x.disc; }), hpp = sum(fresh, function (x) { return x.hpp; });
  var noCost = keys.filter(function (k) { return !k.costs.length && !IJ.match[k.key].pid; });
  h += '<div class="card"><h3>Ringkasan</h3><div class="fr">' + fld('Cara mengelompokkan menjadi transaksi', '<select data-ch="ijGroup">' + opt([{ v: 'nota', l: 'Per nomor nota' }, { v: 'hari', l: 'Satu transaksi per hari (rekap harian)' }, { v: 'baris', l: 'Setiap baris = satu transaksi' }], IJ.group) + '</select>') + '</div>' +
    '<div class="grid g3" style="margin:10px 0"><div class="stat"><div class="k">Periode</div><div class="v">' + fdate(gs[0].ts) + ' – ' + fdate(gs[gs.length - 1].ts) + '</div><div class="s">' + Object.keys(days).length + ' hari · ' + fresh.length + ' transaksi</div></div>' +
    '<div class="stat"><div class="k">Omzet</div><div class="v">' + rp(omzet) + '</div><div class="s">potongan harga ' + rp(disc) + '</div></div>' +
    '<div class="stat"><div class="k">Laba kotor</div><div class="v">' + rp(omzet - hpp) + '</div><div class="s">HPP ' + rp(hpp) + '</div></div></div>' +
    (gs.length - fresh.length ? '<div class="alert ok">' + (gs.length - fresh.length) + ' transaksi sudah pernah diimpor dan akan dilewati.</div>' : '') +
    (noCost.length ? '<div class="alert warn">Tidak ada modal untuk: ' + esc(noCost.map(function (k) { return k.name; }).join(', ')) + '. Laba produk ini akan terhitung 100%. Tambahkan kolom modal atau isi modalnya nanti.</div>' : '') +
    (gs.some(function (x) { return x.pay === 'tempo' && !ijCust(x.cust); }) ? '<div class="alert warn">Ada transaksi "tempo/belum bayar" tanpa pelanggan yang terdaftar. Transaksi itu dianggap sudah dibayar tunai. Daftarkan pelanggannya dulu bila ingin piutangnya tercatat.</div>' : '') +
    '<div class="tw"><table><tr><th>Tanggal</th><th>Barang</th><th>Bayar</th><th class="num">Total</th><th class="num">Potongan</th><th class="num">Laba</th><th></th></tr>' +
    gs.slice(0, 60).map(function (x) {
      return '<tr' + (done[x.imp] ? ' style="opacity:.5"' : '') + '><td>' + fdate(x.ts) + (x.nota ? '<div class="mu">' + esc(x.nota) + '</div>' : '') + '</td><td>' + esc(x.rows.map(function (r) { return r.name + ' ×' + num(r.qty, 2); }).join(', ')).slice(0, 140) + (x.cust ? '<div class="mu">' + esc(x.cust) + '</div>' : '') + '</td><td>' + esc(x.pay) + '</td>' +
        '<td class="num">' + rp(x.total) + '</td><td class="num">' + (x.disc ? rp(x.disc) : '-') + '</td><td class="num">' + rp(x.total - x.hpp) + '</td><td>' + (done[x.imp] ? '<span class="tag ok">sudah</span>' : '') + '</td></tr>';
    }).join('') + (gs.length > 60 ? '<tr><td colspan="7" class="mu">… dan ' + (gs.length - 60) + ' transaksi lainnya</td></tr>' : '') + '</table></div>' +
    '<div class="row end" style="margin-top:10px"><button class="btn a" data-act="ijGo"' + (fresh.length ? '' : ' disabled') + '>Impor ' + fresh.length + ' transaksi</button></div></div>';
  return h + ijHistory();
}
// riwayat impor: satu baris per kali impor, bisa dibatalkan sekaligus untuk diinput ulang
function ijBatches() {
  var g = {};
  DB.all('sales').forEach(function (x) {
    if (!x.imp) return;
    var k = x.impBatch || ('n:' + (x.note || '')), b = g[k] = g[k] || { key: k, label: (x.note || 'Impor').replace(/^Impor spreadsheet \(|\)$/g, ''), at: 0, from: Infinity, to: 0, n: 0, omzet: 0, batal: 0 };
    if (x.status === 'batal') { b.batal++; return; }
    b.n++; b.omzet += nz(x.total); b.from = Math.min(b.from, x.date); b.to = Math.max(b.to, x.date); b.at = Math.max(b.at, nz(x.impAt));
  });
  return sortBy(Object.keys(g).map(function (k) { return g[k]; }), function (b) { return -(b.at || b.to); });
}
function ijHistory() {
  var bs = ijBatches(); if (!bs.length) return '';
  return '<div class="card"><h3>Riwayat impor</h3><p class="mu">Untuk menginput ulang: batalkan impor yang salah, lalu impor lagi file yang sudah diperbaiki. Transaksi yang dibatalkan tetap tersimpan dengan status <i>batal</i> dan tidak dihitung di laporan.</p>' +
    '<div class="tw"><table><tr><th>File</th><th>Diimpor</th><th>Periode</th><th class="num">Transaksi</th><th class="num">Omzet</th><th></th></tr>' + bs.map(function (b) {
      return '<tr><td>' + esc(b.label) + '</td><td>' + (b.at ? fdate(b.at) : '-') + '</td><td>' + (b.n ? fdate(b.from) + ' – ' + fdate(b.to) : '-') + '</td><td class="num">' + b.n + (b.batal ? ' <span class="mu">(' + b.batal + ' batal)</span>' : '') + '</td><td class="num">' + rp(b.omzet) + '</td>' +
        '<td>' + (b.n ? '<button class="btn o sm" data-act="ijView" data-k="' + esc(b.key) + '">👁 Lihat isi</button>' + '<button class="btn r sm" data-act="ijUndo" data-k="' + esc(b.key) + '">Batalkan ' + b.n + ' transaksi</button>' : '<span class="tag">dibatalkan</span>') + '</td></tr>';
    }).join('') + '</table></div></div>';
}
ACT.ijView = function (el) {
  var k = el.dataset.k, list = sortBy(DB.all('sales').filter(function (x) { return x.imp && x.status !== 'batal' && (x.impBatch || ('n:' + (x.note || ''))) === k; }), function (x) { return x.date; });
  modal('Isi impor (' + list.length + ' nota)', '<input type="search" id="ijvQ" placeholder="Cari barang / pelanggan / tanggal" style="margin-bottom:8px">' +
    '<table class="stack" id="ijvT"><tr><th>Tanggal</th><th>Nota</th><th>Barang</th><th class="num">Total</th></tr>' + list.map(function (x) {
      var its = x.items.map(function (i) { return esc(i.name) + ' ' + num(i.qty) + ' ' + esc(i.unit); }).join(', ');
      return '<tr class="click" data-act="saleView" data-id="' + x.id + '" data-q="' + esc((fdate(x.date) + ' ' + x.no + ' ' + (x.custName || '') + ' ' + x.items.map(function (i) { return i.name; }).join(' ')).toLowerCase()) + '"><td class="stH">' + fdate(x.date) + '</td><td data-l="Nota">' + esc(x.no) + (x.custName ? '<div class="mu">' + esc(x.custName) + '</div>' : '') + '</td><td data-l="Barang">' + its + '</td><td class="num" data-l="Total">' + rp(x.total) + '</td></tr>';
    }).join('') + '</table><p class="mu">Tekan nota untuk membuka detailnya. Di detail, 🗑 menghapus satu barang; <b>Batalkan</b> menghapus seluruh nota.</p>', true);
  $('ijvQ').oninput = function () { var v = this.value.trim().toLowerCase(); document.querySelectorAll('#ijvT tr[data-q]').forEach(function (tr) { tr.hidden = !!v && !v.split(/\s+/).every(function (w) { return tr.dataset.q.indexOf(w) >= 0; }); }); };
};
ACT.ijUndo = function (el) {
  var k = el.dataset.k, list = DB.all('sales').filter(function (x) { return x.imp && x.status !== 'batal' && (x.impBatch || ('n:' + (x.note || ''))) === k; });
  if (!list.length) return;
  confirmBox('Batalkan ' + list.length + ' transaksi hasil impor ini (' + rp(sum(list, function (x) { return x.total; })) + ')? Laporan omzet dan laba tanggal itu ikut berkurang. Produk yang dibuat saat impor tidak dihapus.', 'Batalkan semua', function () {
    var n = 0, fail = 0;
    list.reduce(function (pr, x, i) { return pr.then(function () { if (i % 10 === 0) toast('Membatalkan ' + (i + 1) + '/' + list.length + '…'); return Promise.resolve().then(function () { return L.cancelSale(DB.get('sales', x.id), 'Impor ulang'); }).then(function () { n++; }, function () { fail++; }); }); }, Promise.resolve())
      .then(function () { toast(n + ' transaksi dibatalkan' + (fail ? ', ' + fail + ' gagal' : '') + '. Silakan impor ulang.', !!fail); render(); });
  });
};
function ijCust(name) { var n = ijNorm(name); return n ? DB.all('customers').filter(function (c) { return ijNorm(c.name) === n; })[0] : null; }

/* ---------- aksi ---------- */
ACT.ijFile = function (el) {
  var f = el.files[0]; if (!f) return;
  var name = (f.name || '').toLowerCase();
  toast('Membaca ' + f.name + '…');
  var p = /\.(xlsx|xls|xlsm|ods)$/.test(name) ? mtLoadXlsx().then(function () { return f.arrayBuffer(); }).then(function (buf) {
    var wb = XLSX.read(buf, { type: 'array', cellDates: true });
    return wb.SheetNames.map(function (n) { return { name: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) }; });
  }) : f.text().then(function (t) { return [{ name: f.name.replace(/\.[^.]+$/, ''), rows: mtCsv(t) || [] }]; });
  p.then(function (tables) { IJ = null; ijSetTables(tables, f.name); }).catch(function (e) { toast(e.message || String(e), true); });
  el.value = '';
};
ACT.ijPaste = function () {
  modal('Tempel dari Google Sheets / Excel', '<p class="mu">Di spreadsheet, blok tabel <b>termasuk baris judul kolom</b>, salin (Ctrl+C), lalu tempel di sini (Ctrl+V).</p>' +
    fld('Tanggal (bila tabel tidak punya kolom tanggal)', '<input type="date" id="ijPD" max="' + dk(Date.now()) + '">') +
    '<textarea id="ijPT" rows="10" style="width:100%" placeholder="Tanggal	Nama	Qty	Harga	Modal"></textarea><div class="row end"><button class="btn" id="ijPGo">Baca</button></div>');
  $('ijPGo').onclick = function () {
    var t = $('ijPT').value, rows = mtCsv(t);
    if (!rows) return toast('Teks tidak terbaca sebagai tabel', true);
    var d = $('ijPD').value; closeModal(); IJ = null; ijSetTables([{ name: 'Tempelan', rows: rows }], 'teks tempelan');
    if (IJ && d) { IJ.def = d; render(); }
  };
};
ACT.ijSackGo = function (el) {
  var g = ijNeeds()[+el.dataset.i]; if (!g) return;
  var p = g.p, n = g.n, kg = g.list.filter(function (k) { return ijSplit(k.name, k.unit).kind === 'kg'; })[0], lt = g.list.filter(function (k) { return ijSplit(k.name, k.unit).kind === 'liter'; })[0];
  var sackCost = ijCostBase(p.id, unitsOf(p)[0].n), cKg = kg && kg.lastCost ? kg.lastCost : sackCost / n;
  var ltF = lt && lt.lastCost && cKg ? Math.round(lt.lastCost / cKg * 100) / 100 : lt && lt.normal && kg && kg.normal ? Math.round(lt.normal / kg.normal * 100) / 100 : 0.83;
  var has = function (kind) { return !!ijUnitKind(p, kind); };
  modal('Satuan kg & liter untuk ' + esc(p.name), '<div id="ijSF"><p class="mu">Stok ' + esc(p.name) + ' tetap dihitung dalam <b>' + esc(unitsOf(p)[0].n) + '</b> (1 = ' + num(n) + ' kg). Satuan kg dan liter ditambahkan sebagai pecahan karung, jadi modal per kg otomatis = modal karung ÷ ' + num(n) + '.</p>' +
    '<div class="fr">' + fld('Isi 1 karung (kg)', '<input name="n" type="number" step="any" value="' + n + '">') + fld('1 liter = ... kg', '<input name="lf" type="number" step="any" value="' + ltF + '">') + '</div>' +
    '<div class="fr">' + (has('kg') ? '' : fld('Harga jual per kg', '<input name="pk" type="number" step="any" value="' + (kg ? kg.normal : '') + '">')) + (has('liter') ? '' : fld('Harga jual per liter', '<input name="pl" type="number" step="any" value="' + (lt ? lt.normal : '') + '">')) + '</div>' +
    '<p class="mu">Modal karung di aplikasi: ' + rp(sackCost) + ' → per kg ' + rp(sackCost / n) + '. Isi liter dihitung dari modal liter ÷ modal kg; timbang 1 liter beras untuk memastikan.</p></div>' +
    '<div class="row end"><button class="btn" id="ijSGo">Tambahkan & cocokkan</button></div>');
  $('ijSGo').onclick = function () {
    var d = formData('ijSF'), nn = nz(d.n), lf = nz(d.lf); if (!(nn > 0) || !(lf > 0)) return toast('Isi karung dan isi liter', true);
    var us = unitsOf(p).map(function (u) { return Object.assign({}, u); }), s = S(), add = [];
    if (!has('kg')) us.push({ n: 'kg', f: Math.round(1 / nn * 1e6) / 1e6, retail: nz(d.pk) });
    if (!has('liter')) us.push({ n: 'liter', f: Math.round(lf / nn * 1e6) / 1e6, retail: nz(d.pl) });
    ['kg', 'liter'].forEach(function (x) { if (s.units.indexOf(x) < 0) add.push(x); });
    var ops = [{ t: 'upd', c: 'products', id: p.id, d: { units: us, updated: Date.now() } }];
    if (add.length) ops.push({ t: 'upd', c: 'settings', id: 'main', d: { units: s.units.concat(add) } });
    L.audit(ops, 'Ubah produk', p.name, 'tambah satuan kg & liter (1 karung = ' + nn + ' kg, 1 liter = ' + lf + ' kg)');
    DB.commit(ops).then(function () {
      g.list.forEach(function (k) { IJ.match[k.key] = ijGuess(k); delete IJ.upCost[k.key]; });
      closeModal(); toast(p.name + ' sekarang bisa dijual per kg dan per liter'); render();
    });
  };
};
ACT.ijBulkGo = function (el) {
  var g = ijBulk()[+el.dataset.i]; if (!g) return;
  var by = {}; g.list.forEach(function (x) { by[x.sp.kind === 'pack' ? 'pack' + x.sp.n : x.sp.kind] = x.k; });
  var kg = by.kg, lt = by.liter, packs = g.list.filter(function (x) { return x.sp.kind === 'karung' || (x.sp.kind === 'pack' && ijIsSack(x.sp.n)); });
  var big = packs.sort(function (a, b) { return (b.sp.n || 25) - (a.sp.n || 25); })[0];
  var bigN = big ? (big.sp.n || 25) : 25;
  var cKg = kg && kg.lastCost ? kg.lastCost : big && big.k.lastCost ? big.k.lastCost / bigN : 0;
  var ltF = lt && lt.lastCost && cKg ? Math.round(lt.lastCost / cKg * 100) / 100 : lt && lt.normal && kg && kg.normal ? Math.round(lt.normal / kg.normal * 100) / 100 : 0.8;
  var row = function (n, f, price, note) { return '<tr><td><input name="n" value="' + esc(n) + '" style="width:110px"></td><td><input name="f" type="number" step="any" value="' + f + '" style="width:90px"' + (f === 1 && n === 'kg' ? ' readonly' : '') + '></td><td><input name="p" type="number" step="any" value="' + (price || '') + '" style="width:120px"></td><td class="mu">' + esc(note || '') + '</td></tr>'; };
  var rows = row('kg', 1, kg ? kg.normal : '', 'satuan dasar, stok dicatat dalam kg') + row('liter', ltF, lt ? lt.normal : '', lt ? 'isi dihitung dari modal liter ÷ modal kg; timbang 1 liter untuk memastikan' : 'timbang 1 liter beras untuk memastikan');
  packs.forEach(function (x) { var n = x.sp.n || 25; if (x === big) rows += row('karung', n, x.k.normal, x.k.name); });
  if (!packs.length) rows += row('karung', 25, '', 'opsional');
  modal('Satu produk: ' + esc(ijBulkName(g)), '<div id="ijBF">' + fld('Nama produk', '<input name="name" value="' + esc(ijBulkName(g)) + '">') +
    '<div class="fr">' + fld('Kategori', '<input name="cat" list="ijCats" value="' + esc((kg || lt || big.k).cat || '') + '">') + fld('Modal per kg (Rp)', '<input name="cost" type="number" step="any" value="' + r2(cKg) + '">') + '</div>' +
    '<p class="mu">Isi = berapa kg dalam satu satuan. Kosongkan nama untuk menghapus baris.</p><div class="tw"><table id="ijBU"><tr><th>Satuan</th><th>Isi (kg)</th><th>Harga jual</th><th></th></tr>' + rows + '</table></div></div>' +
    '<div class="row end"><button class="btn" id="ijBGo">Buat produk & cocokkan</button></div>');
  $('ijBGo').onclick = function () {
    var d = formData('ijBF'), units = [];
    document.querySelectorAll('#ijBU tr').forEach(function (tr) { var n = tr.querySelector('[name=n]'); if (!n || !n.value.trim()) return; units.push({ n: n.value.trim(), f: nz(tr.querySelector('[name=f]').value) || 1, retail: nz(tr.querySelector('[name=p]').value) }); });
    if (!d.name || !units.length || units[0].n !== 'kg') return toast('Baris pertama harus satuan kg', true);
    var s = S(), cat = (d.cat || 'Lainnya').trim(), id = newId(), ops = [], sUpd = {};
    var same = s.categories.filter(function (c) { return c.toLowerCase() === cat.toLowerCase(); })[0]; if (same) cat = same; else sUpd.categories = s.categories.concat([cat]);
    var nu = units.map(function (u) { return u.n; }).filter(function (n) { return s.units.indexOf(n) < 0; }); if (nu.length) sUpd.units = s.units.concat(nu);
    var big2 = units.filter(function (u) { return /karung/i.test(u.n); }).sort(function (a, b) { return b.f - a.f; })[0];
    ops.push({ t: 'set', c: 'products', id: id, d: { sku: cat.slice(0, 3).toUpperCase() + '-' + String(DB.all('products').length + 1).padStart(4, '0'), name: d.name.trim(), cat: cat, brand: '', desc: '', baseUnit: 'kg', units: units,
      saleUnit: 'kg', buyUnit: big2 ? big2.n : 'kg', minStock: 0, location: '', icon: '', photo: '', active: true, stock: 0, cost: nz(d.cost), soldQty: 0, created: Date.now(), updated: Date.now() } });
    if (Object.keys(sUpd).length) ops.push({ t: 'upd', c: 'settings', id: 'main', d: sUpd });
    L.audit(ops, 'Tambah produk', d.name, 'dari impor penjualan · ' + units.map(function (u) { return u.n; }).join('/'));
    DB.commit(ops).then(function () {
      g.list.forEach(function (x) { var m = ijGuess(x.k); if (m.pid === id) { IJ.match[x.k.key] = m; delete IJ.upCost[x.k.key]; } });
      closeModal(); toast('Produk ' + d.name + ' dibuat. Periksa kolom "Masuk ke produk".'); render();
    });
  };
};
ACT.ijClear = function () { IJ = null; render(); };
ACT.ijMap = function (el) { IJ.lab[el.dataset.k] = el.value; render(); };
ACT.ijMonth = function (el) { IJ.month = el.value || IJ.month; render(); };
ACT.ijDef = function (el) { IJ.def = el.value; render(); };
ACT.ijSheet = function (el) { IJ.sheets[+el.dataset.i].on = el.checked; render(); };
ACT.ijGroup = function (el) { IJ.group = el.value; render(); };
ACT.ijProd = function (el) { var p = prod(el.value), k = IJ.keys[el.dataset.k]; IJ.match[el.dataset.k] = p ? { pid: p.id, unit: ijGuessUnit(p, k) } : { pid: '', unit: k.unit || 'pcs' }; delete IJ.upCost[el.dataset.k]; render(); };
function ijGuessUnit(p, k) { var u = unitsOf(p).filter(function (x) { return ijNorm(x.n) === ijNorm(k.unit); })[0]; return (u || unitOf(p, p.saleUnit)).n; }
ACT.ijUnit = function (el) { IJ.match[el.dataset.k].unit = el.value.trim() || 'pcs'; delete IJ.upCost[el.dataset.k]; render(); };
ACT.ijCat = function (el) { IJ.cat[el.dataset.k] = el.value.trim(); };
ACT.ijUp = function (el) { IJ.upCost[el.dataset.k] = el.checked; };
ACT.ijGo = function (el) {
  var gs = ijGroups(), done = ijDone(), fresh = gs.filter(function (x) { return !done[x.imp]; });
  if (!fresh.length) return;
  el.disabled = true;
  // 1) produk baru & penyesuaian modal
  var ops = [], s = S(), cats = s.categories.slice(), units = s.units.slice(), made = [], upd = [];
  var seq = DB.all('products').length;
  Object.keys(IJ.keys).forEach(function (kk) {
    var k = IJ.keys[kk], m = IJ.match[kk];
    if (!m.pid) {
      var id = newId(), cat = (IJ.cat[kk] || k.cat || 'Lainnya').trim(), u = (m.unit || 'pcs').trim();
      var same = cats.filter(function (c) { return c.toLowerCase() === cat.toLowerCase(); })[0]; if (same) cat = same; else cats.push(cat);
      if (units.indexOf(u) < 0) units.push(u);
      seq++;
      ops.push({ t: 'set', c: 'products', id: id, d: { sku: cat.slice(0, 3).toUpperCase() + '-' + String(seq).padStart(4, '0'), name: k.name, cat: cat, brand: '', desc: '', baseUnit: u, units: [{ n: u, f: 1, retail: k.normal }], saleUnit: u, buyUnit: u,
        minStock: 0, location: '', icon: '', photo: '', active: true, stock: 0, cost: r2(k.lastCost), soldQty: 0, created: Date.now(), updated: Date.now() } });
      m.pid = id; m.unit = u; m.created = true; made.push(k.name);
    } else if (IJ.upCost[kk] && k.lastCost) {
      var p = prod(m.pid), f = unitOf(p, m.unit).f || 1, cb = Math.round(k.lastCost / f * 10000) / 10000;
      ops.push({ t: 'upd', c: 'products', id: p.id, d: { cost: cb } });
      lotsOf(p.id).forEach(function (l) { if (!l.isNew) ops.push({ t: 'upd', c: 'batches', id: l.id, d: { cost: cb } }); });
      upd.push(p.name + ' → ' + rp(k.lastCost) + '/' + m.unit);
    }
  });
  var sUpd = {}; if (cats.length !== s.categories.length) sUpd.categories = cats; if (units.length !== s.units.length) sUpd.units = units;
  if (Object.keys(sUpd).length) ops.push({ t: 'upd', c: 'settings', id: 'main', d: sUpd });
  if (made.length || upd.length) L.audit(ops, 'Impor penjualan: produk', (made.length ? made.length + ' produk baru' : '') + (upd.length ? (made.length ? ', ' : '') + 'modal diubah: ' + upd.join(', ') : ''));
  var start = ops.length ? DB.commit(ops) : Promise.resolve();
  // 2) transaksi satu per satu (data lama: stok & saldo tidak berubah)
  var ok = 0, fail = [], batch = newId();
  start.then(function () {
    return fresh.reduce(function (pr, x, i) {
      return pr.then(function () {
        var cust = ijCust(x.cust), items = x.rows.map(function (r) {
          var m = IJ.match[r.key], k = IJ.keys[r.key], n = k.normal || r.price, price = r.price < n ? n : r.price;
          return { pid: m.pid, unit: m.unit, qty: r.qty, price: price, disc: r.price < n ? r2((n - r.price) * r.qty) : 0, fixCost: r2(r.qty * ijCost(r)) };
        });
        var draft = { items: items, hist: true, backdate: x.ts, custId: cust ? cust.id : '', custName: cust ? '' : x.cust, channel: x.channel || 'Toko', note: 'Impor spreadsheet (' + IJ.label + ')', imp: x.imp, impBatch: batch };
        var tot = L.calcSale(draft).total, m = x.pay === 'tempo' && !cust ? 'tunai' : x.pay;
        draft.pays = m === 'tempo' ? [] : [{ m: m, amt: tot }];
        if (m === 'tempo') draft.dueDate = x.ts + 14 * DAY;
        if (i % 10 === 0) toast('Mengimpor ' + (i + 1) + '/' + fresh.length + '…');
        return Promise.resolve().then(function () { return L.saveSale(draft); }).then(function () { ok++; }, function (e) { fail.push(fdate(x.ts) + ': ' + (e.message || e)); });
      });
    }, Promise.resolve());
  }).then(function () {
    var msg = ok + ' transaksi diimpor' + (made.length ? ', ' + made.length + ' produk baru' : '') + (fail.length ? '. ' + fail.length + ' gagal: ' + fail.slice(0, 3).join('; ') : '');
    toast(msg, !!fail.length); render();
  }).catch(function (e) { toast(e.message || String(e), true); el.disabled = false; });
};
