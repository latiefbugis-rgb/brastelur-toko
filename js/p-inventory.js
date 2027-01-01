/* p-inventory.js: persediaan, peringatan stok, riwayat pergerakan, kemas ulang, opname */
var MOVE_TYPES = { jual: 'Penjualan', batal_jual: 'Batal jual', batal_beli: 'Batal pembelian', retur_jual: 'Retur dari pelanggan', beli: 'Pembelian', retur_beli: 'Retur ke supplier', rusak: 'Rusak / pecah', kedaluwarsa: 'Kedaluwarsa', hilang: 'Hilang',
  koreksi: 'Penyesuaian', opname: 'Stock opname', sesuai_awal: 'Penyesuaian data awal', salah_input: 'Koreksi salah input', kemas_keluar: 'Kemas ulang (bahan)', kemas_masuk: 'Kemas ulang (hasil)', awal: 'Stok awal', prive: 'Diambil pribadi owner' };
page('inventory', {
  title: 'Persediaan', icon: '🏬',
  render: function (q) {
    var t = q.tab || 'stok';
    var h = tabs('inventory', t, [['stok', 'Stok'], ['alert', 'Peringatan (' + lowStock().length + ')'], ['laku', '🔥 Laku & stok'], ['umur', 'Umur stok' + (function (n) { return n ? ' (' + n + ')' : ''; })(ageBadgeCount())], ['sup', 'Per supplier'], ['moves', 'Riwayat pergerakan'], ['repack', 'Kemas ulang'], ['opname', 'Stock opname']]);
    return h + ({ stok: invStock, alert: invAlert, laku: invLaku, umur: invAge, sup: invSup, moves: invMoves, repack: invRepack, opname: invOpname }[t] || invStock)(q);
  }
});
function invStock(q) {
  var cost = canCost(), s = (q.s || '').toLowerCase(), inv = can('inventory');
  var list = sortBy(DB.all('products').filter(function (p) { return p.active !== false && (!s || (p.name + ' ' + p.sku + ' ' + (p.location || '')).toLowerCase().indexOf(s) >= 0); }), function (p) { return (p.cat || '') + p.name; });
  var h = (cost ? '<div class="grid g3" style="margin-bottom:14px"><div class="stat"><div class="k">Nilai persediaan (HPP)</div><div class="v">' + rp(stockValue()) + '</div></div>' +
    '<div class="stat"><div class="k">' + (s ? 'Hasil pencarian' : 'Jumlah produk aktif') + '</div><div class="v">' + list.length + '</div></div><div class="stat"><div class="k">Stok di bawah minimum</div><div class="v ' + (lowStock().length ? 'bad' : '') + '">' + lowStock().length + '</div></div></div>' : '');
  h += '<div class="card row"><input placeholder="Cari produk / lokasi" value="' + esc(q.s || '') + '" data-enter="invFind" style="flex:1">' + (inv ? '<button class="btn o" data-act="invAdj">± Sesuaikan / rusak / hilang</button>' : '') + '</div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Produk</th><th>Lokasi</th><th class="num">Stok</th><th class="num">Minimum</th>' + (cost ? '<th class="num">HPP rata-rata / satuan dasar</th><th class="num">Nilai</th>' : '') + '<th>Status</th><th></th></tr>';
  var sm = stockBySup();
  list.forEach(function (p) {
    var st = nz(p.stock), mn = minStockOf(p);
    h += '<tr><td>' + (inv ? '<a href="' + link('inventory', { tab: 'moves', pid: p.id, p: '30d' }) + '" title="Kartu stok">' : '') + '<b>' + esc(p.name) + '</b>' + (inv ? '</a>' : '') + '<div class="mu">' + esc(p.sku || '') + '</div>' + supLine(p, sm) + '</td><td>' + esc(p.location || '-') + '</td><td class="num"><b>' + esc(fmtQty(p, st)) + '</b>' + (unitsOf(p).length > 1 ? '<div class="mu">' + num(st) + ' ' + esc(baseUnit(p)) + '</div>' : '') + '</td>' +
      '<td class="num">' + (mn ? esc(fmtQty(p, mn)) + (minIsAuto(p) ? '<div class="mu">otomatis</div>' : '') : '-') + '</td>' + (cost ? '<td class="num">' + rp(p.cost) + '</td><td class="num">' + rp(Math.max(0, st) * nz(p.cost)) + '</td>' : '') +
      '<td>' + (st <= 0 ? '<span class="tag bad">Habis</span>' : mn && st <= mn ? '<span class="tag warn">Hampir habis</span>' : '<span class="tag ok">Aman</span>') + '</td>' +
      '<td class="row" style="flex-wrap:nowrap">' + (inv ? (cost ? '<button class="btn o sm" data-act="invLots" data-id="' + p.id + '">Lot</button>' : '') + '<a class="btn o sm" href="' + link('inventory', { tab: 'moves', pid: p.id }) + '">Riwayat</a><button class="btn o sm" data-act="invAdj" data-id="' + p.id + '">±</button>' : (p.ecerId && prod(p.ecerId) ? '<button class="btn o sm" data-act="ecOpen" data-id="' + p.id + '">📦 Buka</button>' : '')) + '</td></tr>';
  });
  h += '</table></div></div>';
  if (s && !list.length) {
    var off = DB.all('products').filter(function (p) { return p.active === false && (p.name + ' ' + p.sku).toLowerCase().indexOf(s) >= 0; });
    h += '<div class="card"><b>Tidak ada produk aktif bernama "' + esc(q.s) + '".</b>' +
      (off.length ? '<p>Ada produk <b>nonaktif</b>: ' + off.map(function (p) { return esc(p.name); }).join(', ') + '. Aktifkan lagi di menu Produk.</p>' : '<p>Produknya belum dibuat. Buat dulu di menu Produk, lalu isi stoknya lewat Stock opname.</p>') +
      (isBoss() ? '<a class="btn g" href="' + link('products') + '">Buka menu Produk</a>' : '') + '</div>';
  }
  return h;
}
ACT.invFind = function (el) { go(link(CUR.page, Object.assign({}, CUR.q, { s: el.value }))); };
function invAlert() {
  var low = sortBy(lowStock(), function (p) { return nz(p.stock) / Math.max(1, minStockOf(p)); });
  var h = '<div class="card"><h3>Stok di bawah batas minimum</h3><p class="mu">Batas minimum dihitung otomatis: rata-rata terjual per hari (30 hari terakhir) × hari cadangan. Produk yang belum pernah terjual memakai stok minimum manual di data produk.</p>' +
    (isBoss() ? '<div class="row" style="margin-bottom:10px"><label class="f" style="margin:0"><span>Cadangan stok (hari)</span><input type="number" id="minDaysIn" min="1" max="30" step="1" value="' + minDays() + '" style="width:90px"></label><button class="btn o sm" data-act="minDaysSave" style="align-self:end">Simpan</button></div>' : '');
  if (!low.length) h += '<p class="mu">Semua stok aman.</p>';
  else {
    h += '<div class="row" style="gap:6px;margin-bottom:8px"><button class="btn o sm" data-act="lowCopy">📋 Salin daftar stok</button><button class="btn g sm" data-act="lowWa">💬 Kirim ke WhatsApp</button><span class="mu" style="font-size:12px">berisi nama produk & stoknya saja</span></div>';
    h += '<div class="tw"><table><tr><th>Produk</th><th class="num">Stok</th><th class="num">Minimum</th><th class="num">Rata-rata terjual / hari (30 hr)</th><th class="num">Cukup untuk</th><th>Supplier terakhir</th></tr>';
    var ps = L.productSales(period({ p: '30d' })), bym = {}; ps.forEach(function (x) { bym[x.pid] = x; });
    low.forEach(function (p) {
      var perDay = perDayOf(p), sup = DB.get('suppliers', p.lastSup);
      h += '<tr><td><b>' + esc(p.name) + '</b></td><td class="num bad">' + esc(fmtQty(p, p.stock)) + '</td><td class="num">' + esc(fmtQty(p, minStockOf(p))) + (minIsAuto(p) ? '' : '<div class="mu">manual</div>') + '</td><td class="num">' + (perDay ? esc(fmtQty(p, r2(perDay))) : '-') + '</td>' +
        '<td class="num">' + (perDay ? num(Math.max(0, p.stock) / perDay, 0) + ' hari' : '-') + '</td><td>' + (sup ? esc(sup.name) + (sup.wa ? ' <a target="_blank" rel="noopener" href="' + esc(waLink(sup.wa, 'Assalamualaikum, mau pesan ' + p.name + '. Apakah ready?')) + '">WA</a>' : '') : '-') + '</td></tr>';
    });
    h += '</table></div>' + (can('purchases') ? '<div class="row end" style="margin-top:10px"><a class="btn" href="' + link('purchases', { tab: 'po', auto: 1 }) + '">Buat PO dari daftar ini</a></div>' : '');
  }
  h += '</div>';
  // lot yang akan kedaluwarsa (dari tanggal kedaluwarsa saat barang diterima)
  var lim = Date.now() + S().expWarnDays * DAY, exp = DB.all('batches').filter(function (x) { var t = fromDk(x.exp); return x.rem > 0 && t && t <= lim && prod(x.pid); });
  h += '<div class="card"><h3>Akan / sudah kedaluwarsa (' + S().expWarnDays + ' hari ke depan)</h3>';
  if (!exp.length) h += '<p class="mu">Tidak ada. Isi tanggal kedaluwarsa saat menerima barang dari supplier agar terpantau di sini.</p>';
  else {
    h += '<div class="tw"><table><tr><th>Produk</th><th>Kedaluwarsa</th><th>Dari</th><th class="num">Sisa lot ini</th><th></th></tr>';
    sortBy(exp, function (x) { return x.exp; }).forEach(function (x) { var p = prod(x.pid), t = fromDk(x.exp); h += '<tr><td>' + esc(p.name) + '</td><td class="' + (t < Date.now() ? 'bad' : 'warn') + '">' + fdate(t) + '</td><td>' + esc(x.refNo || x.src || '') + ' · ' + fdate(x.date) + '</td><td class="num">' + esc(fmtQty(p, x.rem)) + '</td><td><button class="btn o sm" data-act="invAdj" data-id="' + p.id + '">Buang / sesuaikan</button></td></tr>'; });
    h += '</table></div>';
  }
  return h + '</div>';
}
var LOT_SRC = { beli: 'Pembelian', awal: 'Stok awal', opname: 'Stock opname', koreksi: 'Koreksi', retur_jual: 'Retur pelanggan', batal_jual: 'Batal jual', kemas_masuk: 'Kemas ulang', lama: 'Stok lama' };
ACT.invLots = function (el) {
  var p = prod(el.dataset.id), lots = sortBy(DB.all('batches').filter(function (b) { return b.pid === p.id && b.rem > 0; }), function (b) { return b.date; });
  var pu = lotSupMap();
  var tot = sum(lots, function (b) { return b.rem; }), val = sum(lots, function (b) { return b.rem * b.cost; });
  modal('Lot stok (FIFO): ' + esc(p.name), '<p class="mu">Setiap kiriman barang disimpan sebagai lot dengan harga modalnya sendiri. Saat dijual, lot <b>paling lama keluar duluan</b>, jadi HPP memakai modal lama sampai lot itu habis, baru memakai modal baru.</p>' +
    '<div class="tw"><table class="lotT"><tr><th>#</th><th>Masuk</th><th>Sumber</th><th class="num">Masuk awal</th><th class="num">Sisa</th><th class="num">Modal / ' + esc(baseUnit(p)) + '</th><th class="num">Nilai sisa</th><th>Kedaluwarsa</th></tr>' +
    lots.map(function (b, i) { return '<tr' + (i === 0 ? ' style="background:#effaf3"' : '') + '><td>' + (i + 1) + (i === 0 ? ' <span class="tag ok">dijual berikutnya</span>' : '') + '</td><td>' + fdate(b.date) + '</td><td>' + esc(LOT_SRC[b.src] || b.src || '') + (b.src === 'beli' && pu[b.ref] ? ' · <b>' + esc(supLabel(pu[b.ref])) + '</b>' : '') + (b.refNo ? '<div class="mu">' + esc(b.refNo) + '</div>' : '') + '</td><td class="num">' + esc(fmtQty(p, b.qty)) + '</td><td class="num"><b>' + esc(fmtQty(p, b.rem)) + '</b></td><td class="num">' + rp(b.cost) + '</td><td class="num">' + rp(b.rem * b.cost) + '</td><td>' + (b.exp ? fdate(fromDk(b.exp)) : '-') + '</td></tr>'; }).join('') +
    '<tr><td colspan="4"><b>Total</b></td><td class="num"><b>' + esc(fmtQty(p, tot)) + '</b></td><td class="num">rata-rata ' + rp(tot ? val / tot : 0) + '</td><td class="num"><b>' + rp(val) + '</b></td><td></td></tr></table></div>' +
    (lots.length ? '' : empty('Belum ada lot (stok kosong)')) + (Math.abs(tot - nz(p.stock)) > 0.001 ? '<div class="alert">Stok tercatat ' + esc(fmtQty(p, p.stock)) + ' berbeda dengan total lot. Selisih terjadi kalau barang dijual saat stok minus; lakukan stock opname untuk merapikan.</div>' : ''), true);
};
function invMoves(q) {
  var pr = period(Object.assign({ p: '30d' }, q)), cost = canCost();
  var list = sortBy(DB.all('moves').filter(function (m) { return inPeriod(m.date, pr) && (!q.pid || m.pid === q.pid) && (!q.type || m.type === q.type); }), function (m) { return m.date; }, true);
  var ps = sortBy(DB.all('products'), function (p) { return p.name; });
  var h = periodBar('inventory', Object.assign({ p: '30d' }, q)) + '<div class="card row"><select data-ch="invMF" data-k="pid" style="width:auto">' + opt(ps.map(function (p) { return { v: p.id, l: p.name }; }), q.pid, 'Semua produk') + '</select>' +
    '<select data-ch="invMF" data-k="type" style="width:auto">' + opt(Object.keys(MOVE_TYPES).map(function (k) { return { v: k, l: MOVE_TYPES[k] }; }), q.type, 'Semua jenis') + '</select></div>';
  // kartu stok: satu produk dipilih → sisa stok setelah setiap pergerakan (dihitung mundur dari stok sekarang)
  var p1 = q.pid ? prod(q.pid) : null, after = {};
  if (p1) {
    var all = sortBy(DB.all('moves').filter(function (m) { return m.pid === p1.id; }), function (m) { return m.date; }, true), run = nz(p1.stock);
    all.forEach(function (m) { after[m.id] = run; run -= nz(m.qty); });
    var inn = 0, byT = {}; list.forEach(function (m) { if (m.qty > 0) inn += m.qty; else byT[m.type] = nz(byT[m.type]) - m.qty; });
    var first = list.length ? list[list.length - 1] : null;
    h += '<div class="card"><h3 style="margin-top:0">📇 Kartu stok · ' + esc(p1.name) + (ME.role === 'owner' ? ' <button class="btn o sm" data-act="ruFix" data-id="' + p1.id + '" style="float:right">🔧 Perbaiki riwayat satuan</button>' : '') + '</h3><div class="grid g4">' +
      '<div class="stat"><div class="k">Stok awal periode</div><div class="v">' + esc(fmtQty(p1, first ? after[first.id] - nz(first.qty) : p1.stock)) + '</div></div>' +
      '<div class="stat"><div class="k">Masuk</div><div class="v ok">+' + esc(fmtQty(p1, inn)) + '</div></div>' +
      '<div class="stat"><div class="k">Keluar</div><div class="v bad">−' + esc(fmtQty(p1, sum(Object.keys(byT), function (k) { return byT[k]; }))) + '</div><div class="s">' + Object.keys(byT).map(function (k) { return esc(MOVE_TYPES[k] || k) + ' ' + esc(fmtQty(p1, byT[k])); }).join(' · ') + '</div></div>' +
      '<div class="stat"><div class="k">Stok di aplikasi sekarang</div><div class="v">' + esc(fmtQty(p1, p1.stock)) + '</div></div></div>' +
      '<p class="mu" style="font-size:13px;margin:8px 0 0">Kolom <b>Sisa stok</b> = stok setelah transaksi itu. Cari baris terakhir saat sisa stok di aplikasi masih sama dengan kondisi di toko; selisihnya muncul sesudah baris itu (misal penjualan dicatat ke produk/ukuran lain, satuan salah, atau barang keluar tanpa dicatat). Pilih <b>Semua waktu</b> untuk melihat dari awal.</p></div>';
  }
  h += '<div class="card flat"><div class="tw"><table><tr><th>Waktu</th><th>Produk</th><th>Jenis (sumber)</th><th>Referensi</th><th class="num">Masuk / keluar</th>' + (p1 ? '<th class="num">Sisa stok</th>' : '') + (cost ? '<th class="num">Nilai</th>' : '') + '<th>Oleh</th></tr>';
  list.slice(0, 500).forEach(function (m) {
    var p = prod(m.pid);
    h += '<tr><td>' + fdt(m.date) + '</td><td>' + esc(p ? p.name : m.pid) + '</td><td>' + esc(MOVE_TYPES[m.type] || m.type) + (m.note ? '<div class="mu">' + esc(m.note) + '</div>' : '') + (m.photo ? ' <a href="#" data-act="movePhoto" data-id="' + m.id + '">📷 foto</a>' : (/rusak|kedaluwarsa/.test(m.type) ? ' <span class="mu" style="font-size:11px">tanpa foto</span>' : '')) + '</td>' +
      '<td>' + (m.type.indexOf('jual') >= 0 && m.ref && DB.get('sales', m.ref) ? '<a href="#" data-act="saleView" data-id="' + m.ref + '">' + esc(m.refNo) + '</a>' : esc(m.refNo || '')) + '</td>' +
      '<td class="num ' + (m.qty < 0 ? 'bad' : 'ok') + '">' + (m.qty > 0 ? '+' : '') + esc(fmtQty(p, m.qty)) + '</td>' + (p1 ? '<td class="num"><b' + (after[m.id] < -1e-9 ? ' class="bad"' : '') + '>' + esc(fmtQty(p, after[m.id])) + '</b></td>' : '') + (cost ? '<td class="num">' + rp(m.qty * m.cost) + '</td>' : '') + '<td class="mu">' + esc((m.by || '').split('@')[0]) + '</td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Tidak ada pergerakan')) + '</div></div>' + (list.length > 500 ? '<div class="mu">Menampilkan 500 terbaru.</div>' : '');
}
ACT.invMF = function (el) { var q = Object.assign({}, CUR.q); q[el.dataset.k] = el.value; go(link('inventory', q)); };
ACT.invAdj = function (el) {
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return p.name; }), pid = el.dataset.id || (ps[0] || {}).id;
  if (!pid) return toast('Belum ada produk', true);
  var staff = !isBoss() || el.dataset.staff, types = [{ v: 'rusak', l: 'Rusak / pecah (keluar)' }, { v: 'kedaluwarsa', l: 'Kedaluwarsa (keluar)' }, { v: 'hilang', l: 'Hilang (keluar)' }];
  if (!staff) types = types.concat([{ v: 'koreksi-', l: 'Koreksi kurang (keluar)' }, { v: 'koreksi+', l: 'Koreksi lebih (masuk)' }, { v: 'prive', l: '👤 Diambil pribadi owner (keluar)' }]);
  modal(staff ? 'Lapor barang rusak / hilang' : 'Penyesuaian stok', fld('Produk', '<select id="ajP">' + opt(ps.map(function (p) { return { v: p.id, l: p.name + ' (stok ' + fmtQty(p, p.stock) + ')' }; }), pid) + '</select>') +
    fld('Jenis', '<select id="ajT">' + opt(types, el.dataset.t || 'rusak') + '</select>') +
    '<div class="fr">' + fld('Jumlah', '<input type="number" step="any" min="0" id="ajQ">') + fld('Satuan', '<select id="ajU"></select>') + '</div>' + fld('Keterangan', '<input id="ajN" placeholder="contoh: 12 telur pecah saat bongkar">') +
    '<div id="ajPh">' + fld('📷 Foto bukti', '<label class="btn o" style="display:inline-block;cursor:pointer">📷 Ambil / pilih foto<input type="file" accept="image/*" capture="environment" id="ajF" hidden></label> <span id="ajPr" class="mu"></span>') + '<div id="ajPv"></div>' +
    '<img id="ajI" style="display:none;max-width:100%;max-height:220px;border-radius:8px;margin:6px 0"></div>' +
    '<p class="mu">' + (staff ? 'Stok langsung berkurang dan laporan ini tampil di dashboard owner/manager.' : 'Nilai barang rusak, kedaluwarsa dan hilang (dengan HPP) dicatat sebagai kerugian di laporan laba rugi.') + '</p><div class="row end"><button class="btn" id="ajGo">Simpan</button></div>');
  function units() { var p = prod($('ajP').value); $('ajU').innerHTML = opt(unitsOf(p).map(function (u) { return u.n; }), baseUnit(p)); }
  $('ajP').onchange = units; units();
  var photo = '', needPh = function () { return staff && ($('ajT').value === 'rusak' || $('ajT').value === 'kedaluwarsa'); };
  var syncPh = function () { var t = $('ajT').value; $('ajPh').hidden = !/rusak|kedaluwarsa|hilang/.test(t); $('ajPr').innerHTML = needPh() ? '<b class="bad">(wajib)</b>' : '(opsional)'; };
  var syncPv = function () { var t = $('ajT').value, p = prod($('ajP').value), q = nz($('ajQ').value) * (unitOf(p, $('ajU').value).f || 1);
    $('ajPv').innerHTML = t !== 'prive' ? '' : '<div class="alert" style="margin:6px 0">Dicatat sebagai <b>ambil pribadi (prive) berupa barang</b> dengan nilai <b>harga modal</b>' + (q > 0 && canCost() ? ': <b>' + rp(L.peekCost(p.id, q)) + '</b>' : '') + '. Stok berkurang, <b>tidak dihitung omzet, tidak mengurangi laba</b>, tapi modal berputar berkurang. Tidak ada uang keluar/masuk.</div>'; };
  $('ajT').onchange = function () { syncPh(); syncPv(); }; syncPh(); $('ajQ').oninput = syncPv; $('ajU').onchange = syncPv; $('ajP').addEventListener('change', syncPv);
  $('ajF').onchange = function () { var f = this.files[0]; if (!f) return; resizeImage(f, 720, function (u) { photo = u; $('ajI').src = u; $('ajI').style.display = 'block'; }); };
  $('ajGo').onclick = function () {
    var p = prod($('ajP').value), t = $('ajT').value, q = nz($('ajQ').value) * unitOf(p, $('ajU').value).f;
    if (q <= 0) return toast('Isi jumlah', true);
    if (staff && !$('ajN').value.trim()) return toast('Tulis penyebabnya', true);
    if (needPh() && !photo) return toast('Foto barang yang rusak/kedaluwarsa wajib dilampirkan', true);
    var type = t.replace(/[+-]/, ''), sign = t === 'koreksi+' ? 1 : -1;
    L.adjust(p.id, sign * q, type, $('ajN').value, /rusak|kedaluwarsa|hilang/.test(t) ? photo : '').then(function () { closeModal(); toast('Stok diperbarui'); });
  };
};

/* ---------- kemas ulang ---------- */
var RP = { src: '', qty: 0, outs: [], extra: {} };
function invRepack() {
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return p.name; }), cost = canCost();
  var src = prod(RP.src);
  var h = '<div class="card"><h3>Kemas ulang (repacking)</h3><p class="mu">Contoh: kurma Ajwa curah 100 kg → 50 pack 1 kg + 100 pack 500 g. Stok bahan berkurang, stok hasil bertambah (tidak dobel). Biaya bahan + kemasan + tenaga dibagi ke setiap kemasan sesuai isinya, termasuk susut.</p>' +
    '<p class="mu">Produk hasil (misal "Kurma Ajwa 500 g") dibuat dulu sebagai produk tersendiri di menu Produk.</p>' +
    '<div class="fr">' + fld('Bahan (produk curah)', '<select id="rpSrc" data-ch="rpChange">' + opt(ps.map(function (p) { return { v: p.id, l: p.name + ' · stok ' + fmtQty(p, p.stock) }; }), RP.src, 'Pilih bahan') + '</select>') +
    fld('Bahan dipakai' + (src ? ' (' + baseUnit(src) + ')' : ''), '<input type="number" step="any" id="rpQty" value="' + (RP.qty || '') + '" data-ch="rpChange">' + (src && RP.qty && unitsOf(src).length > 1 ? '<div class="mu" style="font-size:12px">= ' + esc(fmtQty(src, RP.qty)) + '</div>' : '')) + '</div>';
  if (src) {
    h += '<table><tr><th>Produk hasil</th><th>Isi per ' + '1 satuan dasar hasil (' + esc(baseUnit(src)) + ')</th><th>Jumlah hasil</th><th></th></tr>';
    RP.outs.forEach(function (o) { var op = prod(o.pid); if (op && !o.size && baseUnit(op) === baseUnit(src)) o.size = 1; }); // satuan sama (mis. butir → butir): isi = 1
    RP.outs.forEach(function (o, i) {
      var op = prod(o.pid);
      h += '<tr><td><select class="rpP" data-i="' + i + '" data-ch="rpChange">' + opt(ps.filter(function (p) { return p.id !== src.id; }).map(function (p) { return { v: p.id, l: p.name }; }), o.pid, 'Pilih') + '</select></td>' +
        '<td><input type="number" step="any" class="rpS" value="' + (o.size || '') + '" data-ch="rpChange" style="width:110px"></td><td><input type="number" step="any" class="rpQ" value="' + (o.qty || '') + '" data-ch="rpChange" style="width:110px"> ' + esc(op ? baseUnit(op) : '') +
          (op && o.qty && unitsOf(op).length > 1 ? '<div class="mu" style="font-size:12px">= ' + esc(fmtQty(op, o.qty)) + '</div>' : '') + '</td>' +
        '<td><button class="icon" data-act="rpDel" data-i="' + i + '">✕</button></td></tr>';
    });
    h += '</table><p class="mu" style="font-size:12px;margin:4px 0">• <b>Isi per 1 satuan dasar hasil</b>: berapa ' + esc(baseUnit(src)) + ' bahan untuk 1 satuan dasar produk hasil. Satuan dasarnya sama (misal butir → butir) = <b>1</b>. Contoh lain: beras kg → kemasan 5 kg (satuan dasar pcs) = <b>5</b>.<br>• <b>Jumlah hasil</b>: banyaknya hasil dalam satuan dasar produk hasil (tertulis di samping kotak). Telur dengan satuan dasar butir: 2 rak = <b>60</b>.</p><button class="btn o sm" data-act="rpAdd">+ Hasil kemasan</button>';
    if (isBoss()) h += '<div class="fr" style="margin-top:10px">' + fld('Biaya kemasan (Rp)', '<input type="number" step="any" id="rpK" value="' + (RP.extra.kemasan || '') + '" data-ch="rpChange">') +
      fld('Biaya tenaga (Rp)', '<input type="number" step="any" id="rpT" value="' + (RP.extra.tenaga || '') + '" data-ch="rpChange">') + fld('Biaya lain (Rp)', '<input type="number" step="any" id="rpL" value="' + (RP.extra.lain || '') + '" data-ch="rpChange">') +
      fld('Biaya dibayar dari', '<select id="rpAcc">' + opt(accs().map(function (a) { return { v: a.id, l: a.name }; }), '', 'Tidak (sudah dibayar sebelumnya)') + '</select>') + '</div>';
    var c = L.calcRepack(RP);
    h += '<div class="alert ' + (c.shrink < 0 ? 'bad' : '') + '">Isi hasil: <b>' + num(c.content) + ' ' + esc(baseUnit(src)) + '</b> dari ' + num(c.qty) + ' · Susut: <b>' + num(c.shrink) + ' ' + esc(baseUnit(src)) + ' (' + pct(c.shrinkPct) + ')</b>' +
      (cost ? '<br>Total biaya: ' + rp(c.total) + ' (bahan ' + rp(c.matCost) + ' + biaya ' + rp(c.extra) + ')' + c.outs.map(function (o) { return '<br>→ HPP ' + esc(prod(o.pid).name) + ': <b>' + rp(o.unitCost) + '</b> per ' + esc(baseUnit(prod(o.pid))); }).join('') : '') + '</div>';
    h += '<div class="row end"><button class="btn" data-act="rpSave">Simpan kemas ulang</button></div>';
  }
  h += '</div>';
  var hist = sortBy(DB.all('repacks'), function (r) { return r.date; }, true).slice(0, 50), boss = isBoss();
  var pm = period({ p: 'month' }), mon = DB.all('repacks').filter(function (r) { return !r.void && r.date >= pm.from && r.date <= pm.to; }), byS = {};
  mon.forEach(function (r) { var k = r.src; byS[k] = byS[k] || { q: 0, v: 0, n: r.srcName }; byS[k].q += Math.max(0, nz(r.shrink)); byS[k].v += repackLoss(r); });
  if (mon.length) h += '<div class="card flat"><b>Susut bulan ini</b> (pecah/tercecer saat kemas ulang/sortir): ' + Object.keys(byS).map(function (k) { var sp = prod(k); return esc(byS[k].n) + ' <b>' + num(r2(byS[k].q)) + ' ' + esc(sp ? baseUnit(sp) : '') + '</b>' + (cost ? ' (' + rp(byS[k].v) + ')' : ''); }).join(' · ') +
    (cost ? '<div class="mu" style="font-size:12px">Nilainya sudah masuk ke harga modal (HPP) hasil kemasan, jadi terbaca di laba kotor saat barangnya terjual.</div>' : '') + '</div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>No / tanggal</th><th>Bahan</th><th>Hasil</th><th class="num">Susut</th>' + (cost ? '<th class="num">Nilai susut</th><th class="num">Total biaya</th>' : '') + '</tr>';
  hist.forEach(function (r) {
    var s = prod(r.src);
    h += '<tr' + (r.void ? ' style="opacity:.55;text-decoration:line-through"' : '') + '><td>' + esc(r.no) + '<div class="mu">' + fdt(r.date) + '</div>' + (r.void ? '<span class="tag bad" style="text-decoration:none">dibatalkan</span>' : boss ? '<button class="btn o sm" data-act="rpVoid" data-id="' + r.id + '" style="margin-top:4px">✕ Batalkan</button>' : '') + '</td><td>' + esc(r.srcName) + ' ' + esc(fmtQty(s, r.qty)) + '</td><td>' + r.outs.map(function (o) { var p = prod(o.pid); return esc(p ? p.name : '') + ' × ' + num(o.qty); }).join('<br>') + '</td><td class="num">' + num(r.shrink) + ' ' + esc(s ? baseUnit(s) : '') + (r.qty > 0 && r.shrink > 0 ? '<div class="mu">' + pct(r.shrink / r.qty) + '</div>' : '') + '</td>' + (cost ? '<td class="num">' + rp(repackLoss(r)) + '</td><td class="num">' + rp(r.total) + '</td>' : '') + '</tr>';
  });
  return h + '</table>' + (hist.length ? '' : empty('Belum ada kemas ulang')) + '</div></div>';
}
// nilai susut kemas ulang = bagian biaya untuk isi yang hilang (sudah dibebankan ke HPP hasil)
function repackLoss(r) { return nz(r.qty) > 0 ? Math.round(Math.max(0, nz(r.shrink)) * nz(r.total) / nz(r.qty)) : 0; }
function rpRead() {
  if (!$('rpSrc')) return;
  var newSrc = $('rpSrc').value;
  if (newSrc !== RP.src) { RP.src = newSrc; RP.outs = []; var src = prod(newSrc); if (src) DB.all('products').forEach(function (p) { if (p.repackOf && p.repackOf.pid === src.id) RP.outs.push({ pid: p.id, size: p.repackOf.size, qty: 0 }); }); if (!RP.outs.length) RP.outs.push({ pid: '', size: 0, qty: 0 }); RP.qty = nz($('rpQty').value); return; }
  RP.qty = nz($('rpQty').value);
  document.querySelectorAll('.rpP').forEach(function (s, i) { RP.outs[i] = { pid: s.value, size: nz(document.querySelectorAll('.rpS')[i].value), qty: nz(document.querySelectorAll('.rpQ')[i].value) }; });
  if ($('rpK')) RP.extra = { kemasan: nz($('rpK').value), tenaga: nz($('rpT').value), lain: nz($('rpL').value) };
}
ACT.rpChange = function () { rpRead(); render(); };
ACT.rpAdd = function () { rpRead(); RP.outs.push({ pid: '', size: 0, qty: 0 }); render(); };
ACT.rpDel = function (el) { rpRead(); RP.outs.splice(+el.dataset.i, 1); render(); };
ACT.rpSave = function () {
  rpRead(); var d = Object.assign({}, RP, { payAcc: $('rpAcc') ? $('rpAcc').value : '' });
  if (!isBoss()) d.extra = {};
  try { L.repack(d).then(function () { RP = { src: '', qty: 0, outs: [], extra: {} }; toast('Kemas ulang tersimpan'); render(); }); } catch (e) { toast(e.message, true); }
};

/* ---------- stock opname ---------- */
function invOpname(q) {
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false && (!q.cat || p.cat === q.cat); }), function (p) { return (p.location || '') + p.name; });
  var cats = {}; DB.all('products').forEach(function (p) { if (p.cat) cats[p.cat] = 1; });
  var last = S().lastOpname || (DB.get('settings', 'main') || {}).lastOpname;
  var h = '<div class="card"><p class="mu">Hitung barang fisik, isi kolom "Hasil hitung" (dalam satuan dasar). Kosongkan yang tidak dihitung. Selisih otomatis dicatat sebagai pergerakan "Stock opname", lengkap dengan stok sebelum → sesudah. Isi <b>Keterangan</b> per produk untuk alasan selisihnya (lihat lagi di Riwayat pergerakan, jenis Stock opname).' + (last ? ' Opname terakhir: ' + fdate(last) + '.' : '') + '</p>' +
    '<div class="row"><select data-ch="invMF" data-k="cat" style="width:auto">' + opt(Object.keys(cats).sort(), q.cat, 'Semua kategori') + '</select><button class="btn o" data-act="opPrint">🖨 Cetak lembar hitung</button></div></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Produk</th><th>Lokasi</th><th class="num">Stok di aplikasi</th><th>Hasil hitung</th><th class="num">Selisih</th><th>Keterangan</th></tr>';
  ps.forEach(function (p) {
    h += '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.location || '') + '</td><td class="num">' + num(p.stock) + ' ' + esc(baseUnit(p)) + (fmtQty(p, p.stock) !== num(p.stock) + ' ' + baseUnit(p) ? '<div class="mu" style="font-size:12px">= ' + esc(fmtQty(p, p.stock)) + '</div>' : '') + (unitsOf(p).some(function (u) { return u.f > 1; }) ? '<div class="mu" style="font-size:11px">' + unitsOf(p).filter(function (u) { return u.f > 1; }).map(function (u) { return '1 ' + esc(u.n) + ' = ' + num(u.f) + ' ' + esc(baseUnit(p)); }).join(' · ') + '</div>' : '') + '</td><td><input type="number" step="any" class="opC" data-id="' + p.id + '" data-in="opDiff" style="width:110px"> ' + esc(baseUnit(p)) + '</td><td class="num" id="opD_' + p.id + '"></td><td><input class="opK" data-id="' + p.id + '" placeholder="misal: pecah 3, salah hitung" style="min-width:150px"></td></tr>';
  });
  return h + '</table></div></div>' + fld('Catatan', '<input id="opNote" placeholder="contoh: opname akhir bulan">') +
    (isBoss() ? '<label class="f inl" style="margin:8px 0"><input type="checkbox" id="opAwal"> <span><b>Penyesuaian data awal / koreksi salah input</b>: samakan stok tanpa dihitung untung/rugi</span></label><p class="mu" style="margin-top:0;font-size:12px">Pakai saat masa penyesuaian data (stok awal, data lama, salah input satuan). Tidak mengubah kas, rekening, utang, atau laporan penjualan; selisihnya juga tidak masuk laporan Laba rugi. Untuk opname rutin (barang hilang/susut), jangan dicentang supaya kerugiannya tercatat.</p>' : '') +
    '<div class="row end"><button class="btn" data-act="opSave">Simpan hasil opname</button></div>';
}
ACT.opDiff = function (el) { var p = prod(el.dataset.id), d = el.value === '' ? '' : r2(nz(el.value) - nz(p.stock)); $('opD_' + p.id).innerHTML = d === '' ? '' : '<span class="' + (d < 0 ? 'bad' : d > 0 ? 'ok' : '') + '">' + (d > 0 ? '+' : '') + num(d) + '</span>'; };
ACT.opSave = function () {
  var counts = []; document.querySelectorAll('.opC').forEach(function (i) { var k = document.querySelector('.opK[data-id="' + i.dataset.id + '"]'); if (i.value !== '') counts.push({ pid: i.dataset.id, counted: nz(i.value), note: k ? k.value.trim() : '' }); });
  if (!counts.length) return toast('Belum ada hasil hitung', true);
  var awal = !!($('opAwal') && $('opAwal').checked), note = $('opNote') ? $('opNote').value : '';
  confirmBox('Simpan hasil opname untuk ' + counts.length + ' produk? Stok di aplikasi akan disamakan dengan hasil hitung.' + (awal ? '<br><b>Penyesuaian data awal:</b> selisih tidak dihitung sebagai untung/rugi, kas dan rekening tidak berubah.' : '<br><span class="mu">Selisih dicatat di laporan Laba rugi (barang hilang/susut).</span>'), 'Simpan', function () {
    L.opname(counts, note, awal).then(function (n) { toast(n + ' produk disesuaikan'); render(); });
  });
};
ACT.opPrint = function () {
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return (p.location || '') + p.name; });
  printHTML('<div style="padding:10mm;font:12px sans-serif;color:#000"><h2>Lembar stock opname ' + esc(S().storeName) + ' · ' + fdate(Date.now()) + '</h2><table border="1" cellspacing="0" cellpadding="4" style="width:100%"><tr><th>Lokasi</th><th>Produk</th><th>Satuan</th><th>Hasil hitung</th><th>Catatan</th></tr>' +
    ps.map(function (p) { return '<tr><td>' + esc(p.location || '') + '</td><td>' + esc(p.name) + '</td><td>' + esc(baseUnit(p)) + '</td><td style="width:25%"></td><td style="width:25%"></td></tr>'; }).join('') + '</table></div>');
};

/* Kemas ulang / sortir untuk karyawan (tanpa modal & biaya). Owner/manager memakai tab Persediaan → Kemas ulang. */
page('kemas', { title: 'Kemas ulang / sortir', icon: '🔄', short: 'Kemas', render: function () { return invRepack(); } });
ACT.minDaysSave = function () {
  var d = Math.round(nz($('minDaysIn').value)); if (d < 1 || d > 30) return toast('Isi 1–30 hari', true);
  DB.upd('settings', 'main', { minDays: d }).then(function () { _perDayC.k = ''; toast('Stok minimum sekarang untuk ' + d + ' hari penjualan'); rerender(); });
};

ACT.movePhoto = function (el) {
  var m = DB.get('moves', el.dataset.id), p = prod(m.pid), u = DB.all('users').filter(function (x) { return x.email === m.by; })[0];
  modal('Foto bukti: ' + (MOVE_TYPES[m.type] || m.type), '<p><b>' + esc(p ? p.name : m.pid) + '</b> ' + esc(fmtQty(p, Math.abs(m.qty))) + '<br><span class="mu">' + fdt(m.date) + ' · oleh ' + esc((u && u.name) || m.by || '') + (m.note ? ' · ' + esc(m.note) : '') + '</span></p>' +
    '<img src="' + esc(m.photo) + '" style="max-width:100%;border-radius:8px">');
};

/* ---------- ambil barang pribadi owner (beberapa barang sekaligus) ---------- */
var PVG = { rows: [], note: '' };
ACT.priveGoods = function () { PVG = { rows: [{ pid: '', unit: '', qty: 1 }], note: '', who: isBoss() ? (ME.name || 'Owner') : 'Owner', wal: typeof kkOn === 'function' && kkOn() ? kkDef().goodsWallet : '' }; pvgForm(); };
function pvgKeep() { PVG.note = $('pvN').value; if ($('pvW')) PVG.who = $('pvW').value; if ($('pvKW')) PVG.wal = $('pvKW').value; }
function pvgForm() {
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return p.name; }), ctx = L.ctx(), tot = 0, cost = canCost(), kk = typeof kkOn === 'function' && kkOn() && kkMeta();
  var rows = PVG.rows.map(function (r, i) {
    var p = prod(r.pid), u = p ? (r.unit || p.saleUnit || baseUnit(p)) : '', base = p ? nz(r.qty) * (unitOf(p, u).f || 1) : 0, v = p && base > 0 ? L.lotOut([], ctx, p.id, base).cost : 0; tot += v; r.unit = u;
    return '<tr><td class="stH"><select class="pvP" data-i="' + i + '">' + opt([{ v: '', l: '— pilih barang —' }].concat(ps.map(function (x) { return { v: x.id, l: x.name + ' (stok ' + fmtQty(x, x.stock) + ')' }; })), r.pid) + '</select></td>' +
      '<td data-l="Satuan"><select class="pvU" data-i="' + i + '">' + (p ? opt(unitsOf(p).map(function (x) { return x.n; }), u) : '') + '</select></td>' +
      '<td data-l="Jumlah"><input type="number" step="any" min="0" class="pvQ" data-i="' + i + '" value="' + r.qty + '" style="max-width:90px"></td>' +
      (cost ? '<td class="num" data-l="Nilai modal">' + rp(v) + '</td>' : '') + (kk ? '<td data-l="Kategori keluarga">' + kkCatSel('class="pvC" data-i="' + i + '"', r.cat || (r.pid && kkLastCat(r.pid)) || kkDef().goodsCat) + '</td>' : '') + '<td><button class="btn o sm" data-act="pvgDel" data-i="' + i + '">✕</button></td></tr>';
  }).join('');
  modal('👤 Ambil barang pribadi', '<p class="mu">Barang toko diambil owner untuk keperluan pribadi. Stok berkurang, dinilai dengan <b>harga modal</b>, dicatat sebagai ambil pribadi (prive). Tidak dihitung omzet dan tidak mengurangi laba.</p>' +
    '<div class="tw"><table class="stack"><tr><th>Barang</th><th>Satuan</th><th>Jumlah</th>' + (cost ? '<th class="num">Nilai modal</th>' : '') + (kk ? '<th>🏠 Kategori keluarga</th>' : '') + '<th></th></tr>' + rows + '</table></div>' +
    '<button class="btn o sm" data-act="pvgAdd">+ Barang</button>' + (isBoss() ? '' : fld('Diambil oleh', '<input id="pvW" value="' + esc(PVG.who || 'Owner') + '">')) + fld('Keterangan', '<input id="pvN" value="' + esc(PVG.note) + '" placeholder="misal: untuk rumah">') + (kk ? fld('🏠 Dompet di keuangan keluarga', kkWalSel('id="pvKW"', PVG.wal)) : '') +
    (cost ? '<div class="alert" style="margin:8px 0">Total nilai (harga modal): <b style="font-size:18px">' + rp(tot) + '</b></div>' : '') +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="pvGo">Simpan</button></div>');
  document.querySelectorAll('.pvP').forEach(function (x) { x.onchange = function () { pvgKeep(); var r = PVG.rows[+x.dataset.i]; r.pid = x.value; r.unit = ''; r.cat = ''; pvgForm(); }; });
  document.querySelectorAll('.pvU').forEach(function (x) { x.onchange = function () { pvgKeep(); PVG.rows[+x.dataset.i].unit = x.value; pvgForm(); }; });
  document.querySelectorAll('.pvQ').forEach(function (x) { x.onchange = function () { pvgKeep(); PVG.rows[+x.dataset.i].qty = x.value; pvgForm(); }; });
  document.querySelectorAll('.pvC').forEach(function (x) { x.onchange = function () { PVG.rows[+x.dataset.i].cat = x.value; }; });
  $('pvGo').onclick = function () {
    pvgKeep(); var btn = this, rows = PVG.rows.filter(function (r) { return r.pid && nz(r.qty) > 0; }).map(function (r) { var p = prod(r.pid), o = { pid: r.pid, qty: nz(r.qty) * (unitOf(p, r.unit).f || 1) }; if (kk) { var cs = document.querySelector('.pvC[data-i="' + PVG.rows.indexOf(r) + '"]'); o.x = { kkCat: cs ? cs.value : (r.cat || ''), kkWal: PVG.wal || '' }; } return o; });
    if (!rows.length) return toast('Pilih barang dan jumlahnya', true);
    var short = rows.filter(function (r) { return r.qty > nz(prod(r.pid).stock) + 1e-9; })[0];
    if (short && !confirm('Stok ' + prod(short.pid).name + ' di aplikasi kurang dari jumlah yang diambil. Tetap simpan?')) return;
    btn.disabled = true;
    try { L.adjustMany(rows, 'prive', (isBoss() ? '' : 'Diambil ' + (PVG.who || 'owner') + ', dicatat kasir ' + (ME.name || '') + (PVG.note ? ' · ' : '')) + (PVG.note || (isBoss() ? 'Diambil pribadi owner' : ''))).then(function (r) { closeModal(); toast('Tercatat: ambil barang pribadi ' + (cost ? rp(r.total) : '') + ' (' + r.names.length + ' barang)'); }).catch(function (e) { btn.disabled = false; toast(e.message, true); }); }
    catch (e) { btn.disabled = false; toast(e.message, true); }
  };
}
ACT.pvgAdd = function () { pvgKeep(); PVG.rows.push({ pid: '', unit: '', qty: 1 }); pvgForm(); };
ACT.pvgDel = function (el) { pvgKeep(); PVG.rows.splice(+el.dataset.i, 1); if (!PVG.rows.length) PVG.rows.push({ pid: '', unit: '', qty: 1 }); pvgForm(); };

// daftar stok menipis untuk grup: hanya nama produk & stok sekarang
function lowText() {
  var low = sortBy(lowStock(), function (p) { return (p.cat || '') + p.name.toLowerCase(); }), cat = null, t = '*STOK MENIPIS* · ' + (S().storeName || '') + '\n' + fdt(Date.now()) + '\n';
  low.forEach(function (p) { if (p.cat !== cat) { cat = p.cat; t += '\n_' + (cat || 'Lainnya') + '_\n'; } t += '• ' + p.name + ': ' + (nz(p.stock) <= 0 ? '*habis*' + (nz(p.stock) < 0 ? ' (' + fmtQty(p, p.stock) + ')' : '') : fmtQty(p, p.stock)) + '\n'; });
  return t.trim();
}
ACT.lowCopy = function () { var t = lowText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Daftar stok disalin'); }, function () { modal('Salin manual', '<textarea style="width:100%;height:300px">' + esc(t) + '</textarea>'); }); };
ACT.lowWa = function () { window.open(waShare(lowText()), '_blank'); };

/* produk laku diurutkan dari yang paling laku + stok + batas minimum untuk N hari ke depan */
function lkRows(days, ahead) {
  var ps = L.productSales({ from: dayStart(Date.now()) - (days - 1) * DAY, to: dayStart(Date.now()) + DAY }), by = {};
  ps.forEach(function (x) { by[x.pid] = x; });
  return sortBy(DB.all('products').filter(function (p) { return p.active !== false && by[p.id] && by[p.id].qty > 0; }).map(function (p) {
    var x = by[p.id], per = Math.round(x.qty / days * 10) / 10, min = Math.ceil(x.qty / days * ahead - 1e-9), st = nz(p.stock); // minimum dibulatkan ke atas (satuan terkecil utuh)
    return { p: p, sold: x.qty, tx: x.tx, omzet: x.omzet, per: per, min: min, stock: st, short: Math.max(0, min - st), cover: per > 0 ? st / per : null };
  }), function (r) { return -r.omzet; });
}
function invLaku(q) {
  var days = Math.max(1, Math.round(nz(q.d) || 7)), ahead = Math.max(1, nz(q.n) || 2), sortK = q.o || 'omzet', f = q.f || '';
  var rows = lkRows(days, ahead);
  if (sortK === 'qty') rows = sortBy(rows, function (r) { return -r.tx; });
  if (f === 'kurang') rows = rows.filter(function (r) { return r.short > 0; });
  var nShort = lkRows(days, ahead).filter(function (r) { return r.short > 0; }).length;
  var h = '<div class="card"><p class="mu" style="margin:0 0 8px">Produk yang terjual, diurutkan dari yang paling laku. <b>Minimum ' + num(ahead) + ' hari</b> = rata-rata terjual per hari × ' + num(ahead) + '. Merah = stok di bawah minimum.</p><div class="fr">' +
    fld('Rekap penjualan (hari ke belakang)', '<div class="row" style="gap:4px"><input type="number" min="1" step="1" value="' + days + '" data-ch="lkF" data-k="d" style="width:70px">' + [3, 7, 14, 30].map(function (n) { return '<button class="btn ' + (n === days ? '' : 'o ') + 'sm" data-act="lkSet" data-k="d" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div>') +
    fld('Stok minimum untuk (hari ke depan)', '<div class="row" style="gap:4px"><input type="number" min="1" step="1" value="' + ahead + '" data-ch="lkF" data-k="n" style="width:70px">' + [1, 2, 3, 7].map(function (n) { return '<button class="btn ' + (n === ahead ? '' : 'o ') + 'sm" data-act="lkSet" data-k="n" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div>') +
    fld('Urutkan', '<select data-ch="lkF" data-k="o">' + opt([{ v: 'omzet', l: 'Paling laku (omzet)' }, { v: 'qty', l: 'Paling sering dibeli (jumlah nota)' }], sortK) + '</select>') +
    fld('Tampilkan', '<select data-ch="lkF" data-k="f">' + opt([{ v: '', l: 'Semua yang laku' }, { v: 'kurang', l: 'Hanya di bawah minimum (' + nShort + ')' }], f) + '</select>') + '</div></div>';
  if (!rows.length) return h + '<div class="card">' + empty(f ? 'Semua stok di atas minimum ✔' : 'Belum ada penjualan dalam ' + days + ' hari terakhir') + '</div>';
  h += '<div class="card flat"><div class="row" style="gap:6px;margin-bottom:8px"><button class="btn o sm" data-act="lkCopy">📋 Salin</button><button class="btn g sm" data-act="lkWa">💬 Kirim ke WhatsApp</button></div><div class="tw"><table class="stack"><tr><th>Produk</th><th class="num">Terjual ' + days + ' hari</th><th class="num">Rata-rata / hari</th><th class="num">Stok tersedia</th><th class="num">Minimum ' + num(ahead) + ' hari</th><th class="num">Status</th></tr>' +
    rows.map(function (r, i) {
      var p = r.p, bad = r.short > 1e-9;
      return '<tr' + (bad ? ' style="background:rgba(200,40,40,.06)"' : '') + '><td class="stH"><b>' + (i + 1) + '. ' + esc(p.name) + '</b><div class="mu" style="font-size:12px">' + esc(p.cat || '') + ' · ' + r.tx + ' nota</div></td>' +
        '<td class="num" data-l="Terjual">' + esc(fmtQty(p, r.sold)) + '</td><td class="num" data-l="Rata-rata / hari">' + esc(fmtQty(p, r.per)) + '</td>' +
        '<td class="num" data-l="Stok tersedia"' + (bad ? ' style="color:var(--bad,#c62828);font-weight:700"' : '') + '>' + (r.stock <= 0 ? '<b class="bad">habis</b>' : esc(fmtQty(p, r.stock))) + '</td>' +
        '<td class="num" data-l="Minimum">' + esc(fmtQty(p, r.min)) + '</td>' +
        '<td class="num" data-l="Status">' + (bad ? '<b class="bad">kurang ' + esc(fmtQty(p, r.short)) + '</b>' : '<span class="ok">aman</span>') + (r.cover != null ? '<div class="mu" style="font-size:12px">cukup ±' + num(Math.max(0, Math.floor(r.cover * 10) / 10)) + ' hari</div>' : '') + '</td></tr>';
    }).join('') + '</table></div></div>';
  return h;
}
ACT.lkF = function (el) { var o = {}; o[el.dataset.k] = el.value; go(link(CUR.page, Object.assign({}, CUR.q, { tab: 'laku' }, o))); };
ACT.lkSet = function (el) { var o = {}; o[el.dataset.k] = el.dataset.v; go(link(CUR.page, Object.assign({}, CUR.q, { tab: 'laku' }, o))); };
function lkText() {
  var q = CUR.q, days = Math.max(1, Math.round(nz(q.d) || 7)), ahead = Math.max(1, nz(q.n) || 2), rows = lkRows(days, ahead);
  if (q.o === 'qty') rows = sortBy(rows, function (r) { return -r.tx; });
  if (q.f === 'kurang') rows = rows.filter(function (r) { return r.short > 0; });
  return ('*PRODUK LAKU & STOK* · ' + (S().storeName || '') + '\n' + fdt(Date.now()) + '\nPenjualan ' + days + ' hari terakhir · minimum untuk ' + num(ahead) + ' hari\n\n' +
    rows.map(function (r, i) { var p = r.p; return (i + 1) + '. ' + p.name + '\n   Stok: ' + (r.stock <= 0 ? '*habis*' : fmtQty(p, r.stock)) + ' · min ' + fmtQty(p, r.min) + (r.short > 0 ? ' · ⚠️ *kurang ' + fmtQty(p, r.short) + '*' : ' ✔'); }).join('\n')).trim();
}
ACT.lkCopy = function () { var t = lkText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Disalin'); }, function () { modal('Salin manual', '<textarea style="width:100%;height:300px">' + esc(t) + '</textarea>'); }); };
ACT.lkWa = function () { window.open(waShare(lkText()), '_blank'); };

ACT.rpVoid = function (el) {
  var r = DB.get('repacks', el.dataset.id); if (!r) return;
  modal('Batalkan kemas ulang ' + esc(r.no) + '?', '<p><b>' + esc(r.srcName) + '</b> ' + esc(fmtQty(prod(r.src), r.qty)) + ' dikembalikan ke stok (modal semula). Hasil kemasan ditarik lagi dari stok: ' + (r.outs || []).map(function (o) { var p = prod(o.pid); return '<b>' + esc(p ? p.name : '?') + '</b> ' + esc(fmtQty(p, o.qty)); }).join(', ') + '.' + (r.payAcc && nz(r.total) ? ' Biaya kemas yang dibayar dikembalikan ke ' + esc(accName(r.payAcc)) + '.' : '') + '</p>' +
    '<p class="mu">Bisa dibatalkan selama stok hasil kemasan masih cukup (belum terjual).</p>' + fld('Alasan', '<input id="rvW" placeholder="misal: input dobel">') +
    '<div class="row end"><button class="btn o" data-act="closeModal">Tidak</button><button class="btn r" id="rvGo">Batalkan kemas ulang</button></div>');
  $('rvGo').onclick = function () { var b = this; b.disabled = true; try { L.repackVoid(r, $('rvW').value.trim()).then(function () { closeModal(); toast('Kemas ulang dibatalkan'); rerender(); }).catch(function (e) { b.disabled = false; toast(e.message, true); }); } catch (e) { b.disabled = false; toast(e.message, true); } };
};
