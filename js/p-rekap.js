/* p-rekap.js: rekap penjualan harian / mingguan / bulanan / tahunan, untuk semua produk, satu kategori, atau satu produk */
var RK_G = [{ v: 'day', l: 'Harian' }, { v: 'week', l: 'Mingguan' }, { v: 'month', l: 'Bulanan' }, { v: 'year', l: 'Tahunan' }];
var RK_R = null; // rentang aktif, untuk memotong label minggu/bulan/tahun pertama & terakhir
var RK_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function rkKey(ts, g) {
  var d = new Date(ts);
  if (g === 'year') return String(d.getFullYear());
  if (g === 'month') return d.getFullYear() + '-' + p2(d.getMonth() + 1);
  if (g === 'week') return dk(dayStart(ts) - ((d.getDay() + 6) % 7) * DAY); // minggu dimulai Senin
  return dk(ts);
}
function rkLabel(k, g) {
  if (g === 'month' || g === 'year') {
    var s0 = g === 'year' ? new Date(+k, 0, 1).getTime() : new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, 1).getTime();
    var e0 = g === 'year' ? new Date(+k + 1, 0, 1).getTime() : new Date(+k.slice(0, 4), +k.slice(5, 7), 1).getTime();
    var nm = g === 'year' ? k : RK_MON[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4);
    if (RK_R && (RK_R.from > s0 || RK_R.to < e0)) return nm + ' <span class="mu">(' + fdate(Math.max(s0, RK_R.from)).slice(0, 5) + '–' + fdate(Math.min(e0, RK_R.to) - DAY).slice(0, 5) + ')</span>';
    return nm;
  }
  if (g === 'week') { var a = fromDk(k), b = a + 6 * DAY; if (RK_R) { a = Math.max(a, RK_R.from); b = Math.min(b, RK_R.to - DAY); } return a === b ? fdate(a) : fdate(a).slice(0, 5) + ' – ' + fdate(b); }
  var dd = new Date(fromDk(k)); return ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][dd.getDay()] + ' ' + fdate(fromDk(k));
}
function rkFilter(q) {
  var pid = q.pid || '', cat = q.cat || '';
  return function (it) { if (pid) return it.pid === pid; if (cat) { var p = prod(it.pid); return p ? p.cat === cat : false; } return true; };
}
// kumpulkan penjualan per periode & per produk
function rkData(q, pr, g) {
  var ok = rkFilter(q), B = {}, order = [], P = {};
  var from = pr.from;
  if (pr.p === 'all') { var first = Infinity; DB.all('sales').forEach(function (s) { if (s.status !== 'batal' && s.date < first) first = s.date; }); from = isFinite(first) ? dayStart(first) : dayStart(Date.now()); }
  for (var t = from; t < pr.to; t += DAY) { var k = rkKey(t, g); if (!B[k]) { B[k] = { k: k, n: 0, omzet: 0, hpp: 0, qty: 0, units: {}, prods: {} }; order.push(k); } }
  var range = { from: from, to: pr.to }; RK_R = range;
  DB.all('sales').forEach(function (s) {
    if (s.status === 'batal' || !inPeriod(s.date, range)) return;
    var b = B[rkKey(s.date, g)]; if (!b) return;
    var ratio = s.subtotal ? (s.total - s.tax) / s.subtotal : 1, hit = false;
    s.items.forEach(function (it) {
      if (!ok(it)) return; hit = true;
      var om = it.sub * ratio;
      b.omzet += om; b.hpp += nz(it.cost); b.qty += it.base;
      b.units[it.unit] = (b.units[it.unit] || 0) + it.qty;
      var bp = b.prods[it.pid] = b.prods[it.pid] || { qty: 0, omzet: 0, hpp: 0 }; bp.qty += it.base; bp.omzet += om; bp.hpp += nz(it.cost);
      var o = P[it.pid] = P[it.pid] || { pid: it.pid, name: it.name, qty: 0, omzet: 0, hpp: 0, units: {} }; o.qty += it.base; o.omzet += om; o.hpp += nz(it.cost); o.units[it.unit] = (o.units[it.unit] || 0) + it.qty;
    });
    if (hit) b.n++;
  });
  DB.all('returns').forEach(function (r) {
    if (!r.saleId || !inPeriod(r.date, range)) return;
    var b = B[rkKey(r.date, g)]; if (!b) return;
    r.items.forEach(function (it) {
      if (!ok(it)) return;
      var c = r.restock ? nz(it.cost) : 0;
      b.omzet -= it.value; b.hpp -= c; b.qty -= it.base;
      if (b.prods[it.pid]) { b.prods[it.pid].qty -= it.base; b.prods[it.pid].omzet -= it.value; b.prods[it.pid].hpp -= c; }
      if (P[it.pid]) { P[it.pid].qty -= it.base; P[it.pid].omzet -= it.value; P[it.pid].hpp -= c; }
    });
  });
  return { B: B, order: order, P: sortBy(Object.keys(P).map(function (k) { return P[k]; }), function (o) { return -o.omzet; }), from: from };
}
function rkDefaultG(pr) { var d = (pr.to - pr.from) / DAY; return pr.p === 'all' ? 'month' : d > 400 ? 'year' : d > 62 ? 'month' : d > 21 ? 'week' : 'day'; }
function rpRekap(q, pr) {
  var g = q.g || rkDefaultG(pr), v = q.v || 'periode', cost = canCost(), D = rkData(q, pr, g), p1 = q.pid ? prod(q.pid) : null;
  var cats = sortBy(Object.keys(DB.all('products').reduce(function (m, p) { if (p.cat) m[p.cat] = 1; return m; }, {})), function (c) { return c; });
  var prods = sortBy(DB.all('products').filter(function (p) { return !q.cat || p.cat === q.cat; }), function (p) { return p.name; });
  var h = '<div class="card row">' +
    '<select data-ch="rkSet" data-k="g" style="width:auto">' + opt(RK_G, g) + '</select>' +
    '<select data-ch="rkSet" data-k="cat" style="width:auto">' + opt(cats, q.cat || '', 'Semua kategori') + '</select>' +
    '<select data-ch="rkSet" data-k="pid" style="width:auto;max-width:240px">' + opt(prods.map(function (p) { return { v: p.id, l: p.name }; }), q.pid || '', 'Semua produk') + '</select>' +
    (p1 ? '' : '<select data-ch="rkSet" data-k="v" style="width:auto">' + opt([{ v: 'periode', l: 'Tampilan: per periode' }, { v: 'produk', l: 'Tampilan: produk × periode' }], v) + '</select>') +
    '<span class="sp"></span><button class="btn o" data-act="rkCSV">⬇ CSV</button></div>';
  var tot = { n: 0, omzet: 0, hpp: 0, qty: 0 };
  D.order.forEach(function (k) { var b = D.B[k]; tot.n += b.n; tot.omzet += b.omzet; tot.hpp += b.hpp; tot.qty += b.qty; });
  var nb = D.order.length || 1, gl = { day: 'hari', week: 'minggu', month: 'bulan', year: 'tahun' }[g];
  var best = D.order.reduce(function (a, k) { return !a || D.B[k].omzet > D.B[a].omzet ? k : a; }, '');
  h += '<div class="grid g4" style="margin-bottom:14px"><div class="stat"><div class="k">' + (p1 ? esc(p1.name) + ' terjual' : 'Omzet') + '</div><div class="v">' + (p1 ? esc(fmtQty(p1, tot.qty)) : rp(tot.omzet)) + '</div><div class="s">' + (p1 ? rp(tot.omzet) + ' · ' : '') + tot.n + ' transaksi</div></div>' +
    '<div class="stat"><div class="k">Rata-rata per ' + gl + '</div><div class="v">' + (p1 ? esc(fmtQty(p1, tot.qty / nb)) : rp(tot.omzet / nb)) + '</div><div class="s">' + (p1 ? rp(tot.omzet / nb) + ' · ' : '') + num(tot.n / nb, 1) + ' transaksi</div></div>' +
    (cost ? '<div class="stat"><div class="k">Laba kotor</div><div class="v">' + rp(tot.omzet - tot.hpp) + '</div><div class="s">margin ' + pct(tot.omzet ? (tot.omzet - tot.hpp) / tot.omzet : 0) + '</div></div>' : '') +
    '<div class="stat"><div class="k">' + { day: 'Hari', week: 'Minggu', month: 'Bulan', year: 'Tahun' }[g] + ' terbaik</div><div class="v" style="font-size:16px">' + (best && D.B[best].omzet ? rkLabel(best, g) : '-') + '</div><div class="s">' + (best ? rp(D.B[best].omzet) : '') + '</div></div></div>';
  if (v === 'produk' && !p1) return h + rkMatrix(q, D, g, cost);
  // grafik + tabel per periode
  var show = D.order.slice(-60);
  h += '<div class="card"><h3>' + (p1 ? 'Penjualan ' + esc(p1.name) : 'Omzet') + ' per ' + gl + (p1 ? ' <span class="mu">(dalam ' + esc(baseUnit(p1)) + ')</span>' : '') + '</h3>' + bars(show.map(function (k) { return { l: g === 'day' ? k.slice(8) + '/' + k.slice(5, 7) : g === 'week' ? fdate(fromDk(k)).slice(0, 5) : g === 'month' ? RK_MON[+k.slice(5, 7) - 1] : k, v: p1 ? D.B[k].qty : D.B[k].omzet, hi: k === rkKey(Date.now(), g) }; }), p1 ? function (x) { return num(x, 1); } : null) +
    (D.order.length > 60 ? '<p class="mu">Grafik menampilkan 60 ' + gl + ' terakhir.</p>' : '') + '</div>';
  var unitNames = p1 ? unitsOf(p1).map(function (u) { return u.n; }).filter(function (n) { return D.order.some(function (k) { return D.B[k].units[n]; }); }) : [];
  h += '<div class="card flat"><div class="tw"><table><tr><th>' + { day: 'Tanggal', week: 'Minggu (Sen – Min)', month: 'Bulan', year: 'Tahun' }[g] + '</th><th class="num">Transaksi</th>' +
    (p1 ? '<th class="num">Terjual</th>' + unitNames.map(function (n) { return '<th class="num">' + esc(n) + '</th>'; }).join('') : '<th>Produk terlaris</th>') +
    '<th class="num">Omzet</th>' + (cost ? '<th class="num">Laba kotor</th><th class="num">Margin</th>' : '') + '</tr>' +
    D.order.slice().reverse().map(function (k) {
      var b = D.B[k], top = '';
      if (!p1) { var tp = Object.keys(b.prods).sort(function (x, y) { return b.prods[y].omzet - b.prods[x].omzet; }).slice(0, 3); top = tp.map(function (id) { var pp = prod(id); return esc(pp ? pp.name : id) + ' <span class="mu">' + esc(fmtQty(pp, b.prods[id].qty)) + '</span>'; }).join(', '); }
      var dim = !b.n ? ' style="color:var(--mu)"' : '';
      return '<tr' + dim + '><td>' + rkLabel(k, g) + '</td><td class="num">' + b.n + '</td>' +
        (p1 ? '<td class="num">' + (b.qty ? esc(fmtQty(p1, b.qty)) : '-') + '</td>' + unitNames.map(function (n) { return '<td class="num">' + (b.units[n] ? num(b.units[n], 2) : '-') + '</td>'; }).join('') : '<td>' + (top || '-') + '</td>') +
        '<td class="num">' + rp(b.omzet) + '</td>' + (cost ? '<td class="num">' + rp(b.omzet - b.hpp) + '</td><td class="num">' + (b.omzet ? pct((b.omzet - b.hpp) / b.omzet) : '-') + '</td>' : '') + '</tr>';
    }).join('') +
    '<tr style="font-weight:700"><td>Total</td><td class="num">' + tot.n + '</td>' + (p1 ? '<td class="num">' + esc(fmtQty(p1, tot.qty)) + '</td>' + unitNames.map(function (n) { return '<td class="num">' + num(sum(D.order, function (k) { return D.B[k].units[n]; }), 2) + '</td>'; }).join('') : '<td></td>') +
    '<td class="num">' + rp(tot.omzet) + '</td>' + (cost ? '<td class="num">' + rp(tot.omzet - tot.hpp) + '</td><td class="num">' + (tot.omzet ? pct((tot.omzet - tot.hpp) / tot.omzet) : '-') + '</td>' : '') + '</tr></table></div>' +
    (p1 && unitNames.length > 1 ? '<p class="mu">Kolom ' + esc(unitNames.join(', ')) + ' = jumlah yang terjual dalam satuan itu. Kolom Terjual = total dalam satuan stok.</p>' : '') + '</div>';
  return h;
}
function rkMatrix(q, D, g, cost) {
  var m = q.m || 'qty', cols = D.order.slice(-16), list = D.P.slice(0, 200);
  var h = '<div class="card"><div class="row"><h3 style="flex:1;margin:0">Produk × ' + { day: 'hari', week: 'minggu', month: 'bulan', year: 'tahun' }[g] + '</h3><select data-ch="rkSet" data-k="m" style="width:auto">' + opt([{ v: 'qty', l: 'Tampilkan jumlah terjual' }, { v: 'omzet', l: 'Tampilkan omzet' }].concat(cost ? [{ v: 'laba', l: 'Tampilkan laba kotor' }] : []), m) + '</select></div>' +
    (D.order.length > 16 ? '<p class="mu">Menampilkan 16 ' + { day: 'hari', week: 'minggu', month: 'bulan', year: 'tahun' }[g] + ' terakhir. Kolom Total menghitung seluruh periode.</p>' : '') +
    '<div class="tw"><table><tr><th>Produk</th>' + cols.map(function (k) { return '<th class="num" style="white-space:nowrap">' + (g === 'week' ? 'mg ' + fdate(fromDk(k)).slice(0, 5) : g === 'day' ? k.slice(8) + '/' + k.slice(5, 7) : g === 'month' ? RK_MON[+k.slice(5, 7) - 1] + ' ' + k.slice(2, 4) : k) + '</th>'; }).join('') + '<th class="num">Total</th></tr>';
  var cell = function (p, x) { if (!x) return '-'; if (m === 'omzet') return shortRp(x.omzet); if (m === 'laba') return shortRp(x.omzet - x.hpp); return esc(fmtQty(p, x.qty)); };
  list.forEach(function (o) {
    var p = prod(o.pid);
    h += '<tr><td><a href="' + link('reports', Object.assign({}, CUR.q, { tab: 'rekap', pid: o.pid, v: '' })) + '">' + esc(p ? p.name : o.name) + '</a></td>' + cols.map(function (k) { return '<td class="num" style="white-space:nowrap">' + cell(p, D.B[k].prods[o.pid]) + '</td>'; }).join('') + '<td class="num" style="white-space:nowrap;font-weight:600">' + cell(p, o) + '</td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Belum ada penjualan')) + '</div><p class="mu">Ketuk nama produk untuk melihat rekap produk itu saja.</p></div>';
}
ACT.rkSet = function (el) { var o = {}; o[el.dataset.k] = el.value; if (el.dataset.k === 'cat') o.pid = ''; go(link('reports', Object.assign({}, CUR.q, { tab: 'rekap' }, o))); };
ACT.rkCSV = function () {
  var q = CUR.q, pr = period(q), g = q.g || rkDefaultG(pr), D = rkData(q, pr, g), cost = canCost(), rows;
  if ((q.v || 'periode') === 'produk' && !q.pid) {
    rows = [['Produk', 'Satuan stok'].concat(D.order.map(function (k) { return rkLabel(k, g); })).concat(['Total terjual', 'Total omzet'].concat(cost ? ['Total laba'] : []))];
    D.P.forEach(function (o) { var p = prod(o.pid); rows.push([p ? p.name : o.name, p ? baseUnit(p) : ''].concat(D.order.map(function (k) { var x = D.B[k].prods[o.pid]; return x ? rq(x.qty) : 0; })).concat([rq(o.qty), Math.round(o.omzet)].concat(cost ? [Math.round(o.omzet - o.hpp)] : []))); });
  } else {
    rows = [['Periode', 'Transaksi', 'Terjual (satuan stok)', 'Omzet'].concat(cost ? ['HPP', 'Laba kotor'] : [])];
    D.order.forEach(function (k) { var b = D.B[k]; rows.push([rkLabel(k, g), b.n, rq(b.qty), Math.round(b.omzet)].concat(cost ? [Math.round(b.hpp), Math.round(b.omzet - b.hpp)] : [])); });
  }
  rows = rows.map(function (r) { return r.map(function (c) { return typeof c === 'string' ? c.replace(/<[^>]+>/g, '') : c; }); });
  downloadFile('rekap-penjualan-' + g + '-' + dk(D.from) + '.csv', toCSV(rows), 'text/csv');
};
