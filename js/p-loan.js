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
  if (p.linked) { // dulu catatan pengeluaran yang dijadikan bayar pinjaman: kembalikan ke jenis semula, uang tidak bergerak
    L.loanUnlinkOps(ops, p);
    L.audit(ops, 'Lepas pembayaran pinjaman', p.lender || '', rp(-(p.linked.amt != null ? p.linked.amt : p.amt)) + ' dikembalikan jadi ' + (CASH_KINDS[p.linked.kind] || p.linked.kind));
    return DB.commit(ops).then(L.afterTx);
  }
  if (p.acc) L.cash(ops, p.acc, -p.amt, 'bayar_pinjam', p.id, '', 'Batal: ' + (p.note || 'bayar pinjaman ' + (p.lender || '')), { voidOf: p.id });
  ops.push({ t: 'upd', c: 'cash', id: p.id, d: { void: true, loanId: '' } });
  L.audit(ops, 'Batal bayar pinjaman', p.lender || '', rp(-p.amt));
  return DB.commit(ops).then(L.afterTx);
};
L.loanVoid = function (l) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  var ops = [];
  // pembayaran yang sudah dicatat ikut dibatalkan (uang kembali ke akunnya), termasuk bunga/biaya pinjaman ini
  l.pays.forEach(function (p) { if (p.linked) return; if (!p.old && p.acc) L.cash(ops, p.acc, -p.amt, 'bayar_pinjam', p.id, '', 'Batal: bayar pinjaman ' + l.lender, { voidOf: p.id }); });
  DB.all('cash').filter(function (c) { return c.ref === l.id && c.kind === 'biaya' && !c.void; }).forEach(function (c) { L.cash(ops, c.acc, -c.amt, 'biaya', l.id, '', 'Batal: ' + c.note, { cat: c.cat, voidOf: c.id }); ops.push({ t: 'upd', c: 'cash', id: c.id, d: { void: true } }); });
  if (l.acc && l.amt) L.cash(ops, l.acc, -l.amt, 'pinjam', l.id, '', 'Batal: pinjaman ' + l.lender, { voidOf: l.id });
  ops.push({ t: 'upd', c: 'cash', id: l.id, d: { void: true } });
  var unl = {};
  l.pays.forEach(function (p) { if (p.linked) { var k = p.linked.id || p.id; if (!unl[k]) { unl[k] = 1; L.loanUnlinkOps(ops, p); } } else ops.push({ t: 'upd', c: 'cash', id: p.id, d: { void: true, loanId: '' } }); });
  L.audit(ops, 'Batal pinjaman', l.lender, rp(l.loanAmt));
  return DB.commit(ops).then(L.afterTx);
};

// pinjaman dikelompokkan per orang (nama sama = satu orang); transaksi tetap tersimpan per pinjaman
function loanKey(n) { return String(n || '').trim().toLowerCase().replace(/\s+/g, ' '); }
L.loanGroups = function () {
  var m = {}, out = [];
  sortBy(L.loans(true), function (l) { return l.date; }).forEach(function (l) {
    var k = loanKey(l.lender); if (!k) return;
    var g = m[k]; if (!g) { g = m[k] = { key: k, name: l.lender.trim(), wa: '', loans: [], amt: 0, paid: 0, rest: 0, due: 0, first: l.date, last: 0 }; out.push(g); }
    g.loans.push(l); g.amt = r2(g.amt + nz(l.loanAmt)); g.paid = r2(g.paid + l.paid); g.rest = r2(g.rest + Math.max(0, l.rest)); g.last = Math.max(g.last, l.date);
    if (l.wa) g.wa = l.wa;
    if (l.rest > 0.5 && l.dueDate && (!g.due || l.dueDate < g.due)) g.due = l.dueDate;
  });
  return out;
};
// bayar ke satu orang: dialokasikan ke pinjaman terlama dulu
L.loanPayPerson = function (key, d) {
  var g = L.loanGroups().filter(function (x) { return x.key === key; })[0]; if (!g) throw new Error('Pemberi pinjaman tidak ditemukan');
  var amt = r2(nz(d.amt)), fee = r2(nz(d.fee));
  if (amt <= 0 && fee <= 0) throw new Error('Isi jumlah yang dibayar');
  if (amt > g.rest + 0.5) throw new Error('Melebihi sisa pinjaman (' + rp(g.rest) + ')');
  if (!d.acc) throw new Error('Pilih akun asal uang');
  var ops = [], left = amt, grp = newId();
  g.loans.filter(function (l) { return l.rest > 0.5; }).forEach(function (l) {
    if (left <= 0.5) return; var k = r2(Math.min(left, l.rest)); left = r2(left - k);
    L.cash(ops, d.acc, -k, 'bayar_pinjam', l.id, '', d.note || ('Bayar pinjaman ' + g.name), { loanId: l.id, lender: l.lender, payGrp: grp });
  });
  if (fee > 0) L.cash(ops, d.acc, -fee, 'biaya', g.loans[g.loans.length - 1].id, '', 'Bunga/biaya pinjaman ' + g.name, { cat: 'Bunga / biaya pinjaman' });
  L.audit(ops, 'Bayar pinjaman', g.name, rp(amt) + (fee ? ' + bunga ' + rp(fee) : '') + ' dari ' + accName(d.acc) + ' · sisa ' + rp(g.rest - amt));
  return DB.commit(ops).then(L.afterTx);
};
function finLoans(q) {
  var groups = L.loanGroups(), open = groups.filter(function (g) { return g.rest > 0.5; }), now = Date.now(), s = S();
  var tot = sum(open, function (g) { return g.rest; });
  var h = '<div class="card"><p class="mu">Catat di sini kalau toko <b>meminjam uang</b> dari orang lain (keluarga, teman, investor, koperasi). Uang pinjaman <b>bukan omzet dan bukan laba</b>, dan cicilan pokoknya <b>bukan biaya</b>. Hanya bunga/biaya tambahan yang dicatat sebagai pengeluaran. Pinjaman dari orang yang sama digabung jadi satu baris; rinciannya ada di <b>Riwayat</b>.</p>' +
    '<div class="row" style="flex-wrap:wrap"><button class="btn" data-act="loanNew">+ Terima pinjaman</button><button class="btn o" data-act="loanNew" data-old="1">+ Pinjaman lama</button></div></div>';
  h += '<div class="grid g3" style="margin-bottom:14px"><div class="stat"><div class="k">Sisa pinjaman</div><div class="v ' + (tot ? 'bad' : '') + '">' + rp(tot) + '</div><div class="s">' + open.length + ' orang · ' + sum(open, function (g) { return g.loans.filter(function (l) { return l.rest > 0.5; }).length; }) + ' pinjaman berjalan</div></div>' +
    '<div class="stat"><div class="k">Jatuh tempo ≤ ' + s.dueWarnDays + ' hari</div><div class="v">' + rp(sum(L.loans().filter(function (l) { return l.dueDate && l.dueDate <= now + s.dueWarnDays * DAY; }), function (l) { return l.rest; })) + '</div></div>' +
    '<div class="stat"><div class="k">Sudah dibayar (semua)</div><div class="v">' + rp(sum(groups, function (g) { return g.paid; })) + '</div></div></div>';
  function row(g) {
    var late = g.rest > 0.5 && g.due && g.due < dayStart(now), p = g.amt ? Math.min(1, g.paid / g.amt) : 0, n = g.loans.length;
    var msg = 'Assalamu\'alaikum ' + g.name + ', saya dari ' + (s.storeName || 'toko') + '. Total pinjaman ' + rp(g.amt) + ': sudah dibayar ' + rp(g.paid) + ', sisa ' + rp(g.rest) + '.';
    return '<tr><td class="stH"><b>' + esc(g.name) + '</b><div class="mu">' + (n > 1 ? n + ' kali pinjam · ' + fdate(g.first) + ' – ' + fdate(g.last) : fdate(g.first) + (g.loans[0].old ? ' · lama' : '') + (g.loans[0].acc ? ' → ' + esc(accName(g.loans[0].acc)) : '')) + '</div></td>' +
      '<td class="num" data-l="Pinjaman">' + rp(g.amt) + '</td><td class="num" data-l="Dibayar">' + rp(g.paid) + '<div class="bar" style="height:4px;background:var(--line);border-radius:3px;margin-top:4px"><div style="width:' + Math.round(p * 100) + '%;height:4px;background:var(--brand);border-radius:3px"></div></div></td>' +
      '<td class="num ' + (g.rest > 0.5 ? 'bad' : 'ok') + '" data-l="Sisa">' + (g.rest > 0.5 ? rp(g.rest) : 'Lunas ✓') + '</td>' +
      '<td data-l="Jatuh tempo">' + (g.due ? '<span class="' + (late ? 'bad' : '') + '">' + fdate(g.due) + (late ? ' (lewat)' : '') + '</span>' : '-') + '</td>' +
      '<td class="row" style="flex-wrap:wrap;gap:4px">' + (g.rest > 0.5 ? '<button class="btn sm" data-act="loanPayP" data-k="' + esc(g.key) + '">Bayar</button>' + (isBoss() ? '<button class="btn sm o" data-act="loanLink" data-k="' + esc(g.key) + '" title="Uangnya sudah keluar & sudah tercatat sebagai pengeluaran">Sudah dibayar dari catatan lain</button>' : '') : '') +
      '<button class="btn sm o" data-act="loanHistP" data-k="' + esc(g.key) + '">Riwayat</button><button class="btn sm o" data-act="loanNew" data-from="' + g.loans[n - 1].id + '">+ Pinjam lagi</button>' +
      (g.wa ? '<a class="btn sm o" target="_blank" href="' + waLink(g.wa, msg) + '">WA</a>' : '') + (isBoss() ? '<button class="btn sm o bad" data-act="loanDelP" data-k="' + esc(g.key) + '" title="Hapus semua catatan pinjaman orang ini">🗑 Hapus</button>' : '') + '</td></tr>';
  }
  var th = '<tr><th>Pemberi pinjaman</th><th class="num">Pinjaman</th><th class="num">Dibayar</th><th class="num">Sisa</th><th>Jatuh tempo</th><th></th></tr>';
  h += '<div class="card flat"><h3>Pinjaman berjalan</h3>' + (open.length ? '<div class="tw"><table class="stack">' + th + sortBy(open, function (g) { return g.due || 9e15; }).map(row).join('') + '</table></div>' : '<p class="mu">Tidak ada pinjaman berjalan.</p>') + '</div>';
  var done = groups.filter(function (g) { return g.rest <= 0.5; });
  if (done.length) h += '<div class="card flat"><h3>Sudah lunas</h3><div class="tw"><table class="stack">' + th + sortBy(done, function (g) { return g.last; }, true).map(row).join('') + '</table></div></div>';
  return h;
}
ACT.loanPayP = function (el) {
  var g = L.loanGroups().filter(function (x) { return x.key === el.dataset.k; })[0]; if (!g) return;
  var openL = g.loans.filter(function (l) { return l.rest > 0.5; });
  if (openL.length === 1) return ACT.loanPay({ dataset: { id: openL[0].id } });
  var al = accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; });
  modal('Bayar pinjaman: ' + esc(g.name), '<p>Total sisa: <b>' + rp(g.rest) + '</b> dari ' + openL.length + ' pinjaman. Pembayaran dipakai untuk melunasi <b>pinjaman terlama dulu</b>.</p><div class="fr">' + fld('Bayar pokok (Rp)', '<input type="number" step="500" id="lpA" value="' + g.rest + '">') + fld('Dibayar dari', '<select id="lpAcc">' + opt(al, accFor('transfer')) + '</select>') + '</div>' +
    '<div class="fr">' + fld('Bunga / biaya tambahan (opsional)', '<input type="number" step="500" id="lpF" placeholder="0">') + fld('Keterangan', '<input id="lpN" placeholder="misal: cicilan ke-2">') + '</div>' +
'<p class="mu" style="font-size:13px">💡 Uangnya <b>sudah keluar dan sudah tercatat</b> (misalnya karyawan mencatat pengeluaran pribadi owner dari laci untuk bayar utang ini)? Jangan bayar di sini, nanti dobel. Pakai <a href="javascript:void 0" data-act="loanLink" data-k="' + esc(loanKey(l.lender)) + '">Sudah dibayar dari catatan lain</a>.</p>' +
    '<div class="row end"><button class="btn" id="lpGo">Simpan pembayaran</button></div>');
  $('lpGo').onclick = function () {
    try {
      var a = r2(nz($('lpA').value)), rest = r2(g.rest - a), acc = $('lpAcc').value;
      L.loanPayPerson(g.key, { amt: a, fee: $('lpF').value, acc: acc, note: $('lpN').value.trim() }).then(function () {
        closeModal(); toast('Pembayaran dicatat');
        if (g.wa) modal('Kabari ' + esc(g.name) + '?', '<p>Kirim bukti pembayaran lewat WhatsApp.</p><div class="row end"><a class="btn" target="_blank" href="' + waLink(g.wa, 'Assalamu\'alaikum ' + g.name + ', sudah kami bayar cicilan pinjaman ' + rp(a) + ' (' + accName(acc) + ') pada ' + fdate(Date.now()) + '. ' + (rest > 0.5 ? 'Sisa pinjaman: ' + rp(rest) + '.' : 'Pinjaman sudah LUNAS. Terima kasih.')) + '">Kirim WA</a></div>');
      });
    } catch (e) { toast(e.message, true); }
  };
};
// riwayat gabungan satu orang: semua pinjaman & pembayaran berurutan, dengan saldo berjalan
ACT.loanHistP = function (el) {
  var g = L.loanGroups().filter(function (x) { return x.key === el.dataset.k; })[0]; if (!g) return;
  var ev = [], boss = isBoss();
  g.loans.forEach(function (l, i) {
    ev.push({ d: l.date, t: 'in', l: l, n: i + 1 });
    l.pays.forEach(function (p) { ev.push({ d: p.date, t: 'out', p: p, l: l, n: i + 1 }); });
  });
  ev = sortBy(ev, function (e) { return e.d + (e.t === 'out' ? 1 : 0); });
  var bal = 0, multi = g.loans.length > 1;
  var h = '<div class="grid g3" style="margin-bottom:10px"><div class="stat"><div class="k">Total pinjaman</div><div class="v">' + rp(g.amt) + '</div><div class="s">' + g.loans.length + ' kali</div></div><div class="stat"><div class="k">Dibayar</div><div class="v">' + rp(g.paid) + '</div></div><div class="stat"><div class="k">Sisa</div><div class="v ' + (g.rest > 0.5 ? 'bad' : 'ok') + '">' + rp(g.rest) + '</div></div></div>' +
    '<div class="tw"><table class="stack"><tr><th>Tanggal</th><th>Keterangan</th><th>Akun</th><th class="num">Jumlah</th><th class="num">Sisa</th></tr>' +
    ev.map(function (e) {
      if (e.t === 'in') { bal = r2(bal + nz(e.l.loanAmt)); return '<tr><td class="stH">' + fdate(e.d) + '</td><td data-l="Keterangan"><b>Pinjam' + (multi ? ' #' + e.n : '') + '</b>' + (e.l.old ? ' (lama)' : '') + (e.l.note ? ' · ' + esc(e.l.note) : '') + (e.l.due ? '<div class="mu">jatuh tempo ' + fdate(e.l.dueDate) + '</div>' : '') + (boss ? ' <button class="icon" title="Batalkan pinjaman ini (salah input)" data-act="loanVoidOne" data-id="' + e.l.id + '">✕</button>' : '') + '</td><td data-l="Akun">' + esc(e.l.acc ? accName(e.l.acc) : '-') + '</td><td class="num ok" data-l="Jumlah">+' + rp(e.l.loanAmt) + '</td><td class="num" data-l="Sisa">' + rp(bal) + '</td></tr>'; }
      bal = r2(bal + e.p.amt); return '<tr><td class="stH">' + fdate(e.d) + '</td><td data-l="Keterangan">' + esc(e.p.note || 'Bayar') + (multi ? ' <span class="mu">(pinjaman #' + e.n + ')</span>' : '') + (boss && !e.p.old ? ' <button class="icon" title="Batalkan pembayaran ini" data-act="loanPayVoid" data-id="' + e.p.id + '">✕</button>' : '') + '</td><td data-l="Akun">' + esc(e.p.acc ? accName(e.p.acc) : '-') + '</td><td class="num bad" data-l="Jumlah">' + rp(e.p.amt) + '</td><td class="num" data-l="Sisa">' + rp(bal) + '</td></tr>';
    }).join('') + '</table></div>' + (boss ? '<p class="mu" style="font-size:12px">✕ di baris <b>Pinjam</b> = batalkan pinjaman itu (salah input). ✕ di baris pembayaran = batalkan pembayaran itu.</p>' : '');
  modal('Pinjaman: ' + esc(g.name), h);
};
ACT.loanVoidOne = function (el) {
  var l = L.loans(true).filter(function (x) { return x.id === el.dataset.id; })[0]; if (!l) return;
  var np = l.pays.filter(function (p) { return !p.old; });
  confirmBox('Hapus catatan pinjaman ' + l.lender + ' ' + rp(l.loanAmt) + ' (' + fdate(l.date) + ')?' + (l.acc ? ' Saldo ' + accName(l.acc) + ' dikurangi kembali.' : '') + (np.length ? ' ' + np.length + ' pembayaran (' + rp(-sum(np, function (p) { return p.amt; })) + ') juga dibatalkan dan uangnya kembali ke akun asalnya.' : ''), 'Batalkan', function () { try { L.loanVoid(l).then(function () { closeModal(); toast('Pinjaman dibatalkan'); }); } catch (e) { toast(e.message, true); } });
};
// daftar pemberi pinjaman yang pernah dicatat (digabung per nama)
function loanLenders() {
  var m = {}, out = [];
  L.loans(true).forEach(function (l) {
    var k = loanKey(l.lender); if (!k) return;
    var x = m[k]; if (!x) { x = m[k] = { key: k, name: l.lender.trim(), wa: '', n: 0, amt: 0, rest: 0, last: 0 }; out.push(x); }
    x.n++; x.amt += nz(l.loanAmt); x.rest += Math.max(0, nz(l.rest)); if (l.wa && l.date >= x.last) { x.wa = l.wa; } x.last = Math.max(x.last, nz(l.date));
  });
  return sortBy(out, function (x) { return x.name.toLowerCase(); });
}
ACT.loanNew = function (el) {
  var old = !!el.dataset.old, al = accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; });
  var lend = loanLenders(), src = el.dataset.from ? (L.loans(true).filter(function (l) { return l.id === el.dataset.from; })[0] || null) : null;
  var h = (lend.length ? fld('Pemberi pinjaman yang sudah terdata', '<select id="lnPick">' + opt([{ v: '', l: '— orang baru / ketik sendiri —' }].concat(lend.map(function (x, i) { return { v: String(i), l: x.name + (x.rest > 0.5 ? ' · sisa ' + rp(x.rest) : ' · lunas') }; })), src ? String(lend.map(function (x) { return x.key; }).indexOf(loanKey(src.lender))) : '') + '</select>') : '') +
    '<div class="fr">' + fld('Nama pemberi pinjaman', '<input id="lnL" placeholder="misal: Pak Ahmad" value="' + esc(src ? src.lender : '') + '">') + fld('No. WhatsApp (opsional)', '<input id="lnW" inputmode="tel" placeholder="08…" value="' + esc(src ? src.wa || '' : '') + '">') + '</div><div id="lnInfo" class="mu" style="margin:-4px 0 8px"></div>' +
    '<div class="fr">' + fld('Jumlah pinjaman (Rp)', '<input type="number" step="500" id="lnA">') +
    (old ? fld('Tanggal pinjam', '<input type="date" id="lnD" value="' + dk(Date.now()) + '">') : fld('Uang masuk ke', '<select id="lnAcc">' + opt(al, accFor('transfer')) + '</select>')) + '</div>' +
    (old ? fld('Sudah dibayar sebelumnya (Rp)', '<input type="number" step="500" id="lnP" placeholder="0">') : '') +
    '<div class="fr">' + fld('Jatuh tempo pelunasan (opsional)', '<input type="date" id="lnDue">') + fld('Keterangan', '<input id="lnN" placeholder="misal: untuk tambah stok beras, cicil 5 bulan">') + '</div>' +
    (old ? '<p class="mu">Untuk pinjaman yang <b>uangnya sudah terpakai / sudah termasuk saldo awal</b>. Saldo akun sekarang <b>tidak berubah</b>; yang dicatat hanya sisa utangnya.</p>'
      : '<p class="mu">Saldo akun yang dipilih bertambah. Tidak dihitung sebagai omzet atau laba.</p>');
  modal(old ? 'Catat pinjaman lama' : src ? 'Pinjam lagi dari ' + esc(src.lender) : 'Terima pinjaman', h + '<div class="row end"><button class="btn" id="lnGo">Simpan</button></div>');
  var info = function (x) { $('lnInfo').innerHTML = x ? 'Pinjaman sebelumnya dari ' + esc(x.name) + ': ' + x.n + '× · total ' + rp(x.amt) + ' · sisa <b>' + rp(x.rest) + '</b>. Pinjaman baru digabung di baris orang yang sama; rinciannya tetap tercatat di Riwayat.' : ''; };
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
'<p class="mu" style="font-size:13px">💡 Uangnya <b>sudah keluar dan sudah tercatat</b> (misalnya karyawan mencatat pengeluaran pribadi owner dari laci untuk bayar utang ini)? Jangan bayar di sini, nanti dobel. Pakai <a href="javascript:void 0" data-act="loanLink" data-k="' + esc(g.key) + '">Sudah dibayar dari catatan lain</a>.</p>' +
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

// hapus semua catatan pinjaman satu orang (salah input): tiap pinjaman dibatalkan, saldo akun dikembalikan
ACT.loanDelP = function (el) {
  var g = L.loanGroups().filter(function (x) { return x.key === el.dataset.k; })[0]; if (!g) return;
  var inAcc = {}, outAcc = {};
  g.loans.forEach(function (l) {
    if (l.acc && l.amt) inAcc[l.acc] = nz(inAcc[l.acc]) + l.amt;
    l.pays.forEach(function (p) { if (!p.old && !p.linked && p.acc) outAcc[p.acc] = nz(outAcc[p.acc]) - p.amt; });
  });
  var eff = Object.keys(inAcc).map(function (a) { return accName(a) + ' berkurang ' + rp(inAcc[a]); }).concat(Object.keys(outAcc).map(function (a) { return accName(a) + ' bertambah ' + rp(outAcc[a]) + ' (cicilan dikembalikan)'; }));
  modal('Hapus pinjaman ' + esc(g.name) + '?', '<p>Semua catatan pinjaman dari <b>' + esc(g.name) + '</b> akan dihapus: <b>' + g.loans.length + ' pinjaman</b> (total ' + rp(g.amt) + ') beserta pembayarannya (' + rp(g.paid) + ').</p>' +
    (eff.length ? '<div class="alert">Saldo akun ikut disesuaikan:<ul style="margin:4px 0 0">' + eff.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '<p class="mu">Semua pinjaman ini tercatat sebagai pinjaman lama, jadi saldo akun tidak berubah.</p>') +
    '<p class="mu">Gunakan hanya kalau datanya salah input. Kalau pinjamannya memang sudah dibayar, pakai <b>Bayar</b> supaya riwayatnya tercatat. Penghapusan tercatat di log aktivitas.</p>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn bad" id="ldGo">Hapus</button></div>');
  $('ldGo').onclick = function () {
    var b = this; b.disabled = true;
    g.loans.reduce(function (pr, l) { return pr.then(function () { var cur = L.loans(true).filter(function (x) { return x.id === l.id; })[0]; return cur ? L.loanVoid(cur) : 0; }); }, Promise.resolve())
      .then(function () { closeModal(); toast('Pinjaman ' + g.name + ' dihapus'); rerender(); }).catch(function (e) { b.disabled = false; toast(e.message, true); });
  };
};

/* Uang sudah keluar (mis. karyawan mencatat "pengeluaran pribadi owner" dari laci untuk bayar utang),
   tapi belum dicatat sebagai bayar pinjaman. Catatan itu DIUBAH jadi bayar pinjaman: saldo akun tidak berubah lagi (tidak dobel),
   dan tidak lagi dihitung sebagai prive/biaya. */
L.loanLinkCands = function () {
  var used = {};
  return sortBy(DB.all('cash').filter(function (c) { return (c.kind === 'prive' || c.kind === 'biaya') && c.amt < 0 && !c.void && !c.voidOf && !c.reversal; }), function (c) { return c.date; }, true).slice(0, 300);
};
L.loanLink = function (key, cashId) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  var g = L.loanGroups().filter(function (x) { return x.key === key; })[0], c = DB.get('cash', cashId);
  if (!g || !c) throw new Error('Data tidak ditemukan');
  var amt = r2(-c.amt); if (amt > g.rest + 0.5) throw new Error('Pengeluaran ' + rp(amt) + ' lebih besar dari sisa pinjaman ' + rp(g.rest));
  var ops = [], left = amt, first = true, linked = { id: c.id, amt: c.amt, kind: c.kind, note: c.note || '', cat: c.cat || '' };
  g.loans.filter(function (l) { return l.rest > 0.5; }).forEach(function (l) {
    if (left <= 0.5) return; var k = r2(Math.min(left, l.rest)); left = r2(left - k);
    var d = { kind: 'bayar_pinjam', amt: -k, loanId: l.id, lender: l.lender, note: 'Bayar pinjaman ' + g.name + ' (dari catatan: ' + (c.note || CASH_KINDS[c.kind]) + ')', cat: '', linked: linked };
    if (first) { ops.push({ t: 'upd', c: 'cash', id: c.id, d: d }); first = false; }
    // potongan untuk pinjaman berikutnya: dokumen baru TANPA mengubah saldo (uangnya sudah keluar di catatan asal)
    else ops.push({ t: 'set', c: 'cash', id: newId(), d: Object.assign({ date: c.date, acc: c.acc, ref: c.ref || '', refNo: c.refNo || '', by: c.by || '', branch: c.branch || branch(), shift: c.shift || '' }, d) });
  });
  L.audit(ops, 'Jadikan bayar pinjaman', g.name, rp(amt) + ' dari catatan ' + (CASH_KINDS[c.kind] || c.kind) + ' ' + fdate(c.date) + ' (' + accName(c.acc) + ') · saldo akun tidak berubah');
  return DB.commit(ops).then(L.afterTx);
};
ACT.loanLink = function (el) {
  var g = L.loanGroups().filter(function (x) { return x.key === el.dataset.k; })[0]; if (!g) return;
  var cands = L.loanLinkCands(), nm = g.name.toLowerCase();
  cands = sortBy(cands, function (c) { return (String(c.note || '').toLowerCase().indexOf(nm) >= 0 || /utang|hutang|pinjam/i.test(c.note || '') ? 0 : 1); });
  modal('Pakai catatan yang sudah ada · ' + esc(g.name), '<p>Untuk uang yang <b>sudah keluar</b> dan sudah tercatat, misalnya karyawan mengambil dari laci sebagai <b>pengeluaran pribadi owner</b> untuk membayar utang ini. Catatan itu <b>diubah</b> jadi bayar pinjaman, jadi saldo laci/rekening <b>tidak berkurang lagi</b> (tidak dobel), dan tidak lagi dihitung sebagai pengeluaran pribadi.</p>' +
    '<p>Sisa pinjaman ' + esc(g.name) + ': <b>' + rp(g.rest) + '</b></p>' +
    (cands.length ? '<div class="tw" style="max-height:50vh;overflow:auto"><table class="stack"><tr><th>Tanggal</th><th>Catatan</th><th>Akun</th><th class="num">Jumlah</th><th></th></tr>' + cands.map(function (c) { return '<tr><td class="stH">' + fdt(c.date) + '</td><td data-l="Catatan">' + esc(CASH_KINDS[c.kind] || c.kind) + (c.cat ? ' · ' + esc(c.cat) : '') + '<div class="mu">' + esc(c.note || '') + '</div></td><td data-l="Akun">' + esc(accName(c.acc)) + '</td><td class="num bad" data-l="Jumlah">' + rp(-c.amt) + '</td><td><button class="btn sm" data-act="loanLinkGo" data-k="' + esc(g.key) + '" data-id="' + c.id + '"' + (-c.amt > g.rest + 0.5 ? ' disabled title="Lebih besar dari sisa pinjaman"' : '') + '>Pilih</button></td></tr>'; }).join('') + '</table></div>' : '<p class="mu">Belum ada catatan pengeluaran pribadi / operasional.</p>'));
};
ACT.loanLinkGo = function (el) {
  var c = DB.get('cash', el.dataset.id), g = L.loanGroups().filter(function (x) { return x.key === el.dataset.k; })[0];
  confirmBox('Jadikan ' + rp(-c.amt) + ' (' + (CASH_KINDS[c.kind] || c.kind) + ', ' + fdate(c.date) + ', ' + accName(c.acc) + ') sebagai pembayaran pinjaman ' + g.name + '? Saldo ' + accName(c.acc) + ' tidak berubah.', 'Ya, jadikan bayar pinjaman', function () {
    try { L.loanLink(g.key, c.id).then(function () { closeModal(); toast('Tercatat sebagai bayar pinjaman'); rerender(); }); } catch (e) { toast(e.message, true); }
  });
};

// kembalikan satu catatan pengeluaran yang pernah dijadikan bayar pinjaman (semua potongannya digabung lagi)
L.loanUnlinkOps = function (ops, p) {
  var lk = p.linked, parts = DB.all('cash').filter(function (c) { return c.linked && (c.linked.id ? c.linked.id === lk.id : c.id === p.id); });
  if (!lk.id) parts = [p];
  var orig = lk.id && DB.get('cash', lk.id) ? lk.id : p.id, tot = lk.amt != null ? lk.amt : sum(parts, function (c) { return c.amt; });
  parts.forEach(function (c) { if (c.id !== orig) ops.push({ t: 'del', c: 'cash', id: c.id }); });
  ops.push({ t: 'upd', c: 'cash', id: orig, d: { kind: lk.kind, amt: tot, note: lk.note || '', cat: lk.cat || '', loanId: '', lender: '', linked: null } });
  return parts;
};
