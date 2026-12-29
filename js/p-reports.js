/* p-reports.js: laporan & analitik bisnis */
page('reports', {
  title: 'Laporan', icon: '📊',
  render: function (q) {
    var t = q.tab || 'omzet';
    var h = tabs('reports', t, [['omzet', 'Omzet'], ['rekap', 'Rekap penjualan'], ['jam', 'Jam ramai'], ['pl', 'Laba rugi'], ['cf', 'Arus kas'], ['produk', 'Produk'], ['stok', 'Persediaan'], ['kanal', 'Kanal & pelanggan'], ['hutang', 'Utang & piutang'], ['biaya', 'Pengeluaran']].concat(canCost() ? [['laba', '💰 Laba bersih']] : []).concat(isBoss() ? [['selisih', '⚖️ Selisih kasir & stok']] : []).concat([['bulan', '📅 Tutup bulan']]), q);
    if (t === 'laba' && !q.p) q = Object.assign({}, q, { p: 'yesterday' });
    return h + periodBar('reports', q) + ({ laba: rpLaba, omzet: rpOmzet, rekap: rpRekap, jam: rpJam, pl: rpPL, cf: rpCF, produk: rpProd, stok: rpStock, kanal: rpChannel, hutang: rpDebt, biaya: rpExp, selisih: rpSelisih, bulan: rpMonth }[t] || rpOmzet)(q, period(q));
  }
});
function bars(rows, fmt) { // rows: [{l, v, hi}]
  var mx = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([1]));
  return '<div class="bars">' + rows.map(function (r) { return '<div class="bw" title="' + esc(r.l + ': ' + (fmt || rp)(r.v)) + '"><div class="bv">' + (rows.length <= 14 ? (fmt || shortRp)(r.v) : '') + '</div><div class="bar' + (r.hi ? ' today' : '') + '" style="height:' + Math.max(1, r.v / mx * 100) + '%"></div><div class="bl">' + esc(r.l) + '</div></div>'; }).join('') + '</div>';
}
function shortRp(n) { n = nz(n); return Math.abs(n) >= 1e6 ? num(n / 1e6, 1) + 'jt' : Math.abs(n) >= 1e3 ? num(n / 1e3, 0) + 'rb' : num(n, 0); }
function rpOmzet(q, pr) {
  var sm = L.summary(pr), cost = canCost(), g = q.g || (pr.to - pr.from > 400 * DAY ? 'year' : pr.to - pr.from > 62 * DAY ? 'month' : pr.to - pr.from > 21 * DAY ? 'week' : 'day');
  function key(ts) {
    var d = new Date(ts);
    if (g === 'year') return String(d.getFullYear());
    if (g === 'month') return d.getFullYear() + '-' + p2(d.getMonth() + 1);
    if (g === 'week') { var m = new Date(dayStart(ts) - ((d.getDay() + 6) % 7) * DAY); return dk(m.getTime()); }
    return dk(ts);
  }
  var buckets = {}, order = [];
  for (var t = pr.from; t < pr.to; t += DAY) { var k = key(t); if (!buckets[k]) { buckets[k] = { omzet: 0, gp: 0, n: 0 }; order.push(k); } }
  sm.sales.forEach(function (s) { var b = buckets[key(s.date)]; if (b) { b.omzet += s.total - s.tax; b.gp += s.profit; b.n++; } });
  sm.rets.forEach(function (r) { var b = buckets[key(r.date)]; if (b) { b.omzet -= r.amount; b.gp -= r.amount - (r.restock ? r.costBack : 0); } });
  function lbl(k) { return g === 'year' ? k : g === 'month' ? k.slice(5) + '/' + k.slice(2, 4) : g === 'week' ? 'mg ' + fdate(fromDk(k)).slice(0, 5) : k.slice(8) + '/' + k.slice(5, 7); }
  var h = '<div class="grid g4" style="margin-bottom:14px"><div class="stat"><div class="k">Omzet bersih</div><div class="v">' + rp(sm.omzet) + '</div><div class="s">' + sm.count + ' transaksi · retur ' + rp(sm.ret) + '</div></div>' +
    '<div class="stat"><div class="k">Rata-rata per transaksi</div><div class="v">' + rp(sm.avg) + '</div></div>' +
    (cost ? '<div class="stat"><div class="k">Laba kotor</div><div class="v">' + rp(sm.gp) + '</div><div class="s">margin ' + pct(sm.margin) + '</div></div><div class="stat"><div class="k">Laba bersih</div><div class="v ' + (sm.net < 0 ? 'bad' : 'ok') + '">' + rp(sm.net) + '</div></div>' :
      '<div class="stat"><div class="k">Total diskon</div><div class="v">' + rp(sm.disc) + '</div></div>') + '</div>';
  h += '<div class="card"><div class="row"><h3 style="flex:1;margin:0">Omzet per ' + { day: 'hari', week: 'minggu', month: 'bulan', year: 'tahun' }[g] + '</h3><select data-ch="rpG" style="width:auto">' + opt([{ v: 'day', l: 'Harian' }, { v: 'week', l: 'Mingguan' }, { v: 'month', l: 'Bulanan' }, { v: 'year', l: 'Tahunan' }], g) + '</select></div>' +
    bars(order.map(function (k) { return { l: lbl(k), v: buckets[k].omzet, hi: k === key(Date.now()) }; })) + '</div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Periode</th><th class="num">Transaksi</th><th class="num">Omzet</th>' + (cost ? '<th class="num">Laba kotor</th><th class="num">Margin</th>' : '') + '</tr>' +
    order.slice().reverse().map(function (k) { var b = buckets[k]; return '<tr><td>' + lbl(k) + '</td><td class="num">' + b.n + '</td><td class="num">' + rp(b.omzet) + '</td>' + (cost ? '<td class="num">' + rp(b.gp) + '</td><td class="num">' + (b.omzet ? pct(b.gp / b.omzet) : '-') + '</td>' : '') + '</tr>'; }).join('') + '</table></div></div>';
  return h;
}
ACT.rpG = function (el) { go(link('reports', Object.assign({}, CUR.q, { g: el.value }))); };
function rpPL(q, pr) {
  if (!canCost()) return '<div class="alert">Laporan laba rugi hanya untuk pengguna yang boleh melihat harga modal.</div>';
  var sm = L.summary(pr), r = function (l, v, b, cls) { return '<tr><td' + (b ? ' style="font-weight:700"' : '') + '>' + l + '</td><td class="num ' + (cls || '') + '"' + (b ? ' style="font-weight:700"' : '') + '>' + rp(v) + '</td></tr>'; };
  var h = '<div class="card" style="max-width:720px"><h3>Laba rugi ' + pr.label + '</h3><table>' +
    r('Penjualan kotor (tanpa pajak)', sm.gross) + r('Retur penjualan', -sm.ret) + r('Omzet bersih', sm.omzet, true) +
    r('Harga pokok penjualan (HPP)', -sm.hpp) + r('LABA KOTOR', sm.gp, true) + '<tr><td colspan="2" class="mu">Margin kotor ' + pct(sm.margin) + '</td></tr>' +
    r('Barang rusak / kedaluwarsa / selisih opname', -sm.loss) + (function () { var v = sum(DB.all('repacks').filter(function (x) { return !x.void && x.date >= pr.from && x.date <= pr.to; }), repackLoss); return v ? '<tr><td colspan="2" class="mu" style="font-size:12px">ℹ️ Susut kemas ulang/sortir periode ini ' + rp(v) + ' — sudah termasuk di HPP (tidak dikurangi lagi).</td></tr>' : ''; })() + r('Komisi reseller & dropshipper', -sm.commission);
  sortBy(Object.keys(sm.expCats).filter(function (k) { return k !== 'Komisi'; }), function (k) { return -sm.expCats[k]; }).forEach(function (k) { h += r('Biaya ' + esc(k), -sm.expCats[k]); });
  if (sm.other) h += r('Pemasukan lain', sm.other);
  h += r('LABA BERSIH', sm.net, true, sm.net < 0 ? 'bad' : 'ok') + '</table>';
  if (sm.tax) h += '<p class="mu">Pajak dipungut (' + esc(S().taxName) + '): ' + rp(sm.tax) + ' (bukan pendapatan toko, disetor ke negara).</p>';
  h += '<p class="mu">Omzet dan laba dicatat terpisah. Setor modal, ambil pribadi (prive), pembelian stok, dan pembayaran utang <b>tidak</b> masuk laba rugi karena bukan pendapatan/biaya. Pembelian stok baru menjadi biaya (HPP) saat barangnya terjual.</p>';
  return h + '<button class="btn o" data-act="plCSV">⬇ CSV</button></div>';
}
ACT.plCSV = function () {
  var pr = period(CUR.q), sm = L.summary(pr), rows = [['Laba rugi', pr.label], ['Penjualan kotor', sm.gross], ['Retur', -sm.ret], ['Omzet bersih', sm.omzet], ['HPP', -sm.hpp], ['Laba kotor', sm.gp], ['Kerugian barang', -sm.loss], ['Komisi', -sm.commission]];
  Object.keys(sm.expCats).filter(function (k) { return k !== 'Komisi'; }).forEach(function (k) { rows.push(['Biaya ' + k, -sm.expCats[k]]); });
  rows.push(['Pemasukan lain', sm.other], ['Laba bersih', sm.net]);
  downloadFile('laba-rugi-' + dk(pr.from) + '.csv', toCSV(rows), 'text/csv');
};
function rpCF(q, pr) {
  var cash = DB.all('cash').filter(function (c) { return inPeriod(c.date, pr) && c.kind !== 'transfer' && !c.old; });
  var groups = { 'Operasional': ['dp', 'jual', 'piutang', 'retur_jual', 'beli', 'utang', 'retur_beli', 'biaya', 'kemas', 'lain', 'koreksi'], 'Pendanaan (modal, prive, pinjaman)': ['modal', 'prive', 'pinjam', 'bayar_pinjam'] };
  var h = '<div class="card" style="max-width:720px"><h3>Arus kas ' + pr.label + '</h3><table>', total = 0;
  Object.keys(groups).forEach(function (g) {
    var sub = 0; h += '<tr><th colspan="2">' + g + '</th></tr>';
    groups[g].forEach(function (k) { var v = sum(cash.filter(function (c) { return c.kind === k; }), function (c) { return c.amt; }); if (!v) return; sub += v; h += '<tr><td>' + esc(CASH_KINDS[k]) + '</td><td class="num ' + (v < 0 ? 'bad' : 'ok') + '">' + rp(v) + '</td></tr>'; });
    h += '<tr><td><b>Arus kas ' + g.toLowerCase() + '</b></td><td class="num"><b>' + rp(sub) + '</b></td></tr>'; total += sub;
  });
  h += '<tr><td><b>KENAIKAN / PENURUNAN KAS</b></td><td class="num"><b class="' + (total < 0 ? 'bad' : 'ok') + '">' + rp(total) + '</b></td></tr></table>';
  h += '<h3 style="margin-top:14px">Per akun</h3><table class="stack"><tr><th>Akun</th><th class="num">Masuk</th><th class="num">Keluar</th><th class="num">Saldo sekarang</th></tr>';
  var all = DB.all('cash').filter(function (c) { return inPeriod(c.date, pr); });
  accs().forEach(function (a) { var cs = all.filter(function (c) { return c.acc === a.id; }); h += '<tr><td class="stH"><b>' + esc(a.name) + '</b></td><td class="num ok" data-l="Masuk">' + rp(sum(cs.filter(function (c) { return c.amt > 0; }), function (c) { return c.amt; })) + '</td><td class="num bad" data-l="Keluar">' + rp(-sum(cs.filter(function (c) { return c.amt < 0; }), function (c) { return c.amt; })) + '</td><td class="num" data-l="Saldo sekarang"><b>' + rp(a.balance) + '</b></td></tr>'; });
  return h + '</table></div>';
}
function rpProd(q, pr) {
  var cost = canCost(), ps = L.productSales(pr), sort = q.sort || 'qty';
  var byId = {}; ps.forEach(function (x) { byId[x.pid] = x; });
  var sorters = { qty: function (x) { return -x.omzet; }, profit: function (x) { return -x.profit; }, margin: function (x) { return -x.margin; } };
  var list = sortBy(ps, sorters[sort] || sorters.qty);
  var h = '<div class="card row"><span>Urutkan:</span><select data-ch="rpSort" style="width:auto">' + opt([{ v: 'qty', l: 'Terlaris (omzet)' }].concat(cost ? [{ v: 'profit', l: 'Laba terbesar' }, { v: 'margin', l: 'Margin tertinggi' }] : []), sort) + '</select><span class="sp"></span><button class="btn o" data-act="prodRepCSV">⬇ CSV</button></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>#</th><th>Produk</th><th class="num">Terjual</th><th class="num">Transaksi</th><th class="num">Omzet</th>' + (cost ? '<th class="num">HPP</th><th class="num">Laba</th><th class="num">Margin</th>' : '') + '</tr>';
  list.forEach(function (x, i) {
    var p = prod(x.pid);
    h += '<tr><td>' + (i + 1) + '</td><td><a href="#" data-act="prodHist" data-pid="' + x.pid + '"><b>' + esc(x.name) + '</b></a>' + (cost && isBoss() && p ? '<div><a href="#" data-act="rkFixCost" data-pid="' + x.pid + '" style="font-size:12px;white-space:nowrap">✏️ perbaiki modal</a></div>' : '') + '</td><td class="num">' + esc(fmtQty(p, x.qty)) + '</td><td class="num">' + x.tx + '</td><td class="num">' + rp(x.omzet) + '</td>' + (cost ? '<td class="num">' + rp(x.hpp) + '</td><td class="num">' + rp(x.profit) + '</td><td class="num ' + (x.margin < 0.05 ? 'bad' : '') + '">' + pct(x.margin) + '</td>' : '') + '</tr>';
  });
  h += '</table>' + (list.length ? '' : empty('Belum ada penjualan')) + '</div></div>';
  // lambat / belum laku
  var days = Math.max(1, (pr.to - pr.from) / DAY);
  var slow = sortBy(DB.all('products').filter(function (p) { return p.active !== false && nz(p.stock) > 0; }).map(function (p) {
    var x = byId[p.id], perDay = x ? x.qty / days : 0; return { p: p, sold: x ? x.qty : 0, cover: perDay ? p.stock / perDay : Infinity, last: p.lastSold };
  }).filter(function (o) { return o.cover > 60; }), function (o) { return -(o.cover === Infinity ? 1e9 : o.cover); });
  h += '<div class="card"><h3>Lambat terjual / belum laku</h3><p class="mu">Produk yang stoknya cukup untuk lebih dari 60 hari dengan kecepatan jual di periode ini. Pertimbangkan promo, bundling, atau kurangi pembelian.</p><div class="tw"><table><tr><th>Produk</th><th class="num">Stok</th><th class="num">Terjual (periode)</th><th class="num">Stok cukup untuk</th><th>Terakhir laku</th>' + (cost ? '<th class="num">Modal tertahan</th>' : '') + '</tr>' +
    slow.slice(0, 50).map(function (o) { return '<tr><td>' + esc(o.p.name) + '</td><td class="num">' + esc(fmtQty(o.p, o.p.stock)) + '</td><td class="num">' + esc(fmtQty(o.p, o.sold)) + '</td><td class="num ' + (o.cover === Infinity ? 'bad' : 'warn') + '">' + (o.cover === Infinity ? 'belum laku' : num(o.cover, 0) + ' hari') + '</td><td>' + (o.last ? fdate(o.last) : '-') + '</td>' + (cost ? '<td class="num">' + rp(o.p.stock * nz(o.p.cost)) + '</td>' : '') + '</tr>'; }).join('') +
    '</table></div>' + (slow.length ? '' : '<p class="mu">Tidak ada.</p>') + '</div>';
  return h;
}
ACT.rpSort = function (el) { go(link('reports', Object.assign({}, CUR.q, { sort: el.value }))); };
ACT.prodRepCSV = function () {
  var pr = period(CUR.q), cost = canCost(), rows = [['Produk', 'Terjual (satuan dasar)', 'Satuan', 'Transaksi', 'Omzet'].concat(cost ? ['HPP', 'Laba', 'Margin'] : [])];
  L.productSales(pr).forEach(function (x) { var p = prod(x.pid); rows.push([x.name, r2(x.qty), p ? baseUnit(p) : '', x.tx, Math.round(x.omzet)].concat(cost ? [Math.round(x.hpp), Math.round(x.profit), r2(x.margin * 100) + '%'] : [])); });
  downloadFile('penjualan-produk-' + dk(pr.from) + '.csv', toCSV(rows), 'text/csv');
};
function rpStock(q, pr) {
  if (!canCost()) return '<div class="alert">Laporan nilai persediaan hanya untuk pengguna yang boleh melihat harga modal.</div>';
  var ps = DB.all('products').filter(function (p) { return p.active !== false; }), moves = DB.all('moves').filter(function (m) { return m.date >= pr.from; });
  var net = {}; moves.forEach(function (m) { net[m.pid] = (net[m.pid] || 0) + m.qty; });
  var sales = L.productSales(pr), sb = {}; sales.forEach(function (x) { sb[x.pid] = x; });
  var days = Math.max(1, (Math.min(pr.to, Date.now()) - pr.from) / DAY), totEnd = 0, totStart = 0, totHpp = 0;
  var rows = ps.map(function (p) {
    var end = Math.max(0, nz(p.stock)), afterTo = sum(moves.filter(function (m) { return m.pid === p.id && m.date >= pr.to; }), function (m) { return m.qty; });
    var endP = Math.max(0, nz(p.stock) - afterTo), start = Math.max(0, nz(p.stock) - nz(net[p.id]));
    var avgV = (start + endP) / 2 * nz(p.cost), hpp = sb[p.id] ? sb[p.id].hpp : 0, turn = avgV ? hpp / avgV : 0;
    totEnd += end * nz(p.cost); totStart += start * nz(p.cost); totHpp += hpp;
    return { p: p, val: end * nz(p.cost), turn: turn, dio: turn ? days / turn : Infinity };
  });
  var avgAll = (totStart + totEnd) / 2, turnAll = avgAll ? totHpp / avgAll : 0;
  var h = '<div class="grid g4" style="margin-bottom:14px"><div class="stat"><div class="k">Nilai persediaan sekarang</div><div class="v">' + rp(totEnd) + '</div></div><div class="stat"><div class="k">Nilai awal periode (perkiraan)</div><div class="v">' + rp(totStart) + '</div></div>' +
    '<div class="stat"><div class="k">Perputaran stok</div><div class="v">' + num(turnAll, 2) + 'x</div><div class="s">HPP ÷ rata-rata persediaan</div></div><div class="stat"><div class="k">Rata-rata hari stok habis</div><div class="v">' + (turnAll ? num(days / turnAll, 0) + ' hari' : '-') + '</div></div></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Produk</th><th class="num">Stok</th><th class="num">Nilai</th><th class="num">Porsi</th><th class="num">Perputaran</th><th class="num">Hari persediaan</th></tr>' +
    sortBy(rows, function (r) { return -r.val; }).map(function (r) { return '<tr><td>' + esc(r.p.name) + '</td><td class="num">' + esc(fmtQty(r.p, r.p.stock)) + '</td><td class="num">' + rp(r.val) + '</td><td class="num">' + pct(totEnd ? r.val / totEnd : 0) + '</td><td class="num">' + num(r.turn, 2) + 'x</td><td class="num ' + (r.dio > 60 ? 'warn' : '') + '">' + (r.dio === Infinity ? '-' : num(r.dio, 0)) + '</td></tr>'; }).join('') + '</table></div></div>';
  return h;
}
function rpChannel(q, pr) {
  var sm = L.summary(pr), cost = canCost(), ch = {}, cu = {}, pm = {};
  sm.sales.forEach(function (s) {
    var o = ch[s.channel] || (ch[s.channel] = { n: 0, omzet: 0, gp: 0 }); o.n++; o.omzet += s.total - s.tax; o.gp += s.profit;
    var cat = (DB.get('customers', s.custId) || {}).cat || 'Umum (tanpa nama)', c = cu[cat] || (cu[cat] = { n: 0, omzet: 0, gp: 0 }); c.n++; c.omzet += s.total - s.tax; c.gp += s.profit;
    (s.pays || []).forEach(function (p) { pm[p.m] = (pm[p.m] || 0) + p.amt; }); if (s.due) pm.tempo = (pm.tempo || 0) + s.due;
  });
  function tbl(title, o) {
    var tot = sum(Object.keys(o), function (k) { return o[k].omzet; });
    return '<div class="card"><h3>' + title + '</h3><div class="tw"><table><tr><th></th><th class="num">Transaksi</th><th class="num">Omzet</th><th></th>' + (cost ? '<th class="num">Laba kotor</th>' : '') + '</tr>' +
      sortBy(Object.keys(o), function (k) { return -o[k].omzet; }).map(function (k) { var x = o[k]; return '<tr><td>' + esc(k) + '</td><td class="num">' + x.n + '</td><td class="num">' + rp(x.omzet) + '</td><td style="width:25%"><div class="hbar"><i style="width:' + (tot ? x.omzet / tot * 100 : 0) + '%"></i></div></td>' + (cost ? '<td class="num">' + rp(x.gp) + '</td>' : '') + '</tr>'; }).join('') + '</table></div></div>'; + '</table></div>';
  }
  return '<div class="grid g2">' + tbl('Penjualan per kanal', ch) + tbl('Penjualan per kategori pelanggan', cu) + '</div>' +
    '<div class="card"><h3>Metode pembayaran</h3><table>' + Object.keys(pm).map(function (k) { return '<tr><td>' + k.toUpperCase() + '</td><td class="num">' + rp(pm[k]) + '</td></tr>'; }).join('') + '</table></div>' +
    '<p><a href="' + link('customers', { tab: 'top', p: CUR.q.p, from: CUR.q.from, to: CUR.q.to }) + '">Lihat penjualan per pelanggan →</a></p>';
}
function rpDebt() {
  var ar = L.receivables(), ap = L.payables(), now = Date.now(), lo = L.loans ? L.loans() : [];
  var loanCard = lo.length ? '<div class="card"><h3>Pinjaman toko: ' + rp(sum(lo, function (l) { return l.rest; })) + '</h3>' + aging(lo, function (l) { return l.rest; }) + '<p><a href="' + link('finance', { tab: 'pinjaman' }) + '">Detail pinjaman →</a></p></div>' : '';
  function aging(list, f) {
    var b = { 'Belum jatuh tempo': 0, '1–30 hari': 0, '31–60 hari': 0, '> 60 hari': 0 };
    list.forEach(function (x) { var d = daysBetween(x.dueDate || now, now), v = f(x); if (d <= 0) b['Belum jatuh tempo'] += v; else if (d <= 30) b['1–30 hari'] += v; else if (d <= 60) b['31–60 hari'] += v; else b['> 60 hari'] += v; });
    return '<table>' + Object.keys(b).map(function (k) { return '<tr><td>' + k + '</td><td class="num">' + rp(b[k]) + '</td></tr>'; }).join('') + '</table>';
  }
  return '<div class="grid g2"><div class="card"><h3>Piutang pelanggan: ' + rp(sum(ar, function (s) { return s.due; })) + '</h3>' + aging(ar, function (s) { return s.due; }) + '<p><a href="' + link('pos', { tab: 'piutang' }) + '">Detail piutang →</a></p></div>' +
    '<div class="card"><h3>Utang ke supplier: ' + rp(sum(ap, function (p) { return p.due; })) + '</h3>' + aging(ap, function (p) { return p.due; }) + '<p><a href="' + link('purchases', { tab: 'utang' }) + '">Detail utang →</a></p></div>' + loanCard + '</div><p class="mu">Umur dihitung dari tanggal jatuh tempo (berlaku untuk saat ini, tidak tergantung periode).</p>';
}
function rpExp(q, pr) {
  var sm = L.summary(pr), list = sortBy(sm.cash.filter(function (c) { return c.kind === 'biaya'; }), function (c) { return c.date; }, true), tot = sum(Object.keys(sm.expCats), function (k) { return sm.expCats[k]; });
  var h = '<div class="card"><h3>Pengeluaran operasional: ' + rp(tot) + '</h3>' + sortBy(Object.keys(sm.expCats), function (k) { return -sm.expCats[k]; }).map(function (k) { return '<div style="margin-bottom:8px"><div class="row"><span style="flex:1">' + esc(k) + '</span><b>' + rp(sm.expCats[k]) + '</b><span class="mu">' + pct(tot ? sm.expCats[k] / tot : 0) + '</span></div><div class="hbar"><i style="width:' + (tot ? sm.expCats[k] / tot * 100 : 0) + '%"></i></div></div>'; }).join('') +
    (sm.omzet ? '<p class="mu">Pengeluaran = ' + pct(tot / sm.omzet) + ' dari omzet.</p>' : '') + '</div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th>Akun</th><th class="num">Jumlah</th></tr>' + list.map(function (c) { return '<tr><td>' + fdate(c.date) + '</td><td>' + esc(c.cat || '-') + '</td><td>' + esc(c.note || '') + '</td><td>' + esc(accName(c.acc)) + '</td><td class="num">' + rp(-c.amt) + '</td></tr>'; }).join('') + '</table>' + (list.length ? '' : empty('Tidak ada pengeluaran')) + '</div></div>';
  return h;
}

/* riwayat transaksi satu produk dalam periode: per nota, dengan modal & laba */
ACT.prodHist = function (el) {
  var pid = el.dataset.pid, p = prod(pid), pr = period(CUR.q), cost = canCost(), rows = [];
  DB.all('sales').forEach(function (s) {
    if (s.status === 'batal' || !inPeriod(s.date, pr)) return;
    var ratio = s.subtotal ? (s.total - s.tax) / s.subtotal : 1;
    (s.items || []).forEach(function (it) { if (it.pid === pid) rows.push({ t: s.date, s: s, it: it, qty: nz(it.base), omzet: nz(it.sub) * ratio, hpp: nz(it.cost) }); });
  });
  DB.all('returns').forEach(function (r) {
    if (!r.saleId || !inPeriod(r.date, pr)) return;
    (r.items || []).forEach(function (it) { if (it.pid === pid) rows.push({ t: r.date, ret: r, it: it, qty: -nz(it.base), omzet: -nz(it.value), hpp: r.restock ? -nz(it.cost) : 0 }); });
  });
  rows = sortBy(rows, function (x) { return -x.t; });
  var T = { qty: 0, omzet: 0, hpp: 0 }; rows.forEach(function (x) { T.qty += x.qty; T.omzet += x.omzet; T.hpp += x.hpp; });
  var h = '<p class="mu">' + fdate(pr.from) + ' – ' + fdate(pr.to - 1) + ' · ' + rows.length + ' baris. Ketuk no. nota untuk membuka notanya.</p>' +
    '<div class="grid g4" style="margin-bottom:10px"><div class="stat"><div class="k">Terjual</div><div class="v">' + esc(fmtQty(p, T.qty)) + '</div></div><div class="stat"><div class="k">Omzet</div><div class="v">' + rp(T.omzet) + '</div></div>' +
    (cost ? '<div class="stat"><div class="k">Modal (HPP)</div><div class="v">' + rp(T.hpp) + '</div></div><div class="stat"><div class="k">Laba kotor</div><div class="v ' + (T.omzet - T.hpp < 0 ? 'bad' : 'ok') + '">' + rp(T.omzet - T.hpp) + '</div><div class="s">margin ' + pct(T.omzet ? (T.omzet - T.hpp) / T.omzet : 0) + '</div></div>' : '') + '</div>' +
    (rows.length ? '<div class="tw"><table class="stack"><tr><th>Tanggal</th><th>Nota</th><th class="num">Jumlah</th><th class="num">Harga jual</th><th class="num">Omzet</th>' + (cost ? '<th class="num">Modal</th><th class="num">Laba</th>' : '') + '</tr>' +
      rows.map(function (x) {
        var it = x.it, s = x.s, lb = x.omzet - x.hpp, perU = x.qty ? x.hpp / Math.abs(x.qty) * (nz(it.f) || (nz(it.qty) ? nz(it.base) / nz(it.qty) : 1)) : 0;
        return '<tr' + (x.ret ? ' style="background:rgba(200,40,40,.05)"' : '') + '><td class="stH">' + fdt(x.t) + '</td>' +
          '<td data-l="Nota">' + (s ? '<a href="#" data-act="saleView" data-id="' + s.id + '">' + esc(s.no) + '</a>' + (s.custName ? '<div class="mu" style="font-size:12px">' + esc(s.custName) + '</div>' : '') + (s.hist ? ' <span class="mu" style="font-size:12px">(data lama)</span>' : '') : '↩️ Retur ' + esc(x.ret.no || '')) + '</td>' +
          '<td class="num" data-l="Jumlah">' + esc(num(it.qty) + ' ' + (it.unit || '')) + '</td>' +
          '<td class="num" data-l="Harga jual">' + (s ? rp(it.price) + '<div class="mu" style="font-size:12px">/' + esc(it.unit || '') + '</div>' : '–') + '</td>' +
          '<td class="num" data-l="Omzet">' + rp(x.omzet) + '</td>' +
          (cost ? '<td class="num" data-l="Modal">' + rp(x.hpp) + (s && perU ? '<div class="mu" style="font-size:12px">' + rp(perU) + '/' + esc(it.unit || '') + '</div>' : '') + '</td><td class="num" data-l="Laba"><b class="' + (lb < 0 ? 'bad' : '') + '">' + rp(lb) + '</b></td>' : '') + '</tr>';
      }).join('') + '</table></div>' : empty('Tidak ada transaksi di periode ini')) +
    (cost && isBoss() ? '<div class="row end" style="margin-top:8px"><button class="btn o" data-act="rkFixCost" data-pid="' + pid + '">✏️ Perbaiki modal</button></div>' : '');
  modal('Riwayat transaksi · ' + (p ? p.name : pid), h, true);
};
