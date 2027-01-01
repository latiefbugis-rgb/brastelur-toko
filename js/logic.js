/* logic.js: aturan bisnis. Semua modul saling terhubung lewat fungsi-fungsi di sini.
   Prinsip:
   - Stok TIDAK pernah diubah langsung. Setiap perubahan stok = satu catatan "moves" yang punya sumber
     (penjualan, pembelian, rusak, kemas ulang, opname, ...).
   - Saldo kas/rekening TIDAK pernah diubah langsung. Setiap perubahan = satu catatan "cash".
   - HPP memakai metode FIFO berbasis LOT: setiap barang masuk menjadi satu lot dengan harga modalnya
     sendiri; barang keluar selalu mengambil lot TERLAMA dulu. Satu produk bisa punya beberapa harga
     modal sekaligus (misal sisa 5 pcs @10.000 + 20 pcs baru @12.000), konsisten di semua modul.
   - Satuan: stok selalu disimpan dalam SATUAN DASAR produk (misal butir, gram, kg). Satuan lain
     (rak, liter, karung) hanya kelipatan dari satuan dasar. */
var L = {};

/* Input transaksi lama: semua catatan (nomor, stok, kas, lot) memakai tanggal yang dipilih */
L.at = function (ts, fn) {
  ts = nz(ts); if (!ts || ts > Date.now() - 60000) return fn();
  if (ts < Date.now() - nz(S().historyDays || 400) * DAY) throw new Error('Tanggal terlalu lama (lebih dari ' + (S().historyDays || 400) + ' hari)');
  var real = Date.now; L.realNow = real; Date.now = function () { return ts; };
  try { return fn(); } finally { Date.now = real; L.realNow = null; }
};
L.no = function (kind) {
  var d = new Date(Date.now()), pre = S().prefix[kind] || kind.toUpperCase();
  return pre + '-' + String(d.getFullYear()).slice(2) + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds());
};
L.audit = function (ops, act, ref, info) {
  ops.push({ t: 'set', c: 'audit', id: newId(), d: { date: L.realNow ? L.realNow() : Date.now(), by: ME.email, byName: ME.name, act: act, ref: ref || '', info: (info || '') + (L.realNow ? ' · tanggal transaksi ' + fdt(Date.now()) : '') } });
};
L.move = function (ops, pid, qty, type, ref, refNo, cost, note) {
  if (!qty) return;
  ops.push({ t: 'set', c: 'moves', id: newId(), d: { date: Date.now(), pid: pid, qty: rq(qty), type: type, ref: ref || '', refNo: refNo || '', cost: r2(cost || 0), note: note || '', by: ME.email, branch: branch() } });
  ops.push({ t: 'upd', c: 'products', id: pid, d: { stock: DB.inc(qty) } });
};
L.cash = function (ops, acc, amt, kind, ref, refNo, note, extra) {
  if (!amt || !acc) return;
  ops.push({ t: 'set', c: 'cash', id: newId(), d: Object.assign({ date: Date.now(), acc: acc, amt: r2(amt), kind: kind, ref: ref || '', refNo: refNo || '', note: note || '', by: ME.email, branch: branch() }, extra || {}, L.tag && L.tag.acc === acc ? L.tag.d : {}) });
  ops.push({ t: 'upd', c: 'accounts', id: acc, d: { balance: DB.inc(amt) } });
  // transaksi susulan (tanggal mundur) yang jatuh di shift laci yang SUDAH ditutup: uangnya sudah ikut terhitung saat tutup
  // (jadi kelebihan/kekurangan). Saldo laci sekarang tidak berubah; yang berubah "seharusnya" & selisih shift itu.
  if (L.realNow && kind !== 'koreksi' && !(extra && extra.noShift)) {
    var t = Date.now(), sh = DB.all('shifts').filter(function (s) { return s.acc === acc && s.closed && !s.void && nz(s.date) <= t && nz(s.closeAt) >= t; })[0];
    if (sh) {
      ops.push({ t: 'set', c: 'cash', id: newId(), d: { date: nz(sh.closeAt), acc: acc, amt: r2(-amt), kind: 'koreksi', ref: sh.id, refNo: '', note: 'Susulan di shift yang sudah ditutup: ' + (refNo ? refNo + ' ' : '') + (note || kind), late: 1, by: ME.email, branch: branch() } });
      ops.push({ t: 'upd', c: 'accounts', id: acc, d: { balance: DB.inc(-amt) } });
      ops.push({ t: 'upd', c: 'shifts', id: sh.id, d: { closeExpected: DB.inc(amt), closeDiff: DB.inc(-amt), lateAmt: DB.inc(amt), lateN: DB.inc(1) } });
    }
  }
};

/* ---------- LOT & FIFO ----------
   ctx dipakai selama satu transaksi supaya beberapa barang dari produk yang sama dihitung berurutan. */
L.ctx = function () { return { rem: {}, add: {}, touch: {}, last: {}, seq: 0, sd: {} }; };
function lotsOf(pid, ctx) {
  ctx = ctx || L.ctx();
  var list = DB.all('batches').filter(function (b) { return b.pid === pid; }).map(function (b) {
    return { id: b.id, date: b.date, cost: nz(b.cost), exp: b.exp || '', ref: b.ref || '', refNo: b.refNo || '', src: b.src, qty: b.qty, rem: b.id in ctx.rem ? ctx.rem[b.id] : nz(b.rem) };
  });
  list = list.concat(ctx.add[pid] || []);
  return sortBy(list.filter(function (b) { return b.rem > 1e-9; }), function (b) { return b.date; });
}
L.lotIn = function (ops, ctx, pid, qty, cost, src, ref, refNo, exp) {
  qty = rq(qty); if (qty <= 0) return;
  var id = newId(), d = { pid: pid, date: Date.now() + (++ctx.seq), qty: qty, rem: qty, cost: r2(cost), src: src, ref: ref || '', refNo: refNo || '', exp: exp || '' };
  ops.push({ t: 'set', c: 'batches', id: id, d: d });
  var remBefore = sum(lotsOf(pid, ctx), function (l) { return Math.max(0, l.rem); }), stkBefore = nz((prod(pid) || {}).stock) + nz(ctx.sd[pid]);
  (ctx.add[pid] = ctx.add[pid] || []).push(Object.assign({ id: id, isNew: true }, d));
  ctx.touch[pid] = 1; ctx.last[pid] = d.cost; ctx.sd[pid] = nz(ctx.sd[pid]) + qty;
  // barang sudah terjual sebelum dicatat masuk (stok minus): bagian itu langsung dianggap keluar dari lot
  var over = rq(remBefore - stkBefore); if (over > 1e-9) L.lotTrim(ops, ctx, pid, Math.min(over, qty));
};
// kurangi sisa lot tanpa mengubah stok (catatan lot dibuat sama dengan stok), urut lot paling lama dulu
L.lotTrim = function (ops, ctx, pid, qty) {
  var left = rq(qty);
  lotsOf(pid, ctx).forEach(function (l) {
    if (left <= 1e-9) return; var q = rq(Math.min(left, l.rem)); if (q <= 0) return;
    if (l.isNew) { var o = ctx.add[pid].filter(function (x) { return x.id === l.id; })[0]; o.rem = rq(o.rem - q); ops.filter(function (op) { return op.t === 'set' && op.id === l.id; }).forEach(function (op) { op.d.rem = o.rem; }); }
    else { ctx.rem[l.id] = rq(l.rem - q); ops.push({ t: 'upd', c: 'batches', id: l.id, d: { rem: DB.inc(-q) } }); }
    left = rq(left - q);
  });
  ctx.touch[pid] = 1;
};
// perbaikan sekali: produk yang sisa lotnya lebih besar dari stok
L.lotExcess = function () {
  var out = [];
  DB.all('products').forEach(function (p) {
    var rem = sum(DB.all('batches').filter(function (b) { return b.pid === p.id; }), function (b) { return Math.max(0, nz(b.rem)); });
    var ex = rq(rem - Math.max(0, nz(p.stock))); if (ex > 1e-6) out.push({ p: p, rem: rem, ex: ex });
  });
  return out;
};
L.lotSync = function () {
  var ops = [], ctx = L.ctx(), list = L.lotExcess();
  list.forEach(function (x) { L.lotTrim(ops, ctx, x.p.id, x.ex); });
  L.finishCost(ops, ctx);
  L.audit(ops, 'Samakan catatan lot dengan stok', list.length + ' produk', list.map(function (x) { return x.p.name + ' −' + num(x.ex); }).join(', ').slice(0, 300));
  return DB.commit(ops).then(function () { return list.length; });
};
// kembalikan barang ke lot asalnya (batal jual)
L.lotBack = function (ops, ctx, pid, bid, qty, cost) {
  var b = DB.get('batches', bid);
  if (!b) { L.lotIn(ops, ctx, pid, qty, cost, 'kembali', '', '', ''); return; }
  ctx.rem[bid] = rq((bid in ctx.rem ? ctx.rem[bid] : nz(b.rem)) + qty); ctx.sd[pid] = nz(ctx.sd[pid]) + rq(qty);
  ops.push({ t: 'upd', c: 'batches', id: bid, d: { rem: DB.inc(qty) } });
  ctx.touch[pid] = 1;
};
// ambil barang dari lot terlama. preferRef: ambil dulu dari lot pembelian tertentu (retur ke supplier)
L.lotOut = function (ops, ctx, pid, qty, preferRef) {
  var left = rq(qty), cost = 0, parts = [], lots = lotsOf(pid, ctx), p = prod(pid);
  if (preferRef) lots = lots.filter(function (l) { return l.ref === preferRef; }).concat(lots.filter(function (l) { return l.ref !== preferRef; }));
  lots.forEach(function (l) {
    if (left <= 1e-9) return;
    var q = rq(Math.min(left, l.rem)); if (q <= 0) return;
    if (l.isNew) { var o = ctx.add[pid].filter(function (x) { return x.id === l.id; })[0]; o.rem = rq(o.rem - q); }
    else ctx.rem[l.id] = rq(l.rem - q);
    ops.push({ t: 'upd', c: 'batches', id: l.id, d: { rem: DB.inc(-q) } });
    cost += q * l.cost; parts.push({ b: l.id, q: q, c: l.cost }); left = rq(left - q); ctx.last[pid] = l.cost;
  });
  if (left > 1e-9) { var fb = nz(ctx.last[pid] || (p && p.cost)); cost += left * fb; parts.push({ b: '', q: left, c: fb }); } // stok di catatan kurang (minus)
  ctx.touch[pid] = 1; ctx.sd[pid] = nz(ctx.sd[pid]) - rq(qty);
  return { cost: r2(cost), parts: parts };
};
L.peekCost = function (pid, qty, ctx) { return L.lotOut([], ctx || L.ctx(), pid, qty).cost; };
// harga modal tampilan = rata-rata lot yang masih ada (untuk nilai stok & margin)
L.finishCost = function (ops, ctx) {
  Object.keys(ctx.touch).forEach(function (pid) {
    var lots = lotsOf(pid, ctx), q = sum(lots, function (l) { return l.rem; });
    var c = q > 0 ? sum(lots, function (l) { return l.rem * l.cost; }) / q : nz(ctx.last[pid] || (prod(pid) || {}).cost);
    ops.push({ t: 'upd', c: 'products', id: pid, d: { cost: r2(c) } });
  });
};

/* ---------- produk & satuan ---------- */
function prod(id) { return DB.get('products', id); }
function unitsOf(p) { return p && p.units && p.units.length ? p.units : [{ n: (p && p.baseUnit) || 'pcs', f: 1 }]; }
// satuan yang dijual di kasir (satuan bisa disembunyikan dari kasir, misal butir untuk telur selain ukuran besar)
function noSell(p) { var u = unitsOf(p); return u.length > 0 && u.every(function (x) { return x.off; }); }
function saleUnits(p) { var u = unitsOf(p).filter(function (x) { return !x.off; }); return u.length ? u : unitsOf(p); }
function defSaleUnit(p) { var u = unitOf(p, p.saleUnit); return u.off ? saleUnits(p)[0].n : u.n; }
function unitOf(p, n) { var u = unitsOf(p); for (var i = 0; i < u.length; i++) if (u[i].n === n) return u[i]; return u[0]; }
function priceOf(p, unitName, tier, cust) {
  var u = unitOf(p, unitName);
  if (cust && cust.special && cust.special[p.id + '|' + u.n]) return nz(cust.special[p.id + '|' + u.n]);
  var base = unitsOf(p)[0];
  return nz(u[tier]) || nz(u.retail) || nz(base[tier]) * u.f || nz(base.retail) * u.f;
}
// tampilkan jumlah satuan dasar dalam satuan besar, misal 95 butir = "3 rak 5 butir"
function fmtQty(p, q) {
  if (!p) return num(q);
  // hanya satuan yang lebih besar/sama dengan satuan dasar (ons untuk produk kg tidak dipakai di sini)
  // satuan kemasan yang "pas" saja: kg untuk telur (16 butir) tidak dipakai karena 1 rak (30) bukan kelipatan 16
  var big = unitsOf(p).filter(function (u, i) { return i > 0 && u.f > 1; }).sort(function (a, b) { return b.f - a.f; }), keep = [];
  big.forEach(function (u) { if (/½|1\/2|setengah|^ons$|^liter$/i.test(u.n)) return; if (keep.every(function (k) { return Math.abs(k.f / u.f - Math.round(k.f / u.f)) < 1e-9; })) keep.push(u); }); // ½ rak tidak dipakai di tampilan stok: 150 rak 29 butir
  var us = keep.concat([unitsOf(p)[0]]), neg = q < 0, left = Math.abs(nz(q)), parts = [];
  us.forEach(function (u, i) {
    if (i === us.length - 1) {
      var kgU = u.f === 1 ? unitsOf(p).filter(function (x) { return x.f < 1 && /^(kg|kilo)/i.test(x.n); })[0] : null;
      if (kgU && left % 1 > 0.0001) { var whole = Math.floor(left + 1e-9), rest = r2((left - whole) / kgU.f); if (whole) parts.push(whole + ' ' + u.n); parts.push(num(rest, 2) + ' kg'); return; } // stok karung: "8 karung 13 kg"
      if (left > 0.0001 || !parts.length) parts.push(num(left, 3) + ' ' + u.n); return;
    }
    var k = Math.floor((left + 1e-9) / u.f); if (k > 0 && u.f > 1) { parts.push(k + ' ' + u.n); left = rq(left - k * u.f); }
  });
  return (neg ? '-' : '') + parts.join(' ');
}
function baseUnit(p) { return unitsOf(p)[0].n; }
/* Stok minimum otomatis = rata-rata terjual per hari (30 hari terakhir) × hari cadangan (bawaan 2 hari).
   Produk yang belum punya riwayat penjualan memakai stok minimum manual dari data produk. */
function minDays() { var s = DB.get('settings', 'main') || {}; return nz(s.minDays) > 0 ? nz(s.minDays) : 2; }
var _perDayC = { k: '', m: {} };
function perDayMap() {
  var k = Object.keys(DB.cache.sales || {}).length + ':' + Object.keys(DB.cache.returns || {}).length + ':' + Math.floor(Date.now() / 600000);
  if (_perDayC.k !== k) { var m = {}; L.productSales(period({ p: '30d' })).forEach(function (x) { m[x.pid] = Math.max(0, x.qty); }); _perDayC = { k: k, m: m }; }
  return _perDayC.m;
}
// rata-rata terjual per hari (satuan dasar); produk baru dibagi umurnya (minimal 7 hari) supaya tidak terlalu kecil
function perDayOf(p) {
  var q = perDayMap()[p.id] || 0; if (!q) return 0;
  var age = p.created ? Math.max(1, Math.ceil((Date.now() - p.created) / DAY)) : 30;
  return q / Math.min(30, Math.max(7, age));
}
function minIsAuto(p) { return perDayOf(p) > 0; }
function minStockOf(p) { var d = perDayOf(p); return d > 0 ? Math.ceil(d * minDays() - 1e-9) : nz(p.minStock); }
function lowStock() { return DB.all('products').filter(function (p) { var mn = minStockOf(p); return p.active !== false && mn > 0 && nz(p.stock) <= mn; }); }
function stockValue() { return sum(DB.all('products'), function (p) { return Math.max(0, nz(p.stock)) * nz(p.cost); }); }
function findByCode(code) {
  code = String(code || '').trim().toLowerCase(); if (!code) return null;
  var ps = DB.all('products');
  for (var i = 0; i < ps.length; i++) {
    var p = ps[i];
    if ((p.sku || '').toLowerCase() === code) return { p: p, u: unitsOf(p)[0].n };
    var us = unitsOf(p);
    for (var j = 0; j < us.length; j++) if (us[j].barcode && String(us[j].barcode).toLowerCase().split(/\s*,\s*/).indexOf(code) >= 0) return { p: p, u: us[j].n }; // boleh beberapa kode dipisah koma
  }
  return null;
}

/* ---------- akun kas / rekening ---------- */
function accs() { return sortBy(DB.all('accounts').filter(function (a) { return a.active !== false; }), function (a) { return a.order || a.name; }); }
var DP_ACC = '__dp'; // "akun" khusus: potong dari uang muka (pre-order) supplier
var CD_ACC = '__cdep'; // "akun" khusus: dibayar dari titipan (deposit) pelanggan — uangnya sudah diterima sebelumnya
function accName(id) { if (id === DP_ACC) return 'Uang muka supplier'; if (id === CD_ACC) return 'Titipan pelanggan'; var a = DB.get('accounts', id); return a ? a.name : '-'; }
var PAY_ACC_TYPES = { tunai: ['laci', 'kas'], transfer: ['bank', 'ewallet'], qris: ['tertunda', 'ewallet', 'bank'] };
// akun yang cocok untuk satu metode bayar (transfer → semua rekening bank, QRIS → akun dana tertunda)
function accsFor(method) {
  if (method === 'titipan') return [{ id: CD_ACC, name: 'Saldo titipan pelanggan' }];
  var t = PAY_ACC_TYPES[method]; if (!t) return accs();
  if (method === 'qris' && accs().some(function (a) { return a.type === 'tertunda'; })) t = ['tertunda', 'ewallet']; // QRIS masuk akun QRIS (belum cair), bukan langsung ke rekening
  var l = sortBy(accs().filter(function (a) { return t.indexOf(a.type) >= 0 && !a.pocket; }), function (a) { return t.indexOf(a.type) + '' + (a.order || a.name); });
  return l.length ? l : accs();
}
function accFor(method) {
  if (method === 'titipan') return CD_ACC;
  var m = S().payMap[method]; if (m && DB.get('accounts', m)) return m;
  var a = accsFor(method)[0];
  return a ? a.id : '';
}
function isPending(a) { return a && a.type === 'tertunda'; }
function liquidAccs() { return accs().filter(function (a) { return !isPending(a); }); }
var PAY_METHODS = [{ v: 'tunai', l: 'Tunai' }, { v: 'transfer', l: 'Transfer' }, { v: 'qris', l: 'QRIS' }];
var ACC_TYPES = [{ v: 'laci', l: 'Laci kasir' }, { v: 'kas', l: 'Kas (brankas/owner)' }, { v: 'bank', l: 'Rekening bank' }, { v: 'ewallet', l: 'E-wallet' }, { v: 'tertunda', l: 'Dana belum cair (QRIS/marketplace)' }];

/* ---------- PENJUALAN ---------- */
L.calcSale = function (d) {
  var cust = DB.get('customers', d.custId), sub = 0, pctx = L.ctx();
  var items = d.items.map(function (it) {
    var p = prod(it.pid), u = unitOf(p, it.unit), qty = nz(it.qty), price = nz(it.price), disc = nz(it.disc);
    var line = r2(qty * price - disc), base = rq(qty * u.f);
    sub += line;
    return { pid: it.pid, name: p ? p.name : it.name, unit: u.n, f: u.f, qty: qty, price: price, disc: disc, sub: line, base: base, cost: it.fixCost != null ? r2(nz(it.fixCost)) : p ? L.peekCost(it.pid, base, pctx) : 0 };
  });
  var disc = nz(d.disc), promo = d.promo ? DB.all('promos').filter(function (x) { return x.code === d.promo; })[0] : null, promoDisc = 0;
  if (promo) promoDisc = promo.type === '%' ? Math.round((sub - disc) * nz(promo.val) / 100) : nz(promo.val);
  var after = Math.max(0, r2(sub - disc - promoDisc)), tax = Math.round(after * nz(S().taxRate) / 100), total = Math.round(after + tax);
  var paidIn = sum(d.pays || [], function (x) { return x.amt; }), cashIn = sum((d.pays || []).filter(function (x) { return x.m === 'tunai'; }), function (x) { return x.amt; });
  // uang di luar harga barang yang ikut dibayar pelanggan: ongkir & uang tunai yang diminta pelanggan (keluar dari laci)
  var x = d.extra || {}, ongkir = r2(nz(x.ongkir)), tunaiOut = r2(nz(x.tunai)), extraIn = r2(ongkir + tunaiOut), goods = total, ongTempo = 0;
  // ongkir pengantar toko pada penjualan tempo: ikut masuk tagihan (piutang) pelanggan
  if (x.ongkirMode === 'toko' && ongkir > 0 && d.custId && paidIn < total + extraIn) { ongTempo = ongkir; total = r2(total + ongkir); extraIn = tunaiOut; }
  var change = Math.max(0, Math.min(cashIn, paidIn - extraIn - total)), paid = Math.max(0, Math.min(total, paidIn - extraIn - change)), due = r2(total - paid);
  var hpp = r2(sum(items, function (x) { return x.cost; })), ref = DB.get('customers', d.refId);
  var commission = ref ? Math.round((total - tax) * nz(ref.rate) / 100) : 0;
  return { items: items, subtotal: r2(sub), disc: disc, promo: promo ? promo.code : '', promoId: promo ? promo.id : '', promoDisc: promoDisc, tax: tax, total: total, paidIn: paidIn, change: change, paid: paid, due: due,
    hpp: hpp, profit: r2(total - tax - hpp), goods: goods, ongTempo: ongTempo, commission: commission, cust: cust, ref: ref,
    ongkir: ongkir, ongkirMode: x.ongkirMode === 'toko' ? 'toko' : 'kurir', tunaiOut: tunaiOut, extraIn: extraIn, cashOut: r2(tunaiOut + (x.ongkirMode === 'toko' ? 0 : ongkir)), toPay: r2(total + extraIn) };
};
// kasir hanya boleh transaksi di shift miliknya sendiri (berlaku untuk shift yang dibuka setelah aturan ini ada)
L.shiftBlock = function () {
  if (isBoss() || L.noGuard) return '';
  if (!accs().some(function (a) { return a.type === 'laci'; })) return '';
  var o = DB.all('shifts').filter(function (x) { return !x.closed; })[0];
  if (!o) return 'Laci belum dibuka. Tekan Mulai shift dulu dengan akun Anda sendiri.';
  if (o.strict && o.by !== ME.email) return 'Shift yang berjalan milik ' + (o.byName || o.by) + '. Transaksi hanya bisa dilakukan oleh kasir yang memulai shift. Minta ' + (o.byName || o.by) + ' menekan Laporan & ganti shift, lalu Anda Mulai shift dengan akun Anda.';
  return '';
};
// shift laci tempat nota ini terjadi (null kalau tidak ada)
L.saleShift = function (s) {
  return DB.all('shifts').filter(function (x) { return !x.void && x.date <= s.date && (!x.closed || nz(x.closeAt) >= s.date); }).sort(function (a, b) { return b.date - a.date; })[0] || null;
};
L.salePayEditable = function (s) {
  if (!s || s.status === 'batal') return 'Nota sudah dibatalkan';
  if (s.hist) return 'Data lama tidak punya pembayaran di saldo';
  if (s.extra && (nz(s.extra.ongkir) || nz(s.extra.tunai) || nz(s.extra.cashOut))) return 'Nota dengan ongkir / uang tunai: batalkan lalu input ulang';
  if (!(s.pays || []).length) return 'Nota ini belum ada pembayaran (tempo)';
  if ((s.pays || []).some(function (x) { return x.acc === CD_ACC; })) return 'Nota dibayar dari titipan: batalkan lalu input ulang';
  if (!isBoss()) { var sh = L.saleShift(s); if (!sh || sh.closed) return 'Shift nota ini sudah ditutup. Minta owner yang mengubah.'; }
  return '';
};
// ubah metode/akun pembayaran nota tanpa batal: total yang dibayar tetap sama
L.salePayEdit = function (sid, pays, why) {
  var s = DB.get('sales', sid), e = L.salePayEditable(s); if (e) throw new Error(e);
  var np = []; (pays || []).forEach(function (x) { if (nz(x.amt) > 0) np.push({ m: x.m, acc: x.acc || accFor(x.m), amt: r2(nz(x.amt)) }); });
  np.forEach(function (x) { if (!x.acc) throw new Error('Pilih akun untuk ' + x.m.toUpperCase()); });
  var oldT = r2(sum(s.pays, function (x) { return x.amt; })), newT = r2(sum(np, function (x) { return x.amt; }));
  if (Math.abs(oldT - newT) > 0.5) throw new Error('Total pembayaran harus tetap ' + rp(oldT) + ' (sekarang ' + rp(newT) + ')');
  var key = function (l) { return l.map(function (x) { return x.m + '|' + x.acc + '|' + x.amt; }).sort().join(','); };
  if (key(s.pays) === key(np)) throw new Error('Tidak ada yang berubah');
  var ops = [], dt = s.date + 1, desc = function (l) { return l.map(function (x) { return x.m.toUpperCase() + ' ' + accName(x.acc) + ' ' + rp(x.amt); }).join(' + '); };
  s.pays.forEach(function (x) { L.cash(ops, x.acc, -x.amt, 'jual', s.id, s.no, 'Ubah bayar ' + s.no + ': batal ' + x.m.toUpperCase(), { date: dt, payEdit: true }); });
  np.forEach(function (x) { L.cash(ops, x.acc, x.amt, 'jual', s.id, s.no, 'Ubah bayar ' + s.no + ': ' + x.m.toUpperCase() + (s.custName ? ' · ' + s.custName : ''), { date: dt, payEdit: true }); });
  var log = (s.payEdits || []).concat([{ at: Date.now(), by: ME.name || ME.email, from: desc(s.pays), to: desc(np), why: why || '' }]);
  ops.push({ t: 'upd', c: 'sales', id: s.id, d: { pays: np, payEdits: log } });
  L.audit(ops, 'Ubah pembayaran', s.no, desc(s.pays) + ' → ' + desc(np) + (why ? ' · ' + why : ''));
  return DB.commit(ops).then(L.afterTx);
};
L.saveSale = function (d) {
  if (!d.hist && !d.imp && !d.backdate && !L.realNow) { var sb = L.shiftBlock(); if (sb) throw new Error(sb); }
  if (d.backdate) return L.at(d.backdate, function () { return L.saveSale(Object.assign({}, d, { backdate: 0 })); });
  var hist = !!d.hist;
  if (hist && d.extra && nz(d.extra.ongkir) + nz(d.extra.tunai)) throw new Error('Ongkir / uang tunai tidak bisa dipakai untuk transaksi data lama');
  var c = L.calcSale(d), id = newId(), no = L.no('sale'), now = Date.now(), ops = [];
  if (!c.items.length) throw new Error('Keranjang kosong');
  if (c.due > 0 && !c.cust) throw new Error('Pembayaran kurang. Untuk penjualan tempo (piutang), pilih pelanggan dulu.');
  if (c.due > 0 && c.cust && c.cust.noTempo && !d.hist && !d.imp) throw new Error(c.cust.name + ' ditandai tidak boleh tempo (pernah tidak membayar). Minta pembayaran penuh.');
  var pays = [];
  (d.pays || []).forEach(function (x) { if (nz(x.amt) > 0) pays.push({ m: x.m, acc: x.acc || accFor(x.m), amt: nz(x.amt) }); });
  // kembalian dikurangkan dari pembayaran tunai
  var ch = c.change;
  pays.forEach(function (x) { if (ch > 0 && x.m === 'tunai') { var k = Math.min(ch, x.amt); x.amt = r2(x.amt - k); ch -= k; } });
  // ongkir & uang tunai untuk pelanggan diambil dari pembayaran transfer/QRIS, lalu tunainya keluar dari laci
  var outSrc = [], ongSrc = [], left = c.cashOut;
  if (c.extraIn > 0 && paidAfterChange(pays) < c.extraIn) throw new Error('Pembayaran belum mencakup ' + (c.ongkir && !c.ongTempo ? (c.ongkirMode === 'kurir' ? 'ongkir kurir (dibayar tunai dari laci)' : 'ongkir') : 'uang tunai untuk pelanggan') + ' ' + rp(c.extraIn) + (c.ongkir && c.ongkirMode === 'kurir' && !c.ongTempo ? '. Untuk tempo, pilih Ongkir untuk: Pengantar toko, atau minta ongkirnya dibayar dulu.' : c.ongkir && !c.cust ? '. Untuk tempo, pilih pelanggan dulu.' : ''));
  var tit = r2(sum(pays.filter(function (x) { return x.acc === CD_ACC; }), function (x) { return x.amt; }));
  if (tit > 0 && !hist) { if (!c.cust) throw new Error('Pilih pelanggan pemilik titipan'); if (tit > nz(c.cust.dep) + 0.5) throw new Error('Saldo titipan ' + c.cust.name + ' hanya ' + rp(c.cust.dep)); }
  pays.forEach(function (x) { if (left > 0 && x.m !== 'tunai' && x.acc !== CD_ACC) { var k = Math.min(left, x.amt); x.amt = r2(x.amt - k); left = r2(left - k); outSrc.push({ m: x.m, acc: x.acc, amt: k }); } });
  if (left > 0) throw new Error('Uang tunai yang keluar dari laci (' + rp(c.cashOut) + ') harus dibayar pelanggan lewat transfer/QRIS, bukan tunai.');
  var ongLeft = c.ongkirMode === 'toko' && !c.ongTempo ? c.ongkir : 0;
  pays.slice().sort(function (a, b) { return (a.m === 'tunai') - (b.m === 'tunai'); }).forEach(function (x) { if (ongLeft > 0 && x.acc !== CD_ACC) { var k = Math.min(ongLeft, x.amt); x.amt = r2(x.amt - k); ongLeft = r2(ongLeft - k); ongSrc.push({ m: x.m, acc: x.acc, amt: k }); } });
  var laciAcc = (d.extra && d.extra.laci) || accFor('tunai');
  if (c.cashOut > 0 && !laciAcc) throw new Error('Belum ada akun laci kasir');
  pays = pays.filter(function (x) { return x.amt > 0; });
  var pts = c.cust && S().pointPer > 0 ? Math.floor((c.total - c.tax) / S().pointPer) : 0;
  var sale = { no: no, date: now, branch: branch(), channel: d.channel || 'Toko', custId: c.cust ? c.cust.id : '', custName: c.cust ? c.cust.name : (d.custName || ''), refId: c.ref ? c.ref.id : '', refName: c.ref ? c.ref.name : '',
    tier: d.tier || 'retail', items: c.items, subtotal: c.subtotal, disc: c.disc, promo: c.promo, promoDisc: c.promoDisc, tax: c.tax, total: c.total, pays: pays, change: c.change, paid: c.paid, due: c.due,
    dueDate: c.due > 0 ? (d.dueDate || now + 14 * DAY) : 0, hpp: c.hpp, profit: c.profit, commission: c.commission, points: pts, status: 'ok', note: d.note || '', ship: d.ship || null,
    ongTempo: c.ongTempo || 0, extra: c.extraIn > 0 || c.ongTempo ? { ongkir: c.ongkir, ongkirMode: c.ongkirMode, ongkirNote: (d.extra || {}).ongkirNote || '', tunai: c.tunaiOut, cashOut: c.cashOut, laci: c.cashOut ? laciAcc : '', paidTotal: r2(c.paid + c.extraIn), src: outSrc.concat(ongSrc) } : null, by: ME.email, byName: ME.name, returned: 0, retCost: 0 };
  var ctx = L.ctx();
  c.items.forEach(function (it) {
    if (hist) { ops.push({ t: 'upd', c: 'products', id: it.pid, d: { soldQty: DB.inc(it.base), lastSold: Math.max(now, nz(prod(it.pid).lastSold)) } }); return; } // data lama: stok sudah dihitung di stok awal
    var o = L.lotOut(ops, ctx, it.pid, it.base);
    it.cost = o.cost; it.lots = o.parts;
    L.move(ops, it.pid, -it.base, 'jual', id, no, it.base ? o.cost / it.base : 0);
    ops.push({ t: 'upd', c: 'products', id: it.pid, d: { soldQty: DB.inc(it.base), lastSold: Math.max(now, nz(prod(it.pid).lastSold)) } });
  });
  L.finishCost(ops, ctx);
  sale.hpp = r2(sum(c.items, function (x) { return x.cost; })); sale.profit = r2(sale.total - sale.tax - sale.hpp);
  ops.unshift({ t: 'set', c: 'sales', id: id, d: sale });
  if (!hist) pays.forEach(function (x) { if (x.acc === CD_ACC) L.custDepLog(ops, c.cust.id, -x.amt, id, no, 'Dipakai untuk ' + no); else L.cash(ops, x.acc, x.amt, 'jual', id, no, x.m.toUpperCase() + (c.cust ? ' · ' + c.cust.name : '')); });
  if (hist) sale.hist = true;
  if (L.realNow) sale.late = true; // diinput dengan tanggal lalu: jamnya bukan jam asli
  if (d.imp) { sale.imp = d.imp; sale.impBatch = d.impBatch || ''; sale.impAt = L.realNow ? L.realNow() : Date.now(); }
  if (c.cashOut > 0) {
    var who = c.cust ? ' · ' + c.cust.name : '';
    outSrc.forEach(function (x) { L.cash(ops, x.acc, x.amt, 'transfer', id, no, 'Ditukar tunai di laci (' + x.m.toUpperCase() + ')' + who, { cashOut: 'masuk' }); });
    if (c.ongkirMode !== 'toko' && c.ongkir > 0) L.cash(ops, laciAcc, -c.ongkir, 'transfer', id, no, 'Ongkir dibayar tunai ke kurir' + ((d.extra || {}).ongkirNote ? ' (' + d.extra.ongkirNote + ')' : '') + who, { cashOut: 'ongkir' });
    if (c.tunaiOut > 0) L.cash(ops, laciAcc, -c.tunaiOut, 'transfer', id, no, 'Uang tunai diberikan ke pelanggan (lebih bayar)' + who, { cashOut: 'tunai' });
  }
  ongSrc.forEach(function (x) { L.cash(ops, x.acc, x.amt, 'lain', id, no, 'Ongkir antar ' + no + ((d.extra || {}).ongkirNote ? ' (' + d.extra.ongkirNote + ')' : ''), { cat: 'Ongkir' }); });
  if (c.cust) {
    ops.push({ t: 'upd', c: 'customers', id: c.cust.id, d: { spent: DB.inc(c.total), txCount: DB.inc(1), lastBuy: now, firstBuy: c.cust.firstBuy || now, due: DB.inc(c.due), points: DB.inc(pts) } });
  }
  if (c.ref && c.commission) ops.push({ t: 'upd', c: 'customers', id: c.ref.id, d: { comm: DB.inc(c.commission), refSales: DB.inc(c.total) } });
  if (c.promoId) ops.push({ t: 'upd', c: 'promos', id: c.promoId, d: { used: DB.inc(1) } });
  L.audit(ops, hist ? 'Catat penjualan lama' : 'Penjualan', no, rp(c.total) + ' · ' + sale.channel + (hist ? ' (stok & kas tidak diubah)' : ''));
  return DB.commit(ops).then(function () { sale.id = id; L.afterTx(); return sale; });
};
function paidAfterChange(pays) { return sum(pays, function (x) { return x.amt; }); }
// pelanggan transfer/QRIS lalu mengambil uang tunai dari laci (tanpa belanja), bisa dengan biaya jasa
L.cashSwap = function (bankAcc, laciAcc, amt, fee, note) {
  amt = r2(nz(amt)); fee = r2(nz(fee)); if (amt <= 0 || !bankAcc || !laciAcc || bankAcc === laciAcc) throw new Error('Periksa akun dan jumlah');
  var ops = [], ref = newId(), n = note ? ' · ' + note : '';
  L.cash(ops, bankAcc, amt, 'transfer', ref, '', 'Tukar transfer jadi tunai' + n, { cashOut: 'masuk' });
  L.cash(ops, laciAcc, -amt, 'transfer', ref, '', 'Tukar transfer jadi tunai' + n, { cashOut: 'tukar' });
  if (fee > 0) L.cash(ops, bankAcc, fee, 'lain', ref, '', 'Biaya jasa tarik tunai' + n, { cat: 'Jasa tarik tunai' });
  L.audit(ops, 'Tukar tunai', accName(bankAcc) + ' → ' + accName(laciAcc), rp(amt) + (fee ? ' + jasa ' + rp(fee) : ''));
  return DB.commit(ops).then(L.afterTx);
};
// hapus satu barang dari nota DATA LAMA (impor / catat penjualan lama): stok & saldo memang tidak pernah berubah, jadi cukup angka notanya
L.histItemDel = function (sid, i, why) {
  var s = DB.get('sales', sid); if (!s || !s.hist || s.status === 'batal') throw new Error('Hanya untuk nota data lama yang belum dibatalkan');
  if (!isBoss()) throw new Error('Hanya owner/manager');
  var it = s.items[i]; if (!it) throw new Error('Barang tidak ditemukan');
  if (s.items.length < 2) throw new Error('Ini barang terakhir di nota. Pakai Batalkan untuk menghapus seluruh nota.');
  var k = s.subtotal ? (s.total - nz(s.tax)) / s.subtotal : 1, dv = r2(nz(it.sub) * k);
  var items = s.items.filter(function (x, j) { return j !== i; });
  var total = r2(s.total - dv), hpp = r2(nz(s.hpp) - nz(it.cost)), dueCut = Math.min(nz(s.due), dv), payCut = r2(dv - dueCut);
  var pays = (s.pays || []).map(function (x) { return Object.assign({}, x); });
  for (var j = pays.length - 1; j >= 0 && payCut > 0; j--) { var c = Math.min(pays[j].amt, payCut); pays[j].amt = r2(pays[j].amt - c); payCut = r2(payCut - c); }
  pays = pays.filter(function (x) { return x.amt > 0; });
  var ops = [{ t: 'upd', c: 'sales', id: s.id, d: { items: items, subtotal: r2(s.subtotal - nz(it.sub)), total: total, hpp: hpp, profit: r2(total - nz(s.tax) - hpp), due: r2(nz(s.due) - dueCut), paid: r2(nz(s.paid) - (dv - dueCut)), pays: pays,
    itemDels: (s.itemDels || []).concat([{ at: Date.now(), by: ME.name || ME.email, name: it.name, qty: it.qty, unit: it.unit, sub: dv, why: why || '' }]) } }];
  ops.push({ t: 'upd', c: 'products', id: it.pid, d: { soldQty: DB.inc(-nz(it.base)) } });
  if (s.custId) ops.push({ t: 'upd', c: 'customers', id: s.custId, d: { spent: DB.inc(-dv), due: DB.inc(-dueCut) } });
  L.audit(ops, 'Hapus barang nota lama', s.no, it.name + ' ' + num(it.qty) + ' ' + it.unit + ' · ' + rp(dv) + (why ? ' · ' + why : ''));
  return DB.commit(ops).then(L.afterTx);
};
L.cancelSale = function (s, why) {
  if (s.status === 'batal') throw new Error('Sudah dibatalkan');
  if (nz(s.returned) > 0) throw new Error('Transaksi ini sudah ada retur. Batalkan tidak bisa, gunakan retur.');
  var ops = [];
  ops.push({ t: 'upd', c: 'sales', id: s.id, d: { status: 'batal', cancelBy: ME.email, cancelAt: Date.now(), cancelWhy: why || '', due: 0 } });
  var ctx = L.ctx();
  if (!s.hist) s.items.forEach(function (it) {
    if (it.lots && it.lots.length) it.lots.forEach(function (l) { if (l.b) L.lotBack(ops, ctx, it.pid, l.b, l.q, l.c); else L.lotIn(ops, ctx, it.pid, l.q, l.c, 'batal_jual', s.id, s.no); });
    else L.lotIn(ops, ctx, it.pid, it.base, it.base ? it.cost / it.base : 0, 'batal_jual', s.id, s.no);
    L.move(ops, it.pid, it.base, 'batal_jual', s.id, s.no, it.base ? it.cost / it.base : 0, 'Batal');
    ops.push({ t: 'upd', c: 'products', id: it.pid, d: { soldQty: DB.inc(-it.base) } });
  });
  L.finishCost(ops, ctx);
  if (s.hist) s.items.forEach(function (it) { ops.push({ t: 'upd', c: 'products', id: it.pid, d: { soldQty: DB.inc(-it.base) } }); });
  else (s.pays || []).forEach(function (x) { if (x.acc === CD_ACC) L.custDepLog(ops, s.custId, x.amt, s.id, s.no, 'Dikembalikan: ' + s.no + ' dibatalkan'); else L.cash(ops, x.acc, -x.amt, 'jual', s.id, s.no, 'Batal ' + s.no); });
  // pembayaran piutang yang sudah masuk ikut dikembalikan
  DB.all('cash').filter(function (x) { return x.ref === s.id && (x.kind === 'piutang' || ((x.kind === 'transfer' || x.kind === 'lain') && !x.reversal)); }).forEach(function (x) { L.cash(ops, x.acc, -x.amt, x.kind, s.id, s.no, 'Batal ' + s.no, { reversal: true, cashOut: x.cashOut || '', cat: x.cat || '' }); });
  if (s.custId) ops.push({ t: 'upd', c: 'customers', id: s.custId, d: { spent: DB.inc(-s.total), txCount: DB.inc(-1), due: DB.inc(-nz(s.due)), points: DB.inc(-nz(s.points)) } });
  if (s.refId && s.commission) ops.push({ t: 'upd', c: 'customers', id: s.refId, d: { comm: DB.inc(-s.commission), refSales: DB.inc(-s.total) } });
  L.audit(ops, 'Batal penjualan', s.no, why || '');
  return DB.commit(ops).then(L.afterTx);
};
// lines: [{i: index item, qty: jumlah dalam satuan jual}]
L.returnSale = function (s, lines, opts) {
  if (s.hist) throw new Error('Penjualan data lama tidak bisa diretur (stok & kas tidak ikut dicatat). Batalkan lalu input ulang bila salah.');
  var ops = [], id = newId(), no = L.no('ret'), ratio = s.subtotal ? (s.total - s.tax) / s.subtotal : 1, items = [], val = 0, costBack = 0, ctx = L.ctx();
  lines.forEach(function (l) {
    var it = s.items[l.i], q = nz(l.qty); if (!it || q <= 0) return;
    var base = rq(q * it.f), v = Math.round(it.sub / it.qty * q * ratio), cb = r2(it.cost / it.qty * q);
    items.push({ pid: it.pid, name: it.name, unit: it.unit, f: it.f, qty: q, base: base, value: v, cost: cb });
    val += v; costBack += cb;
    L.move(ops, it.pid, base, 'retur_jual', id, no, cb / base, opts.note);
    if (opts.restock) L.lotIn(ops, ctx, it.pid, base, cb / base, 'retur_jual', id, no);
    if (!opts.restock) L.move(ops, it.pid, -base, 'rusak', id, no, cb / base, 'Retur rusak ' + s.no);
    ops.push({ t: 'upd', c: 'products', id: it.pid, d: { soldQty: DB.inc(-base) } });
  });
  if (!items.length) throw new Error('Isi jumlah barang yang diretur');
  L.finishCost(ops, ctx);
  var ex = s.total - s.tax, withTax = ex > 0 ? Math.round(val * s.total / ex) : val; // uang kembali termasuk pajak
  var cut = Math.min(nz(s.due), withTax), refund = withTax - cut;
  if (refund > 0 && !opts.acc) throw new Error('Pilih akun untuk pengembalian uang');
  ops.push({ t: 'set', c: 'returns', id: id, d: { no: no, date: Date.now(), saleId: s.id, saleNo: s.no, custId: s.custId || '', items: items, amount: val, costBack: costBack, cut: cut, refund: refund, acc: opts.acc || '', restock: !!opts.restock, note: opts.note || '', by: ME.email } });
  ops.push({ t: 'upd', c: 'sales', id: s.id, d: { returned: DB.inc(val), retCost: DB.inc(costBack), due: DB.inc(-cut) } });
  if (refund > 0) L.cash(ops, opts.acc, -refund, 'retur_jual', id, no, 'Retur ' + s.no);
  if (s.custId) ops.push({ t: 'upd', c: 'customers', id: s.custId, d: { spent: DB.inc(-withTax), due: DB.inc(-cut) } });
  L.audit(ops, 'Retur penjualan', no, s.no + ' · ' + rp(val));
  return DB.commit(ops).then(L.afterTx);
};
L.payReceivable = function (s, acc, amt) {
  amt = Math.min(nz(amt), nz(s.due)); if (amt <= 0) throw new Error('Jumlah tidak valid');
  var ops = [];
  L.cash(ops, acc, amt, 'piutang', s.id, s.no, 'Pelunasan ' + (s.custName || ''));
  ops.push({ t: 'upd', c: 'sales', id: s.id, d: { due: DB.inc(-amt), paid: DB.inc(amt) } });
  if (s.custId) ops.push({ t: 'upd', c: 'customers', id: s.custId, d: { due: DB.inc(-amt) } });
  L.audit(ops, 'Terima piutang', s.no, rp(amt));
  return DB.commit(ops).then(L.afterTx);
};
// satu pembayaran untuk banyak nota pelanggan: dibagi ke nota terlama dulu, dalam satu catatan (grup)
L.payReceivablesCust = function (custId, acc, amt, note) {
  amt = r2(nz(amt)); if (amt <= 0 || !acc) throw new Error('Isi jumlah dan akun');
  var list = sortBy(L.receivables().filter(function (x) { return x.custId === custId; }), function (x) { return x.date; }), tot = r2(sum(list, function (x) { return x.due; }));
  if (!list.length) throw new Error('Tidak ada piutang');
  if (amt > tot + 0.5) throw new Error('Melebihi total piutang ' + rp(tot));
  var ops = [], left = amt, grp = newId(), c = DB.get('customers', custId) || {}, n = 0;
  list.forEach(function (s) {
    if (left <= 0.5) return; var k = r2(Math.min(left, s.due)); left = r2(left - k); n++;
    L.cash(ops, acc, k, 'piutang', s.id, s.no, 'Pelunasan ' + (c.name || s.custName || '') + (note ? ' · ' + note : ''), { payGrp: grp });
    ops.push({ t: 'upd', c: 'sales', id: s.id, d: { due: DB.inc(-k), paid: DB.inc(k) } });
  });
  ops.push({ t: 'upd', c: 'customers', id: custId, d: { due: DB.inc(-amt) } });
  L.audit(ops, 'Terima piutang (sekaligus)', c.name || '', rp(amt) + ' → ' + accName(acc) + ' · ' + n + ' nota');
  return DB.commit(ops).then(L.afterTx);
};
L.setShip = function (s, ship) {
  var ops = [{ t: 'upd', c: 'sales', id: s.id, d: { ship: Object.assign({}, s.ship || {}, ship) } }];
  L.audit(ops, 'Status kirim', s.no, ship.status || '');
  return DB.commit(ops);
};

/* ---------- PEMBELIAN ---------- */
L.calcPurchase = function (d) {
  var sub = 0;
  var items = (d.items || []).map(function (it) {
    var p = prod(it.pid), u = unitOf(p, it.unit), qty = nz(it.qty), price = nz(it.price);
    sub += qty * price;
    return { pid: it.pid, name: p ? p.name : '', unit: u.n, f: u.f, qty: qty, price: price, base: rq(qty * u.f), exp: it.exp || '' };
  });
  var ex = d.extra || {}, extra = nz(ex.ongkir) + nz(ex.bongkar) + nz(ex.lain), disc = nz(d.disc);
  var total = Math.round(sub - disc + extra), k = sub > 0 ? total / sub : 1;
  items.forEach(function (it) { it.landed = it.base ? r2(it.qty * it.price * k / it.base) : 0; }); // HPP per satuan dasar, termasuk ongkir & bongkar
  return { items: items, subtotal: r2(sub), extra: extra, disc: disc, total: total };
};
L.savePO = function (d, id) {
  var c = L.calcPurchase(d), sup = DB.get('suppliers', d.supId), ops = [], isNew = !id;
  id = id || newId();
  var doc = { no: d.no || L.no('po'), date: d.date || Date.now(), supId: d.supId, supName: sup ? sup.name : '', status: 'po', items: c.items, subtotal: c.subtotal, extra: d.extra || {}, disc: c.disc, total: c.total, paid: 0, due: 0, pays: [], note: d.note || '', by: ME.email, branch: branch() };
  ops.push({ t: 'set', c: 'purchases', id: id, d: doc });
  L.audit(ops, isNew ? 'Buat PO' : 'Ubah PO', doc.no, sup ? sup.name : '');
  return DB.commit(ops).then(function () { return id; });
};
// Terima barang: stok bertambah, HPP rata-rata diperbarui, utang supplier tercatat
/* ---------- uang muka / pre-order supplier ---------- */
L.dpLog = function (ops, supId, amt, ref, refNo, note, extra) {
  var sup = DB.get('suppliers', supId) || {}, e = Object.assign({ id: newId(), date: Date.now(), amt: r2(amt), ref: ref || '', refNo: refNo || '', note: note || '', by: ME.name || ME.email }, extra || {});
  ops.push({ t: 'upd', c: 'suppliers', id: supId, d: { dp: DB.inc(r2(amt)), dpLog: (sup.dpLog || []).concat([e]) } }); // riwayat disimpan di data supplier
};
/* ---------- Titipan (deposit) pelanggan ----------
   Pelanggan menitip uang dulu, barang diambil belakangan. Uangnya masuk rekening/laci (boleh langsung diputar untuk modal),
   tapi BUKAN omzet: tercatat sebagai titipan (utang toko ke pelanggan). Saat barang diambil, nota dibayar dari "Titipan pelanggan":
   omzet & laba diakui saat itu, saldo akun tidak bertambah lagi, sisa titipan berkurang. */
L.custDepLog = function (ops, cid, amt, ref, refNo, note, extra) {
  var c = DB.get('customers', cid) || {}, e = Object.assign({ id: newId(), date: Date.now(), amt: r2(amt), ref: ref || '', refNo: refNo || '', note: note || '', by: ME.name || ME.email }, extra || {});
  ops.push({ t: 'upd', c: 'customers', id: cid, d: { dep: DB.inc(r2(amt)), depLog: (c.depLog || []).concat([e]) } });
};
L.custDeposit = function (cid, acc, amt, note) {
  amt = r2(nz(amt)); var c = DB.get('customers', cid); if (!c || amt <= 0 || !acc) throw new Error('Periksa pelanggan, akun dan jumlah');
  var ops = [], id = newId(), prev = acc === '__prev';
  if (!prev) L.cash(ops, acc, amt, 'titipan', id, '', 'Titipan ' + c.name + (note ? ' · ' + note : ''));
  L.custDepLog(ops, cid, amt, id, '', (note || 'Terima titipan') + (prev ? ' (sudah diterima sebelumnya)' : ' · ke ' + accName(acc)), prev ? { prev: true } : {});
  L.audit(ops, 'Terima titipan pelanggan', c.name, rp(amt) + (prev ? ' (sudah diterima sebelumnya)' : ' → ' + accName(acc)));
  return DB.commit(ops).then(L.afterTx);
};
L.custDepRefund = function (cid, acc, amt, note) {
  amt = r2(nz(amt)); var c = DB.get('customers', cid); if (!c || amt <= 0 || !acc) throw new Error('Periksa akun dan jumlah');
  if (amt > nz(c.dep) + 0.5) throw new Error('Sisa titipan hanya ' + rp(c.dep));
  var ops = [], id = newId();
  L.cash(ops, acc, -amt, 'titipan', id, '', 'Kembalikan titipan ' + c.name + (note ? ' · ' + note : ''));
  L.custDepLog(ops, cid, -amt, id, '', 'Dikembalikan dari ' + accName(acc) + (note ? ' · ' + note : ''));
  L.audit(ops, 'Kembalikan titipan pelanggan', c.name, rp(amt));
  return DB.commit(ops).then(L.afterTx);
};
L.custDepTotal = function () { return sum(DB.all('customers'), function (c) { return Math.max(0, nz(c.dep)); }); };
// bayar uang muka: uang keluar dari akun, saldo uang muka supplier bertambah (aset, bukan biaya)
L.supPrepay = function (supId, acc, amt, note, plan) {
  amt = nz(amt); var sup = DB.get('suppliers', supId); if (!sup || amt <= 0 || !acc) throw new Error('Periksa supplier, akun dan jumlah');
  var ops = [], id = newId(), prev = acc === '__prev';
  if (!prev) L.cash(ops, acc, -amt, 'dp', id, '', 'Uang muka ' + sup.name + (note ? ' · ' + note : ''));
  L.dpLog(ops, supId, amt, id, '', (note || 'Bayar uang muka') + (prev ? ' (sudah dibayar sebelumnya)' : ''), Object.assign(plan && plan.pid ? { plan: plan } : {}, prev ? { prev: true } : {}));
  L.audit(ops, 'Uang muka supplier', sup.name, rp(amt));
  return DB.commit(ops).then(L.afterTx);
};
// uang muka dikembalikan supplier (pre-order batal/sisa)
L.supDpRefund = function (supId, acc, amt, note) {
  var sup = DB.get('suppliers', supId); amt = Math.min(nz(amt), nz(sup && sup.dp)); if (!sup || amt <= 0 || !acc) throw new Error('Periksa akun dan jumlah (maks. sisa uang muka)');
  var ops = [], id = newId();
  L.cash(ops, acc, amt, 'dp', id, '', 'Pengembalian uang muka ' + sup.name + (note ? ' · ' + note : ''));
  L.dpLog(ops, supId, -amt, id, '', note || 'Uang muka dikembalikan');
  L.audit(ops, 'Uang muka dikembalikan', sup.name, rp(amt));
  return DB.commit(ops).then(L.afterTx);
};
L.receivePurchase = function (d, id, pay) {
  if (d.backdate) return L.at(d.backdate, function () { return L.receivePurchase(Object.assign({}, d, { backdate: 0 }), id, pay); });
  var hist = !!d.hist, c = L.calcPurchase(d), sup = DB.get('suppliers', d.supId), ops = [], now = Date.now(), old = id ? DB.get('purchases', id) : null;
  if (!c.items.length) throw new Error('Belum ada barang');
  if (!sup) throw new Error('Pilih supplier');
  id = id || newId();
  var no = old && old.status === 'po' ? old.no.replace(/^[^-]+/, S().prefix.purchase) : (d.no || L.no('purchase'));
  var ctx = L.ctx();
  if (!hist) c.items.forEach(function (it) {
    var p = prod(it.pid); if (!p) return;
    L.lotIn(ops, ctx, it.pid, it.base, it.landed, 'beli', id, no, it.exp); // lot baru dengan harga modalnya sendiri
    L.move(ops, it.pid, it.base, 'beli', id, no, it.landed, sup.name);
    if (now >= nz(p.lastBuyAt)) ops.push({ t: 'upd', c: 'products', id: it.pid, d: { lastBuy: r2(it.price / it.f), lastSup: sup.id, lastBuyAt: now } });
  });
  L.finishCost(ops, ctx);
  var paid = Math.min(nz(pay && pay.amt), c.total), pays = [];
  if (!hist && pay && pay.acc === DP_ACC) paid = Math.min(paid, Math.max(0, nz(sup.dp)));
  if (paid > 0 && hist) pays.push({ date: now, acc: '', amt: paid, hist: true }); // sudah dibayar sebelum pakai aplikasi: saldo sekarang tidak berubah
  else if (paid > 0 && pay.acc === DP_ACC) { pays.push({ date: now, acc: DP_ACC, amt: paid }); L.dpLog(ops, sup.id, -paid, id, no, 'Dipotong untuk ' + no); }
  else if (paid > 0) { pays.push({ date: now, acc: pay.acc, amt: paid }); L.cash(ops, pay.acc, -paid, 'beli', id, no, sup.name); }
  var fee = !hist && pay && pay.acc && pay.acc !== DP_ACC ? r2(nz(pay.fee)) : 0;
  if (fee > 0) L.cash(ops, pay.acc, -fee, 'biaya', id, no, 'Biaya transfer bayar ' + sup.name, { cat: 'Biaya admin & MDR' });
  var due = r2(c.total - paid), dueDate = due > 0 ? (d.dueDate || now + nz(sup.terms || 14) * DAY) : 0;
  ops.push({ t: 'set', c: 'purchases', id: id, d: { no: no, poNo: old && old.status === 'po' ? old.no : '', date: old ? old.date : now, recvDate: now, supId: sup.id, supName: sup.name, status: 'diterima', items: c.items, subtotal: c.subtotal, extra: d.extra || {}, disc: c.disc, total: c.total, paid: paid, due: due, dueDate: dueDate, pays: pays, note: d.note || '', by: ME.email, byName: ME.name, branch: branch(), returned: 0, photo: d.photo || '', srcType: sup.type === 'warga' ? 'warga' : 'supplier', hist: hist, verified: d.verified != null ? !!d.verified : isBoss() } });
  if (due > 0) ops.push({ t: 'upd', c: 'suppliers', id: sup.id, d: { due: DB.inc(due) } });
  L.audit(ops, hist ? 'Catat pembelian lama' : 'Terima barang', no, sup.name + ' · ' + rp(c.total) + (hist ? ' (stok tidak diubah)' : ''));
  return DB.commit(ops).then(function () { L.afterTx(); return id; });
};
L.payPurchase = function (pu, acc, amt, fee) {
  amt = Math.min(nz(amt), nz(pu.due)); if (acc === DP_ACC) amt = Math.min(amt, Math.max(0, nz((DB.get('suppliers', pu.supId) || {}).dp)));
  if (amt <= 0) throw new Error(acc === DP_ACC ? 'Uang muka supplier ini sudah habis' : 'Jumlah tidak valid');
  var ops = [], pays = (pu.pays || []).concat([{ date: Date.now(), acc: acc, amt: amt }]);
  if (acc === DP_ACC) L.dpLog(ops, pu.supId, -amt, pu.id, pu.no, 'Dipotong untuk ' + pu.no);
  else L.cash(ops, acc, -amt, 'utang', pu.id, pu.no, 'Bayar ' + pu.supName);
  fee = acc === DP_ACC ? 0 : r2(nz(fee)); if (fee < 0) throw new Error('Biaya transfer tidak valid');
  if (fee > 0) L.cash(ops, acc, -fee, 'biaya', pu.id, pu.no, 'Biaya transfer bayar ' + pu.supName, { cat: 'Biaya admin & MDR' }); // biaya bank = biaya operasional, bukan utang supplier
  ops.push({ t: 'upd', c: 'purchases', id: pu.id, d: { pays: pays, paid: DB.inc(amt), due: DB.inc(-amt) } });
  ops.push({ t: 'upd', c: 'suppliers', id: pu.supId, d: { due: DB.inc(-amt) } });
  L.audit(ops, 'Bayar supplier', pu.no, rp(amt) + (fee ? ' + biaya transfer ' + rp(fee) : ''));
  return DB.commit(ops).then(function () { L.afterTx(); return { id: pu.id, amt: amt, acc: acc, fee: fee }; });
};
/* Koreksi harga pembelian yang sudah diterima (supplier mengubah harga setelah barang masuk).
   Mengubah: total & utang nota, modal lot dari nota ini (stok tersisa), modal produk,
   dan bila fixSold: modal (HPP) penjualan yang memakai barang dari nota ini. Stok & uang yang sudah dibayar tidak berubah. */
L.repricePurchase = function (pu, prices, fixSold) {
  var d = { items: pu.items.map(function (it, i) { return { pid: it.pid, unit: it.unit, qty: it.qty, price: prices[i] != null && prices[i] !== '' ? nz(prices[i]) : it.price, exp: it.exp }; }), extra: pu.extra || {}, disc: pu.disc || 0 };
  var c = L.calcPurchase(d), ops = [], delta = r2(c.total - nz(pu.total)), plan = L.repricePlan(pu, c);
  if (!delta && !plan.lots.length) throw new Error('Tidak ada harga yang berubah');
  var due = r2(nz(pu.due) + delta), over = 0;
  if (due < 0) { over = -due; due = 0; }
  var items = c.items.map(function (it, i) { return Object.assign({}, pu.items[i], { price: it.price, landed: it.landed, priceWas: pu.items[i].priceWas != null ? pu.items[i].priceWas : pu.items[i].price }); });
  ops.push({ t: 'upd', c: 'purchases', id: pu.id, d: { items: items, subtotal: c.subtotal, total: c.total, due: due, repriced: (pu.repriced || []).concat([{ date: Date.now(), by: ME.name || ME.email, from: nz(pu.total), to: c.total }]) } });
  if (r2(due - nz(pu.due))) ops.push({ t: 'upd', c: 'suppliers', id: pu.supId, d: { due: DB.inc(r2(due - nz(pu.due))) } });
  if (over > 0) L.dpLog(ops, pu.supId, over, pu.id, pu.no, 'Kelebihan bayar karena koreksi harga ' + pu.no);
  plan.lots.forEach(function (l) { ops.push({ t: 'upd', c: 'batches', id: l.id, d: { cost: l.to } }); });
  DB.all('moves').forEach(function (m) { if (m.type === 'beli' && m.ref === pu.id) { var it = c.items.filter(function (x) { return x.pid === m.pid; })[0]; if (it) ops.push({ t: 'upd', c: 'moves', id: m.id, d: { cost: it.landed } }); } });
  // modal produk = rata-rata lot yang tersisa dengan modal baru
  Object.keys(plan.pids).forEach(function (pid) {
    var lots = DB.all('batches').filter(function (b) { return b.pid === pid && nz(b.rem) > 1e-9; }), q = sum(lots, function (b) { return nz(b.rem); });
    if (q > 0) ops.push({ t: 'upd', c: 'products', id: pid, d: { cost: r2(sum(lots, function (b) { return nz(b.rem) * (plan.to[b.id] != null ? plan.to[b.id] : nz(b.cost)); }) / q) } });
    var p = prod(pid), it = c.items.filter(function (x) { return x.pid === pid; })[0];
    if (p && it && p.lastSup === pu.supId && nz(p.lastBuyAt) <= nz(pu.recvDate || pu.date) + 6e4) ops.push({ t: 'upd', c: 'products', id: pid, d: { lastBuy: r2(it.price / (it.f || 1)) } });
  });
  if (fixSold) plan.sales.forEach(function (x) {
    var hpp = r2(sum(x.items, function (it) { return nz(it.cost); }));
    ops.push({ t: 'upd', c: 'sales', id: x.s.id, d: { items: x.items, hpp: hpp, profit: r2(nz(x.s.total) - nz(x.s.tax) - hpp) } });
  });
  L.audit(ops, 'Koreksi harga pembelian', pu.no, pu.supName + ' · ' + rp(pu.total) + ' → ' + rp(c.total) + (fixSold && plan.sales.length ? ' · ' + plan.sales.length + ' nota jual ikut diperbaiki' : ''));
  return DB.commit(ops).then(function () { L.afterTx(); return { delta: delta, over: over, sales: fixSold ? plan.sales.length : 0 }; });
};
// rencana koreksi: lot mana berubah modalnya, dan penjualan mana yang memakai lot itu
L.repricePlan = function (pu, c) {
  var to = {}, lots = [], pids = {};
  DB.all('batches').forEach(function (b) {
    if (b.ref !== pu.id) return; var it = c.items.filter(function (x) { return x.pid === b.pid; })[0]; if (!it) return;
    if (Math.abs(nz(b.cost) - it.landed) > 0.004) { to[b.id] = it.landed; lots.push({ id: b.id, pid: b.pid, from: nz(b.cost), to: it.landed, rem: nz(b.rem), qty: nz(b.qty) }); pids[b.pid] = 1; }
  });
  var sales = [], soldDelta = 0;
  if (lots.length) DB.all('sales').forEach(function (s) {
    if (s.status === 'batal') return; var hit = false;
    var items = s.items.map(function (it) {
      if (!it.lots || !it.lots.some(function (pt) { return pt.b in to; })) return it;
      hit = true; var dc = 0, parts = it.lots.map(function (pt) { if (!(pt.b in to)) return pt; dc += nz(pt.q) * (to[pt.b] - nz(pt.c)); return Object.assign({}, pt, { c: to[pt.b] }); });
      soldDelta += dc; return Object.assign({}, it, { cost: r2(nz(it.cost) + dc), lots: parts });
    });
    if (hit) sales.push({ s: s, items: items });
  });
  return { to: to, lots: lots, pids: pids, sales: sales, soldDelta: r2(soldDelta) };
};
/* Pembelian data lama → hubungkan ke stok sekarang.
   Stok yang tidak punya asal supplier (stok awal/opname/penyesuaian) dialihkan ke lot pembelian data lama,
   dari pembelian terbaru ke terlama (yang lama dianggap sudah laku duluan). Jumlah stok, nilai stok, HPP, kas: tidak berubah. */
L.histLinkPlan = function () {
  var pus = sortBy(DB.all('purchases').filter(function (p) { return p.hist && !p.linked && p.status === 'diterima' && (p.items || []).length; }), function (p) { return -(p.recvDate || p.date || 0); });
  var free = {}; // pid -> lot tanpa supplier yang masih ada sisa
  DB.all('batches').forEach(function (b) { if (b.src !== 'beli' && b.src !== 'kemas' && nz(b.rem) > 1e-9) (free[b.pid] = free[b.pid] || []).push({ id: b.id, rem: nz(b.rem), cost: nz(b.cost), date: b.date }); });
  Object.keys(free).forEach(function (k) { free[k] = sortBy(free[k], function (b) { return b.date; }); });
  return pus.map(function (p) {
    var rows = (p.items || []).filter(function (it) { return it.pid && nz(it.base) > 0; }).map(function (it) {
      var need = nz(it.base), take = [], got = 0;
      (free[it.pid] || []).forEach(function (b) { if (got >= need - 1e-9 || b.rem <= 1e-9) return; var q = rq(Math.min(b.rem, need - got)); b.rem = rq(b.rem - q); got = rq(got + q); take.push({ b: b.id, q: q, c: b.cost }); });
      return { it: it, base: need, rem: got, take: take };
    });
    return { p: p, rows: rows };
  });
};
L.linkHist = function (plan) {
  var ops = [], n = 0;
  plan.forEach(function (x) {
    var links = [];
    x.rows.forEach(function (r) {
      var id = newId(), q = sum(r.take, function (t) { return t.q; }), c = q > 0 ? sum(r.take, function (t) { return t.q * t.c; }) / q : nz(r.it.landed);
      r.take.forEach(function (t) { ops.push({ t: 'upd', c: 'batches', id: t.b, d: { rem: DB.inc(-t.q) } }); });
      ops.push({ t: 'set', c: 'batches', id: id, d: { pid: r.it.pid, date: x.p.recvDate || x.p.date || Date.now(), qty: rq(r.base), rem: rq(q), cost: r2(c), src: 'beli', ref: x.p.id, refNo: x.p.no, exp: r.it.exp || '', linked: 1 } });
      links.push({ lot: id, take: r.take });
    });
    ops.push({ t: 'upd', c: 'purchases', id: x.p.id, d: { linked: Date.now(), links: links } }); n++;
  });
  if (!n) return Promise.resolve(0);
  L.audit(ops, 'Hubungkan pembelian data lama ke stok', n + ' nota', '');
  return DB.commit(ops).then(function () { L.afterTx(); return n; });
};
// batalkan hubungan: sisa lot pembelian dikembalikan menjadi stok tanpa supplier (jumlah & nilai stok tetap)
L.unlinkHist = function (pu) {
  var ops = [];
  (pu.links || []).forEach(function (l) {
    var b = DB.get('batches', l.lot); if (!b) return;
    if (nz(b.rem) > 1e-9) ops.push({ t: 'set', c: 'batches', id: newId(), d: { pid: b.pid, date: b.date, qty: rq(b.rem), rem: rq(b.rem), cost: nz(b.cost), src: 'awal', ref: '', refNo: '', exp: b.exp || '' } });
    ops.push({ t: 'del', c: 'batches', id: b.id });
  });
  ops.push({ t: 'upd', c: 'purchases', id: pu.id, d: { linked: 0, links: [] } });
  L.audit(ops, 'Lepas hubungan stok pembelian data lama', pu.no, '');
  return DB.commit(ops).then(function () { L.afterTx(); });
};
L.returnPurchase = function (pu, lines, opts) {
  if (pu.hist) throw new Error('Pembelian data lama (stok tidak ikut dicatat) tidak bisa diretur. Gunakan Penyesuaian stok bila perlu.');
  var ops = [], id = newId(), no = L.no('ret'), k = pu.subtotal ? pu.total / pu.subtotal : 1, val = 0, items = [], ctx = L.ctx();
  var done = {}; DB.all('returns').filter(function (r) { return r.purchaseId === pu.id && !r.void; }).forEach(function (r) { r.items.forEach(function (x) { done[x.pid + '|' + x.unit] = nz(done[x.pid + '|' + x.unit]) + nz(x.qty); }); });
  lines.forEach(function (l) {
    var it = pu.items[l.i], q = nz(l.qty); if (!it || q <= 0) return;
    var left = rq(nz(it.qty) - nz(done[it.pid + '|' + it.unit]));
    if (q > left + 1e-9) throw new Error(it.name + ': sudah diretur ' + num(nz(done[it.pid + '|' + it.unit])) + ' ' + it.unit + ', sisa yang bisa diretur ' + num(Math.max(0, left)) + ' ' + it.unit);
    var base = rq(q * it.f), v = Math.round(q * it.price * k), p = prod(it.pid);
    items.push({ pid: it.pid, name: it.name, unit: it.unit, f: it.f, qty: q, base: base, value: v });
    val += v;
    var o = L.lotOut(ops, ctx, it.pid, base, pu.id);
    L.move(ops, it.pid, -base, 'retur_beli', id, no, o.cost / base, pu.supName);
  });
  if (!items.length) throw new Error('Isi jumlah barang yang diretur');
  L.finishCost(ops, ctx);
  var cut = Math.min(nz(pu.due), val), refund = val - cut;
  if (refund > 0 && !opts.acc) throw new Error('Pilih akun penerima uang retur');
  if (refund > 0 && opts.acc === DP_ACC) L.dpLog(ops, pu.supId, refund, id, no, 'Retur ' + pu.no + ' jadi uang muka');
  else if (refund > 0) L.cash(ops, opts.acc, refund, 'retur_beli', id, no, 'Retur ke ' + pu.supName);
  ops.push({ t: 'upd', c: 'purchases', id: pu.id, d: { returned: DB.inc(val), due: DB.inc(-cut) } });
  if (cut) ops.push({ t: 'upd', c: 'suppliers', id: pu.supId, d: { due: DB.inc(-cut) } });
  ops.push({ t: 'set', c: 'returns', id: id, d: { no: no, date: Date.now(), purchaseId: pu.id, purchaseNo: pu.no, supId: pu.supId, items: items, amount: val, cut: cut, refund: refund, acc: opts.acc || '', note: opts.note || '', by: ME.email, kind: 'beli' } });
  L.audit(ops, 'Retur pembelian', no, pu.no + ' · ' + rp(val));
  return DB.commit(ops).then(L.afterTx);
};

// batalkan pembelian yang sudah diterima: stok dari nota ini dikeluarkan lagi, uang yang dibayar kembali ke akunnya
/* Koreksi barang & jumlah pembelian yang sudah diterima (salah input produk/jumlah), langsung di nota yang sama.
   Hanya selisihnya yang masuk/keluar stok. Utang supplier menyesuaikan total baru; kelebihan bayar menjadi uang muka di supplier. */
L.editPurchaseItems = function (pu, rows, why) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  if (!pu || pu.status !== 'diterima') throw new Error('Hanya pembelian yang sudah diterima');
  if (DB.all('returns').some(function (r) { return r.purchaseId === pu.id && !r.void; })) throw new Error('Nota ini sudah ada retur. Koreksi lewat retur ke supplier.');
  var c = L.calcPurchase({ items: rows.filter(function (r) { return r.pid && nz(r.qty) > 0; }), extra: pu.extra, disc: pu.disc });
  if (!c.items.length) throw new Error('Barang kosong. Kalau seluruh nota salah, pakai Batalkan pembelian.');
  var ops = [], ctx = L.ctx(), no = pu.no, ob = {}, nb = {}, nv = {}, ex = {}, chg = [];
  pu.items.forEach(function (it) { ob[it.pid] = rq(nz(ob[it.pid]) + nz(it.base)); });
  c.items.forEach(function (it) { nb[it.pid] = rq(nz(nb[it.pid]) + it.base); nv[it.pid] = nz(nv[it.pid]) + it.landed * it.base; if (it.exp && !ex[it.pid]) ex[it.pid] = it.exp; });
  Object.keys(Object.assign({}, ob, nb)).forEach(function (pid) {
    var d = rq(nz(nb[pid]) - nz(ob[pid])); if (Math.abs(d) < 1e-9) return;
    var p = prod(pid); chg.push((p ? p.name : pid) + ' ' + (d > 0 ? '+' : '') + (p ? fmtQty(p, d) : num(d)));
    if (pu.hist) return; // data lama: stok memang tidak diubah oleh nota ini
    if (d > 0) { var lc = nb[pid] ? r2(nv[pid] / nb[pid]) : 0; L.lotIn(ops, ctx, pid, d, lc, 'beli', pu.id, no, ex[pid] || ''); L.move(ops, pid, d, 'beli', pu.id, no, lc, 'Koreksi jumlah ' + no + ' · ' + pu.supName); }
    else { var o = L.lotOut(ops, ctx, pid, -d, pu.id); L.move(ops, pid, d, 'batal_beli', pu.id, no, o.cost / -d, 'Koreksi jumlah ' + no + ' · ' + pu.supName); }
  });
  L.finishCost(ops, ctx);
  var paid = nz(pu.paid), due = r2(c.total - paid), over = 0;
  if (due < 0) { over = -due; due = 0; L.dpLog(ops, pu.supId, over, pu.id, no, 'Kelebihan bayar ' + no + ' (koreksi barang)'); }
  var dd = r2(due - nz(pu.due)); if (Math.abs(dd) > 0.5) ops.push({ t: 'upd', c: 'suppliers', id: pu.supId, d: { due: DB.inc(dd) } });
  var sup = DB.get('suppliers', pu.supId) || {};
  var edits = (pu.itemEdits || []).concat([{ at: Date.now(), by: ME.name || ME.email, from: pu.total, to: c.total, chg: chg.join(', '), why: why || '' }]);
  ops.push({ t: 'upd', c: 'purchases', id: pu.id, d: { items: c.items, subtotal: c.subtotal, total: c.total, paid: Math.min(paid, c.total), due: due, dueDate: due > 0 ? (pu.dueDate || Date.now() + nz(sup.terms || 14) * DAY) : 0, itemEdits: edits } });
  L.audit(ops, 'Koreksi barang pembelian', no, pu.supName + ' · ' + rp(pu.total) + ' → ' + rp(c.total) + (chg.length ? ' · ' + chg.join(', ') : '') + (over ? ' · kelebihan ' + rp(over) + ' jadi uang muka' : '') + (why ? ' · ' + why : ''));
  return DB.commit(ops).then(function () { L.afterTx(); return { over: over, total: c.total, due: due }; });
};
L.voidPurchaseCheck = function (pu) {
  if (!pu || pu.status !== 'diterima') return 'Hanya pembelian yang sudah diterima';
  if (pu.hist) return 'Pembelian data lama tidak bisa dibatalkan di sini';
  var bad = [];
  pu.items.forEach(function (it) {
    var lots = DB.all('batches').filter(function (b) { return b.ref === pu.id && b.pid === it.pid; });
    var got = sum(lots, function (b) { return nz(b.qty); }), rem = sum(lots, function (b) { return nz(b.rem); });
    var ret = sum(DB.all('returns').filter(function (r) { return r.purchaseId === pu.id && !r.void; }), function (r) { return sum(r.items.filter(function (x) { return x.pid === it.pid; }), function (x) { return x.base; }); });
    var used = rq(got - rem - ret);
    if (used > 1e-6) bad.push(it.name + ' (' + fmtQty(prod(it.pid), used) + ' sudah terjual/terpakai)');
  });
  return bad.length ? 'Sebagian barang dari nota ini sudah terjual: ' + bad.join(', ') + '. Gunakan Retur ke supplier untuk sisanya.' : '';
};
L.voidPurchase = function (pu, why) {
  var e = L.voidPurchaseCheck(pu); if (e) throw new Error(e);
  if (!isBoss()) throw new Error('Hanya owner/manager');
  var ops = [], ctx = L.ctx(), no = pu.no, dp = 0, back = {};
  var seen = {}, rets = DB.all('returns').filter(function (r) { return r.purchaseId === pu.id && !r.void; });
  pu.items.forEach(function (it) {
    if (seen[it.pid]) return; seen[it.pid] = 1;
    var lots = DB.all('batches').filter(function (b) { return b.ref === pu.id && b.pid === it.pid; });
    var got = sum(lots, function (b) { return nz(b.qty); }), ret = sum(rets, function (r) { return sum(r.items.filter(function (x) { return x.pid === it.pid; }), function (x) { return nz(x.base); }); });
    var net = rq(got - ret); // stok yang masih "milik" nota ini (bisa minus kalau retur pernah lebih dari yang dibeli)
    if (net > 0) { var o = L.lotOut(ops, ctx, it.pid, net, pu.id); L.move(ops, it.pid, -net, 'batal_beli', pu.id, no, o.cost / net, pu.supName); }
    else if (net < 0) { var c = nz(it.landed) || nz(prod(it.pid) && prod(it.pid).cost); L.lotIn(ops, ctx, it.pid, -net, c, 'batal_beli', pu.id, no); L.move(ops, it.pid, -net, 'batal_beli', pu.id, no, c, pu.supName + ' (retur dikembalikan)'); }
  });
  rets.forEach(function (r) { ops.push({ t: 'upd', c: 'returns', id: r.id, d: { void: true } }); });
  L.finishCost(ops, ctx);
  // uang yang sudah dibayar kembali ke akun asalnya
  (pu.pays || []).forEach(function (x) { if (x.hist || !x.acc || !nz(x.amt)) return; if (x.acc === DP_ACC) dp += nz(x.amt); else back[x.acc] = nz(back[x.acc]) + nz(x.amt); });
  // uang retur yang sudah diterima dikurangkan (supaya tidak dihitung dua kali)
  rets.filter(function (r) { return nz(r.refund) > 0; }).forEach(function (r) { if (r.acc === DP_ACC) dp -= r.refund; else back[r.acc] = nz(back[r.acc]) - r.refund; });
  Object.keys(back).forEach(function (a) { if (Math.abs(back[a]) > 0.5) L.cash(ops, a, r2(back[a]), 'beli', pu.id, no, 'Batal pembelian ' + no + ' · ' + pu.supName); });
  if (Math.abs(dp) > 0.5) L.dpLog(ops, pu.supId, r2(dp), pu.id, no, 'Batal pembelian ' + no);
  if (nz(pu.due) > 0) ops.push({ t: 'upd', c: 'suppliers', id: pu.supId, d: { due: DB.inc(-nz(pu.due)) } });
  ops.push({ t: 'upd', c: 'purchases', id: pu.id, d: { status: 'batal', due: 0, voidAt: Date.now(), voidBy: ME.name || ME.email, voidWhy: why || '' } });
  L.audit(ops, 'Batal pembelian', no, pu.supName + ' · ' + rp(pu.total) + (why ? ' · ' + why : ''));
  return DB.commit(ops).then(L.afterTx);
};

/* ---------- PERSEDIAAN ---------- */
L.adjust = function (pid, qty, type, note, photo) {
  var p = prod(pid), ops = [], ctx = L.ctx(), c = nz(p && p.cost); if (!p || !qty) throw new Error('Jumlah tidak boleh 0');
  if (qty < 0) c = L.lotOut(ops, ctx, pid, -qty).cost / -qty; else L.lotIn(ops, ctx, pid, qty, c, type);
  L.move(ops, pid, qty, type, '', '', c, note);
  if (photo) ops.forEach(function (o) { if (o.c === 'moves' && o.t === 'set' && o.d.pid === pid && o.d.type === type) o.d.photo = photo; });
  L.finishCost(ops, ctx);
  L.audit(ops, 'Stok ' + type, p.name, num(qty) + ' ' + baseUnit(p) + (note ? ' · ' + note : ''));
  return DB.commit(ops).then(L.afterTx);
};
// beberapa barang keluar sekaligus (misal ambil barang pribadi owner); satu catatan per barang, satu kali simpan
L.adjustMany = function (rows, type, note) {
  var ops = [], ctx = L.ctx(), tot = 0, names = [];
  rows.forEach(function (r) {
    var p = prod(r.pid), q = rq(nz(r.qty)); if (!p || q <= 0) return;
    var c = L.lotOut(ops, ctx, r.pid, q).cost; tot += c;
    L.move(ops, r.pid, -q, type, '', '', q ? c / q : 0, note);
    if (r.x) { var mv = ops.filter(function (o) { return o.c === 'moves' && o.t === 'set'; }).pop(); if (mv) Object.assign(mv.d, r.x); }
    names.push(p.name + ' ' + fmtQty(p, q));
  });
  if (!names.length) throw new Error('Pilih barang dan jumlahnya');
  L.finishCost(ops, ctx);
  L.audit(ops, 'Stok ' + type, names.join(', '), rp(tot) + (note ? ' · ' + note : ''));
  return DB.commit(ops).then(L.afterTx).then(function () { return { total: r2(tot), names: names }; });
};
// stok awal: menambah stok + menentukan harga modal awal
L.openingStock = function (pid, qty, cost) {
  var p = prod(pid), ops = [], ctx = L.ctx();
  L.lotIn(ops, ctx, pid, qty, cost, 'awal');
  L.move(ops, pid, qty, 'awal', '', '', cost, 'Stok awal');
  L.finishCost(ops, ctx);
  L.audit(ops, 'Stok awal', p.name, num(qty) + ' ' + baseUnit(p));
  return DB.commit(ops).then(L.afterTx);
};
// awal = true: penyesuaian data awal (menyamakan stok aplikasi dengan stok fisik), tidak dihitung untung/rugi
L.opname = function (counts, note, awal) {
  var ops = [], ref = (awal ? 'SA-' : 'OP-') + dk(Date.now()), n = 0, ctx = L.ctx(), tp = awal ? 'sesuai_awal' : 'opname';
  counts.forEach(function (c) {
    var p = prod(c.pid); if (!p || c.counted === '' || c.counted == null) return;
    var diff = rq(nz(c.counted) - nz(p.stock)); if (!diff) return;
    var uc = nz(p.cost);
    if (diff < 0) uc = L.lotOut(ops, ctx, p.id, -diff).cost / -diff; else L.lotIn(ops, ctx, p.id, diff, uc, awal ? 'awal' : 'opname', '', ref);
    var nt = [note || (awal ? 'Penyesuaian data awal' : 'Stock opname'), c.note || ''].filter(Boolean).join(' · ') + ' (stok ' + num(p.stock) + ' → ' + num(c.counted) + ' ' + baseUnit(p) + ')';
    L.move(ops, p.id, diff, tp, '', ref, uc, nt); n++;
  });
  L.finishCost(ops, ctx);
  ops.push({ t: 'upd', c: 'settings', id: 'main', d: { lastOpname: Date.now() } });
  L.audit(ops, awal ? 'Penyesuaian stok data awal' : 'Stock opname', ref, n + ' produk berubah' + (awal ? ' (tidak dihitung untung/rugi)' : ''));
  return DB.commit(ops).then(function () { L.afterTx(); return n; });
};
/* Kemas ulang: misal 100 kg kurma curah → 50 pack 1 kg + 100 pack 500 g.
   outs: [{pid, qty (satuan dasar produk hasil), size (isi per 1 satuan dasar hasil, dalam satuan dasar bahan)}]
   Biaya bahan + kemasan + tenaga dibagi rata per isi, jadi susut otomatis masuk ke HPP produk hasil.
   Stok bahan berkurang, stok hasil bertambah: tidak ada stok ganda. */
L.calcRepack = function (d) {
  var src = prod(d.src), qty = nz(d.qty), ex = d.extra || {};
  var extra = nz(ex.kemasan) + nz(ex.tenaga) + nz(ex.lain), matCost = src && qty > 0 ? L.peekCost(src.id, qty) : 0;
  var content = sum(d.outs || [], function (o) { return nz(o.qty) * nz(o.size); }), total = matCost + extra;
  var per = content > 0 ? total / content : 0;
  return { src: src, qty: qty, matCost: matCost, extra: extra, total: r2(total), content: r2(content), shrink: r2(qty - content), shrinkPct: qty ? (qty - content) / qty : 0,
    outs: (d.outs || []).filter(function (o) { return o.pid && nz(o.qty) > 0; }).map(function (o) { return { pid: o.pid, qty: nz(o.qty), size: nz(o.size), unitCost: r2(per * nz(o.size)) }; }) };
};
L.repack = function (d) {
  var c = L.calcRepack(d), ops = [], id = newId(), no = L.no('repack'), ctx = L.ctx();
  if (!c.src || c.qty <= 0) throw new Error('Pilih bahan dan jumlahnya');
  if (!c.outs.length) throw new Error('Isi minimal satu hasil kemasan');
  if (c.content > c.qty + 1e-9) throw new Error('Isi hasil kemasan melebihi bahan yang dipakai');
  var out = L.lotOut(ops, ctx, c.src.id, c.qty);
  L.move(ops, c.src.id, -c.qty, 'kemas_keluar', id, no, out.cost / c.qty, 'Kemas ulang');
  c.outs.forEach(function (o) {
    L.lotIn(ops, ctx, o.pid, o.qty, o.unitCost, 'kemas', id, no);
    L.move(ops, o.pid, o.qty, 'kemas_masuk', id, no, o.unitCost, 'Dari ' + c.src.name);
    ops.push({ t: 'upd', c: 'products', id: o.pid, d: { repackOf: { pid: c.src.id, size: o.size } } });
  });
  L.finishCost(ops, ctx);
  if (d.payAcc && c.extra > 0) L.cash(ops, d.payAcc, -c.extra, 'kemas', id, no, 'Biaya kemas ulang');
  ops.push({ t: 'set', c: 'repacks', id: id, d: { no: no, date: Date.now(), src: c.src.id, srcName: c.src.name, qty: c.qty, outs: c.outs, extra: d.extra || {}, total: c.total, shrink: c.shrink, payAcc: d.payAcc || '', note: d.note || '', by: ME.email, srcLots: out.parts.filter(function (x) { return x.b; }).map(function (x) { return { b: x.b, q: x.q }; }) } });
  L.audit(ops, 'Kemas ulang', no, c.src.name + ' ' + num(c.qty) + ' ' + baseUnit(c.src));
  return DB.commit(ops).then(L.afterTx);
};

// batalkan kemas ulang (salah input): hasil kemasan ditarik lagi dari stok, bahan dikembalikan dengan modal semula, biaya kemas dikembalikan
L.repackVoid = function (r, why) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  if (!r || r.void) throw new Error('Kemas ulang ini sudah dibatalkan');
  var ops = [], ctx = L.ctx(), no = r.no;
  (r.outs || []).forEach(function (o) {
    var p = prod(o.pid); if (!p) return;
    if (nz(p.stock) + 1e-6 < nz(o.qty)) throw new Error('Stok ' + p.name + ' tinggal ' + fmtQty(p, p.stock) + ', padahal hasil kemas ulang ' + fmtQty(p, o.qty) + '. Sebagian sudah terjual; batalkan tidak bisa otomatis, koreksi dengan stok opname.');
  });
  var src = prod(r.src); if (!src) throw new Error('Produk bahan tidak ditemukan');
  (r.outs || []).forEach(function (o) {
    var out = L.lotOut(ops, ctx, o.pid, nz(o.qty));
    L.move(ops, o.pid, -nz(o.qty), 'kemas_keluar', r.id, no, nz(o.qty) ? out.cost / nz(o.qty) : 0, 'Batal kemas ulang' + (why ? ' · ' + why : ''));
  });
  var mv = DB.all('moves').filter(function (v) { return v.ref === r.id && v.type === 'kemas_keluar' && v.pid === r.src; })[0], uc = mv ? nz(mv.cost) : nz(src.cost);
  L.lotIn(ops, ctx, r.src, nz(r.qty), uc, 'kemas', r.id, no);
  L.move(ops, r.src, nz(r.qty), 'kemas_masuk', r.id, no, uc, 'Batal kemas ulang' + (why ? ' · ' + why : ''));
  L.finishCost(ops, ctx);
  var extra = r2(nz(r.total) - nz(r.qty) * uc);
  if (r.payAcc && extra > 0.5) L.cash(ops, r.payAcc, extra, 'kemas', r.id, no, 'Batal biaya kemas ulang ' + no);
  ops.push({ t: 'upd', c: 'repacks', id: r.id, d: { void: true, voidAt: Date.now(), voidBy: ME.name || ME.email, voidWhy: why || '' } });
  L.audit(ops, 'Batal kemas ulang', no, r.srcName + ' ' + num(r.qty) + (why ? ' · ' + why : ''));
  return DB.commit(ops).then(L.afterTx);
};
/* ---------- KEUANGAN ---------- */
L.cashEntry = function (d) {
  var amt = nz(d.amt); if (amt <= 0) throw new Error('Jumlah harus lebih dari 0');
  if (!d.acc) throw new Error('Pilih akun');
  var sign = { biaya: -1, prive: -1, modal: 1, lain: 1 }[d.kind] || 1, ops = [];
  L.cash(ops, d.acc, sign * amt, d.kind, '', '', d.note, Object.assign({ cat: d.cat || '', camp: d.camp || '' }, d.kind === 'prive' && d.kkMode ? { kkMode: d.kkMode, kkCat: d.kkCat || '', kkWal: d.kkWal || '' } : {}));
  L.audit(ops, { biaya: 'Pengeluaran', prive: 'Ambil pribadi', modal: 'Setor modal', lain: 'Pemasukan lain' }[d.kind], accName(d.acc), rp(amt) + ' ' + (d.cat || '') + ' ' + (d.note || ''));
  return DB.commit(ops).then(L.afterTx);
};
// pencairan dana tertunda (QRIS/marketplace) ke rekening; potongan MDR dicatat sebagai biaya
L.settle = function (from, to, gross, fee, note) {
  gross = r2(nz(gross)); fee = r2(nz(fee)); if (gross <= 0 || !to || from === to) throw new Error('Periksa akun dan jumlah');
  var ops = [], ref = newId();
  L.cash(ops, from, -gross, 'transfer', ref, '', note || ('Cair ke ' + accName(to)));
  L.cash(ops, to, gross, 'transfer', ref, '', note || ('Pencairan ' + accName(from)));
  // akun dengan pencairan otomatis: tandai transaksi terlama sebagai sudah cair supaya tidak dicairkan lagi oleh jadwal otomatis
  var fa = DB.get('accounts', from);
  if (fa && L.qrisAutoAccs().some(function (a) { return a.id === from; })) {
    var cum = 0; sortBy(L.qrisPending(fa), function (x) { return x.date; }).forEach(function (x) { if (cum + x.amt <= gross + 0.5) { cum += x.amt; ops.push({ t: 'upd', c: 'cash', id: x.id, d: { settled: ref, settledManual: true } }); } });
  }
  if (fee > 0) L.cash(ops, to, -fee, 'biaya', ref, '', 'Potongan MDR ' + accName(from), { cat: 'Biaya admin & MDR' });
  ops.push({ t: 'upd', c: 'accounts', id: from, d: { lastSettle: Date.now() } });
  L.audit(ops, 'Pencairan dana', accName(from) + ' → ' + accName(to), rp(gross) + (fee ? ' (MDR ' + rp(fee) + ')' : ''));
  return DB.commit(ops).then(L.afterTx);
};
/* ---------- Pencairan QRIS otomatis sesuai jadwal bank ----------
   Akun "dana belum cair" dengan settleMode 'jadwal' / 'realtime': pada tiap jam cair, semua transaksi QRIS sebelum batas jam
   dipindah ke rekening tujuan. MDR dihitung per transaksi (bebas sampai feeFree, di atas itu fee %), dicatat sebagai biaya.
   Jadwal "07:00-10:00" = transaksi sebelum 07:00 dianggap cair paling lambat 10:00; "09:00" = sebelum 09:00 cair 09:00. Jam perangkat (WITA). */
var QRIS_PRESET = { bri: '07:00-10:00, 14:00-15:00, 18:00-19:00, 22:00-23:00', mandiri: '09:00, 17:00, 21:00' };
function hm2m(t) { var m = /^(\d{1,2})[.:](\d{2})$/.exec(String(t).trim()); return m ? +m[1] * 60 + +m[2] : null; }
L.qrisSlots = function (a) {
  return String(a.settleSched || '').split(/[,;\n]+/).map(function (x) { var p = x.split('-'), c = hm2m(p[0]), t = p[1] != null ? hm2m(p[1]) : c; return c == null || t == null ? null : { cut: c, at: Math.max(t, c) }; })
    .filter(Boolean).sort(function (x, y) { return x.at - y.at; });
};
L.qrisFee = function (a, amt) { return amt > nz(a.feeFree != null ? a.feeFree : 500000) ? Math.round(amt * nz(a.fee != null ? a.fee : 0.3) / 100) : 0; };
L.qrisAutoAccs = function () { return accs().filter(function (a) { return a.type === 'tertunda' && a.settleTo && (a.settleMode === 'jadwal' || a.settleMode === 'realtime'); }); };
// jadwal cair berikutnya (untuk tampilan)
L.qrisNext = function (a, from) {
  from = from || Date.now(); if (a.settleMode === 'realtime') return from;
  var sl = L.qrisSlots(a), d0 = dayStart(from);
  for (var k = 0; k < 3; k++) for (var i = 0; i < sl.length; i++) { var p = d0 + k * DAY + sl[i].at * 60000; if (p > from) return p; }
  return 0;
};
L.qrisPending = function (a, before) {
  return DB.all('cash').filter(function (x) { return x.acc === a.id && (x.kind === 'jual' || x.kind === 'piutang' || x.kind === 'retur_jual') && !x.settled && x.date > nz(a.autoFrom) && (before == null || x.date < before); });
};
// jalankan semua pencairan yang sudah lewat jadwalnya; aman dipanggil berulang (tiap transaksi ditandai settled)
L.autoSettle = function () {
  var now = Date.now(), jobs = [];
  L.qrisAutoAccs().forEach(function (a) {
    var last = Math.max(nz(a.autoLast), nz(a.autoFrom)), ev = [];
    if (a.settleMode === 'realtime') ev.push({ p: now, c: now - 60000 });
    else { var sl = L.qrisSlots(a); for (var d = dayStart(last); d <= now; d += DAY) sl.forEach(function (s) { var p = d + s.at * 60000; if (p > last && p <= now) ev.push({ p: p, c: d + s.cut * 60000 }); }); }
    if (!ev.length) return;
    ev.sort(function (x, y) { return x.p - y.p; });
    var done = {};
    ev.forEach(function (e) {
      var rows = L.qrisPending(a, e.c).filter(function (x) { return !done[x.id]; }); rows.forEach(function (x) { done[x.id] = 1; });
      var gross = r2(sum(rows, function (x) { return x.amt; }));
      if (rows.length && gross > 0.5) jobs.push({ a: a, e: e, rows: rows, gross: gross, fee: r2(sum(rows, function (x) { return x.amt > 0 ? L.qrisFee(a, x.amt) : 0; })) });
    });
    jobs.push({ a: a, mark: ev[ev.length - 1].p });
  });
  return jobs.reduce(function (pr, j) {
    return pr.then(function () {
      var ops = [];
      if (j.mark) { ops.push({ t: 'upd', c: 'accounts', id: j.a.id, d: { autoLast: j.mark } }); return DB.commit(ops); }
      var build = function (rowsLive) { return L.at(j.e.p, function () { var o = []; qsBuild(o, j, rowsLive); return o; }); };
      if (DB.mode === 'firebase') return DB.fs.runTransaction(function (tx) { // baca ulang di server: transaksi yang sudah dicairkan perangkat lain dilewati
        return Promise.all(j.rows.map(function (x) { return tx.get(DB.fs.collection('cash').doc(x.id)); })).then(function (sn) {
          var live = j.rows.filter(function (x, i) { return sn[i].exists && !sn[i].data().settled; });
          if (!live.length || sum(live, function (x) { return x.amt; }) <= 0.5) return 0;
          build(live).forEach(function (op) { DB.txApply(tx, op); }); return live.length;
        });
      });
      return DB.commit(build(j.rows));
    });
  }, Promise.resolve()).then(function () { if (jobs.some(function (j) { return !j.mark; })) L.afterTx(); return jobs.filter(function (j) { return !j.mark; }).length; });
};
function qsBuild(ops, j, rows) {
  j = Object.assign({}, j, { rows: rows, gross: r2(sum(rows, function (x) { return x.amt; })), fee: r2(sum(rows, function (x) { return x.amt > 0 ? L.qrisFee(j.a, x.amt) : 0; })) });
  (function () {
        var ref = newId(), tm = new Date(j.e.p), lbl = String(tm.getHours()).padStart(2, '0') + ':' + String(tm.getMinutes()).padStart(2, '0');
        L.cash(ops, j.a.id, -j.gross, 'transfer', ref, '', 'Pencairan otomatis ke ' + accName(j.a.settleTo) + ' (' + (j.a.settleMode === 'realtime' ? 'real-time' : 'jadwal ' + lbl) + ', ' + j.rows.length + ' transaksi)', { auto: true });
        L.cash(ops, j.a.settleTo, j.gross, 'transfer', ref, '', 'Pencairan otomatis ' + accName(j.a.id) + ' (' + j.rows.length + ' transaksi)', { auto: true });
        if (j.fee > 0) L.cash(ops, j.a.settleTo, -j.fee, 'biaya', ref, '', 'Potongan MDR ' + accName(j.a.id) + ' (transaksi di atas ' + rp(nz(j.a.feeFree != null ? j.a.feeFree : 500000)) + ')', { cat: 'Biaya admin & MDR', auto: true });
        j.rows.forEach(function (x) { ops.push({ t: 'upd', c: 'cash', id: x.id, d: { settled: ref } }); });
        ops.push({ t: 'upd', c: 'accounts', id: j.a.id, d: { lastSettle: j.e.p } });
        L.audit(ops, 'Pencairan QRIS otomatis', accName(j.a.id) + ' → ' + accName(j.a.settleTo), rp(j.gross) + (j.fee ? ' (MDR ' + rp(j.fee) + ')' : '') + ' · ' + j.rows.length + ' transaksi');
  })();
}
/* Cek pencairan berlebih: saldo akun QRIS seharusnya ≥ jumlah transaksi yang belum cair.
   Kalau lebih kecil, ada uang yang dicairkan dua kali (perangkat ganda / pencairan manual + otomatis). */
L.qrisCheck = function (a) {
  var pend = r2(sum(L.qrisPending(a), function (x) { return x.amt; })), bal = r2(nz(a.balance)), over = r2(pend - bal);
  var dups = [];
  DB.all('cash').forEach(function (c) {
    if (c.acc !== a.id || c.kind !== 'transfer' || !c.auto || c.amt >= 0 || c.dupFixOf) return;
    var got = r2(sum(DB.all('cash').filter(function (x) { return x.settled === c.ref; }), function (x) { return x.amt; })), ex = r2(-c.amt - got - nz(c.dupFix));
    if (ex > 0.5) dups.push({ c: c, ex: ex });
  });
  return { pend: pend, bal: bal, over: over > 0.5 ? over : 0, dups: dups };
};
// perkiraan MDR yang ikut terpotong dobel (sebanding dengan kelebihan pada tiap pencairan)
L.qrisFeeEst = function (a, amt) {
  var left = r2(nz(amt)), fb = 0;
  L.qrisCheck(a).dups.forEach(function (d) { if (left <= 0.5) return; var take = Math.min(left, d.ex); left = r2(left - take); var fe = DB.all('cash').filter(function (x) { return x.ref === d.c.ref && x.kind === 'biaya'; })[0]; if (fe) fb += Math.round(-fe.amt * take / -d.c.amt); });
  return fb;
};
// kembalikan kelebihan pencairan: dari rekening tujuan ke akun QRIS (+ MDR yang ikut terpotong dobel)
L.qrisFixOver = function (a, amt, note, feeOverride) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  amt = r2(nz(amt)); if (amt <= 0) throw new Error('Jumlah tidak valid');
  var ops = [], ref = newId(), ck = L.qrisCheck(a), left = amt, feeBack = 0;
  ck.dups.forEach(function (d) {
    if (left <= 0.5) return; var take = Math.min(left, d.ex); left = r2(left - take);
    var gross = -d.c.amt, fe = DB.all('cash').filter(function (x) { return x.ref === d.c.ref && x.kind === 'biaya'; })[0];
    if (fe) feeBack += Math.round(-fe.amt * take / gross);
    ops.push({ t: 'upd', c: 'cash', id: d.c.id, d: { dupFix: r2(nz(d.c.dupFix) + take) } });
  });
  if (feeOverride != null && feeOverride !== '') feeBack = Math.max(0, Math.round(nz(feeOverride)));
  var to = a.settleTo;
  L.cash(ops, a.id, amt, 'transfer', ref, '', note || 'Koreksi pencairan dobel (dikembalikan dari ' + accName(to) + ')', { dupFixOf: true });
  L.cash(ops, to, -amt, 'transfer', ref, '', note || 'Koreksi pencairan dobel ' + accName(a.id), { dupFixOf: true });
  if (feeBack > 0) L.cash(ops, to, feeBack, 'biaya', ref, '', 'Koreksi MDR pencairan dobel ' + accName(a.id), { cat: 'Biaya admin & MDR' });
  L.audit(ops, 'Koreksi pencairan QRIS dobel', accName(a.id), rp(amt) + (feeBack ? ' + MDR ' + rp(feeBack) : ''));
  return DB.commit(ops).then(L.afterTx);
};
var QRIS_RUN = false;
L.autoSettleTick = function () {
  if (QRIS_RUN || !ME || (DB.mode === 'firebase' && !navigator.onLine) || !L.qrisAutoAccs().length) return;
  QRIS_RUN = true; // jeda acak supaya dua perangkat yang terbuka bersamaan tidak mencairkan dobel (perangkat lain sudah menandai transaksinya)
  setTimeout(function () { try { L.autoSettle().catch(function (e) { console.warn('autoSettle', e); }).then(function () { QRIS_RUN = false; }); } catch (e) { QRIS_RUN = false; console.warn(e); } }, DB.mode === 'firebase' ? 2000 + Math.random() * 20000 : 0);
};
// batalkan catatan uang manual (pengeluaran, pindah dana, setor modal, prive, koreksi, lainnya): dibuat catatan kebalikan pada tanggal yang sama
var VOIDABLE = { biaya: 1, modal: 1, prive: 1, lain: 1, transfer: 1, koreksi: 1 };
L.cashGroup = function (c) {
  if (!c || !VOIDABLE[c.kind] || c.void || c.voidOf) return null;
  if (c.ref && ['sales', 'purchases', 'shifts', 'repacks', 'loans', 'kasbon', 'returns'].some(function (k) { return DB.get(k, c.ref); })) return null; // dari fitur lain: perbaiki lewat fiturnya
  var g = c.ref ? DB.all('cash').filter(function (x) { return x.ref === c.ref && !x.void && !x.voidOf; }) : [c];
  return g.length ? g : null;
};
L.voidCash = function (c, why) {
  var g = L.cashGroup(c); if (!g) throw new Error('Catatan ini tidak bisa dibatalkan di sini');
  var ops = [];
  g.forEach(function (e) {
    L.cash(ops, e.acc, -nz(e.amt), e.kind, e.ref, e.refNo, 'BATAL: ' + (e.note || '') + (why ? ' (' + why + ')' : ''), { date: nz(e.date) + 1, cat: e.cat || '', voidOf: e.id });
    ops.push({ t: 'upd', c: 'cash', id: e.id, d: { void: Date.now(), voidBy: ME.email, voidWhy: why || '' } });
  });
  L.audit(ops, 'Batalkan catatan uang', CASH_KINDS[c.kind] || c.kind, rp(Math.abs(c.amt)) + (why ? ' · ' + why : ''));
  return DB.commit(ops).then(L.afterTx);
};
L.transfer = function (from, to, amt, note) {
  amt = nz(amt); if (amt <= 0 || !from || !to || from === to) throw new Error('Periksa akun dan jumlah');
  var ops = [], ref = newId();
  L.cash(ops, from, -amt, 'transfer', ref, '', note || ('Ke ' + accName(to)));
  L.cash(ops, to, amt, 'transfer', ref, '', note || ('Dari ' + accName(from)));
  L.audit(ops, 'Pindah dana', accName(from) + ' → ' + accName(to), rp(amt));
  return DB.commit(ops).then(L.afterTx);
};
// owner menerima setoran uang besar dari kasir; selisih (kalau ada) dicatat di akun tujuan
L.recvDeposit = function (sh, amt, note, to2) {
  amt = nz(amt); var ops = [], diff = r2(amt - nz(sh.big)), to = sh.depositTo, d = { recvAt: Date.now(), recvBy: ME.email, recvByName: ME.name, recvAmt: amt, recvDiff: diff, recvNote: note || '' };
  if (sh.transit) { // uang baru masuk ke akun penerima sekarang
    to = to2 || to; d.depositTo = to;
    if (nz(sh.big)) L.cash(ops, to, nz(sh.big), 'transfer', sh.id, '', 'Setoran kasir ' + (sh.byName || '') + ' diterima ' + (ME.name || ''));
    ops.push({ t: 'upd', c: 'shifts', id: sh.id, d: d });
    if (diff && to) L.cash(ops, to, diff, 'koreksi', sh.id, '', 'Selisih setoran kasir ' + (sh.byName || '') + (note ? ' · ' + note : ''));
    L.audit(ops, 'Terima setoran kasir', sh.byName || sh.by || '', 'tercatat ' + rp(sh.big) + ', diterima ' + rp(amt) + ' → ' + accName(to));
    return DB.commit(ops).then(L.afterTx);
  }
  // setoran tercatat ke akun lain (misal BRI) padahal uangnya dipegang owner: pindahkan
  if (to2 && to && to2 !== to && nz(sh.big)) {
    var ref = newId();
    L.cash(ops, to, -nz(sh.big), 'transfer', ref, '', 'Setoran kasir ' + (sh.byName || '') + ' dipindah ke ' + accName(to2));
    L.cash(ops, to2, nz(sh.big), 'transfer', ref, '', 'Setoran kasir ' + (sh.byName || '') + ' (semula tercatat di ' + accName(to) + ')');
    d.depositTo = to2; d.depositFrom0 = to; to = to2;
  }
  ops.push({ t: 'upd', c: 'shifts', id: sh.id, d: d });
  if (diff && to) L.cash(ops, to, diff, 'koreksi', sh.id, '', 'Selisih setoran kasir ' + (sh.byName || '') + (note ? ' · ' + note : ''));
  L.audit(ops, 'Terima setoran kasir', sh.byName || sh.by || '', 'tercatat ' + rp(sh.big) + ', diterima ' + rp(amt));
  return DB.commit(ops).then(L.afterTx);
};
// setor tunai (ATM / teller) dari kas ke rekening; biaya admin dicatat sebagai biaya
L.cashDeposit = function (from, to, amt, fee, note) {
  amt = nz(amt); fee = nz(fee); if (amt <= 0 || !from || !to || from === to) throw new Error('Periksa akun dan jumlah');
  var ops = [], ref = newId(), n = note ? ' · ' + note : '';
  L.cash(ops, from, -amt, 'transfer', ref, '', 'Setor tunai ke ' + accName(to) + n);
  L.cash(ops, to, amt, 'transfer', ref, '', 'Setor tunai dari ' + accName(from) + n);
  if (fee > 0) L.cash(ops, to, -fee, 'biaya', ref, '', 'Biaya setor tunai' + n, { cat: 'Biaya admin & MDR' });
  L.audit(ops, 'Setor tunai', accName(from) + ' → ' + accName(to), rp(amt) + (fee ? ', biaya ' + rp(fee) : ''));
  return DB.commit(ops).then(L.afterTx);
};
// samakan saldo aplikasi dengan saldo sebenarnya; selisih dicatat sebagai koreksi
L.reconcile = function (acc, actual, note) {
  var a = DB.get('accounts', acc), diff = r2(nz(actual) - nz(a.balance)), ops = [];
  L.cash(ops, acc, diff, 'koreksi', '', '', note || 'Rekonsiliasi');
  ops.push({ t: 'upd', c: 'accounts', id: acc, d: { reconAt: Date.now(), reconBal: nz(actual) } });
  L.audit(ops, 'Rekonsiliasi', a.name, 'selisih ' + rp(diff));
  return DB.commit(ops).then(function () { L.afterTx(); return diff; });
};
L.openShift = function (acc, counted) {
  var a = DB.get('accounts', acc), ops = [], id = newId(), diff = r2(nz(counted) - nz(a.balance));
  ops.push({ t: 'set', c: 'shifts', id: id, d: { date: Date.now(), acc: acc, openCount: nz(counted), openExpected: nz(a.balance), openDiff: diff, by: ME.email, byName: ME.name, closed: false, strict: true } });
  if (diff) L.cash(ops, acc, diff, 'koreksi', id, '', 'Selisih buka laci');
  L.audit(ops, 'Buka laci', a.name, rp(counted));
  return DB.commit(ops);
};
L.closeShift = function (sh, counted, deposit, info) {
  var a = DB.get('accounts', sh.acc), ops = [], exp = nz(a.balance), diff = r2(nz(counted) - exp);
  ops.push({ t: 'upd', c: 'shifts', id: sh.id, d: Object.assign({ closed: true, closeAt: Date.now(), closeCount: nz(counted), closeExpected: exp, closeDiff: diff, closeBy: ME.email, closeByName: ME.name }, info || {}) });
  if (diff) L.cash(ops, sh.acc, diff, 'koreksi', sh.id, '', 'Selisih tutup laci');
  if (deposit && deposit.to && nz(deposit.amt) > 0) {
    // uang besar keluar dari laci, tapi BELUM masuk akun tujuan: dicatat "dalam perjalanan" sampai penerima menekan Terima
    L.cash(ops, sh.acc, -nz(deposit.amt), 'transfer', sh.id, '', 'Diserahkan ke penerima setoran (belum diterima)', { transit: true });
    ops[0].d.transit = true;
  }
  L.audit(ops, 'Tutup laci', a.name, 'hitung ' + rp(counted) + ', selisih ' + rp(diff));
  return DB.commit(ops).then(L.afterTx);
};
// hapus shift yang dobel / salah: semua catatan uangnya (selisih buka/tutup, setoran) dibalik, shift ditandai dihapus
L.shiftCash = function (sh) { return DB.all('cash').filter(function (c) { return c.ref === sh.id && !c.void && !c.voidOf; }); };
L.voidShift = function (sh, why) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  if (!sh.closed) throw new Error('Shift masih berjalan. Tutup dulu.');
  if (sh.recvAt) throw new Error('Setoran shift ini sudah diterima. Batalkan dulu catatan penerimaannya di riwayat akun.');
  var ops = [];
  L.shiftCash(sh).forEach(function (e) {
    L.cash(ops, e.acc, -nz(e.amt), e.kind, e.ref, e.refNo, 'BATAL (shift dihapus): ' + (e.note || ''), { date: nz(e.date) + 1, voidOf: e.id });
    ops.push({ t: 'upd', c: 'cash', id: e.id, d: { void: Date.now(), voidBy: ME.email, voidWhy: 'shift dihapus' + (why ? ': ' + why : '') } });
  });
  ops.push({ t: 'upd', c: 'shifts', id: sh.id, d: { void: Date.now(), voidBy: ME.email, voidByName: ME.name, voidWhy: why || '' } });
  L.audit(ops, 'Hapus shift', sh.byName || sh.by || '', fdt(sh.date) + ' – ' + fdt(sh.closeAt) + (why ? ' · ' + why : ''));
  return DB.commit(ops).then(L.afterTx);
};
// koreksi hitungan tutup laci yang salah ketik (misal uang besar 4.350.000 seharusnya 3.450.000). Selisih laci & setoran ikut dibetulkan.
L.shiftFix = function (sh, big, small, why) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  if (!sh.closed || sh.void) throw new Error('Shift belum ditutup / sudah dihapus');
  if (sh.recvAt) throw new Error('Setoran shift ini sudah diterima. Batalkan dulu catatan penerimaannya di riwayat akun.');
  big = r2(nz(big)); small = r2(nz(small)); if (big < 0 || small < 0) throw new Error('Jumlah tidak valid');
  var dBig = r2(big - nz(sh.big)), dSmall = r2(small - nz(sh.small)), dC = r2(dBig + dSmall), ops = [];
  if (!dBig && !dSmall) throw new Error('Tidak ada perubahan');
  if (dBig && !sh.transit && sh.depositTo) throw new Error('Shift cara lama: koreksi uang besar lewat riwayat akun');
  var note = 'Koreksi hitung tutup laci' + (why ? ' · ' + why : '');
  if (dC) L.cash(ops, sh.acc, dC, 'koreksi', sh.id, '', note);
  if (dBig) L.cash(ops, sh.acc, -dBig, 'transfer', sh.id, '', 'Koreksi uang besar diserahkan' + (why ? ' · ' + why : ''), { transit: true });
  var fx = (sh.fixes || []).concat([{ at: Date.now(), by: ME.name || ME.email, big0: nz(sh.big), small0: nz(sh.small), big: big, small: small, why: why || '' }]);
  ops.push({ t: 'upd', c: 'shifts', id: sh.id, d: { big: big, small: small, closeCount: r2(nz(sh.closeCount) + dC), closeDiff: r2(nz(sh.closeDiff) + dC), fixes: fx, transit: sh.transit || big > 0 } });
  L.audit(ops, 'Koreksi tutup laci', sh.byName || sh.by || '', 'uang besar ' + rp(sh.big) + ' → ' + rp(big) + ', uang kecil ' + rp(sh.small) + ' → ' + rp(small) + (why ? ' · ' + why : ''));
  return DB.commit(ops).then(L.afterTx);
};
L.payCommission = function (c, acc, amt) {
  amt = Math.min(nz(amt), nz(c.comm)); if (amt <= 0) throw new Error('Jumlah tidak valid');
  var ops = [];
  L.cash(ops, acc, -amt, 'biaya', c.id, '', 'Komisi ' + c.name, { cat: 'Komisi' });
  ops.push({ t: 'upd', c: 'customers', id: c.id, d: { comm: DB.inc(-amt), commPaid: DB.inc(amt) } });
  L.audit(ops, 'Bayar komisi', c.name, rp(amt));
  return DB.commit(ops).then(L.afterTx);
};

/* ---------- RINGKASAN UNTUK LAPORAN ---------- */
// omzet = penjualan bersih tanpa pajak, sudah dikurangi retur. Laba dihitung terpisah dari omzet.
L.summary = function (pr) {
  var sales = DB.all('sales').filter(function (s) { return s.status !== 'batal' && inPeriod(s.date, pr); });
  var rets = DB.all('returns').filter(function (r) { return r.saleId && inPeriod(r.date, pr); });
  var cash = DB.all('cash').filter(function (c) { return inPeriod(c.date, pr); });
  var moves = DB.all('moves').filter(function (m) { return inPeriod(m.date, pr); });
  var gross = sum(sales, function (s) { return s.total - s.tax; }), ret = sum(rets, function (r) { return r.amount; });
  var hppS = sum(sales, function (s) { return s.hpp; }), commS = sum(sales, function (s) { return s.commission; }), arDef = 0, arRec = 0;
  if (S().arCashBasis !== false) { // penjualan tempo diakui saat dibayar: bagian yang belum dibayar ditunda, pembayaran piutang di periode ini diakui
    var pay = L.arPaidMap();
    sales.forEach(function (s) { var t = nz(s.total); if (t <= 0) return; var od = r2(nz(s.due) + nz(pay[s.id]) + nz(s.woAmt)); if (od <= 0.5) return; var f = Math.min(1, od / t);
      gross -= (t - nz(s.tax)) * f; hppS -= nz(s.hpp) * f; commS -= nz(s.commission) * f; arDef += od; });
    cash.forEach(function (c) { if (c.kind !== 'piutang' || c.void || !c.ref) return; var s = DB.get('sales', c.ref); if (!s || s.status === 'batal' || !(nz(s.total) > 0)) return; var f = c.amt / s.total;
      gross += (s.total - nz(s.tax)) * f; hppS += nz(s.hpp) * f; commS += nz(s.commission) * f; arRec += c.amt; });
  }
  var omzet = gross - ret, hpp = hppS - sum(rets, function (r) { return r.restock ? r.costBack : 0; });
  var loss = sum(moves.filter(function (m) { return m.type === 'rusak' || m.type === 'kedaluwarsa' || m.type === 'hilang' || (m.type === 'opname' && m.qty < 0); }), function (m) { return -m.qty * m.cost; })
    - sum(moves.filter(function (m) { return m.type === 'opname' && m.qty > 0; }), function (m) { return m.qty * m.cost; });
  var exp = cash.filter(function (c) { return c.kind === 'biaya'; }), opex = -sum(exp, function (c) { return c.amt; });
  var other = sum(cash.filter(function (c) { return c.kind === 'lain'; }), function (c) { return c.amt; });
  var commission = commS;
  var expCats = {};
  exp.forEach(function (c) { var k = c.cat || 'Lain-lain'; expCats[k] = (expCats[k] || 0) - c.amt; });
  var commPaid = expCats.Komisi || 0;
  // komisi: diakui saat penjualan; pembayaran komisi (kategori Komisi) tidak dihitung dua kali
  var opexNoComm = opex - commPaid;
  var gp = omzet - hpp, net = gp - loss - opexNoComm - commission + other;
  return { sales: sales, rets: rets, cash: cash, moves: moves, count: sales.length, gross: gross, ret: ret, omzet: omzet, tax: sum(sales, function (s) { return s.tax; }), hpp: hpp, gp: gp, loss: loss,
    opex: opexNoComm, expCats: expCats, commission: commission, other: other, net: net, disc: sum(sales, function (s) { return nz(s.disc) + nz(s.promoDisc) + sum(s.items, function (i) { return i.disc; }); }),
    avg: sales.length ? gross / sales.length : 0, margin: omzet ? gp / omzet : 0, arDef: arDef, arRec: arRec };
};
// penjualan per produk dalam periode (dalam satuan dasar)
L.productSales = function (pr) {
  var m = {};
  DB.all('sales').forEach(function (s) {
    if (s.status === 'batal' || !inPeriod(s.date, pr)) return;
    var ratio = s.subtotal ? (s.total - s.tax) / s.subtotal : 1;
    s.items.forEach(function (it) {
      var o = m[it.pid] || (m[it.pid] = { pid: it.pid, name: it.name, qty: 0, omzet: 0, hpp: 0, tx: 0 });
      o.qty += it.base; o.omzet += it.sub * ratio; o.hpp += it.cost; o.tx++;
    });
  });
  DB.all('returns').forEach(function (r) {
    if (!r.saleId || !inPeriod(r.date, pr)) return;
    r.items.forEach(function (it) { var o = m[it.pid]; if (o) { o.qty -= it.base; o.omzet -= it.value; if (r.restock) o.hpp -= it.cost; } });
  });
  return Object.keys(m).map(function (k) { var o = m[k]; o.profit = o.omzet - o.hpp; o.margin = o.omzet ? o.profit / o.omzet : 0; return o; });
};
// total pembayaran piutang per nota (semua waktu)
L.arPaidMap = function () { var m = {}; DB.all('cash').forEach(function (c) { if (c.kind === 'piutang' && !c.void && c.ref) m[c.ref] = nz(m[c.ref]) + c.amt; }); return m; };
/* Piutang tak tertagih (pelanggan kabur / tidak mungkin bayar): sisa nota dihapus dari piutang.
   Kerugiannya dicatat sebagai pengeluaran "Piutang tak tertagih" (tanpa mengubah saldo akun):
   - penjualan tempo diakui saat dibayar → yang hilang = modal barang (HPP) bagian yang tidak dibayar
   - diakui saat nota → yang hilang = sisa piutang */
L.arWriteOff = function (ids, why, noTempo) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  if (!String(why || '').trim()) throw new Error('Isi alasannya');
  var ops = [], tot = 0, loss = 0, cust = '', cash = S().arCashBasis !== false;
  ids.forEach(function (id) {
    var s = DB.get('sales', id); if (!s || !(nz(s.due) > 0)) return; var amt = r2(s.due), l = cash ? r2(nz(s.hpp) * amt / Math.max(1, nz(s.total))) : amt;
    tot += amt; loss += l; cust = s.custId;
    ops.push({ t: 'upd', c: 'sales', id: s.id, d: { due: 0, woAmt: DB.inc(amt), woAt: Date.now(), woWhy: why, woLoss: DB.inc(l) } });
    if (s.custId) ops.push({ t: 'upd', c: 'customers', id: s.custId, d: { due: DB.inc(-amt) } });
    ops.push({ t: 'set', c: 'cash', id: newId(), d: { date: Date.now(), acc: '', amt: -l, kind: 'biaya', cat: 'Piutang tak tertagih', ref: s.id, refNo: s.no, note: 'Piutang tak tertagih ' + (s.custName || '') + ' ' + s.no + ' (sisa ' + rp(amt) + ') · ' + why, by: ME.email, branch: branch(), writeOff: true } });
  });
  if (!tot) throw new Error('Tidak ada piutang yang dipilih');
  if (noTempo && cust) ops.push({ t: 'upd', c: 'customers', id: cust, d: { noTempo: true } });
  L.audit(ops, 'Hapus piutang tak tertagih', (DB.get('customers', cust) || {}).name || '', rp(tot) + ' · rugi ' + rp(loss) + ' · ' + why);
  return DB.commit(ops).then(L.afterTx);
};
// pelanggan ternyata bayar: piutang dikembalikan, kerugian dibatalkan (dicatat hari ini)
L.arWriteBack = function (sid) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  var s = DB.get('sales', sid); if (!s || !(nz(s.woAmt) > 0)) throw new Error('Nota ini tidak punya piutang yang dihapus');
  var ops = [], amt = r2(s.woAmt), l = r2(nz(s.woLoss));
  ops.push({ t: 'upd', c: 'sales', id: s.id, d: { due: DB.inc(amt), woAmt: 0, woLoss: 0, woAt: 0, woWhy: '' } });
  if (s.custId) ops.push({ t: 'upd', c: 'customers', id: s.custId, d: { due: DB.inc(amt) } });
  if (l) ops.push({ t: 'set', c: 'cash', id: newId(), d: { date: Date.now(), acc: '', amt: l, kind: 'biaya', cat: 'Piutang tak tertagih', ref: s.id, refNo: s.no, note: 'Batal hapus piutang ' + (s.custName || '') + ' ' + s.no, by: ME.email, branch: branch(), writeOff: true } });
  L.audit(ops, 'Pulihkan piutang', s.custName || '', s.no + ' ' + rp(amt));
  return DB.commit(ops).then(L.afterTx);
};
L.receivables = function () { return DB.all('sales').filter(function (s) { return s.status !== 'batal' && nz(s.due) > 0; }); };
L.payables = function () { return DB.all('purchases').filter(function (p) { return p.status === 'diterima' && nz(p.due) > 0; }); };
// modal yang sedang berputar = uang + persediaan + piutang - utang
L.capital = function () {
  var cash = sum(liquidAccs(), function (a) { return a.balance; }), pending = sum(accs().filter(isPending), function (a) { return a.balance; }), inv = stockValue(), ar = sum(L.receivables(), function (s) { return s.due; }), ap = sum(L.payables(), function (p) { return p.due; });
  var comm = sum(DB.all('customers'), function (c) { return Math.max(0, nz(c.comm)); });
  var loan = L.loans ? sum(L.loans(), function (l) { return l.rest; }) : 0, dp = sum(DB.all('suppliers'), function (s) { return Math.max(0, nz(s.dp)); });
  var tit = L.custDepTotal();
  var transit = L.transit(); cash += transit; // setoran kasir yang sudah keluar laci tapi belum diterima tetap uang toko
  return { cash: cash, transit: transit, pending: pending, inv: inv, ar: ar, dp: dp, ap: ap, comm: comm, loan: loan, tit: tit, total: cash + pending + inv + ar + dp - ap - comm - loan - tit };
};
// setoran cara lama (sebelum v158): uang besar sudah tercatat di akun tujuan walau belum diterima. Ubah ke "belum diterima".
L.transitOld = function () { return DB.all('shifts').filter(function (s) { return s.closed && !s.recvAt && !s.void && !s.transit && nz(s.big) > 0 && s.depositTo; }); };
L.convertTransit = function (list) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  var ops = [];
  list.forEach(function (s) {
    L.cash(ops, s.depositTo, -nz(s.big), 'transfer', s.id, '', 'Setoran kasir ' + (s.byName || '') + ' ' + fdate(s.closeAt) + ' ditandai belum diterima', { transit: true, date: nz(s.closeAt) + 1 });
    ops.push({ t: 'upd', c: 'shifts', id: s.id, d: { transit: true, transitConv: Date.now() } });
  });
  L.audit(ops, 'Setoran lama jadi belum diterima', list.length + ' setoran', rp(sum(list, function (s) { return nz(s.big); })));
  return DB.commit(ops).then(L.afterTx);
};
// setoran kasir yang belum diterima (sudah keluar dari laci, belum masuk Kas Owner/akun penerima)
L.transit = function () { return r2(sum(DB.all('shifts').filter(function (s) { return s.transit && s.closed && !s.recvAt && !s.void; }), function (s) { return nz(s.big); }));
};

/* setelah setiap transaksi: kirim ke Google Sheets kalau diaktifkan */
L.afterTx = function () { if (typeof Sheets !== 'undefined') Sheets.auto(); if (L.kkTick) setTimeout(L.kkTick, 1500); };
