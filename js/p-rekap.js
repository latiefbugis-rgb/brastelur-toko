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
// Supplier asal setiap barang: dari lot pembelian (FIFO) bila ada; selain itu supplier pembelian terakhir produk itu
// (atau produk bahannya untuk hasil kemas ulang). Tanpa riwayat pembelian = '' (stok awal / impor).
function rkSupMaps() {
  var pu = {}, last = {}, bsup = {};
  DB.all('purchases').forEach(function (x) {
    if (x.status !== 'diterima') return; pu[x.id] = x.supId || '';
    var t = x.recvDate || x.date;
    (x.items || []).forEach(function (it) { var o = last[it.pid]; if (!o || t >= o.t) last[it.pid] = { t: t, sup: x.supId || '' }; });
  });
  DB.all('batches').forEach(function (b) { if (b.src === 'beli' && pu[b.ref] != null) bsup[b.id] = pu[b.ref]; });
  function ofProd(pid, depth) {
    if (last[pid]) return last[pid].sup;
    var p = prod(pid); if (p && p.repackOf && p.repackOf.pid && (depth || 0) < 3) return ofProd(p.repackOf.pid, (depth || 0) + 1);
    return '';
  }
  return {
    ofProd: ofProd,
    split: function (it) { // { supId: bagian 0..1 }
      var out = {}, tot = nz(it.base), done = 0;
      if (tot > 0 && it.lots && it.lots.length) it.lots.forEach(function (l) { if (l.b && bsup[l.b] != null) { out[bsup[l.b]] = (out[bsup[l.b]] || 0) + nz(l.q) / tot; done += nz(l.q); } });
      var rest = tot > 0 ? 1 - done / tot : 1;
      if (rest > 1e-6) { var sp = ofProd(it.pid); out[sp] = (out[sp] || 0) + rest; }
      return out;
    }
  };
}
function rkSupName(id) { if (!id) return 'Tanpa supplier (stok awal / impor)'; var x = DB.get('suppliers', id); return x ? x.name : '(supplier terhapus)'; }
// kumpulkan penjualan per periode, per produk & per supplier
function rkData(q, pr, g) {
  var ok = rkFilter(q), SM = rkSupMaps(), fs = q.sup ? (q.sup === '-' ? '' : q.sup) : null, B = {}, order = [], P = {}, S = {};
  var from = pr.from;
  if (pr.p === 'all') { var first = Infinity; DB.all('sales').forEach(function (s) { if (s.status !== 'batal' && s.date < first) first = s.date; }); from = isFinite(first) ? dayStart(first) : dayStart(Date.now()); }
  for (var t = from; t < pr.to; t += DAY) { var k = rkKey(t, g); if (!B[k]) { B[k] = { k: k, n: 0, omzet: 0, hpp: 0, qty: 0, units: {}, prods: {}, sups: {} }; order.push(k); } }
  var range = { from: from, to: pr.to }; RK_R = range;
  function add(b, it, w, om, hpp, qty, uq, split, sign) {
    b.omzet += om * w; b.hpp += hpp * w; b.qty += qty * w;
    if (uq != null) b.units[it.unit] = (b.units[it.unit] || 0) + uq * w;
    var bp = b.prods[it.pid] = b.prods[it.pid] || { qty: 0, omzet: 0, hpp: 0 }; bp.qty += qty * w; bp.omzet += om * w; bp.hpp += hpp * w;
    var o = P[it.pid] = P[it.pid] || { pid: it.pid, name: it.name, qty: 0, omzet: 0, hpp: 0, units: {}, uom: {} }; o.qty += qty * w; o.omzet += om * w; o.hpp += hpp * w;
    if (uq != null) o.units[it.unit] = (o.units[it.unit] || 0) + uq * w;
    if (uq != null) o.uom[it.unit] = (o.uom[it.unit] || 0) + om * w;
    Object.keys(split).forEach(function (sid) {
      if (fs != null && sid !== fs) return; var f = split[sid];
      var bs = b.sups[sid] = b.sups[sid] || { omzet: 0, hpp: 0 }; bs.omzet += om * f; bs.hpp += hpp * f;
      var so = S[sid] = S[sid] || { id: sid, omzet: 0, hpp: 0, prods: {}, n: 0 }; so.omzet += om * f; so.hpp += hpp * f; if (sign > 0) so.prods[it.pid] = 1;
    });
  }
  DB.all('sales').forEach(function (s) {
    if (s.status === 'batal' || !inPeriod(s.date, range)) return;
    var b = B[rkKey(s.date, g)]; if (!b) return;
    var ratio = s.subtotal ? (s.total - s.tax) / s.subtotal : 1, hit = false, sHit = {};
    s.items.forEach(function (it) {
      if (!ok(it)) return;
      var split = SM.split(it), w = fs == null ? 1 : (split[fs] || 0); if (w <= 1e-9) return;
      hit = true; Object.keys(split).forEach(function (k) { sHit[k] = 1; });
      add(b, it, w, it.sub * ratio, nz(it.cost), it.base, it.qty, split, 1);
    });
    if (hit) { b.n++; Object.keys(sHit).forEach(function (k) { if (S[k]) S[k].n++; }); }
  });
  DB.all('returns').forEach(function (r) {
    if (!r.saleId || !inPeriod(r.date, range)) return;
    var b = B[rkKey(r.date, g)]; if (!b) return;
    r.items.forEach(function (it) {
      if (!ok(it)) return;
      var sp = SM.ofProd(it.pid), split = {}; split[sp] = 1;
      var w = fs == null ? 1 : (sp === fs ? 1 : 0); if (!w) return;
      add(b, it, w, -it.value, -(r.restock ? nz(it.cost) : 0), -it.base, null, split, -1);
    });
  });
  return { B: B, order: order, P: sortBy(Object.keys(P).map(function (k) { return P[k]; }), function (o) { return -o.omzet; }), S: sortBy(Object.keys(S).map(function (k) { return S[k]; }), function (o) { return -o.omzet; }), from: from, SM: SM };
}
function rkDefaultG(pr) { var d = (pr.to - pr.from) / DAY; return pr.p === 'all' ? 'month' : d > 400 ? 'year' : d > 62 ? 'month' : d > 21 ? 'week' : 'day'; }
function rpRekap(q, pr) {
  var g = q.g || rkDefaultG(pr), v = q.v || 'periode', cost = canCost(), D = rkData(q, pr, g), p1 = q.pid ? prod(q.pid) : null;
  var cats = sortBy(Object.keys(DB.all('products').reduce(function (m, p) { if (p.cat) m[p.cat] = 1; return m; }, {})), function (c) { return c; });
  var fs = q.sup ? (q.sup === '-' ? '' : q.sup) : null, supP = null;
  if (fs != null) { supP = {}; DB.all('products').forEach(function (p) { if (D.SM.ofProd(p.id) === fs) supP[p.id] = 1; }); DB.all('purchases').forEach(function (x) { if (x.status === 'diterima' && (x.supId || '') === fs) (x.items || []).forEach(function (it) { supP[it.pid] = 1; }); }); D.P.forEach(function (o) { supP[o.pid] = 1; }); }
  var prods = sortBy(DB.all('products').filter(function (p) { return (!q.cat || p.cat === q.cat) && (!supP || supP[p.id]); }), function (p) { return p.name; });
  var sups = sortBy(DB.all('suppliers'), function (x) { return (x.type === 'warga' ? '1' : '0') + x.name.toLowerCase(); }).map(function (x) { return { v: x.id, l: x.name + (x.type === 'warga' ? ' (warga)' : '') }; }).concat([{ v: '-', l: 'Tanpa supplier (stok awal / impor)' }]);
  var h = '<div class="card row">' +
    '<select data-ch="rkSet" data-k="g" style="width:auto">' + opt(RK_G, g) + '</select>' +
    '<select data-ch="rkSet" data-k="sup" style="width:auto;max-width:230px">' + opt(sups, q.sup || '', 'Semua supplier') + '</select>' +
    '<select data-ch="rkSet" data-k="cat" style="width:auto">' + opt(cats, q.cat || '', 'Semua kategori') + '</select>' +
    '<select data-ch="rkSet" data-k="pid" style="width:auto;max-width:240px">' + opt(prods.map(function (p) { return { v: p.id, l: p.name }; }), q.pid || '', 'Semua produk') + '</select>' +
    (p1 ? '' : '<select data-ch="rkSet" data-k="v" style="width:auto">' + opt([{ v: 'periode', l: 'Tampilan: per periode' }, { v: 'produk', l: 'Tampilan: produk × periode' }, { v: 'ukuran', l: 'Tampilan: merk × ukuran' }, { v: 'supplier', l: 'Tampilan: per supplier' }], v) + '</select>') +
    '<span class="sp"></span>' + (p1 && isBoss() ? '<button class="btn o" data-act="rkFixUnit" data-pid="' + p1.id + '">🔧 Perbaiki satuan data lama</button>' : '') + '<button class="btn o" data-act="rkCSV">⬇ CSV</button></div>' +
    (fs != null ? '<p class="mu" style="margin:-4px 0 12px">Hanya penjualan barang dari <b>' + esc(rkSupName(fs)) + '</b>. Barang yang dibeli dari beberapa supplier dihitung sesuai kiriman asalnya (FIFO).</p>' : '');
  var tot = { n: 0, omzet: 0, hpp: 0, qty: 0 };
  D.order.forEach(function (k) { var b = D.B[k]; tot.n += b.n; tot.omzet += b.omzet; tot.hpp += b.hpp; tot.qty += b.qty; });
  var nb = D.order.length || 1, gl = { day: 'hari', week: 'minggu', month: 'bulan', year: 'tahun' }[g];
  var best = D.order.reduce(function (a, k) { return !a || D.B[k].omzet > D.B[a].omzet ? k : a; }, '');
  h += '<div class="grid g4" style="margin-bottom:14px"><div class="stat"><div class="k">' + (p1 ? esc(p1.name) + ' terjual' : 'Omzet') + '</div><div class="v">' + (p1 ? esc(fmtQty(p1, tot.qty)) : rp(tot.omzet)) + '</div><div class="s">' + (p1 ? rp(tot.omzet) + ' · ' : '') + tot.n + ' transaksi</div></div>' +
    '<div class="stat"><div class="k">Rata-rata per ' + gl + '</div><div class="v">' + (p1 ? esc(fmtQty(p1, tot.qty / nb)) : rp(tot.omzet / nb)) + '</div><div class="s">' + (p1 ? rp(tot.omzet / nb) + ' · ' : '') + num(tot.n / nb, 1) + ' transaksi</div></div>' +
    (cost ? '<div class="stat"><div class="k">Laba kotor</div><div class="v">' + rp(tot.omzet - tot.hpp) + '</div><div class="s">margin ' + pct(tot.omzet ? (tot.omzet - tot.hpp) / tot.omzet : 0) + '</div></div>' : '') +
    '<div class="stat"><div class="k">' + { day: 'Hari', week: 'Minggu', month: 'Bulan', year: 'Tahun' }[g] + ' terbaik</div><div class="v" style="font-size:16px">' + (best && D.B[best].omzet ? rkLabel(best, g) : '-') + '</div><div class="s">' + (best ? rp(D.B[best].omzet) : '') + '</div></div></div>';
  if (v === 'produk' && !p1) return h + rkMatrix(q, D, g, cost);
  if (v === 'supplier' && !p1) return h + rkSupView(q, D, g, cost, tot);
  if (v === 'ukuran' && !p1) return h + rkSizeView(D);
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
      if (!p1) { var tp = Object.keys(b.prods).sort(function (x, y) { return b.prods[y].omzet - b.prods[x].omzet; }).slice(0, 3); top = tp.map(function (id) { var pp = prod(id); return esc(pp ? pp.name : id) + ' <span class="mu">' + esc(fmtQty(pp, b.prods[id].qty)) + '</span>'; }).join(', '); if (b.n) top += '<div><a href="#" data-act="rkDetail" data-k="' + k + '" style="font-size:12px;white-space:nowrap">📋 rincian per produk</a></div>'; }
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
function rkSupView(q, D, g, cost, tot) {
  var m = q.m === 'laba' && cost ? 'laba' : 'omzet', cols = D.order.slice(-12), gl = { day: 'hari', week: 'minggu', month: 'bulan', year: 'tahun' }[g];
  var val = function (x) { return x ? (m === 'laba' ? x.omzet - x.hpp : x.omzet) : 0; };
  var h = '<div class="card"><div class="row"><h3 style="flex:1;margin:0">Penjualan per supplier</h3>' + (cost ? '<select data-ch="rkSet" data-k="m" style="width:auto">' + opt([{ v: 'omzet', l: 'Kolom periode: omzet' }, { v: 'laba', l: 'Kolom periode: laba kotor' }], m) + '</select>' : '') + '</div>' +
    (D.order.length > 12 ? '<p class="mu">Kolom periode menampilkan 12 ' + gl + ' terakhir. Kolom total menghitung seluruh rentang.</p>' : '') +
    '<div class="tw"><table><tr><th>Supplier</th>' + cols.map(function (k) { return '<th class="num" style="white-space:nowrap">' + (g === 'week' ? 'mg ' + fdate(fromDk(k)).slice(0, 5) : g === 'day' ? k.slice(8) + '/' + k.slice(5, 7) : g === 'month' ? RK_MON[+k.slice(5, 7) - 1] + ' ' + k.slice(2, 4) : k) + '</th>'; }).join('') +
    '<th class="num">Produk</th><th class="num">Transaksi</th><th class="num">Omzet</th>' + (cost ? '<th class="num">Laba kotor</th><th class="num">Margin</th>' : '') + '<th class="num">Porsi</th></tr>';
  D.S.forEach(function (o) {
    h += '<tr><td><a href="' + link('reports', Object.assign({}, CUR.q, { tab: 'rekap', sup: o.id || '-', v: 'produk' })) + '">' + esc(rkSupName(o.id)) + '</a></td>' +
      cols.map(function (k) { var x = D.B[k].sups[o.id]; return '<td class="num" style="white-space:nowrap">' + (x && Math.abs(val(x)) > 0.5 ? shortRp(val(x)) : '-') + '</td>'; }).join('') +
      '<td class="num">' + Object.keys(o.prods).length + '</td><td class="num">' + o.n + '</td><td class="num">' + rp(o.omzet) + '</td>' +
      (cost ? '<td class="num">' + rp(o.omzet - o.hpp) + '</td><td class="num">' + (o.omzet ? pct((o.omzet - o.hpp) / o.omzet) : '-') + '</td>' : '') +
      '<td class="num">' + (tot.omzet ? pct(o.omzet / tot.omzet) : '-') + '</td></tr>';
  });
  return h + '</table>' + (D.S.length ? '' : empty('Belum ada penjualan')) + '</div><p class="mu">Ketuk nama supplier untuk melihat produk-produknya per ' + gl + '. Penjualan barang dihitung ke supplier asal kirimannya (FIFO); barang dari stok awal atau penjualan impor dihitung ke supplier pembelian terakhir produk itu, atau "Tanpa supplier" bila belum pernah dibeli lewat aplikasi.</p></div>';
}
ACT.rkSet = function (el) { var o = {}; o[el.dataset.k] = el.value; if (el.dataset.k === 'cat' || el.dataset.k === 'sup') o.pid = ''; go(link('reports', Object.assign({}, CUR.q, { tab: 'rekap' }, o))); };
ACT.rkCSV = function () {
  var q = CUR.q, pr = period(q), g = q.g || rkDefaultG(pr), D = rkData(q, pr, g), cost = canCost(), rows;
  if (q.v === 'supplier' && !q.pid) {
    rows = [['Supplier'].concat(D.order.map(function (k) { return rkLabel(k, g) + ' (omzet)'; })).concat(['Produk', 'Transaksi', 'Total omzet'].concat(cost ? ['HPP', 'Laba kotor'] : []))];
    D.S.forEach(function (o) { rows.push([rkSupName(o.id)].concat(D.order.map(function (k) { var x = D.B[k].sups[o.id]; return x ? Math.round(x.omzet) : 0; })).concat([Object.keys(o.prods).length, o.n, Math.round(o.omzet)].concat(cost ? [Math.round(o.hpp), Math.round(o.omzet - o.hpp)] : []))); });
  } else if ((q.v || 'periode') === 'produk' && !q.pid) {
    rows = [['Produk', 'Satuan stok'].concat(D.order.map(function (k) { return rkLabel(k, g); })).concat(['Total terjual', 'Total omzet'].concat(cost ? ['Total laba'] : []))];
    D.P.forEach(function (o) { var p = prod(o.pid); rows.push([p ? p.name : o.name, p ? baseUnit(p) : ''].concat(D.order.map(function (k) { var x = D.B[k].prods[o.pid]; return x ? rq(x.qty) : 0; })).concat([rq(o.qty), Math.round(o.omzet)].concat(cost ? [Math.round(o.omzet - o.hpp)] : []))); });
  } else {
    rows = [['Periode', 'Transaksi', 'Terjual (satuan stok)', 'Omzet'].concat(cost ? ['HPP', 'Laba kotor'] : [])];
    D.order.forEach(function (k) { var b = D.B[k]; rows.push([rkLabel(k, g), b.n, rq(b.qty), Math.round(b.omzet)].concat(cost ? [Math.round(b.hpp), Math.round(b.omzet - b.hpp)] : [])); });
  }
  rows = rows.map(function (r) { return r.map(function (c) { return typeof c === 'string' ? c.replace(/<[^>]+>/g, '') : c; }); });
  downloadFile('rekap-penjualan-' + (q.sup ? rkSupName(q.sup === '-' ? '' : q.sup).replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '-' : '') + g + '-' + dk(D.from) + '.csv', toCSV(rows), 'text/csv');
};

// rincian penjualan per produk untuk satu baris rekap (satu hari/minggu/bulan)
ACT.rkDetail = function (el) {
  var q = CUR.q, pr = period(q), g = q.g || rkDefaultG(pr), D = rkData(q, pr, g), k = el.dataset.k, b = D.B[k], cost = canCost();
  if (!b) return;
  var ids = Object.keys(b.prods).sort(function (x, y) { return b.prods[y].omzet - b.prods[x].omzet; });
  var h = '<p class="mu">' + b.n + ' transaksi · omzet <b>' + rp(b.omzet) + '</b>' + (cost ? ' · laba kotor <b>' + rp(b.omzet - b.hpp) + '</b>' : '') + '</p>' +
    '<div class="tw"><table class="stack"><tr><th>Produk</th><th class="num">Terjual</th><th class="num">Omzet</th>' + (cost ? '<th class="num">Modal (HPP)</th><th class="num">Laba</th><th class="num">Margin</th>' : '') + '</tr>' +
    ids.map(function (id) { var x = b.prods[id], pp = prod(id), lb = x.omzet - x.hpp;
      return '<tr><td class="stH"><b>' + esc(pp ? pp.name : id) + '</b>' + (cost && isBoss() && pp ? ' <a href="#" data-act="rkFixCost" data-pid="' + id + '" data-k="' + k + '" style="font-size:12px;font-weight:400;white-space:nowrap">✏️ perbaiki modal</a>' : '') + '</td><td class="num" data-l="Terjual">' + esc(fmtQty(pp, x.qty)) + '</td><td class="num" data-l="Omzet">' + rp(x.omzet) + '</td>' +
        (cost ? '<td class="num" data-l="Modal">' + rp(x.hpp) + '</td><td class="num ' + (lb < 0 ? 'bad' : '') + '" data-l="Laba">' + rp(lb) + '</td><td class="num" data-l="Margin">' + (x.omzet ? pct(lb / x.omzet) : '-') + '</td>' : '') + '</tr>'; }).join('') +
    '<tr style="font-weight:700"><td class="stH">Total</td><td></td><td class="num" data-l="Omzet">' + rp(b.omzet) + '</td>' + (cost ? '<td class="num" data-l="Modal">' + rp(b.hpp) + '</td><td class="num" data-l="Laba">' + rp(b.omzet - b.hpp) + '</td><td class="num" data-l="Margin">' + (b.omzet ? pct((b.omzet - b.hpp) / b.omzet) : '-') + '</td>' : '') + '</tr></table></div>' +
    '<div class="row end"><button class="btn o" id="rkdCp">📋 Salin</button><button class="btn g" id="rkdWa">📤 WhatsApp</button></div>';
  var txt = '*RINCIAN PENJUALAN ' + rkLabel(k, g).replace(/<[^>]*>/g, '') + '*\n' + b.n + ' transaksi\n\n' + ids.map(function (id, i) { var x = b.prods[id], pp = prod(id);
    return (i + 1) + '. ' + (pp ? pp.name : id) + ' — ' + fmtQty(pp, x.qty) + '\n   Omzet ' + rp(x.omzet) + (cost ? ' · Laba ' + rp(x.omzet - x.hpp) : ''); }).join('\n') +
    '\n\n*Total omzet: ' + rp(b.omzet) + '*' + (cost ? '\n*Laba kotor: ' + rp(b.omzet - b.hpp) + '*' : '');
  modal('Rincian per produk: ' + rkLabel(k, g).replace(/<[^>]*>/g, ''), h);
  $('rkdCp').onclick = function () { navigator.clipboard.writeText(txt).then(function () { toast('Tersalin'); }); };
  $('rkdWa').onclick = function () { window.open(waShare(txt), '_blank'); };
};

// perbaiki modal (HPP) produk pada penjualan yang sudah terjadi: hanya laba yang berubah; stok, uang, omzet tetap
ACT.rkFixCost = function (el) {
  var q = CUR.q, pr = period(q), g = q.g || rkDefaultG(pr), k = el.dataset.k || '', p = prod(el.dataset.pid), lines = [];
  var lbl = k ? rkLabel(k, g).replace(/<[^>]*>/g, '') : fdate(pr.from) + (pr.to - pr.from > DAY ? ' – ' + fdate(pr.to - DAY) : '');
  DB.all('sales').forEach(function (s) {
    if (s.status === 'batal' || !inPeriod(s.date, pr) || (k && rkKey(s.date, g) !== k)) return;
    s.items.forEach(function (it, i) { if (it.pid === p.id && nz(it.base) > 0) lines.push({ s: s, i: i, it: it }); });
  });
  if (!lines.length) return toast('Tidak ada penjualan produk ini di periode tersebut', true);
  var base = sum(lines, function (x) { return x.it.base; }), oldH = sum(lines, function (x) { return nz(x.it.cost); }), per = oldH / base;
  var us = unitsOf(p), u0 = (us.filter(function (u) { return u.n === p.buyUnit; })[0] || us[us.length - 1]).n;
  modal('Perbaiki modal: ' + p.name, '<p><b>' + esc(lbl) + '</b> · ' + lines.length + ' baris penjualan di ' + Object.keys(lines.reduce(function (o, x) { o[x.s.id] = 1; return o; }, {})).length + ' nota · terjual ' + esc(fmtQty(p, base)) + '</p>' +
    '<div class="tw"><table><tr><td>Modal tercatat sekarang</td><td class="num" id="fcOld"></td></tr></table></div>' +
    '<div class="fr">' + fld('Modal yang benar (Rp)', '<input type="number" step="any" inputmode="numeric" id="fcV">') + fld('per satuan', '<select id="fcU">' + opt(us.map(function (u) { return u.n; }), u0) + '</select>') + '</div><div id="fcP"></div>' +
    '<div class="alert" style="margin:8px 0;font-size:13px">Yang berubah hanya <b>modal (HPP) dan laba</b> di laporan untuk penjualan ini. <b>Omzet, stok, uang di laci/rekening, dan modal produk saat ini tidak berubah.</b> Untuk penjualan berikutnya, perbaiki juga modal produk di <b>Barang → Produk</b> atau lot stoknya bila perlu.</div>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="fcGo">Simpan perbaikan</button></div>');
  function f() { return unitOf(p, $('fcU').value).f || 1; }
  function upd() {
    $('fcOld').innerHTML = rp(per * f()) + ' / ' + esc($('fcU').value) + ' <span class="mu">(total ' + rp(oldH) + ')</span>';
    var v = $('fcV').value; if (v === '') { $('fcP').innerHTML = ''; return; }
    var nh = r2(nz(v) / f() * base), d = oldH - nh;
    $('fcP').innerHTML = '<p>Total modal <b>' + rp(oldH) + ' → ' + rp(nh) + '</b> · laba ' + (d >= 0 ? 'naik' : 'turun') + ' <b class="' + (d >= 0 ? 'ok' : 'bad') + '">' + rp(Math.abs(d)) + '</b></p>';
  }
  $('fcU').onchange = upd; $('fcV').oninput = upd; upd();
  $('fcGo').onclick = function () {
    if ($('fcV').value === '' || nz($('fcV').value) < 0) return toast('Isi modal yang benar', true);
    var pb = nz($('fcV').value) / f(), ops = [], bySale = {};
    lines.forEach(function (x) { (bySale[x.s.id] = bySale[x.s.id] || { s: x.s, idx: [] }).idx.push(x.i); });
    Object.keys(bySale).forEach(function (id) {
      var s = bySale[id].s, items = s.items.map(function (it, i) { return bySale[id].idx.indexOf(i) >= 0 ? Object.assign({}, it, { cost: r2(nz(it.base) * pb), costWas: it.costWas != null ? it.costWas : nz(it.cost) }) : it; });
      var hpp = r2(sum(items, function (x) { return nz(x.cost); }));
      ops.push({ t: 'upd', c: 'sales', id: id, d: { items: items, hpp: hpp, profit: r2(nz(s.total) - nz(s.tax) - hpp) } });
    });
    DB.all('moves').forEach(function (m) { if (m.type === 'jual' && m.pid === p.id && bySale[m.ref]) ops.push({ t: 'upd', c: 'moves', id: m.id, d: { cost: r2(pb) } }); });
    var nh = r2(pb * base);
    L.audit(ops, 'Perbaiki modal penjualan', p.name, lbl + ': ' + rp(oldH) + ' → ' + rp(nh) + ' (' + lines.length + ' baris)');
    DB.commit(ops).then(function () { closeModal(); toast('Modal diperbaiki: laba ' + lbl + ' diperbarui'); rerender(); })
      .catch(function (e) { toast('Gagal: ' + e.message, true); });
  };
};

// perbaiki satuan pada penjualan data lama (impor): misal baris "liter" yang tercatat sebagai "karung".
// Hanya penjualan data lama (stok & kas tidak pernah berubah karenanya): omzet & modal tetap, yang berubah satuan & jumlah dasar.
ACT.rkFixUnit = function (el) {
  var q = CUR.q, pr = period(q), p = prod(el.dataset.pid); if (!p) return;
  var G = {}, lines = [];
  DB.all('sales').forEach(function (s) {
    if (s.status === 'batal' || !s.hist || !inPeriod(s.date, pr)) return;
    s.items.forEach(function (it, i) { if (it.pid !== p.id || !nz(it.qty)) return; var r = rq(nz(it.base) / nz(it.qty)), k = it.unit + '|' + nz(it.price) + '|' + r; lines.push({ s: s, i: i, it: it, k: k });
      var o = G[k] = G[k] || { k: k, unit: it.unit, price: nz(it.price), r: r, n: 0, qty: 0, om: 0 }; o.n++; o.qty += nz(it.qty); o.om += nz(it.sub); });
  });
  var gs = sortBy(Object.keys(G).map(function (k) { return G[k]; }), function (o) { return o.unit + '|' + (1e12 - o.price); });
  if (!gs.length) return toast('Tidak ada penjualan data lama (impor) produk ini di periode tersebut. Pilih periode "Semua".', true);
  var us = unitsOf(p), bu = us[0].n;
  function bad(o) { return Math.abs(o.r - unitOf(p, o.unit).f) > 1e-4 * Math.max(1, o.r); } // isi tercatat ≠ isi satuan sekarang
  function sus(o) { var r = priceOf(p, o.unit, 'retail'); return r > 0 && o.price < r * 0.5; } // harga jauh di bawah harga satuannya = salah satuan
  function sug(o) { if (!sus(o)) return ''; var best = '', bd = Infinity; us.forEach(function (u) { var r = priceOf(p, u.n, 'retail'); if (r > 0 && Math.abs(r - o.price) / r < bd) { bd = Math.abs(r - o.price) / r; best = u.n; } }); return best === o.unit ? '' : best; } // satuan yang harganya paling dekat
  var anyBad = gs.some(bad), big = us.filter(function (u) { return /karung|sak|zak/i.test(u.n); }).sort(function (a, b) { return b.f - a.f; })[0];
  var wrongU = big ? us.filter(function (u) { return /^(kg|kilo|l|lt|ltr|liter)$/i.test(u.n) && u.f >= big.f * 0.5; }) : [];
  modal('Perbaiki satuan data lama: ' + p.name,
    '<p class="mu">Periode: <b>' + fdate(pr.from) + (pr.to - pr.from > DAY ? ' – ' + fdate(pr.to - DAY) : '') + '</b>. Hanya penjualan <b>data lama / impor</b>. Isi satuan produk sekarang: ' + us.map(function (u) { return '1 ' + esc(u.n) + ' = ' + num(u.f, 4) + ' ' + esc(bu); }).join(' · ') + '.</p>' +
    (wrongU.length ? '<div class="alert bad" style="margin:8px 0">⚠ Isi satuan <b>' + wrongU.map(function (u) { return esc(u.n); }).join(' & ') + '</b> sama besar dengan 1 ' + esc(big.n) + '. Ini salah. Perbaiki dulu di <b>Barang → Produk → ' + esc(p.name) + '</b> (misal 1 kg = 0,04 karung, 1 liter ≈ 0,0333 karung), lalu buka lagi tombol ini.</div>' : '') +
    '<div class="tw"><table class="stack"><tr><th></th><th>Satuan tercatat</th><th class="num">Harga</th><th class="num">Baris</th><th class="num">Jumlah</th><th class="num">1 satuan dihitung</th><th class="num">Omzet</th><th>Perbaiki menjadi</th></tr>' +
    gs.map(function (o, i) { var b = bad(o), s2 = sus(o);
      return '<tr><td class="stH"><input type="checkbox" class="fuC" data-i="' + i + '"' + (b || s2 ? ' checked' : '') + '></td><td data-l="Satuan">' + esc(o.unit) + (s2 ? ' <span class="bad" style="font-size:12px">⚠ harga ' + esc(o.unit) + ' biasanya ' + rp(priceOf(p, o.unit, 'retail')) + '</span>' : '') + '</td><td class="num" data-l="Harga">' + rp(o.price) + '</td><td class="num" data-l="Baris">' + o.n + '</td><td class="num" data-l="Jumlah">' + num(o.qty, 2) + '</td>' +
        '<td class="num ' + (b ? 'bad' : '') + '" data-l="1 satuan dihitung">' + num(o.r, 4) + ' ' + esc(bu) + (b ? '<div style="font-size:12px">seharusnya ' + num(unitOf(p, o.unit).f, 4) + '</div>' : '') + '</td><td class="num" data-l="Omzet">' + rp(o.om) + '</td><td data-l="Perbaiki menjadi"><select class="fuS" data-i="' + i + '" style="width:auto">' + opt([{ v: '', l: esc(o.unit) + ' (hitung ulang isi)' }].concat(us.filter(function (u) { return u.n !== o.unit; }).map(function (u) { return { v: u.n, l: u.n }; })), sug(o)) + '</select></td></tr>'; }).join('') + '</table></div>' +
    '<p class="mu" style="font-size:13px">Pilihan "Perbaiki menjadi" sudah ditebak dari harga yang paling dekat (misal Rp17.000 → kg, Rp13.500 → liter). Cek dan ubah bila perlu.</p><div id="fuP"></div>' +
    '<div class="alert" style="margin:8px 0;font-size:13px">Jumlah dan harga tetap (misal 7 liter tetap 7 liter), <b>omzet dan modal (laba) tidak berubah</b>. Stok dan uang juga tidak berubah karena data lama memang tidak memotong stok/kas. Yang berubah: satuan/isi, jumlah terjual di laporan, dan angka "terjual" produk.</div>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="fuGo">Simpan perbaikan</button></div>');
  var T = {}; // target satuan per kelompok
  function tu(x) { return unitOf(p, T[x.k] || x.it.unit); }
  function picked() { var m = {}; T = {}; document.querySelectorAll('.fuS').forEach(function (c) { T[gs[+c.dataset.i].k] = c.value; }); document.querySelectorAll('.fuC').forEach(function (c) { if (c.checked) m[gs[+c.dataset.i].k] = 1; });
    return lines.filter(function (x) { var u = tu(x); return m[x.k] && (x.it.unit !== u.n || Math.abs(rq(nz(x.it.qty) * u.f) - nz(x.it.base)) > 1e-6); }); }
  function upd() {
    var L2 = picked(), ob = sum(L2, function (x) { return nz(x.it.base); }), nb = sum(L2, function (x) { return rq(nz(x.it.qty) * tu(x).f); });
    $('fuP').innerHTML = L2.length ? '<p>' + L2.length + ' baris di ' + Object.keys(L2.reduce(function (o, x) { o[x.s.id] = 1; return o; }, {})).length + ' nota · terjual di laporan <b>' + esc(fmtQty(p, ob)) + ' → ' + esc(fmtQty(p, nb)) + '</b></p>' : '<p class="mu">Belum ada baris yang akan diubah' + (wrongU.length ? ' (perbaiki isi satuan produknya dulu)' : '') + '.</p>';
  }
  document.querySelectorAll('.fuC').forEach(function (c) { c.onchange = upd; });
  document.querySelectorAll('.fuS').forEach(function (c) { c.onchange = function () { var cb = document.querySelector('.fuC[data-i="' + c.dataset.i + '"]'); if (c.value && cb) cb.checked = true; upd(); }; }); upd();
  $('fuGo').onclick = function () {
    var L2 = picked(); if (!L2.length) return toast(wrongU.length ? 'Perbaiki dulu isi satuan produk di Barang → Produk' : 'Centang dulu baris yang salah', true);
    var ops = [], by = {}, d = 0;
    L2.forEach(function (x) { (by[x.s.id] = by[x.s.id] || { s: x.s, idx: [] }).idx.push(x.i); });
    Object.keys(by).forEach(function (id) {
      var s = by[id].s, items = s.items.map(function (it, i) { if (by[id].idx.indexOf(i) < 0) return it; var nu = unitOf(p, T[it.unit + '|' + nz(it.price) + '|' + rq(nz(it.base) / nz(it.qty))] || it.unit), nb = rq(nz(it.qty) * nu.f); d += nb - nz(it.base);
        return Object.assign({}, it, { unit: nu.n, f: nu.f, base: nb, unitWas: it.unitWas || it.unit, baseWas: it.baseWas != null ? it.baseWas : nz(it.base) }); });
      ops.push({ t: 'upd', c: 'sales', id: id, d: { items: items } });
    });
    ops.push({ t: 'upd', c: 'products', id: p.id, d: { soldQty: DB.inc(rq(d)) } });
    L.audit(ops, 'Perbaiki satuan penjualan lama', p.name, L2.length + ' baris: ' + Object.keys(L2.reduce(function (o, x) { o[x.it.unit + ' ' + rp(x.it.price) + ' → ' + tu(x).n] = 1; return o; }, {})).join(', '));
    DB.commit(ops).then(function () { closeModal(); toast('Diperbaiki (' + L2.length + ' baris)'); rerender(); })
      .catch(function (e) { toast('Gagal: ' + e.message, true); });
  };
};

/* merk × ukuran: per kategori, ke samping ukuran (satuan jual), ke bawah merk/produk dari omzet terbesar */
function rkSizeGroups(D) {
  var ord = typeof PT_ORDER !== 'undefined' ? PT_ORDER : [], uo = function (n) { var i = ord.indexOf(String(n).toLowerCase()); return i < 0 ? 50 : i; }, out = [], m = {};
  D.P.forEach(function (o) {
    var p = prod(o.pid), cat = (p && p.cat) || 'Lainnya';
    var us = Object.keys(o.units).filter(function (u) { return Math.abs(o.units[u]) > 1e-9; }); if (!us.length) return;
    var g = m[cat]; if (!g) { g = m[cat] = { cat: cat, cols: [], rows: [], omzet: 0 }; out.push(g); }
    us.forEach(function (u) { if (g.cols.indexOf(u) < 0) g.cols.push(u); });
    g.rows.push({ o: o, p: p, name: p ? p.name : o.name }); g.omzet += o.omzet;
  });
  var fOf = function (g, c) { var f = 0; g.rows.forEach(function (r) { if (r.p) { var u = unitOf(r.p, c); if (u.n === c) f = Math.max(f, nz(u.f)); } }); return f; };
  out.forEach(function (g) { g.cols.sort(function (a, b) { return uo(a) - uo(b) || fOf(g, b) - fOf(g, a) || (a < b ? -1 : 1); }); g.rows.sort(function (a, b) { return b.o.omzet - a.o.omzet; }); });
  return sortBy(out, function (g) { return g.cat; });
}
function rkSizeView(D) {
  var gs = rkSizeGroups(D);
  var h = '<div class="card"><p class="mu" style="margin:0">Per kategori: <b>ke samping</b> ukuran yang terjual (karung, kg, liter, …), <b>ke bawah</b> merk/produk dari omzet <b>terbesar ke terkecil</b>. Setiap sel: jumlah terjual dalam ukuran itu dan omzetnya (sudah dikurangi retur). Geser tabel ke samping kalau kolomnya banyak.</p>' +
    '<div class="row" style="gap:6px;margin-top:8px"><button class="btn o sm" data-act="rkSizeCopy">📋 Salin</button><button class="btn o sm" data-act="rkSizeWa">💬 WhatsApp</button></div></div>';
  if (!gs.length) return h + '<div class="card">' + empty('Belum ada penjualan di periode ini') + '</div>';
  var stk = 'position:sticky;left:0;background:var(--card,#fff)';
  gs.forEach(function (g) {
    h += '<div class="card flat"><h3 style="margin:0;padding:10px 12px 6px">' + esc(g.cat) + ' <span class="mu" style="font-weight:400">· ' + rp(g.omzet) + '</span></h3><div class="tw"><table><tr><th style="' + stk + ';z-index:1">Merk / produk</th>' +
      g.cols.map(function (c) { return '<th class="num" style="white-space:nowrap">Per ' + esc(c) + '</th>'; }).join('') + '<th class="num">Total omzet</th></tr>' +
      g.rows.map(function (r) {
        return '<tr><td style="' + stk + ';min-width:130px">' + esc(r.name) + '</td>' + g.cols.map(function (c) {
          var q = r.o.units[c]; if (!q || Math.abs(q) < 1e-9) return '<td class="num mu">–</td>';
          return '<td class="num" style="white-space:nowrap"><b>' + num(q) + '</b> ' + esc(c) + '<div class="mu" style="font-size:12px">' + rp(r.o.uom[c] || 0) + '</div></td>';
        }).join('') + '<td class="num"><b>' + rp(r.o.omzet) + '</b></td></tr>';
      }).join('') + '</table></div></div>';
  });
  return h;
}
function rkSizeText() {
  var q = CUR.q, pr = period(q), D = rkData(q, pr, q.g || rkDefaultG(pr)), t = '*Rekap penjualan ' + (S().storeName || '') + '*\n' + pr.label + '\n';
  rkSizeGroups(D).forEach(function (g) {
    t += '\n*' + g.cat.toUpperCase() + '* (' + rp(g.omzet) + ')\n';
    g.rows.forEach(function (r) { t += '• ' + r.name + ': ' + g.cols.filter(function (c) { return Math.abs(r.o.units[c] || 0) > 1e-9; }).map(function (c) { return num(r.o.units[c]) + ' ' + c; }).join(' · ') + ' = ' + rp(r.o.omzet) + '\n'; });
  });
  return t.trim();
}
ACT.rkSizeCopy = function () { var t = rkSizeText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Rekap disalin'); }, function () { toast('Gagal menyalin', true); }); };
ACT.rkSizeWa = function () { window.open(waShare(rkSizeText()), '_blank'); };
