/* p-laba.js: laporan laba bersih yang menjelaskan — dari omzet sampai laba bersih, lalu ambil pribadi (tidak mengurangi laba), utang-piutang & stok (memengaruhi uang, bukan laba) */
var LB_LOSS = { rusak: 'Barang rusak / pecah', kedaluwarsa: 'Kedaluwarsa', hilang: 'Hilang', opname: 'Selisih stock opname' };
function lbCalc(pr) {
  var sm = L.summary(pr), byShift = {}, korK = 0, korO = 0, korL = [], loss = {}, prC = 0, prG = 0, prL = [];
  sm.cash.forEach(function (c) {
    if (c.kind === 'koreksi' && !c.void && !c.voidOf) { var sh = c.ref && DB.get('shifts', c.ref); if (sh) { korK += c.amt; byShift[c.ref] = nz(byShift[c.ref]) + c.amt; } else korO += c.amt; korL.push(c); }
    if (c.kind === 'prive' && !c.void && !c.voidOf) { prC -= c.amt; prL.push({ t: c.date, l: (c.note || 'Ambil uang pribadi') + ' · dari ' + accName(c.acc), v: -c.amt }); }
  });
  sm.moves.forEach(function (m) {
    if (LB_LOSS[m.type] && (m.type !== 'opname' || m.qty)) { loss[m.type] = nz(loss[m.type]) + (-m.qty * nz(m.cost)); }
    if (m.type === 'prive') { var p = prod(m.pid), v = -m.qty * nz(m.cost); prG += v; prL.push({ t: m.date, l: 'Barang: ' + (p ? p.name + ' ' + fmtQty(p, -m.qty) : m.pid) + (m.note ? ' · ' + m.note : ''), v: v }); }
  });
  // selisih kasir dihitung per shift: KURANG mengurangi laba, LEBIH tidak menambah laba (hanya dicatat). Koreksi saldo rekening/kas tidak dihitung laba.
  var korMin = 0, korPlus = 0; Object.keys(byShift).forEach(function (k) { if (byShift[k] < 0) korMin += byShift[k]; else korPlus += byShift[k]; });
  var net = sm.net + korMin;
  return { sm: sm, loss: loss, korK: korK, korMin: korMin, korPlus: korPlus, korO: korO, korL: korL, net: net, prC: prC, prG: prG, prT: prC + prG, prL: sortBy(prL, function (x) { return x.t; }), left: net - prC - prG };
}
function lbFlows(pr) {
  var tempo = 0, arIn = 0, apNew = 0, apPay = 0, buy = 0;
  DB.all('sales').forEach(function (s) { if (s.status !== 'batal' && inPeriod(s.date, pr)) tempo += Math.max(0, nz(s.due)); });
  DB.all('cash').forEach(function (c) { if (!inPeriod(c.date, pr) || c.void || c.voidOf) return; if (c.kind === 'piutang') arIn += c.amt; if (c.kind === 'utang') apPay -= c.amt; });
  DB.all('purchases').forEach(function (p) { if (p.status === 'diterima' && !p.hist && inPeriod(nz(p.recvDate || p.date), pr)) { buy += nz(p.total); apNew += Math.max(0, nz(p.total) - sum((p.pays || []).filter(function (x) { return inPeriod(x.date, pr) || x.date <= nz(p.recvDate || p.date) + 60000; }), function (x) { return x.amt; })); } });
  return { tempo: tempo, arIn: arIn, apNew: apNew, apPay: apPay, buy: buy };
}
function lbRow(l, v, o) { o = o || {}; return '<tr' + (o.tot ? ' style="font-weight:700;border-top:2px solid #ccd"' : '') + '><td style="' + (o.sub ? 'padding-left:22px;color:#667' : '') + '">' + l + (o.hint ? '<div class="mu" style="font-size:12px;font-weight:400">' + o.hint + '</div>' : '') + '</td><td class="num" style="white-space:nowrap' + (o.tot ? ';font-size:17px' : '') + '"><span class="' + (o.color ? (v < 0 ? 'bad' : v > 0 ? 'ok' : '') : '') + '">' + (o.sign && v > 0 ? '+' : '') + rp(v) + '</span></td></tr>'; }
function rpLaba(q, pr) {
  if (!canCost()) return '<div class="card">' + empty('Hanya untuk owner / manager') + '</div>';
  var x = lbCalc(pr), sm = x.sm, f = lbFlows(pr), cap = L.capital(), lossT = sum(Object.keys(x.loss), function (k) { return x.loss[k]; });
  var open = DB.all('shifts').filter(function (s) { return !s.closed && !s.void; });
  var h = (pr.p === 'yesterday' || pr.p === 'today' ? '<div class="alert" style="margin-bottom:10px">' + (open.length ? '⏳ Masih ada shift terbuka (' + esc(open.map(function (s) { return s.byName || s.by; }).join(', ')) + '). Angka bisa berubah sampai shift ditutup.' : '✅ Semua shift sudah ditutup. Angka ini final.') + (pr.p === 'yesterday' ? ' <span class="mu">Transaksi setelah jam 00.00 masuk ke hari ini.</span>' : '') + '</div>' : '');
  // ringkasan besar
  h += '<div class="grid g4" style="margin-bottom:12px"><div class="stat"><div class="k">Laba kotor</div><div class="v">' + rp(sm.gp) + '</div><div class="s">omzet ' + rp(sm.omzet) + '</div></div>' +
    '<div class="stat"><div class="k">💰 Laba bersih</div><div class="v ' + (x.net < 0 ? 'bad' : 'ok') + '">' + rp(x.net) + '</div><div class="s">setelah biaya, rusak & kasir kurang</div></div>' +
    '<div class="stat"><div class="k">👤 Diambil pribadi</div><div class="v">' + rp(x.prT) + '</div><div class="s">tidak mengurangi laba</div></div>' +
    '<div class="stat"><div class="k">Sisa laba di usaha</div><div class="v ' + (x.left < 0 ? 'bad' : '') + '">' + rp(x.left) + '</div><div class="s">laba bersih − ambil pribadi</div></div></div>';
  // A. perhitungan laba
  var cats = Object.keys(sm.expCats).filter(function (k) { return k !== 'Komisi' && sm.expCats[k]; }).sort(function (a, b) { return sm.expCats[b] - sm.expCats[a]; });
  h += '<div class="card"><h3 style="margin-top:0">A. Dari penjualan sampai laba bersih</h3><div class="tw"><table>' +
    lbRow('Omzet (penjualan bersih)', sm.omzet, { hint: sm.count + ' nota' + (sm.ret ? ' · sudah dikurangi retur ' + rp(sm.ret) : '') + (sm.arDef || sm.arRec ? ' · tempo dihitung saat dibayar: nota tempo belum dibayar ' + rp(sm.arDef) + ' ditunda, pembayaran piutang masuk ' + rp(sm.arRec) + ' diakui' : '') }) +
    lbRow('− Modal barang yang terjual (HPP)', -sm.hpp) +
    lbRow('= Laba kotor', sm.gp, { tot: 1, hint: 'margin ' + pct(sm.margin) }) +
    lbRow('− Biaya operasional', -sm.opex, { hint: cats.length ? '' : 'tidak ada' }) +
    cats.map(function (k) { return lbRow(esc(k), -sm.expCats[k], { sub: 1 }); }).join('') +
    (sm.commission ? lbRow('− Komisi penjualan', -sm.commission) : '') +
    lbRow('− Barang rusak / hilang / selisih stok', -lossT, { hint: lossT ? '' : 'tidak ada' }) +
    Object.keys(x.loss).filter(function (k) { return Math.abs(x.loss[k]) > 0.5; }).map(function (k) { return lbRow(LB_LOSS[k] + (k === 'opname' && x.loss[k] < 0 ? ' (lebih)' : ''), -x.loss[k], { sub: 1 }); }).join('') +
    (sm.other ? lbRow('+ Pemasukan lain', sm.other, { sign: 1 }) : '') +
    lbRow('− Uang kasir kurang', x.korMin, { color: 1, hint: x.korMin ? 'kekurangan laci/setoran (per shift) · rincian di Laporan → ⚖️ Selisih kasir & stok' : 'tidak ada kekurangan' }) +
    lbRow('= 💰 LABA BERSIH', x.net, { tot: 1 }) + '</table></div>' +
    '<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:#f6f7f9"><div class="mu" style="font-size:13px;margin-bottom:4px"><b>Tidak dihitung laba</b> (hanya dipantau):</div><div class="tw"><table>' +
    lbRow('+ Uang kasir lebih', x.korPlus, { sign: 1, color: 1, hint: x.korPlus ? 'kelebihan laci/setoran: dicatat, tidak menambah laba' : 'tidak ada kelebihan' }) +
    (Math.abs(x.korO) > 0.5 ? lbRow('± Koreksi saldo rekening / kas', x.korO, { sign: 1, color: 1, hint: 'pencocokan saldo dengan mutasi' }) : '') + '</table></div></div></div>';
  // B. pribadi
  h += '<div class="card"><h3 style="margin-top:0">B. Diambil untuk keperluan pribadi owner</h3><p class="mu" style="margin-top:0">Bukan biaya usaha, jadi <b>tidak mengurangi laba bersih</b>. Ini bagian laba (atau modal) yang Anda ambil.</p>' +
    (x.prL.length ? '<div class="tw"><table>' + x.prL.map(function (r) { return lbRow('<span class="mu">' + fdt(r.t) + '</span> ' + esc(r.l), -r.v, { sub: 1 }); }).join('') + lbRow('Uang', -x.prC) + lbRow('Barang (harga modal)', -x.prG) + lbRow('Total diambil pribadi', -x.prT, { tot: 1 }) + '</table></div>' : '<p class="mu">Tidak ada.</p>') +
    '<div class="tw"><table>' + lbRow('Laba bersih', x.net) + lbRow('− Diambil pribadi', -x.prT) + lbRow('= Sisa laba yang tetap di usaha', x.left, { tot: 1, hint: x.net < 0 ? '⚠️ Toko rugi pada periode ini: modal usaha berkurang' + (x.prT ? ', ditambah pengambilan pribadi' : '') : x.left < 0 ? '⚠️ Pengambilan pribadi lebih besar dari laba: modal usaha berkurang' : 'menambah modal usaha' }) + '</table></div></div>';
  // C. uang vs laba
  h += '<div class="card"><h3 style="margin-top:0">C. Memengaruhi uang, tapi bukan laba</h3><p class="mu" style="margin-top:0">Kenapa uang di laci/rekening tidak sama dengan laba: sebagian laba masih berupa stok, piutang, atau dipakai bayar utang.</p><div class="tw"><table>' +
    '<tr><th></th><th class="num">Periode ini</th><th class="num">Posisi sekarang</th></tr>' +
    '<tr><td>📦 Stok barang<div class="mu" style="font-size:12px">dibeli periode ini / terjual (modal)</div></td><td class="num">+' + rp(f.buy) + '<br>−' + rp(sm.hpp) + '</td><td class="num"><b>' + rp(cap.inv) + '</b></td></tr>' +
    '<tr><td>🧾 Piutang pelanggan<div class="mu" style="font-size:12px">belum dibayar dari penjualan periode ini / pelunasan masuk</div></td><td class="num">+' + rp(f.tempo) + '<br>−' + rp(f.arIn) + '</td><td class="num"><b>' + rp(cap.ar) + '</b></td></tr>' +
    '<tr><td>🏭 Utang supplier<div class="mu" style="font-size:12px">utang baru / dibayar</div></td><td class="num">+' + rp(f.apNew) + '<br>−' + rp(f.apPay) + '</td><td class="num"><b class="bad">' + rp(cap.ap) + '</b></td></tr>' +
    (cap.dp ? '<tr><td>💰 Uang muka di supplier</td><td class="num">–</td><td class="num"><b>' + rp(cap.dp) + '</b></td></tr>' : '') +
    (cap.tit ? '<tr><td>💰 Titipan pelanggan<div class="mu" style="font-size:12px">uang sudah diterima, barang belum diambil</div></td><td class="num">–</td><td class="num"><b class="bad">' + rp(cap.tit) + '</b></td></tr>' : '') +
    (cap.loan ? '<tr><td>🤝 Pinjaman</td><td class="num">–</td><td class="num"><b class="bad">' + rp(cap.loan) + '</b></td></tr>' : '') +
    '<tr><td>💵 Uang (kas, laci, rekening, QRIS)' + (cap.transit ? '<div class="mu" style="font-size:12px">termasuk setoran belum diterima ' + rp(cap.transit) + '</div>' : '') + '</td><td class="num">–</td><td class="num"><b>' + rp(cap.cash + cap.pending) + '</b></td></tr>' +
    (Math.abs(x.korO) > 0.5 ? '<tr><td>🔧 Koreksi saldo rekening / kas<div class="mu" style="font-size:12px">pencocokan saldo dengan mutasi · <b>tidak dihitung laba</b></div></td><td class="num"><span class="' + (x.korO < 0 ? 'bad' : 'ok') + '">' + (x.korO > 0 ? '+' : '') + rp(x.korO) + '</span></td><td class="num">–</td></tr>' : '') +
    '<tr style="font-weight:700;border-top:2px solid #ccd"><td>Modal bersih berputar</td><td></td><td class="num">' + rp(cap.total) + '</td></tr></table></div></div>';
  // D. total per hari
  var days = [], end = pr.to, start = pr.to - pr.from <= DAY + 1 ? pr.to - 7 * DAY : Math.max(pr.from, pr.to - 62 * DAY);
  for (var t = start; t < end; t += DAY) days.push(t);
  var rows = days.map(function (t) { var y = lbCalc({ from: t, to: t + DAY }); return { t: t, x: y }; }), T = { gp: 0, opex: 0, loss: 0, kor: 0, net: 0, pr: 0 };
  h += '<div class="card"><h3 style="margin-top:0">D. Laba bersih ditotal' + (pr.to - pr.from <= DAY + 1 ? ' (7 hari terakhir)' : '') + '</h3><div class="tw"><table class="stack"><tr><th>Tanggal</th><th class="num">Laba kotor</th><th class="num">Biaya</th><th class="num">Rusak/hilang</th><th class="num">Kasir kurang</th><th class="num">Laba bersih</th><th class="num">Ambil pribadi</th></tr>' +
    rows.map(function (r) { var y = r.x, ls = sum(Object.keys(y.loss), function (k) { return y.loss[k]; }), kr = y.korMin; T.gp += y.sm.gp; T.opex += y.sm.opex + y.sm.commission; T.loss += ls; T.kor += kr; T.net += y.net; T.pr += y.prT;
      return '<tr><td class="stH">' + fdate(r.t) + '</td><td class="num" data-l="Laba kotor">' + rp(y.sm.gp) + '</td><td class="num" data-l="Biaya">' + rp(-(y.sm.opex + y.sm.commission)) + '</td><td class="num" data-l="Rusak/hilang">' + rp(-ls) + '</td><td class="num" data-l="Kasir kurang"><span class="' + (kr < 0 ? 'bad' : kr > 0 ? 'ok' : '') + '">' + rp(kr) + '</span></td><td class="num" data-l="Laba bersih"><b class="' + (y.net < 0 ? 'bad' : '') + '">' + rp(y.net) + '</b></td><td class="num" data-l="Ambil pribadi">' + rp(y.prT) + '</td></tr>'; }).join('') +
    '<tr style="font-weight:700;border-top:2px solid #ccd"><td class="stH">TOTAL</td><td class="num" data-l="Laba kotor">' + rp(T.gp) + '</td><td class="num" data-l="Biaya">' + rp(-T.opex) + '</td><td class="num" data-l="Rusak/hilang">' + rp(-T.loss) + '</td><td class="num" data-l="Kasir kurang">' + rp(T.kor) + '</td><td class="num" data-l="Laba bersih">' + rp(T.net) + '</td><td class="num" data-l="Ambil pribadi">' + rp(T.pr) + '</td></tr></table></div>';
  var mo = lbCalc(period({ p: 'month' }));
  h += '<div class="grid g3" style="margin-top:10px"><div class="stat"><div class="k">Laba bersih bulan ini</div><div class="v">' + rp(mo.net) + '</div></div><div class="stat"><div class="k">Diambil pribadi bulan ini</div><div class="v">' + rp(mo.prT) + '</div></div><div class="stat"><div class="k">Sisa laba bulan ini</div><div class="v ' + (mo.left < 0 ? 'bad' : '') + '">' + rp(mo.left) + '</div></div></div></div>';
  h += '<div class="row end" style="gap:6px"><button class="btn o" data-act="lbCopy">📋 Salin ringkasan</button><button class="btn g" data-act="lbWa">💬 Kirim ke WhatsApp</button></div>';
  return h;
}
function lbText() {
  var pr = period(Object.assign({ p: 'yesterday' }, CUR.q)), x = lbCalc(pr), sm = x.sm, lossT = sum(Object.keys(x.loss), function (k) { return x.loss[k]; }), mo = lbCalc(period({ p: 'month' }));
  var per = pr.to - pr.from <= DAY + 1 ? fdate(pr.from) : fdate(pr.from) + ' – ' + fdate(pr.to - 1);
  return '💰 *LABA BERSIH* · ' + (S().storeName || '') + '\n' + per + '\n\n' +
    'Omzet: ' + rp(sm.omzet) + ' (' + sm.count + ' nota)\nModal barang terjual: −' + rp(sm.hpp) + '\n*Laba kotor: ' + rp(sm.gp) + '*\n' +
    'Biaya operasional: −' + rp(sm.opex + sm.commission) + '\n' + Object.keys(sm.expCats).filter(function (k) { return k !== 'Komisi' && sm.expCats[k]; }).map(function (k) { return '   • ' + k + ': ' + rp(sm.expCats[k]) + '\n'; }).join('') +
    'Rusak/hilang/selisih stok: −' + rp(lossT) + '\n' + (x.korMin ? 'Uang kasir kurang: −' + rp(-x.korMin) + '\n' : '') + (sm.other ? 'Pemasukan lain: +' + rp(sm.other) + '\n' : '') +
    '*LABA BERSIH: ' + rp(x.net) + '*\n' + ((x.korPlus > 0.5 || Math.abs(x.korO) > 0.5) ? '_Tidak dihitung laba:_ ' + [x.korPlus > 0.5 ? 'uang kasir lebih +' + rp(x.korPlus) : '', Math.abs(x.korO) > 0.5 ? 'koreksi saldo rekening ' + (x.korO > 0 ? '+' : '') + rp(x.korO) : ''].filter(Boolean).join(', ') + '\n' : '') + '\n👤 Diambil pribadi: ' + rp(x.prT) + ' (uang ' + rp(x.prC) + ', barang ' + rp(x.prG) + ')\nSisa laba di usaha: ' + rp(x.left) + '\n\n' +
    'Bulan ini: laba bersih ' + rp(mo.net) + ' · ambil pribadi ' + rp(mo.prT) + ' · sisa ' + rp(mo.left);
}
ACT.lbCopy = function () { var t = lbText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Ringkasan disalin'); }, function () { modal('Salin manual', '<textarea style="width:100%;height:320px">' + esc(t) + '</textarea>'); }); };
ACT.lbWa = function () { window.open(waShare(lbText()), '_blank'); };
// kartu pagi di dashboard: laba bersih kemarin, ditonjolkan saat semua shift sudah tutup dan belum ada shift baru
function lbMorningCard() {
  if (!canCost()) return '';
  var t0 = dayStart(Date.now()), x = lbCalc({ from: t0 - DAY, to: t0 }), open = DB.all('shifts').some(function (s) { return !s.closed && !s.void; }), hot = !open;
  return '<a href="#/reports?tab=laba&p=yesterday" class="card" style="display:block;text-decoration:none;color:inherit;margin-bottom:14px;' + (hot ? 'border:2px solid #1a7f45;background:#f2fbf5' : '') + '"><div class="row"><div style="flex:1"><div class="mu" style="font-size:13px">' + (hot ? '🌅 Laporan pagi · semua shift sudah tutup' : '📊 Kemarin') + '</div><div style="font-size:15px">Laba bersih kemarin <b style="font-size:20px" class="' + (x.net < 0 ? 'bad' : 'ok') + '">' + rp(x.net) + '</b></div><div class="mu" style="font-size:13px">laba kotor ' + rp(x.sm.gp) + ' · biaya ' + rp(x.sm.opex + x.sm.commission) + ' · rusak ' + rp(sum(Object.keys(x.loss), function (k) { return x.loss[k]; })) + ' · kasir kurang ' + rp(-x.korMin) + (x.korPlus ? ' · kasir lebih ' + rp(x.korPlus) + ' (tidak dihitung)' : '') + ' · ambil pribadi ' + rp(x.prT) + '</div></div><span class="btn sm">Lihat rincian →</span></div></a>';
}
