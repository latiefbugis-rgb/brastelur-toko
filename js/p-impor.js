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
function ijGuess(k) { // cocokkan nama (dan satuan) dengan produk di aplikasi
  var nm = ijNorm(k.name), un = ijNorm(k.unit), ps = DB.all('products');
  var p = ps.filter(function (x) { return ijNorm(x.name) === nm; })[0];
  if (!p && un) p = ps.filter(function (x) { return ijNorm(x.name + ' ' + un) === nm; })[0];
  if (!p) { // "Beras Lahap (liter)" / "Beras Lahap liter" → produk "Beras Lahap", satuan liter
    ps.some(function (x) { return unitsOf(x).some(function (u) { var n2 = ijNorm(x.name), un2 = ijNorm(u.n); if (nm === n2 + ' ' + un2 || nm === n2 + ' (' + un2 + ')' || nm === n2 + ' - ' + un2) { p = x; un = un2; return true; } }); });
  }
  if (!p) return { pid: '', unit: k.unit || 'pcs' };
  var u = unitsOf(p).filter(function (x) { return ijNorm(x.n) === un; })[0] || unitOf(p, p.saleUnit);
  return { pid: p.id, unit: u.n };
}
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
  if (!IJ) return h;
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
  h += '<div class="card"><h3>Produk (' + keys.length + ')</h3><p class="mu">Nama di spreadsheet dicocokkan dengan produk di aplikasi. ' + (nNew ? '<b>' + nNew + ' produk baru</b> akan dibuat (stok 0, harga jual = harga yang paling sering dipakai, modal = modal terakhir). ' : '') +
    'Harga di bawah harga normal dicatat sebagai <b>potongan harga</b>.</p><div class="tw"><table><tr><th>Di spreadsheet</th><th class="num">Terjual</th><th class="num">Harga normal</th><th>Modal</th><th>Masuk ke produk</th><th>Satuan</th><th>Kategori / modal di aplikasi</th></tr>' +
    keys.map(function (k, i) {
      var m = IJ.match[k.key], p = prod(m.pid), disc = k.priceN > 1 ? IJ.rows.filter(function (r) { return r.key === k.key && r.price < k.normal; }).length : 0;
      var cost = k.costs.length ? rp(k.costs[0].c) + (k.costChanges.length ? ' → ' + k.costChanges.map(function (x) { return rp(x.c) + ' <span class="mu">(' + fdate(x.ts) + ')</span>'; }).join(' → ') : '') : '<span class="mu">tidak ada</span>';
      var right;
      if (!p) right = '<input list="ijCats" value="' + esc(IJ.cat[k.key] || k.cat || '') + '" placeholder="Kategori" data-ch="ijCat" data-k="' + esc(k.key) + '" style="min-width:120px">';
      else {
        var appC = ijCostBase(p.id, m.unit), diff = k.lastCost && Math.abs(appC - k.lastCost) >= 1, stock = ijHasStock(p.id);
        if (!(k.key in IJ.upCost)) IJ.upCost[k.key] = !!diff;
        right = '<span class="mu">' + esc(p.cat || '') + ' · jual ' + rp(priceOf(p, m.unit, 'retail')) + ' · modal ' + rp(appC) + '</span>' + (diff ? '<label class="check" style="margin-top:4px"><input type="checkbox" data-ch="ijUp" data-k="' + esc(k.key) + '"' + (IJ.upCost[k.key] ? ' checked' : '') + '> Ubah modal ' + (stock ? 'stok sekarang' : 'produk') + ' menjadi ' + rp(k.lastCost) + '</label>' : '');
      }
      var units = p ? '<select data-ch="ijUnit" data-k="' + esc(k.key) + '">' + opt(unitsOf(p).map(function (u) { return u.n; }), m.unit) + '</select>' : '<input value="' + esc(m.unit) + '" data-ch="ijUnit" data-k="' + esc(k.key) + '" list="ijUnits" style="width:90px">';
      return '<tr><td><b>' + esc(k.name) + '</b>' + (k.unit ? ' <span class="mu">' + esc(k.unit) + '</span>' : '') + '</td><td class="num">' + num(k.qty, 2) + '</td><td class="num">' + rp(k.normal) + (disc ? '<div class="mu">' + disc + '× dipotong</div>' : '') + '</td><td>' + cost + '</td>' +
        '<td><select data-ch="ijProd" data-k="' + esc(k.key) + '">' + opt(pOpts, m.pid) + '</select></td><td>' + units + '</td><td>' + right + '</td></tr>';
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
  return h;
}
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
  var ok = 0, fail = [];
  start.then(function () {
    return fresh.reduce(function (pr, x, i) {
      return pr.then(function () {
        var cust = ijCust(x.cust), items = x.rows.map(function (r) {
          var m = IJ.match[r.key], k = IJ.keys[r.key], n = k.normal || r.price, price = r.price < n ? n : r.price;
          return { pid: m.pid, unit: m.unit, qty: r.qty, price: price, disc: r.price < n ? r2((n - r.price) * r.qty) : 0, fixCost: r2(r.qty * ijCost(r)) };
        });
        var draft = { items: items, hist: true, backdate: x.ts, custId: cust ? cust.id : '', custName: cust ? '' : x.cust, channel: x.channel || 'Toko', note: 'Impor spreadsheet (' + IJ.label + ')', imp: x.imp };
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
