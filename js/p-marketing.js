/* p-marketing.js: promo & kode diskon, kalender konten, biaya iklan, evaluasi kampanye, biaya dapat pelanggan */
page('marketing', {
  title: 'Pemasaran', icon: '📣',
  render: function (q) {
    var t = q.tab || 'promo';
    return tabs('marketing', t, [['promo', 'Promo & kampanye'], ['konten', 'Kalender konten'], ['iklan', 'Biaya iklan & CAC']]) + ({ promo: mkPromo, konten: mkContent, iklan: mkAds }[t] || mkPromo)(q);
  }
});
function promoEval(p) {
  var from = fromDk(p.start) || 0, to = p.end ? fromDk(p.end) + DAY : Infinity;
  var sales = DB.all('sales').filter(function (s) { return s.status !== 'batal' && s.promo && s.promo === p.code; });
  var newCust = sales.filter(function (s) { var c = DB.get('customers', s.custId); return c && c.firstBuy && Math.abs(c.firstBuy - s.date) < 60000; }).length;
  var ads = -sum(DB.all('cash').filter(function (c) { return c.kind === 'biaya' && c.camp === p.id; }), function (c) { return c.amt; });
  var omzet = sum(sales, function (s) { return s.total - s.tax; }), disc = sum(sales, function (s) { return s.promoDisc; }), profit = sum(sales, function (s) { return s.profit; });
  return { sales: sales, n: sales.length, omzet: omzet, disc: disc, profit: profit, ads: ads, newCust: newCust, cac: newCust ? ads / newCust : 0, roas: ads ? omzet / ads : 0, active: p.active !== false && Date.now() >= from && Date.now() < to };
}
function mkPromo() {
  var list = sortBy(DB.all('promos'), function (p) { return p.start || ''; }, true), cost = canCost();
  var h = '<div class="card row"><button class="btn a" data-act="promoEdit">+ Promo / kampanye</button><span class="mu">Kode promo dimasukkan kasir di keranjang. Penjualan, pelanggan baru, dan biaya iklan kampanye dihitung otomatis.</span></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Kampanye / kode</th><th>Diskon</th><th>Periode</th><th class="num">Dipakai</th><th class="num">Omzet</th><th class="num">Total diskon</th><th class="num">Biaya iklan</th><th class="num">Pelanggan baru</th><th class="num">ROAS</th>' + (cost ? '<th class="num">Laba kotor</th>' : '') + '</tr>';
  list.forEach(function (p) {
    var e = promoEval(p);
    h += '<tr class="click" data-act="promoEdit" data-id="' + p.id + '"><td><b>' + esc(p.name || p.code) + '</b><div><span class="tag ' + (e.active ? 'ok' : '') + '">' + esc(p.code) + '</span> ' + esc(p.channel || '') + '</div></td><td>' + (p.type === '%' ? num(p.val) + '%' : rp(p.val)) + (p.min ? '<div class="mu">min ' + rp(p.min) + '</div>' : '') + '</td>' +
      '<td>' + (p.start ? fdate(fromDk(p.start)) : '-') + ' – ' + (p.end ? fdate(fromDk(p.end)) : '…') + '</td><td class="num">' + e.n + '</td><td class="num">' + rp(e.omzet) + '</td><td class="num">' + rp(e.disc) + '</td><td class="num">' + rp(e.ads) + '</td><td class="num">' + e.newCust + '</td>' +
      '<td class="num">' + (e.ads ? num(e.roas, 1) + 'x' : '-') + '</td>' + (cost ? '<td class="num">' + rp(e.profit - e.ads) + '</td>' : '') + '</tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Belum ada promo')) + '</div></div><p class="mu">ROAS = omzet ÷ biaya iklan. Laba kotor di sini sudah dikurangi biaya iklan kampanye.</p>';
}
ACT.promoEdit = function (el) {
  var p = el && el.dataset && el.dataset.id ? DB.get('promos', el.dataset.id) : { type: '%', active: true, start: dk(Date.now()) };
  var h = '<div id="prF"><div class="fr">' + fld('Nama kampanye', inp('name', p.name, 'text', 'placeholder="Promo Ramadhan Kurma"')) + fld('Kode promo', inp('code', p.code, 'text', 'placeholder="RAMADHAN10" style="text-transform:uppercase"')) +
    fld('Jenis diskon', '<select name="type">' + opt([{ v: '%', l: 'Persen (%)' }, { v: 'rp', l: 'Rupiah' }], p.type) + '</select>') + fld('Besar diskon', inp('val', p.val, 'number')) +
    fld('Minimal belanja (Rp)', inp('min', p.min || '', 'number')) + fld('Mulai', inp('start', p.start, 'date')) + fld('Selesai', inp('end', p.end, 'date')) + fld('Kanal utama', '<select name="channel">' + opt(S().channels, p.channel, '-') + '</select>') + '</div>' +
    fld('Catatan', inp('note', p.note)) + '<label class="inl"><input type="checkbox" name="active"' + (p.active !== false ? ' checked' : '') + '> Aktif</label></div><div class="row end"><button class="btn" id="prGo">Simpan</button></div>';
  modal(p.id ? 'Ubah promo' : 'Promo baru', h);
  $('prGo').onclick = function () {
    var d = formData('prF'); d.code = (d.code || '').toUpperCase().replace(/\s/g, ''); d.val = nz(d.val); d.min = nz(d.min);
    if (!d.code) return toast('Isi kode promo', true);
    if (DB.all('promos').some(function (x) { return x.code === d.code && x.id !== p.id; })) return toast('Kode sudah dipakai', true);
    var id = p.id || newId(); if (!p.id) d.used = 0;
    DB.commit([{ t: p.id ? 'upd' : 'set', c: 'promos', id: id, d: d }]).then(function () { closeModal(); toast('Promo tersimpan'); });
  };
};
// promo hanya berlaku dalam periode, aktif, dan memenuhi minimal belanja
(function () {
  var orig = L.calcSale;
  L.calcSale = function (d) {
    if (d.promo) {
      var p = DB.all('promos').filter(function (x) { return x.code === d.promo; })[0], ok = false;
      if (p && p.active !== false) {
        var now = Date.now(), from = fromDk(p.start) || 0, to = p.end ? fromDk(p.end) + DAY : Infinity;
        var sub = sum(d.items || [], function (it) { return nz(it.qty) * nz(it.price) - nz(it.disc); }) - nz(d.disc);
        ok = now >= from && now < to && sub >= nz(p.min);
      }
      if (!ok) d = Object.assign({}, d, { promo: '' });
    }
    return orig(d);
  };
})();

function mkContent(q) {
  var base = q.m ? fromDk(q.m + '-01') : new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime(), d0 = new Date(base);
  var y = d0.getFullYear(), m = d0.getMonth(), first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), pad = (first.getDay() + 6) % 7;
  var items = DB.all('content'), by = groupBy(items, function (c) { return c.day; });
  var prev = (m === 0 ? y - 1 : y) + '-' + p2(m === 0 ? 12 : m), next = new Date(y, m + 1, 1);
  var h = '<div class="card row"><a class="btn o sm" href="' + link('marketing', { tab: 'konten', m: prev }) + '">‹</a><b style="min-width:150px;text-align:center">' + first.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) + '</b>' +
    '<a class="btn o sm" href="' + link('marketing', { tab: 'konten', m: next.getFullYear() + '-' + p2(next.getMonth() + 1) }) + '">›</a><span class="sp"></span><button class="btn a" data-act="ctEdit">+ Konten</button></div>';
  h += '<div class="card" style="overflow-x:auto"><div style="display:grid;grid-template-columns:repeat(7,minmax(100px,1fr));gap:4px;min-width:720px">' + ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (x) { return '<div class="mu" style="text-align:center">' + x + '</div>'; }).join('');
  for (var i = 0; i < pad; i++) h += '<div></div>';
  for (var dd = 1; dd <= days; dd++) {
    var key = y + '-' + p2(m + 1) + '-' + p2(dd), today = key === dk(Date.now());
    h += '<div style="border:1px solid var(--line);border-radius:6px;min-height:84px;padding:4px;' + (today ? 'border-color:var(--amber);' : '') + '"><div class="row"><b style="font-size:12px">' + dd + '</b><span class="sp"></span><button class="icon" style="font-size:13px;padding:0 4px" data-act="ctEdit" data-day="' + key + '">+</button></div>' +
      (by[key] || []).map(function (c) { return '<div data-act="ctEdit" data-id="' + c.id + '" style="cursor:pointer;font-size:12px;background:' + ({ rencana: '#eef1f5', dibuat: '#fdf0d5', tayang: '#dff3e7' }[c.status] || '#eef1f5') + ';border-radius:4px;padding:2px 4px;margin-top:2px">' + esc(c.platform || '') + ': ' + esc(c.title) + '</div>'; }).join('') + '</div>';
  }
  return h + '</div><div class="mu" style="margin-top:8px">Abu-abu = rencana · kuning = sudah dibuat · hijau = sudah tayang</div></div>';
}
ACT.ctEdit = function (el) {
  var c = el.dataset.id ? DB.get('content', el.dataset.id) : { day: el.dataset.day || dk(Date.now()), status: 'rencana', platform: 'Instagram' };
  modal(c.id ? 'Ubah konten' : 'Konten baru', '<div id="ctF"><div class="fr">' + fld('Tanggal', inp('day', c.day, 'date')) + fld('Platform', '<select name="platform">' + opt(['Instagram', 'TikTok', 'WhatsApp Status', 'Facebook', 'Shopee', 'YouTube', 'Lainnya'], c.platform) + '</select>') +
    fld('Status', '<select name="status">' + opt([{ v: 'rencana', l: 'Rencana' }, { v: 'dibuat', l: 'Sudah dibuat' }, { v: 'tayang', l: 'Sudah tayang' }], c.status) + '</select>') + '</div>' + fld('Judul / ide konten', inp('title', c.title)) +
    fld('Naskah / caption / catatan', '<textarea name="notes" rows="4">' + esc(c.notes || '') + '</textarea>') + fld('Kampanye terkait', '<select name="promo">' + opt(DB.all('promos').map(function (p) { return { v: p.id, l: p.name || p.code }; }), c.promo, '-') + '</select>') +
    fld('Link postingan', inp('url', c.url)) + '</div><div class="row end">' + (c.id ? '<button class="btn r" id="ctDel">Hapus</button><span class="sp"></span>' : '') + '<button class="btn" id="ctGo">Simpan</button></div>');
  $('ctGo').onclick = function () { var d = formData('ctF'); if (!d.title) return toast('Isi judul', true); DB.commit([{ t: c.id ? 'upd' : 'set', c: 'content', id: c.id || newId(), d: d }]).then(closeModal); };
  if ($('ctDel')) $('ctDel').onclick = function () { DB.del('content', c.id).then(closeModal); };
};

function mkAds(q) {
  var pr = period(Object.assign({ p: 'month' }, q));
  var ads = sortBy(DB.all('cash').filter(function (c) { return c.kind === 'biaya' && c.cat === 'Iklan' && inPeriod(c.date, pr); }), function (c) { return c.date; }, true);
  var spend = -sum(ads, function (c) { return c.amt; });
  var newC = DB.all('customers').filter(function (c) { return c.firstBuy && inPeriod(c.firstBuy, pr); });
  var sm = L.summary(pr);
  var byCh = {}; sm.sales.forEach(function (s) { byCh[s.channel] = (byCh[s.channel] || 0) + s.total - s.tax; });
  var h = periodBar('marketing', Object.assign({ p: 'month' }, q));
  h += '<div class="grid g4" style="margin-bottom:14px"><div class="stat"><div class="k">Biaya iklan</div><div class="v">' + rp(spend) + '</div></div><div class="stat"><div class="k">Pelanggan baru (tercatat nama)</div><div class="v">' + newC.length + '</div></div>' +
    '<div class="stat"><div class="k">Biaya dapat 1 pelanggan (CAC)</div><div class="v">' + (newC.length ? rp(spend / newC.length) : '-') + '</div></div><div class="stat"><div class="k">Omzet ÷ biaya iklan</div><div class="v">' + (spend ? num(sm.omzet / spend, 1) + 'x' : '-') + '</div></div></div>';
  h += '<div class="grid g2"><div class="card"><h3>Omzet per kanal penjualan</h3>' + sortBy(Object.keys(byCh), function (k) { return -byCh[k]; }).map(function (k) { return '<div style="margin-bottom:8px"><div class="row"><span style="flex:1">' + esc(k) + '</span><b>' + rp(byCh[k]) + '</b></div><div class="hbar"><i style="width:' + (sm.omzet ? byCh[k] / sm.gross * 100 : 0) + '%"></i></div></div>'; }).join('') + '</div>' +
    '<div class="card"><div class="row"><h3 style="flex:1;margin:0">Catatan biaya iklan</h3><button class="btn a sm" data-act="cashNew" data-k="biaya">+ Biaya iklan</button></div><p class="mu">Pilih kategori "Iklan" saat mencatat pengeluaran. Pilih kampanyenya agar masuk evaluasi promo.</p><table>' +
    ads.map(function (c) { var p = DB.get('promos', c.camp); return '<tr><td>' + fdate(c.date) + '</td><td>' + esc(c.note || '') + (p ? ' <span class="tag">' + esc(p.code) + '</span>' : '') + '</td><td class="num">' + rp(-c.amt) + '</td></tr>'; }).join('') + '</table>' + (ads.length ? '' : '<p class="mu">Belum ada.</p>') + '</div></div>';
  return h;
}
