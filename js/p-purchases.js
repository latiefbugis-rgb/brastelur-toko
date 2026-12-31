/* p-purchases.js: supplier, purchase order, penerimaan barang, utang & cicilan, retur pembelian */
page('purchases', {
  title: 'Pembelian & Supplier', icon: '🚚',
  top: function () { return '<button class="btn a" data-act="puNew">+ Pembelian</button>'; },
  render: function (q) {
    var t = q.tab || 'list', ap = L.payables();
    var h = tabs('purchases', t, [['list', 'Pembelian'], ['pesan', '📋 Rencana pesan'], ['po', 'Purchase Order'], ['utang', 'Utang supplier (' + ap.length + ')'], ['sup', 'Supplier & warga'], ['retur', 'Retur']]);
    if (q.auto && t === 'po') { setTimeout(function () { puAutoPO(); go(link('purchases', { tab: 'po' })); }, 0); }
    return h + ({ list: puList, pesan: puPlan, po: puPO, utang: puDebts, sup: supList, retur: puReturns }[t] || puList)(q);
  }
});
function puStatus(p) {
  if (p.status === 'po') return '<span class="tag">PO</span>';
  if (p.status === 'batal') return '<span class="tag bad">Batal</span>';
  if (nz(p.due) <= 0) return '<span class="tag ok">Lunas</span>';
  var late = p.dueDate && p.dueDate < Date.now();
  return '<span class="tag ' + (late ? 'bad' : 'warn') + '">' + (nz(p.paid) > 0 ? 'Cicil' : 'Tempo') + ' · sisa ' + rp(p.due) + '</span>';
}
function puList(q) {
  var dc = puDraftCard();
  var pr = period(Object.assign({ p: '30d' }, q));
  var list = sortBy(DB.all('purchases').filter(function (p) { return p.status === 'diterima' && (q.unv ? p.verified === false : inPeriod(p.recvDate || p.date, pr)) && (!q.sup || p.supId === q.sup); }), function (p) { return p.recvDate || p.date; }, true);
  var unv = DB.all('purchases').filter(function (p) { return p.status === 'diterima' && p.verified === false; }).length;
  var h = (q.unv ? '<div class="card row"><b style="flex:1">Barang masuk dari karyawan yang belum dicek</b><a class="btn o sm" href="' + link('purchases', { tab: 'list' }) + '">Tampilkan semua</a></div>' : periodBar('purchases', Object.assign({ p: '30d' }, q)) + (unv ? '<div class="alert">' + unv + ' barang masuk belum dicek · <a href="' + link('purchases', { tab: 'list', unv: 1 }) + '">lihat</a></div>' : ''));
  h += '<div class="card flat"><div class="tw"><table><tr><th>No / tanggal terima</th><th>Supplier</th><th>Barang</th><th class="num">Total</th><th>Pembayaran</th><th>Jatuh tempo</th></tr>';
  list.forEach(function (p) {
    h += '<tr class="click" data-act="puView" data-id="' + p.id + '"><td><b>' + esc(p.no) + '</b><div class="mu">' + fdt(p.recvDate || p.date) + '</div></td><td>' + esc(p.supName) + (p.srcType === 'warga' ? ' <span class="tag">warga</span>' : '') + '<div class="mu">' + esc(p.byName || '') + '</div></td><td class="mu">' + p.items.map(function (i) { return esc(i.name) + ' ' + num(i.qty) + ' ' + esc(i.unit); }).join(', ') + '</td>' +
      '<td class="num">' + rp(p.total) + (p.returned ? '<div class="mu bad">retur −' + rp(p.returned) + '</div>' : '') + '</td><td>' + puStatus(p) + (p.verified === false ? ' <span class="tag warn">belum dicek</span>' : '') + (p.hist ? ' <span class="tag">data lama</span>' : '') + '</td><td>' + (p.due > 0 ? fdate(p.dueDate) : '-') + '</td></tr>';
  });
  return dc + h + '</table>' + (list.length ? '' : empty('Belum ada pembelian')) + '</div></div><div class="mu">Total: ' + rp(sum(list, function (p) { return p.total; })) + '</div>';
}
function puPO() {
  var list = sortBy(DB.all('purchases').filter(function (p) { return p.status === 'po'; }), function (p) { return p.date; }, true);
  var h = '<div class="card flat"><div class="tw"><table><tr><th>No PO / tanggal</th><th>Supplier</th><th>Barang</th><th class="num">Perkiraan total</th><th></th></tr>';
  list.forEach(function (p) {
    var s = DB.get('suppliers', p.supId);
    h += '<tr><td><b>' + esc(p.no) + '</b><div class="mu">' + fdate(p.date) + '</div></td><td>' + esc(p.supName) + '</td><td class="mu">' + p.items.map(function (i) { return esc(i.name) + ' ' + num(i.qty) + ' ' + esc(i.unit); }).join(', ') + '</td><td class="num">' + (nz(p.total) ? rp(p.total) : '<span class="mu">harga menyusul</span>') + '</td>' +
      '<td class="row" style="flex-wrap:nowrap"><button class="btn sm" data-act="puEdit" data-id="' + p.id + '">Terima barang</button><button class="btn o sm" data-act="puEdit" data-mode="edit" data-id="' + p.id + '">✏️ Ubah</button><button class="btn o sm" data-act="poSend" data-id="' + p.id + '">💬 Kirim</button>' +
      '<button class="btn o sm" data-act="poCancel" data-id="' + p.id + '">Batal</button></td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Tidak ada PO terbuka. Buat lewat "+ Pembelian" → Simpan sebagai PO.')) + '</div></div>';
}
function poText(p) {
  return orderMsg(DB.get('suppliers', p.supId) || { name: p.supName }, p.items.map(function (i) { return { name: i.name, qty: i.qty, unit: i.unit }; }), p.no);
}
function poSend(id, fresh) {
  var p = DB.get('purchases', id); if (!p) return;
  var s = DB.get('suppliers', p.supId), wa = s && (s.wa || s.phone);
  modal('💬 Kirim ' + esc(p.no) + ' ke supplier', (fresh ? '<p class="mu">PO tersimpan. Kirim pesanan ini ke supplier?</p>' : '') + '<p class="mu">Pesan bisa diedit dulu. Harga tidak dicantumkan.</p><textarea id="poX" rows="10" style="width:100%">' + esc(poText(p)) + '</textarea>' +
    (wa ? '' : '<p class="mu" style="font-size:12px">Nomor WA ' + esc(p.supName || 'supplier') + ' belum diisi (Supplier & warga → Ubah). Tombol WhatsApp akan membuka pilihan kontak.</p>') +
    '<div class="row end" style="flex-wrap:wrap"><button class="btn o" data-act="orderTplEdit">✏️ Atur kalimat</button><button class="btn o" data-act="closeModal">Tutup</button><button class="btn o" id="poC">📋 Salin</button><button class="btn g" id="poW">💬 Kirim ke ' + esc(wa ? p.supName : 'WhatsApp') + '</button></div>');
  $('poC').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText($('poX').value) : Promise.reject()).then(function () { toast('Pesanan disalin'); }, function () { toast('Gagal menyalin', true); }); };
  $('poW').onclick = function () { window.open(wa ? waLink(wa, $('poX').value) : waShare($('poX').value), '_blank'); };
}
ACT.poSend = function (el) { poSend(el.dataset.id); };
ACT.poCancel = function (el) { var p = DB.get('purchases', el.dataset.id); confirmBox('Batalkan ' + p.no + '?', 'Batalkan PO', function () { var ops = [{ t: 'upd', c: 'purchases', id: p.id, d: { status: 'batal' } }]; L.audit(ops, 'Batal PO', p.no); DB.commit(ops); }); };
function puDebts() {
  var list = sortBy(L.payables(), function (p) { return p.dueDate; }), now = Date.now(), soon = now + S().dueWarnDays * DAY;
  var h = '<div class="grid g3" style="margin-bottom:14px"><div class="stat"><div class="k">Total utang</div><div class="v">' + rp(sum(list, function (p) { return p.due; })) + '</div></div>' +
    '<div class="stat"><div class="k">Lewat jatuh tempo</div><div class="v bad">' + rp(sum(list.filter(function (p) { return p.dueDate < now; }), function (p) { return p.due; })) + '</div></div>' +
    '<div class="stat"><div class="k">Jatuh tempo ' + S().dueWarnDays + ' hari ke depan</div><div class="v warn">' + rp(sum(list.filter(function (p) { return p.dueDate >= now && p.dueDate <= soon; }), function (p) { return p.due; })) + '</div></div></div>';
  h += dpCard();
  var hl = isBoss() ? DB.all('purchases').filter(function (p) { return p.hist && !p.linked && p.status === 'diterima'; }).length : 0;
  var lx = isBoss() ? L.lotExcess() : [];
  if (lx.length) h += '<div class="card" style="border-left:4px solid var(--bad,#c0392b);padding:10px 14px"><div class="row"><span style="flex:1">⚠️ <b>' + lx.length + ' produk</b> tercatat masih punya sisa kiriman lebih banyak dari stoknya (biasanya karena barang sudah terjual sebelum pembeliannya dicatat). Akibatnya kolom <b>Sesuai laku</b> terlalu kecil.</span><button class="btn sm" data-act="lotSyncGo">Perbaiki sekarang</button></div></div>';
  if (hl) h += '<div class="card" style="border-left:4px solid var(--gold);padding:10px 14px"><div class="row"><span style="flex:1">🔗 <b>' + hl + ' pembelian data lama</b> belum terhubung ke stok, jadi kolom <b>Sesuai laku</b> belum bisa dihitung.</span><button class="btn g sm" data-act="puLinkHist">Hubungkan ke stok sekarang</button></div></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Supplier</th><th>No</th><th>Jatuh tempo</th><th class="num">Total</th><th class="num">Sudah dibayar</th><th class="num">Sisa</th><th class="num">Sesuai laku</th><th></th></tr>';
  list.forEach(function (p) {
    var sx = puSold(p), late = p.dueDate < now;
    h += '<tr><td><b>' + esc(p.supName) + '</b></td><td><a href="#" data-act="puView" data-id="' + p.id + '">' + esc(p.no) + '</a></td><td class="' + (late ? 'bad' : p.dueDate <= soon ? 'warn' : '') + '">' + fdate(p.dueDate) + (late ? ' (lewat ' + daysBetween(p.dueDate, now) + ' hr)' : ' (' + daysBetween(now, p.dueDate) + ' hr lagi)') + '</td>' +
      '<td class="num">' + rp(p.total) + '</td><td class="num">' + rp(p.paid) + '</td><td class="num"><b>' + rp(p.due) + '</b></td><td class="num">' + (sx ? rp(sx.now) : '<span class="mu">–</span>') + '</td><td><button class="btn sm" data-act="puPay" data-id="' + p.id + '">Bayar</button></td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Tidak ada utang ke supplier')) + '</div></div>';
}
function puReturns() {
  var list = sortBy(DB.all('returns').filter(function (r) { return r.purchaseId; }), function (r) { return r.date; }, true);
  var h = '<div class="card"><p class="mu">Retur dibuat dari detail pembelian (klik pembelian → Retur ke supplier).</p></div><div class="card flat"><div class="tw"><table><tr><th>No / tanggal</th><th>Pembelian</th><th>Barang</th><th class="num">Nilai</th><th>Penyelesaian</th></tr>';
  list.forEach(function (r) {
    h += '<tr><td>' + esc(r.no) + '<div class="mu">' + fdate(r.date) + '</div></td><td>' + esc(r.purchaseNo) + '</td><td>' + r.items.map(function (i) { return esc(i.name) + ' ' + num(i.qty) + ' ' + esc(i.unit); }).join(', ') + '</td><td class="num">' + rp(r.amount) + '</td><td>' +
      (r.cut ? 'potong utang ' + rp(r.cut) + ' ' : '') + (r.refund ? 'uang kembali ' + rp(r.refund) + ' ke ' + esc(accName(r.acc)) : '') + '</td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Belum ada retur pembelian')) + '</div></div>';
}

/* ---------- form pembelian / PO ---------- */
var PU = null;
/* ---------- draf pembelian (simpan sementara, disimpan di perangkat ini) ---------- */
function puDrafts() { try { return JSON.parse(localStorage.getItem('bt_pu_drafts') || '[]'); } catch (e) { return []; } }
function puDraftsSet(a) { try { localStorage.setItem('bt_pu_drafts', JSON.stringify(a)); } catch (e) { } }
function puHasContent(x) { return x && (x.supId || (x.items || []).some(function (i) { return i.pid || nz(i.qty) || nz(i.price); }) || x.note); }
function puKeep(quiet) {
  if (!PU || !puHasContent(PU)) return;
  if (!PU._dk) PU._dk = newId();
  var a = puDrafts().filter(function (d) { return d.k !== PU._dk; }), c = L.calcPurchase(PU), sup = DB.get('suppliers', PU.supId);
  var copy = Object.assign({}, PU); delete copy._prev; delete copy._zeroOk;
  a.unshift({ k: PU._dk, at: Date.now(), sup: sup ? sup.name : '', n: PU.items.filter(function (i) { return i.pid; }).length, total: c.total, pu: copy });
  puDraftsSet(a.slice(0, 20));
  if (!quiet) toast('Disimpan sementara. Lanjutkan dari Pembelian → Draf.');
}
function puDropDraft(k) { if (k) puDraftsSet(puDrafts().filter(function (d) { return d.k !== k; })); }
function puDraftCard() {
  var a = puDrafts(); if (!a.length) return '';
  return '<div class="card" style="border-left:4px solid var(--gold)"><h3>📝 Draf pembelian belum selesai (' + a.length + ')</h3><div class="tw"><table>' + a.map(function (d) {
    return '<tr><td><b>' + esc(d.sup || 'Supplier belum dipilih') + '</b><div class="mu">' + d.n + ' barang · disimpan ' + fdt(d.at) + (d.pu.no ? ' · ' + esc(d.pu.no) : '') + '</div></td><td class="num">' + rp(d.total) + '</td>' +
      '<td class="row" style="gap:4px;justify-content:flex-end"><button class="btn sm" data-act="puDraftOpen" data-k="' + d.k + '">Lanjutkan</button><button class="btn sm o" data-act="puDraftDel" data-k="' + d.k + '">Hapus</button></td></tr>';
  }).join('') + '</table></div><p class="mu">Draf tersimpan di perangkat ini saja. Stok dan saldo belum berubah sampai Anda menekan "Barang diterima".</p></div>';
}
ACT.puDraftOpen = function (el) {
  var d = puDrafts().filter(function (x) { return x.k === el.dataset.k; })[0]; if (!d) return toast('Draf tidak ditemukan', true);
  PU = d.pu; PU._dk = d.k; PU._prev = PU.items.map(function (x) { return { pid: x.pid, unit: x.unit }; }); puForm(!!PU.id);
};
ACT.puDraftDel = function (el) { confirmBox('Hapus draf ini?', 'Hapus', function () { puDropDraft(el.dataset.k); closeModal(); rerender(); }); };
ACT.puPause = function () { puRead(); if (!puHasContent(PU)) return toast('Formulir masih kosong', true); puKeep(); closeModal(); rerender(); };
ACT.puNewBlank = function () { PU = { id: '', supId: '', items: [{ pid: '', unit: '', qty: '', price: '', exp: '' }], extra: {}, disc: 0, note: '', payAmt: 0, payAcc: accFor('transfer'), dueDate: '' }; puForm(); };
ACT.puNew = function () {
  if (puDrafts().length) return modal('Pembelian', puDraftCard() + '<div class="row end"><button class="btn" data-act="puNewBlank">+ Mulai pembelian baru</button></div>', true);
  PU = { id: '', supId: '', items: [{ pid: '', unit: '', qty: '', price: '', exp: '' }], extra: {}, disc: 0, note: '', payAmt: 0, payAcc: accFor('transfer'), dueDate: '' }; puForm(); };
ACT.puEdit = function (el) {
  var p = DB.get('purchases', el.dataset.id);
  var np = p.status === 'po' && p.items.some(function (i) { return !nz(i.price); });
  PU = { id: p.id, no: p.no, supId: p.supId, _noPrice: np, _edit: el.dataset.mode === 'edit', items: p.items.map(function (i) { return { pid: i.pid, unit: i.unit, qty: i.qty, price: np && !nz(i.price) ? '' : i.price, exp: i.exp || '' }; }), extra: p.extra || {}, disc: p.disc || 0, note: p.note || '', payAmt: 0, payAcc: accFor('transfer'), dueDate: '' };
  puForm(true);
};
function puAutoPO() {
  var low = lowStock(); if (!low.length) return;
  var bySup = groupBy(low, function (p) { return p.lastSup || ''; }), sup = Object.keys(bySup)[0];
  PU = { id: '', supId: sup, items: bySup[sup].map(function (p) {
    var u = unitOf(p, p.buyUnit), need = Math.max(minStockOf(p) * 2 - nz(p.stock), u.f);
    return { pid: p.id, unit: u.n, qty: Math.ceil(need / u.f), price: '', exp: '' };
  }), _noPrice: true, extra: {}, disc: 0, note: 'Dari peringatan stok minimum', payAmt: 0, payAcc: accFor('transfer'), dueDate: '' };
  puForm();
  if (Object.keys(bySup).length > 1) toast('Produk dari supplier lain tidak dimasukkan. Buat PO terpisah.');
}
function puForm(fromPO) {
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return p.name; }), sups = sortBy(DB.all('suppliers'), function (s) { return s.name; });
  var c = L.calcPurchase(PU), sup = DB.get('suppliers', PU.supId), today = dk(Date.now()), past = PU.date && PU.date < today;
  var h = '';
  // supplier punya uang muka: otomatis pilih "Potong uang muka" dan isi jumlahnya (bisa diubah manual)
  if (sup && nz(sup.dp) > 0 && !PU.hist && PU._dpSup !== sup.id) { PU._dpSup = sup.id; PU._dpAuto = true; PU.payAcc = DP_ACC; }
  if (PU._dpAuto && PU.payAcc === DP_ACC && sup) { PU.payAmt = Math.min(c.total, Math.max(0, nz(sup.dp))); PU._dpAmt = PU.payAmt; }
  if (isBoss()) h += '<div class="card flat" style="padding:10px;margin-bottom:10px"><div class="fr">' + fld('📅 Tanggal barang diterima', '<input type="date" id="puDate" max="' + today + '" value="' + esc(PU.date || today) + '" data-ch="puChange">') + '</div>' +
    (past ? '<label style="display:flex;gap:8px;align-items:flex-start;margin:6px 0"><input type="checkbox" id="puHist" data-ch="puChange"' + (PU.hist ? ' checked' : '') + ' style="width:auto;margin-top:3px"><span><b>Barang ini sudah termasuk stok yang saya input</b> (lewat stok awal / stock opname). Hanya catat utang dan riwayat pembeliannya; stok, modal, dan saldo rekening sekarang tidak berubah.</span></label>' +
      '<div class="mu">' + (PU.hist ? 'Cocok untuk utang lama ke supplier: barangnya sudah dihitung di stok awal.' : 'Stok bertambah dan pembayaran mengurangi saldo seperti pembelian biasa, tetapi tercatat pada tanggal ' + fdate(fromDk(PU.date)) + '. Pakai ini bila stok awal & saldo awal Anda <b>belum</b> memasukkan pembelian ini.') + '</div>' : '<div class="mu">Untuk mencatat pembelian yang terlewat (sebelum memakai aplikasi), pilih tanggal yang sudah lewat.</div>') + '</div>';
  h += '<div class="fr">' + fld('Supplier', '<div class="row" style="flex-wrap:nowrap"><select id="puSup" data-ch="puChange">' + opt(sups.map(function (s) { return { v: s.id, l: s.name + (s.type === 'warga' ? ' (warga)' : '') }; }), PU.supId, 'Pilih supplier / warga') + '</select><button class="btn o sm" data-act="supEdit">+</button></div>') + '</div>';
  h += '<div class="tw"><table id="puItems"><tr><th>Produk</th><th>Jumlah</th><th>Satuan</th><th>Harga / satuan</th><th>Kedaluwarsa</th><th class="num">Subtotal</th><th></th></tr>';
  PU.items.forEach(function (it, i) {
    var p = prod(it.pid), last = p && p.lastBuy ? nz(p.lastBuy) * unitOf(p, it.unit).f : 0;
    h += '<tr><td><select class="piP" data-ch="puChange" style="min-width:160px">' + opt(ps.map(function (x) { return { v: x.id, l: x.name }; }), it.pid, 'Pilih produk') + '</select></td>' +
      '<td><input type="number" step="any" class="piQ" value="' + esc(it.qty) + '" data-ch="puChange" style="width:80px"></td>' +
      '<td><select class="piU" data-ch="puChange">' + (p ? opt(unitsOf(p).map(function (u) { return u.n + (u.f !== 1 ? ' (' + num(u.f) + ' ' + baseUnit(p) + ')' : ''); }).map(function (l, j) { return { v: unitsOf(p)[j].n, l: l }; }), it.unit) : '') + '</select></td>' +
      '<td><input type="number" step="500" class="piR" value="' + esc(it.price) + '" data-ch="puChange" style="width:110px">' + (last ? '<div class="mu">terakhir ' + rp(last) + '</div>' : '') + puPlanHint(it, p) + '</td>' +
      '<td><input type="date" class="piE" value="' + esc(it.exp) + '" style="width:140px"></td><td class="num">' + rp(nz(it.qty) * nz(it.price)) + '</td><td><button class="icon" data-act="puDel" data-i="' + i + '">✕</button></td></tr>';
  });
  h += '</table></div><div class="row"><button class="btn o sm" data-act="puAdd">+ Barang</button><button class="btn o sm" data-act="puOcr">📷 Baca foto nota</button></div>';
  h += '<h3 style="margin-top:14px">Biaya tambahan (masuk ke HPP)</h3><div class="fr">' + fld('Ongkos kirim', '<input type="number" step="any" id="puOng" value="' + (PU.extra.ongkir || '') + '" data-ch="puChange">') +
    fld('Bongkar muat', '<input type="number" step="any" id="puBon" value="' + (PU.extra.bongkar || '') + '" data-ch="puChange">') + fld('Biaya lain', '<input type="number" step="any" id="puLain" value="' + (PU.extra.lain || '') + '" data-ch="puChange">') +
    fld('Diskon dari supplier', '<input type="number" step="any" id="puDisc" value="' + (PU.disc || '') + '" data-ch="puChange">') + '</div>';
  h += '<div class="tot" style="font-size:22px">Total: ' + rp(c.total) + '</div>';
  if (c.extra || c.disc) h += '<div class="mu" style="text-align:right">' + c.items.filter(function (i) { return i.pid; }).map(function (i) { var p = prod(i.pid); return esc(i.name) + ': HPP ' + rp(i.landed) + '/' + esc(baseUnit(p)); }).join(' · ') + '</div>';
  var hist = past && PU.hist, base = past ? fromDk(PU.date) : Date.now();
  h += '<h3 style="margin-top:14px">' + (hist ? 'Pembayaran yang sudah dilakukan sebelumnya' : 'Pembayaran (saat barang diterima)') + '</h3><div class="fr">' + fld(hist ? 'Sudah dibayar (Rp)' : 'Dibayar sekarang', '<input type="number" step="any" id="puPay" value="' + (PU.payAmt || '') + '" data-ch="puChange" placeholder="0 = tempo penuh">') +
    (hist ? '<input type="hidden" id="puAcc" value="' + esc(PU.payAcc || '') + '">' : fld('Dari akun', '<select id="puAcc" data-ch="puChange">' + opt(payAccOpts(PU.supId), PU.payAcc) + '</select>' + (nz((DB.get('suppliers', PU.supId) || {}).dp) > 0 ? '<div class="mu" style="font-size:12px">💰 Supplier ini punya uang muka ' + rp(DB.get('suppliers', PU.supId).dp) + (PU.payAcc === DP_ACC ? '. Pembayaran otomatis <b>dipotong dari uang muka</b>.' : '. Pilih <b>Potong uang muka</b> dan isi Dibayar sekarang.') + '</div>' : ''))) +
    (hist ? '' : fld('Biaya admin / transfer (opsional)', '<input type="number" step="any" id="puFee" value="' + (PU.payFee || '') + '" placeholder="misal 6500">' + '<div class="mu" style="font-size:12px">Dipotong dari akun yang sama, dicatat sebagai pengeluaran operasional (Biaya admin & MDR), tidak mengurangi utang.</div>')) +
    fld('Jatuh tempo sisa', '<input type="date" id="puDue" value="' + esc(PU.dueDate || dk(base + nz(sup && sup.terms || 14) * DAY)) + '">') + '</div>' +
    '<div class="row"><button class="btn o sm" data-act="puPayFull">Lunas sekarang</button><span class="mu">Sisa ' + rp(Math.max(0, c.total - nz(PU.payAmt))) + (nz(PU.payAmt) && nz(PU.payAmt) < c.total ? ' → dicatat sebagai utang (bisa dicicil)' : '') + '</span></div>';
  h += fld('Catatan', '<input id="puNote" value="' + esc(PU.note) + '">');
  h += '<div class="row end" style="flex-wrap:wrap"><button class="btn o" data-act="puPause" title="Tutup formulir dan lanjutkan nanti">⏸ Simpan sementara</button>' + (past ? '' : '<button class="btn ' + (PU._edit ? 'g' : 'o') + '" data-act="puSavePO">' + (PU._edit ? 'Simpan perubahan PO ✔' : 'Simpan sebagai PO (belum diterima)') + '</button>') + (PU._edit ? '' : '<button class="btn g" data-act="puReceive">' + (hist ? 'Simpan pembelian lama ✔' : past ? 'Simpan (tanggal ' + fdate(base) + ') ✔' : 'Barang diterima ✔') + '</button>') + '</div>';
  modal(PU.id ? (PU._edit ? '✏️ Ubah ' : 'Terima ') + (PU.no || '') : 'Pembelian baru', h, true);
  puKeep(true);
  var t = 0; $('mBody').oninput = function () { clearTimeout(t); t = setTimeout(function () { if ($('puSup')) { puRead(); puKeep(true); } }, 600); };
}
function puRead() {
  if (!$('puSup')) return;
  PU.supId = $('puSup').value;
  var rows = document.querySelectorAll('#puItems tr');
  PU.items = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i], pid = r.querySelector('.piP').value, p = prod(pid), unit = r.querySelector('.piU').value, prev = PU._prev && PU._prev[i - 1];
    if (p && (!unit || (prev && prev.pid !== pid))) unit = p.buyUnit || unitsOf(p)[unitsOf(p).length - 1].n;
    var price = r.querySelector('.piR').value;
    var chg = !!(prev && (prev.pid !== pid || prev.unit !== unit));
    if (p && (price === '' || chg)) { var pp = puPlanFor(PU.supId, pid)[0]; price = pp ? r2(pp.price / (nz(pp.e.plan.f) || 1) * unitOf(p, unit).f) : PU._noPrice ? (chg ? '' : price) : p.lastBuy ? r2(nz(p.lastBuy) * unitOf(p, unit).f) : price; }
    PU.items.push({ pid: pid, unit: unit, qty: r.querySelector('.piQ').value, price: price, exp: r.querySelector('.piE').value });
  }
  PU._prev = PU.items.map(function (x) { return { pid: x.pid, unit: x.unit }; });
  PU.extra = { ongkir: nz($('puOng').value), bongkar: nz($('puBon').value), lain: nz($('puLain').value) };
  if ($('puDate')) { PU.date = $('puDate').value; PU.hist = !!($('puHist') && $('puHist').checked); }
  PU.disc = nz($('puDisc').value); PU.payAmt = nz($('puPay').value); PU.payAcc = $('puAcc').value; PU.payFee = $('puFee') ? nz($('puFee').value) : 0; if (PU._dpAuto && (PU.payAcc !== DP_ACC || PU.payAmt !== PU._dpAmt)) PU._dpAuto = false; PU.dueDate = $('puDue').value; PU.note = $('puNote').value;
}
ACT.puChange = function () { puRead(); puForm(); };
ACT.puAdd = function () { puRead(); PU.items.push({ pid: '', unit: '', qty: '', price: '', exp: '' }); puForm(); };
ACT.puDel = function (el) { puRead(); PU.items.splice(+el.dataset.i, 1); PU._prev = null; puForm(); };
ACT.puPayFull = function () { puRead(); PU.payAmt = L.calcPurchase(PU).total; puForm(); };
function puDraft() {
  return { supId: PU.supId, items: PU.items.filter(function (i) { return i.pid && nz(i.qty) > 0; }), extra: PU.extra, disc: PU.disc, note: PU.note, dueDate: fromDk(PU.dueDate), no: PU.no,
    backdate: PU.date && PU.date < dk(Date.now()) ? fromDk(PU.date) + 12 * 3600000 : 0, hist: !!(PU.date && PU.date < dk(Date.now()) && PU.hist) };
}
ACT.puSavePO = function () {
  puRead(); var d = puDraft();
  if (!d.supId || !d.items.length) return toast('Pilih supplier dan isi barang', true);
  var dk0 = PU._dk; L.savePO(d, PU.id).then(function (id) { puDropDraft(dk0); closeModal(); toast('PO tersimpan'); go(link('purchases', { tab: 'po' })); setTimeout(function () { poSend(id, true); }, 300); });
};
ACT.puReceive = function () {
  puRead(); var d = puDraft();
  if (d.items.some(function (i) { return !nz(i.price); }) && !PU._zeroOk) { PU._zeroOk = true; return toast('Ada barang dengan harga 0. Klik "Barang diterima" sekali lagi kalau memang benar.', true); }
  try {
    var dk0 = PU._dk; L.receivePurchase(d, PU.id, { acc: PU.payAcc, amt: PU.payAmt, fee: PU.payFee }).then(function (id) { puDropDraft(dk0); closeModal(); toast(d.hist ? 'Pembelian lama tercatat. Utang supplier: ' + rp(nz((DB.get('purchases', id) || {}).due)) : 'Barang diterima. Stok & HPP diperbarui.'); go(link('purchases', { tab: 'list' })); setTimeout(function () { puReport(id, 'terima'); }, 80); })
      .catch(function (e) { toast(e.message, true); });
  } catch (e) { toast(e.message, true); }
};
ACT.puView = function (el) {
  var p = DB.get('purchases', el.dataset.id), canPay = can('finance') || isBoss();
  var h = '<div><b>' + esc(p.no) + '</b> ' + puStatus(p) + (p.srcType === 'warga' ? ' <span class="tag">beli dari warga</span>' : '') + '<div class="mu">' + esc(p.supName) + ' · diterima ' + fdt(p.recvDate || p.date) + (p.byName ? ' oleh ' + esc(p.byName) : '') + (p.poNo ? ' · dari ' + esc(p.poNo) : '') + '</div></div>';
  if (p.hist) h += '<div class="alert">📅 Data lama: dicatat untuk utang & riwayat saja. Stok dan saldo tidak diubah saat dicatat (barang sudah termasuk stok awal). Pembayaran utangnya mulai sekarang tetap mengurangi saldo seperti biasa.</div>';
  if (p.verified === false) h += '<div class="alert">Diinput karyawan dari HP, belum dicek. Cocokkan jumlah & harga dengan nota' + (isBoss() ? ', lalu tekan <b>Sudah dicek</b>.' : '.') + '</div>';
  if (p.status === 'batal' && p.voidAt) h += '<div class="alert bad">Dibatalkan ' + fdt(p.voidAt) + ' oleh ' + esc(p.voidBy || '') + (p.voidWhy ? ': ' + esc(p.voidWhy) : '') + '</div>';
  if (p.note) h += '<p class="mu">Catatan: ' + esc(p.note) + '</p>';
  if ((p.itemEdits || []).length) h += '<div class="alert">✏️ Barang/jumlah pernah dikoreksi:' + p.itemEdits.map(function (x) { return '<div class="mu">' + fdt(x.at) + ' oleh ' + esc(x.by) + ': ' + esc(x.chg || '-') + ' · total ' + rp(x.from) + ' → <b>' + rp(x.to) + '</b>' + (x.why ? ' (' + esc(x.why) + ')' : '') + '</div>'; }).join('') + '</div>';
  if (p.photo) h += '<img src="' + esc(p.photo) + '" data-act="photoView" style="max-height:140px;border-radius:8px;cursor:zoom-in">';
  h += '<div class="tw"><table style="margin-top:8px"><tr><th>Barang</th><th class="num">Jumlah</th><th class="num">Harga</th><th class="num">HPP / satuan dasar</th><th>Kedaluwarsa</th></tr>';
  p.items.forEach(function (i) { var pr = prod(i.pid); h += '<tr><td>' + esc(i.name) + '</td><td class="num">' + num(i.qty) + ' ' + esc(i.unit) + '</td><td class="num">' + rp(i.price) + '</td><td class="num">' + rp(i.landed) + ' / ' + esc(pr ? baseUnit(pr) : '') + '</td><td>' + (i.exp ? fdate(fromDk(i.exp)) : '-') + '</td></tr>'; });
  var ex = p.extra || {};
  h += '</table></div><table><tr><td>Subtotal</td><td class="num">' + rp(p.subtotal) + '</td></tr>' + (ex.ongkir ? '<tr><td>Ongkir</td><td class="num">' + rp(ex.ongkir) + '</td></tr>' : '') + (ex.bongkar ? '<tr><td>Bongkar muat</td><td class="num">' + rp(ex.bongkar) + '</td></tr>' : '') +
    (ex.lain ? '<tr><td>Biaya lain</td><td class="num">' + rp(ex.lain) + '</td></tr>' : '') + (p.disc ? '<tr><td>Diskon</td><td class="num">-' + rp(p.disc) + '</td></tr>' : '') + '<tr><td><b>Total</b></td><td class="num"><b>' + rp(p.total) + '</b></td></tr>' +
    (p.returned ? '<tr><td class="bad">Diretur</td><td class="num bad">−' + rp(p.returned) + '</td></tr><tr><td><b>Total setelah retur</b></td><td class="num"><b>' + rp(p.total - p.returned) + '</b></td></tr>' : '') + '</table>';
  var rets = sortBy(DB.all('returns').filter(function (r) { return r.purchaseId === p.id && !r.void; }), function (r) { return r.date; });
  if (rets.length) h += '<h3 style="margin-top:12px">Riwayat retur</h3><table>' + rets.map(function (r) {
    return '<tr><td>' + fdt(r.date) + '<div class="mu">' + esc(r.no) + (r.note ? ' · ' + esc(r.note) : '') + '</div></td><td>' + r.items.map(function (i) { return esc(i.name) + ' ' + num(i.qty) + ' ' + esc(i.unit); }).join('<br>') + '</td><td class="num">' + rp(r.amount) +
      '<div class="mu">' + (r.cut ? 'potong utang ' + rp(r.cut) : '') + (r.cut && r.refund ? ' · ' : '') + (r.refund ? (r.acc === DP_ACC ? 'jadi uang muka di supplier ' : 'uang masuk ' + esc(accName(r.acc)) + ' ') + rp(r.refund) : '') + '</div></td></tr>';
  }).join('') + '</table>';
  h += '<h3 style="margin-top:12px">Riwayat pembayaran</h3>' + ((p.pays || []).length ? '<table>' + p.pays.map(function (x) { return '<tr><td>' + fdt(x.date) + '</td><td>' + esc(accName(x.acc)) + '</td><td class="num">' + rp(x.amt) + '</td></tr>'; }).join('') + '</table>' : '<p class="mu">Belum ada pembayaran.</p>');
  if (p.due > 0) h += '<div class="alert">Sisa utang <b>' + rp(p.due) + '</b>, jatuh tempo ' + fdate(p.dueDate) + '</div>';
  h += '<div class="row end">' + (p.verified === false && isBoss() ? '<button class="btn g" data-act="puVerify" data-id="' + p.id + '">✔ Sudah dicek</button>' : '') + (p.status === 'diterima' ? '<button class="btn o" data-act="puReportBtn" data-id="' + p.id + '">💬 Laporan WA</button>' : '') + (p.status === 'diterima' ? '<button class="btn o" data-act="puRet" data-id="' + p.id + '">Retur ke supplier</button>' : '') + (p.status === 'diterima' && isBoss() ? '<button class="btn o" data-act="puReprice" data-id="' + p.id + '">✏️ Koreksi harga</button>' : '') + (p.status === 'diterima' && isBoss() ? '<button class="btn o" data-act="puItemsEdit" data-id="' + p.id + '">✏️ Ubah barang & jumlah</button>' : '') + (p.status === 'diterima' && isBoss() && !p.hist ? '<button class="btn r" data-act="puVoid" data-id="' + p.id + '">Batalkan pembelian</button>' : '') + (p.due > 0 && canPay ? '<button class="btn" data-act="puPay" data-id="' + p.id + '">Bayar / cicil</button>' : '') + '</div>';
  modal('Detail pembelian', h, true);
};
/* laporan WhatsApp setelah barang diterima / supplier dibayar */
function supHello(p) { var s = DB.get('suppliers', p.supId) || {}; return s.contact || s.name || p.supName || ''; }
function puReportText(p, kind, r, forSup) {
  var st = S(), t = '';
  var items = p.items.map(function (i) { return '• ' + i.name + ': ' + num(i.qty) + ' ' + i.unit + (forSup ? '' : ' @' + rp(i.price)); }).join('\n');
  var pays = (p.pays || []).map(function (x) { return fdate(x.date) + ' ' + rp(x.amt) + ' (' + accName(x.acc) + ')'; }).join('\n');
  if (kind === 'bayar') {
    if (forSup) return 'Assalamualaikum ' + supHello(p) + ',\n\nKami dari ' + st.storeName + ' sudah membayar ' + rp(r.amt) + ' untuk nota ' + p.no + ' (' + fdate(p.recvDate || p.date) + ') via ' + accName(r.acc) + '.\n' + (p.due > 0 ? 'Sisa tagihan: ' + rp(p.due) + ', jatuh tempo ' + fdate(p.dueDate) + '.' : 'Tagihan nota ini sudah LUNAS.') + '\n\nMohon dicek. Terima kasih 🙏';
    t = '💸 *PEMBAYARAN SUPPLIER*\n' + st.storeName + '\n\nSupplier: ' + p.supName + '\nNota: ' + p.no + '\nDibayar: *' + rp(r.amt) + '* via ' + accName(r.acc) + '\nTotal nota: ' + rp(p.total) + '\nSudah dibayar: ' + rp(p.paid) + '\n' + (p.due > 0 ? 'Sisa utang: *' + rp(p.due) + '* (jatuh tempo ' + fdate(p.dueDate) + ')' : 'Status: *LUNAS*') + '\n\nRiwayat bayar:\n' + pays;
  } else {
    if (forSup) return 'Assalamualaikum ' + supHello(p) + ',\n\nBarang dari ' + p.supName + ' sudah kami terima (' + fdt(p.recvDate || p.date) + '):\n' + items + '\n\nTotal: ' + rp(p.total) + (p.due > 0 ? '\nAkan kami bayar paling lambat ' + fdate(p.dueDate) + '.' : '\nSudah dibayar lunas.') + '\n\nTerima kasih 🙏\n' + st.storeName;
    t = '📦 *BARANG DITERIMA*\n' + st.storeName + '\n\nSupplier: ' + p.supName + '\nNota: ' + p.no + (p.poNo ? ' (PO ' + p.poNo + ')' : '') + '\nWaktu: ' + fdt(p.recvDate || p.date) + '\n\n' + items + '\n\nTotal: *' + rp(p.total) + '*\nDibayar: ' + rp(p.paid) + '\n' + (p.due > 0 ? 'Utang: *' + rp(p.due) + '* (jatuh tempo ' + fdate(p.dueDate) + ')' : 'Status: LUNAS');
  }
  return t + '\n\nDicatat oleh: ' + (ME.name || ME.email);
}
function puReport(id, kind, r) {
  var p = DB.get('purchases', id); if (!p) return;
  var sup = DB.get('suppliers', p.supId) || {}, own = S().ownerWa;
  if (kind === 'bayar' && !r) { var last = (p.pays || [])[(p.pays || []).length - 1]; if (!last) kind = 'terima'; else r = last; }
  modal(kind === 'bayar' ? 'Kirim laporan pembayaran' : 'Kirim laporan penerimaan barang', '<pre id="puRepTxt" style="white-space:pre-wrap;background:#f5faf7;padding:10px;border-radius:8px;font-size:13px">' + esc(puReportText(p, kind, r)) + '</pre>' +
    '<div class="row end"><button class="btn o" data-act="puRepCopy">📋 Salin</button>' + (own ? '<a class="btn g" target="_blank" rel="noopener" href="' + esc(waLink(own, puReportText(p, kind, r))) + '">💬 Laporkan ke Owner</a>' : '<span class="mu">Isi "No. WA owner untuk laporan" di Pengaturan → Toko</span>') +
    (sup.wa ? '<a class="btn o" target="_blank" rel="noopener" href="' + esc(waLink(sup.wa, puReportText(p, kind, r, true))) + '">Kirim ke supplier</a>' : '') + '<button class="btn o" data-act="closeModal">Tutup</button></div>');
}
ACT.puRepCopy = function () {
  var t = $('puRepTxt').textContent;
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Laporan disalin, tinggal tempel di WhatsApp'); }, function () {
    var r = document.createRange(); r.selectNodeContents($('puRepTxt')); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    try { document.execCommand('copy'); toast('Laporan disalin'); } catch (e) { toast('Tekan lama teks untuk menyalin', true); }
  });
};
ACT.puReportBtn = function (el) { var p = DB.get('purchases', el.dataset.id); puReport(p.id, (p.pays || []).length && p.paid > 0 ? 'bayar' : 'terima'); };
/* ---------- uang muka / pre-order ---------- */
function payAccOpts(supId) {
  var sp = DB.get('suppliers', supId), o = accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; });
  if (sp && nz(sp.dp) > 0) o.unshift({ v: DP_ACC, l: '💰 Potong uang muka supplier (sisa ' + rp(sp.dp) + ')' });
  return o;
}
// pre-order: berapa yang sudah datang sejak uang muka dibayar
function dpPlans(sp) {
  // beberapa pesanan untuk produk yang sama dihitung berurutan (yang dicatat lebih dulu terpenuhi lebih dulu)
  var pls = (sp.dpLog || []).filter(function (e) { return e.plan && e.plan.pid && !e.plan.done; }), pool = {};
  return pls.map(function (e) {
    var pl = e.plan, p = prod(pl.pid), f = nz(pl.f) || 1;
    if (pool[pl.pid] == null) {
      var from = Math.min.apply(null, pls.filter(function (x) { return x.plan.pid === pl.pid; }).map(function (x) { return nz(x.plan.from) || x.date; })), got = 0;
      DB.all('purchases').forEach(function (pu) { if (pu.supId === sp.id && pu.status === 'diterima' && nz(pu.recvDate || pu.date) >= from) (pu.items || []).forEach(function (it) { if (it.pid === pl.pid) got += nz(it.base); }); });
      pool[pl.pid] = got;
    }
    var need = nz(pl.qty) * f, take = Math.min(need, pool[pl.pid]); pool[pl.pid] = r2(pool[pl.pid] - take);
    return { e: e, p: p, qty: nz(pl.qty), unit: pl.unit || (p ? baseUnit(p) : ''), price: nz(pl.price), got: r2(take / f), rest: r2(Math.max(0, nz(pl.qty) - take / f)) };
  });
}
// pre-order aktif untuk produk ini di supplier ini (urut tahap)
function puPlanFor(supId, pid) { var sp = DB.get('suppliers', supId); return sp && pid ? dpPlans(sp).filter(function (x) { return x.e.plan.pid === pid && x.rest > 0 && x.price; }) : []; }
function puPlanHint(it, p) {
  var pl = puPlanFor(PU.supId, it.pid); if (!pl.length || !p) return '';
  var f = unitOf(p, it.unit).f, q = nz(it.qty) * f, first = pl[0], firstLeft = first.rest * (nz(first.e.plan.f) || 1);
  return '<div class="mu" style="font-size:12px;color:var(--gold,#9a6b00)">📦 Pre-order: ' + pl.map(function (x) { return 'sisa <b>' + num(x.rest) + ' ' + esc(x.unit) + '</b> @' + rp(x.price); }).join(', lalu ') +
    (q > firstLeft + 1e-9 && pl.length > 1 ? '<br>⚠️ Melebihi sisa tahap pertama. Pecah jadi 2 baris: ' + num(first.rest) + ' ' + esc(first.unit) + ' @' + rp(first.price) + ' + sisanya @' + rp(pl[1].price) + '.' : '') + '</div>';
}
function dpCard() {
  var sps = DB.all('suppliers').filter(function (x) { return nz(x.dp) > 0.5 || dpPlans(x).some(function (pl) { return pl.rest > 0; }); });
  var h = '<div class="card"><div class="row"><h3 style="margin:0;flex:1">💰 Uang muka / pre-order supplier</h3>' + (isBoss() ? '<button class="btn o sm" data-act="dpNew">+ Bayar uang muka</button>' : '') + '</div>';
  if (!sps.length) return h + '<p class="mu" style="margin:6px 0 0">Belum ada. Pakai saat membayar supplier lebih dulu lalu barangnya dikirim bertahap (misal bayar Rp8 juta untuk 500 rak, datang 100 rak per kiriman).</p></div>';
  return h + '<div class="tw"><table class="stack"><tr><th>Supplier</th><th class="num">Sisa uang muka</th><th>Pre-order</th><th></th></tr>' + sps.map(function (x) {
    var pls = dpPlans(x);
    var dpFrom = Math.min.apply(null, (x.dpLog || []).filter(function (e) { return e.amt > 0; }).map(function (e) { return e.plan && e.plan.from ? Math.min(e.plan.from, e.date) : e.date; }).concat([Infinity]));
    var dues = nz(x.dp) > 0 ? sortBy(DB.all('purchases').filter(function (pu) { return pu.supId === x.id && pu.status === 'diterima' && nz(pu.due) > 0 && nz(pu.recvDate || pu.date) >= dpFrom; }), function (pu) { return pu.recvDate || pu.date; }) : [];
    var dueTxt = dues.length ? '<div class="alert" style="margin:6px 0 0;font-size:13px">⚠️ Utang ' + rp(sum(dues, function (pu) { return pu.due; })) + ' (' + dues.map(function (pu) { return esc(pu.no); }).join(', ') + ') <b>belum dipotong</b> dari uang muka. ' + (isBoss() ? '<button class="btn sm" data-act="puPay" data-id="' + dues[0].id + '">Potong ' + rp(Math.min(nz(dues[0].due), nz(x.dp))) + ' sekarang</button>' : '') + '</div>' : '';
    var pv = r2(sum(pls, function (pl) { return pl.rest * pl.price; })), gap = r2(nz(x.dp) - pv);
    if (pls.some(function (pl) { return pl.price; }) && Math.abs(gap) > 1000) dueTxt += '<div class="alert" style="margin:6px 0 0;font-size:13px">ℹ️ Sisa pesanan senilai <b>' + rp(pv) + '</b>, sisa uang muka <b>' + rp(x.dp) + '</b> (' + (gap < 0 ? 'kurang ' : 'lebih ') + rp(Math.abs(gap)) + '). Biasanya karena supplier mengirim produk lain / harga berubah. ' + (isBoss() ? '<button class="btn sm" data-act="dpPlanEdit" data-id="' + x.id + '">✏️ Sesuaikan pesanan</button>' : '') + '</div>';
    return '<tr><td class="stH"><b>' + esc(x.name) + '</b></td><td class="num" data-l="Sisa uang muka"><b>' + rp(x.dp) + '</b></td><td data-l="Pre-order">' + (pls.length ? pls.map(function (pl) { return esc(pl.p ? pl.p.name : '') + (pl.price ? ' @' + rp(pl.price) : '') + ': datang <b>' + num(pl.got) + '</b> / ' + num(pl.qty) + ' ' + esc(pl.unit) + ' · sisa <b>' + num(pl.rest) + ' ' + esc(pl.unit) + '</b>'; }).join('<br>') : '<span class="mu">–</span>') + dueTxt + '</td>' +
      '<td style="text-align:right"><button class="btn o sm" data-act="dpHist" data-id="' + x.id + '">Riwayat</button></td></tr>';
  }).join('') + '</table></div><p class="mu" style="font-size:12px;margin:6px 0 0">Saat barang datang: Pembelian → catat barangnya → <b>Dari akun: 💰 Potong uang muka supplier</b>. Sisa uang muka berkurang otomatis.</p></div>';
}
ACT.dpNew = function (el) {
  var sid = el && el.dataset && el.dataset.id || '', sups = sortBy(DB.all('suppliers').filter(function (x) { return x.active !== false; }), function (x) { return x.name; });
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return p.name; });
  modal('Bayar uang muka (pre-order) ke supplier', '<p class="mu">Uang keluar dari akun, tapi <b>bukan biaya</b>: tercatat sebagai uang muka di supplier. Setiap barang datang, nilainya dipotong dari uang muka ini.</p><div class="fr">' +
    fld('Supplier', '<select id="dpS">' + opt(sups.map(function (x) { return { v: x.id, l: x.name + (nz(x.dp) ? ' (sisa ' + rp(x.dp) + ')' : '') }; }), sid, 'Pilih supplier') + '</select>') +
    fld('Dibayar dari akun', '<select id="dpA">' + opt([{ v: '__prev', l: '⏮ Sudah dibayar sebelumnya (saldo akun tidak berubah)' }].concat(accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; })), accFor('transfer')) + '</select>') + '</div>' +
    '<div class="mu" id="dpPrevI" style="font-size:12px;margin:-4px 0 6px"></div>' +
    '<p style="margin:10px 0 4px"><b>Pesanan (boleh dikosongkan)</b> — untuk memantau berapa yang sudah datang</p><div class="fr">' +
    fld('Produk', '<select id="dpP">' + opt(ps.map(function (p) { return { v: p.id, l: p.name }; }), '', 'Tidak diisi') + '</select>') + fld('Satuan', '<select id="dpU"></select>') +
    fld('Jumlah dipesan', '<input type="number" step="any" id="dpQ" placeholder="misal 500">') + fld('Harga per satuan', '<input type="number" step="any" id="dpH" placeholder="misal 16000">') + fld('Hitung kiriman mulai tanggal', '<input type="date" id="dpF" value="' + new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10) + '">') + '</div>' +
    '<div class="fr">' + fld('Jumlah uang muka (Rp)', '<input type="number" step="any" id="dpM" placeholder="misal 8000000">') + fld('Keterangan', '<input id="dpN" placeholder="misal: pre-order telur Des">') + '</div>' +
    '<div class="row end"><button class="btn" id="dpGo">Simpan uang muka</button></div>');
  function units() { var p = prod($('dpP').value); $('dpU').innerHTML = p ? opt(unitsOf(p).map(function (u) { return { v: u.n, l: u.n }; }), p.buyUnit || unitsOf(p)[unitsOf(p).length - 1].n) : ''; }
  function calc() { var q = nz($('dpQ').value), hh = nz($('dpH').value); if (q && hh && !$('dpM').dataset.touched) $('dpM').value = Math.round(q * hh); }
  $('dpA').onchange = function () { $('dpPrevI').innerHTML = this.value === '__prev' ? 'Untuk uang muka yang <b>sudah dibayar dulu</b> tapi belum tercatat. Hanya mencatat sisa uang Anda di supplier, saldo rekening tidak berkurang.' : ''; };
  $('dpP').onchange = units; $('dpQ').oninput = calc; $('dpH').oninput = calc; $('dpM').oninput = function () { this.dataset.touched = 1; };
  $('dpGo').onclick = function () {
    var p = prod($('dpP').value), u = p ? unitOf(p, $('dpU').value) : null;
    var plan = p && nz($('dpQ').value) > 0 ? { pid: p.id, unit: u.n, f: u.f, qty: nz($('dpQ').value), price: nz($('dpH').value), from: $('dpF').value ? new Date($('dpF').value + 'T00:00').getTime() : 0 } : null;
    try { L.supPrepay($('dpS').value, $('dpA').value, $('dpM').value, $('dpN').value, plan).then(function () { closeModal(); toast('Uang muka tersimpan'); }); } catch (e) { toast(e.message, true); }
  };
};
ACT.dpHist = function (el) {
  var x = DB.get('suppliers', el.dataset.id), log = (x.dpLog || []).slice().reverse(), pls = dpPlans(x);
  var h = '<div class="grid g2"><div class="stat"><div class="k">Sisa uang muka</div><div class="v">' + rp(x.dp) + '</div></div>' + (pls.length ? '<div class="stat"><div class="k">Pre-order</div>' + pls.map(function (pl) { return '<div>' + esc(pl.p ? pl.p.name : '') + (pl.price ? ' @' + rp(pl.price) : '') + ': ' + num(pl.got) + ' / ' + num(pl.qty) + ' ' + esc(pl.unit) + '</div><div class="s">sisa ' + num(pl.rest) + ' ' + esc(pl.unit) + '</div>'; }).join('') + '</div>' : '') + '</div>' +
    '<div class="tw" style="margin-top:10px"><table><tr><th>Tanggal</th><th>Keterangan</th><th class="num">Uang muka</th></tr>' + log.map(function (e) { return '<tr><td>' + fdt(e.date) + '</td><td>' + esc(e.note || '') + (e.refNo ? ' <span class="mu">' + esc(e.refNo) + '</span>' : '') + (e.plan ? '<div class="mu">pesan ' + num(e.plan.qty) + ' ' + esc(e.plan.unit) + (e.plan.price ? ' @' + rp(e.plan.price) : '') + '</div>' : '') + '</td><td class="num ' + (e.amt < 0 ? 'bad' : 'ok') + '">' + (e.amt > 0 ? '+' : '') + rp(e.amt) + '</td></tr>'; }).join('') + '</table>' + (log.length ? '' : empty('Belum ada riwayat')) + '</div>' +
    (isBoss() ? '<div class="row end"><button class="btn o" data-act="dpRefund" data-id="' + x.id + '">Uang muka dikembalikan</button>' + (pls.length ? '<button class="btn o" data-act="dpPlanEdit" data-id="' + x.id + '">✏️ Ubah pesanan</button><button class="btn o" data-act="dpDone" data-id="' + x.id + '">Tandai pre-order selesai</button>' : '') + '<button class="btn" data-act="dpNew" data-id="' + x.id + '">+ Tambah uang muka</button></div>' : '');
  modal('Uang muka · ' + x.name, h);
};
ACT.dpRefund = function (el) {
  var x = DB.get('suppliers', el.dataset.id);
  modal('Uang muka dikembalikan · ' + x.name, '<p>Sisa uang muka: <b>' + rp(x.dp) + '</b></p><div class="fr">' + fld('Jumlah dikembalikan', '<input type="number" step="any" id="drA" value="' + Math.max(0, nz(x.dp)) + '">') +
    fld('Masuk ke akun', '<select id="drC">' + opt(accs().map(function (a) { return { v: a.id, l: a.name }; }), accFor('transfer')) + '</select>') + '</div>' + fld('Keterangan', '<input id="drN" placeholder="misal: pre-order dibatalkan">') + '<div class="row end"><button class="btn" id="drGo">Simpan</button></div>');
  $('drGo').onclick = function () { try { L.supDpRefund(x.id, $('drC').value, $('drA').value, $('drN').value).then(function () { closeModal(); toast('Tersimpan'); }); } catch (e) { toast(e.message, true); } };
};
ACT.dpDone = function (el) {
  var x = DB.get('suppliers', el.dataset.id);
  confirmBox('Tandai semua pre-order ' + x.name + ' selesai? (sisa uang muka tetap tercatat)', 'Selesai', function () { DB.upd('suppliers', x.id, { dpLog: (x.dpLog || []).map(function (e) { return e.plan ? Object.assign({}, e, { plan: Object.assign({}, e.plan, { done: Date.now() }) }) : e; }) }).then(function () { closeModal(); toast('Pre-order ditandai selesai'); }); });
};
// tagihan sesuai barang yang sudah laku (dari lot pembelian ini yang sudah keluar)
function puSold(p) {
  if ((p.hist && !p.linked) || p.status !== 'diterima') return null;
  var lots = DB.all('batches').filter(function (b) { return b.ref === p.id && b.src === 'beli'; });
  if (!lots.length) return null;
  var rows = (p.items || []).map(function (it) {
    var ls = lots.filter(function (b) { return b.pid === it.pid; }), got = sum(ls, function (b) { return nz(b.qty); }), rem = sum(ls, function (b) { return Math.max(0, nz(b.rem)); });
    var out = Math.max(0, rq(got - rem)), pr = prod(it.pid);
    // yang keluar karena dikemas ulang belum tentu laku: kurangi bagian hasil kemasan yang masih ada di stok
    var held = 0;
    ls.forEach(function (b) { rpOfLot(b.id).forEach(function (x) { held += x.q * rpHeldFrac(x.r); }); });
    held += nz(rpLegacy(it.pid)[p.id]);
    held = Math.min(out, rq(held));
    out = rq(out - held);
    return { it: it, p: pr, got: got, out: out, held: held, rem: rem, val: r2(out * nz(it.landed)) };
  });
  var val = Math.max(0, Math.round(sum(rows, function (r) { return r.val; }) - nz(p.returned)));
  return { rows: rows, val: val, now: Math.max(0, Math.min(nz(p.due), val - nz(p.paid))) };
}
function puSoldBox(p, x) {
  if (!x) return '<p class="mu" style="font-size:13px">' + (p.hist ? 'Pembelian data lama belum terhubung ke stok, jadi barang yang sudah laku belum bisa dihitung.' + (isBoss() ? ' <a href="#" data-act="puLinkHist">Hubungkan ke stok sekarang</a>' : '') : 'Belum bisa menghitung barang yang laku untuk pembelian ini.') + '</p>';
  var qf = function (pr, v) { return v <= 1e-9 ? '0' : pr ? fmtQty(pr, r2(v)) : num(r2(v)); };
  return '<div class="card flat" style="margin:8px 0"><b>📦 Tagihan sesuai yang sudah laku</b><div class="tw"><table><tr><th>Produk</th><th class="num">Diterima</th><th class="num">Sudah laku</th><th class="num">Sisa di toko</th><th class="num">Nilai laku</th></tr>' +
    x.rows.map(function (r) { return '<tr><td>' + esc(r.p ? r.p.name : r.it.name) + '</td><td class="num">' + esc(qf(r.p, r.got)) + '</td><td class="num"><b>' + esc(qf(r.p, r.out)) + '</b></td><td class="num mu">' + esc(qf(r.p, r.rem)) + (r.held > 1e-9 ? '<div style="font-size:12px">+ ' + esc(qf(r.p, r.held)) + ' sudah dikemas ulang, belum laku</div>' : '') + '</td><td class="num">' + rp(r.val) + '</td></tr>'; }).join('') +
    '</table></div><div class="mu" style="font-size:13px">Nilai laku ' + rp(x.val) + (nz(p.returned) ? ' (sudah dikurangi retur ' + rp(p.returned) + ')' : '') + ' − sudah dibayar ' + rp(p.paid) + ' = <b>' + rp(x.now) + '</b></div>' +
    (p.linked ? '<p class="mu" style="font-size:12px;margin:4px 0 0">🔗 Data lama yang dihubungkan ke stok ' + fdate(p.linked) + '.' + (isBoss() ? ' <a href="#" data-act="puUnlink" data-id="' + p.id + '">Lepas hubungan</a>' : '') + '</p>' : '') +
    '<p class="mu" style="font-size:12px;margin:4px 0 0">"Sudah laku" = barang dari kiriman ini yang sudah keluar (terjual, rusak/hilang), dihitung dari kiriman paling lama lebih dulu. Yang <b>dikemas ulang</b> baru dihitung laku setelah hasil kemasannya terjual. Harga sesuai nota termasuk ongkir/diskon.</p></div>';
}
// rekening supplier di jendela Bayar (bisa disalin / ditambah)
function puBankBox(sid) {
  var sp = DB.get('suppliers', sid) || {}, lines = String(sp.bank || '').split(/\n+/).map(function (t) { return t.trim(); }).filter(Boolean);
  if (!lines.length) return '<div class="card flat" style="margin:8px 0"><b>🏦 Rekening supplier</b><p class="mu" style="margin:4px 0">Belum ada rekening yang dicatat.</p><div class="row"><input id="ppBankNew" placeholder="BRI 1234 5678 a.n. ..." style="flex:1"><button class="btn o sm" data-act="puBankSave" data-id="' + esc(sid) + '">Simpan rekening</button></div></div>';
  return '<div class="card flat" style="margin:8px 0"><b>🏦 Rekening supplier</b>' + lines.map(function (t, i) {
    return '<div class="row" style="margin-top:4px"><span style="flex:1">' + esc(t) + '</span><button class="btn o sm" data-act="puBankCopy" data-t="' + esc(t) + '">Salin no.</button></div>';
  }).join('') + '<div class="mu" style="font-size:12px;margin-top:4px">Ubah/tambah rekening di Pembelian → Supplier &amp; warga → Ubah.</div></div>';
}
ACT.puBankCopy = function (el) {
  var t = el.dataset.t, m = t.match(/\d[\d .-]{4,}\d/), v = m ? m[0].replace(/[ .-]/g, '') : t;
  (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast('Disalin: ' + v); }, function () { toast('Nomor: ' + v); });
};
ACT.puBankSave = function (el) {
  var v = ($('ppBankNew').value || '').trim(); if (!v) return toast('Isi rekeningnya dulu', true);
  DB.upd('suppliers', el.dataset.id, { bank: v }).then(function () { $('ppBank').innerHTML = puBankBox(el.dataset.id); toast('Rekening tersimpan'); });
};
ACT.puLinkHist = function () {
  var plan = L.histLinkPlan(); if (!plan.length) return toast('Tidak ada pembelian data lama yang perlu dihubungkan');
  var qf = function (pr, v) { return v <= 1e-9 ? '0' : pr ? fmtQty(pr, r2(v)) : num(r2(v)); };
  var h = '<p class="mu">Sisa stok yang sekarang belum punya asal supplier (stok awal / opname) dibagi ke pembelian data lama, mulai dari nota <b>terbaru</b>. Nota yang lebih lama dianggap sudah laku duluan. Selisih antara jumlah diterima dan sisa = <b>sudah laku</b>.</p>' +
    '<p class="mu"><b>Tidak ada yang berubah</b> pada jumlah stok, nilai stok, modal (HPP), kas/rekening, maupun utang. Yang bertambah hanya keterangan asal supplier pada stok.</p>';
  plan.forEach(function (x) {
    h += '<div class="card flat" style="margin:8px 0"><b>' + esc(x.p.supName) + '</b> · ' + esc(x.p.no) + ' · ' + fdate(x.p.recvDate || x.p.date) + '<div class="tw"><table><tr><th>Produk</th><th class="num">Diterima</th><th class="num">Sisa sekarang</th><th class="num">Sudah laku</th><th class="num">Nilai laku</th></tr>' +
      x.rows.map(function (r) { var pr = prod(r.it.pid), sold = rq(r.base - r.rem); return '<tr><td>' + esc(pr ? pr.name : r.it.name) + '</td><td class="num">' + esc(qf(pr, r.base)) + '</td><td class="num">' + esc(qf(pr, r.rem)) + '</td><td class="num"><b>' + esc(qf(pr, sold)) + '</b></td><td class="num">' + rp(sold * nz(r.it.landed)) + '</td></tr>'; }).join('') + '</table></div></div>';
  });
  modal('Hubungkan pembelian data lama ke stok', h + '<p class="mu" style="font-size:12px">Bisa dibatalkan per nota lewat <b>Bayar → Lepas hubungan</b>. Sebaiknya lakukan setelah stok disamakan dengan stock opname.</p><div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="plkGo">Hubungkan ' + plan.length + ' nota</button></div>');
  $('plkGo').onclick = function () { this.disabled = true; L.linkHist(plan).then(function (n) { closeModal(); toast(n + ' nota terhubung ke stok'); }); };
};
ACT.puUnlink = function (el) {
  var p = DB.get('purchases', el.dataset.id);
  confirmBox('Lepas hubungan stok untuk ' + p.no + '? Sisa stoknya kembali menjadi stok tanpa supplier (jumlah dan nilai stok tetap).', 'Lepas', function () { L.unlinkHist(p).then(function () { closeModal(); toast('Hubungan dilepas'); }); });
};
ACT.puPay = function (el) {
  var p = DB.get('purchases', el.dataset.id);
  var x = puSold(p);
  modal('Bayar ' + p.supName, '<p>' + esc(p.no) + ' · sisa <b>' + rp(p.due) + '</b> · jatuh tempo ' + fdate(p.dueDate) + '</p><div id="ppBank">' + puBankBox(p.supId) + '</div>' + puSoldBox(p, x) +
    '<div class="row" style="margin-bottom:6px"><button class="btn o sm" id="ppAll">Bayar semua ' + rp(p.due) + '</button>' + (x ? '<button class="btn o sm" id="ppSold"' + (x.now ? '' : ' disabled') + '>Bayar sesuai laku ' + rp(x.now) + '</button>' : '') + '</div>' +
    '<div class="fr">' + fld('Jumlah (boleh cicil)', '<input type="number" step="any" id="ppA" value="' + p.due + '">') +
    fld('Dari akun', '<select id="ppAcc">' + opt(payAccOpts(p.supId), nz((DB.get('suppliers', p.supId) || {}).dp) > 0 ? DP_ACC : accFor('transfer')) + '</select>') + fld('Biaya transfer antar bank (opsional)', '<input type="number" step="any" id="ppFee" placeholder="misal 6500">') + '</div><p class="mu" style="font-size:12px;margin:-4px 0 8px">Biaya transfer ikut keluar dari akun yang sama dan dicatat sebagai biaya operasional (Biaya admin & MDR), bukan pembayaran utang.</p><div class="row end"><button class="btn" id="ppGo">Simpan pembayaran</button></div>');
  $('ppAll').onclick = function () { $('ppA').value = p.due; };
  if ($('ppSold')) $('ppSold').onclick = function () { $('ppA').value = x.now; };
  $('ppGo').onclick = function () { try { L.payPurchase(p, $('ppAcc').value, $('ppA').value, $('ppFee').value).then(function (r) { closeModal(); toast('Pembayaran tersimpan'); setTimeout(function () { puReport(p.id, 'bayar', r); }, 80); }); } catch (e) { toast(e.message, true); } };
};
ACT.puVoid = function (el) {
  var p = DB.get('purchases', el.dataset.id), e = L.voidPurchaseCheck(p); if (e) return toast(e, true);
  var back = {}, dp = 0;
  (p.pays || []).forEach(function (x) { if (x.hist || !x.acc) return; if (x.acc === DP_ACC) dp += nz(x.amt); else back[x.acc] = nz(back[x.acc]) + nz(x.amt); });
  DB.all('returns').filter(function (r) { return r.purchaseId === p.id && !r.void && nz(r.refund) > 0; }).forEach(function (r) { if (r.acc === DP_ACC) dp -= r.refund; else back[r.acc] = nz(back[r.acc]) - r.refund; });
  var li = Object.keys(back).filter(function (a) { return Math.abs(back[a]) > 0.5; }).map(function (a) { return '<li>' + rp(Math.abs(back[a])) + (back[a] > 0 ? ' kembali ke ' : ' keluar dari ') + '<b>' + esc(accName(a)) + '</b></li>'; });
  if (Math.abs(dp) > 0.5) li.push('<li>' + rp(Math.abs(dp)) + (dp > 0 ? ' kembali ke' : ' dikurangi dari') + ' uang muka ' + esc(p.supName) + '</li>');
  if (nz(p.due) > 0) li.push('<li>Utang ke ' + esc(p.supName) + ' berkurang ' + rp(p.due) + '</li>');
  modal('Batalkan pembelian ' + esc(p.no), '<p>Pakai ini kalau pembelian <b>salah input</b> atau <b>tidak jadi</b>. Yang terjadi:</p><ul><li>Stok kembali seperti sebelum pembelian.</li>' + (DB.all('returns').some(function (r) { return r.purchaseId === p.id && !r.void; }) ? '<li>Retur yang pernah dibuat untuk nota ini ikut dibatalkan (tidak perlu dibatalkan satu per satu).</li>' : '') + li.join('') + '<li>Nota hilang dari daftar pembelian (tetap tercatat di log aktivitas).</li></ul>' +
    '<div class="alert">Cocokkan dulu: uang benar-benar sudah kembali / belum ditransfer ke supplier.</div>' + fld('Alasan', '<input id="pvW" placeholder="misal: salah input, tidak jadi beli">') +
    '<div class="row end"><button class="btn r" id="pvGo2">Batalkan pembelian</button></div>');
  $('pvGo2').onclick = function () {
    var w = $('pvW').value.trim(); if (!w) return toast('Isi alasannya', true);
    try { L.voidPurchase(p, w).then(function () { closeModal(); toast('Pembelian ' + p.no + ' dibatalkan'); }); } catch (er) { toast(er.message, true); }
  };
};
ACT.puRet = function (el) {
  var p = DB.get('purchases', el.dataset.id);
  var h = '<table><tr><th>Barang</th><th class="num">Dibeli</th><th>Diretur</th></tr>' + p.items.map(function (i, k) { return '<tr><td>' + esc(i.name) + '</td><td class="num">' + num(i.qty) + ' ' + esc(i.unit) + '</td><td><input type="number" step="any" min="0" class="prQ" data-i="' + k + '" style="width:90px"></td></tr>'; }).join('') + '</table>' +
    (nz(p.due) > 0 ? '<p class="mu">Nilai retur memotong sisa utang (' + rp(p.due) + ') dulu. Kelebihannya dicatat sebagai uang masuk ke akun di bawah.</p>' : '<p class="mu">Nota ini sudah <b>lunas</b>, jadi nilai retur dicatat sebagai <b>uang dikembalikan supplier</b> ke akun di bawah. Pilih akun tempat uangnya benar-benar masuk.</p>') + fld('Uang diterima ke akun', '<select id="prAcc">' + opt(accs().map(function (a) { return { v: a.id, l: a.name }; }).concat([{ v: DP_ACC, l: '🧾 Tidak dikembalikan: jadi uang muka di supplier (potong pembelian berikutnya)' }]), accFor('transfer')) + '</select>') +
    fld('Alasan', '<input id="prN">') + '<div class="row end"><button class="btn" id="prGo">Simpan retur</button></div>';
  modal('Retur ke ' + p.supName, h);
  $('prGo').onclick = function () {
    var lines = []; document.querySelectorAll('.prQ').forEach(function (x) { if (nz(x.value) > 0) lines.push({ i: +x.dataset.i, qty: Math.min(nz(x.value), p.items[+x.dataset.i].qty) }); });
    try {
      var cut0 = nz(p.due), acc = $('prAcc').value;
      L.returnPurchase(p, lines, { acc: acc, note: $('prN').value }).then(function () {
        var r = sortBy(DB.all('returns').filter(function (x) { return x.purchaseId === p.id; }), function (x) { return -x.date; })[0];
        closeModal(); toast('Retur tersimpan: stok berkurang' + (r ? (r.cut ? ', utang −' + rp(r.cut) : '') + (r.refund ? (r.acc === DP_ACC ? ', ' + rp(r.refund) + ' jadi uang muka di supplier' : ', uang ' + rp(r.refund) + ' dicatat masuk ' + accName(r.acc)) : '') : ''));
        ACT.puView({ dataset: { id: p.id } });
      });
    } catch (e) { toast(e.message, true); }
  };
};

/* ---------- supplier ---------- */
function supList(q) {
  var s = (q.s || '').toLowerCase(), ty = q.ty || '', list = sortBy(DB.all('suppliers').filter(function (x) { return (!s || x.name.toLowerCase().indexOf(s) >= 0) && (!ty || (x.type || 'supplier') === ty); }), function (x) { return x.name; });
  var h = '<div class="card row"><input placeholder="Cari supplier / warga" value="' + esc(q.s || '') + '" data-enter="supFind" style="flex:1"><select data-ch="supTy" style="width:auto">' + opt([{ v: 'supplier', l: 'Supplier' }, { v: 'warga', l: 'Warga' }], ty, 'Semua') + '</select><button class="btn a" data-act="supEdit">+ Supplier</button><button class="btn o" data-act="supEdit" data-type="warga">+ Warga</button></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Supplier</th><th>Kontak</th><th>Tempo</th><th class="num">Pembelian (dimuat)</th><th class="num">Utang</th><th></th></tr>';
  list.forEach(function (x) {
    var tot = sum(DB.all('purchases').filter(function (p) { return p.supId === x.id && p.status === 'diterima'; }), function (p) { return p.total; });
    h += '<tr><td><b>' + esc(x.name) + '</b>' + (x.type === 'warga' ? ' <span class="tag">warga</span>' : '') + '<div class="mu">' + esc(x.addr || '') + '</div></td><td>' + esc(x.contact || '') + (x.wa ? '<br><a target="_blank" rel="noopener" href="' + esc(waLink(x.wa)) + '">' + esc(x.wa) + '</a>' : '') + '</td><td>' + (x.terms ? x.terms + ' hari' : '-') + '</td>' +
      '<td class="num">' + rp(tot) + '</td><td class="num ' + (nz(x.due) > 0 ? 'warn' : '') + '">' + rp(x.due) + '</td><td class="row" style="flex-wrap:nowrap"><button class="btn o sm" data-act="supView" data-id="' + x.id + '">Detail</button><button class="btn o sm" data-act="supEdit" data-id="' + x.id + '">Ubah</button></td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Belum ada supplier')) + '</div></div>';
}
ACT.supFind = function (el) { go(link('purchases', { tab: 'sup', s: el.value, ty: CUR.q.ty })); };
ACT.supTy = function (el) { go(link('purchases', { tab: 'sup', ty: el.value })); };
ACT.supEdit = function (el) {
  var inPU = !$('modal').hidden && PU && $('puSup'); if (inPU) puRead();
  var x = el && el.dataset && el.dataset.id ? DB.get('suppliers', el.dataset.id) : {};
  var h = '<div id="supF"><div class="fr">' + fld('Jenis', '<select name="type">' + opt([{ v: 'supplier', l: 'Supplier / toko grosir' }, { v: 'warga', l: 'Warga / perorangan' }], x.type || (el && el.dataset && el.dataset.type) || 'supplier') + '</select>') + fld('Nama', inp('name', x.name)) + fld('Nama kontak', inp('contact', x.contact)) + fld('No. WhatsApp', inp('wa', x.wa, 'tel')) + fld('Tempo pembayaran (hari)', inp('terms', x.terms || 14, 'number')) + '</div>' +
    fld('Alamat', inp('addr', x.addr)) + fld('Rekening bank supplier (satu rekening per baris)', '<textarea name="bank" rows="2" placeholder="BRI 1234 5678 a.n. ...&#10;Mandiri 9876 a.n. ...">' + esc(x.bank || '') + '</textarea>') + fld('Produk yang disuplai / catatan', '<textarea name="notes" rows="2">' + esc(x.notes || '') + '</textarea>') + '</div>' +
    '<div class="row end"><button class="btn" id="supGo">Simpan</button></div>';
  modal(x.id ? 'Ubah supplier' : 'Supplier baru', h);
  $('supGo').onclick = function () {
    var d = formData('supF'); if (!d.name) return toast('Isi nama', true);
    var id = x.id || newId(); if (!x.id) { d.created = Date.now(); d.due = 0; }
    var ops = [{ t: x.id ? 'upd' : 'set', c: 'suppliers', id: id, d: d }]; L.audit(ops, x.id ? 'Ubah supplier' : 'Tambah supplier', d.name);
    DB.commit(ops).then(function () { closeModal(); toast('Supplier tersimpan'); if (inPU) { PU.supId = id; puForm(); } });
  };
};
ACT.supView = function (el) {
  var x = DB.get('suppliers', el.dataset.id), pus = sortBy(DB.all('purchases').filter(function (p) { return p.supId === x.id && p.status === 'diterima'; }), function (p) { return p.recvDate; }, true);
  var prods = {}; pus.forEach(function (p) { p.items.forEach(function (i) { if (!prods[i.pid]) prods[i.pid] = { name: i.name, price: i.price, unit: i.unit, date: p.recvDate }; }); });
  var h = '<p>' + esc(x.contact || '') + ' ' + esc(x.wa || '') + '<br>' + esc(x.addr || '') + '<br>' + esc(x.bank || '').replace(/\n/g, '<br>') + '</p><div class="grid g3"><div class="stat"><div class="k">Total pembelian</div><div class="v">' + rp(sum(pus, function (p) { return p.total; })) + '</div></div>' +
    '<div class="stat"><div class="k">Jumlah pembelian</div><div class="v">' + pus.length + '</div></div><div class="stat"><div class="k">Utang</div><div class="v">' + rp(x.due) + '</div></div>' +
    '<div class="stat"><div class="k">Uang muka (pre-order)</div><div class="v">' + rp(x.dp) + '</div><div class="s"><a href="#" data-act="dpHist" data-id="' + x.id + '">Riwayat / tambah</a></div></div></div>' +
    '<h3 style="margin-top:12px">Harga beli terakhir</h3><table>' + Object.keys(prods).map(function (k) { var o = prods[k]; return '<tr><td>' + esc(o.name) + '</td><td class="num">' + rp(o.price) + ' / ' + esc(o.unit) + '</td><td class="mu">' + fdate(o.date) + '</td></tr>'; }).join('') + '</table>' +
    '<h3 style="margin-top:12px">Riwayat pembelian</h3><table>' + pus.slice(0, 30).map(function (p) { return '<tr class="click" data-act="puView" data-id="' + p.id + '"><td>' + esc(p.no) + '</td><td>' + fdate(p.recvDate) + '</td><td class="num">' + rp(p.total) + '</td><td>' + puStatus(p) + '</td></tr>'; }).join('') + '</table>';
  modal(x.name, h, true);
};

// supplier mengubah harga setelah barang diterima
ACT.puReprice = function (el) {
  var pu = DB.get('purchases', el.dataset.id), cost = canCost();
  var h = '<p class="mu">Ubah harga per satuan sesuai harga baru dari supplier. Jumlah barang tidak berubah.</p><div class="tw"><table class="stack"><tr><th>Barang</th><th class="num">Jumlah</th><th class="num">Harga lama</th><th class="num">Harga baru / satuan</th></tr>' +
    pu.items.map(function (it, i) { return '<tr><td class="stH"><b>' + esc(it.name || (prod(it.pid) || {}).name || '') + '</b></td><td class="num" data-l="Jumlah">' + num(it.qty) + ' ' + esc(it.unit) + '</td><td class="num" data-l="Harga lama">' + rp(it.price) + (it.priceWas != null && it.priceWas !== it.price ? '<div class="mu" style="font-size:11px">awal ' + rp(it.priceWas) + '</div>' : '') + '</td>' +
      '<td class="num" data-l="Harga baru"><input type="number" step="any" inputmode="numeric" class="rpX" data-i="' + i + '" value="' + it.price + '" style="max-width:140px"></td></tr>'; }).join('') + '</table></div>' +
    '<div id="rpP"></div><label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0"><input type="checkbox" id="rpS" checked style="width:auto;margin-top:3px"><span>Perbaiki juga <b>modal penjualan yang sudah terjadi</b> dari barang nota ini (laba laporan ikut disesuaikan)</span></label>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="rpGo">Simpan koreksi harga</button></div>';
  modal('Koreksi harga: ' + pu.no + ' · ' + pu.supName, h);
  function prices() { return [].map.call(document.querySelectorAll('.rpX'), function (x) { return x.value; }); }
  function upd() {
    var ps = prices(), d = { items: pu.items.map(function (it, i) { return { pid: it.pid, unit: it.unit, qty: it.qty, price: ps[i] === '' ? it.price : nz(ps[i]) }; }), extra: pu.extra || {}, disc: pu.disc || 0 };
    var c = L.calcPurchase(d), delta = r2(c.total - nz(pu.total)), plan = L.repricePlan(pu, c), due = r2(nz(pu.due) + delta);
    var remV = sum(plan.lots, function (l) { return l.rem * (l.to - l.from); });
    $('rpP').innerHTML = !delta ? '' : '<table><tr><td>Total nota</td><td class="num">' + rp(pu.total) + ' → <b>' + rp(c.total) + '</b> <span class="' + (delta > 0 ? 'bad' : 'ok') + '">(' + (delta > 0 ? '+' : '') + rp(delta) + ')</span></td></tr>' +
      '<tr><td>Sudah dibayar</td><td class="num">' + rp(pu.paid) + '</td></tr>' +
      '<tr><td>Utang ke supplier (nota ini)</td><td class="num">' + rp(pu.due) + ' → <b>' + rp(Math.max(0, due)) + '</b></td></tr>' +
      (due < 0 ? '<tr><td colspan="2"><div class="alert">Sudah dibayar lebih <b>' + rp(-due) + '</b>. Kelebihan ini dicatat sebagai <b>uang muka (saldo) di supplier</b>, bisa dipotong di pembelian berikutnya atau diminta kembali.</div></td></tr>' : '') +
      (cost ? '<tr><td>Modal stok tersisa dari nota ini</td><td class="num">' + (remV ? (remV > 0 ? '+' : '') + rp(remV) : '-') + '</td></tr>' +
      '<tr><td>Modal barang yang sudah terjual (' + plan.sales.length + ' nota)</td><td class="num">' + (plan.soldDelta ? (plan.soldDelta > 0 ? '+' : '') + rp(plan.soldDelta) + ' <span class="mu">(laba ' + (plan.soldDelta > 0 ? 'turun' : 'naik') + ')</span>' : '-') + '</td></tr>' : '') + '</table>';
  }
  document.querySelectorAll('.rpX').forEach(function (x) { x.oninput = upd; }); upd();
  $('rpGo').onclick = function () {
    var btn = this; btn.disabled = true;
    try { L.repricePurchase(pu, prices(), $('rpS').checked).then(function (r) { closeModal(); toast('Harga dikoreksi' + (r.delta ? ': selisih ' + rp(r.delta) : '') + (r.over ? ', kelebihan bayar ' + rp(r.over) + ' jadi uang muka' : '') + (r.sales ? ', ' + r.sales + ' nota jual diperbaiki' : '')); })
      .catch(function (e) { btn.disabled = false; toast('Gagal: ' + e.message, true); }); }
    catch (e) { btn.disabled = false; toast(e.message, true); }
  };
};

ACT.lotSyncGo = function () {
  var lx = L.lotExcess(); if (!lx.length) return toast('Catatan lot sudah sama dengan stok');
  modal('Samakan sisa kiriman dengan stok', '<p>Aplikasi mencatat <b>sisa barang per kiriman supplier</b> (untuk menghitung "sudah laku" dan modal). Untuk produk di bawah ini, catatan per kiriman <b>lebih banyak</b> dari stok yang ada sekarang. Biasanya karena sebagian barang terjual atau berkurang sebelum pembeliannya dicatat.</p>' +
    '<p>Kalau ditekan <b>Perbaiki</b>, kelebihannya dianggap <b>sudah laku</b>, dimulai dari kiriman paling lama. <b>Stok, uang, dan laporan penjualan tidak berubah.</b> Yang berubah hanya angka "Sudah laku / Sesuai laku" di utang supplier dan modal rata-rata.</p>' +
    '<div class="tw"><table class="stack"><tr><th>Produk</th><th class="num">Catatan per kiriman</th><th class="num">Stok sekarang</th><th class="num">Dianggap sudah laku</th></tr>' +
    lx.map(function (x) { return '<tr><td class="stH"><b>' + esc(x.p.name) + '</b></td><td class="num" data-l="Catatan per kiriman">' + esc(fmtQty(x.p, x.rem)) + '</td><td class="num" data-l="Stok sekarang">' + esc(fmtQty(x.p, x.p.stock)) + '</td><td class="num" data-l="Dianggap sudah laku"><b>' + esc(fmtQty(x.p, x.ex)) + '</b></td></tr>'; }).join('') + '</table></div>' +
    '<p class="mu" style="font-size:12px">Pastikan stok di aplikasi sudah benar (stock opname) sebelum memperbaiki.</p><div class="row end"><button class="btn o" data-act="closeModal">Nanti</button><button class="btn g" id="lsGo">Perbaiki</button></div>');
  $('lsGo').onclick = function () { this.disabled = true; L.lotSync().then(function (n) { closeModal(); toast(n + ' produk diperbaiki'); render(); }); };
};

/* koreksi barang & jumlah pembelian yang sudah diterima */
var PIE = null;
ACT.puItemsEdit = function (el) {
  var p = DB.get('purchases', el.dataset.id); if (!p) return;
  if (DB.all('returns').some(function (r) { return r.purchaseId === p.id && !r.void; })) return toast('Nota ini sudah ada retur. Koreksi lewat retur ke supplier.', true);
  PIE = { id: p.id, rows: p.items.map(function (i) { return { pid: i.pid, unit: i.unit, qty: i.qty, price: i.price, exp: i.exp || '', old: true }; }), why: '' };
  pieDraw();
};
function pieRead() {
  if (!$('pieT')) return;
  PIE.rows = []; document.querySelectorAll('#pieT tr[data-i]').forEach(function (tr) {
    var pid = tr.querySelector('.pieP').value, p = prod(pid), u = tr.querySelector('.pieU').value, i = +tr.dataset.i, prev = PIE._rows[i] || {};
    if (p && (prev.pid !== pid || !u)) u = p.buyUnit || unitsOf(p)[unitsOf(p).length - 1].n;
    var pr = tr.querySelector('.pieR').value; if (p && prev.pid !== pid) pr = p.lastBuy ? r2(nz(p.lastBuy) * unitOf(p, u).f) : '';
    PIE.rows.push({ pid: pid, unit: u, qty: tr.querySelector('.pieQ').value, price: pr, exp: prev.pid === pid ? prev.exp : '', old: prev.old && prev.pid === pid });
  });
  PIE.why = $('pieW').value;
}
function pieDraw() {
  var p = DB.get('purchases', PIE.id), ps = sortBy(DB.all('products').filter(function (x) { return x.active !== false; }), function (x) { return x.name; });
  PIE._rows = PIE.rows.slice();
  var c = L.calcPurchase({ items: PIE.rows.filter(function (r) { return r.pid && nz(r.qty) > 0; }), extra: p.extra, disc: p.disc });
  var ob = {}, nb = {}; p.items.forEach(function (it) { ob[it.pid] = rq(nz(ob[it.pid]) + nz(it.base)); }); c.items.forEach(function (it) { nb[it.pid] = rq(nz(nb[it.pid]) + it.base); });
  var diffs = Object.keys(Object.assign({}, ob, nb)).map(function (pid) { return { p: prod(pid), d: rq(nz(nb[pid]) - nz(ob[pid])) }; }).filter(function (x) { return x.p && Math.abs(x.d) > 1e-9; });
  var paid = nz(p.paid), due = c.total - paid;
  var h = '<p class="mu">' + esc(p.no) + ' · ' + esc(p.supName) + '. Ganti produk, ubah jumlah, tambah atau hapus baris. Hanya <b>selisihnya</b> yang masuk/keluar stok. Harga barang yang sudah ada diubah lewat <b>✏️ Koreksi harga</b>.</p>' +
    '<div class="tw"><table id="pieT"><tr><th>Produk</th><th>Jumlah</th><th>Satuan</th><th>Harga / satuan</th><th class="num">Subtotal</th><th></th></tr>' +
    PIE.rows.map(function (r, i) { var pp = prod(r.pid);
      return '<tr data-i="' + i + '"><td><select class="pieP" data-ch="pieCh" style="min-width:160px">' + opt(ps.map(function (x) { return { v: x.id, l: x.name }; }), r.pid, 'Pilih produk') + '</select></td>' +
        '<td><input type="number" step="any" class="pieQ" value="' + esc(r.qty) + '" data-ch="pieCh" style="width:80px"></td>' +
        '<td><select class="pieU" data-ch="pieCh">' + (pp ? opt(unitsOf(pp).map(function (u) { return u.n; }), r.unit) : '') + '</select></td>' +
        '<td><input type="number" step="500" class="pieR" value="' + esc(r.price) + '" data-ch="pieCh" style="width:110px"' + (r.old ? ' readonly title="Ubah lewat Koreksi harga"' : '') + '></td>' +
        '<td class="num">' + rp(nz(r.qty) * nz(r.price)) + '</td><td><button class="icon" data-act="pieDel" data-i="' + i + '">✕</button></td></tr>'; }).join('') + '</table></div>' +
    '<button class="btn o sm" data-act="pieAdd">+ Barang</button>' +
    '<div class="card flat" style="margin-top:10px"><b>Perubahan stok:</b> ' + (diffs.length ? diffs.map(function (x) { var neg = x.d < 0 && nz(x.p.stock) + x.d < 0; return '<span class="' + (x.d > 0 ? 'ok' : 'bad') + '">' + esc(x.p.name) + ' ' + (x.d > 0 ? '+' : '') + esc(fmtQty(x.p, x.d)) + '</span>' + (neg ? ' <span class="bad">(stok jadi minus)</span>' : ''); }).join(' · ') : '<span class="mu">tidak ada</span>') + (p.hist ? '<div class="mu">Pembelian data lama: stok tidak diubah, hanya nota & utangnya.</div>' : '') +
    '<div style="margin-top:6px">Total <b>' + rp(p.total) + ' → ' + rp(c.total) + '</b> · sudah dibayar ' + rp(paid) + ' · ' + (due >= 0 ? 'sisa utang <b>' + rp(due) + '</b>' : '<b class="warn">kelebihan bayar ' + rp(-due) + '</b> → jadi uang muka di ' + esc(p.supName)) + '</div></div>' +
    fld('Alasan', '<input id="pieW" value="' + esc(PIE.why) + '" placeholder="misal: salah input jumlah, produk tertukar">') +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="pieGo">Simpan koreksi</button></div>';
  modal('✏️ Ubah barang & jumlah: ' + p.no, h, true);
  $('pieGo').onclick = function () {
    pieRead(); if (!PIE.why.trim()) return toast('Isi alasannya', true);
    if (PIE.rows.some(function (r) { return r.pid && nz(r.qty) > 0 && !nz(r.price); }) && !PIE._zero) { PIE._zero = true; return toast('Ada barang dengan harga 0. Tekan Simpan sekali lagi kalau memang benar.', true); }
    try { L.editPurchaseItems(DB.get('purchases', PIE.id), PIE.rows, PIE.why.trim()).then(function (r) { closeModal(); toast('Pembelian dikoreksi' + (r.over ? '. Kelebihan bayar ' + rp(r.over) + ' jadi uang muka' : '')); rerender(); }).catch(function (e) { toast('Gagal: ' + e.message, true); }); } catch (e) { toast(e.message, true); }
  };
}
ACT.pieCh = function () { pieRead(); pieDraw(); };
ACT.pieAdd = function () { pieRead(); PIE.rows.push({ pid: '', unit: '', qty: '', price: '', exp: '' }); pieDraw(); };
ACT.pieDel = function (el) { pieRead(); PIE.rows.splice(+el.dataset.i, 1); pieDraw(); };

/* ubah pesanan pre-order: supplier mengirim produk lain / harga berubah → jumlah atau harga pesanan disesuaikan supaya cocok dengan sisa uang muka */
ACT.dpPlanEdit = function (el) {
  var x = DB.get('suppliers', el.dataset.id), pls = dpPlans(x); if (!pls.length) return toast('Tidak ada pesanan aktif', true);
  var h = '<p class="mu">Sisa uang muka di ' + esc(x.name) + ': <b>' + rp(x.dp) + '</b>. Ubah <b>jumlah dipesan</b> atau <b>harga</b> pesanan yang belum datang. Jumlah yang sudah datang tidak berubah. Uang muka tidak berubah.</p>' +
    '<div class="tw"><table class="stack"><tr><th>Pesanan</th><th class="num">Sudah datang</th><th>Jumlah dipesan</th><th>Harga / satuan</th><th class="num">Sisa</th><th class="num">Nilai sisa</th></tr>' +
    pls.map(function (pl, i) { return '<tr><td class="stH"><b>' + esc(pl.p ? pl.p.name : '') + '</b><div class="mu">' + fdate(pl.e.date) + '</div></td><td class="num" data-l="Sudah datang">' + num(pl.got) + ' ' + esc(pl.unit) + '</td>' +
      '<td data-l="Jumlah dipesan"><input type="number" step="any" class="dpeQ" data-i="' + i + '" value="' + pl.qty + '" style="width:90px"> ' + esc(pl.unit) + '</td><td data-l="Harga"><input type="number" step="any" class="dpeH" data-i="' + i + '" value="' + pl.price + '" style="width:110px"></td>' +
      '<td class="num" data-l="Sisa" id="dpeR' + i + '"></td><td class="num" data-l="Nilai sisa" id="dpeV' + i + '"></td></tr>'; }).join('') + '</table></div>' +
    '<div id="dpeT" class="card flat" style="margin-top:8px"></div><div class="row" style="gap:6px"><button class="btn o sm" id="dpeFit">Sesuaikan otomatis: kurangi pesanan terakhir agar senilai sisa uang muka</button></div>' +
    fld('Alasan', '<input id="dpeW" placeholder="misal: dikirim 20 rak telur bebek sebagai ganti">') +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="dpeGo">Simpan pesanan</button></div>';
  modal('✏️ Ubah pesanan · ' + x.name, h, true);
  function val(i) { return { q: nz(document.querySelector('.dpeQ[data-i="' + i + '"]').value), h: nz(document.querySelector('.dpeH[data-i="' + i + '"]').value) }; }
  function upd() {
    var tot = 0, bad = false;
    pls.forEach(function (pl, i) { var v = val(i), rest = Math.max(0, r2(v.q - pl.got)); if (v.q < pl.got - 1e-9) bad = true; tot += rest * v.h; $('dpeR' + i).innerHTML = num(rest) + ' ' + esc(pl.unit); $('dpeV' + i).innerHTML = rp(rest * v.h); });
    var g = r2(nz(x.dp) - tot);
    $('dpeT').innerHTML = 'Nilai sisa pesanan <b>' + rp(tot) + '</b> · sisa uang muka <b>' + rp(x.dp) + '</b> · ' + (Math.abs(g) <= 1000 ? '<span class="ok">cocok ✔</span>' : '<span class="' + (g < 0 ? 'bad' : 'warn') + '">' + (g < 0 ? 'pesanan lebih besar ' : 'uang muka lebih ') + rp(Math.abs(g)) + '</span>' + (g > 0 ? ' <span class="mu">(sisa uang muka bisa untuk kiriman lain atau diminta kembali)</span>' : '')) + (bad ? '<div class="bad">Jumlah dipesan tidak boleh lebih kecil dari yang sudah datang.</div>' : '');
    return !bad;
  }
  document.querySelectorAll('.dpeQ,.dpeH').forEach(function (i) { i.oninput = upd; }); upd();
  $('dpeFit').onclick = function () { // kurangi dari pesanan terakhir ke depan sampai nilai sisa = sisa uang muka
    var over = 0; pls.forEach(function (pl, i) { var v = val(i); over += Math.max(0, v.q - pl.got) * v.h; }); over = r2(over - nz(x.dp));
    for (var i = pls.length - 1; i >= 0 && over > 0.5; i--) { var v = val(i); if (!v.h) continue; var rest = Math.max(0, v.q - pls[i].got), cut = Math.min(rest, over / v.h); cut = Math.ceil(cut * 100) / 100; document.querySelector('.dpeQ[data-i="' + i + '"]').value = r2(v.q - cut); over = r2(over - cut * v.h); }
    upd();
  };
  $('dpeGo').onclick = function () {
    if (!upd()) return toast('Periksa jumlah dipesan', true);
    var why = $('dpeW').value.trim(); if (!why) return toast('Isi alasannya', true);
    var ch = {}, msg = [];
    pls.forEach(function (pl, i) { var v = val(i); if (v.q !== pl.qty || v.h !== pl.price) { ch[pl.e.id || (pl.e.date + '|' + pl.e.amt)] = v; msg.push((pl.p ? pl.p.name : '') + ' ' + num(pl.qty) + '→' + num(v.q) + ' ' + pl.unit + (v.h !== pl.price ? ' @' + rp(pl.price) + '→' + rp(v.h) : '')); } });
    if (!msg.length) return toast('Tidak ada yang berubah', true);
    var log = (x.dpLog || []).map(function (e) { var v = ch[e.id || (e.date + '|' + e.amt)]; return v && e.plan ? Object.assign({}, e, { plan: Object.assign({}, e.plan, { qty: v.q, price: v.h, edits: (e.plan.edits || []).concat([{ at: Date.now(), by: ME.name || ME.email, from: e.plan.qty + '@' + e.plan.price, why: why }]) }) }) : e; });
    var ops = [{ t: 'upd', c: 'suppliers', id: x.id, d: { dpLog: log } }];
    L.audit(ops, 'Ubah pesanan pre-order', x.name, msg.join(', ') + ' · ' + why);
    DB.commit(ops).then(function () { closeModal(); toast('Pesanan diperbarui'); rerender(); });
  };
};

/* Kemas ulang & "sesuai laku": bahan yang dikemas ulang keluar dari lot pembelian, tapi baru laku kalau hasil kemasannya terjual.
   rpHeldFrac(r) = bagian bahan kemas ulang r yang hasilnya masih ada di stok (0..1). */
function rpHeldFrac(r) {
  if (!r || r.void || !(nz(r.qty) > 0)) return 0;
  var content = 0, left = 0;
  (r.outs || []).forEach(function (o) {
    var sz = nz(o.size) || 1, rem = sum(DB.all('batches').filter(function (b) { return b.src === 'kemas' && b.ref === r.id && b.pid === o.pid; }), function (b) { return Math.max(0, nz(b.rem)); });
    content += nz(o.qty) * sz; left += Math.min(nz(o.qty), rem) * sz;
  });
  return content > 0 ? Math.min(1, left / content) : 0;
}
function rpOfLot(lotId) {
  var out = [];
  DB.all('repacks').forEach(function (r) { if (r.void) return; (r.srcLots || []).forEach(function (x) { if (x.b === lotId) out.push({ r: r, q: nz(x.q) }); }); });
  return out;
}
// kemas ulang lama (sebelum lot bahan dicatat): bagian yang masih di stok dibagikan ke pembelian bahan itu, dari yang paling lama
function rpLegacy(pid) {
  var isBuy = function (id) { var b = DB.get('batches', id); return b && b.src === 'beli'; };
  var reps = sortBy(DB.all('repacks').filter(function (r) { return !r.void && r.src === pid && !(r.srcLots || []).some(function (x) { return isBuy(x.b); }); }), function (r) { return r.date; });
  var res = {}; if (!reps.length) return res;
  var pus = sortBy(DB.all('purchases').filter(function (p) { return p.status === 'diterima' && (!p.hist || p.linked); }), function (p) { return nz(p.recvDate || p.date); });
  var cap = {};
  pus.forEach(function (p) { var ls = DB.all('batches').filter(function (b) { return b.ref === p.id && b.src === 'beli' && b.pid === pid; }); if (ls.length) cap[p.id] = { d: nz(p.recvDate || p.date), v: Math.max(0, sum(ls, function (b) { return nz(b.qty) - Math.max(0, nz(b.rem)); })) }; });
  reps.forEach(function (r) {
    var h = nz(r.qty) * rpHeldFrac(r);
    pus.forEach(function (p) { var c = cap[p.id]; if (!c || h <= 1e-9 || c.d > r.date + DAY) return; var t = Math.min(h, c.v); c.v -= t; h -= t; res[p.id] = nz(res[p.id]) + t; });
  });
  return res;
}
