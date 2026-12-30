/* p-pos.js: Kasir (POS) + riwayat transaksi + nota */
var POS = (function () {
  var o = null; try { o = JSON.parse(localStorage.getItem('bt_cart') || 'null'); } catch (e) { }
  return Object.assign({ cart: [], custId: '', refId: '', channel: 'Toko', tier: 'retail', disc: 0, promo: '', note: '', search: '', cat: '', pays: [], extra: null, back: null }, o || {}, { search: '' });
})();
function posSave() { localStorage.setItem('bt_cart', JSON.stringify(POS)); }
var TIERS = [{ v: 'retail', l: 'Eceran' }, { v: 'grosir', l: 'Grosir' }, { v: 'reseller', l: 'Reseller' }];
function tierFor(cat) { return cat === 'Grosir' ? 'grosir' : (cat === 'Reseller' || cat === 'Dropshipper') ? 'reseller' : 'retail'; }

page('pos', {
  title: 'Kasir', icon: '🧾',
  render: function (q) {
    var t = q.tab || 'kasir';
    var h = tabs('pos', t, [['kasir', 'Kasir'], ['riwayat', 'Riwayat transaksi'], ['piutang', 'Piutang pelanggan'], ['laci', 'Laci kasir'], ['pricelist', '📋 Pricelist']].concat(isBoss() ? [['impor', '📥 Impor penjualan lama']] : []));
    if (t === 'impor') return h + posImport();
    if (t === 'riwayat') return h + posHistory(q);
    if (t === 'laci') return h + finDrawer();
    if (t === 'pricelist') return h + posPricelist(q);
    if (t === 'piutang') return h + posReceivables();
    return h + posShiftBanner() + '<div class="pos"><div><div class="card"><div class="row">' +
      '<input id="posQ" placeholder="Cari nama / SKU, atau scan barcode lalu Enter" value="' + esc(POS.search) + '" data-in="posSearch" data-enter="posEnter" style="flex:1" autocomplete="off">' +
      ('BarcodeDetector' in window ? '<button class="btn o" data-act="posCam" title="Scan dengan kamera">📷 Scan</button>' : '') + '<button class="btn o" data-act="invAdj" data-staff="1" title="Telur pecah, barang rusak, kedaluwarsa atau hilang">⚠️ Lapor rusak/hilang</button></div>' +
      '<div class="row" style="margin-top:8px" id="posCats"></div></div><div id="posGrid" class="pgrid"></div></div>' +
      '<div class="cart"><div class="card" id="posCart"></div></div></div>';
  },
  after: function (q) {
    if ((q.tab || 'kasir') !== 'kasir') return;
    posCats(); posGrid(); posCart();
    var e = $('posQ'); if (e && window.innerWidth > 820 && $('modal').hidden && document.activeElement === document.body) e.focus();
  }
});
function posProducts() {
  var q = POS.search.toLowerCase();
  return sortBy(DB.all('products').filter(function (p) {
    if (p.active === false || noSell(p)) return false;
    if (POS.cat && p.cat !== POS.cat) return false;
    if (!q) return true;
    return (p.name + ' ' + (p.sku || '') + ' ' + (p.brand || '') + ' ' + unitsOf(p).map(function (u) { return u.barcode || ''; }).join(' ')).toLowerCase().indexOf(q) >= 0;
  }), function (p) { return -nz(p.soldQty); });
}
function posCats() {
  var cats = {}; DB.all('products').forEach(function (p) { if (p.active !== false && p.cat && !noSell(p)) cats[p.cat] = 1; });
  $('posCats').innerHTML = ['', ].concat(Object.keys(cats).sort()).map(function (c) {
    return '<button class="btn sm ' + (POS.cat === c ? 'a' : 'o') + '" data-act="posCat" data-c="' + esc(c) + '">' + esc(c || 'Semua') + '</button>';
  }).join('');
}
/* Jumlah stok tampil untuk semua. Owner bisa memilih karyawan hanya melihat status (Pengaturan → Kasir),
   misalnya supaya hasil stock opname tidak "disesuaikan" dengan angka di aplikasi. */
function staffSeesQty() { return isBoss() || S().staffStockQty !== false; }
function posStockTxt(p, low) {
  if (staffSeesQty()) return (nz(p.stock) <= 0 ? 'Habis · ' : 'Stok: ') + fmtQty(p, p.stock);
  return nz(p.stock) <= 0 ? 'Habis' : low ? 'Hampir habis' : 'Tersedia';
}
function posGrid() {
  var list = posProducts(), cust = DB.get('customers', POS.custId);
  $('posGrid').innerHTML = list.length ? list.slice(0, 120).map(function (p) {
    var u = unitOf(p, defSaleUnit(p)), low = minStockOf(p) > 0 && nz(p.stock) <= minStockOf(p), su = saleUnits(p);
    return '<button class="pcard" data-act="posAdd" data-id="' + p.id + '">' + (p.photo ? '<img src="' + esc(p.photo) + '" alt="">' : '<div class="ph">' + (p.icon || '📦') + '</div>') +
      '<b>' + esc(p.name) + '</b>' + (su.length > 1 ? '<div class="uchips">' + su.map(function (x) { return '<span class="uchip" data-act="posAddU" data-id="' + p.id + '" data-u="' + esc(x.n) + '" title="Tambah 1 ' + esc(x.n) + '">' + esc(x.n) + '<i>' + num(Math.round(priceOf(p, x.n, POS.tier, cust)), 0) + '</i></span>'; }).join('') + '</div>' : '<div class="pr">' + rp(priceOf(p, u.n, POS.tier, cust)) + ' / ' + esc(u.n) + '</div>') +
      '<div class="st ' + (nz(p.stock) <= 0 ? 'bad' : low ? 'warn' : '') + '">' + esc(posStockTxt(p, low)) + '</div></button>';
  }).join('') : empty('Produk tidak ditemukan');
}
function posCart() {
  var el = $('posCart'); if (!el) return;
  var s = S(), custs = sortBy(DB.all('customers'), function (c) { return c.name.toLowerCase(); });
  var resellers = custs.filter(function (c) { return c.cat === 'Reseller' || c.cat === 'Dropshipper'; });
  var c = L.calcSale(posDraft()), cost = canCost();
  var h = '<div class="row"><h3 style="margin:0;flex:1">Keranjang (' + POS.cart.length + ')</h3>' + (DB.all('products').some(function (p) { return p.ecerId; }) ? '<button class="btn o sm" data-act="ecOpen" title="Buka karung untuk dijual eceran (kg/liter)">📦 Buka karung</button>' : '') + '<button class="btn o sm" data-act="priveGoods" title="Catat barang yang diambil owner untuk keperluan pribadi">👤 Diambil owner</button>' + (POS.cart.length ? '<button class="btn o sm" data-act="posHold" title="Simpan sementara, lanjut transaksi berikutnya">⏸ Tunda</button><button class="btn o sm" data-act="posClear">Kosongkan</button>' : '') + '</div>' + posHeldBar() +
    (POS.edit ? '<div class="alert" style="margin:8px 0">✏️ <b>Mengubah nota ' + esc(POS.edit.no) + '</b>. Tambah/hapus/ubah barang di keranjang, lalu bayar seperti biasa. Saat disimpan, nota lama <b>dibatalkan otomatis</b> (stok & uangnya dikembalikan) dan diganti nota baru' + (POS.edit.date ? ' bertanggal ' + fdt(POS.edit.date) : '') + '. <a href="#" data-act="posEditCancel">Batal ubah</a></div>' : '');
  h += '<div class="fr" style="margin-top:8px"><label class="f"><span>Pelanggan</span><div class="row" style="flex-wrap:nowrap"><select data-ch="posCust">' + opt(custs.map(function (x) { return { v: x.id, l: x.name + (x.cat ? ' · ' + x.cat : '') }; }), POS.custId, 'Umum (tanpa nama)') + '</select><button class="btn o sm" data-act="posNewCust" title="Pelanggan baru">+</button></div></label>' +
    '<label class="f"><span>Sumber penjualan</span><select data-ch="posChannel">' + opt(s.channels, POS.channel) + '</select></label>' +
    '<label class="f"><span>Harga</span><select data-ch="posTier">' + opt(TIERS, POS.tier) + '</select></label>' +
    (resellers.length ? '<label class="f"><span>Lewat reseller/dropshipper (komisi)</span><select data-ch="posRef">' + opt(resellers.map(function (x) { return { v: x.id, l: x.name + ' (' + num(x.rate) + '%)' }; }), POS.refId, '-') + '</select></label>' : '') + '</div>';
  if (!POS.cart.length) h += empty('Klik produk atau scan barcode untuk menambahkan');
  POS.cart.forEach(function (l, i) {
    var p = prod(l.pid); if (!p) return;
    var it = c.items[i], warn = it && nz(p.stock) < it.base;
    h += '<div class="cl"><div class="r1"><b style="flex:1">' + esc(p.name) + '</b><span class="num">' + rp(it ? it.sub : 0) + '</span><button class="icon" data-act="posDel" data-i="' + i + '" aria-label="Hapus" style="font-size:15px">✕</button></div>' +
      (warn ? '<div class="mu bad">' + (staffSeesQty() ? 'Stok tersedia hanya ' + esc(fmtQty(p, p.stock)) : 'Stok di catatan tidak cukup') + '</div>' : '') +
      '<div class="r2"><input type="number" step="any" min="0" value="' + l.qty + '" data-ch="posLine" data-i="' + i + '" data-k="qty" aria-label="Jumlah">' +
      '<select data-ch="posLine" data-i="' + i + '" data-k="unit" aria-label="Satuan">' + opt(saleUnits(p).map(function (u) { return u.n; }).concat(saleUnits(p).some(function (u) { return u.n === l.unit; }) ? [] : [l.unit]), l.unit) + '</select>' +
      '<input type="number" step="any" value="' + l.price + '" data-ch="posLine" data-i="' + i + '" data-k="price" aria-label="Harga"' + (canPrice() ? '' : ' readonly title="Hanya owner/admin yang bisa ubah harga"') + '>' +
      '<input type="number" step="any" min="0" value="' + (l.disc || '') + '" placeholder="Diskon Rp" data-ch="posLine" data-i="' + i + '" data-k="disc" aria-label="Diskon">' +
      '<span class="mu" style="align-self:center">' + (cost && it ? 'm ' + pct(it.sub ? (it.sub - it.cost) / it.sub : 0) : '') + '</span></div></div>';
  });
  h += '<div class="fr" style="margin-top:10px"><label class="f"><span>Diskon transaksi (Rp)</span><input type="number" step="any" min="0" value="' + (POS.disc || '') + '" data-ch="posDisc"></label>' +
    '<label class="f"><span>Kode promo</span><input value="' + esc(POS.promo) + '" data-ch="posPromo" placeholder="opsional"></label></div>';
  if (POS.promo && !c.promo) h += '<div class="mu bad">Kode promo tidak berlaku</div>';
  h += '<table style="margin-top:6px"><tr><td>Subtotal</td><td class="num">' + rp(c.subtotal) + '</td></tr>' +
    (c.disc ? '<tr><td>Diskon</td><td class="num">-' + rp(c.disc) + '</td></tr>' : '') +
    (c.promoDisc ? '<tr><td>Promo ' + esc(c.promo) + '</td><td class="num">-' + rp(c.promoDisc) + '</td></tr>' : '') +
    (c.tax ? '<tr><td>' + esc(s.taxName) + ' ' + s.taxRate + '%</td><td class="num">' + rp(c.tax) + '</td></tr>' : '') + '</table>' +
    '<div class="tot">' + rp(c.total) + '</div>' + (cost && c.total ? '<div class="mu" style="text-align:right">HPP ' + rp(c.hpp) + ' · laba kotor ' + rp(c.profit) + '</div>' : '') +
    '<button class="btn big a" style="margin-top:10px" data-act="posPay"' + (POS.cart.length ? '' : ' disabled') + '>Bayar</button>';
  el.innerHTML = h;
  // tombol keranjang melayang (HP)
  var fab = $('cartFab');
  if (!fab) { fab = document.createElement('button'); fab.id = 'cartFab'; fab.setAttribute('data-act', 'cartJump'); document.body.appendChild(fab); }
  fab.hidden = !POS.cart.length || CUR.page !== 'pos';
  fab.innerHTML = '<span>🛒 Keranjang (' + POS.cart.length + ')</span><span>' + rp(c.total) + ' ›</span>';
}
ACT.cartJump = function () { var c = $('posCart'); if (c) c.scrollIntoView({ behavior: 'smooth' }); };
window.addEventListener('hashchange', function () { var f = $('cartFab'); if (f && CUR.page !== 'pos') f.hidden = true; });
// tanggal transaksi lama (hanya owner/manager)
function posBackTs() {
  var b = POS.back; if (!b || !b.date || !isBoss()) return 0;
  var t = fromDk(b.date) + (b.time ? (+b.time.split(':')[0] * 60 + +b.time.split(':')[1]) * 60000 : 12 * 3600000);
  return t < Date.now() - 60000 ? t : 0;
}
function posDraft() {
  var c = POS.custId ? DB.get('customers', POS.custId) : null;
  return { items: POS.cart.filter(function (l) { return prod(l.pid); }), custId: c ? c.id : '', refId: POS.refId, channel: POS.channel, tier: POS.tier, disc: POS.disc, promo: POS.promo, pays: POS.pays, note: POS.note, extra: POS.extra, backdate: posBackTs(), hist: !!(POS.back && posBackTs() && POS.back.hist) };
}
function posReprice() {
  var cust = DB.get('customers', POS.custId);
  POS.cart.forEach(function (l) { if (!l.manual) { var p = prod(l.pid); if (p) l.price = priceOf(p, l.unit, POS.tier, cust); } });
}
function posAddProduct(p, unit, qty) {
  unit = unit || defSaleUnit(p);
  var ex = POS.cart.filter(function (l) { return l.pid === p.id && l.unit === unit; })[0];
  if (ex) ex.qty = r2(nz(ex.qty) + (qty || 1));
  else POS.cart.push({ pid: p.id, unit: unit, qty: qty || 1, price: priceOf(p, unit, POS.tier, DB.get('customers', POS.custId)), disc: 0 });
  posSave(); posCart();
}
ACT.posSearch = function (el) { POS.search = el.value; posGrid(); };
ACT.posEnter = function (el) {
  var f = findByCode(el.value);
  if (f && noSell(f.p)) return toast(f.p.name + ' tidak dijual di kasir (bahan)', true);
  if (f) { posAddProduct(f.p, f.u); el.value = ''; POS.search = ''; posGrid(); return; }
  var list = posProducts(); if (list.length === 1) { posAddProduct(list[0]); el.value = ''; POS.search = ''; posGrid(); }
  else if (!list.length) toast('Kode tidak ditemukan', true);
};
ACT.posCat = function (el) { POS.cat = el.dataset.c; posCats(); posGrid(); };
ACT.posAdd = function (el) { posAddProduct(prod(el.dataset.id)); };
ACT.posAddU = function (el) { posAddProduct(prod(el.dataset.id), el.dataset.u); };
ACT.posDel = function (el) { POS.cart.splice(+el.dataset.i, 1); posSave(); posCart(); };
/* ---------- nota ditunda (simpan sementara di perangkat ini) ---------- */
var HOLD_KEYS = ['cart', 'custId', 'refId', 'channel', 'tier', 'disc', 'promo', 'note', 'pays', 'extra', 'back', 'edit'];
function posHeld() { try { return JSON.parse(localStorage.getItem('bt_held') || '[]'); } catch (e) { return []; } }
function posHeldSave(l) { localStorage.setItem('bt_held', JSON.stringify(l)); }
function posHeldBar() {
  var l = posHeld(); if (!l.length) return '';
  return '<div class="card" style="margin:8px 0;padding:8px 10px;background:var(--warnBg,#fff7e6)"><b>⏸ Nota ditunda (' + l.length + ')</b>' + l.map(function (x, i) {
    return '<div class="row" style="margin-top:6px;flex-wrap:nowrap"><div style="flex:1;min-width:0"><b>' + esc(x.label) + '</b><div class="mu" style="font-size:12px">' + ftime(x.at) + ' · ' + x.st.cart.length + ' barang · ' + rp(x.total) + (x.by ? ' · ' + esc(x.by) : '') + '</div></div>' +
      '<button class="btn sm" data-act="posResume" data-i="' + i + '">Lanjutkan</button><button class="icon" data-act="posHeldDel" data-i="' + i + '" aria-label="Hapus nota ditunda">✕</button></div>';
  }).join('') + '</div>';
}
function posHoldNow(label) {
  var st = {}; HOLD_KEYS.forEach(function (k) { st[k] = JSON.parse(JSON.stringify(POS[k] === undefined ? null : POS[k])); });
  var c = POS.custId ? DB.get('customers', POS.custId) : null, l = posHeld();
  l.push({ id: newId(), at: Date.now(), by: ME.name || '', label: label || (c ? c.name : 'Nota ' + (l.length + 1)), total: L.calcSale(posDraft()).total, st: st });
  posHeldSave(l); posReset();
}
ACT.posHold = function () {
  var c = POS.custId ? DB.get('customers', POS.custId) : null;
  modal('Tunda nota', '<p class="mu">Keranjang ini disimpan sementara. Anda bisa melayani pelanggan berikutnya, lalu tekan <b>Lanjutkan</b> untuk menyelesaikannya. Stok belum berkurang sampai nota dibayar.</p>' +
    fld('Nama / tanda nota', '<input id="hdL" value="' + esc(c ? c.name : '') + '" placeholder="misal: Ibu baju merah, ambil uang dulu">') + '<div class="row end"><button class="btn" id="hdGo">⏸ Tunda</button></div>');
  setTimeout(function () { $('hdL') && $('hdL').focus(); }, 50);
  $('hdL').onkeydown = function (e) { if (e.key === 'Enter') $('hdGo').click(); };
  $('hdGo').onclick = function () { posHoldNow($('hdL').value.trim()); closeModal(); posCart(); toast('Nota ditunda. Silakan lanjut transaksi berikutnya'); };
};
ACT.posResume = function (el) {
  var l = posHeld(), i = +el.dataset.i, x = l[i]; if (!x) return;
  function go() {
    l = posHeld(); l.splice(l.findIndex(function (y) { return y.id === x.id; }), 1); posHeldSave(l);
    if (POS.cart.length) posHoldNow('');
    HOLD_KEYS.forEach(function (k) { POS[k] = x.st[k]; });
    POS.cart = (POS.cart || []).filter(function (it) { return prod(it.pid); }); POS.pays = POS.pays || [];
    posSave(); posCart(); toast('Melanjutkan: ' + x.label);
  }
  if (POS.cart.length) confirmBox('Keranjang sekarang masih berisi barang. Keranjang ini akan ikut ditunda, lalu nota "' + x.label + '" dibuka. Lanjut?', 'Lanjutkan', go); else go();
};
ACT.posHeldDel = function (el) {
  var l = posHeld(), x = l[+el.dataset.i]; if (!x) return;
  confirmBox('Hapus nota ditunda "' + x.label + '"? (' + x.st.cart.length + ' barang, ' + rp(x.total) + ')', 'Hapus', function () { l.splice(+el.dataset.i, 1); posHeldSave(l); posCart(); });
};
ACT.posClear = function () { confirmBox('Kosongkan keranjang?', 'Kosongkan', function () { posReset(); posCart(); }); };
function posReset() { POS.edit = null; POS.extra = null; POS.back = null; POS.cart = []; POS.disc = 0; POS.promo = ''; POS.pays = []; POS.note = ''; POS.refId = ''; POS.custId = ''; POS.tier = 'retail'; POS.channel = S().channels[0] || 'Toko'; posSave(); }
ACT.posLine = function (el) {
  var l = POS.cart[+el.dataset.i], k = el.dataset.k, p = prod(l.pid);
  if (k === 'unit') { l.unit = el.value; if (!l.manual) l.price = priceOf(p, l.unit, POS.tier, DB.get('customers', POS.custId)); }
  else { l[k] = nz(el.value); if (k === 'price') l.manual = true; }
  posSave(); posCart();
};
ACT.posCust = function (el) {
  POS.custId = el.value; var c = DB.get('customers', POS.custId);
  POS.tier = c ? tierFor(c.cat) : 'retail';
  if (c && (c.cat === 'Reseller') && S().channels.indexOf('Reseller') >= 0) POS.channel = 'Reseller';
  posReprice(); posSave(); posCart(); posGrid();
};
ACT.posChannel = function (el) { POS.channel = el.value; posSave(); };
ACT.posTier = function (el) { POS.tier = el.value; POS.cart.forEach(function (l) { l.manual = false; }); posReprice(); posSave(); posCart(); posGrid(); };
ACT.posRef = function (el) { POS.refId = el.value; posSave(); posCart(); };
ACT.posDisc = function (el) { POS.disc = nz(el.value); posSave(); posCart(); };
ACT.posPromo = function (el) { POS.promo = el.value.trim().toUpperCase(); posSave(); posCart(); };
ACT.posNewCust = function () {
  modal('Pelanggan baru', '<div id="ncF">' + fld('Nama', inp('name')) + fld('No. WhatsApp', inp('wa', '', 'tel')) + fld('Kategori', '<select name="cat">' + opt(S().custCats, 'Retail') + '</select>') +
    fld('Alamat', inp('addr')) + '</div><div class="row end"><button class="btn" data-act="posNewCustSave">Simpan</button></div>');
};
ACT.posNewCustSave = function () {
  var d = formData('ncF'); if (!d.name) return toast('Isi nama', true);
  var id = newId(); d.created = Date.now();
  DB.set('customers', id, d).then(function () { closeModal(); POS.custId = id; POS.tier = tierFor(d.cat); posReprice(); posSave(); render(); });
};

/* ---------- pembayaran ---------- */
ACT.posPay = function () {
  var sb = L.shiftBlock(); if (sb) return toast(sb, true);
  var c = L.calcSale(posDraft());
  if (!c.items.length) return;
  if (!accs().length) return toast('Buat dulu akun kas/rekening di menu Keuangan', true);
  var cu = DB.get('customers', POS.custId), dep = cu ? nz(cu.dep) : 0;
  POS.pays = dep > 0.5 ? [{ m: 'titipan', acc: CD_ACC, amt: Math.min(dep, c.toPay) }].concat(c.toPay > dep ? [{ m: 'tunai', acc: accFor('tunai'), amt: r2(c.toPay - dep) }] : []) : [{ m: 'tunai', acc: accFor('tunai'), amt: c.total }];
  posPayModal();
};
// metode bayar: tambah "Titipan" kalau pelanggan yang dipilih punya saldo titipan
function posPayMethods() { var cu = DB.get('customers', POS.custId), dep = cu ? nz(cu.dep) : 0; return dep > 0.5 || POS.pays.some(function (x) { return x.m === 'titipan'; }) ? PAY_METHODS.concat([{ v: 'titipan', l: 'Titipan (sisa ' + rp(dep) + ')' }]) : PAY_METHODS; }
function posPayModal() {
  var c = L.calcSale(posDraft());
  var h = '<div class="tot" style="text-align:center;font-size:32px">' + rp(c.toPay) + '</div>' +
    (c.extraIn || c.ongTempo ? '<div class="mu" style="text-align:center">Barang ' + rp(c.goods) + (c.ongkir ? ' + ongkir ' + rp(c.ongkir) + (c.ongTempo ? ' (ikut tagihan tempo)' : '') : '') + (c.tunaiOut ? ' + uang tunai untuk pelanggan ' + rp(c.tunaiOut) : '') + '</div>' : '') +
    (function () { var cu = DB.get('customers', POS.custId); return cu && nz(cu.dep) > 0.5 ? '<div class="alert" style="margin-top:8px;font-size:13px">💰 ' + esc(cu.name) + ' punya <b>titipan ' + rp(cu.dep) + '</b> (uang sudah diterima sebelumnya). Pilih metode <b>Titipan</b> untuk memakainya: saldo rekening/laci tidak bertambah lagi.</div>' : ''; })() +
    '<div class="pays" style="margin-top:12px">';
  POS.pays.forEach(function (x, i) {
    h += '<div class="pr2"><select data-ch="payRow" data-i="' + i + '" data-k="m">' + opt(posPayMethods(), x.m) + '</select><select data-ch="payRow" data-i="' + i + '" data-k="acc" title="' + (x.m === 'transfer' ? 'Rekening tujuan transfer' : 'Masuk ke akun') + '">' + opt(accsFor(x.m).map(function (a) { return { v: a.id, l: a.name }; }), (accsFor(x.m).some(function (a) { return a.id === x.acc; }) ? x.acc : (x.acc = accFor(x.m)))) + '</select>' +
      '<input type="number" step="any" min="0" value="' + (x.amt || '') + '" data-in="payRow" data-i="' + i + '" data-k="amt" inputmode="decimal">' +
      (POS.pays.length > 1 ? '<button class="icon" data-act="payDel" data-i="' + i + '">✕</button>' : '<span></span>') + '</div>';
  });
  h += '</div><div class="row"><button class="btn o sm" data-act="payAdd">+ Metode lain (bayar campuran)</button><span class="sp"></span>' +
    '<button class="btn o sm" data-act="payQuick" data-v="pas">Uang pas</button><button class="btn o sm" data-act="payLater" title="Barang dibawa sekarang, dibayar menyusul">Bayar nanti (tempo)</button>' +
    [20000, 50000, 100000, 200000].filter(function (v) { return v > c.total; }).slice(0, 3).map(function (v) { return '<button class="btn o sm" data-act="payQuick" data-v="' + v + '">' + rp(v) + '</button>'; }).join('') + '</div>';
  var B = POS.back, X = POS.extra;
  if (isBoss()) {
    if (!B) h += '<div class="row" style="margin-top:8px"><button class="btn o sm" data-act="posBack">📅 Transaksi tanggal lalu</button></div>';
    else h += '<div class="card flat" style="margin-top:10px;padding:10px"><div class="row"><b style="flex:1">📅 Input penjualan yang terlewat</b><button class="icon" data-act="posBackDel">✕</button></div><div class="fr">' +
      fld('Tanggal', '<input type="date" max="' + dk(Date.now()) + '" data-ch="posBackF" data-k="date" value="' + esc(B.date || '') + '">') + fld('Jam (opsional)', '<input type="time" data-ch="posBackF" data-k="time" value="' + esc(B.time || '') + '">') + '</div>' +
      '<label style="display:flex;gap:8px;align-items:flex-start;margin:6px 0"><input type="checkbox" data-ch="posBackF" data-k="hist"' + (B.hist ? ' checked' : '') + ' style="width:auto;margin-top:3px"><span><b>Stok & uangnya sudah termasuk stok awal / saldo awal</b>. Catat untuk laporan penjualan saja (stok, laci, rekening tidak berubah).</span></label>' +
      '<div class="mu">' + (B.hist ? 'Masuk ke laporan omzet, laba, dan produk terlaris pada tanggal itu. Sisa pembayaran (tempo) tetap menjadi piutang pelanggan.' : 'Stok berkurang dan uang masuk ke akun seperti penjualan biasa, tetapi tercatat pada tanggal yang dipilih.') + '</div></div>';
  }
  if (!X) h += '<div class="row" style="margin-top:8px"><button class="btn o sm" data-act="payExtra" data-k="ongkir">🛵 + Ongkir</button><button class="btn o sm" data-act="payExtra" data-k="tunai">💸 Pelanggan minta uang tunai</button></div>';
  else {
    h += '<div class="card flat" style="margin-top:10px;padding:10px"><div class="row"><b style="flex:1">Ongkir & uang tunai</b><button class="icon" data-act="payExtraDel" title="Hapus">✕</button></div><div class="fr">' +
      fld('Ongkir dibayar pelanggan', '<input type="number" step="any" min="0" inputmode="numeric" data-in="payX" data-k="ongkir" value="' + (X.ongkir || '') + '">') +
      fld('Ongkir untuk', '<select data-ch="payX" data-k="ongkirMode">' + opt([{ v: 'kurir', l: 'Diambil pengantar/kurir tunai dari laci' }, { v: 'toko', l: 'Disimpan toko (jadi pemasukan, tidak diambil dari laci)' }], X.ongkirMode) + '</select>') +
      fld('Keterangan ongkir', '<input data-in="payX" data-k="ongkirNote" value="' + esc(X.ongkirNote || '') + '" placeholder="misal: Gojek, Pak Udin">') +
      fld('Uang tunai diminta pelanggan', '<input type="number" step="any" min="0" inputmode="numeric" data-in="payX" data-k="tunai" value="' + (X.tunai || '') + '" placeholder="misal untuk parkir">') + '</div>' +
      '<div class="mu" id="payXInfo"></div></div>';
  }
  h += '<div id="payInfo" style="margin:12px 0"></div>';
  if (POS.channel !== 'Toko') h += '<div class="fr">' + fld('Alamat kirim', '<input id="shAddr" value="' + esc((DB.get('customers', POS.custId) || {}).addr || '') + '">') + fld('Kurir', '<input id="shCour" placeholder="JNE / Gojek / ambil sendiri">') + '</div>';
  h += fld('Catatan', '<input id="payNote" value="' + esc(POS.note) + '">');
  h += '<button class="btn big g" data-act="payDo" id="payBtn">' + (posBackTs() ? 'Simpan transaksi tanggal ' + fdt(posBackTs()) : 'Simpan transaksi') + '</button>';
  modal('Pembayaran', h);
  payInfo();
}
function payInfo() {
  var c = L.calcSale(posDraft()), h = '';
  if ($('payXInfo')) $('payXInfo').innerHTML = c.cashOut > 0 ? '💵 Keluarkan <b>' + rp(c.cashOut) + '</b> tunai dari laci' + (c.ongkir && c.ongkirMode === 'kurir' ? ' (ongkir ' + rp(c.ongkir) + ' untuk kurir' + (c.tunaiOut ? ', ' + rp(c.tunaiOut) + ' untuk pelanggan' : '') + ')' : c.tunaiOut ? ' untuk pelanggan' : '') + '. Pastikan dana transfer/QRIS <b>' + rp(c.toPay) + '</b> sudah masuk. Tidak dihitung sebagai omzet maupun biaya.' : (c.ongTempo ? 'Ongkir ' + rp(c.ongkir) + ' <b>ikut masuk tagihan tempo</b> pelanggan (pemasukan ongkir toko).' : c.ongkir ? 'Ongkir ' + rp(c.ongkir) + ' dicatat sebagai pemasukan ongkir toko.' + (c.ongkirMode === 'toko' && !POS.custId ? ' Untuk bayar nanti (tempo), pilih pelanggan dulu.' : '') : '');
  if (c.change > 0) h = '<div class="alert ok">Kembalian: <b>' + rp(c.change) + '</b></div>';
  else if (c.due > 0) {
    h = '<div class="alert ' + (POS.custId ? '' : 'bad') + '">Kurang <b>' + rp(c.due) + '</b> → dicatat sebagai <b>piutang (tempo)</b>' + (POS.custId ? '' : '. Pilih pelanggan dulu di keranjang.') + '</div>';
    if (POS.custId) h += fld('Jatuh tempo', '<input type="date" id="payDue" value="' + dk(Date.now() + 14 * DAY) + '">');
  } else h = '<div class="alert ok">Lunas</div>';
  var pend = POS.pays.filter(function (x) { return x.amt > 0 && isPending(DB.get('accounts', x.acc)); });
  if (pend.length) h += '<div class="mu" style="margin-top:6px">ⓘ Pembayaran QRIS dicatat di <b>' + esc(accName(pend[0].acc)) + '</b> (dana belum cair). Saldo rekening bank baru bertambah saat Anda mencatat pencairan di Keuangan.</div>';
  if (c.due > 0 && POS.custId && !(POS.back && POS.back.hist && posBackTs())) h += '<div class="mu" style="margin-top:6px">ⓘ Stok langsung berkurang saat barang dibawa. Sisa tagihan tercatat sebagai piutang pelanggan dan bisa ditagih lewat WhatsApp.</div>';
  $('payInfo').innerHTML = h;
}
// ongkir / uang tunai yang ikut dibayar pelanggan di luar harga barang
ACT.posBack = function () { POS.back = { date: dk(Date.now() - DAY), time: '', hist: false }; posPayModal(); };
ACT.posBackDel = function () { POS.back = null; posPayModal(); };
ACT.posBackF = function (el) { POS.back[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; if (POS.back.hist) POS.extra = null; posPayModal(); };
ACT.payExtra = function (el) {
  POS.extra = { ongkir: 0, ongkirMode: 'kurir', ongkirNote: '', tunai: 0 };
  if (POS.pays.length === 1 && POS.pays[0].m === 'tunai') { POS.pays[0].m = 'transfer'; POS.pays[0].acc = accFor('transfer'); }
  posPayModal(); var f = document.querySelector('[data-in="payX"][data-k="' + el.dataset.k + '"]'); if (f) f.focus();
};
ACT.payExtraDel = function () { POS.extra = null; payFit(); posPayModal(); };
ACT.payX = function (el) {
  var k = el.dataset.k; POS.extra[k] = k === 'ongkir' || k === 'tunai' ? nz(el.value) : el.value;
  if (k === 'ongkirNote') return;
  payFit();
  if (el.tagName === 'SELECT') return posPayModal();
  // perbarui jumlah tanpa menggambar ulang (supaya ketikan tidak hilang)
  var c = L.calcSale(posDraft()), t = document.querySelector('#modal .tot'); if (t) t.textContent = rp(c.toPay);
  if (POS.pays.length === 1) { var a = document.querySelector('[data-in="payRow"][data-i="0"][data-k="amt"]'); if (a) a.value = POS.pays[0].amt; }
  payInfo();
};
// satu baris pembayaran: jumlahnya ikut total yang harus dibayar pelanggan
function payFit() { if (POS.pays.length === 1) POS.pays[0].amt = L.calcSale(posDraft()).toPay; }
ACT.payRow = function (el) {
  var x = POS.pays[+el.dataset.i], k = el.dataset.k;
  if (k === 'amt') { x.amt = nz(el.value); payInfo(); return; }
  x[k] = el.value; if (k === 'm') x.acc = accFor(el.value);
  posPayModal();
};
ACT.payAdd = function () {
  var c = L.calcSale(posDraft()), left = Math.max(0, c.toPay - sum(POS.pays, function (x) { return x.amt; }));
  var used = POS.pays.map(function (x) { return x.m; }), m = ['qris', 'transfer', 'tunai'].filter(function (x) { return used.indexOf(x) < 0; })[0] || 'transfer';
  POS.pays.push({ m: m, acc: accFor(m), amt: left }); posPayModal();
};
ACT.payLater = function () {
  if (!POS.custId) return toast('Pilih pelanggan dulu (nama & nomor WA) supaya piutangnya bisa ditagih', true);
  POS.pays = [{ m: 'tunai', acc: accFor('tunai'), amt: 0 }]; posPayModal();
};
ACT.payDel = function (el) { POS.pays.splice(+el.dataset.i, 1); posPayModal(); };
ACT.payQuick = function (el) { // isi baris pembayaran pertama
  var others = sum(POS.pays.slice(1), function (x) { return x.amt; });
  POS.pays[0].amt = el.dataset.v === 'pas' ? Math.max(0, L.calcSale(posDraft()).toPay - others) : nz(el.dataset.v); posPayModal();
};
ACT.payDo = function () {
  var d = posDraft(), btn = $('payBtn');
  d.note = ($('payNote') || {}).value || '';
  if ($('payDue')) d.dueDate = fromDk($('payDue').value) || 0;
  if ($('shAddr')) d.ship = { status: 'dikemas', addr: $('shAddr').value, courier: $('shCour').value, resi: '' };
  var old = POS.edit ? DB.get('sales', POS.edit.id) : null, back = {}; // stok dari nota lama yang akan dikembalikan
  if (POS.edit && (!old || old.status === 'batal')) { POS.edit = null; posSave(); return toast('Nota lama sudah dibatalkan / tidak ditemukan. Simpan lagi untuk mencatat sebagai transaksi baru.', true); }
  if (old && !old.hist) old.items.forEach(function (it) { back[it.pid] = (back[it.pid] || 0) + nz(it.base); });
  var c = L.calcSale(d), short = d.hist ? [] : c.items.filter(function (it) { return nz(prod(it.pid).stock) + nz(back[it.pid]) < it.base; });
  function doit() {
    btn.disabled = true;
    function save() {
      return L.saveSale(d).then(function (sale) {
        var link2 = old ? DB.commit([{ t: 'upd', c: 'sales', id: sale.id, d: { editOf: old.id, editOfNo: old.no } }, { t: 'upd', c: 'sales', id: old.id, d: { replacedBy: sale.id, replacedNo: sale.no } }]) : null;
        posReset(); closeModal(); render(); showReceipt(sale); if (old) toast('Nota ' + old.no + ' diganti ' + sale.no); return link2;
      });
    }
    try {
      if (!old) return save().catch(function (e) { btn.disabled = false; toast('Gagal: ' + e.message, true); });
      if (!c.items.length) throw new Error('Keranjang kosong. Untuk menghapus seluruh nota, pakai Batalkan di riwayat.');
      if (c.due > 0 && !c.cust) throw new Error('Pembayaran kurang. Untuk penjualan tempo (piutang), pilih pelanggan dulu.');
      L.cancelSale(old, 'Diubah, diganti nota baru').then(function () {
        return save().catch(function (e) { POS.edit = null; posSave(); btn.disabled = false; toast('Nota lama sudah dibatalkan, tapi nota baru gagal: ' + e.message + '. Keranjang masih ada, perbaiki lalu simpan lagi.', true); });
      }).catch(function (e) { btn.disabled = false; toast('Gagal: ' + e.message, true); });
    } catch (e) { btn.disabled = false; toast(e.message, true); }
  }
  if (!short.length) return doit();
  // peringatan stok kurang ditampilkan di dalam jendela pembayaran (tanpa dialog browser)
  if (!$('payWarn')) {
    $('payInfo').insertAdjacentHTML('afterend', '<div class="alert bad" id="payWarn">Stok ' + esc(short.map(function (x) { return x.name; }).join(', ')) + ' tidak cukup di catatan. Klik <b>Simpan transaksi</b> sekali lagi untuk tetap menyimpan (stok akan minus, cek lewat stock opname).</div>');
    return;
  }
  doit();
};

/* ---------- kamera barcode ---------- */
var camStream = null;
ACT.posCam = function () {
  modal('Scan barcode', '<video id="camV" playsinline style="width:100%;border-radius:8px;background:#000"></video><p class="mu">Arahkan kamera ke barcode/QR produk.</p>');
  var det = new BarcodeDetector(), v = $('camV');
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (st) {
    camStream = st; v.srcObject = st; v.play();
    (function loop() {
      if ($('modal').hidden || !camStream) return stopCam();
      det.detect(v).then(function (r) {
        if (r.length) { var f = findByCode(r[0].rawValue); if (f) { stopCam(); closeModal(); posAddProduct(f.p, f.u); toast(f.p.name + ' ditambahkan'); return; } toast('Kode ' + r[0].rawValue + ' belum terdaftar', true); }
        setTimeout(loop, 300);
      }).catch(function () { setTimeout(loop, 500); });
    })();
  }).catch(function () { toast('Kamera tidak bisa dibuka. Izinkan akses kamera.', true); });
};
function stopCam() { if (camStream) camStream.getTracks().forEach(function (t) { t.stop(); }); camStream = null; }

/* ---------- nota ---------- */
// pembayaran sebenarnya dari pelanggan (termasuk bagian ongkir / uang tunai yang dipisahkan saat dicatat)
function salePaysShown(s) {
  var l = (s.pays || []).map(function (x) { return { m: x.m, acc: x.acc, amt: x.amt }; });
  ((s.extra || {}).src || []).forEach(function (x) { var f = l.filter(function (y) { return y.m === x.m && y.acc === x.acc; })[0]; if (f) f.amt = r2(f.amt + x.amt); else l.push({ m: x.m, acc: x.acc, amt: x.amt }); });
  return l;
}
function receiptHTML(s) {
  var st = S(), h = '<div class="receipt w' + (st.printWidth || '58') + '"><div class="c"><b>' + esc(st.storeName) + '</b><br>' + esc(st.address) + (st.phone ? '<br>' + esc(st.phone) : '') + '</div><hr>' +
    '<div>' + esc(s.no) + '<br>' + fdt(s.date) + (s.custName ? '<br>Pelanggan: ' + esc(s.custName) : '') + '<br>Kasir: ' + esc(s.byName || s.by) + '</div><hr>';
  s.items.forEach(function (it) {
    h += '<div>' + esc(it.name) + '</div><div class="rr"><span>' + num(it.qty) + ' ' + esc(it.unit) + ' x ' + num(it.price, 0) + '</span><span>' + num(it.qty * it.price, 0) + '</span></div>' + (it.disc ? '<div class="rr"><span>  diskon</span><span>-' + num(it.disc, 0) + '</span></div>' : '');
  });
  h += '<hr><div class="rr"><span>Subtotal</span><span>' + num(s.subtotal, 0) + '</span></div>' + (s.disc ? '<div class="rr"><span>Diskon</span><span>-' + num(s.disc, 0) + '</span></div>' : '') +
    (s.promoDisc ? '<div class="rr"><span>Promo ' + esc(s.promo) + '</span><span>-' + num(s.promoDisc, 0) + '</span></div>' : '') + (s.tax ? '<div class="rr"><span>' + esc(st.taxName) + '</span><span>' + num(s.tax, 0) + '</span></div>' : '') +
    '<div class="rr"><b>TOTAL</b><b>' + num(s.total, 0) + '</b></div>';
  var X = s.extra;
  if (X) h += (X.ongkir ? '<div class="rr"><span>Ongkir' + (X.ongkirNote ? ' (' + esc(X.ongkirNote) + ')' : '') + '</span><span>' + num(X.ongkir, 0) + '</span></div>' : '') +
    (X.tunai ? '<div class="rr"><span>Uang tunai diterima</span><span>' + num(X.tunai, 0) + '</span></div>' : '') + '<div class="rr"><b>TOTAL BAYAR</b><b>' + num(s.total + nz(X.ongkir) + nz(X.tunai), 0) + '</b></div>';
  salePaysShown(s).forEach(function (x) { h += '<div class="rr"><span>' + x.m.toUpperCase() + '</span><span>' + num(x.amt + (x.m === 'tunai' ? nz(s.change) : 0), 0) + '</span></div>'; });
  if (s.change) h += '<div class="rr"><span>Kembali</span><span>' + num(s.change, 0) + '</span></div>';
  if (s.due > 0) h += '<div class="rr"><b>SISA (TEMPO)</b><b>' + num(s.due, 0) + '</b></div><div>Jatuh tempo: ' + fdate(s.dueDate) + '</div>';
  if (s.points) h += '<div>Poin didapat: ' + s.points + '</div>';
  return h + '<hr><div class="c">' + esc(st.receiptFooter) + '</div></div>';
}
function receiptText(s) {
  var st = S(), t = '*' + st.storeName + '*\n' + s.no + '\n' + fdt(s.date) + '\n\n';
  s.items.forEach(function (it) { t += it.name + '\n  ' + num(it.qty) + ' ' + it.unit + ' x ' + rp(it.price) + ' = ' + rp(it.sub) + '\n'; });
  t += '\nSubtotal: ' + rp(s.subtotal) + (s.disc + nz(s.promoDisc) ? '\nDiskon: -' + rp(s.disc + nz(s.promoDisc)) : '') + (s.tax ? '\n' + st.taxName + ': ' + rp(s.tax) : '') + '\n*TOTAL: ' + rp(s.total - nz(s.ongTempo)) + '*\n';
  if (s.extra) t += (s.extra.ongkir ? 'Ongkir: ' + rp(s.extra.ongkir) + '\n' : '') + (s.extra.tunai ? 'Uang tunai diterima: ' + rp(s.extra.tunai) + '\n' : '') + '*TOTAL BAYAR: ' + rp(s.total - nz(s.ongTempo) + nz(s.extra.ongkir) + nz(s.extra.tunai)) + '*\n';
  salePaysShown(s).forEach(function (x) { t += x.m.toUpperCase() + ': ' + rp(x.amt) + '\n'; });
  if (s.due > 0) t += '*Sisa tempo: ' + rp(s.due) + '* (jatuh tempo ' + fdate(s.dueDate) + ')\n';
  return t + '\n' + st.receiptFooter;
}
function printHTML(h) { $('printArea').innerHTML = h; setTimeout(function () { window.print(); }, 50); }
function showReceipt(s) {
  var c = DB.get('customers', s.custId);
  modal('Transaksi tersimpan ✔', '<div style="display:flex;justify-content:center;background:#f4f4f4;padding:10px;border-radius:8px">' + receiptHTML(s) + '</div>' +
    '<div class="row end" style="margin-top:12px"><button class="btn o" data-act="rcPrint" data-id="' + s.id + '">🖨 Cetak</button><button class="btn o" data-act="rcCopy" data-id="' + s.id + '">📋 Salin</button>' +
    '<a class="btn g" target="_blank" rel="noopener" href="' + esc(waLink(c ? c.wa : '', receiptText(s))) + '">Kirim WhatsApp</a><button class="btn a" data-act="closeModal">Transaksi baru</button></div>');
  if (S().autoPrint) printHTML(receiptHTML(s));
}
ACT.rcPrint = function (el) { printHTML(receiptHTML(DB.get('sales', el.dataset.id))); };

/* ---------- riwayat & detail ---------- */
function posHistory(q) {
  var pr = period(Object.assign({ p: 'today' }, q)), s = (q.s || '').toLowerCase();
  var inP = DB.all('sales').filter(function (x) { return inPeriod(x.date, pr); });
  var sh = q.sh ? DB.get('shifts', q.sh) : null;
  var list = sortBy(inP.filter(function (x) { return (!q.ch || x.channel === q.ch) && (!q.k || (x.by || '') === q.k) && (!sh || (x.date >= sh.date && x.date <= (sh.closeAt || Date.now()))) && (!s || (x.no + ' ' + (x.custName || '')).toLowerCase().indexOf(s) >= 0) && (!q.m || (q.m === 'tempo' ? nz(x.due) > 0 : (x.pays || []).some(function (p) { return p.m === q.m && nz(p.amt) > 0 && (!q.a || p.acc === q.a); }))); }), function (x) { return x.date; }, true);
  var h = periodBar('pos', Object.assign({ p: 'today' }, q));
  var ks = {}; inP.forEach(function (x) { if (x.by) ks[x.by] = x.byName || x.by; });
  var shs = sortBy(DB.all('shifts').filter(function (z) { return !z.void && z.date <= pr.to && (z.closeAt || Date.now()) >= pr.from; }), function (z) { return z.date; }, true);
  if (sh && !shs.some(function (z) { return z.id === sh.id; })) shs.unshift(sh);
  h += '<div class="card row"><label class="f" style="flex:1;min-width:150px"><span>Kasir</span><select data-ch="posHF" data-k="k">' + opt([{ v: '', l: 'Semua kasir' }].concat(Object.keys(ks).map(function (k) { return { v: k, l: ks[k] }; })), q.k || '') + '</select></label>' +
    '<label class="f" style="flex:2;min-width:200px"><span>Shift</span><select data-ch="posHF" data-k="sh">' + opt([{ v: '', l: 'Semua shift' }].concat(shs.map(function (z) {
      var ac = DB.get('accounts', z.acc); return { v: z.id, l: fdt(z.date) + ' – ' + (z.closeAt ? fdt(z.closeAt) : 'masih buka') + ' · ' + (z.byName || z.by || '') + (z.closeByName && z.closeByName !== z.byName ? ' → ' + z.closeByName : '') + (ac ? ' · ' + ac.name : '') }; })), q.sh || '') + '</select></label>' +
    '<label class="f" style="flex:1;min-width:140px"><span>Metode bayar</span><select data-ch="posHF" data-k="m">' + opt([{ v: '', l: 'Semua' }, { v: 'tunai', l: 'Tunai' }, { v: 'transfer', l: 'Transfer' }, { v: 'qris', l: 'QRIS' }, { v: 'tempo', l: 'Tempo (piutang)' }], q.m || '') + '</select></label>' +
    (q.m === 'transfer' || q.m === 'qris' ? '<label class="f" style="flex:1;min-width:140px"><span>Masuk ke akun</span><select data-ch="posHF" data-k="a">' + opt([{ v: '', l: 'Semua akun' }].concat(accs().map(function (a) { return { v: a.id, l: a.name }; })), q.a || '') + '</select></label>' : '') + '</div>';
  if (q.m && q.m !== 'tempo') { var mt = 0, mc = 0; list.forEach(function (x) { (x.pays || []).forEach(function (p) { if (p.m === q.m && (!q.a || p.acc === q.a)) { mt += nz(p.amt); mc++; } }); }); h += '<div class="alert" style="margin-bottom:10px">Total ' + esc(q.m.toUpperCase()) + (q.a ? ' ke ' + esc(accName(q.a)) : '') + ': <b>' + rp(mt) + '</b> dari ' + list.length + ' transaksi. Cocokkan dengan mutasi/aplikasi merchant.</div>'; }
  h += '<div class="card flat"><div class="tw"><table><tr><th>No / waktu</th><th>Pelanggan</th><th>Kasir</th><th>Sumber</th><th>Bayar</th><th class="num">Total</th><th>Status</th></tr>';
  list.forEach(function (x) {
    h += '<tr class="click" data-act="saleView" data-id="' + x.id + '"><td><b>' + esc(x.no) + '</b><div class="mu">' + fdt(x.date) + '</div></td><td>' + esc(x.custName || 'Umum') + '</td><td>' + esc(x.byName || x.by || '-') + '</td><td>' + esc(x.channel) + '</td><td>' +
      (x.pays || []).map(function (p) { return '<span class="tag">' + p.m + '</span>'; }).join(' ') + '</td><td class="num">' + rp(x.total) + '</td><td>' + saleStatus(x) + '</td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Belum ada transaksi')) + '</div></div><div class="mu">' + list.length + ' transaksi · ' + rp(sum(list.filter(function (x) { return x.status !== 'batal'; }), function (x) { return x.total; })) + '</div>';
}
// pengingat: laci belum dibuka (belum Mulai shift)
function posShiftBanner() {
  var dr = accs().filter(function (a) { return a.type === 'laci'; }); if (!dr.length) return '';
  var open = DB.all('shifts').filter(function (s) { return !s.closed; });
  if (open.length) { var o = open[0];
    if (o.by && ME.email && o.by !== ME.email && o.strict && !isBoss()) return '<div class="card" style="border-left:4px solid var(--bad,#c0392b);padding:8px 12px;font-size:13px">⛔ Shift yang berjalan milik <b>' + esc(o.byName || o.by) + '</b>. Anda belum bisa membuat transaksi. Minta ' + esc(o.byName || o.by) + ' menekan <b>Laporan &amp; ganti shift</b>, lalu tekan Mulai shift dengan akun Anda.</div>';
    if (o.by && ME.email && o.by !== ME.email) return '<div class="card" style="border-left:4px solid var(--gold);padding:8px 12px;font-size:13px">⚠️ Shift yang berjalan atas nama <b>' + esc(o.byName || o.by) + '</b> (sejak ' + fdt(o.date) + '). Transaksi Anda tetap tercatat atas nama <b>' + esc(ME.name || ME.email) + '</b>, tapi uangnya masuk ke laporan laci shift ' + esc(o.byName || o.by) + '.' + (isBoss() ? '' : ' Kalau sekarang giliran Anda, minta ' + esc(o.byName || o.by) + ' menekan <b>Laporan &amp; ganti shift</b> dulu.') + '</div>';
    return '<div class="mu" style="font-size:13px;margin:-4px 0 8px">🟢 Shift berjalan: <b>' + esc(o.byName || o.by || '') + '</b> sejak ' + fdt(o.date) + '</div>'; }
  return '<div class="card" style="border-left:4px solid var(--gold);padding:10px 14px"><div class="row"><span style="flex:1">⚠️ <b>Laci belum dibuka.</b> Mulai shift dulu: hitung uang modal di laci, lalu isi jumlahnya.</span>' +
    '<button class="btn g" data-act="shOpen" data-acc="' + dr[0].id + '">Mulai shift</button></div></div>';
}
ACT.posHF = function (el) { var o = {}; o[el.dataset.k] = el.value; go(link('pos', Object.assign({}, CUR.q, o))); };
function saleStatus(x) {
  if (x.status === 'batal') return '<span class="tag bad">Batal</span>';
  var t = x.due > 0 ? '<span class="tag warn">Tempo ' + rp(x.due) + '</span>' : '<span class="tag ok">Lunas</span>';
  if (x.returned) t += ' <span class="tag">Retur</span>';
  if (x.hist) t += ' <span class="tag">data lama</span>';
  return t;
}
/* pesan pengingat utang gabungan untuk satu pelanggan (semua nota yang belum lunas) */
function arReminderText(custId) {
  var c = DB.get('customers', custId) || {}, list = sortBy(L.receivables().filter(function (x) { return x.custId === custId; }), function (x) { return x.date; }), st = S();
  var t = 'Assalamualaikum ' + (c.name || '') + ',\n\nKami dari ' + (st.storeName || 'toko') + ' ingin mengingatkan tagihan yang belum lunas:\n';
  list.forEach(function (x) {
    t += '\n• ' + x.no + ' (' + fdate(x.date) + ')' + (x.dueDate ? ', jatuh tempo ' + fdate(x.dueDate) : '') + '\n  ' + x.items.map(function (it) { return it.name + ' ' + num(it.qty) + ' ' + it.unit; }).join(', ') + '\n  Sisa: ' + rp(x.due);
  });
  t += '\n\n*Total: ' + rp(sum(list, function (x) { return x.due; })) + '*';
  var banks = accs().filter(function (a) { return a.type === 'bank' && a.no; });
  if (banks.length) t += '\n\nPembayaran bisa transfer ke:\n' + banks.map(function (a) { return a.name + ' ' + a.no; }).join('\n');
  return t + '\n\nTerima kasih 🙏';
}
function arWaBtn(custId, label) {
  var c = DB.get('customers', custId);
  if (!c) return '';
  if (!c.wa) return '<button class="btn o sm" data-act="custEdit" data-id="' + c.id + '" title="Nomor WhatsApp belum diisi">+ Isi nomor WA</button>';
  return '<a class="btn g sm" target="_blank" rel="noopener" data-wacust="' + c.id + '" href="' + esc(waLink(c.wa, arReminderText(c.id))) + '">💬 ' + (label || 'Ingatkan via WA') + '</a>';
}
document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-wacust]'); if (a) DB.upd('customers', a.dataset.wacust, { remindedAt: Date.now() }); });
function posReceivables() {
  var list = L.receivables(), now = Date.now(), groups = {};
  list.forEach(function (x) { var k = x.custId || '_'; (groups[k] = groups[k] || []).push(x); });
  var keys = sortBy(Object.keys(groups), function (k) { return Math.min.apply(null, groups[k].map(function (x) { return x.dueDate || now; })); });
  var h = '<div class="card row"><span class="mu">Tombol <b>Ingatkan via WA</b> membuka WhatsApp ke nomor pelanggan dengan rincian semua nota yang belum lunas. Nomor diambil dari data pelanggan.</span></div>';
  keys.forEach(function (k) {
    var g = sortBy(groups[k], function (x) { return x.date; }), c = DB.get('customers', k), tot = sum(g, function (x) { return x.due; }), late = g.some(function (x) { return x.dueDate && x.dueDate < now; });
    h += '<div class="card"><div class="row"><div style="flex:1"><b>' + esc(c ? c.name : g[0].custName || 'Tanpa nama') + '</b> ' + (late ? '<span class="tag bad">lewat jatuh tempo</span>' : '') +
      '<div class="mu">' + esc(c && c.wa ? c.wa : 'nomor WA belum ada') + (c && c.remindedAt ? ' · terakhir diingatkan ' + fdt(c.remindedAt) : '') + '</div></div><b style="font-size:18px">' + rp(tot) + '</b>' + arWaBtn(k) + '</div>' +
      (c ? '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn sm" data-act="arPayAll" data-id="' + c.id + '">💰 Terima bayar sekaligus</button><button class="btn o sm" data-act="arStmt" data-id="' + c.id + '">📄 Laporan piutang</button>' + (isBoss() ? '<button class="btn o sm bad" data-act="arWo" data-id="' + c.id + '">🚫 Tak tertagih</button>' : '') + '</div>' : '') +
      '<div class="tw"><table style="margin-top:8px"><tr><th>No</th><th>Tanggal</th><th>Jatuh tempo</th><th class="num">Total</th><th class="num">Sisa</th><th></th></tr>' + g.map(function (x) {
        var l = x.dueDate && x.dueDate < now;
        return '<tr><td><a href="#" data-act="saleView" data-id="' + x.id + '">' + esc(x.no) + '</a></td><td>' + fdate(x.date) + '</td><td class="' + (l ? 'bad' : '') + '">' + fdate(x.dueDate) + (l ? ' (lewat)' : '') + '</td><td class="num">' + rp(x.total) + '</td><td class="num"><b>' + rp(x.due) + '</b></td><td><button class="btn sm" data-act="arPay" data-id="' + x.id + '">Terima bayar</button></td></tr>';
      }).join('') + '</table></div></div>';
  });
  if (!keys.length) h += '<div class="card">' + empty('Tidak ada piutang') + '</div>';
  return h + '<div class="mu">Total piutang: <b>' + rp(sum(list, function (x) { return x.due; })) + '</b></div><div class="card flat" style="margin-top:12px"><h3>Riwayat pembayaran piutang</h3>' + arPayHist('', 30) + '</div>' + arWoList();
}
ACT.saleView = function (el) { saleDetail(el.dataset.id); };
ACT.histItemDel = function (el) {
  var s = DB.get('sales', el.dataset.id), it = s && s.items[+el.dataset.i]; if (!it) return;
  modal('Hapus barang dari nota lama', '<p>Hapus <b>' + esc(it.name) + ' ' + num(it.qty) + ' ' + esc(it.unit) + '</b> (' + rp(it.sub) + ') dari nota ' + esc(s.no) + '?</p><p class="mu">Ini nota data lama (impor), jadi stok dan saldo memang tidak pernah berubah. Yang berubah: total nota, omzet, dan laba di laporan' + (s.due > 0 ? ', serta piutang pelanggan' : '') + '.</p>' +
    fld('Alasan', '<input id="hidW" placeholder="misal: salah ketik di file">') + '<div class="row end"><button class="btn r" id="hidGo">Hapus barang</button></div>');
  $('hidGo').onclick = function () {
    try { L.histItemDel(s.id, +el.dataset.i, $('hidW').value.trim()).then(function () { closeModal(); toast('Barang dihapus dari nota'); saleDetail(s.id); }); } catch (e) { toast(e.message, true); }
  };
};
// ubah barang pada transaksi: muat nota ke keranjang; saat disimpan nota lama dibatalkan & diganti nota baru (stok/kas tetap benar)
function saleEditable(s) {
  if (!s || s.status === 'batal' || nz(s.returned) > 0) return false;
  if (isBoss()) return true;
  if (s.hist || s.by !== ME.email) return false; // karyawan: hanya nota sendiri di shift yang masih buka
  var o = DB.all('shifts').filter(function (x) { return !x.closed && !x.void; })[0];
  return !!(o && o.by === ME.email && s.date >= o.date);
}
ACT.saleEdit = function (el) {
  var s = DB.get('sales', el.dataset.id); if (!saleEditable(s)) return toast('Nota ini tidak bisa diubah', true);
  function load() {
    if (POS.cart.length) posHoldNow('');
    var items = s.items.filter(function (it) { return prod(it.pid); }).map(function (it) { return { pid: it.pid, unit: it.unit, qty: it.qty, price: it.price, disc: nz(it.disc), manual: true }; });
    var ex = s.extra ? Object.assign({}, s.extra) : null; if (ex) delete ex.src;
    var today = dk(s.date) === dk(Date.now()), d = new Date(s.date), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    posReset();
    Object.assign(POS, { cart: items, custId: s.custId || '', refId: s.refId || '', channel: s.channel || POS.channel, tier: s.tier || 'retail', disc: nz(s.disc), promo: s.promo || '', note: s.note || '',
      pays: salePaysShown(s).map(function (x) { return { m: x.m, acc: x.acc, amt: x.amt }; }), extra: ex,
      back: isBoss() && (s.hist || !today) ? { date: dk(s.date), time: hm, hist: !!s.hist } : null, edit: { id: s.id, no: s.no, date: isBoss() && (s.hist || !today) ? s.date : 0 } });
    posSave(); closeModal(); go(link('pos', { tab: 'kasir' })); setTimeout(function () { posCart(); toast('Nota ' + s.no + ' dimuat ke keranjang. Ubah barangnya, lalu bayar.'); }, 50);
  }
  confirmBox('Ubah barang pada nota <b>' + esc(s.no) + '</b>?<br><span class="mu">Barangnya dimuat ke keranjang kasir. Setelah Anda ubah dan simpan, nota lama dibatalkan otomatis (stok & uang dikembalikan) dan diganti nota baru. Kalau tidak jadi, tekan "Batal ubah" di keranjang: nota lama tidak berubah.</span>' + (POS.cart.length ? '<br><b>Keranjang sekarang akan ditunda dulu.</b>' : ''), 'Ubah', load);
};
ACT.posEditCancel = function () { confirmBox('Batal mengubah nota ' + esc(POS.edit.no) + '? Keranjang dikosongkan, nota lama tidak berubah.', 'Batal ubah', function () { posReset(); posCart(); }); };
var SPE = null;
ACT.salePayEdit = function (el) {
  var s = DB.get('sales', el.dataset.id), e = L.salePayEditable(s); if (e) return toast(e, true);
  SPE = { s: s, rows: s.pays.map(function (x) { return { m: x.m, acc: x.acc, amt: x.amt }; }) };
  var sh = L.saleShift(s);
  modal('Ubah pembayaran ' + esc(s.no), '<p>Total dibayar: <b>' + rp(sum(s.pays, function (x) { return x.amt; })) + '</b>. Ubah metode, akun, atau pembagiannya. Barang, harga, dan stok tidak berubah.</p><div id="speRows"></div>' +
    '<button class="btn o sm" data-act="speAdd">+ Metode</button><p id="speSum" class="mu"></p>' + fld('Alasan', '<input id="speWhy" placeholder="misal: salah pilih, sebenarnya QRIS semua">') +
    (sh && sh.closed ? '<div class="alert">Shift nota ini sudah ditutup (' + fdt(sh.closeAt) + '). Kalau uang tunai berubah, saldo laci sekarang ikut berubah, jadi cek lagi laci di shift berikutnya.</div>' : '') +
    '<div class="row end"><button class="btn" id="speGo">Simpan perubahan</button></div>');
  speDraw();
  $('speGo').onclick = function () {
    var w = $('speWhy').value.trim(); if (!w) return toast('Isi alasannya', true);
    try { L.salePayEdit(s.id, SPE.rows, w).then(function () { closeModal(); toast('Pembayaran diubah'); saleDetail(s.id); }); } catch (er) { toast(er.message, true); }
  };
};
function speDraw() {
  var al = accs().map(function (a) { return { v: a.id, l: a.name }; });
  $('speRows').innerHTML = SPE.rows.map(function (x, i) { return '<div class="fr"><select data-ch="speRow" data-i="' + i + '" data-k="m">' + opt(PAY_METHODS, x.m) + '</select><select data-ch="speRow" data-i="' + i + '" data-k="acc">' + opt(al, x.acc) + '</select><input type="number" step="any" inputmode="numeric" data-ch="speRow" data-i="' + i + '" data-k="amt" value="' + x.amt + '">' + (SPE.rows.length > 1 ? '<button class="icon" data-act="speDel" data-i="' + i + '">✕</button>' : '') + '</div>'; }).join('');
  var t = sum(SPE.rows, function (x) { return nz(x.amt); }), need = sum(SPE.s.pays, function (x) { return x.amt; }), d = r2(need - t);
  $('speSum').innerHTML = 'Jumlah: <b>' + rp(t) + '</b>' + (Math.abs(d) > 0.5 ? ' · <span class="bad">' + (d > 0 ? 'kurang ' : 'lebih ') + rp(Math.abs(d)) + '</span>' : ' ✅');
}
ACT.speRow = function (el) {
  var x = SPE.rows[+el.dataset.i], k = el.dataset.k;
  if (k === 'amt') x.amt = nz(el.value); else x[k] = el.value;
  if (k === 'm') x.acc = accFor(x.m) || x.acc;
  speDraw();
};
ACT.speAdd = function () {
  var t = sum(SPE.rows, function (x) { return nz(x.amt); }), need = sum(SPE.s.pays, function (x) { return x.amt; });
  SPE.rows.push({ m: 'qris', acc: accFor('qris'), amt: Math.max(0, r2(need - t)) }); speDraw();
};
ACT.speDel = function (el) { SPE.rows.splice(+el.dataset.i, 1); speDraw(); };
function saleDetail(id) {
  var s = DB.get('sales', id); if (!s) return toast('Transaksi tidak ditemukan (mungkin di luar rentang data yang dimuat)', true);
  var cost = canCost(), boss = isBoss();
  var h = '<div class="row"><div><b>' + esc(s.no) + '</b> ' + saleStatus(s) + '<div class="mu">' + fdt(s.date) + ' · ' + esc(s.channel) + ' · ' + esc(s.custName || 'Umum') + (s.refName ? ' · via ' + esc(s.refName) : '') + ' · kasir ' + esc(s.byName || s.by) + '</div></div></div>';
  var canDel = boss && s.hist && s.status !== 'batal' && s.items.length > 1;
  h += '<div class="tw"><table style="margin-top:8px"><tr><th>Barang</th><th class="num">Jumlah</th><th class="num">Harga</th><th class="num">Subtotal</th>' + (cost ? '<th class="num">HPP</th>' : '') + (canDel ? '<th></th>' : '') + '</tr>';
  s.items.forEach(function (it, ii) { h += '<tr><td>' + esc(it.name) + '</td><td class="num">' + num(it.qty) + ' ' + esc(it.unit) + '</td><td class="num">' + rp(it.price) + (it.disc ? '<div class="mu">-' + rp(it.disc) + '</div>' : '') + '</td><td class="num">' + rp(it.sub) + '</td>' + (cost ? '<td class="num">' + rp(it.cost) + '</td>' : '') + (canDel ? '<td><button class="icon" title="Hapus barang ini" data-act="histItemDel" data-id="' + s.id + '" data-i="' + ii + '">🗑</button></td>' : '') + '</tr>'; });
  h += '</table></div><table><tr><td>Total' + (s.ongTempo ? ' (termasuk ongkir ' + rp(s.ongTempo) + ')' : '') + '</td><td class="num"><b>' + rp(s.total) + '</b></td></tr>' + (cost ? '<tr><td>Laba kotor</td><td class="num">' + rp(s.profit) + '</td></tr>' : '') +
    (s.commission ? '<tr><td>Komisi ' + esc(s.refName) + '</td><td class="num">' + rp(s.commission) + '</td></tr>' : '') +
    (s.extra ? (s.extra.ongkir ? '<tr><td>Ongkir (' + (s.extra.ongkirMode === 'toko' ? (s.ongTempo ? 'pemasukan toko, ikut tagihan tempo' : 'pemasukan toko') : 'dibayar tunai ke kurir dari laci') + ')' + (s.extra.ongkirNote ? ' · ' + esc(s.extra.ongkirNote) : '') + '</td><td class="num">' + rp(s.extra.ongkir) + '</td></tr>' : '') +
      (s.extra.tunai ? '<tr><td>Uang tunai diberikan ke pelanggan dari laci</td><td class="num">' + rp(s.extra.tunai) + '</td></tr>' : '') : '') +
    salePaysShown(s).map(function (p) { return '<tr><td>' + p.m.toUpperCase() + ' → ' + esc(accName(p.acc)) + '</td><td class="num">' + rp(p.amt) + '</td></tr>'; }).join('') +
    DB.all('cash').filter(function (c) { return c.ref === s.id && c.kind === 'piutang' && !c.void; }).sort(function (a, b) { return a.date - b.date; }).map(function (c) { return '<tr><td>Pelunasan piutang ' + fdt(c.date) + ' → ' + esc(accName(c.acc)) + (c.payGrp ? ' <a href="#" data-act="arGrp" data-g="' + c.payGrp + '" class="mu">(bayar sekaligus)</a>' : '') + '</td><td class="num ok">' + rp(c.amt) + '</td></tr>'; }).join('') +
    (s.due > 0 ? '<tr><td class="warn">Sisa piutang (jatuh tempo ' + fdate(s.dueDate) + ')</td><td class="num warn">' + rp(s.due) + '</td></tr>' : '') +
    (s.returned ? '<tr><td>Diretur</td><td class="num">' + rp(s.returned) + '</td></tr>' : '') + '</table>';
  if ((s.itemDels || []).length) h += '<div class="alert">🗑 Barang yang dihapus dari nota ini:' + s.itemDels.map(function (x) { return '<div class="mu">' + fdt(x.at) + ' oleh ' + esc(x.by) + ': ' + esc(x.name) + ' ' + num(x.qty) + ' ' + esc(x.unit) + ' (' + rp(x.sub) + ')' + (x.why ? ' · ' + esc(x.why) : '') + '</div>'; }).join('') + '</div>';
  if (s.hist) h += '<div class="alert">📅 Data lama: dicatat untuk laporan saja. Stok dan saldo tidak berubah saat dicatat. Pembayaran piutangnya mulai sekarang tetap masuk ke saldo.</div>';
  if (s.status === 'batal') h += '<div class="alert bad">Dibatalkan ' + fdt(s.cancelAt) + ' oleh ' + esc(s.cancelBy) + (s.cancelWhy ? ': ' + esc(s.cancelWhy) : '') + '</div>';
  if (s.note) h += '<p class="mu">Catatan: ' + esc(s.note) + '</p>';
  if (s.replacedBy) h += '<div class="alert">✏️ Nota ini diubah dan diganti dengan <a href="#" data-act="saleView" data-id="' + s.replacedBy + '"><b>' + esc(s.replacedNo || '') + '</b></a>.</div>';
  if (s.editOf) h += '<div class="alert">✏️ Nota ini hasil perubahan dari <a href="#" data-act="saleView" data-id="' + s.editOf + '"><b>' + esc(s.editOfNo || '') + '</b></a> (nota lama dibatalkan).</div>';
  if ((s.payEdits || []).length) h += '<div class="alert">✏️ Pembayaran pernah diubah:' + s.payEdits.map(function (x) { return '<div class="mu">' + fdt(x.at) + ' oleh ' + esc(x.by) + ': ' + esc(x.from) + ' → <b>' + esc(x.to) + '</b>' + (x.why ? ' (' + esc(x.why) + ')' : '') + '</div>'; }).join('') + '</div>';
  h += '<div class="row end" style="margin-top:10px"><button class="btn o" data-act="rcPrint" data-id="' + s.id + '">🖨 Cetak</button><button class="btn o" data-act="rcCopy" data-id="' + s.id + '">📋 Salin</button><a class="btn o" target="_blank" rel="noopener" href="' + esc(waLink((DB.get('customers', s.custId) || {}).wa, receiptText(s))) + '">WhatsApp</a>';
  if (s.status !== 'batal') {
    if (s.due > 0) h += '<button class="btn" data-act="arPay" data-id="' + s.id + '">Terima bayar</button>';
    if (!L.salePayEditable(s)) h += '<button class="btn o" data-act="salePayEdit" data-id="' + s.id + '">✏️ Ubah pembayaran</button>';
    if (saleEditable(s)) h += '<button class="btn o" data-act="saleEdit" data-id="' + s.id + '">✏️ Ubah barang</button>';
    if (boss) h += '<button class="btn o" data-act="saleRet" data-id="' + s.id + '">Retur</button>' + (s.returned ? '' : '<button class="btn r" data-act="saleCancel" data-id="' + s.id + '">Batalkan</button>');
  }
  modal('Detail transaksi', h + '</div>', true);
}
ACT.saleCancel = function (el) {
  var s = DB.get('sales', el.dataset.id);
  modal('Batalkan ' + s.no, '<p>Stok dikembalikan, uang yang masuk dikeluarkan lagi dari akunnya, dan transaksi ditandai batal (tetap tercatat).</p>' + fld('Alasan', '<input id="cWhy">') +
    '<div class="row end"><button class="btn r" id="cGo">Batalkan transaksi</button></div>');
  $('cGo').onclick = function () { try { L.cancelSale(s, $('cWhy').value).then(function () { closeModal(); toast('Transaksi dibatalkan'); }); } catch (e) { toast(e.message, true); } };
};
ACT.saleRet = function (el) {
  var s = DB.get('sales', el.dataset.id);
  var h = '<p class="mu">Isi jumlah yang dikembalikan pelanggan (dalam satuan jual).</p><table><tr><th>Barang</th><th class="num">Dibeli</th><th>Retur</th></tr>';
  s.items.forEach(function (it, i) { h += '<tr><td>' + esc(it.name) + '</td><td class="num">' + num(it.qty) + ' ' + esc(it.unit) + '</td><td><input type="number" step="any" min="0" max="' + it.qty + '" class="retQ" data-i="' + i + '" style="width:90px"></td></tr>'; });
  h += '</table>' + fld('Kondisi barang', '<select id="retStock"><option value="1">Bagus, masuk stok lagi</option><option value="0">Rusak, tidak bisa dijual</option></select>') +
    fld('Uang dikembalikan dari akun', '<select id="retAcc">' + opt(accs().map(function (a) { return { v: a.id, l: a.name }; }), accFor('tunai')) + '</select>') + '<p class="mu">Kalau transaksi masih punya piutang, nilai retur memotong piutang dulu.</p>' +
    fld('Alasan', '<input id="retNote">') + '<div class="row end"><button class="btn" id="retGo">Simpan retur</button></div>';
  modal('Retur ' + s.no, h);
  $('retGo').onclick = function () {
    var lines = []; document.querySelectorAll('.retQ').forEach(function (i) { if (nz(i.value) > 0) lines.push({ i: +i.dataset.i, qty: Math.min(nz(i.value), s.items[+i.dataset.i].qty) }); });
    try { L.returnSale(s, lines, { restock: $('retStock').value === '1', acc: $('retAcc').value, note: $('retNote').value }).then(function () { closeModal(); toast('Retur tersimpan'); }); } catch (e) { toast(e.message, true); }
  };
};
ACT.arPay = function (el) {
  var s = DB.get('sales', el.dataset.id);
  modal('Terima pembayaran piutang', '<p><b>' + esc(s.custName) + '</b> · ' + esc(s.no) + '<br>Sisa: <b>' + rp(s.due) + '</b></p>' +
    fld('Jumlah', '<input type="number" step="any" id="arAmt" value="' + s.due + '">') + fld('Masuk ke', '<select id="arAcc">' + opt(accs().map(function (a) { return { v: a.id, l: a.name }; }), accFor('tunai')) + '</select>') +
    '<div class="row end"><button class="btn" id="arGo">Simpan</button></div>');
  $('arGo').onclick = function () { try { L.payReceivable(s, $('arAcc').value, $('arAmt').value).then(function () { closeModal(); toast('Pembayaran diterima'); }); } catch (e) { toast(e.message, true); } };
};

/* ---------- laporan piutang satu pelanggan & bayar sekaligus ---------- */
function arStmtText(custId) {
  var c = DB.get('customers', custId) || {}, st = S(), list = sortBy(L.receivables().filter(function (x) { return x.custId === custId; }), function (x) { return x.date; });
  var tot = sum(list, function (x) { return x.total; }), paid = sum(list, function (x) { return x.total - x.due; }), due = sum(list, function (x) { return x.due; });
  var t = '*LAPORAN PIUTANG*\n' + (st.storeName || 'Toko') + '\nPelanggan: ' + (c.name || '') + '\nPer tanggal: ' + fdate(Date.now()) + '\n';
  list.forEach(function (x, i) { t += '\n' + (i + 1) + '. ' + fdate(x.date) + ' · ' + x.no + '\n   ' + x.items.map(function (it) { return it.name + ' ' + num(it.qty) + ' ' + it.unit; }).join(', ') + '\n   Total ' + rp(x.total) + (x.total - x.due > 0.5 ? ' · dibayar ' + rp(x.total - x.due) : '') + ' · *sisa ' + rp(x.due) + '*'; });
  t += '\n\nJumlah nota: ' + list.length + '\nTotal belanja: ' + rp(tot) + (paid > 0.5 ? '\nSudah dibayar: ' + rp(paid) : '') + '\n*TOTAL PIUTANG: ' + rp(due) + '*';
  var banks = accs().filter(function (a) { return a.type === 'bank' && a.no; });
  if (banks.length) t += '\n\nPembayaran bisa transfer ke:\n' + banks.map(function (a) { return a.name + ' ' + a.no; }).join('\n');
  return t + '\n\nTerima kasih 🙏';
}
ACT.arStmt = function (el) {
  var c = DB.get('customers', el.dataset.id), list = sortBy(L.receivables().filter(function (x) { return x.custId === c.id; }), function (x) { return x.date; }), txt = arStmtText(c.id);
  var h = '<div class="tw"><table class="stack"><tr><th>Tanggal</th><th>No</th><th>Barang</th><th class="num">Total</th><th class="num">Sisa</th></tr>' + list.map(function (x) { return '<tr><td class="stH">' + fdate(x.date) + '</td><td data-l="No">' + esc(x.no) + '</td><td data-l="Barang" class="mu">' + esc(x.items.map(function (it) { return it.name + ' ' + num(it.qty) + ' ' + it.unit; }).join(', ')) + '</td><td class="num" data-l="Total">' + rp(x.total) + '</td><td class="num" data-l="Sisa"><b>' + rp(x.due) + '</b></td></tr>'; }).join('') +
    '<tr style="font-weight:700"><td colspan="3">TOTAL (' + list.length + ' nota)</td><td class="num">' + rp(sum(list, function (x) { return x.total; })) + '</td><td class="num bad">' + rp(sum(list, function (x) { return x.due; })) + '</td></tr></table></div>' +
    '<div class="row end" style="gap:6px;flex-wrap:wrap;margin-top:10px"><button class="btn o" id="asCopy">📋 Salin teks</button>' + (c.wa ? '<a class="btn g" target="_blank" rel="noopener" data-wacust="' + c.id + '" href="' + esc(waLink(c.wa, txt)) + '">💬 Kirim ke ' + esc(c.name) + '</a>' : '') + '<button class="btn o" id="asWa">Bagikan…</button><button class="btn" data-act="arPayAll" data-id="' + c.id + '">💰 Terima bayar</button></div>';
  modal('Laporan piutang · ' + esc(c.name), h);
  $('asCopy').onclick = function () { navigator.clipboard.writeText(txt).then(function () { toast('Teks laporan disalin'); }); };
  $('asWa').onclick = function () { waShare(txt); };
};
ACT.arPayAll = function (el) {
  var c = DB.get('customers', el.dataset.id), list = sortBy(L.receivables().filter(function (x) { return x.custId === c.id; }), function (x) { return x.date; }), tot = r2(sum(list, function (x) { return x.due; }));
  modal('Terima bayar · ' + esc(c.name), '<p>Total piutang <b>' + rp(tot) + '</b> dari ' + list.length + ' nota. Pembayaran dipakai untuk melunasi <b>nota terlama dulu</b>.</p><div class="fr">' +
    fld('Jumlah dibayar', '<input type="number" step="any" id="apA" value="' + tot + '">') + fld('Masuk ke', '<select id="apC">' + opt(accs().map(function (a) { return { v: a.id, l: a.name }; }), accFor('transfer')) + '</select>') + '</div>' +
    fld('Keterangan (opsional)', '<input id="apN" placeholder="misal: transfer 29/12">') + '<div id="apP" class="tw"></div>' +
    '<div class="row end"><button class="btn" id="apGo">Simpan</button></div>');
  var prev = function () {
    var left = r2(nz($('apA').value));
    $('apP').innerHTML = '<table class="stack" style="font-size:13px"><tr><th>Nota</th><th class="num">Sisa</th><th class="num">Dibayar</th><th class="num">Sisa baru</th></tr>' + list.map(function (x) { var k = Math.max(0, Math.min(left, x.due)); left = r2(left - k); return '<tr><td class="stH">' + esc(x.no) + ' <span class="mu">' + fdate(x.date) + '</span></td><td class="num" data-l="Sisa">' + rp(x.due) + '</td><td class="num ok" data-l="Dibayar">' + (k ? rp(k) : '-') + '</td><td class="num" data-l="Sisa baru">' + (x.due - k > 0.5 ? rp(x.due - k) : 'Lunas ✓') + '</td></tr>'; }).join('') + '</table>' + (left > 0.5 ? '<p class="bad">Melebihi total piutang ' + rp(left) + '</p>' : '');
  };
  $('apA').oninput = prev; prev();
  $('apGo').onclick = function () { var b = this; b.disabled = true; try { L.payReceivablesCust(c.id, $('apC').value, $('apA').value, $('apN').value.trim()).then(function () { closeModal(); toast('Pembayaran diterima'); rerender(); }).catch(function (e) { b.disabled = false; toast(e.message, true); }); } catch (e) { b.disabled = false; toast(e.message, true); } };
};

/* ---------- riwayat pembayaran piutang (dikelompokkan per transaksi pembayaran) ---------- */
function arPayGroups(custId) {
  var g = {}, out = [];
  DB.all('cash').filter(function (c) { return c.kind === 'piutang' && !c.void && c.amt > 0; }).forEach(function (c) {
    var s = DB.get('sales', c.ref); if (custId && (!s || s.custId !== custId)) return;
    var k = c.payGrp || c.id, x = g[k]; if (!x) { x = g[k] = { id: k, date: c.date, acc: c.acc, amt: 0, rows: [], cust: s ? s.custName : '' }; out.push(x); }
    x.amt = r2(x.amt + c.amt); x.rows.push({ c: c, s: s });
  });
  return sortBy(out, function (x) { return x.date; }, true);
}
function arPayHist(custId, limit) {
  var gs = arPayGroups(custId).slice(0, limit || 30);
  if (!gs.length) return '<p class="mu">Belum ada pembayaran piutang.</p>';
  return '<div class="tw"><table class="stack"><tr><th>Tanggal</th>' + (custId ? '' : '<th>Pelanggan</th>') + '<th>Masuk ke</th><th class="num">Nota</th><th class="num">Jumlah</th><th></th></tr>' + gs.map(function (x) {
    return '<tr><td class="stH">' + fdt(x.date) + '</td>' + (custId ? '' : '<td data-l="Pelanggan">' + esc(x.cust) + '</td>') + '<td data-l="Masuk ke">' + esc(accName(x.acc)) + '</td><td class="num" data-l="Nota">' + x.rows.length + '</td><td class="num ok" data-l="Jumlah"><b>' + rp(x.amt) + '</b></td><td><button class="btn o sm" data-act="arGrp" data-g="' + x.id + '">Rincian</button></td></tr>';
  }).join('') + '</table></div>';
}
function arGrpText(x) {
  var st = S(), t = '*BUKTI PEMBAYARAN*\n' + (st.storeName || 'Toko') + '\nPelanggan: ' + x.cust + '\nTanggal: ' + fdt(x.date) + '\nMasuk ke: ' + accName(x.acc) + '\n';
  x.rows.forEach(function (r, i) { t += '\n' + (i + 1) + '. ' + (r.s ? r.s.no + ' (' + fdate(r.s.date) + ')' : '') + ' · ' + rp(r.c.amt) + (r.s && r.s.due > 0.5 ? ' · sisa ' + rp(r.s.due) : ' · LUNAS'); });
  var rest = x.rows[0] && x.rows[0].s ? sum(L.receivables().filter(function (s) { return s.custId === x.rows[0].s.custId; }), function (s) { return s.due; }) : 0;
  return t + '\n\n*Total dibayar: ' + rp(x.amt) + '*' + '\nSisa piutang saat ini: ' + rp(rest) + '\n\nTerima kasih 🙏';
}
ACT.arGrp = function (el) {
  var x = arPayGroups().filter(function (g) { return g.id === el.dataset.g; })[0]; if (!x) return;
  var c = x.rows[0] && x.rows[0].s ? DB.get('customers', x.rows[0].s.custId) : null, txt = arGrpText(x);
  modal('Pembayaran ' + esc(x.cust) + ' · ' + fdt(x.date), '<p>Masuk ke <b>' + esc(accName(x.acc)) + '</b> · ' + x.rows.length + ' nota · total <b>' + rp(x.amt) + '</b></p>' +
    '<div class="tw"><table class="stack"><tr><th>Nota</th><th>Tanggal nota</th><th class="num">Dibayar</th><th class="num">Sisa nota</th></tr>' + x.rows.map(function (r) { return '<tr><td class="stH">' + (r.s ? '<a href="#" data-act="saleView" data-id="' + r.s.id + '">' + esc(r.s.no) + '</a>' : '-') + '</td><td data-l="Tanggal nota">' + (r.s ? fdate(r.s.date) : '') + '</td><td class="num ok" data-l="Dibayar">' + rp(r.c.amt) + '</td><td class="num" data-l="Sisa nota">' + (r.s && r.s.due > 0.5 ? rp(r.s.due) : 'Lunas ✓') + '</td></tr>'; }).join('') + '</table></div>' +
    '<div class="row end" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn o" id="agCopy">📋 Salin bukti</button>' + (c && c.wa ? '<a class="btn g" target="_blank" rel="noopener" href="' + esc(waLink(c.wa, txt)) + '">💬 Kirim bukti ke ' + esc(c.name) + '</a>' : '') + '<button class="btn o" id="agSh">Bagikan…</button></div>');
  $('agCopy').onclick = function () { navigator.clipboard.writeText(txt).then(function () { toast('Bukti disalin'); }); };
  $('agSh').onclick = function () { waShare(txt); };
};

/* ---------- piutang tak tertagih ---------- */
function arWoList() {
  var l = sortBy(DB.all('sales').filter(function (s) { return nz(s.woAmt) > 0; }), function (s) { return s.woAt; }, true); if (!l.length) return '';
  return '<div class="card flat" style="margin-top:12px"><h3>🚫 Piutang tak tertagih (dihapus)</h3><div class="tw"><table class="stack"><tr><th>Pelanggan</th><th>Nota</th><th>Dihapus</th><th class="num">Sisa dihapus</th><th class="num">Dicatat rugi</th><th></th></tr>' + l.map(function (s) {
    return '<tr><td class="stH"><b>' + esc(s.custName || '-') + '</b><div class="mu">' + esc(s.woWhy || '') + '</div></td><td data-l="Nota"><a href="#" data-act="saleView" data-id="' + s.id + '">' + esc(s.no) + '</a> <span class="mu">' + fdate(s.date) + '</span></td><td data-l="Dihapus">' + fdate(s.woAt) + '</td><td class="num" data-l="Sisa dihapus">' + rp(s.woAmt) + '</td><td class="num bad" data-l="Dicatat rugi">' + rp(s.woLoss) + '</td><td>' + (isBoss() ? '<button class="btn o sm" data-act="arWoBack" data-id="' + s.id + '">Pulihkan</button>' : '') + '</td></tr>';
  }).join('') + '</table></div><p class="mu" style="font-size:12px"><b>Pulihkan</b> kalau pelanggannya ternyata membayar: piutang kembali muncul, lalu terima pembayarannya seperti biasa.</p></div>';
}
ACT.arWo = function (el) {
  var c = DB.get('customers', el.dataset.id), list = sortBy(L.receivables().filter(function (x) { return x.custId === c.id; }), function (x) { return x.date; }), cb = S().arCashBasis !== false;
  modal('Piutang tak tertagih · ' + esc(c.name), '<p>Untuk pelanggan yang <b>tidak akan membayar</b> (kabur, tidak bisa dihubungi). Sisa piutang dihapus dari daftar dan kerugiannya dicatat.</p>' +
    '<div class="tw" style="max-height:40vh;overflow:auto"><table class="stack"><tr><th><input type="checkbox" id="woAll" checked></th><th>Nota</th><th class="num">Sisa</th><th class="num">Rugi</th></tr>' + list.map(function (s) { var l = cb ? nz(s.hpp) * s.due / Math.max(1, nz(s.total)) : s.due; return '<tr><td><input type="checkbox" class="woC" value="' + s.id + '" checked></td><td class="stH">' + esc(s.no) + ' <span class="mu">' + fdate(s.date) + '</span></td><td class="num" data-l="Sisa">' + rp(s.due) + '</td><td class="num bad" data-l="Rugi">' + rp(l) + '</td></tr>'; }).join('') + '</table></div>' +
    '<div class="alert" style="margin:8px 0;font-size:13px">' + (cb ? 'Penjualan tempo dihitung saat dibayar, jadi omzet nota ini memang belum pernah masuk laporan. Yang dicatat rugi hanya <b>modal barangnya</b> (barang sudah keluar, uang tidak kembali).' : 'Sisa piutang dicatat sebagai rugi.') + ' Masuk ke pengeluaran kategori <b>Piutang tak tertagih</b> hari ini. Saldo kas/rekening tidak berubah.</div>' +
    fld('Alasan', '<input id="woW" placeholder="misal: pindah tanpa kabar, nomor tidak aktif">') + '<label class="row" style="gap:6px"><input type="checkbox" id="woNT" checked> Jangan beri tempo lagi untuk pelanggan ini</label>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn r" id="woGo">Hapus piutang</button></div>');
  $('woAll').onchange = function () { var v = this.checked; document.querySelectorAll('.woC').forEach(function (x) { x.checked = v; }); };
  $('woGo').onclick = function () { var ids = [].slice.call(document.querySelectorAll('.woC:checked')).map(function (x) { return x.value; }); try { L.arWriteOff(ids, $('woW').value.trim(), $('woNT').checked).then(function () { closeModal(); toast('Piutang dihapus sebagai tak tertagih'); rerender(); }); } catch (e) { toast(e.message, true); } };
};
ACT.arWoBack = function (el) {
  var s = DB.get('sales', el.dataset.id);
  confirmBox('Pulihkan piutang ' + (s.custName || '') + ' ' + s.no + ' ' + rp(s.woAmt) + '? Piutang muncul lagi dan catatan rugi dibatalkan (hari ini).', 'Pulihkan', function () { try { L.arWriteBack(s.id).then(function () { toast('Piutang dipulihkan'); rerender(); }); } catch (e) { toast(e.message, true); } });
};

ACT.rcCopy = function (el) {
  var s = DB.get('sales', el.dataset.id); if (!s) return;
  var t = receiptText(s), done = function () { toast('Nota disalin, tinggal tempel di WhatsApp'); };
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(done, function () {
    var x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Gagal menyalin', true); } x.remove();
  });
};
