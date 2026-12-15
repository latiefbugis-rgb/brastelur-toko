/* p-merge.js: gabungkan beberapa produk menjadi satu produk dengan beberapa satuan
   (misal "TA Kampung Butir", "TA Kampung 1/2 Rak", "TA Kampung Rak" → "TA Kampung": butir, ½ rak, rak).
   Riwayat penjualan, retur, pembelian, lot modal, pergerakan stok & harga khusus pelanggan ikut dipindah. */
var MG_UNITS = [
  { re: /\(?\s*(1\/2|½|setengah)\s*rak\s*\)?$/i, n: '½ rak' },
  { re: /\(?\s*(rak|rk)\s*\)?$/i, n: 'rak' },
  { re: /\(?\s*(butir|btr|biji)\s*\)?$/i, n: 'butir' },
  { re: /\(?\s*(kg|kilo|kilogram)\s*\)?$/i, n: 'kg' },
  { re: /\(?\s*(liter|ltr|lt)\s*\)?$/i, n: 'liter' },
  { re: /\(?\s*(pack|pak|bungkus|bks)\s*\)?$/i, n: 'pack' },
  { re: /\(?\s*(karung|krg|sak|zak)\s*\)?$/i, n: 'karung' },
  { re: /\(?\s*(dus|box|kotak)\s*\)?$/i, n: 'dus' },
  { re: /\(?\s*(pcs|biji|buah)\s*\)?$/i, n: 'pcs' }
];
function mgSplit(name) {
  var s = String(name || '').trim();
  for (var i = 0; i < MG_UNITS.length; i++) {
    var m = s.match(MG_UNITS[i].re);
    if (m && m.index > 0) { var base = s.slice(0, m.index).replace(/[\s\-–:,]+$/, '').trim(); if (base) return { base: base, unit: MG_UNITS[i].n }; }
  }
  return { base: s, unit: '' };
}
function mgDefF(unit, all) {
  var egg = all.some(function (u) { return /rak|butir/.test(u); });
  if (egg) return { 'butir': 1, '½ rak': 15, 'rak': 30 }[unit] || '';
  if (unit === 'kg') return 1; if (unit === 'liter') return all.indexOf('kg') >= 0 ? 0.8 : '';
  return '';
}
// saran: produk aktif yang namanya sama setelah kata satuan di belakang dibuang
function mgSuggest() {
  var g = {};
  DB.all('products').forEach(function (p) { if (p.active === false) return; var sp = mgSplit(p.name); if (!sp.unit) return; var k = sp.base.toLowerCase(); (g[k] = g[k] || { base: sp.base, items: [] }).items.push({ p: p, unit: sp.unit }); });
  DB.all('products').forEach(function (p) { if (p.active === false) return; var k = p.name.trim().toLowerCase(); if (g[k] && !g[k].items.some(function (x) { return x.p.id === p.id; })) g[k].items.push({ p: p, unit: unitsOf(p)[0].n }); });
  return Object.keys(g).map(function (k) { return g[k]; }).filter(function (x) {
    if (x.items.length < 2) return false;
    var us = x.items.map(function (i) { return i.unit; }); return us.every(function (u, i) { return us.indexOf(u) === i; });
  });
}
ACT.mgList = function () {
  if (ME.role !== 'owner') return toast('Hanya owner yang bisa menggabungkan produk', true);
  var sg = mgSuggest();
  var h = '<p class="mu">Gabungkan produk yang sebenarnya <b>barang yang sama dengan satuan berbeda</b>, misalnya <i>TA Kampung Butir</i>, <i>TA Kampung 1/2 Rak</i>, dan <i>TA Kampung Rak</i>, menjadi satu produk <i>TA Kampung</i> dengan satuan butir, ½ rak, dan rak. Stok, riwayat penjualan, pembelian, dan modal ikut digabung.</p>';
  if (sg.length) {
    h += '<h3>Saran dari nama produk</h3><div class="tw"><table><tr><th>Jadi satu produk</th><th>Produk yang digabung</th><th></th></tr>' + sg.map(function (x) {
      return '<tr><td><b>' + esc(x.base) + '</b></td><td>' + x.items.map(function (i) { return esc(i.p.name); }).join('<br>') + '</td><td><button class="btn sm" data-act="mgOpen" data-ids="' + x.items.map(function (i) { return i.p.id; }).join(',') + '" data-base="' + esc(x.base) + '">Gabungkan…</button></td></tr>';
    }).join('') + '</table></div>';
  } else h += '<p class="mu">Tidak ada saran otomatis. Pilih sendiri produknya di bawah.</p>';
  var merged = DB.all('products').filter(function (p) { return (p.aliases || []).length; });
  if (merged.length) h += '<h3 style="margin-top:14px">Produk hasil gabungan</h3><div class="tw"><table>' + merged.map(function (p) { return '<tr><td><b>' + esc(p.name) + '</b><div class="mu">dari ' + p.aliases.map(function (a) { return esc(a.n); }).join(', ') + '</div></td><td><button class="btn o sm" data-act="mgSplitOpen" data-id="' + p.id + '">✂ Pisahkan lagi…</button></td></tr>'; }).join('') + '</table></div>';
  h += '<div class="row" style="margin-top:10px"><span class="mu" style="flex:1">Ada produk yang terhapus karena digabung?</span><button class="btn o sm" data-act="rbOpen">♻ Pulihkan produk dari backup…</button></div>';
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return p.name.toLowerCase(); });
  h += '<h3 style="margin-top:14px">Pilih sendiri</h3><input id="mgQ" placeholder="Cari produk…" data-in="mgFilter" style="margin-bottom:6px"><div id="mgPick" style="max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px">' +
    ps.map(function (p) { return '<label class="f inl mgRow" style="display:flex;margin:2px 0" data-n="' + esc(p.name.toLowerCase()) + '"><input type="checkbox" class="mgC" value="' + p.id + '"> ' + esc(p.name) + ' <span class="mu">· ' + esc(fmtQty(p, nz(p.stock))) + '</span></label>'; }).join('') +
    '</div><div class="row end" style="margin-top:10px"><button class="btn o" data-act="closeModal">Tutup</button><button class="btn" data-act="mgOpenPick">Gabungkan yang dicentang…</button></div>';
  modal('Gabungkan produk', h, true);
};
ACT.mgFilter = function (el) { var q = el.value.toLowerCase(); document.querySelectorAll('.mgRow').forEach(function (r) { r.style.display = r.dataset.n.indexOf(q) >= 0 ? 'flex' : 'none'; }); };
ACT.mgOpenPick = function () {
  var ids = [].map.call(document.querySelectorAll('.mgC:checked'), function (c) { return c.value; });
  if (ids.length < 2) return toast('Centang minimal 2 produk', true);
  ACT.mgOpen({ dataset: { ids: ids.join(','), base: mgSplit(prod(ids[0]).name).base } });
};
var MG = null;
ACT.mgOpen = function (el) {
  var ids = el.dataset.ids.split(','), rows = ids.map(function (id) { var p = prod(id), sp = mgSplit(p.name); return { p: p, unit: sp.unit || unitsOf(p)[0].n }; });
  var all = rows.map(function (r) { return r.unit; });
  rows.forEach(function (r) { r.f = mgDefF(r.unit, all); var b = unitsOf(r.p)[0]; r.retail = nz(b.retail); r.grosir = nz(b.grosir); r.reseller = nz(b.reseller); r.code = b.barcode || ''; r.off = !!b.off; });
  rows.sort(function (a, b) { return (nz(a.f) || 1e9) - (nz(b.f) || 1e9); });
  MG = { rows: rows, base: el.dataset.base || '' };
  var egg = all.some(function (u) { return /rak|butir/.test(u); }), hasOne = rows.some(function (r) { return r.f === 1; });
  var h = '<p class="mu">Setiap produk lama menjadi satu <b>satuan</b> di produk baru. <b>Isi</b> = berapa satuan dasar dalam 1 satuan itu (satuan dasar berisi 1). Contoh telur: butir = 1, ½ rak = 15, rak = 30.</p>' +
    '<div class="fr">' + fld('Nama produk gabungan', '<input id="mgName" value="' + esc(MG.base) + '">') +
    fld('Satuan dasar kalau tidak ada baris berisi 1', '<input id="mgBaseU" value="' + (hasOne ? '' : egg ? 'butir' : 'pcs') + '" placeholder="misal butir">') + '</div>' +
    '<div class="tw"><table><tr><th>Produk lama</th><th class="num">Stok</th><th class="num">Terjual</th><th>Jadi satuan</th><th>Isi</th><th>Eceran</th><th>Kode kasir</th><th>Dijual di kasir</th></tr>' +
    rows.map(function (r, i) {
      return '<tr><td>' + esc(r.p.name) + '</td><td class="num">' + esc(fmtQty(r.p, nz(r.p.stock))) + '</td><td class="num">' + num(nz(r.p.soldQty), 2) + ' ' + esc(unitsOf(r.p)[0].n) + '</td>' +
        '<td><input class="mgU" data-i="' + i + '" value="' + esc(r.unit) + '" style="width:90px"></td><td><input class="mgF" data-i="' + i + '" inputmode="decimal" value="' + (r.f === '' ? '' : String(r.f).replace('.', ',')) + '" style="width:70px"></td>' +
        '<td><input class="mgR" data-i="' + i + '" type="number" step="500" value="' + (r.retail || '') + '" style="width:100px"></td><td><input class="mgK" data-i="' + i + '" value="' + esc(r.code) + '" style="width:80px"></td>' +
        '<td style="text-align:center"><input type="checkbox" class="mgO" data-i="' + i + '"' + (r.off ? '' : ' checked') + '></td></tr>';
    }).join('') + '</table></div>' +
    '<p class="mu"><b>Dua produk yang sama-sama dijual per rak</b> (misal TRJ dan TRJ super)? Isi <b>Jadi satuan</b> keduanya dengan <b>rak</b> dan isi yang sama: penjualannya digabung ke satu satuan rak. Harga eceran diambil dari baris paling atas.</p>' +
    '<p class="mu">Produk yang berisi 1 (atau yang pertama) dipakai sebagai produk gabungan; produk lain dihapus setelah datanya dipindah. Nama lama disimpan supaya impor penjualan berikutnya otomatis masuk ke produk gabungan. Proses ini tidak bisa dibatalkan: kalau ragu, unduh <b>backup</b> dulu di Pengaturan.</p>' +
    '<label class="f inl"><input type="checkbox" id="mgBk" checked> Unduh backup dulu sebelum menggabung</label>' +
    '<div class="row end"><button class="btn o" data-act="mgList">Kembali</button><button class="btn" data-act="mgGo">Gabungkan</button></div>';
  modal('Gabungkan jadi satu produk', h, true);
};
ACT.mgGo = function (el) {
  var name = $('mgName').value.trim(); if (!name) return toast('Isi nama produk gabungan', true);
  var rows = MG.rows.map(function (r, i) {
    return { p: prod(r.p.id), n: document.querySelector('.mgU[data-i="' + i + '"]').value.trim().toLowerCase(), f: pfParseF(document.querySelector('.mgF[data-i="' + i + '"]').value),
      retail: nz(document.querySelector('.mgR[data-i="' + i + '"]').value), code: document.querySelector('.mgK[data-i="' + i + '"]').value.trim(), off: !document.querySelector('.mgO[data-i="' + i + '"]').checked, grosir: r.grosir, reseller: r.reseller };
  });
  if (rows.some(function (r) { return !r.p; })) return toast('Ada produk yang sudah tidak ada. Buka ulang jendela ini.', true);
  if (rows.some(function (r) { return !r.n; })) return toast('Isi nama satuan setiap baris', true);
  if (rows.some(function (r) { return !(r.f > 0); })) return toast('Isi kolom Isi setiap baris (misal 1, 15, 30)', true);
  // satuan yang sama (misal dua produk sama-sama "rak") digabung jadi satu satuan; isinya harus sama
  var clash = rows.filter(function (r) { return rows.some(function (x) { return x.n === r.n && Math.abs(x.f - r.f) > 1e-9; }); })[0];
  if (clash) return toast('Satuan "' + clash.n + '" dipakai lebih dari sekali dengan isi berbeda. Samakan isinya, atau beri nama satuan lain.', true);
  var units = [];
  rows.forEach(function (r) {
    var u = units.filter(function (x) { return x.n === r.n; })[0];
    if (u) { if (r.code && String(u.barcode || '').toLowerCase().split(/\s*,\s*/).indexOf(r.code.toLowerCase()) < 0) u.barcode = u.barcode ? u.barcode + ', ' + r.code : r.code; if (!r.off) delete u.off; return; } // harga dari baris paling atas
    u = { n: r.n, f: r.f, retail: r.retail, grosir: r.grosir || 0, reseller: r.reseller || 0, barcode: r.code }; if (r.off) u.off = true; units.push(u);
  });
  var ns = units.map(function (u) { return u.n; });
  if (!units.some(function (u) { return Math.abs(u.f - 1) < 1e-9; })) {
    var bu = $('mgBaseU').value.trim().toLowerCase(); if (!bu) return toast('Tidak ada baris berisi 1. Isi nama satuan dasar (misal butir).', true);
    if (ns.indexOf(bu) >= 0) return toast('Satuan dasar "' + bu + '" sudah dipakai baris lain dengan isi bukan 1', true);
    units.push({ n: bu, f: 1, retail: 0, off: true });
  }
  units.sort(function (a, b) { return a.f - b.f; });
  if (!units.some(function (u) { return !u.off; })) return toast('Minimal satu satuan dijual di kasir', true);
  var tgt = (rows.filter(function (r) { return Math.abs(r.f - 1) < 1e-9; })[0] || rows[0]).p;
  if ($('mgBk') && $('mgBk').checked && ACT.bkDown) ACT.bkDown();
  el.disabled = true;
  var res = mgApply(tgt, name, units, rows);
  DB.commit(res.ops).then(function () {
    closeModal(); toast('Tergabung: ' + name + ' (' + res.n + ' data dipindah)');
    go(link('products', { s: name }));
  }).catch(function (e) { el.disabled = false; toast('Gagal: ' + (e.message || e), true); });
};
// bangun semua operasi penggabungan
function mgApply(tgt, name, units, rows) {
  var ops = [], map = {}, n = 0;
  rows.forEach(function (r) { map[r.p.id] = { k: r.f, unit: r.n, base: unitsOf(r.p)[0].n }; });
  function convItem(it, kind) { // kembalikan salinan item yang sudah dikonversi, atau null
    var m = map[it.pid]; if (!m) return null;
    var x = Object.assign({}, it), b = nz(it.base);
    x.pid = tgt.id; x.name = name; x.unit = m.unit; x.qty = rq(b); x.base = rq(b * m.k);
    var nu = units.filter(function (u) { return u.n === it.unit; })[0];
    if (nu && Math.abs(nz(it.qty) * nu.f - b * m.k) <= 1e-6 * Math.max(1, b * m.k)) { // satuan yang sama tetap dipakai (misal ½ rak tetap ½ rak)
      x.unit = it.unit; x.qty = it.qty; x.base = rq(nz(it.qty) * nu.f);
      if (kind === 'sale' && it.lots) x.lots = it.lots.map(function (l) { return Object.assign({}, l, { q: rq(nz(l.q) * m.k), c: nz(l.c) / m.k }); });
      if (kind === 'buy') { x.f = nu.f; if (it.landed != null) x.landed = Math.round(nz(it.landed) / m.k * 10000) / 10000; }
      return x;
    }
    if (kind === 'sale') { if (x.qty > 0 && it.sub != null) x.price = r2(nz(it.sub) / x.qty); if (it.lots) x.lots = it.lots.map(function (l) { return Object.assign({}, l, { q: rq(nz(l.q) * m.k), c: nz(l.c) / m.k }); }); }
    if (kind === 'buy') { x.f = m.k; if (x.qty > 0) x.price = r2(nz(it.qty) * nz(it.price) / x.qty); if (it.landed != null) x.landed = Math.round(nz(it.landed) / m.k * 10000) / 10000; }
    return x;
  }
  [['sales', 'sale'], ['returns', 'ret'], ['purchases', 'buy']].forEach(function (cc) {
    DB.all(cc[0]).forEach(function (d) {
      if (!d.items || !d.items.some(function (it) { return map[it.pid]; })) return;
      ops.push({ t: 'upd', c: cc[0], id: d.id, d: { items: d.items.map(function (it) { return convItem(it, cc[1]) || it; }) } }); n++;
    });
  });
  DB.all('batches').forEach(function (b) { var m = map[b.pid]; if (!m) return; ops.push({ t: 'upd', c: 'batches', id: b.id, d: { pid: tgt.id, qty: rq(nz(b.qty) * m.k), rem: rq(nz(b.rem) * m.k), cost: Math.round(nz(b.cost) / m.k * 10000) / 10000 } }); n++; });
  DB.all('moves').forEach(function (v) { var m = map[v.pid]; if (!m) return; ops.push({ t: 'upd', c: 'moves', id: v.id, d: { pid: tgt.id, qty: rq(nz(v.qty) * m.k), cost: r2(nz(v.cost) / m.k) } }); n++; });
  DB.all('repacks').forEach(function (rp_) {
    var m = map[rp_.src], d = {}, ch = false;
    if (m) { d.src = tgt.id; d.srcName = name; d.qty = rq(nz(rp_.qty) * m.k); ch = true; }
    if ((rp_.outs || []).some(function (o) { return map[o.pid]; })) { d.outs = rp_.outs.map(function (o) { var mo = map[o.pid]; return mo ? Object.assign({}, o, { pid: tgt.id, qty: rq(nz(o.qty) * mo.k), unitCost: Math.round(nz(o.unitCost) / mo.k * 10000) / 10000 }) : o; }); ch = true; }
    if (ch) { ops.push({ t: 'upd', c: 'repacks', id: rp_.id, d: d }); n++; }
  });
  DB.all('customers').forEach(function (c) {
    if (!c.special) return; var sp = {}, ch = false;
    Object.keys(c.special).forEach(function (key) { var pid = key.split('|')[0], un = key.slice(pid.length + 1), m = map[pid]; if (!m) { sp[key] = c.special[key]; return; } ch = true; if (un === m.base) sp[tgt.id + '|' + m.unit] = c.special[key]; });
    if (ch) ops.push({ t: 'rep', c: 'customers', id: c.id, d: { special: sp } });
  });
  DB.all('products').forEach(function (p) { if (p.repackOf && map[p.repackOf.pid] && !map[p.id]) ops.push({ t: 'upd', c: 'products', id: p.id, d: { repackOf: { pid: tgt.id, size: nz(p.repackOf.size) * map[p.repackOf.pid].k } } }); });
  // produk gabungan
  var stock = 0, val = 0, sold = 0, minS = 0, last = 0, aliases = (tgt.aliases || []).slice();
  rows.forEach(function (r) {
    var p = r.p, k = r.f; stock += nz(p.stock) * k; val += nz(p.stock) * nz(p.cost); sold += nz(p.soldQty) * k; minS = Math.max(minS, nz(p.minStock) * k); last = Math.max(last, nz(p.lastSold));
    aliases.push({ n: p.name, u: r.n }); (p.aliases || []).forEach(function (a) { aliases.push({ n: a.n, u: a.u === unitsOf(p)[0].n ? r.n : a.u }); });
  });
  var seen = {}; aliases = aliases.filter(function (a) { var k = a.n.toLowerCase(); if (k === name.toLowerCase() || seen[k]) return false; seen[k] = 1; return true; });
  var saleU = rows.slice().sort(function (a, b) { return nz(b.p.soldQty) * b.f - nz(a.p.soldQty) * a.f; }).filter(function (r) { return !r.off; })[0];
  var cost = stock > 0 ? val / stock : (function () { var r = rows.filter(function (x) { return nz(x.p.cost) > 0; })[0]; return r ? nz(r.p.cost) / r.f : 0; })();
  var big = units[units.length - 1];
  ops.push({ t: 'upd', c: 'products', id: tgt.id, d: { name: name, units: units, baseUnit: units[0].n, saleUnit: saleU ? saleU.n : units.filter(function (u) { return !u.off; })[0].n, buyUnit: big.n,
    stock: rq(stock), soldQty: rq(sold), minStock: rq(minS), cost: Math.round(cost * 10000) / 10000, lastSold: last, aliases: aliases, active: true, updated: Date.now() } });
  rows.forEach(function (r) { if (r.p.id !== tgt.id) ops.push({ t: 'del', c: 'products', id: r.p.id }); });
  var su = S().units.slice(), add = units.map(function (u) { return u.n; }).filter(function (x) { return su.indexOf(x) < 0; });
  if (add.length && isBoss()) ops.push({ t: 'upd', c: 'settings', id: 'main', d: { units: su.concat(add) } });
  L.audit(ops, 'Gabungkan produk', name, rows.map(function (r) { return r.p.name + ' → ' + r.n; }).join(', '));
  return { ops: ops, n: n };
}

/* ---------- pisahkan produk (kebalikan gabungkan) ---------- */
// Setiap satuan yang dipilih menjadi produk sendiri lagi. Riwayat penjualan/retur/pembelian dibagi menurut satuannya.
// Stok tidak bisa dipastikan dari riwayat (stok gabungan sudah tercampur), jadi diisi dari hitungan fisik.
ACT.mgSplitOpen = function (el) {
  if (ME.role !== 'owner') return toast('Hanya owner yang bisa memisahkan produk', true);
  var p = prod(el.dataset.id), us = unitsOf(p), al = p.aliases || [];
  if (us.length < 2) return toast('Produk ini hanya punya satu satuan', true);
  var stock = nz(p.stock), rest = stock;
  var est = {}; us.slice().sort(function (a, b) { return b.f - a.f; }).forEach(function (u) { var q = Math.floor(rest / u.f + 1e-9); est[u.n] = q; rest = rq(rest - q * u.f); });
  var h = '<p class="mu">Setiap satuan yang dicentang menjadi <b>produk sendiri</b> lagi. Riwayat penjualan, retur, dan pembelian dipindah sesuai satuannya (misalnya semua penjualan "rak" pindah ke produk rak). Satuan yang tidak dicentang tetap di produk ini.</p>' +
    '<p class="mu"><b>Stok:</b> stok gabungan sekarang <b>' + esc(fmtQty(p, stock)) + '</b>. Stok setiap produk tidak bisa dihitung ulang dari riwayat, jadi isi dari <b>hitungan fisik</b>. Angka awal hanya perkiraan.</p>' +
    '<div class="tw"><table><tr><th>Pisahkan</th><th>Satuan</th><th>Nama produk</th><th>Stok fisik (dalam satuan ini)</th><th>Eceran</th></tr>' +
    us.map(function (u, i) {
      var a = al.filter(function (x) { return x.u === u.n; })[0];
      return '<tr><td style="text-align:center"><input type="checkbox" class="spC" data-i="' + i + '" data-in="spSum"' + (a || !al.length ? ' checked' : '') + '>' + (u.off && !a ? '<div class="mu" style="font-size:11px">tersembunyi</div>' : '') + '</td><td>' + esc(u.n) + ' <span class="mu">(isi ' + num(u.f, 4) + ')</span></td>' +
        '<td><input class="spN" data-i="' + i + '" value="' + esc(a ? a.n : p.name + ' ' + u.n) + '"></td>' +
        '<td><input class="spQ" data-i="' + i + '" type="number" step="any" data-in="spSum" value="' + (est[u.n] || 0) + '" style="width:110px"></td><td class="num">' + rp(nz(u.retail) || nz(us[0].retail) * u.f) + '</td></tr>';
    }).join('') + '</table></div><p class="mu" id="spInfo"></p>' +
    '<label class="f inl"><input type="checkbox" id="spBk" checked> Unduh backup dulu sebelum memisahkan</label>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn" data-act="spGo" data-id="' + p.id + '">Pisahkan</button></div>';
  modal('Pisahkan produk: ' + p.name, h, true);
  ACT.spSum();
};
ACT.spSum = function () {
  var p = prod(document.querySelector('[data-act="spGo"]').dataset.id), us = unitsOf(p), tot = 0;
  us.forEach(function (u, i) { tot += nz(document.querySelector('.spQ[data-i="' + i + '"]').value) * u.f; });
  var d = rq(tot - nz(p.stock));
  $('spInfo').innerHTML = 'Total yang diisi: <b>' + esc(fmtQty(p, tot)) + '</b>' + (Math.abs(d) > 1e-6 ? ' · <span style="color:var(--bad)">selisih ' + (d > 0 ? '+' : '') + esc(num(d, 2)) + ' ' + esc(us[0].n) + ' dari stok tercatat (dicatat sebagai penyesuaian)</span>' : ' · sama dengan stok tercatat');
};
ACT.spGo = function (el) {
  var p = prod(el.dataset.id), us = unitsOf(p), pick = [], keep = [];
  us.forEach(function (u, i) {
    var o = { u: u, name: document.querySelector('.spN[data-i="' + i + '"]').value.trim(), q: nz(document.querySelector('.spQ[data-i="' + i + '"]').value) };
    (document.querySelector('.spC[data-i="' + i + '"]').checked ? pick : keep).push(o);
  });
  if (!pick.length) return toast('Centang minimal satu satuan', true);
  // satuan tersembunyi (misal butir yang tidak dijual) tanpa stok & tanpa penjualan tidak perlu disisakan sebagai produk kosong
  if (keep.length && keep.every(function (o) { return o.u.off && !(o.q > 0); }) && !DB.all('sales').some(function (x) { return (x.items || []).some(function (it) { return it.pid === p.id && keep.some(function (o) { return o.u.n === it.unit; }); }); })) keep = [];
  if (!keep.length && pick.length < 2) return toast((p.aliases || []).length > 1 ? 'Produk ini hanya punya satu satuan yang dijual, jadi tidak bisa dipisah per satuan. Kalau ini gabungan dua produk dengan satuan yang sama, pakai ♻ Pulihkan produk dari backup (di Gabungkan produk).' : 'Centang minimal dua satuan, atau sisakan satuan di produk ini', true);
  if (pick.some(function (o) { return !o.name; })) return toast('Isi nama setiap produk', true);
  if (pick.some(function (o) { return o.q < 0; }) || keep.some(function (o) { return o.q < 0; })) return toast('Stok tidak boleh minus', true);
  var nms = pick.map(function (o) { return o.name.toLowerCase(); }); if (nms.some(function (n, i) { return nms.indexOf(n) !== i; })) return toast('Nama produk tidak boleh sama', true);
  if ($('spBk').checked && ACT.bkDown) ACT.bkDown();
  el.disabled = true;
  var ops = spApply(p, pick, keep);
  DB.commit(ops).then(function () { closeModal(); toast('Dipisah menjadi ' + (pick.length + (keep.length ? 1 : 0)) + ' produk'); go(link('products', {})); })
    .catch(function (e) { el.disabled = false; toast('Gagal: ' + (e.message || e), true); });
};
function spApply(p, pick, keep) {
  var ops = [], ctx = L.ctx(), dest = {}, now = Date.now(), seq = DB.all('products').length;
  // tujuan per satuan: { id, k } (k = isi lama satuan dasar baru, untuk membagi jumlah)
  var mainK = keep.length ? Math.min.apply(null, keep.map(function (o) { return o.u.f; })) : 0;
  keep.forEach(function (o) { dest[o.u.n] = { id: p.id, k: mainK }; });
  pick.sort(function (a, b) { return a.u.f - b.u.f; });
  pick.forEach(function (o, i) { o.id = !keep.length && i === 0 ? p.id : newId(); dest[o.u.n] = { id: o.id, k: o.u.f }; });
  function conv(it, kind) {
    if (it.pid !== p.id) return null;
    var d = dest[it.unit] || dest[unitsOf(p)[0].n] || { id: p.id, k: mainK || 1 }, x = Object.assign({}, it), u = unitOf(p, it.unit);
    if (!dest[it.unit]) { x.unit = Object.keys(dest).filter(function (n) { return dest[n].id === d.id; })[0] || it.unit; x.qty = rq(nz(it.base) / d.k); }
    x.pid = d.id; x.base = rq(nz(it.base) / d.k);
    var pn = pick.filter(function (o) { return o.id === d.id; })[0]; if (pn) x.name = pn.name;
    if (kind === 'sale' && it.lots) x.lots = x.base > 0 ? [{ q: x.base, c: nz(it.cost) / x.base }] : [];
    if (kind === 'buy') { x.f = rq(nz(u.f) / d.k); if (it.landed != null) x.landed = Math.round(nz(it.landed) * d.k * 10000) / 10000; }
    return x;
  }
  [['sales', 'sale'], ['returns', 'ret'], ['purchases', 'buy']].forEach(function (cc) {
    DB.all(cc[0]).forEach(function (d) {
      if (!d.items || !d.items.some(function (it) { return it.pid === p.id; })) return;
      ops.push({ t: 'upd', c: cc[0], id: d.id, d: { items: d.items.map(function (it) { return conv(it, cc[1]) || it; }) } });
    });
  });
  // jumlah terjual per produk baru
  var sold = {}, last = {};
  DB.all('sales').forEach(function (s) { if (s.status === 'batal') return; s.items.forEach(function (it) { if (it.pid !== p.id) return; var d = dest[it.unit] || { id: p.id, k: mainK || 1 }; sold[d.id] = (sold[d.id] || 0) + nz(it.base) / d.k; last[d.id] = Math.max(last[d.id] || 0, s.date); }); });
  // stok: kosongkan semua lot & stok lama, lalu isi dari hitungan fisik
  function mv(pid, qty, type, cost, note) { if (Math.abs(qty) > 1e-9) ops.push({ t: 'set', c: 'moves', id: newId(), d: { date: now, pid: pid, qty: rq(qty), type: type, ref: '', refNo: '', cost: r2(cost), note: note, by: ME.email, branch: branch() } }); }
  var stock = nz(p.stock), sc = keep.length && Math.abs(mainK - 1) > 1e-9 ? mainK : 1;
  if (stock > 1e-9) { var out = L.lotOut(ops, ctx, p.id, stock); mv(p.id, -stock / sc, 'pisah_keluar', out.cost / stock * sc, 'Pisahkan produk'); }
  else if (stock < -1e-9) mv(p.id, -stock / sc, 'pisah_keluar', 0, 'Pisahkan produk');
  var avg = nz(p.cost);
  // riwayat pergerakan produk utama dikonversi ke satuan dasar barunya supaya jumlahnya tetap cocok
  if (keep.length && Math.abs(mainK - 1) > 1e-9) DB.all('moves').forEach(function (v) { if (v.pid === p.id) ops.push({ t: 'upd', c: 'moves', id: v.id, d: { qty: rq(nz(v.qty) / mainK), cost: r2(nz(v.cost) * mainK) } }); });
  var base0 = unitsOf(p)[0];
  pick.forEach(function (o) {
    var u = o.u, units = [{ n: u.n, f: 1, retail: nz(u.retail) || nz(base0.retail) * u.f, grosir: nz(u.grosir), reseller: nz(u.reseller), barcode: u.barcode || '' }];
    var d = { name: o.name, cat: p.cat, brand: p.brand || '', desc: p.desc || '', baseUnit: u.n, units: units, saleUnit: u.n, buyUnit: u.n, minStock: rq(nz(p.minStock) / u.f), location: p.location || '', icon: p.icon || '', photo: p.photo || '',
      active: true, cost: Math.round(avg * u.f * 10000) / 10000, soldQty: rq(sold[o.id] || 0), lastSold: last[o.id] || 0, aliases: [], updated: now };
    d.stock = rq(o.q);
    if (o.id === p.id) ops.push({ t: 'upd', c: 'products', id: o.id, d: d });
    else { seq++; d.sku = (p.sku ? p.sku + '-' : '') + (u.n.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 4) || 'P' + seq); d.created = now; ops.push({ t: 'set', c: 'products', id: o.id, d: d }); }
    if (o.q > 0) { L.lotIn(ops, ctx, o.id, o.q, avg * u.f, 'pisah', '', ''); mv(o.id, o.q, 'pisah_masuk', avg * u.f, 'Dipisah dari ' + p.name); }
  });
  if (keep.length) {
    var ku = keep.map(function (o) { var u = Object.assign({}, o.u); u.f = rq(u.f / mainK); return u; }).sort(function (a, b) { return a.f - b.f; });
    var cnt = sum(keep, function (o) { return o.q * o.u.f; }) / mainK, names = pick.map(function (o) { return o.u.n; });
    ops.push({ t: 'upd', c: 'products', id: p.id, d: { units: ku, baseUnit: ku[0].n, saleUnit: ku.some(function (u) { return u.n === p.saleUnit; }) ? p.saleUnit : ku[0].n, buyUnit: ku[ku.length - 1].n,
      stock: rq(cnt), cost: Math.round(avg * mainK * 10000) / 10000, minStock: rq(nz(p.minStock) / mainK), soldQty: rq(sold[p.id] || 0), aliases: (p.aliases || []).filter(function (a) { return names.indexOf(a.u) < 0; }), updated: now } });
    if (cnt > 0) { L.lotIn(ops, ctx, p.id, cnt, avg * mainK, 'pisah', '', ''); mv(p.id, cnt, 'pisah_masuk', avg * mainK, 'Hitungan saat pisahkan'); }
  }
  DB.all('customers').forEach(function (c) {
    if (!c.special) return; var sp = {}, ch = false;
    Object.keys(c.special).forEach(function (key) { var pid = key.split('|')[0], un = key.slice(pid.length + 1); if (pid !== p.id) { sp[key] = c.special[key]; return; } ch = true; var d = dest[un]; if (d) sp[d.id + '|' + (d.id === p.id && keep.length ? un : (pick.filter(function (o) { return o.id === d.id; })[0] || { u: { n: un } }).u.n)] = c.special[key]; });
    if (ch) ops.push({ t: 'rep', c: 'customers', id: c.id, d: { special: sp } });
  });
  L.audit(ops, 'Pisahkan produk', p.name, pick.map(function (o) { return o.u.n + ' → ' + o.name + ' (stok ' + num(o.q) + ')'; }).join(', '));
  return ops;
}

/* ---------- pulihkan produk yang terhapus (dari file backup) ---------- */
// Mengembalikan dokumen produk + riwayat penjualan/retur/pembelian-nya dari file backup, tanpa menimpa data lain.
// Stok diisi dari hitungan fisik (stok lama sudah tergabung ke produk lain).
var RB = null;
ACT.rbOpen = function () {
  if (ME.role !== 'owner') return toast('Hanya owner', true);
  modal('Pulihkan produk yang terhapus', '<p class="mu">Pilih file <b>backup</b> yang diunduh <b>sebelum</b> produk itu terhapus (biasanya di folder Download, bernama <i>backup-toko-tanggal.json</i>; aplikasi mengunduhnya otomatis setiap kali menggabung atau memisahkan produk). Hanya produk yang dipilih yang dikembalikan; data lain tidak ditimpa.</p>' +
    '<input type="file" accept="application/json,.json" id="rbFile" data-ch="rbRead"><div id="rbList" style="margin-top:10px"></div>', true);
};
ACT.rbRead = function () {
  var f = $('rbFile').files[0]; if (!f) return;
  var r = new FileReader();
  r.onload = function () {
    var o; try { o = JSON.parse(r.result); } catch (e) { o = null; }
    if (!o || o.app !== 'brastelur-toko' || !o.data) return toast('Bukan file backup aplikasi ini', true);
    var arr = function (c) { var x = o.data[c] || {}; return Array.isArray(x) ? x : Object.keys(x).map(function (k) { var d = x[k]; if (d && !d.id) d.id = k; return d; }); };
    RB = { at: o.at, prods: arr('products'), sales: arr('sales'), returns: arr('returns'), purchases: arr('purchases') };
    var gone = RB.prods.filter(function (p) { return p && !prod(p.id); });
    var h = '<p class="mu">Backup tanggal <b>' + esc(o.at ? fdt(new Date(o.at).getTime()) : '-') + '</b>. ' + gone.length + ' produk di backup ini sudah tidak ada sekarang.</p>';
    if (!gone.length) { $('rbList').innerHTML = h + '<p>Tidak ada produk yang terhapus sejak backup ini. Coba file backup yang lebih lama.</p>'; return; }
    h += '<div class="tw"><table><tr><th>Pulihkan</th><th>Produk</th><th>Satuan</th><th>Penjualan di backup</th><th>Stok fisik sekarang</th></tr>' + gone.map(function (p) {
      var n = RB.sales.filter(function (s) { return (s.items || []).some(function (it) { return it.pid === p.id; }); }).length;
      var bu = (p.units && p.units[0] && p.units[0].n) || p.baseUnit || 'pcs';
      return '<tr><td style="text-align:center"><input type="checkbox" class="rbC" value="' + esc(p.id) + '"></td><td><b>' + esc(p.name) + '</b><div class="mu">' + esc(p.sku || '') + '</div></td><td>' + esc((p.units || []).map(function (u) { return u.n + (u.f !== 1 ? '=' + num(u.f, 4) : ''); }).join(', ')) + '</td>' +
        '<td class="num">' + n + ' transaksi</td><td><input class="rbQ" data-id="' + esc(p.id) + '" type="number" step="any" min="0" value="0" style="width:90px"> ' + esc(bu) + '</td></tr>';
    }).join('') + '</table></div>' +
      '<p class="mu">Riwayat penjualan, retur, dan pembelian produk ini dikembalikan dari backup (omzet tidak berubah), dan namanya dilepas dari produk gabungan supaya impor berikutnya masuk ke produk ini lagi. Stok lama produk ini sudah ikut ke produk lain, jadi isi <b>stok fisik sekarang</b>, lalu periksa stok produk gabungannya (sesuaikan lewat Stock opname bila perlu).</p>' +
      '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn" data-act="rbGo">Pulihkan yang dicentang</button></div>';
    $('rbList').innerHTML = h;
  };
  r.readAsText(f);
};
ACT.rbGo = function (el) {
  var ids = [].map.call(document.querySelectorAll('.rbC:checked'), function (c) { return c.value; });
  if (!ids.length) return toast('Centang produk yang ingin dipulihkan', true);
  var ops = [], ctx = L.ctx(), now = Date.now(), touched = {}, names = [];
  ids.forEach(function (id) {
    var bp = RB.prods.filter(function (p) { return p.id === id; })[0]; if (!bp || prod(id)) return;
    var q = Math.max(0, nz(document.querySelector('.rbQ[data-id="' + id + '"]').value)), d = Object.assign({}, bp);
    delete d.id; d.stock = rq(q); d.aliases = []; d.active = true; d.updated = now;
    ops.push({ t: 'set', c: 'products', id: id, d: d }); touched[id] = 1; names.push(bp.name);
    if (q > 0) { L.lotIn(ops, ctx, id, q, nz(bp.cost), 'pulih', '', ''); ops.push({ t: 'set', c: 'moves', id: newId(), d: { date: now, pid: id, qty: rq(q), type: 'pulih', ref: '', refNo: '', cost: r2(nz(bp.cost)), note: 'Dipulihkan dari backup', by: ME.email, branch: branch() } }); }
    // lepaskan nama lama dari produk gabungan
    DB.all('products').forEach(function (p) { if ((p.aliases || []).some(function (a) { return a.n.toLowerCase() === bp.name.toLowerCase(); })) ops.push({ t: 'upd', c: 'products', id: p.id, d: { aliases: p.aliases.filter(function (a) { return a.n.toLowerCase() !== bp.name.toLowerCase(); }) } }); });
  });
  // kembalikan baris transaksi produk itu (urutan baris dalam satu transaksi tidak berubah saat digabung/dipisah)
  var newItems = {};
  [['sales', RB.sales], ['returns', RB.returns], ['purchases', RB.purchases]].forEach(function (cc) {
    cc[1].forEach(function (bd) {
      if (!bd || !bd.items || !bd.items.some(function (it) { return touched[it.pid]; })) return;
      var cur = DB.get(cc[0], bd.id); if (!cur || !cur.items || cur.items.length !== bd.items.length) return;
      var items = cur.items.map(function (it, i) {
        var b = bd.items[i]; if (!touched[b.pid]) return it;
        touched[it.pid] = touched[it.pid] || 2; // produk yang tadinya menampung baris ini perlu dihitung ulang
        var x = Object.assign({}, b); if (x.lots) x.lots = x.base > 0 ? [{ q: x.base, c: nz(x.cost) / x.base }] : []; return x;
      });
      newItems[cc[0] + '|' + bd.id] = items;
      ops.push({ t: 'upd', c: cc[0], id: bd.id, d: { items: items } });
    });
  });
  // hitung ulang jumlah terjual produk yang terlibat
  var sold = {};
  DB.all('sales').forEach(function (s) { if (s.status === 'batal') return; (newItems['sales|' + s.id] || s.items || []).forEach(function (it) { if (touched[it.pid]) sold[it.pid] = (sold[it.pid] || 0) + nz(it.base); }); });
  DB.all('returns').forEach(function (r) { (newItems['returns|' + r.id] || r.items || []).forEach(function (it) { if (touched[it.pid]) sold[it.pid] = (sold[it.pid] || 0) - nz(it.base); }); });
  Object.keys(touched).forEach(function (pid) {
    var op = ops.filter(function (o) { return o.c === 'products' && o.id === pid && o.t === 'set'; })[0];
    if (op) op.d.soldQty = rq(Math.max(0, sold[pid] || 0)); else if (prod(pid)) ops.push({ t: 'upd', c: 'products', id: pid, d: { soldQty: rq(Math.max(0, sold[pid] || 0)) } });
  });
  if (!names.length) return toast('Produk itu sudah ada', true);
  L.audit(ops, 'Pulihkan produk', names.join(', '), 'dari backup ' + (RB.at || ''));
  el.disabled = true;
  DB.commit(ops).then(function () { closeModal(); toast('Dipulihkan: ' + names.join(', ')); go(link('products', {})); })
    .catch(function (e) { el.disabled = false; toast('Gagal: ' + (e.message || e), true); });
};

/* ---------- hapus produk (owner) ---------- */
// Riwayat penjualan/pembelian tetap ada (nota menyimpan nama & harga sendiri). Stok harus 0 dulu,
// supaya nilai barang yang hilang tercatat lewat stock opname / lapor rusak, bukan lenyap begitu saja.
ACT.prodDelete = function (el) {
  if (ME.role !== 'owner') return toast('Hanya owner yang bisa menghapus produk', true);
  var p = DB.get('products', el.dataset.id); if (!p) return;
  var sold = DB.all('sales').filter(function (s) { return (s.items || []).some(function (it) { return it.pid === p.id; }); }).length;
  if (Math.abs(nz(p.stock)) > 1e-9) {
    return modal('Hapus ' + esc(p.name), '<p>Stok produk ini masih <b>' + esc(fmtQty(p, p.stock)) + '</b>. Kosongkan dulu stoknya supaya nilainya tercatat:</p><ul>' +
      '<li>Barangnya sudah tidak ada / rusak → <b>Persediaan → Stock opname</b> (isi jumlah fisik 0) atau <b>Lapor rusak</b>.</li>' +
      '<li>Barangnya sama dengan produk lain yang dipakai sekarang → lebih baik <b>🔗 Gabungkan produk</b>: stok dan riwayat pindah ke produk itu.</li></ul>' +
      '<div class="row end"><button class="btn o" data-act="closeModal">Tutup</button><button class="btn" data-act="mgList">🔗 Gabungkan produk</button></div>');
  }
  modal('Hapus ' + esc(p.name) + '?', '<p>Produk <b>' + esc(p.name) + '</b> akan dihapus dari daftar produk, kasir, dan pembelian.</p><ul>' +
    '<li>Laporan penjualan lama tetap utuh' + (sold ? ' (' + sold + ' transaksi tetap tercatat dengan nama ini)' : '') + '; omzet dan laba tidak berubah.</li>' +
    '<li>Tidak bisa dibatalkan, kecuali dipulihkan dari file backup (♻ Pulihkan produk dari backup).</li>' +
    '<li>Kalau hanya ingin berhenti menjual, cukup hapus centang <b>Produk aktif</b>.</li></ul>' +
    '<label class="f inl"><input type="checkbox" id="pdBk" checked> Unduh backup dulu sebelum menghapus</label>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn r" id="pdGo">🗑 Hapus produk</button></div>');
  $('pdGo').onclick = function () {
    if ($('pdBk').checked && ACT.bkDown) ACT.bkDown();
    var ops = [{ t: 'del', c: 'products', id: p.id }];
    DB.all('batches').forEach(function (b) { if (b.pid === p.id) ops.push({ t: 'del', c: 'batches', id: b.id }); });
    L.audit(ops, 'Hapus produk', p.name, sold ? sold + ' transaksi lama tetap tercatat' : '');
    DB.commit(ops).then(function () { closeModal(); toast('Produk ' + p.name + ' dihapus'); go('#/products'); });
  };
};

/* ---------- hapus beberapa produk sekaligus (owner) ---------- */
ACT.pdBulk = function () {
  if (ME.role !== 'owner') return toast('Hanya owner yang bisa menghapus produk', true);
  var ps = sortBy(DB.all('products'), function (p) { return (Math.abs(nz(p.stock)) > 1e-9 ? '1' : '0') + (p.active === false ? '0' : '1') + p.name.toLowerCase(); }); // yang bisa dihapus (stok 0) di atas
  var h = '<p class="mu">Centang produk lama yang tidak dipakai lagi. Produk yang stoknya belum 0 tidak bisa dipilih (kosongkan dulu lewat Stock opname / Lapor rusak, atau gabungkan). Laporan penjualan lama tetap utuh.</p>' +
    '<div class="row" style="gap:6px;flex-wrap:wrap"><input id="pbQ" type="search" placeholder="🔍 Cari nama / kategori" style="flex:1;min-width:160px"><button class="btn o sm" id="pbAll">Centang yang tampil</button><button class="btn o sm" id="pbNone">Kosongkan</button></div>' +
    '<label class="f inl" style="margin:6px 0"><input type="checkbox" id="pbOff"> Tampilkan hanya produk nonaktif</label>' +
    '<div id="pbL" style="max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:10px;margin-top:6px">' +
    ps.map(function (p) {
      var has = Math.abs(nz(p.stock)) > 1e-9;
      return '<label class="pbI" data-s="' + esc((p.name + ' ' + (p.cat || '') + ' ' + (p.brand || '')).toLowerCase()) + '" data-off="' + (p.active === false ? 1 : 0) + '" style="display:flex;gap:10px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--line);' + (has ? 'opacity:.55' : '') + '">' +
        '<input type="checkbox" value="' + p.id + '"' + (has ? ' disabled' : '') + '><span style="flex:1"><b>' + esc(p.name) + '</b>' + (p.active === false ? ' <span class="tag">nonaktif</span>' : '') +
        '<div class="mu" style="font-size:12px">' + esc(p.cat || '-') + ' · ' + (has ? '<span class="bad">stok ' + esc(fmtQty(p, p.stock)) + '</span>' : 'stok 0') + '</div></span></label>';
    }).join('') + '</div>' +
    '<label class="f inl" style="margin-top:8px"><input type="checkbox" id="pbBk" checked> Unduh backup dulu sebelum menghapus</label>' +
    '<div class="row end"><span id="pbN" class="mu" style="margin-right:auto">0 dipilih</span><button class="btn o" data-act="closeModal">Batal</button><button class="btn r" id="pbGo" disabled>🗑 Hapus yang dicentang</button></div>';
  modal('Hapus beberapa produk', h);
  function boxes() { return Array.prototype.slice.call(document.querySelectorAll('#pbL input[type=checkbox]')); }
  function count() { var n = boxes().filter(function (b) { return b.checked; }).length; $('pbN').textContent = n + ' dipilih'; $('pbGo').disabled = !n; $('pbGo').textContent = '🗑 Hapus ' + (n || '') + ' produk'; }
  function filter() {
    var t = $('pbQ').value.trim().toLowerCase(), off = $('pbOff').checked;
    document.querySelectorAll('.pbI').forEach(function (l) { l.hidden = (t && t.split(/\s+/).some(function (w) { return l.dataset.s.indexOf(w) < 0; })) || (off && l.dataset.off !== '1'); });
  }
  $('pbQ').oninput = filter; $('pbOff').onchange = filter;
  $('pbL').onchange = count;
  $('pbAll').onclick = function () { boxes().forEach(function (b) { if (!b.disabled && !b.closest('.pbI').hidden) b.checked = true; }); count(); };
  $('pbNone').onclick = function () { boxes().forEach(function (b) { b.checked = false; }); count(); };
  $('pbGo').onclick = function () {
    var ids = boxes().filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
    var list = ids.map(function (id) { return DB.get('products', id); }).filter(function (p) { return p && Math.abs(nz(p.stock)) <= 1e-9; });
    if (!list.length) return;
    var bk = $('pbBk').checked;
    confirmBox('Hapus <b>' + list.length + ' produk</b>: ' + list.slice(0, 8).map(function (p) { return esc(p.name); }).join(', ') + (list.length > 8 ? ', …' : '') + '?<br><span class="mu">Laporan penjualan lama tetap utuh. Tidak bisa dibatalkan kecuali dipulihkan dari backup.</span>', 'Hapus ' + list.length + ' produk', function () {
      if (bk && ACT.bkDown) ACT.bkDown();
      var del = {}; list.forEach(function (p) { del[p.id] = 1; });
      var ops = list.map(function (p) { return { t: 'del', c: 'products', id: p.id }; });
      DB.all('batches').forEach(function (b) { if (del[b.pid]) ops.push({ t: 'del', c: 'batches', id: b.id }); });
      L.audit(ops, 'Hapus produk', list.length + ' produk', list.map(function (p) { return p.name; }).join(', ').slice(0, 400));
      DB.commit(ops).then(function () { toast(list.length + ' produk dihapus'); rerender(); });
    });
  };
};
