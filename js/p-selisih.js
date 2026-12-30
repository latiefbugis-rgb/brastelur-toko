/* p-selisih.js: Laporan → Selisih kasir & stok.
   Membandingkan dalam satu tabel per hari: selisih uang kasir (buka laci, tutup laci, saat setoran diterima)
   dan selisih stok dari stock opname (nilai barang kurang / lebih). Khusus owner. */
function slData(pr) {
  var days = {}, order = [], kas = {}, prods = {};
  var day = function (ts) { var k = dk(ts); if (!days[k]) { days[k] = { k: k, open: 0, close: 0, recv: 0, kas: 0, minus: 0, plus: 0, stok: 0, shifts: [], moves: [] }; order.push(k); } return days[k]; };
  DB.all('shifts').forEach(function (s) {
    if (s.void || !s.closed || !inPeriod(s.closeAt || s.date, pr)) return;
    var o = nz(s.openDiff), c = nz(s.closeDiff), r = s.recvAt ? nz(s.recvDiff) : 0;
    if (Math.abs(o) < 0.5 && Math.abs(c) < 0.5 && Math.abs(r) < 0.5) { day(s.closeAt).shifts.push({ s: s, o: 0, c: 0, r: 0 }); return; }
    var d = day(s.closeAt); d.open += o; d.close += c; d.recv += r; d.kas += o + c + r; d.shifts.push({ s: s, o: o, c: c, r: r });
    var kk = s.by || s.byName || '-', x = kas[kk] = kas[kk] || { name: s.byName || s.by || '-', n: 0, bad: 0, minus: 0, plus: 0, net: 0 };
    x.bad++; var t = o + c + r; if (t < 0) x.minus += t; else x.plus += t; x.net += t;
  });
  DB.all('shifts').forEach(function (s) { if (!s.void && s.closed && inPeriod(s.closeAt || s.date, pr)) { var kk = s.by || s.byName || '-'; var x = kas[kk] = kas[kk] || { name: s.byName || s.by || '-', n: 0, bad: 0, minus: 0, plus: 0, net: 0 }; x.n++; } });
  var kor = [];
  DB.all('moves').forEach(function (m) {
    if (m.type === 'salah_input' && inPeriod(m.date, pr)) kor.push(m);
    if (m.type !== 'opname' || !inPeriod(m.date, pr)) return;
    var v = r2(nz(m.qty) * nz(m.cost)), d = day(m.date);
    if (v < 0) d.minus += v; else d.plus += v; d.stok += v; d.moves.push(m);
    var p = prods[m.pid] = prods[m.pid] || { pid: m.pid, qty: 0, val: 0, n: 0 }; p.qty += nz(m.qty); p.val += v; p.n++;
  });
  order.sort();
  return { kor: kor, days: days, order: order, kas: Object.keys(kas).map(function (k) { return kas[k]; }), prods: Object.keys(prods).map(function (k) { return prods[k]; }) };
}
function slCls(v) { return v < -0.5 ? 'bad' : v > 0.5 ? 'warn' : 'ok'; }
function slRp(v) { return Math.abs(v) < 0.5 ? '<span class="mu">0</span>' : (v > 0 ? '+' : '') + rp(v); }
function rpSelisih(q, pr) {
  if (!isBoss()) return empty('Khusus owner');
  var D = slData(pr), rows = D.order.map(function (k) { return D.days[k]; }).filter(function (d) { return Math.abs(d.kas) > 0.5 || d.moves.length; });
  if (q.only !== '1') rows = D.order.map(function (k) { return D.days[k]; });
  var tk = sum(rows, function (d) { return d.kas; }), tm = sum(rows, function (d) { return d.minus; }), tp = sum(rows, function (d) { return d.plus; }), ts = tm + tp;
  var nShift = sum(D.kas, function (x) { return x.n; }), nBad = sum(D.kas, function (x) { return x.bad; });
  var h = '<div class="grid g4" style="margin-bottom:14px">' +
    '<div class="stat"><div class="k">Selisih uang kasir</div><div class="v ' + slCls(tk) + '">' + slRp(tk) + '</div><div class="s">' + nBad + ' dari ' + nShift + ' shift ada selisih</div></div>' +
    '<div class="stat"><div class="k">Selisih stok (opname)</div><div class="v ' + slCls(ts) + '">' + slRp(ts) + '</div><div class="s">kurang ' + rp(-tm) + ' · lebih ' + rp(tp) + '</div></div>' +
    '<div class="stat"><div class="k">Gabungan uang + stok</div><div class="v ' + slCls(tk + ts) + '">' + slRp(tk + ts) + '</div><div class="s">minus = toko rugi</div></div>' +
    '<div class="stat"><div class="k">Hari dengan selisih</div><div class="v">' + D.order.filter(function (k) { var d = D.days[k]; return Math.abs(d.kas) > 0.5 || Math.abs(d.stok) > 0.5; }).length + '</div><div class="s">dari ' + Math.round((pr.to - pr.from) / DAY) + ' hari</div></div></div>';
  if (D.kor.length) h += '<div class="card" style="font-size:14px">✏️ <b>' + D.kor.length + ' koreksi salah input</b> (nilai ' + rp(sum(D.kor, function (m) { return nz(m.qty) * nz(m.cost); })) + ') tidak dihitung sebagai selisih. <a href="#" data-act="slKor">Lihat / kembalikan</a></div>';
  h += '<div class="card"><p class="mu" style="margin:0">Selisih <b>uang kasir</b> = selisih saat buka laci + tutup laci + saat setoran diterima. Selisih <b>stok</b> = nilai modal barang yang berubah di <b>Stock opname</b> (minus = barang kurang). Tekan tanggal untuk melihat rinciannya.</p>' +
    '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><label class="check" style="margin:0"><input type="checkbox" data-ch="slOnly"' + (q.only === '1' ? '' : ' checked') + '> Tampilkan semua hari (termasuk tanpa selisih)</label><span class="sp"></span><button class="btn o sm" data-act="slCopy">📋 Salin</button><button class="btn o sm" data-act="slWa">💬 WhatsApp</button></div></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th rowspan="2">Tanggal</th><th colspan="4" style="text-align:center;border-bottom:1px solid var(--line)">💵 Uang kasir</th><th colspan="3" style="text-align:center;border-bottom:1px solid var(--line)">📦 Stok opname (nilai modal)</th><th class="num" rowspan="2">Gabungan</th></tr>' +
    '<tr><th class="num">Buka</th><th class="num">Tutup</th><th class="num">Diterima</th><th class="num">Total</th><th class="num">Kurang</th><th class="num">Lebih</th><th class="num">Total</th></tr>';
  rows.slice().reverse().forEach(function (d) {
    h += '<tr><td><a href="#" data-act="slDay" data-k="' + d.k + '"><b>' + fdate(fromDk(d.k)) + '</b></a><div class="mu" style="font-size:12px">' + d.shifts.length + ' shift' + (d.moves.length ? ' · ' + d.moves.length + ' produk opname' : '') + '</div></td>' +
      '<td class="num">' + slRp(d.open) + '</td><td class="num">' + slRp(d.close) + '</td><td class="num">' + slRp(d.recv) + '</td><td class="num ' + slCls(d.kas) + '"><b>' + slRp(d.kas) + '</b></td>' +
      '<td class="num">' + (d.minus ? '<span class="bad">' + rp(d.minus) + '</span>' : '<span class="mu">0</span>') + '</td><td class="num">' + (d.plus ? '<span class="warn">+' + rp(d.plus) + '</span>' : '<span class="mu">0</span>') + '</td><td class="num ' + slCls(d.stok) + '"><b>' + slRp(d.stok) + '</b></td>' +
      '<td class="num ' + slCls(d.kas + d.stok) + '"><b>' + slRp(d.kas + d.stok) + '</b></td></tr>';
  });
  if (rows.length) h += '<tr style="border-top:2px solid var(--line)"><td><b>Total</b></td><td class="num">' + slRp(sum(rows, function (d) { return d.open; })) + '</td><td class="num">' + slRp(sum(rows, function (d) { return d.close; })) + '</td><td class="num">' + slRp(sum(rows, function (d) { return d.recv; })) + '</td><td class="num ' + slCls(tk) + '"><b>' + slRp(tk) + '</b></td><td class="num bad">' + rp(tm) + '</td><td class="num">' + (tp ? '+' + rp(tp) : '0') + '</td><td class="num ' + slCls(ts) + '"><b>' + slRp(ts) + '</b></td><td class="num ' + slCls(tk + ts) + '"><b>' + slRp(tk + ts) + '</b></td></tr>';
  h += '</table>' + (rows.length ? '' : empty('Tidak ada selisih di periode ini 👍')) + '</div></div>';
  // per kasir & per produk
  var ks = sortBy(D.kas, function (x) { return x.net; }), ps = sortBy(D.prods, function (x) { return x.val; });
  h += '<div class="grid g2"><div class="card flat"><h3 style="margin:0;padding:10px 12px 6px">Per kasir</h3><div class="tw"><table><tr><th>Kasir</th><th class="num">Shift</th><th class="num">Ada selisih</th><th class="num">Kurang</th><th class="num">Lebih</th><th class="num">Total</th></tr>' +
    ks.map(function (x) { return '<tr><td>' + esc(x.name) + '</td><td class="num">' + x.n + '</td><td class="num">' + x.bad + '</td><td class="num bad">' + (x.minus ? rp(x.minus) : '0') + '</td><td class="num">' + (x.plus ? '+' + rp(x.plus) : '0') + '</td><td class="num ' + slCls(x.net) + '"><b>' + slRp(x.net) + '</b></td></tr>'; }).join('') + '</table>' + (ks.length ? '' : empty('Belum ada shift')) + '</div></div>' +
    '<div class="card flat"><h3 style="margin:0;padding:10px 12px 6px">Per produk (stock opname)</h3><div class="tw"><table><tr><th>Produk</th><th class="num">Kali</th><th class="num">Jumlah</th><th class="num">Nilai</th></tr>' +
    ps.map(function (x) { var p = prod(x.pid); return '<tr><td><a href="#" data-act="slProd" data-pid="' + x.pid + '">' + esc(p ? p.name : x.pid) + '</a></td><td class="num">' + x.n + '</td><td class="num ' + slCls(x.qty) + '">' + (x.qty > 0 ? '+' : '') + esc(p ? fmtQty(p, x.qty) : num(x.qty)) + '</td><td class="num ' + slCls(x.val) + '"><b>' + slRp(x.val) + '</b></td></tr>'; }).join('') + '</table>' + (ps.length ? '<p class="mu" style="font-size:12px;margin:6px 12px">Tekan nama produk untuk menandai opname yang sebenarnya <b>koreksi salah input</b> (bukan barang hilang).</p>' : empty('Belum ada stock opname')) + '</div></div></div>';
  return h;
}
ACT.slOnly = function (el) { go(link('reports', Object.assign({}, CUR.q, { tab: 'selisih', only: el.checked ? '' : '1' }))); };
ACT.slDay = function (el) {
  var pr = { from: fromDk(el.dataset.k), to: fromDk(el.dataset.k) + DAY }, D = slData(pr), d = D.days[el.dataset.k]; if (!d) return;
  var h = '<h3>💵 Uang kasir</h3>' + (d.shifts.length ? '<div class="tw"><table><tr><th>Shift</th><th>Kasir</th><th class="num">Buka</th><th class="num">Tutup</th><th class="num">Diterima</th></tr>' +
    d.shifts.map(function (x) { return '<tr><td>' + ftime(x.s.date) + '–' + ftime(x.s.closeAt) + '</td><td>' + esc(x.s.byName || x.s.by || '') + '</td><td class="num ' + slCls(x.o) + '">' + slRp(x.o) + '</td><td class="num ' + slCls(x.c) + '">' + slRp(x.c) + '</td><td class="num ' + slCls(x.r) + '">' + slRp(x.r) + (x.s.recvNote ? '<div class="mu" style="font-size:12px">' + esc(x.s.recvNote) + '</div>' : '') + '</td></tr>'; }).join('') + '</table></div>' : '<p class="mu">Tidak ada shift ditutup.</p>') +
    '<h3>📦 Stock opname</h3>' + (d.moves.length ? '<div class="tw"><table><tr><th>Jam</th><th>Produk</th><th class="num">Jumlah</th><th class="num">Nilai</th><th>Catatan</th></tr>' +
    sortBy(d.moves, function (m) { return m.qty * m.cost; }).map(function (m) { var p = prod(m.pid), v = nz(m.qty) * nz(m.cost); return '<tr><td>' + ftime(m.date) + '</td><td>' + esc(p ? p.name : m.pid) + '</td><td class="num ' + slCls(m.qty) + '">' + (m.qty > 0 ? '+' : '') + esc(p ? fmtQty(p, m.qty) : num(m.qty)) + '</td><td class="num ' + slCls(v) + '">' + slRp(v) + '</td><td class="mu" style="font-size:12px">' + esc(m.note || '') + ' · ' + esc((m.by || '').split('@')[0]) + ' <button class="btn o sm" data-act="slMark" data-id="' + m.id + '">Salah input</button></td></tr>'; }).join('') + '</table></div>' : '<p class="mu">Tidak ada stock opname.</p>');
  modal('Selisih ' + fdate(fromDk(d.k)) + ': ' + (Math.abs(d.kas + d.stok) < 0.5 ? 'nol' : rp(d.kas + d.stok)), h);
};
function slText() {
  var pr = period(CUR.q), D = slData(pr), rows = D.order.map(function (k) { return D.days[k]; }).filter(function (d) { return Math.abs(d.kas) > 0.5 || Math.abs(d.stok) > 0.5; });
  var tk = sum(rows, function (d) { return d.kas; }), ts = sum(rows, function (d) { return d.stok; });
  var t = '*SELISIH KASIR & STOK*\n' + (S().storeName || '') + '\n' + pr.label + '\n\n';
  rows.forEach(function (d) { t += fdate(fromDk(d.k)) + ': kasir ' + (Math.abs(d.kas) < 0.5 ? '0' : rp(d.kas)) + ' · stok ' + (Math.abs(d.stok) < 0.5 ? '0' : rp(d.stok)) + '\n'; });
  t += '\nTotal kasir: *' + rp(tk) + '*\nTotal stok opname: *' + rp(ts) + '*\nGabungan: *' + rp(tk + ts) + '*\n';
  var ks = D.kas.filter(function (x) { return Math.abs(x.net) > 0.5; });
  if (ks.length) t += '\nPer kasir:\n' + ks.map(function (x) { return '• ' + x.name + ': ' + rp(x.net) + ' (' + x.bad + '/' + x.n + ' shift)'; }).join('\n');
  return t.trim();
}
ACT.slCopy = function () { var t = slText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Disalin'); }, function () { toast('Gagal menyalin', true); }); };
ACT.slWa = function () { window.open(waShare(slText()), '_blank'); };

// opname yang sebenarnya koreksi salah input (bukan barang hilang/lebih): tandai agar tidak dihitung untung/rugi. Stok tidak berubah.
function slMoveRows(ms, act, lbl) {
  return '<div class="tw"><table class="stack"><tr><th>Tanggal</th><th>Produk</th><th class="num">Jumlah</th><th class="num">Nilai</th><th>Catatan</th><th></th></tr>' +
    sortBy(ms, function (m) { return -m.date; }).map(function (m) { var p = prod(m.pid), v = nz(m.qty) * nz(m.cost);
      return '<tr><td class="stH">' + fdt(m.date) + '</td><td data-l="Produk">' + esc(p ? p.name : m.pid) + '</td><td class="num ' + slCls(m.qty) + '" data-l="Jumlah">' + (m.qty > 0 ? '+' : '') + esc(p ? fmtQty(p, m.qty) : num(m.qty)) + '</td><td class="num ' + slCls(v) + '" data-l="Nilai">' + slRp(v) + '</td><td class="mu" style="font-size:12px" data-l="Catatan">' + esc(m.note || '') + '</td><td><button class="btn o sm" data-act="' + act + '" data-id="' + m.id + '">' + lbl + '</button></td></tr>'; }).join('') + '</table></div>';
}
ACT.slProd = function (el) {
  var pr = period(CUR.q), p = prod(el.dataset.pid), ms = DB.all('moves').filter(function (m) { return m.type === 'opname' && m.pid === el.dataset.pid && inPeriod(m.date, pr); });
  modal('Stock opname: ' + (p ? p.name : ''), '<p class="mu">Kalau perubahan stok ini terjadi karena <b>salah input</b> (misal salah ketik jumlah saat stok awal / pembelian), tekan <b>Salah input</b>. Nilainya tidak lagi dihitung sebagai barang hilang/lebih dan tidak mengurangi laba. Stok tetap seperti hasil opname.</p>' + (ms.length ? slMoveRows(ms, 'slMark', 'Salah input') : empty('Tidak ada')));
};
ACT.slMark = function (el) {
  var m = DB.get('moves', el.dataset.id); if (!m || !/^(opname|rusak|hilang|kedaluwarsa)$/.test(m.type)) return;
  var p = prod(m.pid), v = nz(m.qty) * nz(m.cost);
  confirmBox('Tandai opname <b>' + esc(p ? p.name : '') + '</b> (' + (m.qty > 0 ? '+' : '') + esc(p ? fmtQty(p, m.qty) : num(m.qty)) + ', ' + rp(v) + ') sebagai <b>koreksi salah input</b>?<br><span class="mu">Tidak dihitung sebagai selisih / barang hilang di laporan Laba rugi. Stok tidak berubah. Bisa dikembalikan.</span>', 'Tandai', function () {
    var ops = [{ t: 'upd', c: 'moves', id: m.id, d: { type: 'salah_input', typeWas: m.type } }];
    L.audit(ops, 'Opname ditandai salah input', p ? p.name : m.pid, (m.qty > 0 ? '+' : '') + num(m.qty) + ' · ' + rp(v));
    DB.commit(ops).then(function () { closeModal(); toast('Ditandai koreksi salah input'); rerender(); }).catch(function (e) { toast('Gagal: ' + e.message, true); });
  });
};
ACT.slKor = function () {
  var D = slData(period(CUR.q));
  modal('Koreksi salah input', '<p class="mu">Perubahan stok dari opname yang ditandai salah input. Tidak dihitung sebagai selisih atau rugi.</p>' + (D.kor.length ? slMoveRows(D.kor, 'slUnmark', '↺ Kembalikan') : empty('Tidak ada')));
};
ACT.slUnmark = function (el) {
  var m = DB.get('moves', el.dataset.id); if (!m || m.type !== 'salah_input') return; var p = prod(m.pid);
  var ops = [{ t: 'upd', c: 'moves', id: m.id, d: { type: 'opname' } }];
  L.audit(ops, 'Tanda salah input dibatalkan', p ? p.name : m.pid, num(m.qty));
  DB.commit(ops).then(function () { closeModal(); toast('Dikembalikan sebagai selisih opname'); rerender(); }).catch(function (e) { toast('Gagal: ' + e.message, true); });
};
