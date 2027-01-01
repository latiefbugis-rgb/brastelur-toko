/* p-finance.js: akun kas & rekening, kas masuk/keluar, laci kasir, rekonsiliasi, modal berputar, simulasi saldo */
var CASH_KINDS = { titipan: 'Titipan pelanggan', dp: 'Uang muka supplier', jual: 'Penjualan', piutang: 'Terima piutang', beli: 'Pembelian', utang: 'Bayar utang supplier', biaya: 'Pengeluaran operasional', modal: 'Setor modal', prive: 'Ambil pribadi (prive)',
  transfer: 'Pindah dana', retur_jual: 'Retur penjualan', retur_beli: 'Retur pembelian', kemas: 'Biaya kemas ulang', koreksi: 'Koreksi / selisih', lain: 'Pemasukan lain' };
page('finance', {
  title: 'Keuangan', icon: '💰',
  top: function () { return '<button class="btn a" data-act="cashNew" data-k="biaya">+ Pengeluaran</button>'; },
  render: function (q) {
    var t = q.tab || 'ringkas';
    var h = tabs('finance', t, [['ringkas', 'Ringkasan'], ['kas', 'Kas masuk & keluar'], ['laci', 'Laci kasir']].concat(isBoss() ? [['cek', '🔍 Cek setoran kasir']] : []).concat([['simulasi', 'Simulasi saldo'], ['akun', 'Akun & rekonsiliasi'], ['pinjaman', 'Pinjaman'], ['mutasi', 'Cocokkan mutasi bank']]));
    return h + ({ ringkas: finSummary, kas: finCash, laci: finDrawer, cek: finCek, simulasi: finSim, akun: finAccounts, pinjaman: finLoans, mutasi: finMutasi }[t] || finSummary)(q);
  }
});
function finSummary(q) {
  var A = accs(), cap = L.capital(), cost = canCost();
  var h = depOldCard() + qrisOverCard() + '<div class="grid g4" style="margin-bottom:14px">' + A.map(function (a) {
    return '<div class="stat"><div class="k"><a href="' + link('finance', { tab: 'kas', acc: a.id }) + '" style="color:inherit">' + esc(a.name) + '</a> <span class="tag' + (isPending(a) ? ' warn' : '') + '">' + esc({ laci: 'Laci', kas: 'Kas', bank: 'Bank', ewallet: 'E-wallet', tertunda: 'Belum cair' }[a.type] || a.type) + '</span></div><div class="v ' + (a.balance < 0 ? 'bad' : '') + '">' + rp(a.balance) + '</div>' +
      (a.reconAt ? '<div class="s">dicocokkan ' + fdate(a.reconAt) + '</div>' : '') + (isPending(a) ? '<div class="s">belum masuk rekening' + (a.lastSettle ? ' · cair terakhir ' + fdt(a.lastSettle) : '') + '</div>' + (a.settleTo && (a.settleMode === 'jadwal' || a.settleMode === 'realtime') ? '<div class="s ok">⚡ Otomatis ke ' + esc(accName(a.settleTo)) + (a.settleMode === 'realtime' ? ' (real-time)' : ' · berikutnya ' + fdt(L.qrisNext(a))) + '</div>' + qrisSplit(a) : '') : '')
      + (isPending(a) && a.balance > 0 ? '<button class="btn sm" style="margin-top:6px" data-act="accSettle" data-id="' + a.id + '">Catat pencairan</button>' : '') + '<div class="s"><a href="' + link('finance', { tab: 'kas', acc: a.id }) + '">Riwayat →</a></div></div>';
  }).join('') + (cap.transit ? '<div class="stat"><div class="k">💵 Setoran kasir belum diterima</div><div class="v">' + rp(cap.transit) + '</div><div class="s">sudah keluar dari laci, belum masuk Kas Owner</div></div>' : '') + '<div class="stat" style="border-top-color:var(--gold)"><div class="k">Total uang siap pakai</div><div class="v">' + rp(cap.cash) + '</div>' + (cap.pending ? '<div class="s">+ ' + rp(cap.pending) + ' belum cair</div>' : '') + '</div></div>';
  if (!A.length) h += '<div class="alert">Belum ada akun. Buat di tab "Akun & rekonsiliasi" (misal: Laci Kasir, Kas Owner, BCA, BRI, QRIS).</div>';
  if (cost) {
    h += finProfit(q || {});
    h += '<div class="card"><h3>Modal yang sedang berputar</h3><table>' +
      '<tr><td>Uang di semua akun (siap pakai)</td><td class="num">' + rp(cap.cash) + '</td></tr>' + (cap.pending ? '<tr><td>Dana QRIS/marketplace belum cair</td><td class="num">' + rp(cap.pending) + '</td></tr>' : '') + '<tr><td>Nilai persediaan (HPP) (<a href="#" data-act="invValList">rincian</a>)</td><td class="num">' + rp(cap.inv) + '</td></tr>' +
      '<tr><td>Piutang pelanggan</td><td class="num">' + rp(cap.ar) + '</td></tr>' + (cap.dp ? '<tr><td>Uang muka di supplier (pre-order)</td><td class="num">' + rp(cap.dp) + '</td></tr>' : '') + '<tr><td>Utang ke supplier</td><td class="num bad">-' + rp(cap.ap) + '</td></tr>' +
      (cap.tit ? '<tr><td>Titipan uang pelanggan (barang belum diambil)</td><td class="num bad">-' + rp(cap.tit) + '</td></tr>' : '') +
      (cap.loan ? '<tr><td>Sisa pinjaman toko (<a href="' + link('finance', { tab: 'pinjaman' }) + '">detail</a>)</td><td class="num bad">-' + rp(cap.loan) + '</td></tr>' : '') +
      (cap.comm ? '<tr><td>Komisi reseller belum dibayar</td><td class="num bad">-' + rp(cap.comm) + '</td></tr>' : '') +
      '<tr><td><b>Modal bersih berputar</b></td><td class="num"><b>' + rp(cap.total) + '</b></td></tr></table>' +
      '<div class="mu">Modal disetor tercatat: ' + rp(sum(DB.all('cash').filter(function (c) { return c.kind === 'modal'; }), function (c) { return c.amt; })) + ' · diambil (prive): ' + rp(-sum(DB.all('cash').filter(function (c) { return c.kind === 'prive'; }), function (c) { return c.amt; })) + ' (dalam rentang data yang dimuat)</div></div>';
  }
  h += '<div class="card row"><button class="btn o" data-act="cashNew" data-k="biaya">− Pengeluaran operasional</button><button class="btn o" data-act="cashNew" data-k="modal">+ Setor modal</button><button class="btn o" data-act="cashNew" data-k="lain">+ Pemasukan lain</button>' +
    '<button class="btn o" data-act="cashNew" data-k="prive">− Ambil pribadi</button><button class="btn o" data-act="priveGoods">👤 Ambil barang pribadi</button><button class="btn o" data-act="cashTransfer">⇄ Pindah dana</button><button class="btn o" data-act="atmDeposit">🏧 Setor tunai ke rekening</button><a class="btn o" href="' + link('finance', { tab: 'pinjaman' }) + '">🤝 Pinjaman</a><a class="btn o" href="' + link('reports', { tab: 'pl' }) + '">Laba rugi</a><a class="btn o" href="' + link('reports', { tab: 'cf' }) + '">Arus kas</a></div>';
  var pr = period({ p: 'month' }), sm = L.summary(pr);
  if (!cost) h += '<div class="card"><h3>Pengeluaran bulan ini per kategori</h3>' + (Object.keys(sm.expCats).length ? '<table>' + sortBy(Object.keys(sm.expCats), function (k) { return -sm.expCats[k]; }).map(function (k) { return '<tr><td>' + esc(k) + '</td><td class="num">' + rp(sm.expCats[k]) + '</td></tr>'; }).join('') + '</table>' : '<p class="mu">Belum ada pengeluaran.</p>') + '</div>';
  return h;
}
// Ringkasan laba: laba kotor → operasional → laba bersih → diambil pribadi (uang & barang) → sisa laba
var FP = null;
function finProfitData(pr) {
  var sm = L.summary(pr);
  var opx = sm.cash.filter(function (c) { return c.kind === 'biaya' && c.cat !== 'Komisi'; });
  var pv = sm.cash.filter(function (c) { return c.kind === 'prive'; });
  var pvb = sm.moves.filter(function (m) { return m.type === 'prive'; });
  var byAcc = {};
  pv.forEach(function (c) { byAcc[c.acc] = (byAcc[c.acc] || 0) - c.amt; });
  var pvU = -sum(pv, function (c) { return c.amt; }), pvB = r2(sum(pvb, function (m) { return -m.qty * nz(m.cost); }));
  return { pr: pr, sm: sm, opx: opx, pv: pv, pvb: pvb, byAcc: byAcc, pvU: pvU, pvB: pvB, rest: sm.net - pvU - pvB };
}
function finProfit(q) {
  var d = FP = finProfitData(period(Object.assign({ p: 'month' }, q))), sm = d.sm, gb = d.gb = gajiBerjalan(d.pr), un = gb && gb.unpaid ? gb.unpaid : 0;
  var r = function (l, v, o) { o = o || {}; return '<tr' + (o.b ? ' style="font-weight:700"' : '') + '><td' + (o.ind ? ' style="padding-left:22px"' : '') + '>' + (o.act ? '<a href="#" data-act="' + o.act + '">' + l + ' ›</a>' : l) + '</td><td class="num' + (v < 0 ? ' bad' : '') + '">' + rp(v) + '</td></tr>'; };
  var accLbl = function (id) { var a = DB.get('accounts', id); var t = a ? ({ kas: 'Kas owner', laci: 'Laci kasir', bank: 'Rekening', ewallet: 'E-wallet' }[a.type] || '') : ''; return 'dari ' + esc(accName(id)) + (t && a.name.toLowerCase().indexOf(t.split(' ')[0].toLowerCase()) < 0 ? ' <span class="mu">(' + t + ')</span>' : ''); };
  var h = '<div class="card"><h3>Ringkasan laba</h3>' + periodBar('finance', q) + '<table>' +
    r('Omzet', sm.omzet) + r('Modal barang terjual (HPP)', -sm.hpp) + r('Laba kotor', sm.gp, { b: 1 }) +
    r('Biaya operasional (termasuk gaji)', -sm.opex, { act: 'fpOps' }) +
    (sm.commission ? r('Komisi reseller', -sm.commission) : '') + (sm.loss ? r('Barang rusak / hilang / susut', -sm.loss, { act: 'fpLoss' }) : '') + (sm.other ? r('Pemasukan lain', sm.other, { act: 'fpOther' }) : '') +
    r('Laba bersih', sm.net, { b: 1 }) +
    (gb ? (gb.noAuth ? '<tr><td colspan="2" class="mu" style="font-size:12px">Gaji berjalan belum dibayar tidak terlihat: hubungkan aplikasi absensi di menu <a href="' + link('kasbon') + '">Kasbon</a>.</td></tr>' : gb.loading ? '<tr><td colspan="2" class="mu" style="font-size:12px">Memuat gaji berjalan dari absensi…</td></tr>' : r('Gaji berjalan belum dibayar (perkiraan dari absensi)', -un, { act: 'fpGaji', ind: 1 }) + r('Laba bersih setelah gaji berjalan', sm.net - un, { b: 1 })) : '') +
    r('Diambil pribadi owner: uang', -d.pvU, { act: d.pv.length ? 'fpPrive' : '' }) +
    Object.keys(d.byAcc).map(function (id) { return r(accLbl(id), -d.byAcc[id], { ind: 1 }); }).join('') +
    r('Diambil pribadi owner: barang (harga modal)', -d.pvB, { act: d.pvb.length ? 'fpPriveB' : '' }) +
    '<tr style="font-weight:800;border-top:2px solid var(--line)"><td>Sisa laba</td><td class="num' + (d.rest - un < 0 ? ' bad' : '') + '">' + rp(d.rest - un) + '</td></tr></table>' +
    '<p class="mu">Sisa laba = laba bersih − semua yang diambil owner (uang dari kas owner, laci, atau rekening + barang toko). ' +
    (un ? 'Sudah dikurangi gaji berjalan yang belum dibayar. ' : '') + (d.rest - un < 0 ? '<b class="bad">Minus berarti owner mengambil lebih dari laba, jadi modal toko berkurang.</b>' : 'Plus berarti laba itu tetap tinggal di toko dan menambah modal.') + '</p>' +
    '<div class="row"><button class="btn o sm" data-act="fpCopy">Salin</button><button class="btn o sm" data-act="fpWa">WhatsApp</button></div></div>';
  return h;
}
function fpText() {
  var d = FP, sm = d.sm, L2 = ['*RINGKASAN LABA*', fdate(d.pr.from) + (d.pr.to - d.pr.from > DAY ? ' – ' + fdate(d.pr.to - 1) : ''), '',
    'Omzet: ' + rp(sm.omzet), 'Laba kotor: *' + rp(sm.gp) + '*', 'Biaya operasional: ' + rp(sm.opex)];
  if (sm.commission) L2.push('Komisi reseller: ' + rp(sm.commission));
  if (sm.loss) L2.push('Barang rusak/hilang/susut: ' + rp(sm.loss));
  if (sm.other) L2.push('Pemasukan lain: ' + rp(sm.other));
  L2.push('Laba bersih: *' + rp(sm.net) + '*', '', 'Diambil pribadi (uang): ' + rp(d.pvU));
  Object.keys(d.byAcc).forEach(function (id) { L2.push('  • dari ' + accName(id) + ': ' + rp(d.byAcc[id])); });
  L2.push('Diambil pribadi (barang): ' + rp(d.pvB), '', '*Sisa laba: ' + rp(d.rest) + '*');
  return L2.join('\n');
}
ACT.fpCopy = function () { navigator.clipboard.writeText(fpText()).then(function () { toast('Disalin'); }); };
ACT.fpWa = function () { window.open(waShare(fpText()), '_blank'); };
ACT.fpOps = function () {
  var d = FP, g = {};
  d.opx.forEach(function (c) { var k = c.cat || 'Lain-lain'; (g[k] = g[k] || []).push(c); });
  var ks = sortBy(Object.keys(g), function (k) { return sum(g[k], function (c) { return c.amt; }); });
  var h = ks.length ? ks.map(function (k) {
    var tot = -sum(g[k], function (c) { return c.amt; });
    return '<details style="margin-bottom:6px"><summary style="cursor:pointer;display:flex;justify-content:space-between"><b>' + esc(k) + ' <span class="mu">(' + g[k].length + ')</span></b><b>' + rp(tot) + '</b></summary><table class="stack"><tr><th>Tanggal</th><th>Keterangan</th><th>Dari</th><th class="num">Jumlah</th></tr>' +
      sortBy(g[k], function (c) { return -c.date; }).map(function (c) { return '<tr><td class="stH">' + fdt(c.date) + '</td><td data-l="Keterangan">' + esc(c.note || '-') + '</td><td data-l="Dari">' + esc(accName(c.acc)) + '</td><td class="num" data-l="Jumlah">' + rp(-c.amt) + '</td></tr>'; }).join('') + '</table></details>';
  }).join('') + '<p style="text-align:right"><b>Total ' + rp(d.sm.opex) + '</b></p>' : '<p class="mu">Belum ada biaya operasional di periode ini.</p>';
  modal('Rincian biaya operasional', h + '<p class="mu">Klik kategori untuk melihat tiap pengeluaran.</p>');
};
ACT.fpPrive = function () {
  var d = FP;
  modal('Uang diambil pribadi owner', '<table class="stack"><tr><th>Tanggal</th><th>Keterangan</th><th>Dari</th><th class="num">Jumlah</th></tr>' + sortBy(d.pv, function (c) { return -c.date; }).map(function (c) { return '<tr><td class="stH">' + fdt(c.date) + '</td><td data-l="Keterangan">' + esc(c.note || '-') + '</td><td data-l="Dari">' + esc(accName(c.acc)) + '</td><td class="num" data-l="Jumlah">' + rp(-c.amt) + '</td></tr>'; }).join('') + '</table><p style="text-align:right"><b>Total ' + rp(d.pvU) + '</b></p>');
};
ACT.fpOther = function () {
  var xs = sortBy(FP.sm.cash.filter(function (c) { return c.kind === 'lain'; }), function (c) { return -c.date; });
  var ong = xs.filter(function (c) { return c.cat === 'Ongkir'; }), boss = isBoss();
  modal('Pemasukan lain', '<table class="stack"><tr><th>Tanggal</th><th>Keterangan</th><th>Masuk ke</th><th class="num">Jumlah</th>' + (boss && ong.length ? '<th></th>' : '') + '</tr>' + xs.map(function (c) { return '<tr><td class="stH">' + fdt(c.date) + '</td><td data-l="Keterangan">' + esc((c.cat ? c.cat + ': ' : '') + (c.note || '-')) + '</td><td data-l="Masuk ke">' + esc(accName(c.acc)) + '</td><td class="num" data-l="Jumlah">' + rp(c.amt) + '</td>' +
    (boss && c.cat === 'Ongkir' ? '<td><button class="btn o sm" data-act="fpOngFix" data-ref="' + esc(c.ref || c.id) + '">Bukan pemasukan</button></td>' : (boss && ong.length ? '<td></td>' : '')) + '</tr>'; }).join('') + '</table><p style="text-align:right"><b>Total ' + rp(FP.sm.other) + '</b></p>' +
    (boss && ong.length ? '<div class="alert">Ongkir yang <b>diambil pengantar dari laci</b> bukan pemasukan toko. Tekan <b>Bukan pemasukan</b> di barisnya, atau <button class="btn o sm" data-act="fpOngFix" data-ref="*">Ubah semua ongkir (' + ong.length + ')</button>. Saldo akun tidak berubah; hanya laba yang dikoreksi. Ongkir yang memang disimpan toko biarkan saja.</div>' : '') +
    '<p class="mu">Semua catatan juga bisa dilihat di <b>Kas masuk & keluar</b> dengan jenis <b>Pemasukan lain</b>. Kalau ada yang salah, buka di sana lalu hapus/perbaiki.</p>');
};
ACT.fpOngFix = function (el) {
  var ref = el.dataset.ref;
  var xs = FP.sm.cash.filter(function (c) { return c.kind === 'lain' && c.cat === 'Ongkir' && (ref === '*' || (c.ref || c.id) === ref); });
  if (!xs.length) return;
  var tot = sum(xs, function (c) { return c.amt; });
  if (!confirm('Ubah ' + xs.length + ' catatan ongkir (' + rp(tot) + ') menjadi BUKAN pemasukan?\n\nUang ini dianggap sudah diambil pengantar dari laci. Saldo akun tidak berubah, laba bersih berkurang ' + rp(tot) + '.')) return;
  var ops = xs.map(function (c) { return { t: 'upd', c: 'cash', id: c.id, d: { kind: 'transfer', fixedFrom: 'lain', note: (c.note || '') + ' · diambil pengantar dari laci (dikoreksi)' } }; });
  L.audit(ops, 'Koreksi ongkir', xs.length + ' catatan', 'bukan pemasukan ' + rp(tot));
  DB.commit(ops).then(function () { closeModal(); toast('Ongkir dikoreksi: bukan pemasukan'); render(); });
};
ACT.fpLoss = function () {
  var xs = sortBy(FP.sm.moves.filter(function (m) { return m.type === 'rusak' || m.type === 'kedaluwarsa' || m.type === 'hilang' || m.type === 'opname'; }), function (m) { return -m.date; });
  modal('Barang rusak / hilang / susut', '<table class="stack"><tr><th>Tanggal</th><th>Barang</th><th>Jumlah</th><th class="num">Nilai</th></tr>' + xs.map(function (m) { var p = prod(m.pid), v = -m.qty * nz(m.cost); return '<tr><td class="stH">' + fdt(m.date) + '</td><td data-l="Barang">' + esc(p ? p.name : m.pid) + '<div class="mu">' + esc(MOVE_TYPES[m.type] || m.type) + (m.note ? ' · ' + esc(m.note) : '') + '</div></td><td data-l="Jumlah">' + esc((m.qty > 0 ? '+' : '−') + fmtQty(p, Math.abs(m.qty))) + '</td><td class="num' + (v < 0 ? ' ok' : '') + '" data-l="Nilai">' + rp(v) + (isBoss() ? '<div><button class="btn o sm" data-act="slMark" data-id="' + m.id + '" style="margin-top:4px">✏️ Salah input</button></div>' : '') + '</td></tr>'; }).join('') + '</table><p style="text-align:right"><b>Total ' + rp(FP.sm.loss) + '</b></p>' +
    '<p class="mu">Stok opname yang <b>lebih</b> (+) mengurangi total kerugian. <b>✏️ Salah input</b> = perubahan stok itu karena salah ketik (bukan barang benar-benar hilang/rusak): tidak lagi dihitung rugi, stok tidak berubah.</p>');
};
ACT.fpPriveB = function () {
  var d = FP;
  modal('Barang diambil pribadi owner', '<table class="stack"><tr><th>Tanggal</th><th>Barang</th><th>Jumlah</th><th class="num">Nilai modal</th></tr>' + sortBy(d.pvb, function (m) { return -m.date; }).map(function (m) { var p = prod(m.pid); return '<tr><td class="stH">' + fdt(m.date) + '</td><td data-l="Barang">' + esc(p ? p.name : m.pid) + (m.note ? '<div class="mu">' + esc(m.note) + '</div>' : '') + '</td><td data-l="Jumlah">' + esc(fmtQty(p, -m.qty)) + '</td><td class="num" data-l="Nilai modal">' + rp(-m.qty * nz(m.cost)) + '</td></tr>'; }).join('') + '</table><p style="text-align:right"><b>Total ' + rp(d.pvB) + '</b></p>');
};

function finCash(q) {
  var pr = period(Object.assign({ p: 'month' }, q));
  var list = sortBy(DB.all('cash').filter(function (c) { return inPeriod(c.date, pr) && (!q.acc || c.acc === q.acc) && (!q.kind || c.kind === q.kind); }), function (c) { return c.date; }, true);
  var h = periodBar('finance', Object.assign({ p: 'month' }, q)) + '<div class="card row"><select data-ch="finF" data-k="acc" style="width:auto">' + opt(accs().map(function (a) { return { v: a.id, l: a.name }; }), q.acc, 'Semua akun') + '</select>' +
    '<select data-ch="finF" data-k="kind" style="width:auto">' + opt(Object.keys(CASH_KINDS).map(function (k) { return { v: k, l: CASH_KINDS[k] }; }), q.kind, 'Semua jenis') + '</select><span class="sp"></span><button class="btn o" data-act="cashCSV">⬇ CSV</button></div>';
  var tin = sum(list.filter(function (c) { return c.amt > 0; }), function (c) { return c.amt; }), tout = -sum(list.filter(function (c) { return c.amt < 0; }), function (c) { return c.amt; });
  h += '<div class="grid g3" style="margin-bottom:14px"><div class="stat"><div class="k">Masuk</div><div class="v ok">' + rp(tin) + '</div></div><div class="stat"><div class="k">Keluar</div><div class="v bad">' + rp(tout) + '</div></div><div class="stat"><div class="k">Bersih</div><div class="v">' + rp(tin - tout) + '</div></div></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Waktu</th><th>Akun</th><th>Jenis</th><th>Keterangan</th><th class="num">Masuk</th><th class="num">Keluar</th><th>Oleh</th>' + (isBoss() ? '<th></th>' : '') + '</tr>';
  list.slice(0, 500).forEach(function (c) {
    h += '<tr><td>' + fdt(c.date) + '</td><td>' + esc(accName(c.acc)) + '</td><td>' + esc(CASH_KINDS[c.kind] || c.kind) + (c.cat ? '<div class="mu">' + esc(c.cat) + '</div>' : '') + '</td><td>' + (c.refNo ? esc(c.refNo) + ' · ' : '') + esc(c.note || '') + '</td>' +
      '<td class="num ok">' + (c.amt > 0 ? rp(c.amt) : '') + '</td><td class="num bad">' + (c.amt < 0 ? rp(-c.amt) : '') + '</td><td class="mu">' + esc((c.by || '').split('@')[0]) + '</td>' +
      (isBoss() ? '<td>' + (c.void ? '<span class="tag bad">dibatalkan</span>' : c.voidOf ? '<span class="tag">pembatalan</span>' : L.cashGroup(c) ? '<button class="btn o sm" data-act="cashVoid" data-id="' + c.id + '">Batalkan</button>' : '') + (!c.void && c.kind === 'transfer' && c.amt > 0 && /^Setor tunai dari/.test(c.note || '') ? ' <button class="btn o sm" data-act="atmRep" data-id="' + c.id + '">📤 Laporan</button>' : '') + '</td>' : '') + '</tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Tidak ada catatan')) + '</div></div>';
}
ACT.cashVoid = function (el) {
  var c = DB.get('cash', el.dataset.id), g = L.cashGroup(c); if (!g) return toast('Catatan ini tidak bisa dibatalkan di sini', true);
  modal('Batalkan catatan uang', '<p>Catatan berikut akan dibatalkan. Saldo akun dikembalikan seperti sebelum dicatat; catatan asli tetap terlihat dengan tanda <b>dibatalkan</b>.</p><table>' +
    g.map(function (e) { return '<tr><td>' + fdt(e.date) + '</td><td>' + esc(accName(e.acc)) + '</td><td>' + esc(e.note || CASH_KINDS[e.kind] || '') + '</td><td class="num ' + (e.amt < 0 ? 'bad' : 'ok') + '">' + rp(e.amt) + '</td></tr>'; }).join('') + '</table>' +
    fld('Alasan', '<input id="cvW" placeholder="misal: salah jumlah, seharusnya 15.000">') + '<p class="mu" style="font-size:12px">Setelah dibatalkan, catat ulang dengan data yang benar.</p><div class="row end"><button class="btn o" data-act="closeModal">Tidak</button><button class="btn r" id="cvGo">Batalkan catatan</button></div>');
  $('cvGo').onclick = function () { this.disabled = true; L.voidCash(c, $('cvW').value).then(function () { closeModal(); toast('Catatan dibatalkan'); }); };
};
ACT.finF = function (el) { var q = Object.assign({}, CUR.q); q[el.dataset.k] = el.value; go(link('finance', q)); };
ACT.cashCSV = function () {
  var pr = period(CUR.q), rows = [['Tanggal', 'Akun', 'Jenis', 'Kategori', 'Referensi', 'Keterangan', 'Jumlah', 'Oleh']];
  sortBy(DB.all('cash').filter(function (c) { return inPeriod(c.date, pr); }), function (c) { return c.date; }).forEach(function (c) { rows.push([fdt(c.date), accName(c.acc), CASH_KINDS[c.kind] || c.kind, c.cat || '', c.refNo || '', c.note || '', c.amt, c.by]); });
  downloadFile('kas-' + dk(pr.from) + '.csv', toCSV(rows), 'text/csv');
};
// pengeluaran yang sering dicatat: dibentuk otomatis dari riwayat 120 hari, untuk diisi sekali klik
function expQuick(kinds) {
  var since = Date.now() - 120 * 864e5, g = {};
  DB.all('cash').forEach(function (c) {
    if (kinds.indexOf(c.kind) < 0 || c.ref || c.void || c.voidOf || nz(c.date) < since || !(c.note || '').trim()) return;
    var key = c.kind + '|' + (c.kind === 'biaya' ? c.cat || '' : '') + '|' + c.note.trim().toLowerCase(), x = g[key];
    if (!x) x = g[key] = { kind: c.kind, cat: c.kind === 'biaya' ? c.cat || '' : '', note: c.note.trim(), n: 0, at: 0, amt: 0 };
    x.n++; if (nz(c.date) > x.at) { x.at = nz(c.date); x.amt = Math.abs(nz(c.amt)); }
  });
  var L2 = Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.n - a.n || b.at - a.at; }).slice(0, 10);
  if (!L2.length) return '<p class="mu" style="font-size:12px;margin:0 0 8px">💡 Pengeluaran yang sering dicatat akan muncul di sini sebagai tombol cepat.</p>';
  window._EXQ = L2;
  return '<div style="margin:0 0 8px"><div class="mu" style="font-size:12px;margin-bottom:4px">⚡ Sering dicatat (klik untuk isi otomatis, jumlah bisa diubah):</div><div style="display:flex;flex-wrap:wrap;gap:6px">' +
    L2.map(function (x, i) { return '<button type="button" class="btn o sm exq" data-i="' + i + '" style="text-align:left">' + (x.kind === 'prive' ? '👤 ' : '🧾 ') + esc(x.note) + ' <b>' + rp(x.amt) + '</b></button>'; }).join('') + '</div></div>';
}
function expQuickBind(fill) {
  document.querySelectorAll('.exq').forEach(function (b) { b.onclick = function () { fill(window._EXQ[+b.dataset.i]); }; });
}
ACT.cashNew = function (el) {
  var k = el.dataset.k, s = S(), titles = { biaya: 'Pengeluaran operasional', modal: 'Setor modal', prive: 'Ambil uang pribadi (prive)', lain: 'Pemasukan lain' };
  var promos = DB.all('promos');
  var h = '<div class="fr">' + fld('Jumlah (Rp)', '<input type="number" step="any" id="ceA">') + fld(k === 'biaya' || k === 'prive' ? 'Dibayar dari' : 'Masuk ke', '<select id="ceAcc">' + opt(accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; }), accFor(k === 'biaya' ? 'tunai' : 'transfer')) + '</select>') + '</div>';
  if (k === 'biaya') h += '<div class="fr">' + fld('Kategori', '<select id="ceC">' + opt(s.expenseCats.indexOf('Biaya admin & MDR') < 0 ? s.expenseCats.concat(['Biaya admin & MDR']) : s.expenseCats, '') + '</select>') + (promos.length ? fld('Untuk kampanye (opsional)', '<select id="ceCamp">' + opt(promos.map(function (p) { return { v: p.id, l: p.name || p.code }; }), '', '-') + '</select>') : '') + '</div>';
  h += fld('Keterangan', '<input id="ceN">');
  if (isBoss()) h += fld('Tanggal & jam', '<input type="datetime-local" id="ceD" value="' + new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) + '">') + '<p class="mu" style="font-size:12px;margin:-4px 0 8px">Ubah tanggal kalau mencatat transaksi yang sudah lewat (misal biaya transfer kemarin).</p>';
  if (k === 'biaya' || k === 'prive') h = expQuick([k]) + h;
  if (k === 'modal') h += '<p class="mu">Uang dari owner/investor untuk usaha. Tidak dihitung sebagai omzet atau laba.</p>';
  if (k === 'prive') h += kkModeField('ceK') + '<p class="mu">Uang usaha yang diambil untuk keperluan pribadi. Tidak dihitung sebagai biaya usaha, jadi laba tetap akurat.</p>';
  modal(titles[k], h + '<div class="row end"><button class="btn" id="ceGo">Simpan</button></div>');
  expQuickBind(function (x) { $('ceA').value = x.amt; $('ceN').value = x.note; if ($('ceC') && x.cat) $('ceC').value = x.cat; $('ceA').focus(); });
  $('ceGo').onclick = function () {
    var d = Object.assign({ kind: k, acc: $('ceAcc').value, amt: $('ceA').value, cat: $('ceC') ? $('ceC').value : '', camp: $('ceCamp') ? $('ceCamp').value : '', note: $('ceN').value }, k === 'prive' ? kkModeRead('ceK') : {}), ts = $('ceD') && $('ceD').value ? new Date($('ceD').value).getTime() : 0;
    if (ts > Date.now() + 60000) return toast('Tanggal tidak boleh di masa depan', true);
    try { L.at(ts, function () { return L.cashEntry(d); }).then(function () { closeModal(); toast('Tersimpan'); }); }
    catch (e) { toast(e.message, true); }
  };
};
ACT.cashTransfer = function () {
  var al = accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; });
  modal('Pindah dana antar akun', '<div class="fr">' + fld('Dari', '<select id="trF">' + opt(al, accFor('tunai')) + '</select>') + fld('Ke', '<select id="trT">' + opt(al, accFor('transfer')) + '</select>') + fld('Jumlah', '<input type="number" step="any" id="trA">') + '</div>' +
    fld('Keterangan', '<input id="trN" placeholder="misal: setor laci ke BCA">') + '<div class="row end"><button class="btn" id="trGo">Simpan</button></div>');
  $('trGo').onclick = function () { try { L.transfer($('trF').value, $('trT').value, $('trA').value, $('trN').value).then(function () { closeModal(); toast('Dana dipindahkan'); }); } catch (e) { toast(e.message, true); } };
};

/* ---------- laci kasir & pergantian shift ---------- */
var EXP_KINDS = { biaya: 1, prive: 1, beli: 1, utang: 1, kemas: 1, dp: 1 };
function shiftSummary(sh, end) {
  end = end || Date.now();
  var cs = DB.all('cash').filter(function (c) { return c.acc === sh.acc && c.date >= sh.date && c.date <= end && !c.void && !c.voidOf; }); // catatan dibatalkan + pembatalannya saling meniadakan
  var f = function (k) { return sum(cs.filter(function (c) { return c.kind === k; }), function (c) { return c.amt; }); };
  var exps = sortBy(cs.filter(function (c) { return EXP_KINDS[c.kind] && c.amt < 0; }), function (c) { return c.date; });
  // uang tunai keluar dari laci yang sudah dibayar pelanggan lewat transfer/QRIS (ongkir kurir, tarik tunai)
  var outs = sortBy(cs.filter(function (c) { return c.kind === 'transfer' && c.cashOut && c.cashOut !== 'masuk'; }), function (c) { return c.date; });
  var sales = DB.all('sales').filter(function (x) { return x.status !== 'batal' && x.date >= sh.date && x.date <= end; }), by = { tunai: 0, transfer: 0, qris: 0, tempo: 0 };
  var cnt = {}, byAcc = {};
  sales.forEach(function (x) {
    var seen = {};
    (x.pays || []).forEach(function (p) { by[p.m] = nz(by[p.m]) + nz(p.amt); if (nz(p.amt) > 0 && !seen[p.m]) { seen[p.m] = 1; cnt[p.m] = nz(cnt[p.m]) + 1; }
      if (p.m !== 'tunai' && p.acc && nz(p.amt)) { var k = p.m + '|' + p.acc; byAcc[k] = nz(byAcc[k]) + nz(p.amt); } });
    var due = Math.max(0, nz(x.total) - sum(x.pays || [], function (p) { return p.amt; })); by.tempo += due; if (due > 0) cnt.tempo = nz(cnt.tempo) + 1;
  });
  return {
    cancels: cs.filter(function (c) { return (c.kind === 'jual' || c.kind === 'retur_jual') && c.amt < 0; }),
    open: nz(sh.openCount), cashSales: f('jual') + f('retur_jual'), arIn: f('piutang'), exps: exps, expTotal: -sum(exps, function (c) { return c.amt; }),
    outs: outs, outTotal: -sum(outs, function (c) { return c.amt; }),
    transfers: f('transfer') - sum(outs, function (c) { return c.amt; }), other: f('lain') + f('modal') + f('pinjam'), salesCount: sales.length, salesTotal: sum(sales, function (x) { return x.total; }), byMethod: by, cnt: cnt, byAcc: byAcc
  };
}
function finDrawer() {
  var drawers = accs().filter(function (a) { return a.type === 'laci'; }), open = DB.all('shifts').filter(function (s) { return !s.closed; });
  var h = '<div class="card"><p class="mu">Mulai shift: hitung uang modal di laci. Selama shift, catat uang yang diambil dari laci lewat <b>Pengeluaran laci</b>. Ganti shift: hitung <b>uang besar</b> (disetor) dan <b>uang kecil</b> (modal yang tinggal di laci), lalu kirim laporannya ke grup.</p></div>';
  if (!drawers.length) return h + '<div class="alert">Belum ada akun bertipe "Laci kasir". Buat di Keuangan → Akun.</div>';
  h += depPendingCard() + pocketCard();
  drawers.forEach(function (a) {
    var sh = open.filter(function (s) { return s.acc === a.id; })[0];
    h += '<div class="card"><div class="row"><h3 style="flex:1;margin:0">' + esc(a.name) + '</h3><span class="tag ' + (sh ? 'ok' : '') + '">' + (sh ? 'Shift ' + esc(sh.byName || sh.by) + ' sejak ' + fdt(sh.date) : 'Tertutup') + '</span>' + (sh && isBoss() ? '<button class="btn o sm" data-act="shOwner" data-id="' + sh.id + '" title="Kalau shift dibuka dengan akun yang salah">Ganti nama kasir</button>' : '') + '</div>';
    if (sh) {
      var m = shiftSummary(sh);
      h += '<div class="grid g4" style="margin:10px 0"><div class="stat"><div class="k">Modal awal</div><div class="v">' + rp(m.open) + '</div></div>' +
        '<div class="stat"><div class="k">Penjualan tunai</div><div class="v ok">' + rp(m.cashSales) + '</div><div class="s">+ piutang tunai ' + rp(m.arIn) + '</div>' + (m.cancels.length ? '<div class="s bad"><a href="#" data-act="shCancels" data-id="' + sh.id + '" style="color:inherit">termasuk ' + m.cancels.length + ' pembatalan/retur −' + rp(-sum(m.cancels, function (c) { return c.amt; })) + ' ›</a></div>' : '') + '</div>' +
        '<div class="stat"><div class="k">Pengeluaran laci</div><div class="v bad">' + rp(m.expTotal) + '</div><div class="s">' + m.exps.length + ' catatan</div></div>' +
        '<div class="stat"><div class="k">Seharusnya di laci</div><div class="v">' + rp(a.balance) + '</div></div></div>';
      if (m.exps.length) h += '<table>' + m.exps.map(function (c) { return '<tr><td class="mu">' + ftime(c.date) + '</td><td>' + esc(expLabel(c)) + (c.cat ? ' <span class="tag">' + esc(c.cat) + '</span>' : '') + '<div class="mu">' + esc((c.by || '').split('@')[0]) + '</div></td><td class="num bad">' + rp(-c.amt) + '</td></tr>'; }).join('') + '</table>';
      if (m.outs.length) h += '<h4 style="margin:10px 0 4px">Tunai keluar, sudah dibayar lewat transfer/QRIS: ' + rp(m.outTotal) + '</h4><table>' + m.outs.map(function (c) { return '<tr><td class="mu">' + ftime(c.date) + '</td><td>' + esc(c.note) + (c.refNo ? ' <span class="mu">' + esc(c.refNo) + '</span>' : '') + '</td><td class="num">' + rp(-c.amt) + '</td></tr>'; }).join('') + '</table>';
      h += '<div class="mu" style="margin:8px 0">Penjualan shift ini: ' + m.salesCount + ' transaksi, ' + rp(m.salesTotal) + ' (tunai ' + rp(m.byMethod.tunai) + ' · transfer ' + rp(m.byMethod.transfer) + ' · QRIS ' + rp(m.byMethod.qris) + (m.byMethod.tempo ? ' · tempo ' + rp(m.byMethod.tempo) : '') + ')</div>';
      h += '<div class="row"><button class="btn o" data-act="drawerExp" data-acc="' + a.id + '">− Pengeluaran laci</button><button class="btn o" data-act="cashSwapNew" data-acc="' + a.id + '">⇄ Tukar transfer jadi tunai</button><button class="btn r" data-act="shClose" data-id="' + sh.id + '">Laporan & ganti shift</button></div>';
    } else h += '<div class="row" style="margin-top:10px"><span class="mu" style="flex:1">Uang di laci menurut catatan: <b>' + rp(a.balance) + '</b></span><button class="btn g" data-act="shOpen" data-acc="' + a.id + '">Mulai shift (buka laci)</button></div>';
    h += '</div>';
  });
  var hist = sortBy(DB.all('shifts').filter(function (s) { return s.closed && !s.void; }), function (s) { return s.date; }, true).slice(0, 30);
  h += '<div class="card flat"><div class="tw"><table><tr><th>Shift</th><th>Kasir</th><th class="num">Modal awal</th><th class="num">Tunai masuk</th><th class="num">Pengeluaran</th><th class="num">Uang besar</th><th class="num">Uang kecil</th><th class="num">Selisih</th><th></th></tr>';
  hist.forEach(function (s) { h += '<tr><td>' + fdt(s.date) + '<div class="mu">s/d ' + fdt(s.closeAt) + '</div></td><td>' + esc(s.byName || s.by) + '</td><td class="num">' + rp(s.openCount) + '</td><td class="num">' + (s.sum ? rp(s.sum.cashSales + s.sum.arIn) : '-') + '</td><td class="num">' + (s.sum ? rp(s.sum.expTotal) : '-') + '</td><td class="num">' + (s.big != null ? rp(s.big) + depTag(s) : '-') + '</td><td class="num">' + (s.small != null ? rp(s.small) : rp(s.closeCount)) + '</td><td class="num ' + (s.closeDiff < 0 ? 'bad' : s.closeDiff > 0 ? 'warn' : 'ok') + '">' + rp(s.closeDiff) + (nz(s.lateN) ? '<div class="mu" style="font-size:11px">termasuk ' + s.lateN + ' susulan ' + rp(s.lateAmt) + '</div>' : '') + '</td><td><button class="btn o sm" data-act="shReport" data-id="' + s.id + '">💬</button>' + (isBoss() && !s.recvAt && s.closed ? ' <button class="btn o sm" data-act="shFix" data-id="' + s.id + '" title="Koreksi hitungan tutup (salah ketik)">✏️</button>' : '') + (isBoss() && !s.recvAt ? ' <button class="btn o sm" data-act="shVoid" data-id="' + s.id + '" title="Hapus shift dobel/salah">🗑</button>' : '') + '</td></tr>'; });
  return h + '</table>' + (hist.length ? '' : empty('Belum ada riwayat shift')) + '</div></div>';
}
function expLabel(c) { return (c.kind === 'beli' || c.kind === 'utang' ? 'Bayar barang: ' : c.kind === 'prive' ? 'Pribadi owner: ' : c.kind === 'biaya' && c.cat ? c.cat + ': ' : '') + (c.note || c.cat || CASH_KINDS[c.kind] || ''); }
ACT.cashSwapNew = function (el) {
  var a = DB.get('accounts', el.dataset.acc), banks = accs().filter(function (x) { return x.type === 'bank' || x.type === 'ewallet' || x.type === 'tertunda'; });
  modal('Tukar transfer jadi tunai', '<p class="mu">Pelanggan mentransfer / bayar QRIS ke rekening toko, lalu menerima uang tunai dari <b>' + esc(a.name) + '</b>. Uang laci berkurang, saldo rekening bertambah; tidak dihitung sebagai omzet atau biaya. <b>Cek dulu dananya sudah masuk</b> sebelum memberikan uang.</p>' +
    '<div class="fr">' + fld('Uang tunai diberikan (Rp)', '<input type="number" step="any" inputmode="numeric" id="cwA">') + fld('Biaya jasa (opsional)', '<input type="number" step="any" inputmode="numeric" id="cwF" placeholder="0">') + '</div>' +
    '<div class="fr">' + fld('Masuk ke rekening', '<select id="cwB">' + opt(banks.map(function (x) { return { v: x.id, l: x.name }; }), accFor('transfer')) + '</select>') + fld('Keterangan', '<input id="cwN" placeholder="nama pelanggan / keperluan">') + '</div><div id="cwI" class="mu"></div><div class="row end"><button class="btn a" id="cwGo">Simpan</button></div>');
  function upd() { $('cwI').innerHTML = nz($('cwA').value) ? 'Pelanggan mentransfer <b>' + rp(nz($('cwA').value) + nz($('cwF').value)) + '</b>, menerima tunai <b>' + rp(nz($('cwA').value)) + '</b>.' : ''; }
  $('cwA').oninput = upd; $('cwF').oninput = upd;
  $('cwGo').onclick = function () {
    try { L.cashSwap($('cwB').value, a.id, $('cwA').value, $('cwF').value, $('cwN').value.trim()).then(function () { closeModal(); toast('Tercatat: tunai keluar dari laci, saldo rekening bertambah'); }); } catch (e) { toast(e.message, true); }
  };
};
ACT.drawerExp = function (el) {
  var a = DB.get('accounts', el.dataset.acc), kinds = [
    { v: 'biaya', l: '🧾 Operasional toko', s: 'plastik, bensin, parkir, makan karyawan, listrik… <b>Mengurangi laba.</b>' },
    { v: 'prive', l: '👤 Kebutuhan pribadi owner', s: 'Diambil untuk keperluan pribadi. <b>Tidak mengurangi laba</b>, tapi mengurangi modal (tercatat sebagai ambil pribadi).' },
    { v: 'barang', l: '📦 Beli barang dagangan', s: 'Uang dipakai membeli stok (misal telur dari warga). <b>Bukan biaya</b>: uang berubah menjadi stok, jadi modal tetap.' }];
  modal('Pengeluaran dari ' + a.name, '<p style="margin:0 0 6px"><b>Uangnya dipakai untuk apa?</b></p><div id="dxK">' + kinds.map(function (k, i) { return '<label style="display:flex;gap:8px;align-items:flex-start;padding:8px;border:1px solid var(--line);border-radius:10px;margin-bottom:6px;cursor:pointer"><input type="radio" name="dxk" value="' + k.v + '"' + (i ? '' : ' checked') + ' style="width:auto;margin-top:3px"><span><b>' + k.l + '</b><div class="mu" style="font-size:12px">' + k.s + '</div></span></label>'; }).join('') + '</div>' +
    '<div id="dxF">' + expQuick(['biaya', 'prive']) + '<div class="fr">' + fld('Jumlah (Rp)', '<input type="number" step="any" inputmode="numeric" id="dxA">') + '<span id="dxCw">' + fld('Kategori', '<select id="dxC">' + opt(S().expenseCats, 'Lain-lain') + '</select>') + '</span></div>' +
    fld('Keterangan (wajib)', '<input id="dxN" placeholder="misal: beli plastik kresek, bensin antar barang">') + '<div id="dxKK">' + kkModeField('dxK') + '</div><div class="row end"><button class="btn r" id="dxGo">Simpan pengeluaran</button></div></div>' +
    '<div id="dxB" hidden><div class="alert">Supaya <b>stok bertambah</b> dan modal tercatat, catat lewat <b>Barang masuk</b>: pilih supplier/warga, isi barangnya, lalu di pembayaran pilih <b>' + esc(a.name) + '</b>. Uang laci berkurang otomatis dan muncul di laporan shift sebagai "Bayar barang".</div><div class="row end"><a class="btn" href="#/terima" data-act="closeModal">Buka Barang masuk →</a></div></div>');
  var sync = function () { var k = document.querySelector('input[name=dxk]:checked').value; $('dxF').hidden = k === 'barang'; $('dxB').hidden = k !== 'barang'; $('dxCw').hidden = k !== 'biaya'; $('dxKK').hidden = k !== 'prive'; $('dxN').placeholder = k === 'prive' ? 'misal: belanja dapur, uang sekolah anak' : 'misal: beli plastik kresek, bensin antar barang'; };
  document.querySelectorAll('input[name=dxk]').forEach(function (x) { x.onchange = sync; }); sync();
  expQuickBind(function (x) { document.querySelector('input[name=dxk][value=' + x.kind + ']').checked = true; sync(); $('dxA').value = x.amt; $('dxN').value = x.note; if (x.cat) $('dxC').value = x.cat; $('dxA').focus(); });
  $('dxGo').onclick = function () {
    var k = document.querySelector('input[name=dxk]:checked').value;
    if (!$('dxN').value.trim()) return toast('Isi keterangan', true);
    try { L.cashEntry(Object.assign({ kind: k, acc: a.id, amt: $('dxA').value, cat: k === 'biaya' ? $('dxC').value : 'Prive', note: $('dxN').value.trim() }, k === 'prive' ? kkModeRead('dxK') : {})).then(function () { closeModal(); toast(k === 'prive' ? 'Ambil pribadi dicatat (tidak mengurangi laba)' : 'Pengeluaran laci dicatat'); }); } catch (e) { toast(e.message, true); }
  };
};
ACT.shCancels = function (el) {
  var sh = DB.get('shifts', el.dataset.id), m = shiftSummary(sh);
  modal('Tunai keluar karena pembatalan / retur', '<p class="mu">Nota yang dibatalkan atau diretur selama shift ini. Uang tunainya dianggap dikembalikan dari laci, jadi mengurangi penjualan tunai shift ini, termasuk nota dari hari sebelumnya.</p><div class="tw"><table><tr><th>Waktu</th><th>Keterangan</th><th>Oleh</th><th class="num">Jumlah</th></tr>' +
    m.cancels.map(function (c) { var sl = DB.get('sales', c.ref); return '<tr><td>' + fdt(c.date) + '</td><td>' + esc(c.note || '') + (sl ? '<div class="mu">nota tanggal ' + fdt(sl.date) + '</div>' : '') + '</td><td>' + esc(((DB.all('users').filter(function (u) { return u.email === c.by; })[0] || {}).name) || c.by || '') + '</td><td class="num bad">' + rp(c.amt) + '</td></tr>'; }).join('') + '</table></div>');
};
ACT.shOwner = function (el) {
  var sh = DB.get('shifts', el.dataset.id), us = DB.all('users').filter(function (u) { return u.active !== false; });
  modal('Ganti nama kasir shift', '<p>Shift ini dibuka ' + fdt(sh.date) + ' atas nama <b>' + esc(sh.byName || sh.by) + '</b>. Pakai ini kalau shift dibuka dengan akun yang salah (misal kasir berikutnya memakai HP yang masih login akun kasir sebelumnya).</p>' +
    fld('Kasir yang sebenarnya jaga', '<select id="soU">' + opt(us.map(function (u) { return { v: u.id, l: (u.name || u.id) + (u.role ? ' · ' + u.role : '') }; }), sh.by) + '</select>') +
    '<p class="mu" style="font-size:12px">Uang dan transaksi tidak berubah, hanya penanggung jawab shift. Nama kasir di setiap nota tetap sesuai akun yang membuatnya.</p><div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="soGo">Simpan</button></div>');
  $('soGo').onclick = function () {
    var u = DB.get('users', $('soU').value) || {}, ops = [{ t: 'upd', c: 'shifts', id: sh.id, d: { by: $('soU').value, byName: u.name || $('soU').value, byWas: sh.byName || sh.by } }];
    L.audit(ops, 'Ganti kasir shift', fdt(sh.date), (sh.byName || sh.by) + ' → ' + (u.name || $('soU').value));
    DB.commit(ops).then(function () { closeModal(); toast('Nama kasir shift diganti'); });
  };
};
ACT.shOpen = function (el) {
  var a = DB.get('accounts', el.dataset.acc), last = sortBy(DB.all('shifts').filter(function (s) { return s.closed && !s.void && s.acc === a.id; }), function (s) { return s.closeAt; }, true)[0];
  modal('Mulai shift: ' + a.name, '<p>Menurut catatan ada <b>' + rp(a.balance) + '</b> di laci' + (last && last.small != null ? ' (uang kecil dari shift ' + esc(last.byName || '') + ')' : '') + '.</p>' + fld('Hitung uang di laci sekarang', '<input type="number" step="any" inputmode="numeric" id="shC" value="' + a.balance + '">') +
    '<div class="alert" style="margin:8px 0">Shift dibuka atas nama <b>' + esc(ME.name || ME.email) + '</b>. ' + (last && last.by === ME.email && Date.now() - nz(last.closeAt) < 3 * 36e5 ? '⚠️ Anda baru saja menutup shift. Kalau yang jaga berikutnya orang lain, <b>logout dulu</b>, lalu kasir berikutnya login dengan akunnya sendiri.' : 'Bukan Anda? Logout dulu, lalu login dengan akun Anda.') + '</div>' + '<div class="row end"><button class="btn g" id="shGo">Mulai shift</button></div>');
  $('shGo').onclick = function () { L.openShift(a.id, $('shC').value).then(function () { closeModal(); toast('Shift dimulai'); }); };
};
ACT.shClose = function (el) {
  var sh = DB.get('shifts', el.dataset.id), a = DB.get('accounts', sh.acc), m = shiftSummary(sh), others = accs().filter(function (x) { return x.id !== a.id && !isPending(x); });
  var dest = (others.filter(function (x) { return x.type === 'kas'; })[0] || others[0] || {}).id;
  var h = '<table><tr><td>Modal awal</td><td class="num">' + rp(m.open) + '</td></tr><tr><td>Penjualan tunai (' + m.salesCount + ' transaksi)</td><td class="num ok">+' + rp(m.cashSales) + '</td></tr>' +
    (m.arIn ? '<tr><td>Terima piutang tunai</td><td class="num ok">+' + rp(m.arIn) + '</td></tr>' : '') + '<tr><td>Pengeluaran laci</td><td class="num bad">−' + rp(m.expTotal) + '</td></tr>' +
    m.exps.map(function (c) { return '<tr><td class="mu" style="padding-left:18px">• ' + esc(expLabel(c)) + '</td><td class="num mu">' + rp(-c.amt) + '</td></tr>'; }).join('') +
    (m.outTotal ? '<tr><td>Tunai keluar (dibayar pelanggan lewat transfer/QRIS)</td><td class="num bad">−' + rp(m.outTotal) + '</td></tr>' + m.outs.map(function (c) { return '<tr><td class="mu" style="padding-left:18px">• ' + esc(c.note) + '</td><td class="num mu">' + rp(-c.amt) + '</td></tr>'; }).join('') : '') +
    (m.transfers || m.other ? '<tr><td>Setoran / pindah dana / lainnya</td><td class="num">' + rp(m.transfers + m.other) + '</td></tr>' : '') +
    '<tr><td><b>Seharusnya di laci</b></td><td class="num"><b>' + rp(a.balance) + '</b></td></tr></table>';
  var nc = shiftNonCash(m);
  h += '<h3 style="margin-top:12px">Hitung uang</h3><div class="fr">' + fld('Uang besar (disetor)', '<input type="number" step="any" inputmode="numeric" id="scB">') + fld('Uang kecil (modal tinggal di laci)', '<input type="number" step="any" inputmode="numeric" id="scK" value="' + (sh.openCount || '') + '">') + '</div>' +
    '<div id="scD"></div>' +
    (nc.length ? '<h3 style="margin-top:12px">Cek transfer &amp; QRIS</h3><p class="mu" style="font-size:13px">QRIS BRI: buka <b>BRI Merchant</b> → riwayat transaksi hari ini, jumlahkan yang masuk sejak jam mulai shift. QRIS Mandiri: aplikasi merchant Mandiri (Livin\' Merchant). Transfer: notifikasi / mutasi rekening. Isi jumlah yang benar-benar masuk selama shift ini (boleh 0).</p><table>' +
      nc.map(function (r, i) { return '<tr><td>' + esc(r.l) + '<div class="mu" style="font-size:12px">tercatat ' + rp(r.rec) + (r.n ? ' · ' + r.n + ' transaksi' : '') + '</div></td><td style="width:150px"><input type="number" step="any" inputmode="numeric" class="scX" data-i="' + i + '"></td><td style="width:90px" class="scXd"></td></tr>'; }).join('') + '</table>' : '') +
    '<div class="fr">' + fld('Uang besar disetor ke', '<select id="scT">' + opt(others.map(function (x) { return { v: x.id, l: x.name }; }), dest) + '</select>') + fld('Catatan shift', '<input id="scN" placeholder="misal: uang 50rb robek 1 lembar">') + '</div>' +
    '<button class="btn big r" id="scGo" style="width:100%">Tutup shift & buat laporan</button>';
  modal('Laporan & ganti shift', h);
  function upd() { var b = nz($('scB').value), k = nz($('scK').value), t = b + k, d = t - nz(a.balance); $('scD').innerHTML = $('scB').value === '' ? '' : '<div class="alert ' + (d < 0 ? 'bad' : d > 0 ? '' : 'ok') + '">Total dihitung <b>' + rp(t) + '</b> · selisih <b>' + rp(d) + '</b>' + (d < 0 ? ' (uang kurang)' : d > 0 ? ' (uang lebih)' : ' (cocok)') + '</div>'; }
  $('scB').oninput = upd; $('scK').oninput = upd;
  document.querySelectorAll('.scX').forEach(function (x) { x.oninput = function () { var r = nc[+x.dataset.i], d = r2(nz(x.value) - r.rec), td = x.parentNode.nextSibling; td.innerHTML = x.value === '' ? '' : d ? '<span class="tag bad">' + (d < 0 ? 'kurang ' : 'lebih ') + rp(Math.abs(d)) + '</span>' : '<span class="tag ok">cocok ✔</span>'; }; });
  $('scGo').onclick = function () {
    var xs = [].slice.call(document.querySelectorAll('.scX')), empty = [$('scB'), $('scK')].concat(xs).filter(function (x) { return x.value === ''; });
    [$('scB'), $('scK')].concat(xs).forEach(function (x) { x.style.borderColor = x.value === '' ? 'var(--bad, #d33)' : ''; x.style.borderWidth = x.value === '' ? '2px' : ''; });
    if (empty.length) { empty[0].scrollIntoView({ block: 'center' }); empty[0].focus();
      return toast(empty[0] === $('scB') || empty[0] === $('scK') ? 'Isi uang besar dan uang kecil (ketik 0 kalau tidak ada)' : 'Isi semua kotak cek transfer & QRIS yang bergaris merah (ketik 0 kalau tidak ada)', true); }
    var ncs = nc.map(function (r, i) { return { k: r.k, l: r.l, rec: r.rec, n: nz(r.n), chk: nz(xs[i].value) }; });
    var b = nz($('scB').value), k = nz($('scK').value);
    if (b > 0 && !$('scT').value) return toast('Pilih tujuan setoran', true);
    var btn = this; btn.disabled = true; setTimeout(function () { btn.disabled = false; }, 4000);
    try { L.closeShift(sh, b + k, { to: $('scT').value, amt: b }, { big: b, small: k, note: $('scN').value, depositTo: $('scT').value, nc: ncs, sum: { cashSales: m.cashSales, arIn: m.arIn, expTotal: m.expTotal, exps: m.exps.map(function (c) { return { note: expLabel(c), amt: -c.amt }; }), salesCount: m.salesCount, salesTotal: m.salesTotal, byMethod: m.byMethod, cnt: m.cnt, byAcc: m.byAcc, expected: nz(a.balance), transfers: m.transfers + m.other, outTotal: m.outTotal, outs: m.outs.map(function (c) { return { note: c.note, amt: -c.amt }; }) } })
      .then(function () { closeModal(); toast('Shift ditutup'); setTimeout(function () { shiftReport(sh.id, true); }, 80); })
      .catch(function (e) { toast('Gagal menutup shift: ' + (e && e.message || e) + '. Periksa internet lalu coba lagi.', true); });
    } catch (e) { console.error(e); toast('Gagal menutup shift: ' + e.message, true); }
  };
};
// daftar transfer & QRIS yang dicek kasir saat tutup shift (semua rekening/QRIS toko, termasuk yang 0)
function shiftNonCash(m) {
  var ba = m.byAcc || {}, rows = [], seen = {};
  accs().forEach(function (a) {
    var k = a.type === 'tertunda' ? 'qris|' + a.id : (a.type === 'bank' || a.type === 'ewallet') ? 'transfer|' + a.id : ''; if (!k) return;
    seen[k] = 1; rows.push({ k: k, l: (a.type === 'tertunda' || /qris/i.test(a.name) ? '' : 'Transfer ') + a.name, rec: r2(nz(ba[k])) });
  });
  Object.keys(ba).forEach(function (k) { if (seen[k]) return; var p = k.split('|'); rows.push({ k: k, l: (p[0] === 'qris' ? 'QRIS ' : 'Transfer ') + accName(p[1]), rec: r2(nz(ba[k])) }); });
  var cn = m.cntAcc || {};
  return rows.map(function (r, i) { r.o = (r.k.indexOf('qris|') === 0 ? 1000 : 0) + i; return r; }).sort(function (x, y) { return x.o - y.o; });
}
function shiftText(s) {
  if (s.nc) return shiftText2(s);
  return shiftText1(s);
}
function shiftText2(s) {
  var m = s.sum || {}, d = nz(s.closeDiff), uin = nz(m.cashSales) + nz(m.arIn);
  var ok = s.nc.every(function (r) { return Math.abs(r.chk - r.rec) < 0.5; }) && !d;
  return '🧾 *LAPORAN TUTUP KASIR*\n' + S().storeName + '\nKasir: ' + (s.byName || s.by) + '\nShift: ' + fdt(s.date) + ' – ' + ftime(s.closeAt) + '\n\n' +
    '• Modal awal: *' + rp(s.openCount) + '*\n' +
    '• Uang masuk (tunai): *' + rp(uin) + '*' + (m.arIn ? ' (termasuk bayar piutang ' + rp(m.arIn) + ')' : '') + '\n' +
    '• Uang besar (diserahkan ke ' + accName(s.depositTo) + '): *' + rp(s.big) + '*\n' +
    '• Uang kecil (tinggal di laci): *' + rp(s.small) + '*\n' +
    s.nc.map(function (r) { var x = r2(r.chk - r.rec); return '• ' + r.l + ': *' + rp(r.chk) + '*' + (x ? ' ⚠️ tercatat ' + rp(r.rec) + ', selisih ' + rp(x) : ' ✔') + '\n'; }).join('') +
    '\nTotal penjualan: ' + rp(m.salesTotal) + ' (' + nz(m.salesCount) + ' transaksi)' + (nz((m.byMethod || {}).tempo) ? '\nBelum dibayar (tempo): ' + rp(m.byMethod.tempo) : '') +
    '\nPengeluaran laci: −' + rp(m.expTotal) + '\n' + (m.exps || []).map(function (x) { return '   • ' + x.note + ': ' + rp(x.amt) + '\n'; }).join('') +
    (m.outTotal ? 'Tunai keluar (ditransfer/QRIS pelanggan): −' + rp(m.outTotal) + '\n' : '') +
    'Seharusnya di laci: ' + rp(m.expected) + ' · dihitung ' + rp(s.closeCount) + '\nSelisih laci: *' + rp(d) + '*' + (d < 0 ? ' (kurang)' : d > 0 ? ' (lebih)' : ' (cocok ✔)') +
    shiftPrive(s) + '\n\n' + (ok ? '✅ Semua data cocok.' : '⚠️ Ada selisih, mohon dicek owner.') + (s.note ? '\n\nCatatan: ' + s.note : '');
}
// barang yang diambil owner selama shift (tidak memengaruhi uang laci)
function shiftPrive(s) {
  var to = s.closeAt || Date.now(), ms = DB.all('moves').filter(function (m) { return m.type === 'prive' && m.date >= nz(s.date) && m.date <= to; });
  if (!ms.length) return '';
  return '\n\n👤 *Barang diambil owner* (stok berkurang, bukan penjualan):\n' + sortBy(ms, function (m) { return m.date; }).map(function (m) { var p = prod(m.pid); return '   • ' + (p ? p.name : m.pid) + ' ' + (p ? fmtQty(p, -m.qty) : num(-m.qty)) + ' (' + ftime(m.date) + ')'; }).join('\n');
}
function shiftText1(s) {
  var m = s.sum || {}, by = m.byMethod || {}, cn = m.cnt || {}, ba = m.byAcc || {}, d = nz(s.closeDiff);
  var line = function (lbl, k) { return lbl + ': *' + rp(by[k]) + '*' + (cn[k] ? ' (' + cn[k] + ' transaksi)' : '') + '\n'; };
  var accLines = function (k) { return Object.keys(ba).filter(function (x) { return x.indexOf(k + '|') === 0; }).map(function (x) { return '   • ' + accName(x.split('|')[1]) + ': ' + rp(ba[x]) + '\n'; }).join(''); };
  return '🧾 *LAPORAN SHIFT KASIR*\n' + S().storeName + '\nKasir: ' + (s.byName || s.by) + '\nShift: ' + fdt(s.date) + ' – ' + ftime(s.closeAt) + '\n\n' +
    '1. Modal awal: *' + rp(s.openCount) + '*\n' +
    '2. ' + line('Transaksi cash', 'tunai') +
    '3. ' + line('Transaksi QRIS', 'qris') + accLines('qris') +
    '4. ' + line('Transaksi transfer', 'transfer') + accLines('transfer') +
    (by.tempo ? '   Belum dibayar (tempo): ' + rp(by.tempo) + (cn.tempo ? ' (' + cn.tempo + ' transaksi)' : '') + '\n' : '') +
    'Total penjualan: *' + rp(m.salesTotal) + '* (' + nz(m.salesCount) + ' transaksi)\n\n' +
    '*Laci kasir*\n' + (m.arIn ? 'Terima piutang tunai: ' + rp(m.arIn) + '\n' : '') +
    'Pengeluaran laci: −' + rp(m.expTotal) + '\n' + (m.exps || []).map(function (x) { return '   • ' + x.note + ': ' + rp(x.amt) + '\n'; }).join('') +
    (m.outTotal ? 'Tunai keluar (sudah ditransfer/QRIS pelanggan): −' + rp(m.outTotal) + '\n' + (m.outs || []).map(function (x) { return '   • ' + x.note + ': ' + rp(x.amt) + '\n'; }).join('') : '') +
    (m.transfers ? 'Setoran/lainnya: ' + rp(m.transfers) + '\n' : '') + 'Seharusnya di laci: ' + rp(m.expected) + '\n' +
    '💵 Uang besar (disetor ke ' + accName(s.depositTo) + '): *' + rp(s.big) + '*\n🪙 Uang kecil (modal laci): *' + rp(s.small) + '*\nTotal dihitung: ' + rp(s.closeCount) + '\nSelisih: *' + rp(d) + '*' + (d < 0 ? ' (kurang)' : d > 0 ? ' (lebih)' : ' (cocok ✔)') +
    shiftPrive(s) + (s.note ? '\n\nCatatan: ' + s.note : '');
}
function shiftReport(id, justClosed) {
  var s = DB.get('shifts', id); if (!s) return;
  var t = shiftText(s), own = S().ownerWa;
  modal('Laporan shift', '<pre id="shRepTxt" style="white-space:pre-wrap;background:#f5faf7;padding:10px;border-radius:8px;font-size:13px">' + esc(t) + '</pre><div class="row end"><button class="btn o" data-act="shRepCopy">📋 Salin</button><a class="btn g" target="_blank" rel="noopener" href="' + esc(waShare(t)) + '">💬 Kirim ke grup WhatsApp</a>' +
    (own ? '<a class="btn o" target="_blank" rel="noopener" href="' + esc(waLink(own, t)) + '">Ke owner</a>' : '') + '<button class="btn o" data-act="rcPrintText" data-id="' + s.id + '">🖨 Cetak</button>' +
    (justClosed ? '<button class="btn a" data-act="shOpen" data-acc="' + s.acc + '">Mulai shift berikutnya</button>' : '<button class="btn o" data-act="closeModal">Tutup</button>') + '</div>');
}
ACT.shRepCopy = function () {
  var t = $('shRepTxt').textContent;
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Laporan disalin, tinggal tempel di WhatsApp'); }, function () {
    var r = document.createRange(); r.selectNodeContents($('shRepTxt')); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    try { document.execCommand('copy'); toast('Laporan disalin'); } catch (e) { toast('Tekan lama teks untuk menyalin', true); }
  });
};
ACT.shReport = function (el) { shiftReport(el.dataset.id); };
ACT.rcPrintText = function (el) { printHTML('<div class="receipt w' + (S().printWidth || '58') + '" style="white-space:pre-wrap">' + esc(shiftText(DB.get('shifts', el.dataset.id)).replace(/\*/g, '')) + '</div>'); };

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
    '<div class="fr" id="acP">' + fld('Dana cair ke rekening', '<select name="settleTo">' + opt(accs().filter(function (x) { return x.type === 'bank'; }).map(function (x) { return { v: x.id, l: x.name }; }), a.settleTo) + '</select>') + fld('Potongan MDR (%)', inp('fee', a.fee != null ? a.fee : 0.3, 'number', 'step="any"')) + fld('Bebas MDR untuk transaksi sampai (Rp)', inp('feeFree', a.feeFree != null ? a.feeFree : 500000, 'number')) + fld('Biasanya cair (hari)', inp('settleDays', a.settleDays || 1, 'number')) +
      fld('Cara pencairan', '<select name="settleMode">' + opt([{ v: '', l: 'Manual (catat sendiri)' }, { v: 'jadwal', l: 'Otomatis sesuai jadwal bank' }, { v: 'realtime', l: 'Otomatis real-time (langsung cair)' }], a.settleMode || '') + '</select>') +
      fld('Jadwal cair (jam WITA di HP ini)', inp('settleSched', a.settleSched || (/mandiri/i.test(a.name || '') ? QRIS_PRESET.mandiri : /bri/i.test(a.name || '') ? QRIS_PRESET.bri : ''), 'text', 'placeholder="09:00, 17:00, 21:00"') + '<div class="row" style="gap:4px;margin-top:4px"><button type="button" class="btn o sm" data-act="qrisPreset" data-k="bri">BRImerchant</button><button type="button" class="btn o sm" data-act="qrisPreset" data-k="mandiri">Livin\' Merchant</button></div>') + '</div>' +
      '<div class="mu" id="acPN" style="font-size:12px;margin:-4px 0 8px">Format jadwal: <b>09:00</b> = transaksi sebelum 09:00 cair pukul 09:00. <b>07:00-10:00</b> = transaksi sebelum 07:00 dianggap sudah cair pukul 10:00 (akhir jendela pencairan). MDR dihitung per transaksi dan dicatat sebagai biaya "Biaya admin & MDR".</div>' + (a.id ? '' : fld('Saldo awal (Rp)', inp('opening', '', 'number'))) +
    '<label class="inl"><input type="checkbox" name="active"' + (a.active !== false ? ' checked' : '') + '> Aktif</label></div><div class="row end"><button class="btn" id="acGo">Simpan</button></div>');
  function pv() { var t = document.querySelector('#acF [name=type]').value === 'tertunda'; $('acP').style.display = t ? '' : 'none'; $('acPN').style.display = t ? '' : 'none'; }
  document.querySelector('#acF [name=type]').onchange = pv; pv();
  $('acGo').onclick = function () {
    var d = formData('acF'), id = a.id || newId(), opening = nz(d.opening); delete d.opening;
    if (d.type !== 'tertunda') { delete d.settleTo; delete d.fee; delete d.settleDays; delete d.feeFree; delete d.settleMode; delete d.settleSched; }
    else {
      d.fee = nz(d.fee); d.feeFree = nz(d.feeFree);
      if (d.settleMode && !d.settleTo) return toast('Pilih rekening tujuan pencairan', true);
      if (d.settleMode === 'jadwal' && !L.qrisSlots(d).length) return toast('Isi jadwal cair, misal 09:00, 17:00, 21:00', true);
      if (d.settleMode && !(a.settleMode === 'jadwal' || a.settleMode === 'realtime')) { d.autoFrom = Date.now(); d.autoLast = 0; } // mulai otomatis: transaksi sebelum ini dicairkan manual
    }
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
  var auto = a.settleTo && (a.settleMode === 'jadwal' || a.settleMode === 'realtime'), pend = auto ? r2(sum(L.qrisPending(a), function (x) { return x.amt; })) : 0, resid = r2(nz(a.balance) - pend);
  modal('Catat pencairan ' + esc(a.name), (auto ? '<div class="alert">⚡ Akun ini <b>dicairkan otomatis</b> ke ' + esc(accName(a.settleTo)) + '. ' + rp(pend) + ' akan cair otomatis ' + (a.settleMode === 'realtime' ? 'sebentar lagi' : 'pada ' + fdt(L.qrisNext(a))) + '. Catat manual di sini <b>hanya untuk sisa</b> dari sebelum otomatis aktif: <b>' + rp(Math.max(0, resid)) + '</b>.</div>' : '') + '<p>Dana belum cair menurut aplikasi: <b>' + rp(a.balance) + '</b>' + (rows.length ? ' dari ' + rows.length + ' transaksi sejak ' + fdt(rows[0].date) : '') + '.</p>' +
    '<p class="mu">Cocokkan dengan laporan settlement QRIS / mutasi rekening. Isi jumlah kotor yang dicairkan dan <b>uang yang benar-benar masuk</b> di mutasi; selisihnya otomatis menjadi potongan MDR (dicatat sebagai biaya). MDR tidak perlu ditebak.</p>' +
    '<div class="fr">' + fld('Jumlah kotor dicairkan', '<input type="number" step="any" id="seG" value="' + Math.max(0, auto ? resid : r2(a.balance)) + '">') + fld('Uang yang benar-benar masuk (lihat mutasi)', '<input type="number" step="any" id="seM" placeholder="isi dari mutasi bank">') + fld('Potongan MDR (Rp)', '<input type="number" step="any" id="seF">') + fld('Masuk ke rekening', '<select id="seT">' + opt(banks.map(function (x) { return { v: x.id, l: x.name }; }), a.settleTo) + '</select>') + '</div>' +
    '<div id="seN" class="alert ok"></div><div class="row end"><button class="btn g" id="seGo">Simpan pencairan</button></div>');
  function upd(auto) {
    var g = nz($('seG').value);
    if ($('seM').value !== '') $('seF').value = r2(g - nz($('seM').value)); else if (auto) $('seF').value = Math.round(g * nz(a.fee) / 100);
    var f = nz($('seF').value);
    $('seN').className = 'alert ' + (f < 0 ? 'bad' : 'ok');
    $('seN').innerHTML = f < 0 ? 'Uang masuk lebih besar dari jumlah kotor. Periksa lagi: mungkin ada transaksi QRIS yang belum dicatat di kasir.' : 'Masuk rekening bersih: <b>' + rp(g - f) + '</b>' + (g > 0 ? ' · MDR ' + (Math.round(f / g * 10000) / 100).toString().replace('.', ',') + '%' : '') + (g > nz(a.balance) + 0.5 ? '<br>⚠ Jumlah kotor lebih besar dari dana belum cair (' + rp(a.balance) + '). Mungkin ada pembayaran QRIS yang dicatat dengan metode lain di kasir.' : '');
  }
  $('seG').oninput = function () { upd(true); }; $('seM').oninput = function () { upd(false); }; $('seF').oninput = function () { $('seM').value = ''; upd(false); }; upd(true);
  $('seGo').onclick = function () { if (nz($('seF').value) < 0) return toast('Potongan MDR tidak boleh minus', true); try { L.settle(a.id, $('seT').value, $('seG').value, $('seF').value).then(function () { closeModal(); toast('Pencairan dicatat'); }); } catch (e) { toast(e.message, true); } };
};
ACT.accRecon = function (el) {
  var a = DB.get('accounts', el.dataset.id);
  modal('Cocokkan saldo ' + a.name, '<p>Saldo menurut aplikasi: <b>' + rp(a.balance) + '</b></p>' + fld('Saldo sebenarnya (lihat mutasi bank / hitung uang)', '<input type="number" step="any" id="rcA">') + '<div id="rcD"></div>' +
    fld('Keterangan', '<input id="rcN" placeholder="misal: biaya admin bank">') + '<p class="mu">Selisih dicatat sebagai "Koreksi" supaya saldo aplikasi sama dengan saldo sebenarnya. Kalau selisihnya karena transaksi yang lupa dicatat, lebih baik catat transaksinya dulu.</p>' +
    '<div class="row end"><button class="btn" id="rcGo">Simpan</button></div>');
  $('rcA').oninput = function () { $('rcD').innerHTML = this.value === '' ? '' : '<div class="alert">Selisih: <b>' + rp(nz(this.value) - nz(a.balance)) + '</b></div>'; };
  $('rcGo').onclick = function () { if ($('rcA').value === '') return; L.reconcile(a.id, $('rcA').value, $('rcN').value).then(function (d) { closeModal(); toast(d ? 'Selisih ' + rp(d) + ' dicatat' : 'Saldo sudah cocok'); }); };
};

/* ---------- owner menerima setoran kasir ---------- */
function depPending() { return sortBy(DB.all('shifts').filter(function (s) { return !s.void && s.closed && nz(s.big) > 0 && !s.recvAt; }), function (s) { return s.closeAt; }); }
function depTag(s) {
  if (!(nz(s.big) > 0)) return '';
  if (!s.recvAt) return '<div><span class="tag warn">belum diterima</span></div>';
  return '<div><span class="tag ' + (s.recvDiff ? 'bad' : 'ok') + '">' + (s.recvDiff ? 'diterima ' + rp(s.recvAmt) : 'diterima ✔') + '</span>' + (canRecv() ? ' <a href="#" data-act="depRep" data-id="' + s.id + '" style="font-size:12px">📤 Laporan</a>' : '') + '</div>';
}
function depOldCard() {
  if (!isBoss()) return ''; var o = L.transitOld(); if (!o.length) return '';
  return '<div class="alert" style="margin-bottom:10px">ℹ️ Ada <b>' + o.length + ' setoran kasir lama</b> (' + rp(sum(o, function (s) { return nz(s.big); })) + ') yang belum diterima tetapi sudah terhitung di ' + esc(o.map(function (s) { return accName(s.depositTo); }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', ')) + ' (cara lama). <button class="btn o sm" data-act="depConv">Pindahkan ke "belum diterima"</button></div>';
}
ACT.depConv = function () {
  var o = L.transitOld(); if (!o.length) return;
  confirmBox('Pindahkan ' + o.length + ' setoran lama ke status <b>belum diterima</b>?<br>' + o.map(function (s) { return esc(s.byName || s.by) + ' · tutup ' + fdt(s.closeAt) + ' · <b>' + rp(s.big) + '</b>'; }).join('<br>') + '<br><span class="mu">Saldo ' + esc(accName(o[0].depositTo)) + ' berkurang sebesar total di atas, lalu bertambah lagi saat Anda menekan Terima sesuai uang yang benar-benar diterima. Total uang toko tidak berubah.</span>', 'Pindahkan', function () {
    try { L.convertTransit(o).then(function () { toast('Setoran lama sekarang menunggu diterima'); rerender(); }); } catch (e) { toast(e.message, true); }
  });
};
function depPendingCard() {
  if (!(isBoss() || (typeof canRecv === 'function' && canRecv()))) return '';
  var oc = depOldCard(); if (oc) return oc + depPendingCard0();
  return depPendingCard0();
}
function depPendingCard0() {
  var l = depPending(); if (!isBoss()) l = l.filter(function (s) { return s.by !== ME.email; });
  if (!l.length) return '<div class="card flat"><b>💵 Konfirmasi setoran kasir</b><p class="mu" style="margin:4px 0 0">Belum ada setoran yang menunggu. Setelah kasir menekan <b>Tutup shift</b> dan mengisi <b>uang besar</b> lebih dari Rp0, setorannya muncul di sini dengan tombol <b>Terima</b> untuk owner / penerima setoran.</p></div>';
  return '<div class="card" style="border-left:4px solid var(--gold)"><div class="row"><h3 style="flex:1;margin:0">💵 Setoran kasir menunggu diterima (' + l.length + ')</h3>' + (isBoss() ? '<a class="btn o sm" href="' + link('finance', { tab: 'cek' }) + '">🔍 Cek setoran</a>' : '') + '</div><p class="mu">Hitung uang yang diserahkan kasir, lalu tekan <b>Terima</b>. Kalau jumlahnya beda, selisihnya tercatat.</p><table>' +
    l.map(function (s) { return '<tr><td>' + esc(s.byName || s.by) + '<div class="mu">tutup ' + fdt(s.closeAt) + ' · ke ' + esc(accName(s.depositTo)) + '</div></td><td class="num"><b>' + rp(s.big) + '</b></td><td style="text-align:right;white-space:nowrap"><button class="btn g sm" data-act="depRecv" data-id="' + s.id + '">✔ Terima</button>' + (isBoss() ? ' <button class="btn o sm" data-act="shVoid" data-id="' + s.id + '" title="Hapus shift dobel/salah">🗑</button>' : '') + '</td></tr>'; }).join('') + '</table></div>';
}
ACT.depRecv = function (el) {
  var s = DB.get('shifts', el.dataset.id); if (!s) return;
  if (!canRecv()) return toast('Anda belum diberi wewenang menerima setoran kasir', true);
  if (s.recvAt) return toast('Setoran ini sudah diterima oleh ' + (s.recvByName || ''), true);
  if (!isBoss() && s.by === ME.email) return toast('Setoran sendiri harus diterima orang lain', true);
  modal('Terima setoran dari ' + (s.byName || s.by), '<p>Menurut laporan kasir: <b>' + rp(s.big) + '</b> (uang besar shift ' + fdt(s.date) + ' – ' + ftime(s.closeAt) + ').</p>' +
    fld('Uang ini sekarang dipegang di', '<select id="drT"' + (isBoss() ? '' : ' disabled') + '>' + opt(accs().filter(function (a) { return a.type !== 'tertunda'; }).map(function (a) { return { v: a.id, l: a.name + (a.id === s.depositTo && !s.transit ? ' (tercatat saat tutup kasir)' : '') }; }), (accs().filter(function (a) { return a.type === 'kas'; })[0] || {}).id || s.depositTo) + '</select>') + '<div id="drTI" class="mu" style="font-size:12px;margin:-4px 0 8px"></div>' +
    fld('Uang yang benar-benar diterima (hitung)', '<input type="number" step="any" inputmode="numeric" id="drA" value="' + nz(s.big) + '">') + '<div id="drD"></div>' +
    fld('Catatan', '<input id="drN" placeholder="misal: kurang 1 lembar 50rb">') + '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="drGo">Simpan</button></div>');
  var upd = function () { var d = nz($('drA').value) - nz(s.big); $('drD').innerHTML = $('drA').value === '' ? '' : d ? '<div class="alert ' + (d < 0 ? 'bad' : '') + '">Selisih <b>' + rp(d) + '</b> (' + (d < 0 ? 'kurang' : 'lebih') + '). Dicatat sebagai koreksi di ' + esc(accName($('drT').value)) + '.</div>' : '<div class="alert ok">Cocok ✔</div>';
    if (!isBoss()) { $('drTI').innerHTML = (s.transit ? 'Setelah disimpan, uang ini masuk ke ' : 'Uang yang dipegang petugas dicatat sebagai ') + '<b>' + esc(accName($('drT').value)) + '</b>.'; return; }
    if (s.transit) { $('drTI').innerHTML = 'Uang ' + rp(s.big) + ' baru masuk ke <b>' + esc(accName($('drT').value)) + '</b> setelah Anda menekan Simpan.'; return; }
    $('drTI').innerHTML = $('drT').value !== s.depositTo ? 'Saat tutup kasir tercatat ke <b>' + esc(accName(s.depositTo)) + '</b>. ' + rp(s.big) + ' akan dipindah ke <b>' + esc(accName($('drT').value)) + '</b>.' : 'Tetap di ' + esc(accName(s.depositTo)) + ' (pilih ini kalau uangnya memang sudah disetor ke sana).'; };
  $('drA').oninput = upd; $('drT').onchange = upd; upd();
  $('drGo').onclick = function () { if ($('drA').value === '') return toast('Isi jumlah yang diterima', true);
    L.recvDeposit(s, $('drA').value, $('drN').value.trim(), $('drT').value).then(function () { toast('Setoran diterima'); depReport(s.id); }); };
};

// laporan owner: setoran tunai dari kasir sudah diterima
function depText(s) {
  var st = S(), d = nz(s.recvDiff);
  return '*SETORAN KASIR DITERIMA*\n' + st.storeName + '\n\n' +
    'Kasir: ' + (s.byName || s.by) + '\nShift: ' + fdt(s.date) + ' – ' + ftime(s.closeAt) + '\n\n' +
    'Uang besar menurut laporan kasir: ' + rp(s.big) + '\nUang diterima: *' + rp(s.recvAmt) + '*\n' +
    (d ? '⚠️ Selisih: ' + rp(d) + ' (' + (d < 0 ? 'kurang' : 'lebih') + ')\n' : '✅ Cocok, tidak ada selisih\n') +
    'Disimpan di: ' + accName(s.depositTo) + '\n' + (s.recvNote ? 'Catatan: ' + s.recvNote + '\n' : '') +
    '\nDiterima oleh ' + (s.recvByName || s.recvBy || '') + ', ' + fdt(s.recvAt);
}
function depReport(id) {
  var s = DB.get('shifts', id); if (!s || !s.recvAt) return closeModal();
  var t = depText(s);
  modal('Laporan setoran diterima', '<p class="mu">Kirim ke grup agar kasir tahu setorannya sudah diterima.</p><pre id="shRepTxt" style="white-space:pre-wrap;background:#f5faf7;padding:10px;border-radius:8px;font-size:13px">' + esc(t) + '</pre>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Tutup</button><button class="btn o" data-act="shRepCopy">📋 Salin</button><a class="btn g" target="_blank" rel="noopener" href="' + esc(waShare(t)) + '">💬 Kirim ke grup WhatsApp</a></div>');
}
ACT.depRep = function (el) { depReport(el.dataset.id); };

/* ---------- setor tunai (ATM / teller) ke rekening ---------- */
ACT.atmDeposit = function () {
  var cashA = accs().filter(function (a) { return a.type === 'kas' || a.type === 'laci'; }), banks = accs().filter(function (a) { return a.type === 'bank' || a.type === 'ewallet'; });
  if (!banks.length) return toast('Belum ada akun rekening bank. Buat di Keuangan → Akun & rekonsiliasi', true);
  var o = function (l) { return l.map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; }); };
  modal('🏧 Setor tunai ke rekening', '<p class="mu">Uang tunai owner disetor lewat ATM setor tunai / teller. Uang tunai berkurang, saldo rekening bertambah. Bukan omzet dan bukan biaya.</p>' +
    '<div class="fr">' + fld('Uang tunai dari', '<select id="adF">' + opt(o(cashA.length ? cashA : accs()), (cashA.filter(function (a) { return a.type === 'kas'; })[0] || cashA[0] || {}).id) + '</select>') +
    fld('Ke rekening', '<select id="adT">' + opt(o(banks), accFor('transfer')) + '</select>') + '</div>' +
    '<div class="fr">' + fld('Jumlah disetor (Rp)', '<input type="number" step="any" inputmode="numeric" id="adA">') + fld('Biaya admin (opsional)', '<input type="number" step="any" inputmode="numeric" id="adFee" placeholder="0">') + '</div>' +
    fld('Keterangan', '<input id="adN" placeholder="misal: ATM BRI Pasar">') + '<div id="adI" class="mu"></div><div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="adGo">Simpan</button></div>');
  var upd = function () { var a = nz($('adA').value), f = nz($('adFee').value); $('adI').innerHTML = a ? 'Saldo ' + esc(accName($('adT').value)) + ' bertambah <b>' + rp(a - f) + '</b>' + (f ? ' (setelah biaya ' + rp(f) + ')' : '') + '. Cocokkan dengan saldo di m-banking.' : ''; };
  $('adA').oninput = upd; $('adFee').oninput = upd; $('adT').onchange = upd;
  $('adGo').onclick = function () {
    var f = $('adF').value, t = $('adT').value, a = nz($('adA').value), fee = nz($('adFee').value), n = $('adN').value.trim();
    try { L.cashDeposit(f, t, a, fee, n).then(function () { closeModal(); toast('Setor tunai tercatat'); atmReport({ from: f, to: t, amt: a, fee: fee, note: n, date: Date.now() }); }); } catch (e) { toast(e.message, true); }
  };
};
function atmReport(x) {
  var txt = '*🏧 LAPORAN SETOR TUNAI*\n' + S().storeName + '\n' + fdt(x.date) + '\n\nDari: ' + accName(x.from) + '\nKe rekening: ' + accName(x.to) + (x.parts && x.parts.length > 1 ? '\n\nRincian per struk:\n' + x.parts.map(function (v, i) { return (i + 1) + '. ' + rp(v); }).join('\n') + '\n\nTotal disetor: *' + rp(x.amt) + '*' : '\nJumlah disetor: *' + rp(x.amt) + '*') +
    (x.fee ? '\nBiaya admin: ' + rp(x.fee) + '\nMasuk rekening: *' + rp(x.amt - x.fee) + '*' : '') + (x.note ? '\nKeterangan: ' + x.note : '') +
    '\n\nSaldo sekarang (aplikasi):\n• ' + accName(x.from) + ': ' + rp((DB.get('accounts', x.from) || {}).balance) + '\n• ' + accName(x.to) + ': ' + rp((DB.get('accounts', x.to) || {}).balance) + '\n\nDicatat oleh: ' + (ME.name || ME.email);
  modal('🏧 Laporan setor tunai', '<p class="mu">Kirim ke grup WhatsApp sebagai bukti. Sertakan juga foto struk ATM / slip setoran di grup.</p><textarea id="atX" rows="12" style="width:100%">' + esc(txt) + '</textarea>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Tutup</button><button class="btn o" id="atC">📋 Salin</button><button class="btn g" id="atW">📤 Kirim ke WhatsApp</button></div>');
  $('atC').onclick = function () { navigator.clipboard.writeText($('atX').value).then(function () { toast('Tersalin'); }); };
  $('atW').onclick = function () { window.open(waShare($('atX').value), '_blank'); };
}
// laporan ulang dari riwayat kas
ACT.atmRep = function (el) {
  var c = DB.get('cash', el.dataset.id), g = DB.all('cash').filter(function (x) { return x.ref && x.ref === c.ref; });
  var out = g.filter(function (x) { return x.kind === 'transfer' && x.amt < 0; })[0], inn = g.filter(function (x) { return x.kind === 'transfer' && x.amt > 0; })[0], fee = g.filter(function (x) { return x.kind === 'biaya'; })[0];
  if (!out || !inn) return toast('Data setor tunai tidak lengkap', true);
  atmReport({ from: out.acc, to: inn.acc, amt: inn.amt, parts: inn.atmParts, fee: fee ? -fee.amt : 0, note: (inn.note.split(' · ')[1] || ''), date: inn.date });
};

ACT.shVoid = function (el) {
  var sh = DB.get('shifts', el.dataset.id); if (!sh) return;
  var g = L.shiftCash(sh);
  modal('Hapus shift ' + esc(sh.byName || sh.by || ''), '<p>Shift <b>' + fdt(sh.date) + ' – ' + fdt(sh.closeAt) + '</b>' + (nz(sh.big) ? ', uang besar <b>' + rp(sh.big) + '</b>' : '') + ' akan dihapus. Gunakan ini untuk shift yang <b>dobel</b> atau salah tutup.</p>' +
    (g.length ? '<p>Catatan uang berikut dibatalkan, saldo kembali seperti sebelum shift ini:</p><table>' + g.map(function (e) { return '<tr><td>' + esc(accName(e.acc)) + '</td><td>' + esc(e.note || '') + '</td><td class="num ' + (e.amt < 0 ? 'bad' : 'ok') + '">' + rp(e.amt) + '</td></tr>'; }).join('') + '</table>' : '<p class="mu">Shift ini tidak punya catatan uang.</p>') +
    '<p class="mu" style="font-size:12px">Transaksi penjualan tidak ikut terhapus. Catatan asli tetap terlihat di riwayat akun dengan tanda dibatalkan.</p>' +
    fld('Alasan', '<input id="svW" placeholder="misal: tutup shift dobel">') + '<div class="row end"><button class="btn o" data-act="closeModal">Tidak</button><button class="btn r" id="svGo">Hapus shift</button></div>');
  $('svGo').onclick = function () { var b = this; b.disabled = true; try { L.voidShift(sh, $('svW').value.trim()).then(function () { closeModal(); toast('Shift dihapus, saldo dikembalikan'); render(); }, function (e) { b.disabled = false; toast(e.message, true); }); } catch (e) { b.disabled = false; toast(e.message, true); } };
};

ACT.qrisPreset = function (el) { var i = document.querySelector('#acF [name=settleSched]'); if (i) i.value = QRIS_PRESET[el.dataset.k]; var m = document.querySelector('#acF [name=settleMode]'); if (m && !m.value) m.value = 'jadwal'; };

// peringatan: pencairan QRIS lebih besar dari dana yang masuk (dobel)
function qrisOverCard() {
  if (!isBoss()) return '';
  return L.qrisAutoAccs().map(function (a) {
    var ck = L.qrisCheck(a); if (!ck.over) return '';
    return '<div class="alert bad" style="margin-bottom:12px">⚠️ <b>' + esc(a.name) + '</b>: pencairan ke ' + esc(accName(a.settleTo)) + ' lebih besar <b>' + rp(ck.over) + '</b> dari dana QRIS yang masuk. ' +
      'Transaksi QRIS yang belum cair ' + rp(ck.pend) + ', tapi saldo ' + esc(a.name) + ' di aplikasi ' + rp(ck.bal) + '. Biasanya karena pencairan tercatat dua kali. ' +
      '<button class="btn sm" data-act="qrisFix" data-id="' + a.id + '">Periksa & perbaiki</button></div>';
  }).join('');
}
ACT.qrisFix = function (el) {
  var a = DB.get('accounts', el.dataset.id), ck = L.qrisCheck(a);
  var h = '<p>Saldo <b>' + esc(a.name) + '</b> di aplikasi seharusnya sama dengan jumlah transaksi QRIS yang <b>belum cair</b>.</p><div class="tw"><table>' +
    '<tr><td>Transaksi QRIS belum cair</td><td class="num">' + rp(ck.pend) + '</td></tr><tr><td>Saldo ' + esc(a.name) + ' di aplikasi</td><td class="num">' + rp(ck.bal) + '</td></tr>' +
    '<tr style="font-weight:700"><td>Kelebihan pencairan</td><td class="num bad">' + rp(ck.over) + '</td></tr></table></div>' +
    (ck.dups.length ? '<p style="margin-bottom:4px"><b>Pencairan otomatis yang tercatat dobel:</b></p><div class="tw"><table class="stack"><tr><th>Waktu</th><th class="num">Dicairkan</th><th class="num">Kelebihan</th></tr>' + ck.dups.map(function (d) { return '<tr><td class="stH">' + fdt(d.c.date) + '</td><td class="num" data-l="Dicairkan">' + rp(-d.c.amt) + '</td><td class="num bad" data-l="Kelebihan">' + rp(d.ex) + '</td></tr>'; }).join('') + '</table></div>' : '<p class="mu">Tidak ditemukan pencairan otomatis dobel. Kemungkinan ada <b>pencairan manual</b> (Cairkan / pindah dana) untuk transaksi yang juga dicairkan otomatis.</p>') +
    '<div class="alert" style="margin:8px 0">Cocokkan dulu dengan <b>mutasi ' + esc(accName(a.settleTo)) + '</b> / BRImerchant. Kalau benar uang yang masuk lebih kecil dari catatan aplikasi, tekan <b>Perbaiki</b>: ' + rp(ck.over) + ' dikembalikan dari ' + esc(accName(a.settleTo)) + ' ke ' + esc(a.name) + ' (beserta MDR yang ikut terpotong dobel). Transaksi yang belum cair tetap dicairkan sesuai jadwal.</div>' +
    '<div class="fr">' + fld('Jumlah dikembalikan', '<input type="number" step="any" id="qfA" value="' + ck.over + '">') + fld('MDR yang ikut terpotong dobel (perkiraan, bisa diubah)', '<input type="number" step="any" id="qfF" value="' + L.qrisFeeEst(a, ck.over) + '">') + '</div>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="qfGo">Perbaiki</button></div>';
  modal('Periksa pencairan · ' + a.name, h);
  $('qfGo').onclick = function () { var b = this; b.disabled = true; try { L.qrisFixOver(a, $('qfA').value, '', $('qfF').value).then(function () { closeModal(); toast('Pencairan dobel diperbaiki'); rerender(); }).catch(function (e) { b.disabled = false; toast(e.message, true); }); } catch (e) { b.disabled = false; toast(e.message, true); } };
};

// rincian saldo akun QRIS otomatis: yang menunggu jadwal vs sisa yang tidak ikut otomatis
function qrisSplit(a) {
  var pend = r2(sum(L.qrisPending(a), function (x) { return x.amt; })), resid = r2(nz(a.balance) - pend);
  if (resid <= 0.5) return pend > 0.5 ? '<div class="s">menunggu jadwal: <b>' + rp(pend) + '</b></div>' : '';
  return '<div class="s">menunggu jadwal: <b>' + rp(pend) + '</b></div><div class="s bad">⚠️ <b>' + rp(resid) + '</b> tidak ikut cair otomatis (saldo dari sebelum otomatis aktif, koreksi/cocokkan saldo, atau setoran manual). Tekan <b>Catat pencairan</b> sesuai mutasi bank.</div>';
}

// rincian nilai persediaan per produk: untuk menemukan stok/modal yang tidak wajar (misal salah satuan)
ACT.invValList = function () {
  var lot = {}, buy = {};
  DB.all('batches').forEach(function (b) { if (nz(b.rem) > 0) lot[b.pid] = (lot[b.pid] || 0) + nz(b.rem) * nz(b.cost); });
  sortBy(DB.all('purchases'), function (x) { return nz(x.recvDate || x.date); }).forEach(function (pu) { (pu.items || []).forEach(function (it) { if (nz(it.base) > 0) buy[it.pid] = nz(it.qty) * nz(it.price) / nz(it.base); }); });
  var rows = DB.all('products').map(function (p) { return { p: p, v: Math.max(0, nz(p.stock)) * nz(p.cost) }; }).filter(function (r) { return r.v > 0; });
  rows = sortBy(rows, function (r) { return r.v; }, true);
  var tot = sum(rows, function (r) { return r.v; });
  var h = '<p class="mu">Diurutkan dari nilai terbesar. Nilai = stok × modal per satuan dasar. Baris <b class="bad">⚠️</b> = modal jauh dari harga beli terakhir (lebih dari 3×) atau satu produk lebih dari 25% total nilai: cek satuan & stoknya.</p><div class="tw"><table class="stack"><tr><th>Produk</th><th class="num">Stok</th><th class="num">Modal / satuan dasar</th><th class="num">Harga beli terakhir</th><th class="num">Nilai</th></tr>';
  rows.slice(0, 40).forEach(function (r) {
    var p = r.p, b = buy[p.id], sus = (b && (nz(p.cost) > b * 3 || nz(p.cost) < b / 3)) || r.v > tot * 0.25;
    h += '<tr' + (sus ? ' style="background:#fff4f2"' : '') + '><td class="stH">' + (sus ? '⚠️ ' : '') + '<a href="' + link('inventory', { tab: 'moves', pid: p.id, p: '30d' }) + '" data-act="closeModal">' + esc(p.name) + '</a></td><td class="num" data-l="Stok">' + esc(fmtQty(p, p.stock)) + '<div class="mu">' + num(p.stock, 2) + ' ' + esc(baseUnit(p)) + '</div></td><td class="num" data-l="Modal">' + rp(p.cost) + ' / ' + esc(baseUnit(p)) + '</td><td class="num" data-l="Beli terakhir">' + (b ? rp(b) + ' / ' + esc(baseUnit(p)) : '-') + '</td><td class="num" data-l="Nilai"><b>' + rp(r.v) + '</b><div class="mu">' + pct(r.v / tot) + '</div></td></tr>';
  });
  modal('Rincian nilai persediaan · ' + rp(tot), h + '</table></div><p class="mu" style="margin-top:8px">Klik nama produk untuk membuka kartu stoknya. Stok salah → <b>Stok opname</b>. Modal salah → Edit produk → <b>Atur modal</b>. Bekas salah satuan dasar → kartu stok → <b>🔧 Perbaiki riwayat satuan</b>.</p>');
};

ACT.shFix = function (el) {
  var sh = DB.get('shifts', el.dataset.id); if (!sh) return;
  var exp = r2(nz(sh.closeExpected));
  modal('Koreksi hitungan tutup · ' + esc(sh.byName || sh.by || ''), '<p>Shift <b>' + fdt(sh.date) + ' – ' + fdt(sh.closeAt) + '</b>. Pakai ini kalau kasir <b>salah ketik</b> jumlah uang saat tutup laci. Penjualan tidak berubah.</p>' +
    '<p>Seharusnya di laci: <b>' + rp(exp) + '</b> · tercatat dihitung <b>' + rp(sh.closeCount) + '</b> (uang besar ' + rp(sh.big) + ' + uang kecil ' + rp(sh.small) + ') · selisih <b>' + rp(sh.closeDiff) + '</b></p>' +
    '<div class="fr">' + fld('Uang besar yang benar (diserahkan)', '<input type="number" step="any" id="sfB" value="' + nz(sh.big) + '">') + fld('Uang kecil yang benar (tinggal di laci)', '<input type="number" step="any" id="sfS" value="' + nz(sh.small) + '">') + '</div>' +
    fld('Alasan', '<input id="sfW" placeholder="misal: salah ketik 4.350.000, seharusnya 3.450.000">') +
    '<div id="sfP" class="alert"></div><div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn" id="sfGo">Simpan koreksi</button></div>');
  var prev = function () { var b = nz($('sfB').value), k = nz($('sfS').value), d = r2(b + k - exp); $('sfP').innerHTML = 'Dihitung menjadi <b>' + rp(b + k) + '</b> · selisih laci menjadi <b class="' + (d ? 'bad' : 'ok') + '">' + (d ? rp(d) + (d > 0 ? ' (lebih)' : ' (kurang)') : 'Rp0 (cocok)') + '</b> · setoran belum diterima ' + rp(sh.big) + ' → <b>' + rp(b) + '</b>'; };
  $('sfB').oninput = prev; $('sfS').oninput = prev; prev();
  $('sfGo').onclick = function () { var b = this; b.disabled = true; try { L.shiftFix(sh, $('sfB').value, $('sfS').value, $('sfW').value.trim()).then(function () { closeModal(); toast('Hitungan tutup dikoreksi'); render(); }, function (e) { b.disabled = false; toast(e.message, true); }); } catch (e) { b.disabled = false; toast(e.message, true); } };
};

/* ---------- Dompet uang kecil: cadangan pecahan kecil untuk kembalian ----------
   Akun jenis kas dengan tanda pocket. Isi/ambil = pindah dana dari/ke laci, Kas Owner, atau rekening. Tukar pecahan (besar ↔ kecil, nominal sama) tidak perlu dicatat. */
function pocketAcc() { return accs().filter(function (a) { return a.pocket; })[0]; }
function pocketCard() {
  var a = pocketAcc();
  if (!a) return isBoss() ? '<div class="card flat row"><span style="flex:1">👛 <b>Dompet uang kecil</b>: cadangan pecahan kecil untuk kembalian, terpisah dari laci.</span><button class="btn o sm" data-act="pkMake">+ Buat dompet uang kecil</button></div>' : '';
  return '<div class="card"><div class="row"><h3 style="flex:1;margin:0">👛 ' + esc(a.name) + '</h3><b style="font-size:20px">' + rp(a.balance) + '</b></div>' +
    '<div class="row" style="margin-top:8px"><button class="btn sm" data-act="pkMove" data-d="in">+ Tambah uang kecil</button><button class="btn o sm" data-act="pkMove" data-d="out">− Ambil / pindahkan</button><a class="btn o sm" href="' + link('finance', { tab: 'kas', acc: a.id }) + '">Riwayat</a></div>' +
    '<p class="mu" style="font-size:12px;margin:6px 0 0">Tukar pecahan (uang besar ditukar uang kecil dengan nominal sama) tidak perlu dicatat. Catat hanya kalau jumlah di dompet bertambah atau berkurang.</p></div>';
}
ACT.pkMake = function () {
  if (!isBoss()) return;
  var id = newId(), ops = [{ t: 'set', c: 'accounts', id: id, d: { name: 'Dompet Uang Kecil', type: 'kas', pocket: true, order: 99, balance: 0, active: true } }];
  L.audit(ops, 'Tambah akun', 'Dompet Uang Kecil', 'dompet uang kecil');
  DB.commit(ops).then(function () { toast('Dompet uang kecil dibuat'); render(); ACT.pkMove({ dataset: { d: 'in' } }); });
};
ACT.pkMove = function (el) {
  var a = pocketAcc(); if (!a) return;
  var inn = el.dataset.d === 'in', boss = isBoss();
  var al = accs().filter(function (x) { return x.id !== a.id && !isPending(x) && (boss || x.type === 'laci'); });
  var lc = al.filter(function (x) { return x.type === 'laci'; })[0];
  modal(inn ? '+ Tambah uang kecil ke dompet' : '− Ambil dari dompet uang kecil', '<p>Saldo dompet: <b>' + rp(a.balance) + '</b></p><div class="fr">' +
    fld(inn ? 'Uangnya dari' : 'Dipindahkan ke', '<select id="pkA">' + opt((inn && boss ? [{ v: '__modal', l: 'Uang pribadi owner (setor modal)' }] : []).concat(al.map(function (x) { return { v: x.id, l: x.name + ' (' + rp(x.balance) + ')' }; })), (inn && boss ? (al.filter(function (x) { return x.type === 'kas'; })[0] || lc || {}).id : (lc || {}).id)) + '</select>') +
    fld('Jumlah', '<input type="number" step="any" id="pkN" inputmode="numeric">') + '</div>' + fld('Keterangan', '<input id="pkW" placeholder="' + (inn ? 'misal: tukar ke bank, tambah cadangan' : 'misal: tambah kembalian laci') + '">') +
    '<p class="mu" style="font-size:12px">' + (inn ? 'Dari <b>Laci kasir</b> = uang kecil dari laci disimpan ke dompet (laci berkurang).' + (boss ? ' Dari <b>uang pribadi owner</b> = dicatat sebagai <b>setor modal</b> (modal toko bertambah, bukan pendapatan).' : '') : 'Ke <b>Laci kasir</b> = uang kecil untuk kembalian (laci bertambah, terhitung di laporan shift).') + '</p>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn" id="pkGo">Simpan</button></div>');
  $('pkGo').onclick = function () {
    var o = $('pkA').value, n = nz($('pkN').value), w = $('pkW').value.trim(), b = this;
    if (!inn && n > nz(a.balance) + 0.5) return toast('Saldo dompet hanya ' + rp(a.balance), true);
    b.disabled = true;
    if (o === '__modal') { try { L.cashEntry({ kind: 'modal', acc: a.id, amt: n, note: 'Uang pribadi owner ke ' + a.name + (w ? ' · ' + w : '') }).then(function () { closeModal(); toast('Tercatat sebagai setor modal'); render(); }, function (e) { b.disabled = false; toast(e.message, true); }); } catch (e) { b.disabled = false; toast(e.message, true); } return; }
    try { L.transfer(inn ? o : a.id, inn ? a.id : o, n, (inn ? 'Tambah ' : 'Ambil ') + a.name + (w ? ' · ' + w : '')).then(function () { closeModal(); toast('Tersimpan'); render(); }, function (e) { b.disabled = false; toast(e.message, true); }); } catch (e) { b.disabled = false; toast(e.message, true); }
  };
};

/* Gaji berjalan: gaji kotor bulan ini menurut absensi (jam × tarif) dikurangi gaji yang sudah dibayar dari toko
   (kasbon + pembayaran gaji, kategori Gaji). Hanya perkiraan, untuk melihat laba yang lebih realistis sebelum gajian. */
function gajiBerjalan(pr) {
  if (ME.role !== 'owner' || typeof Abs === 'undefined' || !Abs.can()) return null;
  var r = Abs.monthRange();
  if (pr.to < r[0] || pr.from > r[0] + DAY) return null; // hanya untuk periode yang mencakup awal bulan berjalan
  if (Abs.user === null) return { noAuth: true };
  if (!Abs.loaded) { if (!Abs.started) { Abs.started = true; try { Abs.init(); } catch (e) {} } return { loading: true }; }
  var rows = emps().map(function (e) { var sl = Abs.salary(Abs.uidOf(e)); return sl ? { e: e, kotor: sl.kotor, hours: sl.hours, kas: sl.kasbon, sisa: Math.max(0, sl.sisa) } : null; }).filter(Boolean);
  var kotor = sum(rows, function (x) { return x.kotor; }), kas = sum(rows, function (x) { return x.kas; });
  return { rows: rows, kotor: kotor, paid: kas, unpaid: Math.round(sum(rows, function (x) { return x.sisa; })) };
}
ACT.fpGaji = function () {
  var g = FP.gb; if (!g || g.loading) return;
  modal('Gaji berjalan bulan ini', '<p class="mu">Gaji kotor dari aplikasi absensi (jam kerja × gaji per jam) sampai hari ini, dikurangi kasbon bulan ini (yang sudah keluar dari toko dan sudah tercatat di biaya operasional). Sisanya = gaji yang masih harus dibayar saat gajian.</p>' +
    '<table class="stack"><tr><th>Karyawan</th><th class="num">Jam</th><th class="num">Gaji kotor</th><th class="num">Kasbon</th><th class="num">Sisa gaji</th></tr>' +
    g.rows.map(function (x) { return '<tr><td class="stH">' + esc(x.e.name) + '</td><td class="num" data-l="Jam">' + num(x.hours, 1) + '</td><td class="num" data-l="Gaji kotor">' + rp(x.kotor) + '</td><td class="num" data-l="Kasbon">' + rp(x.kas) + '</td><td class="num" data-l="Sisa gaji"><b>' + rp(x.sisa) + '</b></td></tr>'; }).join('') + '</table>' +
    '<table style="margin-top:8px"><tr><td>Total gaji kotor (absensi)</td><td class="num">' + rp(g.kotor) + '</td></tr><tr><td>Kasbon bulan ini (sudah di biaya operasional)</td><td class="num">−' + rp(g.paid) + '</td></tr><tr style="font-weight:700"><td>Sisa gaji belum dibayar (perkiraan)</td><td class="num">' + rp(g.unpaid) + '</td></tr></table>' +
    '<p class="mu" style="font-size:12px">Laporan kas hanya mencatat uang yang sudah keluar, jadi sebelum gajian biaya gaji terlihat lebih kecil. Baris ini menunjukkan laba yang lebih realistis. Saat gajian (biasanya awal bulan berikutnya), catat pengeluaran kategori <b>Gaji</b> sebesar sisa gaji. Karyawan yang belum dihubungkan ke absensi tidak terhitung (atur di menu Kasbon).</p>');
};
