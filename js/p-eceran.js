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
