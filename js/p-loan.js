/* p-loan.js: pinjaman yang diterima toko dari perorangan/pihak lain, dan pembayarannya.
   Disimpan sebagai catatan kas: kind 'pinjam' (uang masuk) dan 'bayar_pinjam' (cicilan pokok keluar).
   Bukan omzet, bukan biaya. Bunga/biaya tambahan dicatat sebagai pengeluaran operasional. */
CASH_KINDS.pinjam = 'Terima pinjaman';
CASH_KINDS.bayar_pinjam = 'Bayar pinjaman';
EXP_KINDS.bayar_pinjam = 1;

L.loans = function (all) {
  var cash = DB.all('cash');
  var list = cash.filter(function (c) { return c.kind === 'pinjam' && nz(c.loanAmt) > 0 && !c.voidOf && !c.void; }).map(function (l) {
    var pays = sortBy(cash.filter(function (c) { return c.kind === 'bayar_pinjam' && c.loanId === l.id; }), function (c) { return c.date; });
    var paid = r2(-sum(pays, function (c) { return c.amt; }));
    return Object.assign({}, l, { pays: pays, paid: paid, rest: r2(nz(l.loanAmt) - paid), dueDate: l.due ? fromDk(l.due) : 0 });
  });
  return all ? list : list.filter(function (l) { return l.rest > 0.5; });
};
L.loanNew = function (d) {
  var amt = r2(nz(d.amt)); if (amt <= 0) throw new Error('Jumlah pinjaman harus lebih dari 0');
  if (!String(d.lender || '').trim()) throw new Error('Isi nama pemberi pinjaman');
  var ops = [], extra = { lender: d.lender.trim(), wa: d.wa || '', loanAmt: amt, due: d.due || '' };
  if (d.old) {
    var paid = r2(nz(d.paid)); if (paid >= amt) throw new Error('Yang sudah dibayar harus lebih kecil dari jumlah pinjaman');
    var id = newId(), dt = d.date ? fromDk(d.date) + 12 * 3600000 : Date.now();
    ops.push({ t: 'set', c: 'cash', id: id, d: Object.assign({ date: dt, acc: '', amt: 0, kind: 'pinjam', ref: '', refNo: '', note: d.note || '', by: ME.email, branch: branch(), old: true }, extra) });
    // cicilan yang sudah dibayar sebelum aplikasi dipakai: tidak mengurangi saldo sekarang
    if (paid > 0) ops.push({ t: 'set', c: 'cash', id: newId(), d: { date: dt + 1000, acc: '', amt: -paid, kind: 'bayar_pinjam', ref: id, refNo: '', note: 'Sudah dibayar sebelum pakai aplikasi', by: ME.email, branch: branch(), old: true, loanId: id, lender: extra.lender } });
  } else {
    if (!d.acc) throw new Error('Pilih akun tempat uang masuk');
    L.cash(ops, d.acc, amt, 'pinjam', '', '', d.note, extra);
  }
  L.audit(ops, 'Terima pinjaman', extra.lender, rp(amt) + (d.old ? ' (pinjaman lama)' : ' ke ' + accName(d.acc)) + (d.due ? ' · jatuh tempo ' + d.due : ''));
  return DB.commit(ops).then(L.afterTx);
};
L.loanPay = function (loanId, d) {
  var l = L.loans(true).filter(function (x) { return x.id === loanId; })[0]; if (!l) throw new Error('Pinjaman tidak ditemukan');
  var amt = r2(nz(d.amt)), fee = r2(nz(d.fee));
  if (amt <= 0 && fee <= 0) throw new Error('Isi jumlah yang dibayar');
  if (amt > l.rest + 0.5) throw new Error('Melebihi sisa pinjaman (' + rp(l.rest) + ')');
  if (!d.acc) throw new Error('Pilih akun asal uang');
  var ops = [];
  if (amt > 0) L.cash(ops, d.acc, -amt, 'bayar_pinjam', l.id, '', d.note || ('Bayar pinjaman ' + l.lender), { loanId: l.id, lender: l.lender });
  if (fee > 0) L.cash(ops, d.acc, -fee, 'biaya', l.id, '', 'Bunga/biaya pinjaman ' + l.lender, { cat: 'Bunga / biaya pinjaman' });
  L.audit(ops, 'Bayar pinjaman', l.lender, rp(amt) + (fee ? ' + bunga ' + rp(fee) : '') + ' dari ' + accName(d.acc) + ' · sisa ' + rp(l.rest - amt));
  return DB.commit(ops).then(L.afterTx);
};
// batalkan satu pembayaran cicilan (salah input): uang kembali ke akunnya, sisa pinjaman naik lagi
L.loanPayVoid = function (p) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  if (!p || p.void || p.old) throw new Error('Pembayaran ini tidak bisa dibatalkan');
  var ops = [];
  if (p.acc) L.cash(ops, p.acc, -p.amt, 'bayar_pinjam', p.id, '', 'Batal: ' + (p.note || 'bayar pinjaman ' + (p.lender || '')), { voidOf: p.id });
  ops.push({ t: 'upd', c: 'cash', id: p.id, d: { void: true, loanId: '' } });
  L.audit(ops, 'Batal bayar pinjaman', p.lender || '', rp(-p.amt));
  return DB.commit(ops).then(L.afterTx);
};
L.loanVoid = function (l) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  var ops = [];
  // pembayaran yang sudah dicatat ikut dibatalkan (uang kembali ke akunnya), termasuk bunga/biaya pinjaman ini
  l.pays.forEach(function (p) { if (!p.old && p.acc) L.cash(ops, p.acc, -p.amt, 'bayar_pinjam', p.id, '', 'Batal: bayar pinjaman ' + l.lender, { voidOf: p.id }); });
  DB.all('cash').filter(function (c) { return c.ref === l.id && c.kind === 'biaya' && !c.void; }).forEach(function (c) { L.cash(ops, c.acc, -c.amt, 'biaya', l.id, '', 'Batal: ' + c.note, { cat: c.cat, voidOf: c.id }); ops.push({ t: 'upd', c: 'cash', id: c.id, d: { void: true } }); });
  if (l.acc && l.amt) L.cash(ops, l.acc, -l.amt, 'pinjam', l.id, '', 'Batal: pinjaman ' + l.lender, { voidOf: l.id });
  ops.push({ t: 'upd', c: 'cash', id: l.id, d: { void: true } });
  l.pays.forEach(function (p) { ops.push({ t: 'upd', c: 'cash', id: p.id, d: { void: true, loanId: '' } }); });
  L.audit(ops, 'Batal pinjaman', l.lender, rp(l.loanAmt));
  return DB.commit(ops).then(L.afterTx);
};

function finLoans(q) {
  var all = L.loans(true), open = all.filter(function (l) { return l.rest > 0.5; }), now = Date.now(), s = S();
  var tot = sum(open, function (l) { return l.rest; });
  var h = '<div class="card"><p class="mu">Catat di sini kalau toko <b>meminjam uang</b> dari orang lain (keluarga, teman, investor, koperasi). Uang pinjaman <b>bukan omzet dan bukan laba</b>, dan cicilan pokoknya <b>bukan biaya</b>. Hanya bunga/biaya tambahan yang dicatat sebagai pengeluaran.</p>' +
    '<div class="row" style="flex-wrap:wrap"><button class="btn" data-act="loanNew">+ Terima pinjaman</button><button class="btn o" data-act="loanNew" data-old="1">+ Pinjaman lama</button></div></div>';
  h += '<div class="grid g3" style="margin-bottom:14px"><div class="stat"><div class="k">Sisa pinjaman</div><div class="v ' + (tot ? 'bad' : '') + '">' + rp(tot) + '</div><div class="s">' + open.length + ' pinjaman berjalan</div></div>' +
    '<div class="stat"><div class="k">Jatuh tempo ≤ ' + s.dueWarnDays + ' hari</div><div class="v">' + rp(sum(open.filter(function (l) { return l.dueDate && l.dueDate <= now + s.dueWarnDays * DAY; }), function (l) { return l.rest; })) + '</div></div>' +
    '<div class="stat"><div class="k">Sudah dibayar (semua)</div><div class="v">' + rp(sum(all, function (l) { return l.paid; })) + '</div></div></div>';
  function row(l) {
    var late = l.rest > 0.5 && l.dueDate && l.dueDate < dayStart(now), p = l.loanAmt ? Math.min(1, l.paid / l.loanAmt) : 0;
    var msg = 'Assalamu\'alaikum ' + l.lender + ', saya dari ' + (s.storeName || 'toko') + '. Pinjaman ' + rp(l.loanAmt) + ': sudah dibayar ' + rp(l.paid) + ', sisa ' + rp(l.rest) + '.';
    return '<tr><td><b>' + esc(l.lender) + '</b>' + (l.old ? ' <span class="tag">lama</span>' : '') + '<div class="mu">' + fdate(l.date) + (l.acc ? ' → ' + esc(accName(l.acc)) : '') + (l.note ? ' · ' + esc(l.note) : '') + '</div></td>' +
      '<td class="num">' + rp(l.loanAmt) + '</td><td class="num">' + rp(l.paid) + '<div class="bar" style="height:4px;background:var(--line);border-radius:3px;margin-top:4px"><div style="width:' + Math.round(p * 100) + '%;height:4px;background:var(--brand);border-radius:3px"></div></div></td>' +
      '<td class="num ' + (l.rest > 0.5 ? 'bad' : 'ok') + '">' + (l.rest > 0.5 ? rp(l.rest) : 'Lunas ✓') + '</td>' +
      '<td>' + (l.due ? '<span class="' + (late ? 'bad' : '') + '">' + fdate(l.dueDate) + (late ? ' (lewat)' : '') + '</span>' : '-') + '</td>' +
      '<td class="row" style="flex-wrap:wrap;gap:4px">' + (l.rest > 0.5 ? '<button class="btn sm" data-act="loanPay" data-id="' + l.id + '">Bayar</button>' : '') +
      '<button class="btn sm o" data-act="loanHist" data-id="' + l.id + '">Riwayat</button><button class="btn sm o" data-act="loanNew" data-from="' + l.id + '">+ Pinjam lagi</button>' +
      (l.wa ? '<a class="btn sm o" target="_blank" href="' + waLink(l.wa, msg) + '">WA</a>' : '') + '</td></tr>';
  }
  h += '<div class="card flat"><h3>Pinjaman berjalan</h3>' + (open.length ? '<div class="tw"><table><tr><th>Pemberi pinjaman</th><th class="num">Pinjaman</th><th class="num">Dibayar</th><th class="num">Sisa</th><th>Jatuh tempo</th><th></th></tr>' + sortBy(open, function (l) { return l.dueDate || 9e15; }).map(row).join('') + '</table></div>' : '<p class="mu">Tidak ada pinjaman berjalan.</p>') + '</div>';
  var done = all.filter(function (l) { return l.rest <= 0.5; });
  if (done.length) h += '<div class="card flat"><h3>Sudah lunas</h3><div class="tw"><table><tr><th>Pemberi pinjaman</th><th class="num">Pinjaman</th><th class="num">Dibayar</th><th class="num">Sisa</th><th>Jatuh tempo</th><th></th></tr>' + sortBy(done, function (l) { return l.date; }, true).map(row).join('') + '</table></div></div>';
  return h;
}
// daftar pemberi pinjaman yang pernah dicatat (digabung per nama)
function loanLenders() {
  var m = {}, out = [];
  L.loans(true).forEach(function (l) {
    var k = String(l.lender || '').trim().toLowerCase(); if (!k) return;
    var x = m[k]; if (!x) { x = m[k] = { key: k, name: l.lender.trim(), wa: '', n: 0, amt: 0, rest: 0, last: 0 }; out.push(x); }
    x.n++; x.amt += nz(l.loanAmt); x.rest += Math.max(0, nz(l.rest)); if (l.wa && l.date >= x.last) { x.wa = l.wa; } x.last = Math.max(x.last, nz(l.date));
  });
  return sortBy(out, function (x) { return x.name.toLowerCase(); });
}
ACT.loanNew = function (el) {
  var old = !!el.dataset.old, al = accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; });
  var lend = loanLenders(), src = el.dataset.from ? (L.loans(true).filter(function (l) { return l.id === el.dataset.from; })[0] || null) : null;
  var h = (lend.length ? fld('Pemberi pinjaman yang sudah terdata', '<select id="lnPick">' + opt([{ v: '', l: '— orang baru / ketik sendiri —' }].concat(lend.map(function (x, i) { return { v: String(i), l: x.name + (x.rest > 0.5 ? ' · sisa ' + rp(x.rest) : ' · lunas') }; })), src ? String(lend.map(function (x) { return x.key; }).indexOf(src.lender.trim().toLowerCase())) : '') + '</select>') : '') +
    '<div class="fr">' + fld('Nama pemberi pinjaman', '<input id="lnL" placeholder="misal: Pak Ahmad" value="' + esc(src ? src.lender : '') + '">') + fld('No. WhatsApp (opsional)', '<input id="lnW" inputmode="tel" placeholder="08…" value="' + esc(src ? src.wa || '' : '') + '">') + '</div><div id="lnInfo" class="mu" style="margin:-4px 0 8px"></div>' +
    '<div class="fr">' + fld('Jumlah pinjaman (Rp)', '<input type="number" step="500" id="lnA">') +
    (old ? fld('Tanggal pinjam', '<input type="date" id="lnD" value="' + dk(Date.now()) + '">') : fld('Uang masuk ke', '<select id="lnAcc">' + opt(al, accFor('transfer')) + '</select>')) + '</div>' +
    (old ? fld('Sudah dibayar sebelumnya (Rp)', '<input type="number" step="500" id="lnP" placeholder="0">') : '') +
    '<div class="fr">' + fld('Jatuh tempo pelunasan (opsional)', '<input type="date" id="lnDue">') + fld('Keterangan', '<input id="lnN" placeholder="misal: untuk tambah stok beras, cicil 5 bulan">') + '</div>' +
    (old ? '<p class="mu">Untuk pinjaman yang <b>uangnya sudah terpakai / sudah termasuk saldo awal</b>. Saldo akun sekarang <b>tidak berubah</b>; yang dicatat hanya sisa utangnya.</p>'
      : '<p class="mu">Saldo akun yang dipilih bertambah. Tidak dihitung sebagai omzet atau laba.</p>');
  modal(old ? 'Catat pinjaman lama' : src ? 'Pinjam lagi dari ' + esc(src.lender) : 'Terima pinjaman', h + '<div class="row end"><button class="btn" id="lnGo">Simpan</button></div>');
  var info = function (x) { $('lnInfo').innerHTML = x ? 'Pinjaman sebelumnya dari ' + esc(x.name) + ': ' + x.n + '× · total ' + rp(x.amt) + ' · sisa <b>' + rp(x.rest) + '</b>. Pinjaman baru dicatat terpisah (punya cicilan & jatuh tempo sendiri).' : ''; };
  if ($('lnPick')) { $('lnPick').onchange = function () { var x = lend[+this.value]; if (this.value === '') { $('lnL').value = ''; $('lnW').value = ''; info(null); return; } $('lnL').value = x.name; $('lnW').value = x.wa || ''; info(x); }; if ($('lnPick').value !== '') info(lend[+$('lnPick').value]); }
  $('lnGo').onclick = function () {
    try {
      L.loanNew({ old: old, lender: $('lnL').value, wa: $('lnW').value.trim(), amt: $('lnA').value, acc: $('lnAcc') ? $('lnAcc').value : '', date: $('lnD') ? $('lnD').value : '', paid: $('lnP') ? $('lnP').value : 0, due: $('lnDue').value, note: $('lnN').value.trim() })
        .then(function () { closeModal(); toast('Pinjaman dicatat'); });
    } catch (e) { toast(e.message, true); }
  };
};
ACT.loanPay = function (el) {
  var l = L.loans(true).filter(function (x) { return x.id === el.dataset.id; })[0]; if (!l) return;
  var al = accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; });
  modal('Bayar pinjaman: ' + esc(l.lender), '<p>Sisa pinjaman: <b>' + rp(l.rest) + '</b></p><div class="fr">' + fld('Bayar pokok (Rp)', '<input type="number" step="500" id="lpA" value="' + l.rest + '">') + fld('Dibayar dari', '<select id="lpAcc">' + opt(al, accFor('transfer')) + '</select>') + '</div>' +
    '<div class="fr">' + fld('Bunga / biaya tambahan (opsional)', '<input type="number" step="500" id="lpF" placeholder="0">') + fld('Keterangan', '<input id="lpN" placeholder="misal: cicilan ke-2">') + '</div>' +
    '<p class="mu">Pokok mengurangi sisa pinjaman (bukan biaya). Bunga/biaya tambahan dicatat sebagai <b>pengeluaran operasional</b>.</p>' +
    '<div class="row end"><button class="btn" id="lpGo">Simpan pembayaran</button></div>');
  $('lpGo').onclick = function () {
    try {
      var a = r2(nz($('lpA').value)), rest = r2(l.rest - a), acc = $('lpAcc').value;
      L.loanPay(l.id, { amt: a, fee: $('lpF').value, acc: acc, note: $('lpN').value.trim() }).then(function () {
        closeModal(); toast('Pembayaran dicatat');
        if (l.wa) modal('Kabari ' + esc(l.lender) + '?', '<p>Kirim bukti pembayaran lewat WhatsApp.</p><div class="row end"><a class="btn" target="_blank" href="' + waLink(l.wa, 'Assalamu\'alaikum ' + l.lender + ', sudah kami bayar cicilan pinjaman ' + rp(a) + ' (' + accName(acc) + ') pada ' + fdate(Date.now()) + '. ' + (rest > 0.5 ? 'Sisa pinjaman: ' + rp(rest) + '.' : 'Pinjaman sudah LUNAS. Terima kasih.')) + '">Kirim WA</a></div>');
      });
    } catch (e) { toast(e.message, true); }
  };
};
ACT.loanPayVoid = function (el) {
  var p = DB.get('cash', el.dataset.id); if (!p) return;
  confirmBox('Batalkan pembayaran ' + rp(-p.amt) + ' (' + fdate(p.date) + ')? Uang kembali ke ' + accName(p.acc) + ' dan sisa pinjaman bertambah lagi.', 'Batalkan', function () { try { L.loanPayVoid(p).then(function () { closeModal(); toast('Pembayaran dibatalkan'); }); } catch (e) { toast(e.message, true); } });
};
ACT.loanHist = function (el) {
  var l = L.loans(true).filter(function (x) { return x.id === el.dataset.id; })[0]; if (!l) return;
  var h = '<table><tr><th>Tanggal</th><th>Keterangan</th><th>Akun</th><th class="num">Jumlah</th></tr><tr><td>' + fdate(l.date) + '</td><td>Terima pinjaman' + (l.old ? ' (lama)' : '') + '</td><td>' + esc(l.acc ? accName(l.acc) : '-') + '</td><td class="num ok">' + rp(l.loanAmt) + '</td></tr>' +
    l.pays.map(function (p) { return '<tr><td>' + fdate(p.date) + '</td><td>' + esc(p.note || 'Bayar') + '</td><td>' + esc(p.acc ? accName(p.acc) : '-') + '</td><td class="num bad">' + rp(p.amt) + (isBoss() && !p.old ? ' <button class="icon" title="Batalkan pembayaran ini" data-act="loanPayVoid" data-id="' + p.id + '">✕</button>' : '') + '</td></tr>'; }).join('') +
    '<tr><td colspan="3"><b>Sisa</b></td><td class="num"><b>' + rp(l.rest) + '</b></td></tr></table>';
  var canVoid = isBoss(), np = l.pays.filter(function (p) { return !p.old; });
  modal('Pinjaman: ' + esc(l.lender), h + (canVoid ? '<div class="row end" style="margin-top:10px"><button class="btn o" id="lhV">Batalkan pinjaman ini (salah input)</button></div>' : ''));
  if (canVoid) $('lhV').onclick = function () { confirmBox('Hapus catatan pinjaman ' + l.lender + ' ' + rp(l.loanAmt) + '?' + (l.acc ? ' Saldo ' + accName(l.acc) + ' dikurangi kembali.' : '') + (np.length ? ' ' + np.length + ' pembayaran (' + rp(-sum(np, function (p) { return p.amt; })) + ') juga dibatalkan dan uangnya kembali ke akun asalnya.' : ''), 'Batalkan', function () { try { L.loanVoid(l).then(function () { closeModal(); toast('Pinjaman dibatalkan'); }); } catch (e) { toast(e.message, true); } }); };
};
