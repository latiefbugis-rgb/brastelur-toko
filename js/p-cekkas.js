/* p-cekkas.js: owner memeriksa setoran kasir — uang yang dilaporkan & diterima vs transaksi yang tercatat */
function ckRow(sh) {
  var end = sh.closeAt || Date.now(), m = shiftSummary(sh, end), st = sh.sum || {};
  // hitung ulang dari nota: tunai bersih per nota yang dibuat selama shift
  var sales = DB.all('sales').filter(function (x) { return x.date >= sh.date && x.date <= end; });
  var tunaiNota = sum(sales.filter(function (x) { return x.status !== 'batal'; }), function (x) { return sum((x.pays || []).filter(function (p) { return p.m === 'tunai'; }), function (p) { return p.amt; }); });
  var expected = sh.closed ? nz(sh.closeExpected) : nz((DB.get('accounts', sh.acc) || {}).balance);
  var counted = nz(sh.closeCount), diff = nz(sh.closeDiff), big = nz(sh.big);
  var changed = sh.closed && st.cashSales != null && Math.abs(nz(st.cashSales) - nz(m.cashSales)) > 0.5; // ada perubahan (batal/retur) setelah laporan dibuat
  var ncBad = (sh.nc || []).filter(function (r) { return Math.abs(nz(r.chk) - nz(r.rec)) > 0.5; });
  var recv = sh.recvAt ? nz(sh.recvAmt) : null, recvDiff = sh.recvAt ? nz(sh.recvDiff) : 0;
  var issues = [];
  if (sh.closed && Math.abs(diff) > 0.5) issues.push('selisih laci ' + rp(diff));
  if (ncBad.length) issues.push('transfer/QRIS tidak cocok (' + ncBad.length + ')');
  if (big > 0 && !sh.recvAt) issues.push('setoran belum diterima');
  if (Math.abs(recvDiff) > 0.5) issues.push('setoran diterima selisih ' + rp(recvDiff));
  if (changed) issues.push('ada pembatalan/retur setelah tutup');
  if (m.cancels && m.cancels.length) issues.push(m.cancels.length + ' pembatalan/retur di shift ini');
  return { sh: sh, m: m, sales: sales, tunaiNota: tunaiNota, expected: expected, counted: counted, diff: diff, big: big, small: nz(sh.small), recv: recv, recvDiff: recvDiff, ncBad: ncBad, changed: changed, issues: issues };
}
function finCek(q) {
  if (!isBoss()) return empty('Khusus owner/admin');
  var pr = period(Object.assign({ p: 'week' }, q));
  var shs = sortBy(DB.all('shifts').filter(function (s) { return !s.void && inPeriod(s.closeAt || s.date, pr) && (!q.k || s.by === q.k); }), function (s) { return s.closeAt || s.date; }, true);
  var rows = shs.map(ckRow), ks = {}; DB.all('shifts').forEach(function (s) { if (s.by) ks[s.by] = s.byName || s.by; });
  if (q.only === '1') rows = rows.filter(function (r) { return r.issues.length; });
  var h = periodBar('finance', Object.assign({ p: 'week' }, q)) +
    '<div class="card"><p class="mu" style="margin:0 0 8px">Setiap shift dicek dari 3 sisi: <b>catatan transaksi</b> (seharusnya di laci), <b>hitungan kasir</b> saat tutup, dan <b>uang yang Anda terima</b>. Juga transfer/QRIS yang dicek kasir, dan pembatalan nota.</p><div class="fr">' +
    fld('Kasir', '<select data-ch="ckF" data-k="k">' + opt([{ v: '', l: 'Semua kasir' }].concat(Object.keys(ks).map(function (k) { return { v: k, l: ks[k] }; })), q.k || '') + '</select>') +
    fld('Tampilkan', '<select data-ch="ckF" data-k="only">' + opt([{ v: '', l: 'Semua shift' }, { v: '1', l: 'Hanya yang perlu dicek ⚠️' }], q.only || '') + '</select>') + '</div></div>';
  var all = shs.map(ckRow), closed = all.filter(function (r) { return r.sh.closed; });
  h += '<div class="grid g4" style="margin-bottom:14px">' +
    '<div class="stat"><div class="k">Shift</div><div class="v">' + closed.length + '</div><div class="s">' + all.filter(function (r) { return r.issues.length; }).length + ' perlu dicek</div></div>' +
    '<div class="stat"><div class="k">Uang besar dilaporkan</div><div class="v">' + rp(sum(closed, function (r) { return r.big; })) + '</div></div>' +
    '<div class="stat"><div class="k">Diterima owner</div><div class="v">' + rp(sum(closed, function (r) { return r.recv || 0; })) + '</div><div class="s">' + closed.filter(function (r) { return r.big > 0 && r.recv == null; }).length + ' setoran belum diterima</div></div>' +
    '<div class="stat"><div class="k">Total selisih</div><div class="v ' + (sum(closed, function (r) { return r.diff + r.recvDiff; }) < 0 ? 'bad' : '') + '">' + rp(sum(closed, function (r) { return r.diff + r.recvDiff; })) + '</div><div class="s">laci + saat diterima</div></div></div>';
  h += '<div class="card flat"><div class="tw"><table class="stack"><tr><th>Shift</th><th class="num">Seharusnya di laci</th><th class="num">Dihitung kasir</th><th class="num">Selisih laci</th><th class="num">Uang besar → diterima</th><th>Status</th><th></th></tr>';
  rows.forEach(function (r) {
    var s = r.sh;
    h += '<tr><td class="stH"><b>' + esc(s.byName || s.by) + '</b><div class="mu" style="font-size:12px">' + fdt(s.date) + ' – ' + (s.closeAt ? fdt(s.closeAt) : 'berjalan') + '</div></td>' +
      '<td class="num" data-l="Seharusnya di laci">' + rp(r.expected) + '</td>' +
      '<td class="num" data-l="Dihitung kasir">' + (s.closed ? rp(r.counted) + '<div class="mu" style="font-size:12px">besar ' + rp(r.big) + ' · kecil ' + rp(r.small) + '</div>' : '–') + '</td>' +
      '<td class="num" data-l="Selisih laci">' + (s.closed ? '<b class="' + (Math.abs(r.diff) > 0.5 ? 'bad' : 'ok') + '">' + (Math.abs(r.diff) > 0.5 ? rp(r.diff) : 'cocok ✔') + '</b>' : '–') + '</td>' +
      '<td class="num" data-l="Uang besar → diterima">' + (r.big ? rp(r.big) + ' → ' + (r.recv == null ? '<span class="tag warn">belum</span>' : '<b class="' + (Math.abs(r.recvDiff) > 0.5 ? 'bad' : 'ok') + '">' + rp(r.recv) + '</b>') : '–') + '</td>' +
      '<td data-l="Status">' + (!s.closed ? '<span class="tag">🟢 masih berjalan</span>' : '') + (r.issues.length ? r.issues.map(function (x) { return '<div class="tag warn" style="margin:1px 0">⚠️ ' + esc(x) + '</div>'; }).join('') : (s.closed ? '<span class="tag ok">✔ semua cocok</span>' : '')) + '</td>' +
      '<td style="text-align:right"><button class="btn o sm" data-act="ckView" data-id="' + s.id + '">Rincian</button></td></tr>';
  });
  h += '</table>' + (rows.length ? '' : empty(q.only ? 'Tidak ada shift yang perlu dicek 👍' : 'Belum ada shift pada periode ini')) + '</div></div>';
  return h;
}
ACT.ckF = function (el) { var o = {}; o[el.dataset.k] = el.value; go(link('finance', Object.assign({}, CUR.q, { tab: 'cek' }, o))); };
ACT.ckView = function (el) {
  var r = ckRow(DB.get('shifts', el.dataset.id)), s = r.sh, m = r.m;
  var line = function (l, v, cls) { return '<tr><td>' + l + '</td><td class="num ' + (cls || '') + '">' + v + '</td></tr>'; };
  var h = '<p class="mu">Kasir <b>' + esc(s.byName || s.by) + '</b> · ' + fdt(s.date) + ' – ' + (s.closeAt ? fdt(s.closeAt) : 'berjalan') + '</p>';
  h += '<h4 style="margin:8px 0 4px">1. Hitungan laci</h4><table>' +
    line('Modal awal (dihitung saat mulai)', rp(m.open)) +
    line('Penjualan tunai (' + nz(m.cnt.tunai) + ' nota)', '+' + rp(m.cashSales), 'ok') +
    (m.arIn ? line('Pelunasan piutang tunai', '+' + rp(m.arIn), 'ok') : '') +
    (m.expTotal ? line('Pengeluaran laci (' + m.exps.length + ')', '−' + rp(m.expTotal), 'bad') : '') +
    (m.outTotal ? line('Tunai keluar (ongkir/tarik tunai, dibayar lewat transfer/QRIS)', '−' + rp(m.outTotal), 'bad') : '') +
    (m.transfers ? line('Pindah dana / lain-lain', rp(m.transfers)) : '') +
    line('<b>Seharusnya di laci</b>', '<b>' + rp(r.expected) + '</b>') +
    (s.closed ? line('Dihitung kasir (besar ' + rp(r.big) + ' + kecil ' + rp(r.small) + ')', rp(r.counted)) + line('<b>Selisih laci</b>', '<b>' + (Math.abs(r.diff) > 0.5 ? rp(r.diff) : 'cocok ✔') + '</b>', Math.abs(r.diff) > 0.5 ? 'bad' : 'ok') : '') + '</table>';
  if (Math.abs(r.tunaiNota - (m.cashSales + sum(m.cancels, function (c) { return -c.amt; }))) > 0.5) h += '<div class="alert" style="margin-top:6px">Catatan: tunai di nota shift ini ' + rp(r.tunaiNota) + '. Bedanya dengan penjualan tunai di laci biasanya karena pembatalan/retur nota hari lain atau nota tanggal lalu.</div>';
  h += '<h4 style="margin:12px 0 4px">2. Setoran ke owner</h4><table>' + line('Uang besar dilaporkan kasir', rp(r.big)) +
    (s.recvAt ? line('Diterima owner (' + fdt(s.recvAt) + ', ' + esc(s.recvByName || '') + ')', rp(r.recv)) + line('<b>Selisih saat diterima</b>', '<b>' + (Math.abs(r.recvDiff) > 0.5 ? rp(r.recvDiff) : 'cocok ✔') + '</b>', Math.abs(r.recvDiff) > 0.5 ? 'bad' : 'ok') + (s.recvNote ? line('Catatan', esc(s.recvNote)) : '') :
      r.big ? '<tr><td colspan="2"><span class="tag warn">Belum diterima.</span> Terima di Keuangan → Laci kasir.</td></tr>' : '') + '</table>';
  if ((s.nc || []).length) h += '<h4 style="margin:12px 0 4px">3. Transfer & QRIS (dicek kasir)</h4><table><tr><th>Akun</th><th class="num">Tercatat</th><th class="num">Dicek kasir</th><th></th></tr>' + s.nc.map(function (x) { var d = r2(nz(x.chk) - nz(x.rec)); return '<tr><td>' + esc(x.l) + '</td><td class="num">' + rp(x.rec) + '</td><td class="num">' + rp(x.chk) + '</td><td>' + (Math.abs(d) > 0.5 ? '<span class="tag bad">' + (d < 0 ? 'kurang ' : 'lebih ') + rp(Math.abs(d)) + '</span>' : '<span class="tag ok">cocok ✔</span>') + '</td></tr>'; }).join('') + '</table>';
  var tn = r.sales.filter(function (x) { return (x.pays || []).some(function (p) { return p.m === 'tunai' && nz(p.amt); }) || x.status === 'batal'; });
  h += '<h4 style="margin:12px 0 4px">4. Nota tunai di shift ini (' + tn.length + ')</h4><div class="tw" style="max-height:260px;overflow:auto"><table><tr><th>Jam</th><th>Nota</th><th>Kasir</th><th class="num">Tunai</th></tr>' + sortBy(tn, function (x) { return x.date; }).map(function (x) { var t = sum((x.pays || []).filter(function (p) { return p.m === 'tunai'; }), function (p) { return p.amt; }); return '<tr><td>' + ftime(x.date) + '</td><td><a href="#" data-act="saleView" data-id="' + x.id + '">' + esc(x.no) + '</a>' + (x.status === 'batal' ? ' <span class="tag bad">batal</span>' : '') + '</td><td>' + esc(x.byName || '') + '</td><td class="num">' + rp(t) + '</td></tr>'; }).join('') + '</table></div>';
  if (m.exps.length) h += '<h4 style="margin:12px 0 4px">5. Pengeluaran laci</h4><table>' + m.exps.map(function (c) { return line(ftime(c.date) + ' · ' + esc(expLabel(c)), rp(-c.amt), 'bad'); }).join('') + '</table>';
  if (m.cancels.length) h += '<h4 style="margin:12px 0 4px">6. Pembatalan / retur (mengurangi tunai)</h4><table>' + m.cancels.map(function (c) { return line(fdt(c.date) + ' · ' + esc(c.note || ''), rp(c.amt), 'bad'); }).join('') + '</table>';
  if (r.changed) h += '<div class="alert bad" style="margin-top:8px">⚠️ Penjualan tunai saat kasir tutup: ' + rp(s.sum.cashSales) + ', sekarang: ' + rp(m.cashSales) + '. Ada nota yang dibatalkan/diretur setelah laporan dibuat.</div>';
  h += '<div class="row end" style="margin-top:10px">' + (s.closed ? '<button class="btn o" data-act="shReport" data-id="' + s.id + '">Laporan kasir</button>' : '') + (s.recvAt ? '<button class="btn o" data-act="depRep" data-id="' + s.id + '">Laporan terima</button>' : '') + '</div>';
  modal('Cek setoran kasir', h, true);
};
