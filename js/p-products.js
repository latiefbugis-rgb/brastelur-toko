/* p-products.js: manajemen produk (SKU, satuan bertingkat, harga eceran/grosir/reseller, foto, barcode) */
page('products', {
  title: 'Produk', icon: '📦',
  top: function () { return (ME.role === 'owner' ? '<button class="btn o" data-act="mgList">🔗 Gabungkan produk</button> <button class="btn o" data-act="pdBulk">🗑 Hapus beberapa</button> ' : '') + '' + (isBoss() ? '<button class="btn o" data-act="ecSplitList">✂️ Pisah karung/eceran</button> ' : '') + '<button class="btn o" data-act="priceNews">📢 Info harga</button> <button class="btn a" data-act="prodEdit">+ Produk</button>'; },
  render: function (q) {
    var s = (q.s || '').toLowerCase(), cost = canCost();
    var list = sortBy(DB.all('products').filter(function (p) {
      if (q.cat && p.cat !== q.cat) return false;
      if (q.st === 'off' ? p.active !== false : p.active === false) return false;
      if (q.kg && String(prodKg(p)) !== q.kg) return false;
      var t = (p.name + ' ' + (p.sku || '') + ' ' + (p.brand || '')).toLowerCase();
      return !s || s.split(/\s+/).every(function (w) { return t.indexOf(w) >= 0; });
    }), function (p) { return (p.cat || '') + p.name; });
    var cats = {}, kgs = {}; DB.all('products').forEach(function (p) { if (p.cat) cats[p.cat] = 1; if ((!q.cat || p.cat === q.cat) && (q.st === 'off' ? p.active === false : p.active !== false)) { var w = prodKg(p); if (w) kgs[w] = (kgs[w] || 0) + 1; } });
    var h = '<div class="card row"><input placeholder="Cari nama / SKU / merek" value="' + esc(q.s || '') + '" data-enter="prodFind" data-in="prodLive" type="search" enterkeyhint="search" autocomplete="off" id="prodQ" style="flex:1;min-width:180px">' +
      '<select data-ch="prodFilter" data-k="cat" style="width:auto">' + opt(Object.keys(cats).sort(), q.cat, 'Semua kategori') + '</select>' +
      (Object.keys(kgs).length || q.kg ? '<select data-ch="prodFilter" data-k="kg" style="width:auto">' + opt(Object.keys(kgs).map(Number).sort(function (a, b) { return a - b; }).map(function (w) { return { v: String(w), l: num(w) + ' kg (' + kgs[w] + ')' }; }), q.kg || '', 'Semua berat') + '</select>' : '') +
      '<select data-ch="prodFilter" data-k="st" style="width:auto">' + opt([{ v: '', l: 'Aktif' }, { v: 'off', l: 'Tidak aktif' }], q.st || '') + '</select>' +
      '<button class="btn o" data-act="prodLabels">🏷 Cetak label</button><button class="btn o" data-act="prodCSV">⬇ CSV</button></div>';
    h += '<div class="card flat"><div class="tw"><table><tr><th>Produk</th><th>Kategori</th><th>Satuan</th><th class="num">Eceran</th><th class="num">Grosir</th><th class="num">Reseller</th>' + (cost ? '<th class="num">Modal (HPP)</th><th class="num">Margin</th>' : '') + '<th class="num">Stok</th></tr>';
    list.forEach(function (p) {
      var u = unitOf(p, p.saleUnit), modal_ = nz(p.cost) * u.f, ret = priceOf(p, u.n, 'retail');
      h += '<tr class="click" data-act="prodEdit" data-id="' + p.id + '" data-q="' + esc((p.name + ' ' + (p.sku || '') + ' ' + (p.brand || '')).toLowerCase()) + '"><td><div class="row" style="flex-wrap:nowrap;gap:8px">' + (p.photo ? '<img src="' + esc(p.photo) + '" style="width:40px;height:40px;object-fit:cover;border-radius:6px">' : '<span style="width:40px;height:40px;display:grid;place-items:center;background:#eaf5ee;border-radius:6px;font-size:20px">' + esc(p.icon || '📦') + '</span>') + '<div><b>' + esc(p.name) + '</b><div class="mu">' + esc(p.sku || '') + (p.brand ? ' · ' + esc(p.brand) : '') + '</div></div></div></td><td>' + esc(p.cat || '') + '</td>' +
        '<td>' + unitsOf(p).map(function (x) { return esc(x.n) + (x.f !== 1 ? '=' + num(x.f) : ''); }).join(', ') + '</td>' +
        '<td class="num">' + rp(ret) + '<div class="mu">/' + esc(u.n) + '</div></td><td class="num">' + rp(priceOf(p, u.n, 'grosir')) + '</td><td class="num">' + rp(priceOf(p, u.n, 'reseller')) + '</td>' +
        (cost ? '<td class="num">' + rp(modal_) + '</td><td class="num ' + (ret && (ret - modal_) / ret < 0.05 ? 'bad' : '') + '">' + (ret ? pct((ret - modal_) / ret) : '-') + '</td>' : '') +
        '<td class="num ' + (nz(p.stock) <= minStockOf(p) ? 'bad' : '') + '">' + esc(fmtQty(p, p.stock)) + '</td></tr>';
    });
    return h + '</table>' + (list.length ? '' : empty('Belum ada produk. Klik "+ Produk".')) + '</div></div><div class="mu" id="prodCnt">' + list.length + ' produk</div>';
  }
});
// berat produk dalam kg: dari satuan (kg + karung=25) atau angka terakhir di nama ("Lahap 10 kg", "3 Mawar Ungu 10")
function prodKg(p) {
  var nm = String(p.name || ''), m = nm.match(/(\d+(?:[.,]\d+)?)\s*kg\b/i);
  if (m) return parseFloat(m[1].replace(',', '.'));
  var us = unitsOf(p), hasKg = us.some(function (u) { return /^kg$/i.test(u.n); });
  if (hasKg) { var big = us.filter(function (u) { return u.f > 1 && !/liter/i.test(u.n); }).sort(function (a, b) { return b.f - a.f; })[0]; if (big) return big.f; }
  if (!hasKg && !/beras/i.test(p.cat || '')) return 0;
  m = nm.match(/(\d+(?:[.,]\d+)?)\s*$/);
  return m ? parseFloat(m[1].replace(',', '.')) : 0;
}
// pencarian langsung saat mengetik (HP tidak selalu mengirim tombol Enter)
ACT.prodLive = function (el) {
  var v = el.value.trim().toLowerCase(), n = 0;
  document.querySelectorAll('tr[data-q]').forEach(function (tr) { var ok = !v || v.split(/\s+/).every(function (w) { return tr.dataset.q.indexOf(w) >= 0; }); tr.hidden = !ok; if (ok) n++; });
  if ($('prodCnt')) $('prodCnt').textContent = n + ' produk';
  clearTimeout(ACT.prodLive.t); ACT.prodLive.t = setTimeout(function () { var q = Object.assign({}, CUR.q, { s: el.value.trim() }); if (!q.s) delete q.s; history.replaceState(null, '', link('products', q)); CUR.q = q; }, 500);
};
ACT.prodFind = function (el) { go(link('products', Object.assign({}, CUR.q, { s: el.value }))); };
ACT.prodFilter = function (el) { var q = Object.assign({}, CUR.q); q[el.dataset.k] = el.value; go(link('products', q)); };

var PF = null; // produk yang sedang diedit
ACT.prodEdit = function (el) {
  var p = el && el.dataset && el.dataset.id ? prod(el.dataset.id) : null;
  PF = JSON.parse(JSON.stringify(p || { name: '', sku: '', cat: S().categories[0], baseUnit: 'pcs', units: [{ n: 'pcs', f: 1, retail: 0, grosir: 0, reseller: 0, barcode: '' }], active: true, minStock: 0 }));
  if (!PF.units || !PF.units.length) PF.units = [{ n: PF.baseUnit || 'pcs', f: 1 }];
  prodForm(!p);
};
function prodForm(isNew) {
  var s = S(), p = PF, cost = canCost(), unitList = s.units.slice();
  p.units.forEach(function (u) { if (unitList.indexOf(u.n) < 0) unitList.push(u.n); });
  var cats = s.categories.slice(); if (p.cat && cats.indexOf(p.cat) < 0) cats.push(p.cat);
  var h = '<div id="pfF"><div class="fr">' + fld('Nama produk', inp('name', p.name)) + fld('Kode SKU', inp('sku', p.sku || '', 'text', 'placeholder="otomatis jika kosong"')) +
    fld('Kategori', '<select name="cat" data-ch="pfCatNew">' + opt(cats, p.cat) + '<option value="__new">+ Kategori baru…</option></select>') + fld('Merek', inp('brand', p.brand || '')) + '</div>' +
    fld('Deskripsi', '<textarea name="desc" rows="2">' + esc(p.desc || '') + '</textarea>');
  h += '<h3 style="margin-top:6px">Satuan & harga</h3><p class="mu" style="margin-top:-4px">Baris pertama = <b>satuan dasar</b>: pakai <b>satuan terkecil</b> (butir untuk telur, kg untuk beras curah), karena stok dihitung dalam satuan ini. Satuan lain = kelipatan satuan dasar. Contoh telur: butir=1, ½ rak=15, rak=30 (hapus centang <b>Dijual di kasir</b> pada butir untuk ukuran yang tidak dijual per butir). Produk bahan (misal <b>Telur Belum Sortir</b>) boleh tidak dicentang semua: tidak tampil di kasir, hanya dipakai untuk kemas ulang / sortir. Isi <b>kode kasir</b> (misal TRB) agar kasir cukup mengetik kode lalu Enter. Beras dengan satuan dasar kg: kg=1, liter=0,8, karung=25. Kalau satuan dasarnya <b>karung</b>, satuan yang lebih kecil diisi pecahan: kg=<b>1/25</b>, liter=<b>0,8/25</b> (boleh diketik dengan garis miring). Harga kosong = dihitung otomatis dari harga satuan dasar.</p>';
  h += '<div class="tw"><table id="pfUnits"><tr><th>Satuan</th><th>Isi (x dasar)</th><th>Eceran</th><th>Grosir</th><th>Reseller</th><th>Kode kasir / barcode</th><th title="Tampil sebagai pilihan di kasir">Dijual di kasir</th><th></th></tr>';
  p.units.forEach(function (u, i) {
    h += '<tr><td><select class="uN" data-ch="pfUnitName" style="min-width:90px">' + opt(unitList, u.n) + '<option value="__new">+ Satuan baru…</option></select></td><td><input type="text" inputmode="decimal" class="uF" data-in="pfUF" value="' + pfFShow(u.f) + '"' + (i === 0 ? ' readonly' : '') + ' style="width:80px"><div class="mu uH" style="font-size:12px;white-space:nowrap">' + (i ? pfHint(u.n, u.f, p.units[0].n) : 'satuan dasar') + '</div></td>' +
      ['retail', 'grosir', 'reseller'].map(function (k) { return '<td><input type="number" step="500" class="u_' + k + '" value="' + (u[k] || '') + '" style="width:100px"></td>'; }).join('') +
      '<td><input class="uB" value="' + esc(u.barcode || '') + '" placeholder="misal TRB" style="width:120px"></td><td style="text-align:center"><input type="checkbox" class="uK"' + (u.off ? '' : ' checked') + '></td><td>' + (i ? '<button class="icon" data-act="pfUnitDel" data-i="' + i + '">✕</button>' : '') + '</td></tr>';
  });
  h += '</table></div><button class="btn o sm" data-act="pfUnitAdd">+ Satuan</button> <span class="mu">Satuan belum ada di daftar? Pilih "+ Satuan baru…" lalu ketik namanya (misal: liter, sak, ikat).</span>';
  if (cost) h += pfCostBox(p, isNew);
  h += '<div class="fr" style="margin-top:10px">' + fld('Satuan default di kasir', '<select name="saleUnit">' + opt(p.units.map(function (u) { return u.n; }), p.saleUnit || p.units[0].n) + '</select>') +
    fld('Satuan default pembelian', '<select name="buyUnit">' + opt(p.units.map(function (u) { return u.n; }), p.buyUnit || sortBy(p.units.slice(), function (u) { return -nz(u.f); })[0].n) + '</select>') +
    fld('Stok minimum manual (' + p.units[0].n + ')', inp('minStock', p.minStock || 0, 'number') + (function () { var o = p.id && DB.get('products', p.id); return '<small class="mu" style="display:block;margin-top:3px">' + (o && minIsAuto(o) ? 'Sekarang otomatis: <b>' + esc(fmtQty(o, minStockOf(o))) + '</b> (rata-rata ' + esc(fmtQty(o, r2(perDayOf(o)))) + '/hari × ' + minDays() + ' hari). Angka manual dipakai kalau belum ada penjualan.' : 'Dipakai sampai ada data penjualan. Setelah itu dihitung otomatis dari rata-rata penjualan × ' + minDays() + ' hari.') + '</small>'; })()) + fld('Lokasi simpan', inp('location', p.location || '', 'text', 'placeholder="Rak A / Gudang"')) + '</div>' +
    '<div class="fr">' + fld('Umur ideal stok (hari)', inp('maxAge', p.maxAge || '', 'number', 'min="1" step="1" placeholder="ikut kategori: ' + ageOfCat(p.cat) + ' hari"')) + '<p class="mu" style="align-self:end;font-size:12px;margin:0 0 10px">Batas lama barang di toko sejak masuk dari supplier. Kosongkan untuk memakai umur ideal kategori (atur di Persediaan → Umur stok).</p></div>';
  h += '<div class="fr">' + fld('Ikon (emoji)', inp('icon', p.icon || '', 'text', 'maxlength="4" placeholder="🥚"')) + fld('Foto produk', '<div class="row"><label class="btn o sm">📷 Ambil foto<input type="file" accept="image/*" capture="environment" class="pfPh" hidden></label><label class="btn o sm">🖼 Dari galeri<input type="file" accept="image/*" class="pfPh" hidden></label></div>') +
    '<label class="f inl" style="margin-top:20px"><input type="checkbox" name="active"' + (p.active !== false ? ' checked' : '') + '> Produk aktif (dijual)</label></div>' +
    (p.photo ? '<div class="row"><img src="' + esc(p.photo) + '" style="height:120px;border-radius:8px;border:1px solid var(--line)"><button class="btn o sm" data-act="pfPhotoDel">Hapus foto</button></div>' : '') + '</div>';
  h += '<div class="row end" style="margin-top:12px">';
  if (!isNew) h += (can('reports') ? '<button class="btn o" data-act="prodSalesHist" data-id="' + p.id + '">📈 Riwayat penjualan</button>' : '') + (ME.role === 'owner' && unitsOf(p).length > 1 ? '<button class="btn o" data-act="mgSplitOpen" data-id="' + p.id + '">✂ Pisahkan</button>' : '') + '<button class="btn o" data-act="prodHist" data-id="' + p.id + '">Riwayat harga</button><button class="btn o" data-act="prodOpening" data-id="' + p.id + '">Stok awal</button>' + (ME.role === 'owner' ? '<button class="btn o" style="color:var(--bad)" data-act="prodDelete" data-id="' + p.id + '">🗑 Hapus</button>' : '') + '<span class="sp"></span>';
  h += '<button class="btn" data-act="prodSave">Simpan</button></div>';
  modal(isNew ? 'Produk baru' : 'Ubah produk', h, true);
  document.querySelectorAll('.pfPh').forEach(function (inpEl) { inpEl.onchange = function () { var f = this.files[0]; if (f) resizeImage(f, 600, function (d) { pfRead(); PF.photo = d; prodForm(isNew); }); }; });
}
function pfRead() {
  Object.assign(PF, formData('pfF'));
  var rows = document.querySelectorAll('#pfUnits tr');
  PF.units = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i], u = { n: String(r.querySelector('.uN').value).trim().toLowerCase(), f: i === 1 ? 1 : pfParseF(r.querySelector('.uF').value), barcode: r.querySelector('.uB').value.trim() };
    if (r.querySelector('.uK') && !r.querySelector('.uK').checked) u.off = true;
    ['retail', 'grosir', 'reseller'].forEach(function (k) { u[k] = nz(r.querySelector('.u_' + k).value); });
    PF.units.push(u);
  }
  PF.baseUnit = PF.units[0].n;
}
ACT.pfUnitAdd = function () {
  pfRead(); var used = PF.units.map(function (u) { return u.n; }), free = S().units.filter(function (u) { return used.indexOf(u) < 0; })[0] || ('satuan' + PF.units.length);
  PF.units.push({ n: free, f: 1 }); prodForm(!PF.id);
};
ACT.pfCatNew = function (el) {
  if (el.value !== '__new') return;
  var i = document.createElement('input'); i.name = 'cat'; i.placeholder = 'nama kategori, misal: Beras Premium'; el.replaceWith(i); i.focus();
};
ACT.pfUnitName = function (el) {
  if (el.value !== '__new') { var tr = el.closest('tr'); pfSuggestF(tr); pfRowHint(); return; }
  var i = document.createElement('input'); i.className = 'uN'; i.placeholder = 'nama satuan'; i.style.minWidth = '90px';
  el.replaceWith(i); i.focus();
};
ACT.pfUnitDel = function (el) { pfRead(); PF.units.splice(+el.dataset.i, 1); prodForm(!PF.id); };
ACT.pfPhotoDel = function () { pfRead(); PF.photo = ''; prodForm(!PF.id); };
ACT.prodSave = function () {
  pfRead();
  var p = PF; if (!p.name) return toast('Isi nama produk', true);
  var names = p.units.map(function (u) { return u.n; });
  if (names.some(function (n) { return !n || n === '__new'; })) return toast('Isi nama satuan', true);
  if (names.some(function (n, i) { return names.indexOf(n) !== i; })) return toast('Nama satuan tidak boleh dobel', true);
  var badF = p.units.filter(function (u, i) { return i > 0 && !(u.f > 0); })[0];
  if (badF) return toast('Isi satuan ' + badF.n + ' belum benar. Contoh: 25, 0,5, atau 1/25', true);
  var sameF = p.units.filter(function (u, i) { return i > 0 && Math.abs(u.f - 1) < 1e-9; })[0];
  if (sameF) return toast('Isi ' + sameF.n + ' = 1 berarti 1 ' + sameF.n + ' sama dengan 1 ' + p.units[0].n + ', sehingga stok dan modalnya ikut sama. ' + (/^(kg|liter|l)$/.test(sameF.n) ? 'Untuk karung 25 kg, isi kg = 1/25 dan liter = 0,8/25.' : 'Isi berapa ' + p.units[0].n + ' dalam 1 ' + sameF.n + '.'), true);
  p.cat = String(p.cat || '').trim(); if (!p.cat || p.cat === '__new') return toast('Isi nama kategori', true);
  var same = S().categories.filter(function (c) { return c.toLowerCase() === p.cat.toLowerCase(); })[0]; if (same) p.cat = same; // hindari kategori dobel beda huruf besar/kecil
  var newU = names.filter(function (n) { return S().units.indexOf(n) < 0; }), setUpd = {};
  if (newU.length) setUpd.units = S().units.concat(newU);
  if (!same) setUpd.categories = S().categories.concat([p.cat]);
  if (Object.keys(setUpd).length && isBoss()) DB.upd('settings', 'main', setUpd);
  var isNew = !p.id, id = p.id || newId();
  if (!p.sku) p.sku = (p.cat || 'P').slice(0, 3).toUpperCase() + '-' + String(DB.all('products').length + 1).padStart(4, '0');
  var dup = DB.all('products').filter(function (x) { return x.id !== id && (x.sku || '').toLowerCase() === p.sku.toLowerCase(); })[0];
  if (dup) return toast('SKU ' + p.sku + ' sudah dipakai ' + dup.name, true);
  var su0 = p.units.filter(function (u) { return u.n === p.saleUnit && !u.off; })[0], sOn = p.units.filter(function (u) { return !u.off; }); if (!su0) p.saleUnit = (sOn[0] || p.units[0]).n;
  if (!p.units.some(function (u) { return u.n === p.buyUnit; })) p.buyUnit = sortBy(p.units.slice(), function (u) { return -nz(u.f); })[0].n; // satuan terbesar (karung/dus)
  var d = { sku: p.sku, name: p.name, cat: p.cat, brand: p.brand || '', desc: p.desc || '', baseUnit: p.baseUnit, units: p.units, saleUnit: p.saleUnit, buyUnit: p.buyUnit, minStock: nz(p.minStock), maxAge: Math.round(nz(p.maxAge)) || 0,
    location: p.location || '', icon: p.icon || '', photo: p.photo || '', active: !!p.active, updated: Date.now() };
  if (isNew) Object.assign(d, { stock: 0, cost: 0, soldQty: 0, created: Date.now() });
  if (!isNew) { // satuan dasar diganti (misal rak → butir): stok & riwayat ikut dikonversi
    var old = prod(id), ob = unitsOf(old)[0].n;
    if (ob !== p.units[0].n) {
      var hasData = Math.abs(nz(old.stock)) > 1e-9 || nz(old.soldQty) > 0 || DB.all('batches').some(function (x) { return x.pid === id; }) || DB.all('moves').some(function (x) { return x.pid === id; }) ||
        ['sales', 'purchases', 'returns'].some(function (c) { return DB.all(c).some(function (x) { return (x.items || []).some(function (it) { return it.pid === id; }); }); });
      if (hasData) {
        var ou = p.units.filter(function (u) { return u.n === ob; })[0], ren = false;
        // satuan dasar hanya diganti namanya (misal "kg" ternyata maksudnya "karung"): 1 lama = 1 baru
        if (!ou && nz(p.units[0].f) === 1 && !p.units.some(function (u) { return u.n === ob; })) { ou = { n: p.units[0].n, f: 1, off: !!p.units[0].off }; ren = true; }
        if (!ou) return toast('Satuan dasar lama "' + ob + '" harus tetap ada di daftar satuan dengan isinya (misal ' + ob + ' = 30), supaya stok dan riwayatnya bisa dikonversi.', true);
        if (ME.role !== 'owner') return toast('Mengganti satuan dasar produk yang sudah punya stok atau riwayat hanya bisa dilakukan owner', true);
        var k = ou.f; d.minStock = rq(nz(p.minStock) * k);
        confirmBox(ren ? 'Ganti nama satuan <b>' + esc(ob) + '</b> menjadi <b>' + esc(p.units[0].n) + '</b> untuk <b>' + esc(p.name) + '</b>? Artinya semua yang dulu tercatat <b>1 ' + esc(ob) + '</b> dianggap <b>1 ' + esc(p.units[0].n) + '</b> (stok ' + num(nz(old.stock)) + ' ' + esc(ob) + ' → ' + num(nz(old.stock)) + ' ' + esc(p.units[0].n) + ', modal & riwayat ikut). Kalau sebenarnya 1 ' + esc(p.units[0].n) + ' = beberapa ' + esc(ob) + ', batalkan dan tambahkan baris ' + esc(ob) + ' beserta isinya.' :
          'Satuan dasar <b>' + esc(p.name) + '</b> diganti dari <b>' + esc(ob) + '</b> menjadi <b>' + esc(p.units[0].n) + '</b> (1 ' + esc(ob) + ' = ' + num(k, 4) + ' ' + esc(p.units[0].n) + '). Stok ' + esc(fmtQty(old, nz(old.stock))) + ', modal, dan riwayat penjualan/pembelian akan dikonversi otomatis. Lanjutkan?', 'Ganti & konversi', function () {
          var res = mgApply(old, p.name, p.units, [{ p: old, n: ren ? ou.n : ob, f: k, off: !!ou.off }]), pd = d;
          res.ops.forEach(function (op) { if (op.c === 'products' && op.id === id && op.t === 'upd') { ['stock', 'cost', 'soldQty', 'lastSold', 'aliases'].forEach(function (f) { if (f in op.d) pd[f] = op.d[f]; }); op.d = Object.assign(op.d, pd); } if (op.c === 'audit') { op.d.act = 'Ganti satuan dasar'; op.d.info = ob + ' → ' + p.units[0].n + ' (×' + num(k, 4) + ')'; } });
          DB.commit(res.ops).then(function () { toast('Satuan dasar diganti, stok & riwayat dikonversi'); });
        });
        return;
      }
    }
  }
  var pch = isNew ? [] : priceChanges(prod(id), p.units);
  if (pch.length) d.priceLog = (prod(id).priceLog || []).concat([{ date: Date.now(), by: ME.name || ME.email, ch: pch }]).slice(-30);
  var ops = [{ t: isNew ? 'set' : 'upd', c: 'products', id: id, d: d }];
  L.audit(ops, isNew ? 'Tambah produk' : 'Ubah produk', p.name, p.sku + (pch.length ? ' · harga: ' + pch.map(function (c) { return c.u + ' ' + PTIER[c.k] + ' ' + rp(c.from) + '→' + rp(c.to); }).join(', ') : ''));
  DB.commit(ops).then(function () { closeModal(); toast('Produk tersimpan'); if (isNew) ACT.prodOpening({ dataset: { id: id } }); else if (pch.length) priceNotice([{ p: prod(id), ch: pch }]); });
};
ACT.prodOpening = function (el) {
  var p = prod(el.dataset.id);
  modal('Stok awal: ' + p.name, '<p class="mu">Untuk barang yang sudah ada di toko sebelum memakai aplikasi. Barang baru dari supplier sebaiknya dicatat lewat menu Pembelian.</p>' + (nz(p.stock) ? '<div class="alert bad">Stok sekarang <b>' + esc(fmtQty(p, p.stock)) + '</b>. Stok awal <b>menambah</b> stok, tidak mengganti. Untuk membetulkan jumlah stok menjadi angka yang benar, pakai <a href="' + link('inventory', { tab: 'opname' }) + '" data-act="closeModal"><b>Stok opname</b></a>.</div>' : '') + '<div class="fr">' +
    fld('Jumlah', '<input type="number" step="any" id="opQ">') + fld('Satuan', '<select id="opU">' + opt(unitsOf(p).map(function (u) { return u.n; }), p.buyUnit) + '</select>') +
    fld('Harga modal per satuan itu', '<input type="number" step="500" id="opC">') + '</div><div class="row end"><button class="btn o" data-act="closeModal">Lewati</button><button class="btn" id="opGo">Simpan stok awal</button></div>');
  $('opGo').onclick = function () {
    var u = unitOf(p, $('opU').value), q = nz($('opQ').value) * u.f; if (q <= 0) return toast('Isi jumlah', true);
    L.openingStock(p.id, q, nz($('opC').value) / u.f).then(function () { closeModal(); toast('Stok awal tersimpan'); });
  };
};
ACT.prodHist = function (el) {
  var p = prod(el.dataset.id), rows = [];
  DB.all('purchases').filter(function (x) { return x.status === 'diterima'; }).forEach(function (pu) { pu.items.forEach(function (it) { if (it.pid === p.id) rows.push({ date: pu.recvDate || pu.date, sup: pu.supName, no: pu.no, it: it }); }); });
  rows = sortBy(rows, function (r) { return r.date; }, true);
  var h = '<p class="mu">Harga beli dari supplier, dari yang terbaru. HPP termasuk ongkir/bongkar yang dibagi rata.</p><div class="tw"><table><tr><th>Tanggal</th><th>Supplier</th><th class="num">Jumlah</th><th class="num">Harga beli</th><th class="num">Per ' + esc(baseUnit(p)) + '</th><th class="num">HPP / ' + esc(baseUnit(p)) + '</th><th class="num">Perubahan</th></tr>';
  rows.forEach(function (r, i) {
    var per = r.it.price / r.it.f, prev = rows[i + 1] ? rows[i + 1].it.price / rows[i + 1].it.f : 0, ch = prev ? (per - prev) / prev : 0;
    h += '<tr><td>' + fdate(r.date) + '</td><td>' + esc(r.sup) + '</td><td class="num">' + num(r.it.qty) + ' ' + esc(r.it.unit) + '</td><td class="num">' + rp(r.it.price) + '</td><td class="num">' + rp(per) + '</td><td class="num">' + rp(r.it.landed) + '</td><td class="num ' + (ch > 0 ? 'bad' : ch < 0 ? 'ok' : '') + '">' + (prev ? (ch > 0 ? '▲ ' : ch < 0 ? '▼ ' : '') + pct(Math.abs(ch)) : '-') + '</td></tr>';
  });
  modal('Riwayat harga: ' + p.name, h + '</table></div>' + (rows.length ? '' : empty('Belum ada pembelian')), true);
};
ACT.prodCSV = function () {
  var cost = canCost(), rows = [['SKU', 'Nama', 'Kategori', 'Merek', 'Satuan dasar', 'Satuan lain', 'Eceran', 'Grosir', 'Reseller', 'Stok', 'Stok minimum', 'Lokasi'].concat(cost ? ['HPP per satuan dasar', 'Nilai stok'] : [])];
  DB.all('products').forEach(function (p) {
    var u = unitsOf(p)[0];
    rows.push([p.sku, p.name, p.cat, p.brand, u.n, unitsOf(p).slice(1).map(function (x) { return x.n + '=' + x.f; }).join(' '), u.retail, u.grosir, u.reseller, p.stock, p.minStock, p.location].concat(cost ? [p.cost, r2(nz(p.stock) * nz(p.cost))] : []));
  });
  downloadFile('produk-' + dk(Date.now()) + '.csv', toCSV(rows), 'text/csv');
};

/* ---------- label barcode (Code 128) ---------- */
var C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
function barcodeSVG(text, h) {
  text = String(text).replace(/[^\x20-\x7E]/g, '');
  var codes = [104], chk = 104;
  for (var i = 0; i < text.length; i++) { var v = text.charCodeAt(i) - 32; codes.push(v); chk += v * (i + 1); }
  codes.push(chk % 103); codes.push(106);
  var x = 10, bars = '';
  codes.forEach(function (c) {
    var pat = C128[c];
    for (var j = 0; j < pat.length; j++) { var w = +pat[j]; if (j % 2 === 0) bars += '<rect x="' + x + '" y="0" width="' + w + '" height="' + (h || 40) + '"/>'; x += w; }
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (x + 10) + ' ' + (h || 40) + '" style="width:100%;height:' + (h || 40) + 'px" preserveAspectRatio="none">' + bars + '</svg>';
}
ACT.prodLabels = function () {
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return p.name; });
  var h = '<p class="mu">Pilih produk dan jumlah label. Barcode memakai kode barcode satuan (kalau diisi) atau SKU. Bisa dibaca scanner kasir.</p><div class="tw" style="max-height:50vh;overflow:auto"><table><tr><th>Produk</th><th>Satuan</th><th>Jumlah label</th></tr>';
  ps.forEach(function (p) { h += '<tr><td>' + esc(p.name) + '</td><td><select class="lbU" data-id="' + p.id + '">' + opt(unitsOf(p).map(function (u) { return u.n; }), p.saleUnit) + '</select></td><td><input type="number" min="0" class="lbN" data-id="' + p.id + '" style="width:80px"></td></tr>'; });
  modal('Cetak label barcode', h + '</table></div><div class="row end" style="margin-top:10px"><button class="btn" id="lbGo">Cetak</button></div>', true);
  $('lbGo').onclick = function () {
    var out = '<div class="labels">';
    document.querySelectorAll('.lbN').forEach(function (i) {
      var n = nz(i.value); if (n <= 0) return;
      var p = prod(i.dataset.id), u = unitOf(p, document.querySelector('.lbU[data-id="' + p.id + '"]').value), code = u.barcode || (u.f === 1 ? p.sku : '');
      if (!code) { toast(p.name + ' ' + u.n + ': isi kolom barcode satuan ini dulu', true); return; }
      for (var k = 0; k < Math.min(n, 200); k++) out += '<div class="label"><b>' + esc(p.name) + '</b><br>' + esc(u.n) + ' · ' + rp(priceOf(p, u.n, 'retail')) + barcodeSVG(code, 34) + '<div>' + esc(code) + '</div></div>';
    });
    printHTML(out + '</div>');
  };
};

ACT.prodSalesHist = function (el) { closeModal(); go(link('reports', { tab: 'rekap', pid: el.dataset.id, p: '30d', g: 'week' })); };

// kotak harga modal di formulir produk
function pfCostBox(p, isNew) {
  if (isNew) return '<div class="card flat" style="margin:10px 0;padding:12px"><b>💰 Harga modal</b><p class="mu" style="margin:4px 0 0">Diisi setelah menekan <b>Simpan</b>: jendela <b>Stok awal</b> akan muncul untuk mengisi jumlah stok dan harga modalnya. Barang yang dibeli dari supplier mendapat modal otomatis dari menu <b>Pembelian</b>.</p></div>';
  var us = unitsOf(p), lots = lotsOf(p.id).filter(function (l) { return l.rem > 1e-9; });
  var costs = {}; lots.forEach(function (l) { costs[Math.round(l.cost * 100)] = 1; });
  return '<div class="card flat" style="margin:10px 0;padding:12px"><div class="row"><b style="flex:1">💰 Harga modal</b><button class="btn o sm" data-act="prodCostSet" data-id="' + p.id + '">✎ Atur modal</button></div>' +
    '<div class="row" style="gap:14px;margin-top:6px">' + us.map(function (u) { return '<span>' + esc(u.n) + ': <b>' + rp(nz(p.cost) * u.f) + '</b></span>'; }).join('') + '</div>' +
    '<p class="mu" style="margin:6px 0 0">Rata-rata modal stok yang tersisa (' + esc(fmtQty(p, nz(p.stock))) + ')' + (Object.keys(costs).length > 1 ? ', dari ' + lots.length + ' kiriman dengan modal berbeda' : '') + '. Modal baru otomatis tercatat setiap ada <b>Pembelian</b>. <a href="#" data-act="invLots" data-id="' + p.id + '">Lihat modal per kiriman</a>.</p></div>';
}
ACT.prodCostSet = function (el) {
  var p = prod(el.dataset.id), us = unitsOf(p), lots = lotsOf(p.id).filter(function (l) { return l.rem > 1e-9; }), stock = nz(p.stock);
  var big = us.reduce(function (a, u) { return u.f > a.f ? u : a; }, us[0]);
  modal('Atur harga modal: ' + p.name,
    (stock > 0 ? '<p class="mu">Modal baru dipakai untuk <b>seluruh stok yang tersisa (' + esc(fmtQty(p, stock)) + ')</b>' + (lots.length > 1 ? ', menggantikan modal ' + lots.length + ' kiriman yang berbeda' : '') + '. Pakai ini untuk membetulkan modal yang salah atau belum diisi. Kalau barang baru datang dengan harga berbeda, catat lewat <b>Pembelian</b> saja supaya modal lama dan baru tersimpan terpisah.</p>'
      : '<p class="mu">Stok produk ini masih 0. Modal ini dipakai sementara sampai ada pembelian. Kalau barangnya sebenarnya ada di toko, lebih baik isi lewat <b>Stok awal</b> (jumlah + modal sekaligus).</p>') +
    '<div class="fr">' + fld('Satuan', '<select id="pcU">' + opt(us.map(function (u) { return u.n; }), big.n) + '</select>') +
    fld('Harga modal per satuan itu', '<input type="number" step="500" id="pcC" value="' + Math.round(nz(p.cost) * big.f) + '">') + '</div>' +
    '<p class="mu" id="pcInfo"></p><div class="row end"><button class="btn o" data-act="closeModal">Batal</button>' + (stock > 0 ? '' : '<button class="btn o" data-act="prodOpening" data-id="' + p.id + '">Isi stok awal</button>') + '<button class="btn" id="pcGo">Simpan modal</button></div>');
  function info() {
    var u = unitOf(p, $('pcU').value), cb = nz($('pcC').value) / (u.f || 1);
    $('pcInfo').innerHTML = 'Jadi: ' + us.map(function (x) { return esc(x.n) + ' ' + rp(cb * x.f); }).join(' · ') + (p.units && unitsOf(p).some(function (x) { return nz(x.retail) > 0 && nz(x.retail) < cb * x.f; }) ? ' <span style="color:var(--bad)">⚠ ada harga jual di bawah modal</span>' : '');
  }
  $('pcU').onchange = function () { $('pcC').value = Math.round(nz(p.cost) * unitOf(p, $('pcU').value).f); info(); };
  $('pcC').oninput = info; info();
  $('pcGo').onclick = function () {
    var u = unitOf(p, $('pcU').value), c = nz($('pcC').value); if (c <= 0) return toast('Isi harga modal', true);
    var cb = Math.round(c / (u.f || 1) * 10000) / 10000, ops = [{ t: 'upd', c: 'products', id: p.id, d: { cost: cb } }];
    lots.forEach(function (l) { ops.push({ t: 'upd', c: 'batches', id: l.id, d: { cost: cb } }); });
    L.audit(ops, 'Ubah modal', p.name, rp(nz(p.cost) * u.f) + ' → ' + rp(c) + '/' + u.n);
    DB.commit(ops).then(function () { closeModal(); toast('Modal ' + p.name + ' tersimpan'); });
  };
};

// isi satuan: terima "25", "0,5", "1/25", "0,82/25"
function pfParseF(v) {
  v = String(v == null ? '' : v).trim().replace(/\s/g, '').replace(/,/g, '.'); if (!v) return 0;
  var m = v.match(/^([0-9.]+)\/([0-9.]+)$/); if (m) { var b = parseFloat(m[2]); return b > 0 ? parseFloat(m[1]) / b : 0; }
  var x = parseFloat(v); return isFinite(x) && x > 0 ? x : 0;
}
function pfFShow(f) {
  f = nz(f); if (!f) return '';
  if (f < 1) { var inv = 1 / f, r = Math.round(inv); if (r > 1 && Math.abs(inv - r) < 1e-6) return '1/' + r; return String(Math.round(f * 1e6) / 1e6).replace('.', ','); }
  return String(Math.round(f * 1e6) / 1e6).replace('.', ',');
}
function pfHint(n, f, base) {
  if (!(f > 0) || !n || n === '__new') return '';
  if (Math.abs(f - 1) < 1e-9) return '<span style="color:var(--bad)">⚠ sama dengan 1 ' + esc(base) + '</span>';
  return f > 1 ? '1 ' + esc(n) + ' = ' + num(f, 4) + ' ' + esc(base) : '1 ' + esc(base) + ' = ' + num(1 / f, 2) + ' ' + esc(n);
}
function pfRowHint(tr) {
  var rows = document.querySelectorAll('#pfUnits tr'), base = rows[1] ? String(rows[1].querySelector('.uN').value) : '';
  for (var i = 2; i < rows.length; i++) { var r = rows[i], h = r.querySelector('.uH'); if (h) h.innerHTML = pfHint(String(r.querySelector('.uN').value), pfParseF(r.querySelector('.uF').value), base); }
}
ACT.pfUF = function () { pfRowHint(); };
// saran isi otomatis: satuan dasar karung/sak berisi N kg (dari nama produk, misal "Beras MMS 25") → kg = 1/N, liter = 0,8/N
function pfSuggestF(tr) {
  var rows = [].slice.call(document.querySelectorAll('#pfUnits tr')), idx = rows.indexOf(tr); if (idx < 2) return;
  var base = String(rows[1].querySelector('.uN').value), n = String(tr.querySelector('.uN').value), fi = tr.querySelector('.uF');
  if (fi.value && pfParseF(fi.value) !== 1) return;
  if (!/^(karung|sak|zak|bal|dus|peti|ball)$/i.test(base)) return;
  var ne = document.querySelector('#pfF [name=name]'), nm = ne ? ne.value : '', m = nm.match(/(\d+(?:[.,]\d+)?)\s*(kg)?\s*$/i) || nm.match(/(\d+(?:[.,]\d+)?)\s*kg/i);
  var N = m ? parseFloat(m[1].replace(',', '.')) : 0; if (!(N >= 2)) return;
  if (n === 'kg') fi.value = '1/' + N; else if (n === 'liter' || n === 'l') fi.value = '0,8/' + N; else if (n === 'ons') fi.value = '0,1/' + N; else return;
  pfRowHint();
}

/* ---------- pemberitahuan perubahan harga ke grup WhatsApp ---------- */
var PTIER = { retail: 'eceran', grosir: 'grosir', reseller: 'reseller' };
function priceChanges(old, units) {
  var out = []; if (!old) return out;
  units.forEach(function (u) {
    if (u.off) return; var o = unitsOf(old).filter(function (x) { return x.n === u.n; })[0]; if (!o) return;
    ['retail', 'grosir', 'reseller'].forEach(function (k) { var a = nz(o[k]), b = nz(u[k]); if (a && b && Math.abs(a - b) > 0.004) out.push({ u: u.n, k: k, from: a, to: b }); });
  });
  return out;
}
function priceNoticeText(list, tiers, title) {
  var t = '*📢 ' + (title || 'INFO PERUBAHAN HARGA') + '*\n' + S().storeName + ' · ' + fdate(Date.now()) + '\n';
  list.forEach(function (x) {
    var ch = x.ch.filter(function (c) { return tiers[c.k]; }); if (!ch.length) return;
    t += '\n*' + x.p.name + '*';
    ch.forEach(function (c) { t += '\n• ' + c.u + (c.k !== 'retail' ? ' (' + PTIER[c.k] + ')' : '') + ': ' + rp(c.from) + ' → *' + rp(c.to) + '* ' + (c.to > c.from ? '⬆️' : '⬇️'); });
  });
  return t + '\n\nBerlaku mulai sekarang. Terima kasih 🙏';
}
function priceNotice(list, title) {
  var has = { retail: 0, grosir: 0, reseller: 0 }; list.forEach(function (x) { x.ch.forEach(function (c) { has[c.k] = 1; }); });
  var tiers = { retail: 1, grosir: 1, reseller: 1 };
  modal('📢 Harga berubah', '<p class="mu">Kabari tim / pelanggan lewat grup WhatsApp. Tekan <b>Kirim ke WhatsApp</b>, lalu pilih grupnya.</p>' +
    '<div class="row">' + ['retail', 'grosir', 'reseller'].filter(function (k) { return has[k]; }).map(function (k) { return '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" class="pnT" data-k="' + k + '" checked style="width:auto"> ' + PTIER[k] + '</label>'; }).join('') + '</div>' +
    '<textarea id="pnX" rows="10" style="width:100%;margin-top:8px"></textarea>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Nanti saja</button><button class="btn o" id="pnC">📋 Salin</button><button class="btn g" id="pnW">📤 Kirim ke WhatsApp</button></div>');
  var upd = function () { document.querySelectorAll('.pnT').forEach(function (x) { tiers[x.dataset.k] = x.checked ? 1 : 0; }); $('pnX').value = priceNoticeText(list, tiers, title); };
  document.querySelectorAll('.pnT').forEach(function (x) { x.onchange = upd; }); upd();
  $('pnC').onclick = function () { navigator.clipboard.writeText($('pnX').value).then(function () { toast('Tersalin, tempel di grup WhatsApp'); }); };
  $('pnW').onclick = function () { window.open(waShare($('pnX').value), '_blank'); };
}
// gabungan semua perubahan harga sejak tanggal tertentu (misal hari ini)
ACT.priceNews = function () {
  var t0 = dayStart(Date.now());
  modal('📢 Info perubahan harga', fld('Perubahan harga sejak', '<input type="date" id="pnD" value="' + dk(t0) + '">') + '<div id="pnL"></div><div class="row end"><button class="btn o" data-act="closeModal">Tutup</button><button class="btn g" id="pnGo">Buat pesan WhatsApp</button></div>');
  var collect = function () {
    var from = fromDk($('pnD').value || dk(t0)), list = [];
    DB.all('products').forEach(function (p) {
      var last = {}; (p.priceLog || []).forEach(function (e) { if (e.date < from) return; e.ch.forEach(function (c) { var k = c.u + '|' + c.k; last[k] = last[k] ? { u: c.u, k: c.k, from: last[k].from, to: c.to } : Object.assign({}, c); }); });
      var ch = Object.keys(last).map(function (k) { return last[k]; }).filter(function (c) { return Math.abs(c.to - c.from) > 0.004; });
      if (ch.length) list.push({ p: p, ch: ch });
    });
    return sortBy(list, function (x) { return x.p.name; });
  };
  var show = function () { var l = collect(); $('pnL').innerHTML = l.length ? '<p><b>' + l.length + ' produk</b> berubah harga: ' + esc(l.map(function (x) { return x.p.name; }).join(', ')) + '</p>' : '<p class="mu">Belum ada perubahan harga sejak tanggal ini. Perubahan dicatat saat harga diubah di Barang → Produk.</p>'; };
  $('pnD').onchange = show; show();
  $('pnGo').onclick = function () { var l = collect(); if (!l.length) return toast('Tidak ada perubahan harga', true); priceNotice(l); };
};
