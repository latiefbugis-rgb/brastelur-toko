/* p-bulan.js: Laporan → Tutup bulan. Satu halaman: omzet, laba kotor, operasional, gaji,
   laba bersih, pengeluaran laci, uang pribadi, dan modal yang berputar. */
function monthData(pr) {
  var sm = L.summary(pr), ec = sm.expCats || {};
  var gaji = nz(ec['Gaji']), ops = {}, opsTot = 0;
  Object.keys(ec).forEach(function (k) { if (k !== 'Gaji' && k !== 'Komisi') { ops[k] = ec[k]; opsTot += ec[k]; } });
  var drawers = {}; accs().forEach(function (a) { if (a.type === 'laci') drawers[a.id] = 1; });
  var inP = DB.all('cash').filter(function (c) { return c.date >= pr.from && c.date < pr.to; });
  var laci = inP.filter(function (c) { return drawers[c.acc] && c.amt < 0 && EXP_KINDS[c.kind]; }), laciBy = {};
  laci.forEach(function (c) { var k = c.kind === 'biaya' ? (c.cat || 'Lain-lain') : (CASH_KINDS[c.kind] || c.kind); laciBy[k] = nz(laciBy[k]) - c.amt; });
  var prive = -sum(inP.filter(function (c) { return c.kind === 'prive'; }), function (c) { return c.amt; });
  var setor = sum(inP.filter(function (c) { return c.kind === 'modal'; }), function (c) { return c.amt; });
  var priveB = sum(DB.all('moves').filter(function (m) { return m.type === 'prive' && m.date >= pr.from && m.date < pr.to; }), function (m) { return -m.qty * nz(m.cost); });
  return { sm: sm, gaji: gaji, ops: ops, opsTot: opsTot, laci: laci, laciBy: laciBy, laciTot: -sum(laci, function (c) { return c.amt; }), prive: prive, priveB: r2(priveB), setor: setor, cap: L.capital() };
}
function rpMonth(q, pr) {
  if (!canCost()) return '<div class="alert">Laporan ini hanya untuk owner / manager.</div>';
  var d = monthData(pr), sm = d.sm, cap = d.cap;
  var r = function (l, v, b, cls) { return '<tr><td' + (b ? ' style="font-weight:700"' : '') + '>' + l + '</td><td class="num ' + (cls || '') + '"' + (b ? ' style="font-weight:700"' : '') + '>' + rp(v) + '</td></tr>'; };
  var sub = function (l, v) { return '<tr><td class="mu" style="padding-left:18px">• ' + esc(l) + '</td><td class="num mu">' + rp(v) + '</td></tr>'; };
  var h = '<div class="grid g3" style="margin-bottom:14px"><div class="stat"><div class="k">Omzet</div><div class="v">' + rp(sm.omzet) + '</div><div class="s">' + sm.count + ' transaksi</div></div>' +
    '<div class="stat"><div class="k">Laba kotor</div><div class="v">' + rp(sm.gp) + '</div><div class="s">margin ' + pct(sm.margin) + '</div></div>' +
    '<div class="stat"><div class="k">Laba bersih</div><div class="v ' + (sm.net < 0 ? 'bad' : 'ok') + '">' + rp(sm.net) + '</div></div></div>';
  h += '<div class="grid g2"><div class="card"><h3>1. Penjualan & laba (' + esc(pr.label) + ')</h3><table>' +
    r('Omzet bersih', sm.omzet, true) + r('HPP (modal barang terjual)', -sm.hpp) + r('Laba kotor', sm.gp, true) +
    r('Biaya operasional', -d.opsTot) + sortBy(Object.keys(d.ops), function (k) { return -d.ops[k]; }).map(function (k) { return sub(k, d.ops[k]); }).join('') +
    r('Gaji pegawai (termasuk kasbon)', -d.gaji) + (sm.commission ? r('Komisi reseller', -sm.commission) : '') + (sm.loss ? r('Barang rusak / hilang / susut', -sm.loss) : '') + (sm.other ? r('Pemasukan lain', sm.other) : '') +
    r('Laba bersih', sm.net, true, sm.net < 0 ? 'bad' : 'ok') + '</table>' +
    '<p class="mu">Gaji diambil dari pengeluaran kategori <b>Gaji</b> (termasuk kasbon). Operasional = semua pengeluaran selain gaji & komisi.</p></div>';
  h += '<div class="card"><h3>2. Pengeluaran laci kasir</h3><table>' + r('Total keluar dari laci', d.laciTot, true) +
    sortBy(Object.keys(d.laciBy), function (k) { return -d.laciBy[k]; }).map(function (k) { return sub(k, d.laciBy[k]); }).join('') + '</table>' +
    '<p class="mu">' + d.laci.length + ' catatan. Tidak termasuk setoran uang besar ke owner (itu hanya pindah tempat). <a href="' + link('finance', { tab: 'kas', p: 'custom', from: dk(pr.from), to: dk(pr.to - 1), acc: (accs().filter(function (a) { return a.type === 'laci'; })[0] || {}).id }) + '">Lihat rinciannya</a></p>' +
    '<h3 style="margin-top:14px">3. Uang pribadi owner</h3><table>' + r('Diambil pribadi: uang', d.prive) + (d.priveB ? r('Diambil pribadi: barang (harga modal)', d.priveB) + r('Total diambil pribadi', d.prive + d.priveB, true) : '') + r('Setor modal', d.setor) + '</table></div></div>';
  h += '<div class="card" style="max-width:720px"><h3>4. Modal yang berputar <span class="mu" style="font-weight:400">(posisi hari ini)</span></h3><table>' +
    r('Uang tunai & rekening (siap pakai)', cap.cash) + (cap.pending ? r('Dana QRIS / marketplace belum cair', cap.pending) : '') +
    r('Nilai stok produk (modal)', cap.inv) + r('Piutang pelanggan', cap.ar) + (cap.dp ? r('Uang muka di supplier (pre-order)', cap.dp) : '') +
    r('Utang ke supplier', -cap.ap, false, 'bad') + (cap.loan ? r('Utang ke perorangan / pinjaman', -cap.loan, false, 'bad') : '') + (cap.tit ? r('Titipan uang pelanggan (barang belum diambil)', -cap.tit, false, 'bad') : '') + (cap.comm ? r('Komisi reseller belum dibayar', -cap.comm, false, 'bad') : '') +
    r('Modal bersih berputar', cap.total, true) + '</table>' +
    '<p class="mu">Modal berputar dihitung dari saldo & stok <b>saat ini</b>. Supaya angka akhir bulan tersimpan, buka halaman ini di hari terakhir bulan dan tekan <b>Kirim ke WhatsApp</b> atau <b>Cetak</b>.</p></div>';
  return h + '<div class="row"><a class="btn g" target="_blank" rel="noopener" href="' + esc(waShare(monthText(pr, d))) + '">💬 Kirim ke WhatsApp</a><button class="btn o" data-act="monthPrint">🖨 Cetak</button></div>';
}
function monthText(pr, d) {
  var sm = d.sm, cap = d.cap;
  return '📊 *TUTUP BULAN* ' + S().storeName + '\n' + pr.label + '\n\n' +
    'Omzet: *' + rp(sm.omzet) + '* (' + sm.count + ' transaksi)\nHPP: ' + rp(sm.hpp) + '\nLaba kotor: *' + rp(sm.gp) + '* (' + pct(sm.margin) + ')\n' +
    'Operasional: ' + rp(d.opsTot) + '\nGaji pegawai: ' + rp(d.gaji) + (sm.commission ? '\nKomisi: ' + rp(sm.commission) : '') + (sm.loss ? '\nBarang rusak/susut: ' + rp(sm.loss) : '') +
    '\nLaba bersih: *' + rp(sm.net) + '*\n\nPengeluaran laci: ' + rp(d.laciTot) + '\nAmbil pribadi: ' + rp(d.prive + nz(d.priveB)) + (d.priveB ? ' (barang ' + rp(d.priveB) + ')' : '') + (d.setor ? '\nSetor modal: ' + rp(d.setor) : '') +
    '\n\n*Modal berputar (' + fdate(Date.now()) + ')*\nUang: ' + rp(cap.cash) + (cap.pending ? '\nQRIS belum cair: ' + rp(cap.pending) : '') + '\nStok: ' + rp(cap.inv) + '\nPiutang: ' + rp(cap.ar) + (cap.dp ? '\nUang muka supplier: ' + rp(cap.dp) : '') +
    '\nUtang supplier: −' + rp(cap.ap) + (cap.loan ? '\nUtang perorangan: −' + rp(cap.loan) : '') + (cap.tit ? '\nTitipan pelanggan: −' + rp(cap.tit) : '') + '\n*Modal bersih: ' + rp(cap.total) + '*';
}
ACT.monthPrint = function () { var pr = period(CUR.q); printHTML('<div class="receipt w' + (S().printWidth || '58') + '" style="white-space:pre-wrap">' + esc(monthText(pr, monthData(pr)).replace(/\*/g, '')) + '</div>'); };
