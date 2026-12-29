/* p-eceran.js: pisahkan produk karung dari penjualan eceran (kg/liter) + buka karung; halaman cek stok & rencana pesan untuk karyawan */

/* ---------- produk karung ↔ produk eceran ---------- */
function ecBig(p) { var us = unitsOf(p); return sortBy(us.slice(), function (u) { return -nz(u.f); })[0]; }
// produk karung yang masih dijual eceran (punya satuan kecil yang aktif di kasir)
function ecCands() {
  return DB.all('products').filter(function (p) {
    if (p.active === false || p.ecerId || p.bulkOf) return false;
    var big = ecBig(p); if (!big || !/karung|sak|zak/i.test(big.n)) return false;
    var sm = unitsOf(p).filter(function (u) { return nz(u.f) < nz(big.f) && !u.off; });
    return sm.length && nz(big.f) / Math.min.apply(null, sm.map(function (u) { return nz(u.f) || 1; })) >= 5;
  });
}
function ecName(p) { var n = String(p.name).replace(/\s*\d+(?:[.,]\d+)?\s*kg\b/i, '').trim(); return n + ' Eceran'; }
L.ecSplit = function (pid) {
  var p = prod(pid); if (!p || p.ecerId) throw new Error('Produk tidak valid / sudah dipisah');
  var big = ecBig(p), small = unitsOf(p).filter(function (u) { return nz(u.f) < nz(big.f); });
  // satuan dasar eceran = kg (kalau ada), isi satuan lain dihitung ulang terhadap kg
  var eb = small.filter(function (u) { return /^kg$/i.test(u.n); })[0] || sortBy(small.slice(), function (u) { return nz(u.f); })[0];
  small = [eb].concat(small.filter(function (u) { return u !== eb; })).map(function (u) { return Object.assign({}, u, { f: r2(nz(u.f) / nz(eb.f) * 10000) / 10000 }); });
  var eid = newId(), ops = [];
  var e = { sku: (p.sku || 'P') + '-E', name: ecName(p), cat: p.cat || '', brand: p.brand || '', desc: 'Eceran dari ' + p.name,
    units: small.map(function (u) { return Object.assign({}, u, { off: false }); }), baseUnit: eb.n, saleUnit: small.some(function (u) { return u.n === p.saleUnit; }) && p.saleUnit !== big.n ? p.saleUnit : small[0].n, buyUnit: small[0].n,
    minStock: 0, maxAge: p.maxAge || 0, location: p.location || '', icon: p.icon || '', photo: p.photo || '', active: true, stock: 0, cost: r2(nz(p.cost) * nz(eb.f)), soldQty: 0, created: Date.now(), updated: Date.now(), bulkOf: p.id };
  ops.push({ t: 'set', c: 'products', id: eid, d: e });
  // produk karung: satuan kecil disembunyikan dari kasir (satuan dasar tetap ada supaya stok & riwayat tidak berubah)
  var nu = unitsOf(p).map(function (u, i) { return u.n === big.n ? u : i === 0 ? Object.assign({}, u, { off: true }) : null; }).filter(Boolean);
  ops.push({ t: 'upd', c: 'products', id: p.id, d: { units: nu, saleUnit: big.n, buyUnit: big.n, ecerId: eid, updated: Date.now() } });
  L.audit(ops, 'Pisahkan eceran', p.name, '→ ' + e.name);
  return DB.commit(ops).then(function () {
    // sisa karung yang sudah terbuka (bukan kelipatan 1 karung) dipindah ke produk eceran
    var st = nz(prod(p.id).stock), rem = r2(st - Math.floor(st / big.f + 1e-6) * big.f), eq = r2(rem / nz(big.f) * ecPer(prod(p.id), prod(eid)));
    return rem > 1e-6 && eq > 0.01 ? L.repack({ src: p.id, qty: rem, outs: [{ pid: eid, qty: eq, size: rem / eq }], note: 'Sisa karung terbuka saat dipisah' }) : 0;
  }).then(function () { return eid; });
};
// isi 1 karung dalam satuan dasar produk eceran (misal 25 kg). Satuan dasar produk karung bisa berbeda (kg atau karung).
function ecPer(p, e) {
  var big = ecBig(p), eb = baseUnit(e), su = unitsOf(p).filter(function (u) { return u.n.toLowerCase() === String(eb).toLowerCase(); })[0];
  if (su && nz(su.f) > 0) return r2(nz(big.f) / nz(su.f));
  var kg = typeof prodKg === 'function' ? prodKg(p) : 0; // dari nama, misal "25 kg"
  if (kg && /^kg$/i.test(eb)) return kg;
  var eu = unitsOf(e).filter(function (u) { return /^kg$/i.test(u.n); })[0];
  return kg && eu ? r2(kg / nz(eu.f)) : nz(big.f);
}
// buka N karung → stok eceran bertambah (modal ikut pindah, tanpa biaya)
L.ecOpen = function (pid, n) {
  var p = prod(pid), e = p && prod(p.ecerId); n = nz(n); if (!p || !e) throw new Error('Produk belum dipisah');
  if (n <= 0) throw new Error('Isi jumlah karung');
  var big = ecBig(p), qty = r2(n * big.f), per = ecPer(p, e), eq = r2(n * per);
  if (nz(p.stock) + 1e-9 < qty) throw new Error('Stok ' + p.name + ' hanya ' + fmtQty(p, p.stock) + '. Kalau di toko karungnya ada, perbaiki dulu stoknya (Persediaan → Stok opname / ± Sesuaikan).');
  if (!(per > 0)) throw new Error('Isi per karung belum diketahui. Isi satuan kg di produk karung (misal karung = 25 kg).');
  return L.repack({ src: p.id, qty: qty, outs: [{ pid: e.id, qty: eq, size: qty / eq }], note: 'Buka ' + num(n) + ' ' + big.n + ' (' + num(eq) + ' ' + baseUnit(e) + ')' });
};
ACT.ecSplitList = function () {
  var c = ecCands();
  modal('Pisahkan produk karung & eceran', '<p>Produk karung yang juga dijual per kg/liter dipisah jadi dua:</p><ul><li><b>Produk karung</b> (misal "Lahap 25 kg"): hanya dijual per <b>karung</b>.</li><li><b>Produk eceran</b> (misal "Lahap Eceran"): dijual per <b>kg / liter</b> dengan harga yang sama seperti sekarang.</li></ul>' +
    '<p class="mu">Kalau stok karung tidak bulat (misal 3 karung 10 kg), sisa 10 kg langsung dipindah ke produk eceran. Saat karung dibuka untuk eceran, tekan <b>📦 Buka karung</b> di Kasir: stok karung berkurang, stok eceran bertambah.</p>' +
    (c.length ? '<div class="tw" style="max-height:45vh;overflow:auto"><table class="stack"><tr><th><input type="checkbox" id="ecAll" checked></th><th>Produk</th><th>Satuan sekarang</th><th class="num">Stok</th></tr>' + c.map(function (p) { return '<tr><td><input type="checkbox" class="ecC" value="' + p.id + '" checked></td><td class="stH"><b>' + esc(p.name) + '</b><div class="mu">→ ' + esc(ecName(p)) + '</div></td><td data-l="Satuan">' + esc(unitsOf(p).filter(function (u) { return !u.off; }).map(function (u) { return u.n; }).join(', ')) + '</td><td class="num" data-l="Stok">' + esc(fmtQty(p, p.stock)) + '</td></tr>'; }).join('') + '</table></div>' +
      '<div class="row end" style="margin-top:8px"><button class="btn o" data-act="closeModal">Batal</button><button class="btn" id="ecGo">Pisahkan yang dicentang</button></div>' : '<p class="mu">Tidak ada produk karung yang masih dijual eceran.</p>'));
  if (!c.length) return;
  $('ecAll').onchange = function () { var v = this.checked; document.querySelectorAll('.ecC').forEach(function (x) { x.checked = v; }); };
  $('ecGo').onclick = function () {
    var ids = [].slice.call(document.querySelectorAll('.ecC:checked')).map(function (x) { return x.value; }), b = this; if (!ids.length) return toast('Pilih produk', true);
    b.disabled = true; var done = 0;
    ids.reduce(function (pr, id) { return pr.then(function () { return L.ecSplit(id).then(function () { done++; b.textContent = 'Memproses ' + done + '/' + ids.length + '…'; }); }); }, Promise.resolve())
      .then(function () { closeModal(); toast(done + ' produk dipisah'); rerender(); }).catch(function (e) { b.disabled = false; toast(e.message, true); rerender(); });
  };
};
ACT.ecOpen = function (el) {
  var pairs = DB.all('products').filter(function (p) { return p.ecerId && prod(p.ecerId) && p.active !== false; });
  if (!pairs.length) return toast('Belum ada produk karung yang dipisah dari eceran' + (isBoss() ? '. Pisahkan di menu Produk → ✂️ Pisah karung/eceran' : ''), true);
  pairs = sortBy(pairs, function (p) { return p.name; });
  var pick = el && el.dataset && el.dataset.id;
  modal('📦 Buka karung untuk eceran', '<p class="mu">Karung yang dibuka untuk dijual per kg/liter. Stok karung berkurang, stok eceran bertambah sejumlah isinya.</p><div class="fr">' +
    fld('Produk karung', '<select id="eoP">' + opt(pairs.map(function (p) { var e = prod(p.ecerId); return { v: p.id, l: p.name + ' · stok ' + fmtQty(p, p.stock) + ' · eceran ' + fmtQty(e, e.stock) }; }), pick) + '</select>') +
    fld('Jumlah karung dibuka', '<input type="number" min="1" step="1" id="eoN" value="1">') + '</div><div id="eoI" class="mu"></div>' +
    '<div class="row end"><button class="btn" id="eoGo">Buka karung</button></div>');
  var info = function () { var p = prod($('eoP').value), e = prod(p.ecerId), big = ecBig(p), n = nz($('eoN').value), q = n * big.f, eq = n * ecPer(p, e); $('eoI').innerHTML = esc(p.name) + ' −' + esc(fmtQty(p, q)) + ' → ' + esc(e.name) + ' +' + esc(num(eq) + ' ' + baseUnit(e)) + (nz(p.stock) + 1e-9 < q ? '<div class="bad">Stok ' + esc(p.name) + ' di aplikasi ' + esc(fmtQty(p, p.stock)) + ', tidak cukup.</div>' : ''); };
  $('eoP').onchange = info; $('eoN').oninput = info; info();
  $('eoGo').onclick = function () { var b = this; b.disabled = true; try { L.ecOpen($('eoP').value, $('eoN').value).then(function () { closeModal(); toast('Karung dibuka'); rerender(); }).catch(function (e) { b.disabled = false; toast(e.message, true); }); } catch (e) { b.disabled = false; toast(e.message, true); } };
};

/* ---------- halaman karyawan: cek stok & rencana pesan (tanpa harga modal, tanpa ubah stok) ---------- */
page('cekstok', {
  title: 'Cek stok & rencana pesan', icon: '🔎',
  top: function () { return '<button class="btn o" data-act="ecOpen">📦 Buka karung</button>'; },
  render: function (q) {
    var t = q.tab || 'stok';
    var h = tabs('cekstok', t, [['stok', 'Stok'], ['alert', 'Hampir habis (' + lowStock().length + ')'], ['laku', '🔥 Laku & stok'], ['pesan', '📋 Rencana pesan']]);
    return h + ({ stok: invStock, alert: invAlert, laku: invLaku, pesan: puPlan }[t] || invStock)(q);
  }
});

/* ---------- perbaiki riwayat setelah satuan dasar salah diganti nama (misal kg → karung) ----------
   Semua catatan produk ini SEBELUM waktu perubahan dihitung ulang: jumlah × faktor (misal 1/25), modal per satuan ÷ faktor.
   Stok sekarang TIDAK diubah (biasanya sudah dibetulkan lewat opname setelah perubahan). */
function ruRename(p) { return sortBy(DB.all('audit').filter(function (a) { return a.act === 'Ganti satuan dasar' && (a.ref === p.name || String(a.info || '').indexOf(baseUnit(p)) >= 0); }), function (a) { return a.date; }, true)[0]; }
function ruParseF(v) { v = String(v || '').replace(',', '.'); var m = /^\s*([\d.]+)\s*\/\s*([\d.]+)\s*$/.exec(v); return m ? nz(m[1]) / nz(m[2]) : nz(v); }
function ruScan(pid, T) {
  var r = { sales: [], rets: [], buys: [], moves: [], lots: [], reps: [] }, has = function (d) { return (d.items || []).some(function (it) { return it.pid === pid; }); };
  DB.all('sales').forEach(function (d) { if (d.date < T && has(d)) r.sales.push(d); });
  DB.all('returns').forEach(function (d) { if (d.date < T && has(d)) r.rets.push(d); });
  DB.all('purchases').forEach(function (d) { if (nz(d.recvDate || d.date) < T && has(d)) r.buys.push(d); });
  DB.all('moves').forEach(function (d) { if (d.pid === pid && d.date < T) r.moves.push(d); });
  DB.all('batches').forEach(function (d) { if (d.pid === pid && nz(d.date || d.created) < T) r.lots.push(d); });
  DB.all('repacks').forEach(function (d) { if (d.date < T && (d.src === pid || (d.outs || []).some(function (o) { return o.pid === pid; }))) r.reps.push(d); });
  return r;
}
L.ruApply = function (pid, T, f, oldUnit, corrIds) {
  if (ME.role !== 'owner') throw new Error('Hanya owner');
  if (!(f > 0) || f === 1) throw new Error('Faktor tidak valid');
  var p = prod(pid), r = ruScan(pid, T), ops = [], un = unitsOf(p).filter(function (u) { return u.n === oldUnit; })[0];
  function it2(it, kind) {
    if (it.pid !== pid) return it;
    var x = Object.assign({}, it), b = nz(it.base);
    x.base = rq(b * f);
    if (un) { x.unit = un.n; x.qty = rq(b * f / un.f); } // tampil lagi dalam satuan lama (misal kg)
    if (kind === 'sale' && x.qty > 0 && it.sub != null) x.price = r2(nz(it.sub) / x.qty);
    if (kind === 'sale' && it.lots) x.lots = it.lots.map(function (l) { return Object.assign({}, l, { q: rq(nz(l.q) * f), c: nz(l.c) / f }); });
    if (kind === 'buy') { if (x.qty > 0) x.price = r2(nz(it.qty) * nz(it.price) / x.qty); if (un) x.f = un.f; if (it.landed != null) x.landed = Math.round(nz(it.landed) / f * 10000) / 10000; }
    return x;
  }
  r.sales.forEach(function (d) { ops.push({ t: 'upd', c: 'sales', id: d.id, d: { items: d.items.map(function (it) { return it2(it, 'sale'); }) } }); });
  r.rets.forEach(function (d) { ops.push({ t: 'upd', c: 'returns', id: d.id, d: { items: d.items.map(function (it) { return it2(it, 'ret'); }) } }); });
  r.buys.forEach(function (d) { ops.push({ t: 'upd', c: 'purchases', id: d.id, d: { items: d.items.map(function (it) { return it2(it, 'buy'); }) } }); });
  r.moves.forEach(function (v) { ops.push({ t: 'upd', c: 'moves', id: v.id, d: { qty: rq(nz(v.qty) * f), cost: r2(nz(v.cost) / f), ruFixed: true } }); });
  corrIds = corrIds || [];
  var preSum = sum(r.moves, function (v) { return nz(v.qty); }), corr = DB.all('moves').filter(function (v) { return corrIds.indexOf(v.id) >= 0; });
  var stockNew = rq(nz(p.stock) + preSum * (f - 1) - sum(corr, function (v) { return nz(v.qty); }));
  corr.forEach(function (v) { ops.push({ t: 'del', c: 'moves', id: v.id }); });
  var left = Math.max(0, stockNew), val = 0;
  sortBy(DB.all('batches').filter(function (b) { return b.pid === pid; }), function (b) { return nz(b.date); }, true).forEach(function (b) {
    var pre = r.lots.indexOf(b) >= 0, q = pre ? rq(nz(b.qty) * f) : nz(b.qty), c = pre ? Math.round(nz(b.cost) / f * 10000) / 10000 : nz(b.cost), rem = rq(Math.min(q, left)); left = rq(left - rem); val += rem * c;
    ops.push({ t: 'upd', c: 'batches', id: b.id, d: { qty: q, rem: rem, cost: c } });
  });
  ops.push({ t: 'upd', c: 'products', id: pid, d: { stock: stockNew, cost: stockNew > 0 && val > 0 ? r2(val / stockNew) : nz(p.cost) } });
  r.reps.forEach(function (d) {
    var u = {}; if (d.src === pid) u.qty = rq(nz(d.qty) * f);
    if ((d.outs || []).some(function (o) { return o.pid === pid; })) u.outs = d.outs.map(function (o) { return o.pid === pid ? Object.assign({}, o, { qty: rq(nz(o.qty) * f), unitCost: Math.round(nz(o.unitCost) / f * 10000) / 10000 }) : o; });
    ops.push({ t: 'upd', c: 'repacks', id: d.id, d: u });
  });
  ops.push({ t: 'upd', c: 'products', id: pid, d: { ruFixAt: Date.now() } });
  L.audit(ops, 'Perbaiki riwayat satuan', p.name, 'catatan sebelum ' + fdt(T) + ' × ' + num(f, 4) + ' (' + ops.length + ' dokumen) · stok ' + fmtQty(p, p.stock) + ' → ' + fmtQty(p, stockNew) + (corr.length ? ' · ' + corr.length + ' koreksi stok dibatalkan' : ''));
  // batch Firestore maksimal 500 operasi
  var chunks = []; for (var i = 0; i < ops.length; i += 400) chunks.push(ops.slice(i, i + 400));
  return chunks.reduce(function (pr, c) { return pr.then(function () { return DB.commit(c); }); }, Promise.resolve()).then(L.afterTx);
};
ACT.ruFix = function (el) {
  var p = prod(el.dataset.id), a = ruRename(p), small = unitsOf(p).filter(function (u) { return nz(u.f) < 1; });
  var T0 = a ? a.date : Date.now();
  modal('🔧 Perbaiki riwayat satuan · ' + esc(p.name), '<p>Untuk produk yang <b>satuan dasarnya pernah diganti nama</b> (misal "kg" diganti jadi "karung"), sehingga penjualan, pembelian, dan kartu stok <b>sebelum</b> perubahan terbaca dalam satuan yang salah (1 kg terbaca 1 karung).</p>' +
    (a ? '<div class="alert">Ditemukan perubahan: <b>' + esc(a.info || '') + '</b> pada <b>' + fdt(a.date) + '</b> oleh ' + esc(a.byName || a.by || '') + '.</div>' : '<div class="alert bad">Tidak ditemukan catatan perubahan satuan untuk produk ini. Isi waktu perubahannya sendiri.</div>') +
    '<div class="fr">' + fld('Catatan sebelum waktu ini yang diperbaiki', '<input type="datetime-local" id="ruT" value="' + new Date(T0 - new Date(T0).getTimezoneOffset() * 60000).toISOString().slice(0, 16) + '">') +
    fld('Satuan lama', '<select id="ruU">' + opt(small.map(function (u) { return { v: u.n, l: u.n + ' (1 ' + u.n + ' = ' + num(u.f, 4) + ' ' + baseUnit(p) + ')' }; }), (small.filter(function (u) { return /^kg$/i.test(u.n); })[0] || small[0] || {}).n) + '</select>') + '</div>' +
    '<div id="ruP" class="mu"></div><div id="ruC"></div>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn" id="ruGo">Perbaiki</button></div>');
  if (!small.length) { $('ruP').innerHTML = '<span class="bad">Tambahkan dulu satuan lama (misal kg = 1/25) di Edit produk.</span>'; $('ruGo').disabled = true; return; }
  var corrList = function (T) { return sortBy(DB.all('moves').filter(function (v) { return v.pid === p.id && v.date >= T && /opname|rusak|hilang|kedaluwarsa|sesuai|adj/i.test(v.type); }), function (v) { return v.date; }); };
  var prev = function () {
    var T = new Date($('ruT').value).getTime(), u = unitOf(p, $('ruU').value), r = ruScan(p.id, T), soldOld = 0, cl = corrList(T);
    if ($('ruC').dataset.t !== String(T)) {
      $('ruC').dataset.t = String(T);
      $('ruC').innerHTML = cl.length ? '<p style="margin:10px 0 4px"><b>Koreksi stok setelah perubahan satuan.</b> Centang yang dibuat <b>untuk membetulkan stok akibat salah satuan</b>: dibatalkan, karena setelah riwayat diperbaiki stoknya sudah benar sendiri (dan rugi palsunya hilang dari laporan).</p><div class="tw"><table class="stack"><tr><th></th><th>Waktu</th><th>Jenis</th><th class="num">Jumlah</th></tr>' + cl.map(function (v) { var big = Math.abs(nz(v.qty)) > Math.max(1, Math.abs(nz(p.stock))); return '<tr><td><input type="checkbox" class="ruCk" value="' + v.id + '"' + (big ? ' checked' : '') + '></td><td class="stH">' + fdt(v.date) + '</td><td data-l="Jenis">' + esc((typeof MOVE_TYPES !== 'undefined' && MOVE_TYPES[v.type]) || v.type) + (v.note ? '<div class="mu">' + esc(v.note) + '</div>' : '') + '</td><td class="num" data-l="Jumlah">' + (v.qty > 0 ? '+' : '') + esc(fmtQty(p, v.qty)) + '</td></tr>'; }).join('') + '</table></div>' : '';
      document.querySelectorAll('.ruCk').forEach(function (x) { x.onchange = prev; });
    }
    var ck = [].slice.call(document.querySelectorAll('.ruCk:checked')).map(function (x) { return x.value; });
    var preSum = sum(r.moves, function (v) { return nz(v.qty); }), sn = nz(p.stock) + preSum * (u.f - 1) - sum(cl.filter(function (v) { return ck.indexOf(v.id) >= 0; }), function (v) { return nz(v.qty); });
    r.sales.forEach(function (s) { if (s.status !== 'batal') s.items.forEach(function (it) { if (it.pid === p.id) soldOld += nz(it.base); }); });
    $('ruP').innerHTML = 'Akan diperbaiki: ' + r.sales.length + ' nota penjualan, ' + r.buys.length + ' pembelian, ' + r.moves.length + ' baris kartu stok, ' + r.lots.length + ' lot. Contoh: total terjual sebelum perubahan sekarang terbaca <b>' + num(soldOld, 2) + ' ' + esc(baseUnit(p)) + '</b> → menjadi <b>' + esc(fmtQty(p, soldOld * u.f)) + '</b>.<div class="alert" style="margin-top:8px">Stok sekarang <b>' + esc(fmtQty(p, p.stock)) + '</b> → setelah diperbaiki <b>' + esc(fmtQty(p, sn)) + '</b>. Cocokkan dengan stok di toko. Kalau belum cocok, ubah centang koreksi di bawah; sisanya bisa dibetulkan dengan stok opname.</div>';
  };
  $('ruT').onchange = prev; $('ruU').onchange = prev; prev();
  $('ruGo').onclick = function () {
    var b = this, T = new Date($('ruT').value).getTime(), u = unitOf(p, $('ruU').value), ids = [].slice.call(document.querySelectorAll('.ruCk:checked')).map(function (x) { return x.value; });
    confirmBox('Hitung ulang semua catatan ' + p.name + ' sebelum ' + fdt(T) + ' (1 lama = ' + num(u.f, 4) + ' ' + baseUnit(p) + ')? Jalankan sekali saja.', 'Perbaiki', function () {
      b.disabled = true; try { L.ruApply(p.id, T, u.f, u.n, ids).then(function () { closeModal(); toast('Riwayat diperbaiki'); rerender(); }).catch(function (e) { b.disabled = false; toast(e.message, true); }); } catch (e) { b.disabled = false; toast(e.message, true); }
    });
  };
  if (p.ruFixAt) $('ruP').insertAdjacentHTML('beforebegin', '<div class="alert bad">⚠️ Produk ini sudah pernah diperbaiki pada ' + fdt(p.ruFixAt) + '. Jangan diulang, nanti angkanya terbagi dua kali.</div>');
};
