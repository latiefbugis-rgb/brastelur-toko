/* p-finance.js: akun kas & rekening, kas masuk/keluar, laci kasir, rekonsiliasi, modal berputar, simulasi saldo */
var CASH_KINDS = { jual: 'Penjualan', piutang: 'Terima piutang', beli: 'Pembelian', utang: 'Bayar utang supplier', biaya: 'Pengeluaran operasional', modal: 'Setor modal', prive: 'Ambil pribadi (prive)',
  transfer: 'Pindah dana', retur_jual: 'Retur penjualan', retur_beli: 'Retur pembelian', kemas: 'Biaya kemas ulang', koreksi: 'Koreksi / selisih', lain: 'Pemasukan lain' };
page('finance', {
  title: 'Keuangan', icon: '💰',
  top: function () { return '<button class="btn a" data-act="cashNew" data-k="biaya">+ Pengeluaran</button>'; },
  render: function (q) {
    var t = q.tab || 'ringkas';
    var h = tabs('finance', t, [['ringkas', 'Ringkasan'], ['kas', 'Kas masuk & keluar'], ['laci', 'Laci kasir'], ['simulasi', 'Simulasi saldo'], ['akun', 'Akun & rekonsiliasi']]);
    return h + ({ ringkas: finSummary, kas: finCash, laci: finDrawer, simulasi: finSim, akun: finAccounts }[t] || finSummary)(q);
  }
});
function finSummary() {
  var A = accs(), cap = L.capital(), cost = canCost();
  var h = '<div class="grid g4" style="margin-bottom:14px">' + A.map(function (a) {
    return '<div class="stat"><div class="k">' + esc(a.name) + ' <span class="tag">' + esc((ACC_TYPES.filter(function (t) { return t.v === a.type; })[0] || {}).l || a.type) + '</span></div><div class="v ' + (a.balance < 0 ? 'bad' : '') + '">' + rp(a.balance) + '</div>' +
      (a.reconAt ? '<div class="s">dicocokkan ' + fdate(a.reconAt) + '</div>' : '') + (isPending(a) ? '<div class="s">belum masuk rekening' + (a.lastSettle ? ' · cair terakhir ' + fdate(a.lastSettle) : '') + '</div>' : '')
      + (isPending(a) && a.balance > 0 ? '<button class="btn sm" style="margin-top:6px" data-act="accSettle" data-id="' + a.id + '">Catat pencairan</button>' : '') + '</div>';
  }).join('') + '<div class="stat" style="border-top-color:var(--gold)"><div class="k">Total uang siap pakai</div><div class="v">' + rp(cap.cash) + '</div>' + (cap.pending ? '<div class="s">+ ' + rp(cap.pending) + ' belum cair</div>' : '') + '</div></div>';
  if (!A.length) h += '<div class="alert">Belum ada akun. Buat di tab "Akun & rekonsiliasi" (misal: Laci Kasir, Kas Owner, BCA, BRI, QRIS).</div>';
  if (cost) {
    h += '<div class="card"><h3>Modal yang sedang berputar</h3><table>' +
      '<tr><td>Uang di semua akun (siap pakai)</td><td class="num">' + rp(cap.cash) + '</td></tr>' + (cap.pending ? '<tr><td>Dana QRIS/marketplace belum cair</td><td class="num">' + rp(cap.pending) + '</td></tr>' : '') + '<tr><td>Nilai persediaan (HPP)</td><td class="num">' + rp(cap.inv) + '</td></tr>' +
      '<tr><td>Piutang pelanggan</td><td class="num">' + rp(cap.ar) + '</td></tr><tr><td>Utang ke supplier</td><td class="num bad">-' + rp(cap.ap) + '</td></tr>' +
      (cap.comm ? '<tr><td>Komisi reseller belum dibayar</td><td class="num bad">-' + rp(cap.comm) + '</td></tr>' : '') +
      '<tr><td><b>Modal bersih berputar</b></td><td class="num"><b>' + rp(cap.total) + '</b></td></tr></table>' +
      '<div class="mu">Modal disetor tercatat: ' + rp(sum(DB.all('cash').filter(function (c) { return c.kind === 'modal'; }), function (c) { return c.amt; })) + ' · diambil (prive): ' + rp(-sum(DB.all('cash').filter(function (c) { return c.kind === 'prive'; }), function (c) { return c.amt; })) + ' (dalam rentang data yang dimuat)</div></div>';
  }
  h += '<div class="card row"><button class="btn o" data-act="cashNew" data-k="biaya">− Pengeluaran operasional</button><button class="btn o" data-act="cashNew" data-k="modal">+ Setor modal</button><button class="btn o" data-act="cashNew" data-k="lain">+ Pemasukan lain</button>' +
    '<button class="btn o" data-act="cashNew" data-k="prive">− Ambil pribadi</button><button class="btn o" data-act="cashTransfer">⇄ Pindah dana</button><a class="btn o" href="' + link('reports', { tab: 'pl' }) + '">Laba rugi</a><a class="btn o" href="' + link('reports', { tab: 'cf' }) + '">Arus kas</a></div>';
  var pr = period({ p: 'month' }), sm = L.summary(pr);
  h += '<div class="card"><h3>Pengeluaran bulan ini per kategori</h3>' + (Object.keys(sm.expCats).length ? '<table>' + sortBy(Object.keys(sm.expCats), function (k) { return -sm.expCats[k]; }).map(function (k) { return '<tr><td>' + esc(k) + '</td><td class="num">' + rp(sm.expCats[k]) + '</td></tr>'; }).join('') + '</table>' : '<p class="mu">Belum ada pengeluaran.</p>') + '</div>';
  return h;
}
function finCash(q) {
  var pr = period(Object.assign({ p: 'month' }, q));
  var list = sortBy(DB.all('cash').filter(function (c) { return inPeriod(c.date, pr) && (!q.acc || c.acc === q.acc) && (!q.kind || c.kind === q.kind); }), function (c) { return c.date; }, true);
  var h = periodBar('finance', Object.assign({ p: 'month' }, q)) + '<div class="card row"><select data-ch="finF" data-k="acc" style="width:auto">' + opt(accs().map(function (a) { return { v: a.id, l: a.name }; }), q.acc, 'Semua akun') + '</select>' +
    '<select data-ch="finF" data-k="kind" style="width:auto">' + opt(Object.keys(CASH_KINDS).map(function (k) { return { v: k, l: CASH_KINDS[k] }; }), q.kind, 'Semua jenis') + '</select><span class="sp"></span><button class="btn o" data-act="cashCSV">⬇ CSV</button></div>';
  var tin = sum(list.filter(function (c) { return c.amt > 0; }), function (c) { return c.amt; }), tout = -sum(list.filter(function (c) { return c.amt < 0; }), function (c) { return c.amt; });
  h += '<div class="grid g3" style="margin-bottom:14px"><div class="stat"><div class="k">Masuk</div><div class="v ok">' + rp(tin) + '</div></div><div class="stat"><div class="k">Keluar</div><div class="v bad">' + rp(tout) + '</div></div><div class="stat"><div class="k">Bersih</div><div class="v">' + rp(tin - tout) + '</div></div></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Waktu</th><th>Akun</th><th>Jenis</th><th>Keterangan</th><th class="num">Masuk</th><th class="num">Keluar</th><th>Oleh</th></tr>';
  list.slice(0, 500).forEach(function (c) {
    h += '<tr><td>' + fdt(c.date) + '</td><td>' + esc(accName(c.acc)) + '</td><td>' + esc(CASH_KINDS[c.kind] || c.kind) + (c.cat ? '<div class="mu">' + esc(c.cat) + '</div>' : '') + '</td><td>' + (c.refNo ? esc(c.refNo) + ' · ' : '') + esc(c.note || '') + '</td>' +
      '<td class="num ok">' + (c.amt > 0 ? rp(c.amt) : '') + '</td><td class="num bad">' + (c.amt < 0 ? rp(-c.amt) : '') + '</td><td class="mu">' + esc((c.by || '').split('@')[0]) + '</td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Tidak ada catatan')) + '</div></div>';
}
ACT.finF = function (el) { var q = Object.assign({}, CUR.q); q[el.dataset.k] = el.value; go(link('finance', q)); };
ACT.cashCSV = function () {
  var pr = period(CUR.q), rows = [['Tanggal', 'Akun', 'Jenis', 'Kategori', 'Referensi', 'Keterangan', 'Jumlah', 'Oleh']];
  sortBy(DB.all('cash').filter(function (c) { return inPeriod(c.date, pr); }), function (c) { return c.date; }).forEach(function (c) { rows.push([fdt(c.date), accName(c.acc), CASH_KINDS[c.kind] || c.kind, c.cat || '', c.refNo || '', c.note || '', c.amt, c.by]); });
  downloadFile('kas-' + dk(pr.from) + '.csv', toCSV(rows), 'text/csv');
};
ACT.cashNew = function (el) {
  var k = el.dataset.k, s = S(), titles = { biaya: 'Pengeluaran operasional', modal: 'Setor modal', prive: 'Ambil uang pribadi (prive)', lain: 'Pemasukan lain' };
  var promos = DB.all('promos');
  var h = '<div class="fr">' + fld('Jumlah (Rp)', '<input type="number" step="any" id="ceA">') + fld(k === 'biaya' || k === 'prive' ? 'Dibayar dari' : 'Masuk ke', '<select id="ceAcc">' + opt(accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; }), accFor(k === 'biaya' ? 'tunai' : 'transfer')) + '</select>') + '</div>';
  if (k === 'biaya') h += '<div class="fr">' + fld('Kategori', '<select id="ceC">' + opt(s.expenseCats, '') + '</select>') + (promos.length ? fld('Untuk kampanye (opsional)', '<select id="ceCamp">' + opt(promos.map(function (p) { return { v: p.id, l: p.name || p.code }; }), '', '-') + '</select>') : '') + '</div>';
  h += fld('Keterangan', '<input id="ceN">');
  if (k === 'modal') h += '<p class="mu">Uang dari owner/investor untuk usaha. Tidak dihitung sebagai omzet atau laba.</p>';
  if (k === 'prive') h += '<p class="mu">Uang usaha yang diambil untuk keperluan pribadi. Tidak dihitung sebagai biaya usaha, jadi laba tetap akurat.</p>';
  modal(titles[k], h + '<div class="row end"><button class="btn" id="ceGo">Simpan</button></div>');
  $('ceGo').onclick = function () {
    try { L.cashEntry({ kind: k, acc: $('ceAcc').value, amt: $('ceA').value, cat: $('ceC') ? $('ceC').value : '', camp: $('ceCamp') ? $('ceCamp').value : '', note: $('ceN').value }).then(function () { closeModal(); toast('Tersimpan'); }); }
    catch (e) { toast(e.message, true); }
  };
};
ACT.cashTransfer = function () {
  var al = accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; });
  modal('Pindah dana antar akun', '<div class="fr">' + fld('Dari', '<select id="trF">' + opt(al, accFor('tunai')) + '</select>') + fld('Ke', '<select id="trT">' + opt(al, accFor('transfer')) + '</select>') + fld('Jumlah', '<input type="number" step="any" id="trA">') + '</div>' +
    fld('Keterangan', '<input id="trN" placeholder="misal: setor laci ke BCA">') + '<div class="row end"><button class="btn" id="trGo">Simpan</button></div>');
  $('trGo').onclick = function () { try { L.transfer($('trF').value, $('trT').value, $('trA').value, $('trN').value).then(function () { closeModal(); toast('Dana dipindahkan'); }); } catch (e) { toast(e.message, true); } };
};

/* ---------- laci kasir ---------- */
function finDrawer() {
  var drawers = accs().filter(function (a) { return a.type === 'laci'; }), open = DB.all('shifts').filter(function (s) { return !s.closed; });
  var h = '<div class="card"><p class="mu">Buka laci saat toko buka (hitung uang modal), tutup laci saat toko tutup (hitung semua uang). Aplikasi membandingkan dengan catatan dan mencatat selisihnya.</p></div>';
  if (!drawers.length) return h + '<div class="alert">Belum ada akun bertipe "Laci kasir". Buat di tab Akun.</div>';
  drawers.forEach(function (a) {
    var sh = open.filter(function (s) { return s.acc === a.id; })[0];
    var today = sortBy(DB.all('cash').filter(function (c) { return c.acc === a.id && c.date >= (sh ? sh.date : dayStart(Date.now())); }), function (c) { return c.date; });
    h += '<div class="card"><div class="row"><h3 style="flex:1;margin:0">' + esc(a.name) + '</h3><span class="tag ' + (sh ? 'ok' : '') + '">' + (sh ? 'Dibuka ' + fdt(sh.date) + ' oleh ' + esc(sh.byName || sh.by) : 'Tertutup') + '</span></div>' +
      '<div class="grid g3" style="margin:10px 0"><div class="stat"><div class="k">Uang di laci menurut catatan</div><div class="v">' + rp(a.balance) + '</div></div>' +
      '<div class="stat"><div class="k">Masuk sejak dibuka</div><div class="v ok">' + rp(sum(today.filter(function (c) { return c.amt > 0; }), function (c) { return c.amt; })) + '</div></div>' +
      '<div class="stat"><div class="k">Keluar sejak dibuka</div><div class="v bad">' + rp(-sum(today.filter(function (c) { return c.amt < 0; }), function (c) { return c.amt; })) + '</div></div></div>' +
      (sh ? '<button class="btn r" data-act="shClose" data-id="' + sh.id + '">Tutup laci & hitung uang</button>' : '<button class="btn g" data-act="shOpen" data-acc="' + a.id + '">Buka laci</button>') + '</div>';
  });
  var hist = sortBy(DB.all('shifts').filter(function (s) { return s.closed; }), function (s) { return s.date; }, true).slice(0, 30);
  h += '<div class="card flat"><div class="tw"><table><tr><th>Buka</th><th>Tutup</th><th>Laci</th><th class="num">Hitung buka</th><th class="num">Hitung tutup</th><th class="num">Seharusnya</th><th class="num">Selisih</th><th>Kasir</th></tr>';
  hist.forEach(function (s) { h += '<tr><td>' + fdt(s.date) + '</td><td>' + fdt(s.closeAt) + '</td><td>' + esc(accName(s.acc)) + '</td><td class="num">' + rp(s.openCount) + '</td><td class="num">' + rp(s.closeCount) + '</td><td class="num">' + rp(s.closeExpected) + '</td><td class="num ' + (s.closeDiff < 0 ? 'bad' : s.closeDiff > 0 ? 'warn' : 'ok') + '">' + rp(s.closeDiff) + '</td><td>' + esc(s.byName || s.by) + '</td></tr>'; });
  return h + '</table>' + (hist.length ? '' : empty('Belum ada riwayat')) + '</div></div>';
}
ACT.shOpen = function (el) {
  var a = DB.get('accounts', el.dataset.acc);
  modal('Buka ' + a.name, '<p>Menurut catatan ada <b>' + rp(a.balance) + '</b> di laci.</p>' + fld('Hitung uang di laci sekarang', '<input type="number" step="any" id="shC" value="' + a.balance + '">') + '<div class="row end"><button class="btn g" id="shGo">Buka laci</button></div>');
  $('shGo').onclick = function () { L.openShift(a.id, $('shC').value).then(function () { closeModal(); toast('Laci dibuka'); }); };
};
ACT.shClose = function (el) {
  var sh = DB.get('shifts', el.dataset.id), a = DB.get('accounts', sh.acc), others = accs().filter(function (x) { return x.id !== a.id; });
  modal('Tutup ' + a.name, '<p>Seharusnya ada <b>' + rp(a.balance) + '</b>.</p>' + fld('Hasil hitung uang', '<input type="number" step="any" id="scC">') + '<div id="scD"></div>' +
    '<h3>Setor sebagian ke rekening/brankas (opsional)</h3><div class="fr">' + fld('Jumlah setor', '<input type="number" step="any" id="scA">') + fld('Ke akun', '<select id="scT">' + opt(others.map(function (x) { return { v: x.id, l: x.name }; }), accFor('transfer')) + '</select>') + '</div>' +
    '<div class="row end"><button class="btn r" id="scGo">Tutup laci</button></div>');
  $('scC').oninput = function () { var d = nz(this.value) - nz(a.balance); $('scD').innerHTML = this.value === '' ? '' : '<div class="alert ' + (d < 0 ? 'bad' : d > 0 ? '' : 'ok') + '">Selisih: <b>' + rp(d) + '</b>' + (d < 0 ? ' (uang kurang)' : d > 0 ? ' (uang lebih)' : ' (cocok)') + '</div>'; };
  $('scGo').onclick = function () { if ($('scC').value === '') return toast('Isi hasil hitung', true); L.closeShift(sh, $('scC').value, { to: $('scT').value, amt: $('scA').value }).then(function () { closeModal(); toast('Laci ditutup'); }); };
};

/* ---------- simulasi saldo ---------- */
function finSim(q) {
  var days = nz(q.days) || 30, plan = nz(q.plan), planDay = nz(q.pday) || 7, useAvg = q.avg !== '0';
  var now = dayStart(Date.now()), start = sum(liquidAccs(), function (a) { return a.balance; }), pend = accs().filter(isPending);
  var sm = L.summary(period({ p: '30d' }));
  var cashSales = sum(sm.cash.filter(function (c) { return c.kind === 'jual' || c.kind === 'piutang'; }), function (c) { return c.amt; }) / 30;
  var buys = -sum(sm.cash.filter(function (c) { return c.kind === 'beli' || c.kind === 'utang'; }), function (c) { return c.amt; }) / 30;
  var opex = -sum(sm.cash.filter(function (c) { return c.kind === 'biaya' || c.kind === 'prive'; }), function (c) { return c.amt; }) / 30;
  var ar = L.receivables(), ap = L.payables(), bal = start, rows = [], minBal = start, minDay = 0;
  for (var i = 1; i <= days; i++) {
    var d0 = now + i * DAY, inn = 0, out = 0, notes = [];
    ar.forEach(function (s) { var t = dayStart(s.dueDate || now); if ((i === 1 && t <= d0) || (t > d0 - DAY && t <= d0 && i > 1)) { inn += s.due; notes.push('piutang ' + s.custName); } });
    ap.forEach(function (p) { var t = dayStart(p.dueDate || now); if ((i === 1 && t <= d0) || (t > d0 - DAY && t <= d0 && i > 1)) { out += p.due; notes.push('bayar ' + p.supName); } });
    pend.forEach(function (a) { if (a.balance > 0 && i === Math.max(1, nz(a.settleDays) || 1)) { inn += a.balance * (1 - nz(a.fee) / 100); notes.push('pencairan ' + a.name); } });
    if (useAvg) { inn += cashSales; out += buys + opex; }
    if (plan && i === planDay) { out += plan; notes.push('rencana belanja'); }
    bal += inn - out;
    if (bal < minBal) { minBal = bal; minDay = i; }
    rows.push({ d: d0, inn: inn, out: out, bal: bal, notes: notes });
  }
  var h = '<div class="card"><p class="mu">Perkiraan total uang siap pakai ke depan, dari: saldo sekarang (tanpa dana QRIS yang belum cair; dana itu masuk saat jadwal pencairannya) + piutang yang jatuh tempo − utang supplier yang jatuh tempo' + (useAvg ? ' + rata-rata uang masuk penjualan − rata-rata belanja & biaya harian (30 hari terakhir)' : '') + '. Coba masukkan rencana belanja untuk melihat dampaknya.</p>' +
    '<div class="fr">' + fld('Jumlah hari', '<input type="number" id="smD" value="' + days + '">') + fld('Rencana belanja besar (Rp)', '<input type="number" id="smP" value="' + (plan || '') + '">') + fld('Dibayar pada hari ke-', '<input type="number" id="smPD" value="' + planDay + '">') +
    fld('Pakai rata-rata harian', '<select id="smAvg">' + opt([{ v: '1', l: 'Ya' }, { v: '0', l: 'Tidak (hanya piutang & utang)' }], useAvg ? '1' : '0') + '</select>') + '</div><button class="btn" data-act="simGo">Hitung</button></div>';
  h += '<div class="grid g4" style="margin-bottom:14px"><div class="stat"><div class="k">Saldo sekarang</div><div class="v">' + rp(start) + '</div></div><div class="stat"><div class="k">Perkiraan hari ke-' + days + '</div><div class="v">' + rp(bal) + '</div></div>' +
    '<div class="stat"><div class="k">Saldo terendah</div><div class="v ' + (minBal < 0 ? 'bad' : '') + '">' + rp(minBal) + '</div><div class="s">' + (minDay ? fdate(now + minDay * DAY) : 'hari ini') + '</div></div>' +
    '<div class="stat"><div class="k">Rata-rata/hari: masuk · keluar</div><div class="v" style="font-size:15px">' + rp(cashSales) + ' · ' + rp(buys + opex) + '</div></div></div>';
  if (minBal < 0) h += '<div class="alert bad">⚠ Saldo diperkirakan minus sekitar ' + fdate(now + minDay * DAY) + '. Pertimbangkan menagih piutang lebih cepat atau menunda belanja.</div>';
  var maxAbs = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.bal); }).concat([1]));
  h += '<div class="card"><div class="bars">' + rows.map(function (r) { return '<div class="bw" title="' + fdate(r.d) + ': ' + rp(r.bal) + '"><div class="bar" style="height:' + Math.max(2, Math.abs(r.bal) / maxAbs * 100) + '%;' + (r.bal < 0 ? 'background:var(--bad)' : '') + '"></div></div>'; }).join('') + '</div></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Tanggal</th><th class="num">Masuk</th><th class="num">Keluar</th><th class="num">Saldo</th><th>Catatan</th></tr>' +
    rows.map(function (r) { return '<tr><td>' + fdate(r.d) + '</td><td class="num">' + rp(r.inn) + '</td><td class="num">' + rp(r.out) + '</td><td class="num ' + (r.bal < 0 ? 'bad' : '') + '"><b>' + rp(r.bal) + '</b></td><td class="mu">' + esc(r.notes.join(', ')) + '</td></tr>'; }).join('') + '</table></div></div>';
  return h;
}
ACT.simGo = function () { go(link('finance', { tab: 'simulasi', days: $('smD').value, plan: $('smP').value, pday: $('smPD').value, avg: $('smAvg').value })); };

/* ---------- akun ---------- */
function finAccounts() {
  var list = sortBy(DB.all('accounts'), function (a) { return a.order || a.name; }), s = S();
  var h = '<div class="card row"><button class="btn a" data-act="accEdit">+ Akun</button><span class="mu">Contoh: Laci Kasir (laci), Kas Owner (kas), BCA & BRI (rekening bank), QRIS belum cair (dana tertunda)</span></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Akun</th><th>Jenis</th><th>No. rekening</th><th class="num">Saldo aplikasi</th><th>Terakhir dicocokkan</th><th></th></tr>';
  list.forEach(function (a) {
    h += '<tr><td><b>' + esc(a.name) + '</b>' + (a.active === false ? ' <span class="tag">nonaktif</span>' : '') + '</td><td>' + esc((ACC_TYPES.filter(function (t) { return t.v === a.type; })[0] || {}).l || '') + '</td><td>' + esc(a.no || '') + '</td><td class="num">' + rp(a.balance) + '</td>' +
      '<td>' + (a.reconAt ? fdate(a.reconAt) : '-') + '</td><td class="row" style="flex-wrap:nowrap">' + (isPending(a) ? '<button class="btn g sm" data-act="accSettle" data-id="' + a.id + '">Catat pencairan</button>' : '') + '<button class="btn sm" data-act="accRecon" data-id="' + a.id + '">Cocokkan saldo</button><button class="btn o sm" data-act="accEdit" data-id="' + a.id + '">Ubah</button></td></tr>';
  });
  h += '</table>' + (list.length ? '' : empty('Belum ada akun')) + '</div></div>';
  h += '<div class="card"><h3>Akun tujuan otomatis per metode bayar</h3><p class="mu">Saat kasir memilih metode bayar, uang otomatis masuk ke akun ini (masih bisa diganti per transaksi).</p><div class="fr" id="pmF">' +
    PAY_METHODS.map(function (m) { return fld(m.l, '<select name="' + m.v + '">' + opt(accs().map(function (a) { return { v: a.id, l: a.name }; }), s.payMap[m.v], 'Otomatis') + '</select>'); }).join('') + '</div><button class="btn" data-act="payMapSave">Simpan</button></div>';
  return h;
}
ACT.payMapSave = function () { DB.upd('settings', 'main', { payMap: formData('pmF') }).then(function () { toast('Tersimpan'); }); };
ACT.accEdit = function (el) {
  var a = el.dataset.id ? DB.get('accounts', el.dataset.id) : { type: 'bank', active: true };
  modal(a.id ? 'Ubah akun' : 'Akun baru', '<div id="acF"><div class="fr">' + fld('Nama akun', inp('name', a.name, 'text', 'placeholder="BCA Toko"')) + fld('Jenis', '<select name="type">' + opt(ACC_TYPES, a.type) + '</select>') +
    fld('No. rekening / keterangan', inp('no', a.no)) + fld('Urutan tampil', inp('order', a.order || '', 'number')) + '</div>' +
    '<div class="fr" id="acP">' + fld('Dana cair ke rekening', '<select name="settleTo">' + opt(accs().filter(function (x) { return x.type === 'bank'; }).map(function (x) { return { v: x.id, l: x.name }; }), a.settleTo) + '</select>') + fld('Potongan MDR (%)', inp('fee', a.fee != null ? a.fee : 0.3, 'number', 'step="any"')) + fld('Biasanya cair (hari)', inp('settleDays', a.settleDays || 1, 'number')) + '</div>' + (a.id ? '' : fld('Saldo awal (Rp)', inp('opening', '', 'number'))) +
    '<label class="inl"><input type="checkbox" name="active"' + (a.active !== false ? ' checked' : '') + '> Aktif</label></div><div class="row end"><button class="btn" id="acGo">Simpan</button></div>');
  function pv() { $('acP').style.display = document.querySelector('#acF [name=type]').value === 'tertunda' ? '' : 'none'; }
  document.querySelector('#acF [name=type]').onchange = pv; pv();
  $('acGo').onclick = function () {
    var d = formData('acF'), id = a.id || newId(), opening = nz(d.opening); delete d.opening;
    if (d.type !== 'tertunda') { delete d.settleTo; delete d.fee; delete d.settleDays; }
    if (!d.name) return toast('Isi nama akun', true);
    var ops = [{ t: a.id ? 'upd' : 'set', c: 'accounts', id: id, d: a.id ? d : Object.assign(d, { balance: 0, created: Date.now() }) }];
    if (opening) L.cash(ops, id, opening, 'modal', '', '', 'Saldo awal');
    L.audit(ops, a.id ? 'Ubah akun' : 'Tambah akun', d.name);
    DB.commit(ops).then(function () { closeModal(); toast('Akun tersimpan'); });
  };
};
ACT.accSettle = function (el) {
  var a = DB.get('accounts', el.dataset.id), banks = accs().filter(function (x) { return x.type === 'bank'; });
  var since = a.lastSettle || 0, rows = sortBy(DB.all('cash').filter(function (c) { return c.acc === a.id && c.amt > 0 && c.kind !== 'transfer' && c.date > since; }), function (c) { return c.date; });
  modal('Catat pencairan ' + esc(a.name), '<p>Dana belum cair menurut aplikasi: <b>' + rp(a.balance) + '</b>' + (rows.length ? ' dari ' + rows.length + ' transaksi sejak ' + fdt(rows[0].date) : '') + '.</p>' +
    '<p class="mu">Cocokkan dengan laporan settlement QRIS / mutasi rekening. Isi jumlah kotor yang dicairkan; potongan MDR dicatat sebagai biaya, sisanya menambah saldo rekening.</p>' +
    '<div class="fr">' + fld('Jumlah kotor dicairkan', '<input type="number" step="any" id="seG" value="' + Math.max(0, r2(a.balance)) + '">') + fld('Potongan MDR (Rp)', '<input type="number" step="any" id="seF">') + fld('Masuk ke rekening', '<select id="seT">' + opt(banks.map(function (x) { return { v: x.id, l: x.name }; }), a.settleTo) + '</select>') + '</div>' +
    '<div id="seN" class="alert ok"></div><div class="row end"><button class="btn g" id="seGo">Simpan pencairan</button></div>');
  function upd(auto) { var g = nz($('seG').value); if (auto) $('seF').value = Math.round(g * nz(a.fee) / 100); $('seN').innerHTML = 'Masuk rekening bersih: <b>' + rp(g - nz($('seF').value)) + '</b>'; }
  $('seG').oninput = function () { upd(true); }; $('seF').oninput = function () { upd(false); }; upd(true);
  $('seGo').onclick = function () { try { L.settle(a.id, $('seT').value, $('seG').value, $('seF').value).then(function () { closeModal(); toast('Pencairan dicatat'); }); } catch (e) { toast(e.message, true); } };
};
ACT.accRecon = function (el) {
  var a = DB.get('accounts', el.dataset.id);
  modal('Cocokkan saldo ' + a.name, '<p>Saldo menurut aplikasi: <b>' + rp(a.balance) + '</b></p>' + fld('Saldo sebenarnya (lihat mutasi bank / hitung uang)', '<input type="number" step="any" id="rcA">') + '<div id="rcD"></div>' +
    fld('Keterangan', '<input id="rcN" placeholder="misal: biaya admin bank">') + '<p class="mu">Selisih dicatat sebagai "Koreksi" supaya saldo aplikasi sama dengan saldo sebenarnya. Kalau selisihnya karena transaksi yang lupa dicatat, lebih baik catat transaksinya dulu.</p>' +
    '<div class="row end"><button class="btn" id="rcGo">Simpan</button></div>');
  $('rcA').oninput = function () { $('rcD').innerHTML = this.value === '' ? '' : '<div class="alert">Selisih: <b>' + rp(nz(this.value) - nz(a.balance)) + '</b></div>'; };
  $('rcGo').onclick = function () { if ($('rcA').value === '') return; L.reconcile(a.id, $('rcA').value, $('rcN').value).then(function (d) { closeModal(); toast(d ? 'Selisih ' + rp(d) + ' dicatat' : 'Saldo sudah cocok'); }); };
};
