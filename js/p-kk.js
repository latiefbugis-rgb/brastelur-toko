/* ---------- Sambungan ke aplikasi Keuangan Keluarga ----------
   Pengambilan pribadi owner (uang = cash kind 'prive', barang = moves type 'prive') dikirim ke aplikasi keuangan keluarga.
   - Alamat & kunci (TOKO_KEY) hanya disimpan di perangkat owner (localStorage), tidak di database toko.
   - S().kkOn & S().kkFrom (di database) hanya penanda bahwa sambungan aktif dan mulai tanggal berapa, supaya kasir bisa memilih
     "jadi kas keluarga / langsung dipakai belanja" saat mencatat prive.
   - Pengiriman berjalan di perangkat owner (saat aplikasi dibuka & tiap 5 menit). Tiap catatan ditandai kkSent; pengambilan
     uang yang dibatalkan setelah terkirim ikut dihapus di keuangan keluarga (kkDel). */
var KK_LS = 'bt_kk';
function kkCfg() { try { return JSON.parse(localStorage.getItem(KK_LS) || '{}'); } catch (e) { return {}; } }
function kkSave(c) { localStorage.setItem(KK_LS, JSON.stringify(c)); }
function kkReady() { var c = kkCfg(); return ME && ME.role === 'owner' && c.url && c.key && c.meta; }
function kkOn() { return !!S().kkOn; }
function kkUrl(c, p) { return String(c.url).replace(/\/+$/, '') + p; }
function kkFetch(c, p, body) {
  return fetch(kkUrl(c, p), { method: body ? 'POST' : 'GET', headers: Object.assign({ 'X-Toko-Key': c.key }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status)); return j; }); });
}
// daftar dompet/kategori (tanpa rahasia) juga disimpan di pengaturan toko, supaya kasir bisa memilih
function kkMeta() { return kkCfg().meta || S().kkMeta || null; }
function kkDef() { return Object.assign({ incCat: 'in_usaha', goodsWallet: '_belum_dibagi', cashWallet: '_belum_dibagi', goodsCat: 'makanan', cashCat: 'makanan' }, S().kkDef || {}); }
function kkOpts(list) { return (list || []).map(function (x) { return { v: x.id, l: (x.icon ? x.icon + ' ' : '') + x.name }; }); }
function kkWalOpts() { var m = kkMeta(); return m ? [{ v: m.unassigned, l: '📥 Belum dibagi' }].concat(kkOpts(m.wallets)) : []; }
function kkCatSel(attrs, val) { var m = kkMeta(); return m ? '<select ' + attrs + '>' + opt(kkOpts(m.expense), val) + '</select>' : ''; }
function kkWalSel(attrs, val) { return kkMeta() ? '<select ' + attrs + '>' + opt(kkWalOpts(), val) + '</select>' : ''; }
// kategori terakhir yang dipakai untuk produk ini (jadi bawaan berikutnya)
function kkLastCat(pid) { var ms = DB.all('moves').filter(function (m) { return m.type === 'prive' && m.pid === pid && m.kkCat; }); return ms.length ? sortBy(ms, function (m) { return -m.date; })[0].kkCat : ''; }
// pilihan saat mencatat prive uang (ditampilkan kalau sambungan aktif)
function kkModeField(id) {
  if (!kkOn()) return '';
  var d = kkDef(), m = kkMeta();
  return '<div class="card flat" style="margin:6px 0;padding:8px 10px"><b>🏠 Di keuangan keluarga</b>' +
    '<label class="f inl" style="margin:4px 0"><input type="radio" name="' + id + 'M" value="kas" checked onchange="kkModeSync(\'' + id + '\')"> <span>Jadi <b>kas keluarga</b> (belum dipakai)</span></label>' +
    '<label class="f inl" style="margin:4px 0"><input type="radio" name="' + id + 'M" value="pakai" onchange="kkModeSync(\'' + id + '\')"> <span><b>Langsung dipakai belanja</b> (tercatat pemasukan lalu pengeluaran)</span></label>' +
    (m ? '<div class="fr"><span id="' + id + 'Cw" hidden>' + fld('Kategori pengeluaran', kkCatSel('id="' + id + 'C"', d.cashCat)) + '</span>' + fld('Dompet', kkWalSel('id="' + id + 'W"', d.cashWallet)) + '</div>' : '') + '</div>';
}
function kkModeSync(id) {
  var m = (document.querySelector('input[name=' + id + 'M]:checked') || {}).value, d = kkDef();
  if ($(id + 'Cw')) $(id + 'Cw').hidden = m !== 'pakai';
  if ($(id + 'W')) $(id + 'W').value = m === 'pakai' ? d.goodsWallet : d.cashWallet;
}
function kkModeRead(id) {
  if (!kkOn()) return {};
  var m = (document.querySelector('input[name=' + id + 'M]:checked') || {}).value || 'kas', o = { kkMode: m };
  if (m === 'pakai' && $(id + 'C')) o.kkCat = $(id + 'C').value;
  if ($(id + 'W')) o.kkWal = $(id + 'W').value;
  return o;
}
function kkPending() {
  var from = nz(S().kkFrom), items = [], rm = [];
  DB.all('cash').forEach(function (x) {
    if (x.kind !== 'prive' || nz(x.date) < from) return;
    if (x.void || x.voidOf) { if (x.kkSent && !x.kkDel && x.void) rm.push({ c: 'cash', x: x }); return; }
    if (!x.kkSent && nz(x.amt) < 0) items.push({ c: 'cash', x: x });
  });
  DB.all('moves').forEach(function (m) { if (m.type === 'prive' && !m.kkSent && nz(m.date) >= from && nz(m.qty) < 0) items.push({ c: 'moves', x: m }); });
  return { items: sortBy(items, function (r) { return r.x.date; }), rm: rm };
}
function kkItem(r, c) {
  var x = r.x, d = dk(x.date);
  if (r.c === 'moves') {
    var p = prod(x.pid);
    return { ref: 'mv_' + x.id, date: d, amount: Math.round(-nz(x.qty) * nz(x.cost)), mode: 'pakai', note: (p ? p.name + ' ' + fmtQty(p, -x.qty) : 'Barang toko') + (x.note ? ' · ' + x.note : ''), incomeCategory: c.incCat, wallet: x.kkWal || c.goodsWallet, expenseCategory: x.kkCat || kkLastCat(x.pid) || c.goodsCat };
  }
  var m = x.kkMode || 'kas';
  return { ref: 'cs_' + x.id, date: d, amount: Math.round(-nz(x.amt)), mode: m, note: 'Ambil uang dari ' + accName(x.acc) + (x.note ? ' · ' + x.note : ''), incomeCategory: c.incCat, wallet: x.kkWal || (m === 'pakai' ? c.goodsWallet : c.cashWallet), expenseCategory: x.kkCat || c.cashCat || c.goodsCat };
}
var KK_RUN = false;
L.kkSync = function (manual) {
  if (!kkReady() || !kkOn() || KK_RUN || (DB.mode === 'firebase' && !navigator.onLine)) return Promise.resolve(null);
  var c = kkCfg(), pd = kkPending();
  var items = pd.items.map(function (r) { return { r: r, it: kkItem(r, c) }; }).filter(function (o) { return o.it.amount > 0; });
  if (!items.length && !pd.rm.length) return Promise.resolve({ done: 0 });
  KK_RUN = true;
  return kkFetch(c, '/api/toko/sync', { items: items.map(function (o) { return o.it; }), removes: pd.rm.map(function (r) { return 'cs_' + r.x.id; }) }).then(function (res) {
    var ops = [], now = Date.now(), ok = {}, gone = {};
    (res.done || []).forEach(function (ref) { ok[ref] = 1; }); (res.removed || []).forEach(function (ref) { gone[ref] = 1; });
    items.forEach(function (o) { if (ok[o.it.ref]) ops.push({ t: 'upd', c: o.r.c, id: o.r.x.id, d: { kkSent: now } }); });
    pd.rm.forEach(function (r) { if (gone['cs_' + r.x.id]) ops.push({ t: 'upd', c: 'cash', id: r.x.id, d: { kkDel: now } }); });
    c.last = now; c.err = (res.failed || []).map(function (f) { return f.ref + ': ' + f.error; }).join(' · '); kkSave(c);
    return (ops.length ? DB.commit(ops) : Promise.resolve()).then(function () { KK_RUN = false; if (manual) toast('Terkirim ke keuangan keluarga: ' + (res.done || []).length + (pd.rm.length ? ', dihapus ' + (res.removed || []).length : '')); return { done: (res.done || []).length }; });
  }).catch(function (e) { KK_RUN = false; c.err = e.message; kkSave(c); if (manual) toast('Gagal kirim: ' + e.message, true); return null; });
};
L.kkTick = function () { if (kkReady() && kkOn()) L.kkSync(); };

// kartu pengaturan (owner)
function stKK() {
  if (ME.role !== 'owner') return '<div class="card"><p class="mu">Hanya owner.</p></div>';
  var c = kkCfg(), m = c.meta, pd = kkOn() ? kkPending() : { items: [], rm: [] };
  var h = '<div class="card" style="max-width:720px"><h3 style="margin-top:0">🏠 Sambungan ke aplikasi Keuangan Keluarga</h3>' +
    '<p class="mu">Barang dan uang yang diambil owner dari toko otomatis tercatat di keuangan keluarga. <b>Barang</b> dan uang yang <b>langsung dipakai belanja</b>: pemasukan lalu pengeluaran (saldo keluarga tidak berubah). Uang yang <b>jadi kas keluarga</b>: pemasukan saja.</p>' +
    '<div class="fr">' + fld('Alamat aplikasi keuangan keluarga', '<input id="kkU" value="' + esc(c.url || '') + '" placeholder="https://....vercel.app">') + fld('Kunci toko (TOKO_KEY)', '<input id="kkK" type="password" value="' + esc(c.key || '') + '" autocomplete="off">') + '</div>' +
    '<p class="mu" style="font-size:12px">Alamat & kunci hanya disimpan di HP ini. Kunci sama dengan <b>TOKO_KEY</b> di pengaturan server aplikasi keuangan keluarga.</p>' +
    '<div class="row"><button class="btn" data-act="kkConnect">' + (m ? 'Hubungkan ulang' : 'Hubungkan') + '</button>' + (m ? '<button class="btn o" data-act="kkOff">Putuskan</button>' : '') + '</div>';
  if (m) {
    var wl = [{ v: m.unassigned, l: '📥 Belum dibagi' }].concat(m.wallets.map(function (w) { return { v: w.id, l: (w.icon ? w.icon + ' ' : '') + w.name }; }));
    var ic = m.income.map(function (x) { return { v: x.id, l: (x.icon ? x.icon + ' ' : '') + x.name }; }), ec = m.expense.map(function (x) { return { v: x.id, l: (x.icon ? x.icon + ' ' : '') + x.name }; });
    h += '<h4>Pilihan bawaan</h4><p class="mu" style="margin-top:-4px">Ini hanya <b>bawaan</b>. Kategori & dompet bisa dipilih lagi setiap mencatat pengambilan (per barang). Untuk barang, kategori terakhir yang dipakai produk itu otomatis jadi bawaan berikutnya. Kalau dompet/kategori di keuangan keluarga berubah, tekan <b>Hubungkan ulang</b>.</p><div class="fr">' + fld('Kategori pemasukan', '<select id="kkIC">' + opt(ic, c.incCat || 'in_usaha') + '</select>') + fld('Dompet untuk barang & belanja langsung', '<select id="kkGW">' + opt(wl, c.goodsWallet || m.unassigned) + '</select>') + '</div>' +
      '<div class="fr">' + fld('Kategori pengeluaran barang toko', '<select id="kkGC">' + opt(ec, c.goodsCat || 'makanan') + '</select>') + fld('Kategori pengeluaran uang dipakai belanja (bawaan)', '<select id="kkCC">' + opt(ec, c.cashCat || c.goodsCat || 'makanan') + '</select>') + '</div>' +
      '<div class="fr">' + fld('Dompet untuk uang yang jadi kas keluarga', '<select id="kkCW">' + opt(wl, c.cashWallet || m.unassigned) + '</select>') + fld('Kirim pengambilan mulai tanggal', '<input type="date" id="kkF" value="' + dk(nz(S().kkFrom) || Date.now()) + '">') + '</div>' +
      '<div class="row"><button class="btn g" data-act="kkSaveMap">Simpan & aktifkan</button>' + (kkOn() ? '<button class="btn o" data-act="kkNow">Kirim sekarang</button>' : '') + '</div>' +
      (kkOn() ? '<p style="margin-top:10px">Status: <b class="ok">aktif</b> · menunggu dikirim: <b>' + pd.items.length + '</b>' + (pd.rm.length ? ' · menunggu dihapus: ' + pd.rm.length : '') + (c.last ? ' · terakhir kirim ' + fdt(c.last) : '') + '</p>' : '<p class="mu">Belum aktif. Tekan <b>Simpan & aktifkan</b>.</p>') +
      (c.err ? '<div class="alert bad" style="font-size:13px">Terakhir gagal: ' + esc(c.err) + '</div>' : '');
  }
  return h + '<p class="mu" style="font-size:12px;margin-top:10px">Pengiriman berjalan di HP owner ini saat aplikasi dibuka (dan tiap 5 menit). Pengambilan yang dicatat kasir ikut terkirim. Pengambilan uang yang dibatalkan setelah terkirim ikut dihapus di keuangan keluarga.</p></div>';
}
ACT.kkConnect = function () {
  var c = kkCfg(); c.url = $('kkU').value.trim(); c.key = $('kkK').value.trim();
  if (!/^https?:\/\//.test(c.url) || !c.key) return toast('Isi alamat (diawali https://) dan kunci', true);
  kkFetch(c, '/api/toko/meta').then(function (m) { c.meta = m; c.err = ''; kkSave(c); toast('Terhubung ke keuangan keluarga'); (kkOn() ? saveSettings({ kkMeta: m }, 'Daftar dompet & kategori diperbarui') : Promise.resolve()).then(rerender); }, function (e) { toast('Gagal terhubung: ' + e.message, true); });
};
ACT.kkSaveMap = function () {
  var c = kkCfg(), m = c.meta; c.incCat = $('kkIC').value; c.goodsWallet = $('kkGW').value; c.goodsCat = $('kkGC').value; c.cashCat = $('kkCC').value; c.cashWallet = $('kkCW').value; kkSave(c);
  var f = $('kkF').value ? new Date($('kkF').value + 'T00:00').getTime() : Date.now();
  saveSettings({ kkOn: true, kkFrom: f, kkMeta: m, kkDef: { incCat: c.incCat, goodsWallet: c.goodsWallet, goodsCat: c.goodsCat, cashCat: c.cashCat, cashWallet: c.cashWallet } }, 'Sambungan keuangan keluarga aktif').then(function () { rerender(); setTimeout(function () { L.kkSync(true).then(rerender); }, 300); });
};
ACT.kkNow = function () { L.kkSync(true).then(rerender); };
ACT.kkOff = function () {
  confirmBox('Putuskan sambungan ke keuangan keluarga? Catatan yang sudah terkirim tetap ada di sana.', 'Putuskan', function () { localStorage.removeItem(KK_LS); saveSettings({ kkOn: false }, 'Sambungan diputus').then(rerender); });
};
