/* p-customers.js: pelanggan (CRM), kebiasaan belanja, pengingat beli ulang, reseller & dropship */
function custSales(id) { return sortBy(DB.all('sales').filter(function (s) { return s.status !== 'batal' && (s.custId === id); }), function (s) { return s.date; }, true); }
function custInterval(c) { // rata-rata jarak hari antar pembelian
  if (nz(c.txCount) >= 2 && c.firstBuy && c.lastBuy && c.lastBuy > c.firstBuy) return Math.max(1, Math.round((c.lastBuy - c.firstBuy) / DAY / (c.txCount - 1)));
  return S().repeatDays;
}
function repeatDue() {
  var now = Date.now();
  return DB.all('customers').filter(function (c) { return c.lastBuy && c.cat !== 'Dropshipper'; }).map(function (c) {
    var iv = custInterval(c), since = daysBetween(c.lastBuy, now); return { c: c, iv: iv, since: since, late: since - iv };
  }).filter(function (x) { return x.late >= 0; }).sort(function (a, b) { return b.c.spent - a.c.spent; });
}
page('customers', {
  title: 'Pelanggan', icon: '👥',
  top: function () { return '<button class="btn a" data-act="custEdit">+ Pelanggan</button>'; },
  render: function (q) {
    var t = q.tab || 'list';
    var h = tabs('customers', t, [['list', 'Daftar pelanggan'], ['repeat', 'Pengingat beli ulang (' + repeatDue().length + ')'], ['top', 'Pelanggan terbaik']]);
    return h + ({ list: custList, repeat: custRepeat, top: custTop }[t] || custList)(q);
  }
});
function custList(q) {
  var s = (q.s || '').toLowerCase(), list = sortBy(DB.all('customers').filter(function (c) { return (!q.cat || c.cat === q.cat) && (!s || (c.name + ' ' + (c.wa || '') + ' ' + (c.addr || '')).toLowerCase().indexOf(s) >= 0); }), function (c) { return c.name.toLowerCase(); });
  var h = '<div class="card row"><input placeholder="Cari nama / WA / alamat" value="' + esc(q.s || '') + '" data-enter="custFind" style="flex:1"><select data-ch="custCat" style="width:auto">' + opt(S().custCats, q.cat, 'Semua kategori') + '</select><button class="btn o" data-act="custCSV">⬇ CSV</button></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Nama</th><th>Kategori</th><th>WhatsApp</th><th class="num">Total belanja</th><th class="num">Transaksi</th><th>Terakhir beli</th><th class="num">Poin</th><th class="num">Piutang</th></tr>';
  list.forEach(function (c) {
    h += '<tr class="click" data-act="custView" data-id="' + c.id + '"><td><b>' + esc(c.name) + '</b><div class="mu">' + esc(c.addr || '') + '</div></td><td><span class="tag">' + esc(c.cat || '') + '</span>' + (c.level ? ' <span class="tag warn">' + esc(c.level) + '</span>' : '') + '</td><td>' + esc(c.wa || '') + '</td>' +
      '<td class="num">' + rp(c.spent) + '</td><td class="num">' + num(c.txCount) + '</td><td>' + (c.lastBuy ? fdate(c.lastBuy) : '-') + '</td><td class="num">' + num(c.points) + '</td><td class="num ' + (nz(c.due) > 0 ? 'warn' : '') + '">' + (nz(c.due) > 0 ? rp(c.due) : '-') + '</td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Belum ada pelanggan')) + '</div></div><div class="mu">' + list.length + ' pelanggan</div>';
}
ACT.custFind = function (el) { go(link('customers', Object.assign({}, CUR.q, { s: el.value }))); };
ACT.custCat = function (el) { go(link('customers', Object.assign({}, CUR.q, { cat: el.value }))); };
ACT.custCSV = function () {
  var rows = [['Nama', 'WhatsApp', 'Alamat', 'Kategori', 'Level', 'Total belanja', 'Transaksi', 'Pertama beli', 'Terakhir beli', 'Poin', 'Piutang', 'Catatan']];
  DB.all('customers').forEach(function (c) { rows.push([c.name, c.wa, c.addr, c.cat, c.level, c.spent, c.txCount, c.firstBuy ? fdate(c.firstBuy) : '', c.lastBuy ? fdate(c.lastBuy) : '', c.points, c.due, c.notes]); });
  downloadFile('pelanggan-' + dk(Date.now()) + '.csv', toCSV(rows), 'text/csv');
};
function custRepeat() {
  var list = repeatDue();
  var h = '<div class="card"><p class="mu">Pelanggan yang biasanya sudah belanja lagi pada saat ini (berdasarkan rata-rata jarak pembeliannya, atau ' + S().repeatDays + ' hari untuk yang baru sekali beli). Kirim pengingat lewat WhatsApp.</p></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Pelanggan</th><th>Biasanya beli tiap</th><th>Terakhir beli</th><th>Sering beli</th><th></th></tr>';
  list.forEach(function (x) {
    var fav = custFav(x.c.id).slice(0, 2).map(function (f) { return f.name; }).join(', ');
    var msg = 'Assalamualaikum ' + x.c.name + ' 🙏 Stok ' + (fav || 'produk') + ' di ' + S().storeName + ' sudah siap. Mau dipesankan seperti biasa?';
    h += '<tr><td><b>' + esc(x.c.name) + '</b><div class="mu">' + esc(x.c.cat || '') + '</div></td><td>' + x.iv + ' hari</td><td class="' + (x.late > 7 ? 'bad' : 'warn') + '">' + fdate(x.c.lastBuy) + ' (' + x.since + ' hr lalu)</td><td>' + esc(fav || '-') + '</td>' +
      '<td>' + (x.c.wa ? '<a class="btn g sm" target="_blank" rel="noopener" href="' + esc(waLink(x.c.wa, msg)) + '">WhatsApp</a>' : '<span class="mu">tanpa WA</span>') + '</td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Tidak ada yang perlu diingatkan')) + '</div></div>';
}
function custTop(q) {
  var pr = period(Object.assign({ p: '30d' }, q)), m = {};
  DB.all('sales').forEach(function (s) { if (s.status === 'batal' || !s.custId || !inPeriod(s.date, pr)) return; var o = m[s.custId] || (m[s.custId] = { tx: 0, total: 0, profit: 0 }); o.tx++; o.total += s.total - nz(s.returned); o.profit += s.profit; });
  var list = sortBy(Object.keys(m), function (k) { return -m[k].total; }), cost = canCost();
  var h = periodBar('customers', Object.assign({ p: '30d' }, q)) + '<div class="card flat"><div class="tw"><table><tr><th>#</th><th>Pelanggan</th><th>Kategori</th><th class="num">Transaksi</th><th class="num">Belanja</th><th class="num">Rata-rata</th>' + (cost ? '<th class="num">Laba kotor</th>' : '') + '</tr>';
  list.forEach(function (k, i) { var c = DB.get('customers', k) || { name: '?' }, o = m[k]; h += '<tr class="click" data-act="custView" data-id="' + k + '"><td>' + (i + 1) + '</td><td>' + esc(c.name) + '</td><td>' + esc(c.cat || '') + '</td><td class="num">' + o.tx + '</td><td class="num">' + rp(o.total) + '</td><td class="num">' + rp(o.total / o.tx) + '</td>' + (cost ? '<td class="num">' + rp(o.profit) + '</td>' : '') + '</tr>'; });
  return h + '</table>' + (list.length ? '' : empty('Belum ada transaksi pelanggan bernama')) + '</div></div>';
}
function custFav(id) {
  var m = {};
  custSales(id).forEach(function (s) { s.items.forEach(function (it) { var o = m[it.pid] || (m[it.pid] = { pid: it.pid, name: it.name, qty: 0, n: 0, sub: 0 }); o.qty += it.base; o.n++; o.sub += it.sub; }); });
  return sortBy(Object.keys(m).map(function (k) { return m[k]; }), function (o) { return -o.n; });
}
ACT.custView = function (el) {
  var c = DB.get('customers', el.dataset.id), sales = custSales(c.id), fav = custFav(c.id);
  var days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], dc = {}, ch = {}, pm = {};
  sales.forEach(function (s) { var d = days[new Date(s.date).getDay()]; dc[d] = (dc[d] || 0) + 1; ch[s.channel] = (ch[s.channel] || 0) + 1; (s.pays || []).forEach(function (p) { pm[p.m] = (pm[p.m] || 0) + 1; }); });
  function top(o) { return sortBy(Object.keys(o), function (k) { return -o[k]; }).slice(0, 2).join(', ') || '-'; }
  var months = c.firstBuy ? Math.max(1, (Date.now() - c.firstBuy) / (30 * DAY)) : 1;
  var h = '<div class="row"><div style="flex:1"><b style="font-size:17px">' + esc(c.name) + '</b> <span class="tag">' + esc(c.cat || '') + '</span>' + (c.level ? ' <span class="tag warn">' + esc(c.level) + '</span>' : '') +
    '<div class="mu">' + esc(c.wa || '') + ' · ' + esc(c.addr || '') + '</div></div>' + (c.wa ? '<a class="btn o sm" target="_blank" rel="noopener" href="' + esc(waLink(c.wa)) + '">WhatsApp</a>' : '') + (L.receivables().some(function (x) { return x.custId === c.id; }) ? arWaBtn(c.id, 'Tagih utang via WA') + '<button class="btn o sm" data-act="arStmt" data-id="' + c.id + '">📄 Laporan piutang</button><button class="btn sm" data-act="arPayAll" data-id="' + c.id + '">💰 Terima bayar</button>' : '') + '<button class="btn o sm" data-act="custEdit" data-id="' + c.id + '">Ubah</button></div>';
  h += '<div class="grid g4" style="margin:12px 0"><div class="stat"><div class="k">Total belanja</div><div class="v">' + rp(c.spent) + '</div></div><div class="stat"><div class="k">Transaksi</div><div class="v">' + num(c.txCount) + '</div><div class="s">' + num(nz(c.txCount) / months, 1) + ' kali/bulan</div></div>' +
    '<div class="stat"><div class="k">Rata-rata belanja</div><div class="v">' + rp(nz(c.spent) / Math.max(1, nz(c.txCount))) + '</div></div><div class="stat"><div class="k">Poin</div><div class="v">' + num(c.points) + '</div>' + (nz(c.due) > 0 ? '<div class="s warn">Piutang ' + rp(c.due) + '</div>' : '') + '</div></div>';
  h += '<div class="grid g2"><div><h3>Kebiasaan belanja</h3><table><tr><td>Biasanya belanja tiap</td><td>' + custInterval(c) + ' hari</td></tr><tr><td>Hari favorit</td><td>' + esc(top(dc)) + '</td></tr><tr><td>Lewat</td><td>' + esc(top(ch)) + '</td></tr><tr><td>Metode bayar</td><td>' + esc(top(pm)) + '</td></tr>' +
    '<tr><td>Pertama beli</td><td>' + fdate(c.firstBuy) + '</td></tr><tr><td>Terakhir beli</td><td>' + fdate(c.lastBuy) + '</td></tr></table>' + (c.notes ? '<p><b>Catatan preferensi:</b> ' + esc(c.notes) + '</p>' : '') + '</div>' +
    '<div><h3>Produk yang sering dibeli</h3><table>' + fav.slice(0, 8).map(function (f) { var p = prod(f.pid); return '<tr><td>' + esc(f.name) + '</td><td class="num">' + f.n + 'x</td><td class="num">' + esc(fmtQty(p, f.qty)) + '</td></tr>'; }).join('') + '</table>' + (fav.length ? '' : '<p class="mu">Belum ada.</p>') + '</div></div>';
  if (c.noTempo) h += '<div class="alert bad" style="margin:8px 0">⛔ Pelanggan ini <b>tidak boleh tempo</b> (pernah tidak membayar).' + (isBoss() ? ' <button class="btn o sm" data-act="custTempoOk" data-id="' + c.id + '">Izinkan tempo lagi</button>' : '') + '</div>';
  h += custDepBox(c);
  if (arPayGroups(c.id).length) h += '<h3 style="margin-top:12px">Riwayat pembayaran utang</h3>' + arPayHist(c.id, 20);
  var sp = c.special || {};
  h += '<h3 style="margin-top:12px">Harga khusus pelanggan ini</h3><div id="spL">' + Object.keys(sp).map(function (k) { var a = k.split('|'), p = prod(a[0]); return '<div class="row"><span style="flex:1">' + esc(p ? p.name : '?') + ' / ' + esc(a[1]) + '</span><b>' + rp(sp[k]) + '</b><button class="icon" data-act="spDel" data-c="' + c.id + '" data-k="' + esc(k) + '">✕</button></div>'; }).join('') + '</div>' +
    '<button class="btn o sm" data-act="spAdd" data-id="' + c.id + '">+ Harga khusus</button>';
  h += '<h3 style="margin-top:12px">Riwayat pembelian</h3><div class="tw"><table>' + sales.slice(0, 30).map(function (s) { return '<tr class="click" data-act="saleView" data-id="' + s.id + '"><td>' + fdate(s.date) + '</td><td>' + esc(s.no) + '</td><td class="mu">' + s.items.map(function (i) { return esc(i.name); }).join(', ') + '</td><td class="num">' + rp(s.total) + '</td><td>' + saleStatus(s) + '</td></tr>'; }).join('') + '</table></div>';
  modal('Pelanggan', h, true);
};
ACT.spAdd = function (el) {
  var c = DB.get('customers', el.dataset.id), ps = sortBy(DB.all('products'), function (p) { return p.name; });
  modal('Harga khusus: ' + c.name, '<div class="fr">' + fld('Produk', '<select id="spP">' + opt(ps.map(function (p) { return { v: p.id, l: p.name }; }), '') + '</select>') + fld('Satuan', '<select id="spU"></select>') + fld('Harga', '<input type="number" step="any" id="spV">') + '</div>' +
    '<div class="row end"><button class="btn" id="spGo">Simpan</button></div>');
  function us() { var p = prod($('spP').value); $('spU').innerHTML = opt(unitsOf(p).map(function (u) { return u.n; }), p.saleUnit); }
  $('spP').onchange = us; us();
  $('spGo').onclick = function () {
    var sp = Object.assign({}, c.special || {}); sp[$('spP').value + '|' + $('spU').value] = nz($('spV').value);
    var ops = [{ t: 'rep', c: 'customers', id: c.id, d: { special: sp } }]; L.audit(ops, 'Harga khusus', c.name, prod($('spP').value).name);
    DB.commit(ops).then(function () { ACT.custView({ dataset: { id: c.id } }); });
  };
};
ACT.spDel = function (el) {
  var c = DB.get('customers', el.dataset.c), sp = Object.assign({}, c.special || {}); delete sp[el.dataset.k];
  DB.commit([{ t: 'rep', c: 'customers', id: c.id, d: { special: sp } }]).then(function () { ACT.custView({ dataset: { id: c.id } }); });
};
ACT.custEdit = function (el) {
  var c = el && el.dataset && el.dataset.id ? DB.get('customers', el.dataset.id) : { cat: el && el.dataset && el.dataset.cat || 'Retail' }, s = S();
  var h = '<div id="cuF"><div class="fr">' + fld('Nama', inp('name', c.name)) + fld('No. WhatsApp', inp('wa', c.wa, 'tel')) + fld('Kategori', '<select name="cat" id="cuCat">' + opt(s.custCats, c.cat) + '</select>') + '</div>' +
    fld('Alamat', inp('addr', c.addr)) + '<div class="fr">' + fld('Level reseller', '<select name="level" id="cuLv">' + opt(s.resellerLevels.map(function (l) { return { v: l.n, l: l.n + ' (komisi ' + l.rate + '%)' }; }), c.level, '-') + '</select>') +
    fld('Komisi (%) untuk penjualan lewat dia', inp('rate', c.rate || '', 'number')) + '</div>' + fld('Catatan preferensi', '<textarea name="notes" rows="2">' + esc(c.notes || '') + '</textarea>') + '</div>' +
    '<div class="row end"><button class="btn" id="cuGo">Simpan</button></div>';
  modal(c.id ? 'Ubah pelanggan' : 'Pelanggan baru', h);
  $('cuLv').onchange = function () { var l = s.resellerLevels.filter(function (x) { return x.n === $('cuLv').value; })[0]; if (l) document.querySelector('#cuF [name=rate]').value = l.rate; };
  $('cuGo').onclick = function () {
    var d = formData('cuF'); if (!d.name) return toast('Isi nama', true);
    d.rate = nz(d.rate);
    var id = c.id || newId(); if (!c.id) d.created = Date.now();
    var ops = [{ t: c.id ? 'upd' : 'set', c: 'customers', id: id, d: d }]; L.audit(ops, c.id ? 'Ubah pelanggan' : 'Tambah pelanggan', d.name);
    DB.commit(ops).then(function () { closeModal(); toast('Tersimpan'); });
  };
};

/* ---------- reseller & dropship ---------- */
function isReseller(c) { return c.cat === 'Reseller' || c.cat === 'Dropshipper'; }
page('resellers', {
  title: 'Reseller & Dropship', icon: '🤝',
  top: function () { return '<button class="btn a" data-act="custEdit" data-cat="Reseller">+ Daftarkan reseller</button>'; },
  render: function (q) {
    var t = q.tab || 'list';
    return tabs('resellers', t, [['list', 'Reseller & dropshipper'], ['perf', 'Performa'], ['katalog', 'Katalog harga'], ['level', 'Level & komisi']]) + ({ list: rsList, perf: rsPerf, katalog: rsCatalog, level: rsLevels }[t] || rsList)(q);
  }
});
function rsStats(c, pr) {
  var own = DB.all('sales').filter(function (s) { return s.status !== 'batal' && s.custId === c.id && (!pr || inPeriod(s.date, pr)); });
  var ref = DB.all('sales').filter(function (s) { return s.status !== 'batal' && s.refId === c.id && (!pr || inPeriod(s.date, pr)); });
  return { own: own, ref: ref, buy: sum(own, function (s) { return s.total; }), refSales: sum(ref, function (s) { return s.total; }), comm: sum(ref, function (s) { return s.commission; }), profit: sum(own.concat(ref), function (s) { return s.profit; }) };
}
function rsList() {
  var list = sortBy(DB.all('customers').filter(isReseller), function (c) { return -nz(c.spent); });
  var h = '<div class="card"><p class="mu"><b>Reseller</b> membeli dengan harga reseller lalu menjual sendiri. <b>Dropshipper</b> mencarikan pembeli, toko yang kirim; dropshipper mendapat komisi. Di kasir, pilih "Lewat reseller/dropshipper" agar komisinya tercatat otomatis.</p></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Nama</th><th>Jenis / level</th><th class="num">Belanja sendiri</th><th class="num">Penjualan lewat dia</th><th class="num">Komisi belum dibayar</th><th class="num">Komisi sudah dibayar</th><th></th></tr>';
  list.forEach(function (c) {
    var st = rsStats(c);
    h += '<tr><td><b>' + esc(c.name) + '</b><div class="mu">' + esc(c.wa || '') + '</div></td><td>' + esc(c.cat) + (c.level ? ' · ' + esc(c.level) : '') + (c.rate ? '<div class="mu">komisi ' + num(c.rate) + '%</div>' : '') + '</td><td class="num">' + rp(c.spent) + '</td><td class="num">' + rp(st.refSales) + '</td>' +
      '<td class="num ' + (nz(c.comm) > 0 ? 'warn' : '') + '">' + rp(c.comm) + '</td><td class="num">' + rp(c.commPaid) + '</td><td class="row" style="flex-wrap:nowrap">' + (nz(c.comm) > 0 ? '<button class="btn sm" data-act="commPay" data-id="' + c.id + '">Bayar komisi</button>' : '') + '<button class="btn o sm" data-act="custView" data-id="' + c.id + '">Detail</button></td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Belum ada reseller/dropshipper')) + '</div></div>';
}
ACT.commPay = function (el) {
  var c = DB.get('customers', el.dataset.id);
  modal('Bayar komisi ' + c.name, '<p>Komisi belum dibayar: <b>' + rp(c.comm) + '</b></p><div class="fr">' + fld('Jumlah', '<input type="number" step="any" id="cpA" value="' + c.comm + '">') + fld('Dari akun', '<select id="cpAcc">' + opt(accs().map(function (a) { return { v: a.id, l: a.name }; }), accFor('transfer')) + '</select>') + '</div>' +
    '<div class="row end"><button class="btn" id="cpGo">Simpan</button></div>');
  $('cpGo').onclick = function () { try { L.payCommission(c, $('cpAcc').value, $('cpA').value).then(function () { closeModal(); toast('Komisi dibayar'); }); } catch (e) { toast(e.message, true); } };
};
function rsPerf(q) {
  var pr = period(Object.assign({ p: 'month' }, q)), cost = canCost();
  var list = DB.all('customers').filter(isReseller).map(function (c) { return { c: c, s: rsStats(c, pr) }; }).filter(function (x) { return x.s.own.length || x.s.ref.length; });
  list = sortBy(list, function (x) { return -(x.s.buy + x.s.refSales); });
  var total = sum(list, function (x) { return x.s.buy + x.s.refSales; });
  var h = periodBar('resellers', Object.assign({ p: 'month' }, q)) + '<div class="card flat"><div class="tw"><table><tr><th>Reseller</th><th class="num">Order</th><th class="num">Pembelian sendiri</th><th class="num">Penjualan dropship</th><th class="num">Kontribusi</th><th class="num">Komisi</th>' + (cost ? '<th class="num">Laba kotor</th>' : '') + '</tr>';
  list.forEach(function (x) {
    var t = x.s.buy + x.s.refSales;
    h += '<tr><td><b>' + esc(x.c.name) + '</b> <span class="mu">' + esc(x.c.level || '') + '</span></td><td class="num">' + (x.s.own.length + x.s.ref.length) + '</td><td class="num">' + rp(x.s.buy) + '</td><td class="num">' + rp(x.s.refSales) + '</td>' +
      '<td><div class="hbar"><i style="width:' + (total ? t / total * 100 : 0) + '%"></i></div><div class="mu">' + pct(total ? t / total : 0) + '</div></td><td class="num">' + rp(x.s.comm) + '</td>' + (cost ? '<td class="num">' + rp(x.s.profit - x.s.comm) + '</td>' : '') + '</tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Belum ada penjualan reseller di periode ini')) + '</div></div>';
}
function rsCatalog(q) {
  var tier = q.tier || 'reseller', ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return (p.cat || '') + p.name; });
  var txt = '*Katalog ' + S().storeName + '* (' + fdate(Date.now()) + ')\nHarga ' + (TIERS.filter(function (t) { return t.v === tier; })[0] || {}).l + '\n';
  var cat = '';
  ps.forEach(function (p) {
    if (p.cat !== cat) { cat = p.cat; txt += '\n*' + (cat || 'Lainnya') + '*\n'; }
    txt += '• ' + p.name + ': ' + unitsOf(p).map(function (u) { return rp(priceOf(p, u.n, tier)) + '/' + u.n; }).join(' · ') + (nz(p.stock) <= 0 ? ' (kosong)' : '') + '\n';
  });
  txt += '\nPesan via WhatsApp ' + (S().phone || '');
  return '<div class="card"><div class="row"><select data-ch="rsTier" style="width:auto">' + opt(TIERS, tier) + '</select><button class="btn" data-act="rsCopy">Salin teks</button><a class="btn g" target="_blank" rel="noopener" href="' + esc(waLink('', txt)) + '">Bagikan ke WhatsApp</a></div>' +
    '<textarea id="rsTxt" rows="18" style="margin-top:10px;font-family:monospace">' + esc(txt) + '</textarea></div>';
}
ACT.rsTier = function (el) { go(link('resellers', { tab: 'katalog', tier: el.value })); };
ACT.rsCopy = function () { var t = $('rsTxt'); t.select(); try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); } toast('Teks katalog disalin'); };
function rsLevels() {
  var lv = S().resellerLevels;
  return '<div class="card"><p class="mu">Atur level reseller dan persentase komisinya. Level dipilih di data pelanggan.</p><div id="lvF">' + lv.concat([{ n: '', rate: '' }]).map(function (l) {
    return '<div class="row" style="margin-bottom:6px"><input class="lvN" value="' + esc(l.n) + '" placeholder="Nama level" style="flex:1"><input class="lvR" type="number" step="any" value="' + esc(l.rate) + '" placeholder="Komisi %" style="width:120px"></div>';
  }).join('') + '</div><button class="btn" data-act="lvSave">Simpan</button></div>';
}
ACT.lvSave = function () {
  var out = []; document.querySelectorAll('.lvN').forEach(function (n, i) { if (n.value.trim()) out.push({ n: n.value.trim(), rate: nz(document.querySelectorAll('.lvR')[i].value) }); });
  DB.upd('settings', 'main', { resellerLevels: out }).then(function () { toast('Tersimpan'); render(); });
};

/* ---------- titipan (deposit) pelanggan ---------- */
function custDepBox(c) {
  var log = (c.depLog || []).slice().reverse(), boss = isBoss();
  return '<div class="card flat" style="margin:12px 0;padding:10px"><div class="row"><h3 style="margin:0;flex:1">💰 Titipan uang</h3><b style="font-size:18px">' + rp(c.dep) + '</b></div>' +
    '<p class="mu" style="font-size:13px;margin:4px 0">Uang yang dititip pelanggan untuk barang yang diambil belakangan. Bukan omzet sampai barangnya diambil. Saat mengambil barang: di Kasir pilih pelanggan ini → Bayar → metode <b>Titipan</b>.</p>' +
    '<div class="row" style="gap:6px"><button class="btn sm" data-act="cdIn" data-id="' + c.id + '">+ Terima titipan</button>' + (boss && nz(c.dep) > 0.5 ? '<button class="btn o sm" data-act="cdOut" data-id="' + c.id + '">Kembalikan titipan</button>' : '') + '</div>' +
    (log.length ? '<div class="tw" style="margin-top:8px"><table>' + log.slice(0, 20).map(function (e) { return '<tr><td>' + fdt(e.date) + '</td><td>' + esc(e.note || '') + (e.refNo ? ' <span class="mu">' + esc(e.refNo) + '</span>' : '') + '<div class="mu" style="font-size:12px">' + esc(e.by || '') + '</div></td><td class="num ' + (e.amt < 0 ? 'bad' : 'ok') + '">' + (e.amt > 0 ? '+' : '') + rp(e.amt) + '</td></tr>'; }).join('') + '</table></div>' : '') + '</div>';
}
ACT.cdIn = function (el) {
  var c = DB.get('customers', el.dataset.id);
  modal('Terima titipan · ' + c.name, '<p class="mu">Uang dari pelanggan untuk barang yang <b>diambil belakangan</b>. Uangnya masuk akun (boleh langsung diputar untuk modal), tapi dicatat sebagai titipan, bukan omzet.</p><div class="fr">' +
    fld('Jumlah (Rp)', '<input type="number" step="any" id="cdA">') +
    fld('Uang masuk ke', '<select id="cdC">' + opt([{ v: '__prev', l: '⏮ Sudah diterima sebelumnya (saldo akun tidak berubah)' }].concat(accs().map(function (a) { return { v: a.id, l: a.name }; })), accFor('transfer')) + '</select>') + '</div>' +
    fld('Keterangan', '<input id="cdN" placeholder="misal: titip untuk 10 rak telur">') +
    '<div class="mu" id="cdI" style="font-size:12px"></div><div class="row end"><button class="btn" id="cdGo">Simpan</button></div>');
  $('cdC').onchange = function () { $('cdI').innerHTML = this.value === '__prev' ? 'Untuk titipan yang <b>dulu sudah diterima</b> (dan mungkin sudah terpakai untuk modal) tapi belum dicatat. Hanya mencatat titipannya, saldo akun tidak berubah.' : ''; };
  $('cdGo').onclick = function () { try { L.custDeposit(c.id, $('cdC').value, $('cdA').value, $('cdN').value).then(function () { closeModal(); toast('Titipan tersimpan'); ACT.custView({ dataset: { id: c.id } }); }); } catch (e) { toast(e.message, true); } };
};
ACT.cdOut = function (el) {
  var c = DB.get('customers', el.dataset.id);
  modal('Kembalikan titipan · ' + c.name, '<p>Sisa titipan: <b>' + rp(c.dep) + '</b></p><div class="fr">' + fld('Jumlah dikembalikan', '<input type="number" step="any" id="cdA" value="' + nz(c.dep) + '">') +
    fld('Dari akun', '<select id="cdC">' + opt(accs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; }), accFor('transfer')) + '</select>') + '</div>' + fld('Keterangan', '<input id="cdN" placeholder="misal: batal beli">') +
    '<div class="row end"><button class="btn" id="cdGo">Simpan</button></div>');
  $('cdGo').onclick = function () { try { L.custDepRefund(c.id, $('cdC').value, $('cdA').value, $('cdN').value).then(function () { closeModal(); toast('Titipan dikembalikan'); ACT.custView({ dataset: { id: c.id } }); }); } catch (e) { toast(e.message, true); } };
};

ACT.custTempoOk = function (el) { DB.commit([{ t: 'upd', c: 'customers', id: el.dataset.id, d: { noTempo: false } }]).then(function () { toast('Tempo diizinkan lagi'); ACT.custView({ dataset: { id: el.dataset.id } }); }); };
