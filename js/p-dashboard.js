/* p-dashboard.js: dashboard utama */
page('dashboard', {
  title: 'Dashboard', icon: '🏠',
  top: function () { return can('pos') ? '<a class="btn a" href="#/pos">🧾 Buka kasir</a>' : ''; },
  render: function () {
    var cost = canCost(), now = Date.now(), t0 = dayStart(now);
    var today = L.summary({ from: t0, to: t0 + DAY }), yest = L.summary({ from: t0 - DAY, to: t0 }), month = L.summary(period({ p: 'month' }));
    function delta(a, b) { if (!b) return ''; var d = (a - b) / Math.abs(b); return '<span class="' + (d >= 0 ? 'ok' : 'bad') + '">' + (d >= 0 ? '▲' : '▼') + ' ' + pct(Math.abs(d)) + '</span> vs kemarin'; }
    var h = lbMorningCard() + '<div class="grid g4" style="margin-bottom:14px">' +
      '<div class="stat"><div class="k">Omzet hari ini</div><div class="v">' + rp(today.omzet) + '</div><div class="s">' + delta(today.omzet, yest.omzet) + '</div></div>' +
      '<div class="stat"><div class="k">Transaksi hari ini</div><div class="v">' + today.count + '</div><div class="s">rata-rata ' + rp(today.avg) + '</div></div>' +
      (cost ? '<div class="stat"><div class="k">Laba kotor hari ini</div><div class="v">' + rp(today.gp) + '</div><div class="s">margin ' + pct(today.margin) + '</div></div>' +
        '<div class="stat"><div class="k">Omzet bulan ini</div><div class="v">' + rp(month.omzet) + '</div><div class="s">laba bersih ' + rp(month.net) + '</div></div>' :
        '<div class="stat"><div class="k">Omzet bulan ini</div><div class="v">' + rp(month.omzet) + '</div></div><div class="stat"><div class="k">Stok hampir habis</div><div class="v">' + lowStock().length + '</div></div>') + '</div>';

    // peringatan
    var al = [], low = lowStock(), s = S();
    if (low.length) al.push('<div class="alert bad">📦 <b>' + low.length + ' produk</b> di bawah stok minimum: ' + low.slice(0, 5).map(function (p) { return esc(p.name) + ' (' + esc(fmtQty(p, p.stock)) + ')'; }).join(', ') + (low.length > 5 ? ', …' : '') + ' · <a href="' + link('inventory', { tab: 'alert' }) + '">lihat</a></div>');
    if (can('inventory')) { var ag = stockAges(), agL = ag.filter(function (r) { return r.level === 'lama'; }), agD = ag.filter(function (r) { return r.level === 'dekat'; });
      if (agL.length) al.push('<div class="alert bad">⏳ <b>' + agL.length + ' produk</b> melewati umur ideal: ' + agL.slice(0, 4).map(function (r) { return esc(r.p.name) + ' (' + r.oldest + '/' + r.ideal + ' hari)'; }).join(', ') + (agL.length > 4 ? ', …' : '') + (canCost() ? ' · modal tertahan ' + rp(sum(agL, function (r) { return r.overVal; })) : '') + ' · <a href="' + link('inventory', { tab: 'umur' }) + '">lihat</a></div>');
      else if (agD.length) al.push('<div class="alert">⏳ <b>' + agD.length + ' produk</b> mendekati umur ideal: ' + agD.slice(0, 4).map(function (r) { return esc(r.p.name); }).join(', ') + ' · <a href="' + link('inventory', { tab: 'umur' }) + '">lihat</a></div>'); }
    var ap = L.payables().filter(function (p) { return p.dueDate <= now + s.dueWarnDays * DAY; });
    if (ap.length && (can('purchases') || can('finance'))) al.push('<div class="alert">🚚 Utang supplier jatuh tempo ≤ ' + s.dueWarnDays + ' hari: <b>' + rp(sum(ap, function (p) { return p.due; })) + '</b> (' + ap.length + ' tagihan) · <a href="' + link('purchases', { tab: 'utang' }) + '">bayar</a></div>');
    var lo = L.loans().filter(function (l) { return l.dueDate && l.dueDate <= now + s.dueWarnDays * DAY; });
    if (isBoss() && typeof depPending === 'function' && depPending().length) { var dp = depPending(); al.push('<div class="alert">💵 <b>' + dp.length + ' setoran kasir</b> belum diterima owner: ' + rp(sum(dp, function (s) { return s.big; })) + ' · <a href="' + link('pos', { tab: 'laci' }) + '">Terima</a></div>'); }
    if (isBoss() && typeof atmPending === 'function' && atmPending().length) { var atp = atmPending(); al.push('<div class="alert">🏧 <b>' + atp.length + ' setor tunai</b> dari petugas menunggu konfirmasi: <b>' + rp(sum(atp, function (c) { return c.amt; })) + '</b> · <a href="#/setor">cek & konfirmasi →</a></div>'); }
    if (lo.length && can('finance')) al.push('<div class="alert">🤝 Pinjaman toko jatuh tempo ≤ ' + s.dueWarnDays + ' hari: <b>' + rp(sum(lo, function (l) { return l.rest; })) + '</b> (' + lo.map(function (l) { return esc(l.lender); }).join(', ') + ') · <a href="' + link('finance', { tab: 'pinjaman' }) + '">bayar</a></div>');
    var bad = DB.all('moves').filter(function (m) { return m.date >= t0 && (m.type === 'rusak' || m.type === 'kedaluwarsa' || m.type === 'hilang'); });
    if (bad.length && isBoss()) al.push('<div class="alert bad">⚠️ Laporan barang rusak/hilang hari ini: ' + bad.slice(0, 5).map(function (m) { var p = prod(m.pid); return '<b>' + esc(p ? p.name : m.pid) + '</b> ' + esc(fmtQty(p, -m.qty)) + ' (' + esc(MOVE_TYPES[m.type]) + ', ' + esc((m.by || '').split('@')[0]) + (m.note ? ': ' + esc(m.note) : '') + ')' + (m.photo ? ' <a href="#" data-act="movePhoto" data-id="' + m.id + '">📷</a>' : /rusak|kedaluwarsa/.test(m.type) ? ' <b>tanpa foto</b>' : ''); }).join('; ') + (cost ? ' · kerugian ' + rp(sum(bad, function (m) { return -m.qty * m.cost; })) : '') + ' · <a href="' + link('inventory', { tab: 'moves', p: 'today' }) + '">lihat</a></div>');
    var unv = DB.all('purchases').filter(function (p) { return p.status === 'diterima' && p.verified === false; });
    if (unv.length && isBoss()) al.push('<div class="alert">📥 <b>' + unv.length + ' barang masuk</b> diinput karyawan belum dicek: ' + unv.slice(0, 3).map(function (p) { return esc(p.supName) + ' ' + rp(p.total); }).join(', ') + ' · <a href="' + link('purchases', { tab: 'list', unv: 1 }) + '">cek</a></div>');
    var kb = DB.all('kasbon').filter(function (k) { return k.status === 'menunggu'; });
    if (kb.length && can('kasbon') && isBoss()) al.push('<div class="alert">💵 <b>' + kb.length + ' permohonan kasbon</b> menunggu: ' + kb.map(function (k) { return esc(k.empName) + ' ' + rp(k.amt); }).join(', ') + ' · <a href="#/kasbon">proses</a></div>');
    var tchk = DB.all('tasks').filter(function (t) { var st = taskStamp(t, dk(now)); return st && !(st.review && st.review.ok); }).length;
    if (tchk && can('control')) al.push('<div class="alert ok">🧭 <b>' + tchk + ' tugas</b> sudah dikerjakan karyawan, menunggu dicek · <a href="#/control">kontrol</a></div>');
    var pend = accs().filter(function (a) { return isPending(a) && a.balance > 0; });
    if (pend.length && can('finance')) al.push('<div class="alert">⏱ Dana QRIS belum cair: <b>' + rp(sum(pend, function (a) { return a.balance; })) + '</b>. Belum dihitung sebagai saldo bank. Setelah dana masuk rekening · <a href="' + link('finance', { tab: 'akun' }) + '">catat pencairan</a></div>');
    var ar = L.receivables().filter(function (x) { return x.dueDate && x.dueDate < now; });
    if (ar.length) al.push('<div class="alert">💳 Piutang pelanggan lewat jatuh tempo: <b>' + rp(sum(ar, function (x) { return x.due; })) + '</b> (' + ar.length + ') · <a href="' + link('pos', { tab: 'piutang' }) + '">tagih</a></div>');
    var ship = DB.all('sales').filter(function (x) { return x.status !== 'batal' && x.ship && x.ship.status && x.ship.status !== 'selesai'; });
    if (ship.length) al.push('<div class="alert">📮 <b>' + ship.length + ' pesanan</b> belum selesai dikemas/dikirim · <a href="' + link('ops', { tab: 'kirim' }) + '">proses</a></div>');
    var rep = can('customers') ? repeatDue().length : 0;
    if (rep) al.push('<div class="alert ok">🔁 <b>' + rep + ' pelanggan</b> waktunya diingatkan belanja lagi · <a href="' + link('customers', { tab: 'repeat' }) + '">kirim WA</a></div>');
    var cl = s.checklists, dd = dk(now), hr = new Date().getHours(), miss = [];
    if (cl.buka && (!checkDoc('buka', dd) || checkDoc('buka', dd).count < cl.buka.length)) miss.push('pembukaan');
    if (hr >= 17 && cl.tutup && (!checkDoc('tutup', dd) || checkDoc('tutup', dd).count < cl.tutup.length)) miss.push('penutupan');
    if (miss.length && can('ops')) al.push('<div class="alert">✅ Checklist ' + miss.join(' & ') + ' hari ini belum lengkap · <a href="' + link('ops', { tab: 'check' }) + '">isi</a></div>');
    var lim = now + s.expWarnDays * DAY, exp = DB.all('batches').filter(function (b) { var t = fromDk(b.exp); return b.rem > 0 && t && t <= lim; }).length;
    if (exp) al.push('<div class="alert">⏳ ' + exp + ' lot barang mendekati kedaluwarsa · <a href="' + link('inventory', { tab: 'alert' }) + '">cek</a></div>');
    if (!accs().length && ME.role === 'owner') al.push('<div class="alert bad">Belum ada akun kas/rekening. <a href="' + link('finance', { tab: 'akun' }) + '">Buat sekarang</a> (misal: Laci Kasir, BCA, QRIS).</div>');
    h += al.length ? '<div class="card"><h3>Perlu perhatian</h3>' + al.join('') + '</div>' : '<div class="alert ok">Semua aman. Tidak ada peringatan.</div>';

    // grafik 14 hari
    var rows = [];
    for (var i = 13; i >= 0; i--) {
      var a = t0 - i * DAY, sm = sum(DB.all('sales').filter(function (x) { return x.status !== 'batal' && x.date >= a && x.date < a + DAY; }), function (x) { return x.total - x.tax; });
      rows.push({ l: fdate(a).slice(0, 5), v: sm, hi: i === 0 });
    }
    h += '<div class="grid g2"><div class="card"><h3>Omzet 14 hari terakhir</h3>' + bars(rows) + '</div>';
    var top = sortBy(L.productSales(period({ p: 'month' })), function (x) { return -x.omzet; }).slice(0, 6), mx = top.length ? top[0].omzet : 1;
    h += '<div class="card"><h3>Produk terlaris bulan ini</h3>' + (top.length ? top.map(function (x) { var p = prod(x.pid); return '<div style="margin-bottom:8px"><div class="row"><span style="flex:1">' + esc(x.name) + ' <span class="mu">' + esc(fmtQty(p, x.qty)) + '</span></span><b>' + rp(x.omzet) + '</b></div><div class="hbar"><i style="width:' + (x.omzet / mx * 100) + '%"></i></div></div>'; }).join('') : '<p class="mu">Belum ada penjualan.</p>') + '</div></div>';

    if (can('finance') || ME.role === 'owner') {
      var cap = L.capital();
      h += '<div class="grid g2"><div class="card"><h3>Saldo kas & rekening</h3><table>' + liquidAccs().map(function (a) { return '<tr><td>' + esc(a.name) + '</td><td class="num ' + (a.balance < 0 ? 'bad' : '') + '">' + rp(a.balance) + '</td></tr>'; }).join('') +
        '<tr><td><b>Total siap pakai</b></td><td class="num"><b>' + rp(cap.cash) + '</b></td></tr>' + accs().filter(isPending).map(function (a) { return '<tr><td class="mu">' + esc(a.name) + '</td><td class="num mu">' + rp(a.balance) + '</td></tr>'; }).join('') + '</table></div>';
      if (cost) h += '<div class="card"><h3>Modal berputar</h3><table><tr><td>Uang</td><td class="num">' + rp(cap.cash) + '</td></tr><tr><td>Persediaan</td><td class="num">' + rp(cap.inv) + '</td></tr><tr><td>Piutang</td><td class="num">' + rp(cap.ar) + '</td></tr><tr><td>Utang</td><td class="num bad">-' + rp(cap.ap + cap.comm) + '</td></tr><tr><td><b>Modal bersih</b></td><td class="num"><b>' + rp(cap.total) + '</b></td></tr></table></div>';
      h += '</div>';
    }
    var tasks = DB.all('tasks').filter(function (t) { return !taskIsDone(t, dk(now)); });
    if (tasks.length && can('team')) h += '<div class="card"><h3>Tugas belum selesai (' + tasks.length + ')</h3>' + tasks.slice(0, 5).map(function (t) { var e = DB.get('employees', t.emp); return '<div class="row"><span style="flex:1">' + esc(t.title) + '</span><span class="mu">' + esc(e ? e.name : 'Semua') + (t.due ? ' · ' + fdate(fromDk(t.due)) : '') + '</span></div>'; }).join('') + '</div>';
    return h;
  }
});
