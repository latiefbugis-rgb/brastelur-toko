/* p-receive.js: Barang masuk (input cepat dari HP oleh karyawan) + pembelian dari warga, laporan ke grup WhatsApp */
var TR = (function () { var o = null; try { o = JSON.parse(localStorage.getItem('bt_tr') || 'null'); } catch (e) { } return o || null; })();
function trNew(src) { return { src: src || 'supplier', supId: '', nName: '', nWa: '', nAddr: '', items: [{ pid: '', unit: '', qty: '', price: '', exp: '' }], pay: src === 'warga' ? 'lunas' : 'tempo', paid: '', acc: accFor('tunai'), due: '', note: '', photo: '' }; }
function trSave() { try { localStorage.setItem('bt_tr', JSON.stringify(TR)); } catch (e) { localStorage.setItem('bt_tr', JSON.stringify(Object.assign({}, TR, { photo: '' }))); } }
function trRe() { trSave(); CUR._same = true; render(); CUR._same = false; }
function trCalc() {
  var items = TR.items.filter(function (i) { return prod(i.pid) && nz(i.qty) > 0; });
  return { items: items, total: Math.round(sum(items, function (i) { return nz(i.qty) * nz(i.price); })) };
}
/* link berbagi WhatsApp tanpa nomor: WhatsApp terbuka lalu pilih grup tujuan */
function waShare(text) { return 'https://wa.me/?text=' + encodeURIComponent(text); }

page('terima', {
  title: 'Barang masuk', short: 'Barang masuk', icon: '📥',
  render: function (q) {
    if (!TR) TR = trNew();
    var warga = TR.src === 'warga', boss = isBoss();
    var sups = sortBy(DB.all('suppliers').filter(function (s) { return (s.type === 'warga') === warga; }), function (s) { return s.name; });
    var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return (p.cat || '') + p.name; });
    var c = trCalc(), sup = DB.get('suppliers', TR.supId);
    var h = '<div class="card"><div class="row" style="flex-wrap:nowrap">' +
      '<button class="btn ' + (warga ? 'o' : 'a') + '" style="flex:1" data-act="trSrc" data-v="supplier">🚚 Dari supplier</button>' +
      '<button class="btn ' + (warga ? 'a' : 'o') + '" style="flex:1" data-act="trSrc" data-v="warga">🧑‍🌾 Beli dari warga</button></div>';
    h += fld(warga ? 'Nama penjual (warga)' : 'Supplier', '<select data-ch="trSup">' + opt(sups.map(function (s) { return { v: s.id, l: s.name + (s.addr ? ' · ' + s.addr : '') }; }), TR.supId, warga ? 'Pilih / tambah warga' : 'Pilih supplier') + '<option value="__new"' + (TR.supId === '__new' ? ' selected' : '') + '>+ ' + (warga ? 'Warga baru' : 'Supplier baru') + '</option></select>');
    if (TR.supId === '__new') h += '<div class="fr">' + fld('Nama', '<input data-in="trF" data-k="nName" value="' + esc(TR.nName) + '">') + fld('No. WhatsApp', '<input type="tel" data-in="trF" data-k="nWa" value="' + esc(TR.nWa) + '">') + fld(warga ? 'Alamat / desa' : 'Alamat', '<input data-in="trF" data-k="nAddr" value="' + esc(TR.nAddr) + '">') + '</div>';
    h += '</div>';

    h += '<div class="card"><div class="row"><h3 style="flex:1;margin:0">Barang yang masuk</h3><button class="btn o sm" data-act="trOcr">📷 Baca foto nota</button></div>';
    TR.items.forEach(function (it, i) {
      var p = prod(it.pid), last = p && p.lastBuy ? r2(nz(p.lastBuy) * unitOf(p, it.unit).f) : 0;
      h += '<div style="border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:10px"><div class="row" style="flex-wrap:nowrap"><select data-ch="trItem" data-i="' + i + '" data-k="pid" style="flex:1">' +
        opt(ps.map(function (x) { return { v: x.id, l: x.name }; }), it.pid, 'Pilih jenis produk') + '</select>' + (TR.items.length > 1 ? '<button class="icon" data-act="trDel" data-i="' + i + '">✕</button>' : '') + '</div>';
      if (p) {
        h += '<div class="fr" style="margin-top:8px">' + fld('Jumlah', '<input type="number" step="any" min="0" inputmode="decimal" data-in="trItem" data-i="' + i + '" data-k="qty" value="' + esc(it.qty) + '">') +
          fld('Satuan', '<select data-ch="trItem" data-i="' + i + '" data-k="unit">' + opt(unitsOf(p).map(function (u) { return { v: u.n, l: u.n + (u.f !== 1 ? ' (' + num(u.f) + ' ' + baseUnit(p) + ')' : '') }; }), it.unit) + '</select>') +
          fld('Harga per ' + esc(it.unit), '<input type="number" step="500" min="0" inputmode="numeric" data-in="trItem" data-i="' + i + '" data-k="price" value="' + esc(it.price) + '">' + (last ? '<div class="mu">terakhir ' + rp(last) + '</div>' : '')) +
          fld('Kedaluwarsa (opsional)', '<input type="date" data-in="trItem" data-i="' + i + '" data-k="exp" value="' + esc(it.exp) + '">') + '</div>' +
          '<div class="mu" style="text-align:right">Subtotal: <b id="trSub' + i + '">' + rp(nz(it.qty) * nz(it.price)) + '</b></div>';
      }
      h += '</div>';
    });
    h += '<button class="btn o" data-act="trAdd">+ Barang lain</button><div class="tot" style="font-size:22px;margin-top:10px">Total: <span id="trTot">' + rp(c.total) + '</span></div></div>';

    var accList = (boss ? accs() : accsFor('tunai')).map(function (a) { return { v: a.id, l: a.name }; });
    h += '<div class="card"><h3>Pembayaran</h3><div class="row">' + [['tempo', 'Belum dibayar (tempo)'], ['lunas', 'Lunas sekarang'], ['sebagian', 'Bayar sebagian']].map(function (x) {
      return '<button class="btn sm ' + (TR.pay === x[0] ? 'a' : 'o') + '" data-act="trPay" data-v="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div><div class="fr" style="margin-top:8px">';
    if (TR.pay === 'sebagian') h += fld('Dibayar sekarang', '<input type="number" step="any" inputmode="numeric" data-in="trF" data-k="paid" value="' + esc(TR.paid) + '">');
    if (TR.pay !== 'tempo') h += fld('Dibayar dari', '<select data-ch="trF" data-k="acc">' + opt(accList, TR.acc) + '</select>');
    if (TR.pay !== 'lunas') h += fld('Deadline pembayaran', '<input type="date" data-in="trF" data-k="due" value="' + esc(TR.due || dk(Date.now() + nz(sup && sup.terms != null ? sup.terms : 7) * DAY)) + '">');
    h += '</div></div>';

    h += '<div class="card">' + fld('Catatan', '<input data-in="trF" data-k="note" value="' + esc(TR.note) + '" placeholder="misal: 2 rak telur retak, sudah dipisah">') +
      '<div class="row"><label class="btn o">📷 Foto nota / barang<input type="file" accept="image/*" capture="environment" data-ch="trPhoto" hidden></label>' +
      (TR.photo ? '<img src="' + esc(TR.photo) + '" data-act="photoView" style="height:60px;border-radius:6px"><button class="btn o sm" data-act="trPhotoDel">Hapus foto</button>' : '<span class="mu">opsional</span>') + '</div></div>';
    h += '<button class="btn big g" data-act="trGo" style="width:100%">Simpan & laporkan ke grup</button><div style="height:12px"></div>';

    // riwayat hari ini
    var t0 = dayStart(Date.now()), today = sortBy(DB.all('purchases').filter(function (p) { return p.status === 'diterima' && nz(p.recvDate || p.date) >= t0; }), function (p) { return p.recvDate || p.date; }, true);
    h += '<div class="card"><h3>Barang masuk hari ini</h3>' + (today.length ? today.map(function (p) {
      return '<div class="row" style="border-bottom:1px solid var(--line);padding:8px 0"><div style="flex:1"><b>' + esc(p.supName) + '</b>' + (p.srcType === 'warga' ? ' <span class="tag">warga</span>' : '') + (p.verified ? '' : ' <span class="tag warn">belum dicek</span>') +
        '<div class="mu">' + ftime(p.recvDate || p.date) + ' · ' + esc(p.items.map(function (i) { return i.name + ' ' + num(i.qty) + ' ' + i.unit; }).join(', ')) + ' · ' + esc(p.byName || (p.by || '').split('@')[0]) + '</div></div><b>' + rp(p.total) + '</b>' +
        '<button class="btn o sm" data-act="trReport" data-id="' + p.id + '">💬</button></div>';
    }).join('') : '<p class="mu">Belum ada.</p>') + '</div>';
    return h;
  }
});
ACT.trSrc = function (el) { if (TR.src !== el.dataset.v) { TR = trNew(el.dataset.v); } trRe(); };
ACT.trSup = function (el) { TR.supId = el.value; var s = DB.get('suppliers', el.value); TR.due = s ? dk(Date.now() + nz(s.terms != null ? s.terms : 7) * DAY) : TR.due; trRe(); };
ACT.trF = function (el) { TR[el.dataset.k] = el.value; trSave(); };
ACT.trItem = function (el) {
  var it = TR.items[+el.dataset.i], k = el.dataset.k; it[k] = el.value;
  var p = prod(it.pid);
  if (k === 'pid' && p) { it.unit = p.buyUnit || unitsOf(p)[unitsOf(p).length - 1].n; it.price = p.lastBuy ? r2(nz(p.lastBuy) * unitOf(p, it.unit).f) : ''; }
  if (k === 'unit' && p && p.lastBuy) it.price = r2(nz(p.lastBuy) * unitOf(p, it.unit).f);
  if (k === 'pid' || k === 'unit') return trRe();
  if ($('trSub' + el.dataset.i)) $('trSub' + el.dataset.i).textContent = rp(nz(it.qty) * nz(it.price));
  $('trTot').textContent = rp(trCalc().total); trSave();
};
ACT.trAdd = function () { TR.items.push({ pid: '', unit: '', qty: '', price: '', exp: '' }); trRe(); };
ACT.trDel = function (el) { TR.items.splice(+el.dataset.i, 1); trRe(); };
ACT.trPay = function (el) { TR.pay = el.dataset.v; if (TR.pay !== 'tempo' && !TR.acc) TR.acc = accFor('tunai'); trRe(); };
ACT.trPhoto = function (el) { var f = el.files[0]; if (f) resizeImage(f, 800, function (d) { TR.photo = d; trRe(); }); };
ACT.trPhotoDel = function () { TR.photo = ''; trRe(); };
ACT.trGo = function () {
  var c = trCalc(), warga = TR.src === 'warga';
  if (!TR.supId) return toast(warga ? 'Pilih atau isi nama warga' : 'Pilih supplier', true);
  if (TR.supId === '__new' && !TR.nName.trim()) return toast('Isi nama ' + (warga ? 'warga' : 'supplier'), true);
  if (!c.items.length) return toast('Isi jenis produk dan jumlahnya', true);
  if (c.items.some(function (i) { return !nz(i.price); })) return toast('Isi harga setiap barang', true);
  var paid = TR.pay === 'lunas' ? c.total : TR.pay === 'sebagian' ? Math.min(nz(TR.paid), c.total) : 0;
  if (TR.pay === 'sebagian' && paid <= 0) return toast('Isi jumlah yang dibayar', true);
  if (paid > 0 && !TR.acc) return toast('Pilih dibayar dari akun mana', true);
  var dueDate = paid < c.total ? fromDk(TR.due || dk(Date.now() + 7 * DAY)) + 12 * 3600000 : 0;
  var go = function (supId) {
    var d = { supId: supId, items: c.items.map(function (i) { return { pid: i.pid, unit: i.unit, qty: nz(i.qty), price: nz(i.price), exp: i.exp || '' }; }), extra: {}, disc: 0, note: TR.note, dueDate: dueDate, photo: TR.photo };
    return L.receivePurchase(d, null, { acc: TR.acc, amt: paid });
  };
  var btn = document.querySelector('[data-act="trGo"]'); btn.disabled = true;
  var p0 = Promise.resolve(TR.supId);
  if (TR.supId === '__new') {
    var id = newId(), ops = [{ t: 'set', c: 'suppliers', id: id, d: { name: TR.nName.trim(), wa: TR.nWa.trim(), addr: TR.nAddr.trim(), type: warga ? 'warga' : 'supplier', terms: warga ? 0 : 7, due: 0, created: Date.now(), by: ME.email } }];
    L.audit(ops, warga ? 'Tambah warga penjual' : 'Tambah supplier', TR.nName);
    p0 = DB.commit(ops).then(function () { return id; });
  }
  try {
    p0.then(go).then(function (pid) { TR = trNew(TR.src); trSave(); toast('Barang masuk tersimpan. Stok bertambah.'); trRe(); trReport(pid); })
      .catch(function (e) { btn.disabled = false; toast('Gagal: ' + e.message, true); });
  } catch (e) { btn.disabled = false; toast(e.message, true); }
};
function trText(p) {
  var st = S(), sup = DB.get('suppliers', p.supId) || {};
  return '📥 *BARANG MASUK*' + (p.srcType === 'warga' ? ' (beli dari warga)' : '') + '\n' + st.storeName + '\n\n' + (p.srcType === 'warga' ? 'Penjual: ' : 'Supplier: ') + p.supName + (sup.addr ? ' (' + sup.addr + ')' : '') + '\nWaktu: ' + fdt(p.recvDate || p.date) + '\nNota: ' + p.no + '\n\n' +
    p.items.map(function (i) { return '• ' + i.name + ': ' + num(i.qty) + ' ' + i.unit + ' × ' + rp(i.price) + ' = ' + rp(i.qty * i.price); }).join('\n') +
    '\n\n*Total: ' + rp(p.total) + '*\n' + (p.due > 0 ? (p.paid > 0 ? 'Sudah dibayar: ' + rp(p.paid) + '\n' : '') + 'Belum dibayar: *' + rp(p.due) + '*\nDeadline bayar: *' + fdate(p.dueDate) + '*' : 'Status: LUNAS (' + (p.pays || []).map(function (x) { return accName(x.acc); }).join(', ') + ')') +
    (p.note ? '\nCatatan: ' + p.note : '') + '\n\nDiterima oleh: ' + (p.byName || p.by);
}
function trReport(id) {
  var p = DB.get('purchases', id); if (!p) return;
  var own = S().ownerWa, sup = DB.get('suppliers', p.supId) || {}, t = trText(p);
  modal('Laporkan barang masuk', '<pre style="white-space:pre-wrap;background:#f5faf7;padding:10px;border-radius:8px;font-size:13px">' + esc(t) + '</pre>' +
    '<p class="mu">Tombol grup membuka WhatsApp; pilih grup toko lalu kirim. (WhatsApp tidak mengizinkan aplikasi mengirim langsung ke grup.)</p>' +
    '<div class="row end"><a class="btn g" target="_blank" rel="noopener" href="' + esc(waShare(t)) + '">💬 Kirim ke grup WhatsApp</a>' +
    (own ? '<a class="btn o" target="_blank" rel="noopener" href="' + esc(waLink(own, t)) + '">Ke owner</a>' : '') +
    (sup.wa ? '<a class="btn o" target="_blank" rel="noopener" href="' + esc(waLink(sup.wa, puReportText(p, 'terima', null, true))) + '">Ke ' + (p.srcType === 'warga' ? 'penjual' : 'supplier') + '</a>' : '') +
    '<button class="btn o" data-act="closeModal">Tutup</button></div>');
}
ACT.trReport = function (el) { trReport(el.dataset.id); };
ACT.puVerify = function (el) {
  var p = DB.get('purchases', el.dataset.id), ops = [{ t: 'upd', c: 'purchases', id: p.id, d: { verified: true, verifiedBy: ME.email, verifiedAt: Date.now() } }];
  L.audit(ops, 'Cek barang masuk', p.no, p.supName); DB.commit(ops).then(function () { closeModal(); toast('Ditandai sudah dicek'); });
};
