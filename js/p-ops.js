/* p-ops.js: checklist harian & pengemasan/pengiriman pesanan */
var CHECK_NAMES = { buka: 'Pembukaan toko', tutup: 'Penutupan toko', kebersihan: 'Pemeriksaan kebersihan', kualitas: 'Pengecekan kualitas produk' };
page('ops', {
  title: 'Operasional', icon: '✅',
  render: function (q) {
    var t = q.tab || 'check';
    var ship = DB.all('sales').filter(function (s) { return s.status !== 'batal' && s.ship && s.ship.status && s.ship.status !== 'selesai'; }).length;
    return tabs('ops', t, [['check', 'Checklist harian'], ['kirim', 'Pengemasan & pengiriman (' + ship + ')'], ['riwayat', 'Riwayat checklist']]) + ({ check: opCheck, kirim: opShip, riwayat: opHist }[t] || opCheck)(q);
  }
});
function checkDoc(type, day) { return DB.get('checks', type + '_' + day); }
function opCheck(q) {
  var day = q.d || dk(Date.now()), cl = S().checklists;
  var h = '<div class="card row"><b>Tanggal</b><input type="date" value="' + day + '" data-ch="ckDay" style="width:auto"><span class="mu">Centang yang sudah dikerjakan. Tersimpan otomatis dengan nama yang mencentang.</span></div><div class="grid g2">';
  Object.keys(cl).forEach(function (type) {
    var items = cl[type] || [], d = checkDoc(type, day) || { done: {} }, n = items.filter(function (x, i) { return d.done && d.done[i]; }).length;
    h += '<div class="card"><div class="row"><h3 style="flex:1;margin:0">' + esc(CHECK_NAMES[type] || type) + '</h3><span class="tag ' + (n === items.length && n ? 'ok' : n ? 'warn' : '') + '">' + n + '/' + items.length + '</span></div>' +
      items.map(function (it, i) { var v = d.done && d.done[i]; return '<label class="check"><input type="checkbox" data-ch="ckTick" data-t="' + type + '" data-d="' + day + '" data-i="' + i + '"' + (v ? ' checked' : '') + '><span style="flex:1">' + esc(it) + '</span>' + (v && v.by ? '<span class="mu">' + esc(v.by.split('@')[0]) + ' ' + ftime(v.at) + '</span>' : '') + '</label>'; }).join('') +
      '<input placeholder="Catatan / temuan" value="' + esc(d.note || '') + '" data-ch="ckNote" data-t="' + type + '" data-d="' + day + '" style="margin-top:8px"></div>';
  });
  return h + '</div><p class="mu">Isi daftar checklist bisa diubah owner di Pengaturan → Checklist.</p>';
}
ACT.ckDay = function (el) { go(link('ops', { tab: 'check', d: el.value })); };
ACT.ckTick = function (el) {
  var type = el.dataset.t, day = el.dataset.d, d = checkDoc(type, day) || { done: {} }, done = Object.assign({}, d.done || {});
  if (el.checked) done[el.dataset.i] = { by: ME.email, at: Date.now() }; else delete done[el.dataset.i];
  var id = type + '_' + day, items = S().checklists[type];
  DB.commit([{ t: d.type ? 'rep' : 'set', c: 'checks', id: id, d: d.type ? { done: done, total: items.length, count: Object.keys(done).length } : { type: type, day: day, date: fromDk(day) + 6 * 3600000, items: items, done: done, total: items.length, count: Object.keys(done).length, note: '' } }]);
};
ACT.ckNote = function (el) {
  var type = el.dataset.t, day = el.dataset.d, d = checkDoc(type, day), id = type + '_' + day;
  DB.commit([{ t: d ? 'upd' : 'set', c: 'checks', id: id, d: d ? { note: el.value } : { type: type, day: day, date: fromDk(day) + 6 * 3600000, items: S().checklists[type], done: {}, total: S().checklists[type].length, count: 0, note: el.value } }]);
};
function opHist() {
  var days = [], cl = S().checklists;
  for (var i = 0; i < 14; i++) days.push(dk(Date.now() - i * DAY));
  var h = '<div class="card flat"><div class="tw"><table><tr><th>Tanggal</th>' + Object.keys(cl).map(function (t) { return '<th>' + esc(CHECK_NAMES[t] || t) + '</th>'; }).join('') + '</tr>';
  days.forEach(function (d) {
    h += '<tr><td><a href="' + link('ops', { tab: 'check', d: d }) + '">' + fdate(fromDk(d)) + '</a></td>' + Object.keys(cl).map(function (t) {
      var c = checkDoc(t, d), n = c ? c.count : 0, tot = (cl[t] || []).length;
      return '<td><span class="tag ' + (n && n === tot ? 'ok' : n ? 'warn' : 'bad') + '">' + n + '/' + tot + '</span>' + (c && c.note ? '<div class="mu">' + esc(c.note) + '</div>' : '') + '</td>';
    }).join('') + '</tr>';
  });
  return h + '</table></div></div>';
}
var SHIP_ST = [{ v: 'dikemas', l: 'Perlu dikemas' }, { v: 'siap', l: 'Siap kirim' }, { v: 'dikirim', l: 'Dikirim' }, { v: 'selesai', l: 'Selesai / diterima' }];
function opShip(q) {
  var st = q.st || 'aktif';
  var list = sortBy(DB.all('sales').filter(function (s) { return s.status !== 'batal' && s.ship && s.ship.status && (st === 'aktif' ? s.ship.status !== 'selesai' : s.ship.status === st); }), function (s) { return s.date; });
  var h = '<div class="card row"><select data-ch="shipF" style="width:auto">' + opt([{ v: 'aktif', l: 'Belum selesai' }].concat(SHIP_ST), st) + '</select><span class="mu">Pesanan dari WhatsApp, Instagram, Shopee, reseller, dropship otomatis masuk ke sini.</span></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Pesanan</th><th>Pelanggan / alamat</th><th>Barang</th><th>Kurir / resi</th><th>Status</th></tr>';
  list.forEach(function (s) {
    var sh = s.ship;
    h += '<tr><td><a href="#" data-act="saleView" data-id="' + s.id + '">' + esc(s.no) + '</a><div class="mu">' + fdt(s.date) + ' · ' + esc(s.channel) + '</div></td><td><b>' + esc(s.custName || '-') + '</b><div class="mu">' + esc(sh.addr || '') + '</div></td>' +
      '<td class="mu">' + s.items.map(function (i) { return esc(i.name) + ' ' + num(i.qty) + ' ' + esc(i.unit); }).join('<br>') + '</td>' +
      '<td><input value="' + esc(sh.courier || '') + '" placeholder="Kurir" data-ch="shipSet" data-id="' + s.id + '" data-k="courier" style="margin-bottom:4px"><input value="' + esc(sh.resi || '') + '" placeholder="No. resi" data-ch="shipSet" data-id="' + s.id + '" data-k="resi"></td>' +
      '<td><select data-ch="shipSet" data-id="' + s.id + '" data-k="status">' + opt(SHIP_ST, sh.status) + '</select>' + (sh.by ? '<div class="mu">' + esc(sh.by.split('@')[0]) + '</div>' : '') + '</td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Tidak ada pesanan')) + '</div></div>';
}
ACT.shipF = function (el) { go(link('ops', { tab: 'kirim', st: el.value })); };
ACT.shipSet = function (el) { var s = DB.get('sales', el.dataset.id), d = { by: ME.email, at: Date.now() }; d[el.dataset.k] = el.value; L.setShip(s, d).then(function () { toast('Tersimpan'); }); };
