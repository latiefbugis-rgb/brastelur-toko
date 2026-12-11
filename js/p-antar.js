/* ============ PENGANTARAN (laporan jasa antar dari HP) ============ */
var DV_ST = { jalan: 'Sedang diantar', sampai: 'Sampai ✔', gagal: 'Gagal' };
var DV_PAY = [{ v: 'lunas', l: 'Sudah dibayar di nota / gratis' }, { v: 'cod', l: 'Ditagih tunai saat antar' }];
function dvLaci() { return accFor('tunai'); }
function dvItems(s) { return (s.items || []).map(function (it) { return num(it.qty) + ' ' + it.unit + ' ' + it.name; }).join(', '); }
function dvBusy(saleId) { return DB.all('antar').some(function (d) { return d.saleId === saleId && d.status !== 'gagal'; }); }

function dvText(d, done) {
  var s = d.saleId ? DB.get('sales', d.saleId) : null;
  var t = (done ? (d.status === 'sampai' ? '✅ *PENGANTARAN SELESAI*' : '⚠️ *PENGANTARAN GAGAL*') : '🛵 *BERANGKAT ANTAR*') + '\n' + S().storeName + '\n\n' +
    'Penerima: ' + (d.cust || '-') + (d.wa ? ' (' + d.wa + ')' : '') + '\nAlamat: ' + (d.addr || '-') + '\n' + (d.saleNo ? 'Nota: ' + d.saleNo + '\n' : '') + 'Barang: ' + (d.items || '-') + '\n' +
    'Pengantar: ' + d.driver + (d.outside ? ' (kurir luar)' : '') + '\nBerangkat: ' + fdt(d.departAt) + '\n';
  if (nz(d.ongkir)) t += 'Ongkir: ' + rp(d.ongkir) + (d.ongkirPay === 'cod' ? ' (ditagih tunai)' : ' (sudah dibayar)') + '\n';
  if (!done && s && nz(s.due) > 0) t += 'Tagihan barang dibawa: *' + rp(s.due) + '*\n';
  if (done) {
    t += (d.status === 'sampai' ? 'Sampai: ' : 'Kembali: ') + fdt(d.arriveAt) + (d.departAt ? ' (' + Math.round((d.arriveAt - d.departAt) / 60000) + ' menit)' : '') + '\n';
    if (d.status === 'gagal') t += 'Alasan: ' + (d.failWhy || '-') + '\n';
    if (nz(d.got)) t += 'Uang tagihan diterima: *' + rp(d.got) + '* (masuk laci)\n';
    if (nz(d.ongkirGot)) t += 'Ongkir tunai diterima: ' + rp(d.ongkirGot) + ' (masuk laci)\n';
    if (nz(d.cost)) t += 'Biaya jalan: ' + rp(d.cost) + (d.costNote ? ' (' + d.costNote + ')' : '') + (d.costFrom === 'laci' ? ' · diambil dari laci' : ' · uang pribadi, perlu diganti') + '\n';
    if (nz(d.km)) t += 'Jarak: ' + num(d.km) + ' km\n';
  }
  if (d.note) t += 'Catatan: ' + d.note + '\n';
  return t + '\nDicatat oleh: ' + (d.byName || d.by);
}
function dvReport(id, done) {
  var d = DB.get('antar', id); if (!d) return;
  var t = dvText(d, done), own = S().ownerWa;
  modal('Laporan pengantaran', '<pre style="white-space:pre-wrap;background:#f5faf7;padding:10px;border-radius:8px;font-size:13px">' + esc(t) + '</pre>' +
    (d.photo ? '<img src="' + esc(d.photo) + '" style="max-width:100%;border-radius:8px;margin-bottom:8px">' : '') +
    '<div class="row end"><a class="btn g" target="_blank" rel="noopener" href="' + esc(waShare(t)) + '">💬 Kirim ke grup WhatsApp</a>' +
    (own ? '<a class="btn o" target="_blank" rel="noopener" href="' + esc(waLink(own, t)) + '">Ke owner</a>' : '') +
    (d.wa && done && d.status === 'sampai' ? '<a class="btn o" target="_blank" rel="noopener" href="' + esc(waLink(d.wa, 'Assalamualaikum ' + d.cust + ', pesanan dari ' + S().storeName + ' sudah kami antar' + (d.saleNo ? ' (nota ' + d.saleNo + ')' : '') + '. Terima kasih 🙏')) + '">Kabari pelanggan</a>' : '') +
    '<button class="btn o" data-act="closeModal">Tutup</button></div>' + (done ? '' : '<p class="mu">Tombol grup membuka WhatsApp; pilih grup toko lalu kirim.</p>'));
}

page('antar', {
  title: 'Pengantaran', short: 'Antar', icon: '🛵',
  top: function () { return '<button class="btn a" data-act="dvStart">+ Antar</button>'; },
  render: function (q) {
    var boss = isBoss(), t0 = dayStart(Date.now()), h = '';
    var act = sortBy(DB.all('antar').filter(function (d) { return d.status === 'jalan' && (boss || d.by === ME.email || d.driverEmail === ME.email); }), function (d) { return d.departAt; });
    if (act.length) h += '<div class="card"><h3>Sedang diantar (' + act.length + ')</h3>' + act.map(function (d) {
      var s = d.saleId ? DB.get('sales', d.saleId) : null;
      return '<div style="border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:8px"><b>' + esc(d.cust || '-') + '</b> <span class="mu">' + esc(d.saleNo || '') + '</span><div class="mu">' + esc(d.addr || '') + '</div><div>' + esc(d.items || '') + '</div>' +
        '<div class="mu">' + esc(d.driver) + ' · berangkat ' + ftime(d.departAt) + (nz(d.ongkir) ? ' · ongkir ' + rp(d.ongkir) + (d.ongkirPay === 'cod' ? ' (tagih)' : '') : '') + (s && nz(s.due) > 0 ? ' · <b class="warn">tagih barang ' + rp(s.due) + '</b>' : '') + '</div>' +
        '<div class="row" style="margin-top:8px"><button class="btn g" data-act="dvDone" data-id="' + d.id + '">✔ Sudah sampai</button><button class="btn o" data-act="dvDone" data-id="' + d.id + '" data-fail="1">Gagal / batal</button>' +
        (d.wa ? '<a class="btn o" target="_blank" rel="noopener" href="' + esc(waLink(d.wa, 'Assalamualaikum ' + d.cust + ', pesanan dari ' + S().storeName + ' sedang diantar oleh ' + d.driver + '.')) + '">💬 Pelanggan</a>' : '') + '</div></div>';
    }).join('') + '</div>';

    var ready = sortBy(DB.all('sales').filter(function (s) { return s.status !== 'batal' && s.ship && (s.ship.status === 'dikemas' || s.ship.status === 'siap') && !dvBusy(s.id); }), function (s) { return s.date; });
    h += '<div class="card"><h3>Pesanan siap diantar (' + ready.length + ')</h3>' + (ready.length ? ready.map(function (s) {
      return '<div class="row" style="border-bottom:1px solid var(--line);padding:6px 0"><div style="flex:1"><b>' + esc(s.custName || 'Umum') + '</b> <span class="mu">' + esc(s.no) + ' · ' + esc(s.channel) + '</span><div class="mu">' + esc((s.ship || {}).addr || '') + '</div><div class="mu">' + esc(dvItems(s)) + '</div></div><button class="btn a sm" data-act="dvStart" data-sale="' + s.id + '">🛵 Antar</button></div>';
    }).join('') : '<p class="mu">Pesanan dengan alamat kirim (WhatsApp, Instagram, dll) muncul di sini. Untuk mengantar pesanan lain tekan <b>+ Antar</b>.</p>') + '</div>';

    var pr = boss ? period(Object.assign({ p: 'today' }, q)) : { from: t0, to: Date.now() + DAY, label: 'Hari ini' };
    var done = sortBy(DB.all('antar').filter(function (d) { return d.status !== 'jalan' && nz(d.departAt) >= pr.from && nz(d.departAt) < pr.to && (boss || d.by === ME.email || d.driverEmail === ME.email); }), function (d) { return d.departAt; }, true);
    if (boss) {
      h += '<div class="card">' + periodBar('antar', Object.assign({ p: 'today' }, q)) + '<h3>Rekap per pengantar · ' + esc(pr.label) + '</h3>';
      var by = {};
      done.forEach(function (d) { var k = d.driver || '-', o = by[k] = by[k] || { n: 0, ok: 0, fail: 0, km: 0, ong: 0, cost: 0, own: 0, min: 0 }; o.n++; if (d.status === 'sampai') { o.ok++; o.min += Math.max(0, (d.arriveAt - d.departAt) / 60000); } else o.fail++; o.km += nz(d.km); o.ong += nz(d.ongkir); o.cost += nz(d.cost); if (d.costFrom === 'pribadi') o.own += nz(d.cost); });
      var ks = Object.keys(by);
      h += ks.length ? '<div class="tw"><table><tr><th>Pengantar</th><th class="num">Antar</th><th class="num">Gagal</th><th class="num">Rata-rata</th><th class="num">Km</th><th class="num">Ongkir</th><th class="num">Biaya jalan</th><th class="num">Perlu diganti</th></tr>' + ks.map(function (k) {
        var o = by[k]; return '<tr><td>' + esc(k) + '</td><td class="num">' + o.ok + '</td><td class="num">' + (o.fail ? '<span class="bad">' + o.fail + '</span>' : 0) + '</td><td class="num">' + (o.ok ? Math.round(o.min / o.ok) + ' mnt' : '-') + '</td><td class="num">' + num(o.km) + '</td><td class="num">' + rp(o.ong) + '</td><td class="num">' + rp(o.cost) + '</td><td class="num ' + (o.own ? 'warn' : '') + '">' + rp(o.own) + '</td></tr>';
      }).join('') + '</table></div><p class="mu">"Perlu diganti" = biaya jalan yang dibayar pengantar dengan uang pribadi.</p>' : empty('Belum ada pengantaran pada periode ini');
      h += '</div>';
    }
    h += '<div class="card"><h3>' + (boss ? 'Riwayat' : 'Pengantaran saya hari ini') + ' (' + done.length + ')</h3>' + (done.length ? '<div class="tw"><table>' + done.map(function (d) {
      return '<tr><td>' + fdt(d.departAt) + '<div class="mu">' + esc(d.driver) + '</div></td><td><b>' + esc(d.cust || '-') + '</b> <span class="mu">' + esc(d.saleNo || '') + '</span><div class="mu">' + esc(d.addr || '') + '</div></td><td><span class="tag ' + (d.status === 'sampai' ? 'ok' : 'bad') + '">' + DV_ST[d.status] + '</span>' + (d.failWhy ? '<div class="mu">' + esc(d.failWhy) + '</div>' : '') + '</td>' +
        '<td class="num">' + (nz(d.got) + nz(d.ongkirGot) ? '+' + rp(nz(d.got) + nz(d.ongkirGot)) : '') + (nz(d.cost) ? '<div class="mu">biaya ' + rp(d.cost) + '</div>' : '') + '</td><td>' + (d.photo ? '<img src="' + esc(d.photo) + '" data-act="photoView" style="height:40px;border-radius:6px">' : '') + '</td><td><button class="icon" data-act="dvRep" data-id="' + d.id + '" title="Laporan WA">💬</button></td></tr>';
    }).join('') + '</table></div>' : empty('Belum ada')) + '</div>';
    return h;
  }
});

ACT.dvRep = function (el) { dvReport(el.dataset.id, true); };
ACT.dvStart = function (el) {
  var s = el.dataset.sale ? DB.get('sales', el.dataset.sale) : null, c = s && s.custId ? DB.get('customers', s.custId) : null;
  var recent = sortBy(DB.all('sales').filter(function (x) { return x.status !== 'batal' && x.date >= Date.now() - 3 * DAY && !dvBusy(x.id); }), function (x) { return x.date; }, true).slice(0, 40);
  var me = myEmp(), drivers = emps().map(function (e) { return { v: e.name, l: e.name }; });
  var h = (s ? '' : fld('Nota (opsional)', '<select id="dvS">' + opt(recent.map(function (x) { return { v: x.id, l: x.no + ' · ' + (x.custName || 'Umum') + ' · ' + rp(x.total) }; }), '', 'Tanpa nota / pilih nota') + '</select>')) +
    '<div class="fr">' + fld('Penerima', '<input id="dvC" value="' + esc(s ? s.custName : '') + '">') + fld('No. WhatsApp', '<input id="dvW" type="tel" value="' + esc(c ? c.wa : '') + '">') + '</div>' +
    fld('Alamat', '<input id="dvA" value="' + esc(s && s.ship ? s.ship.addr : c ? c.addr || '' : '') + '">') + fld('Barang', '<input id="dvI" value="' + esc(s ? dvItems(s) : '') + '">') +
    '<div class="fr">' + fld('Pengantar', '<select id="dvD">' + opt(drivers.concat([{ v: '__luar', l: 'Kurir luar (ojek, dll)' }]), me ? me.name : '') + '</select>') + fld('Nama kurir luar', '<input id="dvDL" placeholder="misal: Gojek / Pak Udin">') + '</div>' +
    '<div class="fr">' + fld('Ongkir (Rp)', '<input id="dvO" type="number" step="any" inputmode="numeric" value="' + (s && s.extra ? nz(s.extra.ongkir) || '' : '') + '">') + fld('Ongkir dibayar', '<select id="dvP">' + opt(DV_PAY, s && s.extra && s.extra.ongkir ? 'lunas' : 'cod') + '</select>') + '</div>' +
    '<div id="dvDue"></div>' + fld('Catatan', '<input id="dvN" placeholder="misal: titip ke satpam bila tidak ada orang">') +
    '<button class="btn big a" id="dvGo" style="width:100%">🛵 Berangkat & laporkan</button>';
  modal('Mulai pengantaran', h);
  function due() { var x = s || DB.get('sales', ($('dvS') || {}).value); $('dvDue').innerHTML = x && nz(x.due) > 0 ? '<div class="alert">Nota ini belum lunas: tagih <b>' + rp(x.due) + '</b> saat barang diterima.</div>' : ''; }
  due();
  if ($('dvS')) $('dvS').onchange = function () {
    var x = DB.get('sales', this.value); if (!x) return due();
    var cc = x.custId ? DB.get('customers', x.custId) : null;
    $('dvC').value = x.custName || ''; $('dvW').value = cc ? cc.wa || '' : ''; $('dvA').value = (x.ship && x.ship.addr) || (cc && cc.addr) || ''; $('dvI').value = dvItems(x);
    if (x.extra && x.extra.ongkir) { $('dvO').value = x.extra.ongkir; $('dvP').value = 'lunas'; }
    due();
  };
  $('dvGo').onclick = function () {
    var sale = s || DB.get('sales', ($('dvS') || {}).value), out = $('dvD').value === '__luar';
    if (!$('dvA').value.trim() && !$('dvC').value.trim()) return toast('Isi penerima atau alamat', true);
    if (out && !$('dvDL').value.trim()) return toast('Isi nama kurir luar', true);
    var drv = out ? $('dvDL').value.trim() : $('dvD').value, emp = out ? null : emps().filter(function (e) { return e.name === drv; })[0];
    var id = newId(), d = { date: Date.now(), departAt: Date.now(), status: 'jalan', saleId: sale ? sale.id : '', saleNo: sale ? sale.no : '', cust: $('dvC').value.trim(), wa: $('dvW').value.trim(), addr: $('dvA').value.trim(), items: $('dvI').value.trim(),
      driver: drv, driverEmail: emp ? (emp.email || '').toLowerCase() : '', outside: out, ongkir: nz($('dvO').value), ongkirPay: $('dvP').value, note: $('dvN').value.trim(), by: ME.email, byName: ME.name };
    var ops = [{ t: 'set', c: 'antar', id: id, d: d }];
    if (sale) ops.push({ t: 'upd', c: 'sales', id: sale.id, d: { ship: Object.assign({}, sale.ship || {}, { status: 'dikirim', courier: drv, by: ME.email, at: Date.now() }) } });
    L.audit(ops, 'Berangkat antar', d.saleNo || d.cust, drv);
    DB.commit(ops).then(function () { closeModal(); toast('Pengantaran dicatat'); setTimeout(function () { dvReport(id, false); }, 80); });
  };
};

ACT.dvDone = function (el) {
  var d = DB.get('antar', el.dataset.id), s = d.saleId ? DB.get('sales', d.saleId) : null, fail = !!el.dataset.fail, photo = '';
  var h = (fail ? fld('Alasan gagal', '<input id="dfW" placeholder="misal: rumah kosong, alamat tidak ketemu">') : '') +
    '<div class="row"><label class="btn o">📷 Foto bukti ' + (fail ? '(opsional)' : 'barang diterima') + '<input type="file" accept="image/*" capture="environment" id="dfF" hidden></label><img id="dfImg" style="height:60px;border-radius:6px;display:none"></div>' +
    (!fail && s && nz(s.due) > 0 ? fld('Uang tagihan barang diterima (Rp)', '<input id="dfG" type="number" step="any" inputmode="numeric" value="' + nz(s.due) + '">') : '') +
    (!fail && d.ongkirPay === 'cod' && nz(d.ongkir) ? fld('Ongkir tunai diterima (Rp)', '<input id="dfO" type="number" step="any" inputmode="numeric" value="' + nz(d.ongkir) + '">') : '') +
    '<div class="fr">' + fld('Biaya jalan (bensin/parkir)', '<input id="dfC" type="number" step="any" inputmode="numeric" placeholder="0">') + fld('Dibayar dari', '<select id="dfCF">' + opt([{ v: 'laci', l: 'Uang laci' }, { v: 'pribadi', l: 'Uang pribadi (minta ganti)' }], 'laci') + '</select>') + '</div>' +
    '<div class="fr">' + fld('Keterangan biaya', '<input id="dfCN" placeholder="misal: parkir pasar">') + fld('Jarak (km, opsional)', '<input id="dfK" type="number" step="any" inputmode="decimal">') + '</div>' +
    fld('Catatan', '<input id="dfN" value="' + esc(d.note || '') + '">') +
    '<p class="mu">Uang tagihan & ongkir tunai yang dibawa pulang masuk ke <b>' + esc(accName(dvLaci())) + '</b>. Biaya jalan dari laci dicatat sebagai pengeluaran transport.</p>' +
    '<button class="btn big ' + (fail ? 'r' : 'g') + '" id="dfGo" style="width:100%">' + (fail ? 'Simpan: gagal antar' : '✔ Simpan: sudah sampai') + '</button>';
  modal((fail ? 'Gagal antar: ' : 'Sampai: ') + (d.cust || d.saleNo), h);
  $('dfF').onchange = function () { var f = this.files[0]; if (!f) return; resizeImage(f, 640, function (u) { photo = u; $('dfImg').src = u; $('dfImg').style.display = ''; }); };
  $('dfGo').onclick = function () {
    if (fail && !$('dfW').value.trim()) return toast('Tulis alasan gagal', true);
    try { L.finishDelivery(d, { fail: fail, failWhy: fail ? $('dfW').value.trim() : '', photo: photo, got: nz(($('dfG') || {}).value), ongkirGot: nz(($('dfO') || {}).value), cost: nz($('dfC').value), costFrom: $('dfCF').value, costNote: $('dfCN').value.trim(), km: nz($('dfK').value), note: $('dfN').value.trim() })
      .then(function () { closeModal(); toast('Tersimpan'); setTimeout(function () { dvReport(d.id, true); }, 80); }); } catch (e) { toast(e.message, true); }
  };
};

L.finishDelivery = function (d, r) {
  var s = d.saleId ? DB.get('sales', d.saleId) : null, laci = dvLaci(), ops = [], label = d.saleNo || d.cust;
  var got = s ? Math.min(nz(r.got), nz(s.due)) : 0;
  if ((got || r.ongkirGot || (r.cost && r.costFrom === 'laci')) && !laci) throw new Error('Belum ada akun laci kasir');
  ops.push({ t: 'upd', c: 'antar', id: d.id, d: { status: r.fail ? 'gagal' : 'sampai', arriveAt: Date.now(), failWhy: r.failWhy || '', photo: r.photo || '', got: got, ongkirGot: nz(r.ongkirGot), cost: nz(r.cost), costFrom: r.costFrom, costNote: r.costNote || '', km: nz(r.km), note: r.note || '', doneBy: ME.email, doneByName: ME.name } });
  if (got > 0) {
    L.cash(ops, laci, got, 'piutang', s.id, s.no, 'Ditagih saat antar · ' + (s.custName || ''));
    ops.push({ t: 'upd', c: 'sales', id: s.id, d: { due: DB.inc(-got), paid: DB.inc(got) } });
    if (s.custId) ops.push({ t: 'upd', c: 'customers', id: s.custId, d: { due: DB.inc(-got) } });
  }
  if (nz(r.ongkirGot) > 0) L.cash(ops, laci, nz(r.ongkirGot), 'lain', d.id, d.saleNo || '', 'Ongkir antar · ' + (d.cust || ''), { cat: 'Ongkir' });
  if (nz(r.cost) > 0 && r.costFrom === 'laci') L.cash(ops, laci, -nz(r.cost), 'biaya', d.id, d.saleNo || '', 'Biaya antar ' + label + (r.costNote ? ' · ' + r.costNote : ''), { cat: 'Transport' });
  if (s) ops.push({ t: 'upd', c: 'sales', id: s.id, d: { ship: Object.assign({}, s.ship || {}, { status: r.fail ? 'siap' : 'selesai', by: ME.email, at: Date.now() }) } });
  L.audit(ops, r.fail ? 'Gagal antar' : 'Selesai antar', label, d.driver + (got ? ' · tagih ' + rp(got) : ''));
  return DB.commit(ops).then(L.afterTx);
};
