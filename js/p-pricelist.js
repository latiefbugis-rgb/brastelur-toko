/* p-pricelist.js: Kasir → Pricelist. Susun daftar harga (pilih produk, kategori, jenis harga,
   satuan, judul & catatan), lalu kirim ke WhatsApp / salin / cetak. Pengaturan disimpan di perangkat. */
var PL_KEY = 'bt_pricelist';
var PL_DEF = { title: 'Daftar Harga {toko}', sub: '{tanggal}', foot: 'Harga dapat berubah sewaktu-waktu.\nPesan: balas chat ini 🙏', tiers: { retail: 1 }, units: 'jual', cats: {}, pids: {}, mode: 'kategori', emoji: 1, stok: 'jumlah', hideOut: 0 };
var PL_TIERS = [['retail', 'Eceran'], ['grosir', 'Grosir'], ['reseller', 'Reseller']];
function plCfg() { var c = {}; try { c = JSON.parse(localStorage.getItem(PL_KEY) || '{}'); } catch (e) {} return Object.assign({}, PL_DEF, c); }
function plSave(c) { localStorage.setItem(PL_KEY, JSON.stringify(c)); }
function plProducts() {
  return sortBy(DB.all('products').filter(function (p) { return p.active !== false && !noSell(p); }), function (p) { return (p.cat || 'Lainnya') + '|' + p.name; });
}
function plPicked(c) {
  return plProducts().filter(function (p) {
    if (c.mode === 'kategori') { if (Object.keys(c.cats).length && !c.cats[p.cat || 'Lainnya']) return false; }
    else if (!c.pids[p.id]) return false;
    if (c.hideOut && nz(p.stock) <= 0) return false;
    return true;
  });
}
function plText(c) {
  var st = S(), list = plPicked(c), tiers = PL_TIERS.filter(function (t) { return c.tiers[t[0]]; });
  if (!tiers.length) tiers = [PL_TIERS[0]];
  var fill = function (s) { return String(s || '').replace(/\{toko\}/g, st.storeName || '').replace(/\{tanggal\}/g, fdate(Date.now())); };
  var t = (c.title ? '*' + fill(c.title) + '*\n' : '') + (c.sub ? fill(c.sub) + '\n' : '');
  var cat = null;
  list.forEach(function (p) {
    var k = p.cat || 'Lainnya';
    if (k !== cat) { cat = k; t += '\n' + (c.emoji ? '▪️ ' : '') + '*' + k.toUpperCase() + '*\n'; }
    var us = c.units === 'semua' ? unitsOf(p) : c.units === 'default' ? [unitOf(p, defSaleUnit(p))] : saleUnits(p);
    var lines = us.map(function (u) {
      var seen = {}, ps = tiers.map(function (tr) { var v = Math.round(priceOf(p, u.n, tr[0])); if (!v || seen[v]) return ''; seen[v] = 1; return (tiers.length > 1 ? tr[1] + ' ' : '') + 'Rp' + num(v, 0); }).filter(Boolean);
      return ps.length ? (us.length > 1 ? u.n + ': ' : '') + ps.join(' · ') : '';
    }).filter(Boolean);
    if (!lines.length) return;
    var out = nz(p.stock) <= 0, stk = out ? ' ❌ *HABIS*' : c.stok === 'jumlah' && isBoss() ? ' _(stok ' + fmtQty(p, p.stock) + ')_' : c.stok !== 'tidak' ? ' ✅' : '';
    t += (us.length > 1 ? '• ' + p.name + stk + '\n   ' + lines.join('\n   ') : '• ' + p.name + ' (' + us[0].n + '): ' + lines[0] + stk) + '\n';
  });
  if (!list.length) t += '\n(belum ada produk dipilih)\n';
  if (c.foot) t += '\n' + fill(c.foot);
  return t.trim();
}
function posPricelist(q) {
  var c = plCfg(), ps = plProducts(), cats = {};
  ps.forEach(function (p) { cats[p.cat || 'Lainnya'] = (cats[p.cat || 'Lainnya'] || 0) + 1; });
  var custs = sortBy(DB.all('customers').filter(function (x) { return x.wa || x.phone; }), function (x) { return x.name || ''; });
  var h = '<div class="grid g2"><div class="card"><h3>Atur pricelist</h3>' +
    fld('Judul', '<input data-ch="plF" data-k="title" value="' + esc(c.title) + '">') +
    fld('Baris kedua', '<input data-ch="plF" data-k="sub" value="' + esc(c.sub) + '" placeholder="misal: {tanggal} · Promo minggu ini">') +
    '<p class="mu" style="margin-top:-6px">{toko} = nama toko, {tanggal} = tanggal hari ini.</p>' +
    '<div class="fr">' + fld('Jenis harga', PL_TIERS.map(function (t) { return '<label class="check"><input type="checkbox" data-ch="plT" data-k="' + t[0] + '"' + (c.tiers[t[0]] ? ' checked' : '') + '> ' + t[1] + '</label>'; }).join('')) +
    fld('Satuan', '<select data-ch="plF" data-k="units">' + opt([{ v: 'jual', l: 'Yang dijual di kasir' }, { v: 'default', l: 'Satuan utama saja' }, { v: 'semua', l: 'Semua satuan' }], c.units) + '</select>') +
    fld('Tampilkan stok', '<select data-ch="plF" data-k="stok">' + opt((isBoss() ? [{ v: 'jumlah', l: 'Jumlah stok (misal: stok 12 rak)' }] : []).concat([{ v: 'status', l: 'Tanda tersedia ✅' }, { v: 'tidak', l: 'Tanpa keterangan stok' }]), isBoss() || c.stok !== 'jumlah' ? c.stok : 'status') + '</select>') + '</div>' +
    '<label class="check"><input type="checkbox" data-ch="plF" data-k="hideOut"' + (c.hideOut ? ' checked' : '') + '> Sembunyikan produk yang habis</label>' +
    '<p class="mu">Produk yang stoknya habis diberi keterangan <b>❌ HABIS</b>' + (isBoss() ? '' : '. Karyawan hanya melihat tanda tersedia, bukan jumlah stok') + '.</p>' +
    fld('Pilih produk', '<select data-ch="plF" data-k="mode">' + opt([{ v: 'kategori', l: 'Per kategori' }, { v: 'produk', l: 'Pilih produk satu per satu' }], c.mode) + '</select>');
  if (c.mode === 'kategori') h += '<div class="row" style="flex-wrap:wrap;gap:6px">' + Object.keys(cats).sort().map(function (k) { return '<label class="check" style="margin:0"><input type="checkbox" data-ch="plC" data-k="' + esc(k) + '"' + (c.cats[k] ? ' checked' : '') + '> ' + esc(k) + ' <span class="mu">(' + cats[k] + ')</span></label>'; }).join('') + '</div><p class="mu">Tidak ada yang dicentang = semua kategori.</p>';
  else h += '<input id="plQ" placeholder="Cari produk…" data-in="plFind" style="margin-bottom:6px"><div class="row" style="gap:6px;margin-bottom:6px"><button class="btn o sm" data-act="plAll" data-v="1">Centang yang tampil</button><button class="btn o sm" data-act="plAll" data-v="0">Kosongkan</button></div>' +
    '<div style="max-height:300px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px 10px">' + ps.map(function (p) { return '<label class="check plI" data-s="' + esc((p.name + ' ' + (p.cat || '')).toLowerCase()) + '" style="display:flex"><input type="checkbox" data-ch="plP" data-k="' + p.id + '"' + (c.pids[p.id] ? ' checked' : '') + '> ' + esc(p.name) + ' <span class="mu">· ' + esc(p.cat || '') + (nz(p.stock) > 0 ? '' : ' · <b style="color:var(--bad)">habis</b>') + '</span></label>'; }).join('') + '</div>';
  h += fld('Catatan penutup', '<textarea data-ch="plF" data-k="foot" rows="3">' + esc(c.foot) + '</textarea>') +
    '<label class="check"><input type="checkbox" data-ch="plF" data-k="emoji"' + (c.emoji ? ' checked' : '') + '> Pakai tanda ▪️ di judul kategori</label>' +
    '<div class="row" style="margin-top:8px"><button class="btn o sm" data-act="plReset">Kembalikan pengaturan awal</button></div></div>';
  h += '<div class="card"><h3>Pratinjau <span class="mu" style="font-weight:400">(' + plPicked(c).length + ' produk · bisa diedit sebelum dikirim)</span></h3>' +
    '<textarea id="plOut" rows="18" style="width:100%;font-family:inherit">' + esc(plText(c)) + '</textarea>' +
    '<div class="fr">' + fld('Kirim ke pelanggan (opsional)', '<select id="plCu">' + opt([{ v: '', l: '— pilih kontak di WhatsApp —' }].concat(custs.map(function (x) { return { v: x.id, l: x.name + ' · ' + (x.wa || x.phone) }; })), '') + '</select>') + '</div>' +
    '<div class="row" style="flex-wrap:wrap;gap:6px"><button class="btn g" data-act="plSend">💬 Kirim ke WhatsApp</button><button class="btn o" data-act="plCopy">📋 Salin</button><button class="btn o" data-act="plPrint">🖨 Cetak</button></div></div></div>';
  return h;
}
function plUpd(fn) { var c = plCfg(); fn(c); plSave(c); render(); }
ACT.plF = function (el) { plUpd(function (c) { c[el.dataset.k] = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value; }); };
ACT.plT = function (el) { plUpd(function (c) { c.tiers = Object.assign({}, c.tiers); if (el.checked) c.tiers[el.dataset.k] = 1; else delete c.tiers[el.dataset.k]; }); };
ACT.plC = function (el) { plUpd(function (c) { c.cats = Object.assign({}, c.cats); if (el.checked) c.cats[el.dataset.k] = 1; else delete c.cats[el.dataset.k]; }); };
ACT.plP = function (el) { plUpd(function (c) { c.pids = Object.assign({}, c.pids); if (el.checked) c.pids[el.dataset.k] = 1; else delete c.pids[el.dataset.k]; }); };
ACT.plAll = function (el) {
  var on = el.dataset.v === '1', q = ($('plQ') && $('plQ').value || '').toLowerCase();
  plUpd(function (c) { c.pids = on ? Object.assign({}, c.pids) : {}; if (on) plProducts().forEach(function (p) { if (!q || (p.name + ' ' + (p.cat || '')).toLowerCase().indexOf(q) >= 0) c.pids[p.id] = 1; }); });
};
ACT.plFind = function (el) { var q = el.value.toLowerCase(); document.querySelectorAll('.plI').forEach(function (l) { l.style.display = !q || l.dataset.s.indexOf(q) >= 0 ? 'flex' : 'none'; }); };
ACT.plReset = function () { localStorage.removeItem(PL_KEY); render(); };
ACT.plSend = function () {
  var t = $('plOut').value, cu = $('plCu').value ? DB.get('customers', $('plCu').value) : null;
  window.open(cu ? waLink(cu.wa || cu.phone, t) : waShare(t), '_blank');
};
ACT.plCopy = function () {
  var t = $('plOut').value;
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Pricelist disalin'); }, function () { $('plOut').select(); document.execCommand('copy'); toast('Pricelist disalin'); });
};
ACT.plPrint = function () { printHTML('<div class="receipt w' + (S().printWidth || '58') + '" style="white-space:pre-wrap">' + esc($('plOut').value.replace(/[*_]/g, '')) + '</div>'); };
