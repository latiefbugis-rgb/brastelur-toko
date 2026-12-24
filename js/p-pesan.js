/* p-pesan.js: rencana pemesanan ke supplier — produk yang biasa dipesan, penjualan N hari terakhir dikurangi stok */
var PL = { qty: {}, unit: {} };
// satuan pesan: pilihan di layar → satuan pembelian terakhir dari supplier ini → satuan beli produk → satuan terbesar (misal karung, bukan liter)
function plBuyUnit(p, last) {
  var us = unitsOf(p), pick = [PL.unit[p.id], last, p.buyUnit].filter(function (n) { return n && us.some(function (u) { return u.n === n; }); })[0];
  return unitOf(p, pick || sortBy(us.slice(), function (u) { return -nz(u.f); })[0].n);
}
function plData(sid, days, all) {
  var now = Date.now(), from = now - days * DAY, hist = {};
  DB.all('purchases').forEach(function (pu) {
    if (pu.supId !== sid || pu.status === 'batal') return;
    (pu.items || []).forEach(function (it) {
      var h = hist[it.pid] = hist[it.pid] || { n: 0, last: 0, price: 0, unit: '' };
      h.n++; var t = nz(pu.recvDate || pu.date);
      if (t >= h.last && nz(it.base)) { h.last = t; h.price = nz(it.qty) * nz(it.price) / nz(it.base); h.unit = it.unit; }
    });
  });
  var sold = {}, onPO = {};
  DB.all('sales').forEach(function (s) { if (s.status === 'batal' || s.date < from) return; (s.items || []).forEach(function (it) { sold[it.pid] = nz(sold[it.pid]) + nz(it.base); }); });
  DB.all('purchases').forEach(function (pu) { if (pu.status !== 'po') return; (pu.items || []).forEach(function (it) { onPO[it.pid] = nz(onPO[it.pid]) + nz(it.base); }); });
  var ps = DB.all('products').filter(function (p) { return p.active !== false && !p.repackOf && (all || hist[p.id] || p.lastSup === sid); });
  return sortBy(ps.map(function (p) {
    var h = hist[p.id] || { n: 0, price: nz(p.lastBuy) }, u = plBuyUnit(p, h.unit), sd = nz(sold[p.id]), st = nz(p.stock), po = nz(onPO[p.id]);
    var need = Math.max(0, sd - st - po), sug = need > 0 ? Math.ceil(need / u.f - 1e-9) : 0, perDay = sd / days;
    return { p: p, n: h.n, price: h.price || nz(p.lastBuy), u: u, sold: sd, stock: st, po: po, need: need, sug: sug, days: perDay > 0 ? st / perDay : null };
  }), function (r) { return -(r.n * 1000 + r.sold / (r.u.f || 1)); });
}
function puPlan(q) {
  var sups = sortBy(DB.all('suppliers').filter(function (x) { return x.active !== false; }), function (x) { return x.name; });
  var sid = q.s || '', days = Math.max(1, Math.round(nz(q.d) || 7)), all = q.all === '1';
  var h = '<div class="card"><p class="mu" style="margin:0 0 8px">Pilih supplier. Muncul produk yang biasa dipesan dari supplier itu, penjualannya ' + days + ' hari terakhir, dan stok sekarang. <b>Saran pesan = terjual − stok − yang sudah di-PO</b>, dalam satuan beli.</p><div class="fr">' +
    fld('Supplier', '<select data-ch="plF" data-k="s">' + opt(sups.map(function (x) { return { v: x.id, l: x.name }; }), sid, 'Pilih supplier') + '</select>') +
    fld('Rekap penjualan (hari ke belakang)', '<div class="row" style="gap:4px"><input type="number" min="1" step="1" value="' + days + '" data-ch="plF" data-k="d" style="width:70px">' + [3, 7, 14, 30].map(function (n) { return '<button class="btn ' + (n === days ? '' : 'o ') + 'sm" data-act="plDays" data-n="' + n + '">' + n + '</button>'; }).join('') + '</div>') + '</div>' +
    (sid ? '<label style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" data-ch="plF" data-k="all"' + (all ? ' checked' : '') + ' style="width:auto"> Tampilkan juga produk lain (belum pernah dipesan dari supplier ini)</label>' : '') + '</div>';
  if (!sid) return h + empty('Pilih supplier dulu');
  var rows = plData(sid, days, all), sup = DB.get('suppliers', sid);
  if (!rows.length) return h + '<div class="card">' + empty('Belum ada pembelian dari ' + esc(sup.name) + '. Centang "Tampilkan juga produk lain" untuk memilih produk.') + '</div>';
  var cost = canCost();
  h += '<div class="card flat"><div class="tw"><table class="stack" id="plT"><tr><th>Produk</th><th class="num">Terjual ' + days + ' hari</th><th class="num">Stok sekarang</th><th class="num">Sudah di-PO</th><th class="num">Selisih (kurang / lebih)</th><th>Pesan</th>' + (cost ? '<th class="num">Harga terakhir</th><th class="num">Subtotal</th>' : '') + '</tr>';
  rows.forEach(function (r) {
    var p = r.p, q0 = PL.qty[p.id] != null ? PL.qty[p.id] : r.sug, pr = r.price * r.u.f;
    h += '<tr><td class="stH"><b>' + esc(p.name) + '</b><div class="mu" style="font-size:12px">' + (r.n ? 'dipesan ' + r.n + '× dari supplier ini' : 'belum pernah dari supplier ini') + (r.days != null ? ' · stok cukup ±' + num(Math.floor(r.days)) + ' hari' : r.sold ? '' : ' · tidak ada penjualan') + '</div></td>' +
      '<td class="num" data-l="Terjual ' + days + ' hari">' + esc(fmtQty(p, r.sold)) + '<div class="mu" style="font-size:12px">±' + num(Math.round(r.sold / days / r.u.f * 10) / 10) + ' ' + esc(r.u.n) + '/hari</div></td>' +
      '<td class="num" data-l="Stok sekarang">' + esc(fmtQty(p, r.stock)) + '</td>' +
      '<td class="num" data-l="Sudah di-PO">' + (r.po ? esc(fmtQty(p, r.po)) : '–') + '</td>' +
      '<td class="num" data-l="Selisih">' + (r.need > 0 ? '<b class="bad">' + esc(fmtQty(p, r.need)) + '</b>' : '<span class="ok">cukup</span>' + (r.stock + r.po - r.sold > 0 ? '<div class="mu" style="font-size:12px">lebih ' + esc(fmtQty(p, r.stock + r.po - r.sold)) + '</div>' : '')) + '</td>' +
      '<td data-l="Pesan"><div class="row" style="flex-wrap:nowrap;gap:4px"><input type="number" min="0" step="any" class="plQ" data-pid="' + p.id + '" value="' + (q0 || '') + '" placeholder="0" style="width:80px">' + (unitsOf(p).length > 1 ? '<select class="plU" data-pid="' + p.id + '" style="width:auto">' + opt(unitsOf(p).map(function (u) { return u.n; }), r.u.n) + '</select>' : '<span class="mu">' + esc(r.u.n) + '</span>') + '</div>' + (r.sug ? '<div class="mu" style="font-size:12px">saran ' + num(r.sug) + ' ' + esc(r.u.n) + '</div>' : '') + '</td>' +
      (cost ? '<td class="num" data-l="Harga terakhir">' + (pr ? rp(pr) + '<div class="mu" style="font-size:12px">/' + esc(r.u.n) + '</div>' : '–') + '</td><td class="num plSub" data-l="Subtotal" data-pr="' + pr + '">' + rp(nz(q0) * pr) + '</td>' : '') + '</tr>';
  });
  h += '</table></div>' + (cost ? '<div class="row end" style="margin-top:8px"><span>Perkiraan total: <b id="plTot">' + rp(sum(rows, function (r) { return nz(PL.qty[r.p.id] != null ? PL.qty[r.p.id] : r.sug) * r.price * r.u.f; })) + '</b></span></div>' : '') +
    '<div class="row end" style="flex-wrap:wrap;margin-top:8px"><button class="btn o" data-act="plReset">↺ Pakai saran</button><button class="btn o" data-act="plCopy">📋 Salin pesanan</button><button class="btn o" data-act="orderTplEdit">✏️ Atur kalimat</button>' +
    (sup.wa ? '<button class="btn o" data-act="plWa">💬 Kirim ke ' + esc(sup.name) + '</button>' : '<button class="btn o" data-act="plWa">💬 Kirim ke WhatsApp</button>') +
    (isBoss() ? '<button class="btn" data-act="plPO">Buat Purchase Order →</button>' : '') + '</div>' +
    '<p class="mu" style="font-size:12px;margin:8px 0 0">Jumlah "Pesan" bisa diubah. Produk dengan jumlah 0 tidak ikut dipesan. Harga terakhir &amp; perkiraan total hanya untuk gambaran modal: tidak ikut pesan WA dan PO, harga diisi saat barang datang. Penjualan dihitung dari semua nota (kecuali dibatalkan), termasuk penjualan satuan kecil (kg, liter, butir) yang diambil dari satuan besar.</p></div>';
  setTimeout(function () {
    document.querySelectorAll('.plU').forEach(function (x) { x.onchange = function () { PL.unit[x.dataset.pid] = x.value; delete PL.qty[x.dataset.pid]; rerender(); }; });
    document.querySelectorAll('.plQ').forEach(function (x) { x.oninput = function () { PL.qty[x.dataset.pid] = x.value === '' ? 0 : nz(x.value); var td = x.closest('tr').querySelector('.plSub'); if (td) td.textContent = rp(nz(x.value) * nz(td.dataset.pr)); var t = 0; document.querySelectorAll('.plQ').forEach(function (y) { var s2 = y.closest('tr').querySelector('.plSub'); if (s2) t += nz(y.value) * nz(s2.dataset.pr); }); if ($('plTot')) $('plTot').textContent = rp(t); }; });
  }, 0);
  return h;
}
ACT.plF = function (el) {
  var o = {}, k = el.dataset.k; o[k] = el.type === 'checkbox' ? (el.checked ? '1' : '') : el.value;
  if (k === 's') { PL.qty = {}; PL.unit = {}; }
  go(link('purchases', Object.assign({}, CUR.q, { tab: 'pesan' }, o)));
};
ACT.plDays = function (el) { go(link('purchases', Object.assign({}, CUR.q, { tab: 'pesan', d: el.dataset.n }))); };
ACT.plReset = function () { PL.qty = {}; rerender(); };
function plItems() {
  var sid = CUR.q.s, rows = plData(sid, Math.max(1, Math.round(nz(CUR.q.d) || 7)), CUR.q.all === '1'), out = [];
  rows.forEach(function (r) { var el = document.querySelector('.plQ[data-pid="' + r.p.id + '"]'), q = el ? nz(el.value) : 0; if (q > 0) out.push({ r: r, qty: q }); });
  return out;
}
function plText() {
  var sup = DB.get('suppliers', CUR.q.s) || {}, it = plItems();
  return orderMsg(sup, it.map(function (x) { return { name: x.r.p.name, qty: x.qty, unit: x.r.u.n }; }), '');
}
ACT.plCopy = function () {
  if (!plItems().length) return toast('Belum ada jumlah pesanan', true);
  var t = plText();
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Pesanan disalin'); }, function () { modal('Salin pesanan', '<textarea style="width:100%;height:240px">' + esc(t) + '</textarea>'); });
};
ACT.plWa = function () {
  if (!plItems().length) return toast('Belum ada jumlah pesanan', true);
  var sup = DB.get('suppliers', CUR.q.s) || {}, t = plText();
  window.open(sup.wa ? waLink(sup.wa, t) : waShare(t), '_blank');
};
ACT.plPO = function () {
  var it = plItems(); if (!it.length) return toast('Belum ada jumlah pesanan', true);
  PU = { id: '', supId: CUR.q.s, _noPrice: true, items: it.map(function (x) { return { pid: x.r.p.id, unit: x.r.u.n, qty: x.qty, price: '', exp: '' }; }), extra: {}, disc: 0, note: 'Dari rencana pesan (' + (CUR.q.d || 7) + ' hari)', payAmt: 0, payAcc: accFor('transfer'), dueDate: '' };
  puForm();
  toast('Harga dikosongkan karena bisa berubah. Tekan "Simpan sebagai PO". Saat barang datang: PO → Terima barang, lalu isi harga sesuai nota.');
};

// kalimat pesanan ke supplier (bisa diatur): {nama} {toko} {daftar} {no} {tanggal}
function orderMsg(sup, items, no) {
  var st = S(), t = String(st.orderTpl || DEFAULT_SETTINGS.orderTpl);
  var daftar = items.map(function (x) { return '- ' + x.name + ': ' + num(x.qty) + ' ' + x.unit; }).join('\n');
  return t.replace(/\{nama\}/g, (sup && (sup.contact || sup.name)) || '').replace(/\{toko\}/g, st.storeName || '').replace(/\{daftar\}/g, daftar)
    .replace(/\{no\}/g, no ? ' (' + no + ')' : '').replace(/\{tanggal\}/g, fdate(Date.now())).replace(/ ,/g, ',');
}
ACT.orderTplEdit = function () {
  var ex = orderMsg({ name: 'Pak Aan' }, [{ name: 'Santap 25', qty: 10, unit: 'karung' }, { name: 'Santap 5 kg', qty: 20, unit: 'karung' }], 'PO-001');
  modal('✏️ Kalimat pesanan ke supplier', '<p class="mu">Dipakai untuk <b>Salin pesanan</b>, <b>Kirim ke supplier</b> (Rencana pesan) dan <b>Kirim PO</b>. Kode yang bisa dipakai:</p>' +
    '<ul class="mu" style="margin-top:0"><li><b>{nama}</b> = nama kontak / supplier</li><li><b>{toko}</b> = nama toko</li><li><b>{daftar}</b> = daftar barang & jumlah (wajib)</li><li><b>{no}</b> = nomor PO (kosong di Rencana pesan)</li><li><b>{tanggal}</b> = tanggal hari ini</li></ul>' +
    '<textarea id="otT" rows="7" style="width:100%">' + esc(S().orderTpl) + '</textarea><p class="mu" style="margin:8px 0 4px">Contoh hasil:</p><pre id="otP" style="white-space:pre-wrap;background:#f5faf7;padding:10px;border-radius:8px;font-size:13px">' + esc(ex) + '</pre>' +
    '<div class="row end"><button class="btn o" id="otD">Kembalikan bawaan</button><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="otGo">Simpan</button></div>');
  var prev = function () { var t = $('otT').value; $('otP').textContent = t.replace(/\{nama\}/g, 'Pak Aan').replace(/\{toko\}/g, S().storeName || '').replace(/\{daftar\}/g, '- Santap 25: 10 karung\n- Santap 5 kg: 20 karung').replace(/\{no\}/g, ' (PO-001)').replace(/\{tanggal\}/g, fdate(Date.now())); };
  $('otT').oninput = prev; prev();
  $('otD').onclick = function () { $('otT').value = DEFAULT_SETTINGS.orderTpl; prev(); };
  $('otGo').onclick = function () { var t = $('otT').value; if (t.indexOf('{daftar}') < 0) return toast('Kalimat harus memuat {daftar}', true); DB.commit([{ t: 'upd', c: 'settings', id: 'main', d: { orderTpl: t } }]).then(function () { closeModal(); toast('Kalimat pesanan disimpan'); render(); }); };
};
