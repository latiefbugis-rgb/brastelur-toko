/* p-umur.js: umur stok — peringatan barang yang terlalu lama di toko (kualitas & perputaran modal).
   Umur dihitung dari tanggal barang masuk (lot/kiriman), terutama dari Pembelian supplier. */
var AGE_DEFAULT = { 'Telur': 14, 'Beras': 60, 'Kurma': 90, 'Sembako': 90 };
var AGE_FALLBACK = 60;
function ageOfCat(cat) { var m = S().ageDays || {}; return nz(m[cat]) || AGE_DEFAULT[cat] || AGE_FALLBACK; }
function idealAge(p) { return nz(p.maxAge) || ageOfCat(p.cat); }

// Ringkasan umur stok per produk. warnPct: mulai "mendekati" saat umur ≥ 75% dari ideal.
function stockAges() {
  var now = Date.now(), byP = {};
  DB.all('batches').forEach(function (b) { if (nz(b.rem) > 1e-9) (byP[b.pid] = byP[b.pid] || []).push(b); });
  var ps = L.productSales(period({ p: '30d' })), sold = {}; ps.forEach(function (x) { sold[x.pid] = x.qty; });
  var out = [];
  DB.all('products').forEach(function (p) {
    if (p.active === false || nz(p.stock) <= 0) return;
    var lots = sortBy(byP[p.id] || [], function (b) { return b.date; }); if (!lots.length) return;
    var ideal = idealAge(p), r = { p: p, ideal: ideal, oldest: 0, over: 0, near: 0, overVal: 0, val: 0, lots: [] };
    // sisa stok = kiriman paling baru (FIFO); bagi stok tercatat dari kiriman terbaru ke terlama
    var left = Math.max(0, nz(p.stock)), alloc = {};
    for (var i = lots.length - 1; i >= 0; i--) { var t = Math.min(nz(lots[i].rem), left); alloc[i] = t; left -= t; }
    lots.forEach(function (b, i) {
      var rem = alloc[i]; if (rem <= 1e-9) return;
      var age = Math.floor((now - b.date) / DAY);
      r.val += rem * nz(b.cost);
      if (age > r.oldest) r.oldest = age;
      if (age > ideal) { r.over += rem; r.overVal += rem * nz(b.cost); }
      else if (age >= ideal * 0.75) r.near += rem;
      r.lots.push({ date: b.date, age: age, rem: rem, cost: nz(b.cost), src: b.src, refNo: b.refNo || '' });
    });
    if (!r.lots.length) return;
    r.perDay = nz(sold[p.id]) / 30;
    r.clearDays = r.perDay > 0 ? Math.max(0, nz(p.stock)) / r.perDay : Infinity; // stok sekarang habis dalam … hari
    // perkiraan: barang paling baru baru habis setelah clearDays → umurnya saat itu
    var newest = lots[lots.length - 1], newestAge = Math.floor((now - newest.date) / DAY);
    r.slow = newestAge + r.clearDays > ideal; // perputaran terlalu lambat untuk umur idealnya
    r.level = r.over > 0 ? 'lama' : r.near > 0 ? 'dekat' : r.slow ? 'lambat' : 'ok';
    if (r.level !== 'ok') out.push(r);
  });
  var rank = { lama: 0, dekat: 1, lambat: 2 };
  return out.sort(function (a, b) { return rank[a.level] - rank[b.level] || (b.oldest / b.ideal) - (a.oldest / a.ideal); });
}

function ageBadgeCount() { return stockAges().filter(function (r) { return r.level === 'lama'; }).length; }

function invAge(q) {
  var list = stockAges(), cost = canCost(), boss = isBoss();
  var lama = list.filter(function (r) { return r.level === 'lama'; }), dekat = list.filter(function (r) { return r.level === 'dekat'; }), lambat = list.filter(function (r) { return r.level === 'lambat'; });
  var h = '<div class="grid g3" style="margin-bottom:14px">' +
    '<div class="stat"><div class="k">⛔ Melewati umur ideal</div><div class="v ' + (lama.length ? 'bad' : '') + '">' + lama.length + ' produk</div>' + (cost ? '<div class="s">modal tertahan ' + rp(sum(lama, function (r) { return r.overVal; })) + '</div>' : '') + '</div>' +
    '<div class="stat"><div class="k">⚠ Mendekati umur ideal</div><div class="v">' + dekat.length + ' produk</div><div class="s">umur ≥ 75% dari ideal</div></div>' +
    '<div class="stat"><div class="k">🐢 Perputaran lambat</div><div class="v">' + lambat.length + ' produk</div><div class="s">diperkirakan habis setelah lewat umur ideal</div></div></div>';
  if (!list.length) h += '<div class="card">' + empty('Semua stok masih dalam umur ideal dan berputar dengan baik.') + '</div>';
  else {
    h += '<div class="card"><h3>Barang yang perlu diperhatikan</h3><div class="tw"><table><tr><th>Produk</th><th>Status</th><th class="num">Umur tertua</th><th class="num">Ideal</th><th class="num">Stok lewat umur</th>' + (cost ? '<th class="num">Modal tertahan</th>' : '') + '<th class="num">Laku / hari</th><th class="num">Stok habis dalam</th><th>Saran</th></tr>';
    list.forEach(function (r) {
      var p = r.p, st = { lama: '<span class="bad">⛔ Lewat umur</span>', dekat: '<span style="color:#b45309">⚠ Mendekati</span>', lambat: '🐢 Lambat' }[r.level];
      var tip = r.level === 'lama' ? 'Cek kualitas & jual lebih dulu; beri potongan harga bila perlu' + (r.perDay ? '' : '; belum laku 30 hari terakhir') :
        r.level === 'dekat' ? 'Letakkan di depan / tawarkan lebih dulu' : 'Kurangi jumlah pembelian berikutnya';
      h += '<tr><td><a href="#" data-act="ageLots" data-id="' + p.id + '"><b>' + esc(p.name) + '</b></a><div class="mu" style="font-size:12px">' + esc(p.cat || '') + ' · stok ' + esc(fmtQty(p, p.stock)) + '</div></td><td>' + st + '</td>' +
        '<td class="num ' + (r.level === 'lama' ? 'bad' : '') + '">' + r.oldest + ' hari</td><td class="num">' + r.ideal + ' hari</td>' +
        '<td class="num">' + (r.over ? esc(fmtQty(p, r2(r.over))) : '-') + '</td>' + (cost ? '<td class="num">' + (r.overVal ? rp(r.overVal) : '-') + '</td>' : '') +
        '<td class="num">' + (r.perDay ? esc(fmtQty(p, r2(r.perDay))) : '<span class="bad">tidak laku</span>') + '</td>' +
        '<td class="num">' + (isFinite(r.clearDays) ? num(r.clearDays, 0) + ' hari' : '—') + '</td><td style="font-size:12px">' + tip + '</td></tr>';
    });
    h += '</table></div><p class="mu" style="margin-top:8px">Ketuk nama produk untuk melihat umur tiap kiriman. Umur dihitung dari tanggal barang masuk (Pembelian / Barang masuk / stok awal). Stok dianggap terjual dari kiriman paling lama lebih dulu (FIFO), jadi sebaiknya barang lama juga dijual lebih dulu secara fisik.</p></div>';
  }
  if (boss) {
    var cats = S().categories || [], m = S().ageDays || {};
    h += '<div class="card"><h3>Umur ideal per kategori</h3><p class="mu">Berapa hari barang boleh berada di toko sebelum dianggap terlalu lama. Bisa diatur berbeda per produk di formulir produk (kolom <b>Umur ideal stok</b>).</p><div class="grid g3" id="agF">' +
      cats.map(function (c) { return fld(esc(c) + ' (hari)', '<input type="number" min="1" step="1" data-c="' + esc(c) + '" value="' + (nz(m[c]) || AGE_DEFAULT[c] || AGE_FALLBACK) + '">'); }).join('') +
      '</div><div class="row end"><button class="btn" data-act="ageSave">Simpan umur ideal</button></div></div>';
  }
  return h;
}
ACT.ageSave = function () {
  var m = {}; document.querySelectorAll('#agF input').forEach(function (i) { var v = Math.round(nz(i.value)); if (v > 0) m[i.dataset.c] = v; });
  saveSettings({ ageDays: m }, 'Umur ideal disimpan');
};
ACT.ageLots = function (el) {
  var r = stockAges().filter(function (x) { return x.p.id === el.dataset.id; })[0]; if (!r) return;
  var p = r.p, cost = canCost(), srcN = { beli: 'Pembelian', awal: 'Stok awal', kemas: 'Kemas ulang', opname: 'Stock opname', kembali: 'Retur / batal' };
  modal('Umur stok ' + esc(p.name), '<p>Umur ideal: <b>' + r.ideal + ' hari</b>' + (p.maxAge ? ' (khusus produk ini)' : ' (kategori ' + esc(p.cat || '-') + ')') + '</p><div class="tw"><table><tr><th>Masuk</th><th>Dari</th><th class="num">Umur</th><th class="num">Sisa</th>' + (cost ? '<th class="num">Modal / ' + esc(p.units[0].n) + '</th>' : '') + '</tr>' +
    r.lots.map(function (l) { return '<tr><td>' + fdate(l.date) + '</td><td>' + esc(srcN[l.src] || l.src || '-') + (l.refNo ? ' <span class="mu">' + esc(l.refNo) + '</span>' : '') + '</td><td class="num ' + (l.age > r.ideal ? 'bad' : '') + '">' + l.age + ' hari</td><td class="num">' + esc(fmtQty(p, r2(l.rem))) + '</td>' + (cost ? '<td class="num">' + rp(l.cost) + '</td>' : '') + '</tr>'; }).join('') +
    '</table></div><p class="mu">Kalau barang lama sebenarnya sudah habis/rusak, catat lewat <b>Lapor rusak</b> atau <b>Stock opname</b> supaya umur stok kembali benar.</p>');
};
