/* p-kasbon.js: permohonan kasbon karyawan, persetujuan owner/manager, dan sinkron ke aplikasi ABSENSI.
   Kasbon yang sudah dibayar dikirim ke database absensi (rates/{uid}.kasbon) sehingga otomatis
   memotong "sisa gaji" di rekap gaji aplikasi absensi. Hanya owner yang boleh menulis ke absensi. */
var Abs = {
  cfg: window.ABSENSI_FIREBASE_CONFIG || {}, app: null, user: null, ready: null, staff: [], rates: {}, items: {}, loaded: false, err: '', syncing: false,
  can: function () { return DB.mode === 'firebase' && !!Abs.cfg.apiKey && ME.role === 'owner' && typeof firebase !== 'undefined'; },
  init: function () {
    if (!Abs.can()) return Promise.resolve(null);
    if (Abs.ready) return Abs.ready;
    Abs.app = firebase.initializeApp(Abs.cfg, 'absensi');
    Abs.ready = new Promise(function (res) {
      Abs.app.auth().onAuthStateChanged(function (u) { Abs.user = u; res(u); if (u) Abs.load(); else rerender(); });
    });
    return Abs.ready;
  },
  connect: function () {
    var pv = new firebase.auth.GoogleAuthProvider(); pv.setCustomParameters({ login_hint: ME.email, prompt: 'select_account' });
    return Abs.app.auth().signInWithPopup(pv).catch(function (e) { toast('Gagal masuk ke absensi: ' + e.code, true); });
  },
  disconnect: function () { return Abs.app.auth().signOut().then(function () { Abs.loaded = false; Abs.staff = []; rerender(); }); },
  monthRange: function () { var d = new Date(); return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime()]; },
  load: function () {
    var db = Abs.app.firestore(), r = Abs.monthRange();
    Abs.err = '';
    return Promise.all([db.collection('staff').get(), db.collection('rates').get()]).then(function (res) {
      Abs.staff = res[0].docs.map(function (d) { var x = d.data(); return { uid: d.id, name: x.name || '', email: (x.email || '').toLowerCase() }; });
      Abs.rates = {}; res[1].docs.forEach(function (d) { Abs.rates[d.id] = d.data(); });
      return Promise.all(Abs.staff.map(function (s) {
        return db.collection('sessions/' + s.uid + '/items').where('in', '>=', r[0]).where('in', '<', r[1]).get().then(function (q) { Abs.items[s.uid] = q.docs.map(function (d) { return d.data(); }); });
      }));
    }).then(function () { Abs.loaded = true; rerender(); Abs.autoSync(); })
      .catch(function (e) { Abs.err = (e.code || e.message) + (e.code === 'permission-denied' ? ' (masuk dengan Gmail owner yang sama dengan di aplikasi absensi)' : ''); rerender(); });
  },
  uidOf: function (e) {
    if (!e) return '';
    if (e.absUid) return e.absUid;
    var m = Abs.staff.filter(function (s) { return e.email && s.email === String(e.email).toLowerCase(); })[0];
    return m ? m.uid : '';
  },
  // gaji berjalan bulan ini menurut absensi (jam kerja × gaji per jam − kasbon)
  salary: function (uid) {
    if (!Abs.loaded || !uid) return null;
    var r = Abs.monthRange(), R = Abs.rates[uid] || {}, rate = nz(R.rate), secs = 0, kas = 0;
    (Abs.items[uid] || []).forEach(function (x) { if (x.out && x.out > x.in) secs += (x.out - x.in) / 1000; });
    Object.keys(R.manual || {}).forEach(function (k) { var x = R.manual[k]; if (x && x.out > x.in && x.in >= r[0] && x.in < r[1]) secs += (x.out - x.in) / 1000; });
    Object.keys(R.kasbon || {}).forEach(function (k) { var x = R.kasbon[k]; if (x && x.date >= r[0] && x.date < r[1]) kas += nz(x.amt); });
    var kotor = Math.round(secs / 3600 * rate);
    return { hours: secs / 3600, rate: rate, kotor: kotor, kasbon: kas, sisa: kotor - kas };
  },
  push: function (k) {
    var e = DB.get('employees', k.emp), uid = Abs.uidOf(e);
    if (!uid) return Promise.reject(new Error('Karyawan ' + k.empName + ' belum dipasangkan dengan data absensi'));
    var upd = { kasbon: {} }; upd.kasbon['t' + k.id] = { amt: Math.round(nz(k.paidAmt || k.amt)), date: k.paidAt || Date.now(), note: ('Toko: ' + (k.reason || '')).slice(0, 60) };
    return Abs.app.firestore().doc('rates/' + uid).set(upd, { merge: true }).then(function () {
      var R = Abs.rates[uid] = Abs.rates[uid] || {}; R.kasbon = Object.assign({}, R.kasbon || {}, upd.kasbon);
      return DB.commit([{ t: 'upd', c: 'kasbon', id: k.id, d: { absSync: true, absUid: uid, absAt: Date.now() } }]);
    });
  },
  autoSync: function () {
    if (!Abs.user || !Abs.loaded || Abs.syncing) return;
    var todo = DB.all('kasbon').filter(function (k) { return k.status === 'dibayar' && !k.absSync && Abs.uidOf(DB.get('employees', k.emp)); });
    if (!todo.length) return;
    Abs.syncing = true;
    todo.reduce(function (p, k) { return p.then(function () { return Abs.push(k); }); }, Promise.resolve())
      .then(function () { toast(todo.length + ' kasbon terkirim ke absensi'); }).catch(function (e) { toast(e.message, true); })
      .then(function () { Abs.syncing = false; });
  }
};
var KB_ST = { menunggu: ['warn', 'Menunggu'], dibayar: ['ok', 'Disetujui & dibayar'], ditolak: ['bad', 'Ditolak'] };
function kbMonth(empId) { var r = Abs.monthRange(); return sum(DB.all('kasbon').filter(function (k) { return k.emp === empId && k.status === 'dibayar' && k.paidAt >= r[0] && k.paidAt < r[1]; }), function (k) { return k.paidAmt || k.amt; }); }

page('kasbon', {
  title: 'Kasbon', short: 'Kasbon', icon: '💵',
  render: function (q) {
    var boss = isBoss(), emp = myEmp(), h = '';
    if (boss && Abs.can()) Abs.init();
    // form pengajuan (karyawan; owner/manager juga bisa mencatatkan untuk karyawan)
    h += '<div class="card"><h3>' + (boss ? 'Catat permohonan kasbon' : 'Ajukan kasbon') + '</h3><div id="kbF"><div class="fr">' +
      (boss ? fld('Karyawan', '<select name="emp">' + opt(emps().map(function (e) { return { v: e.id, l: e.name }; }), emp && emp.id) + '</select>') : '') +
      fld('Jumlah (Rp)', '<input type="number" name="amt" step="1000" min="0" inputmode="numeric">') + '</div>' + fld('Keperluan', '<input name="reason" placeholder="misal: biaya sekolah anak">') + '</div>' +
      (!boss && emp ? '<p class="mu">Kasbon disetujui bulan ini: <b>' + rp(kbMonth(emp.id)) + '</b>. Kasbon yang disetujui otomatis memotong gaji di aplikasi absensi.</p>' : '') +
      (!boss && !emp ? '<div class="alert">Akun Anda belum terhubung ke data karyawan. Minta owner mengisi email Anda di Karyawan → Data karyawan.</div>' : '') +
      '<button class="btn a" data-act="kbAsk">' + (boss ? 'Simpan permohonan' : 'Kirim permohonan') + '</button>' + (boss ? ' <button class="btn o" data-act="kbGoods">📦 Kasbon barang</button>' : '') + '</div>';

    var list = sortBy(DB.all('kasbon').filter(function (k) { return boss || (emp && k.emp === emp.id) || k.email === ME.email; }), function (k) { return k.date; }, true);
    if (boss) {
      h += absCard();
      var wait = list.filter(function (k) { return k.status === 'menunggu'; });
      h += '<div class="card"><h3>Menunggu persetujuan (' + wait.length + ')</h3>' + (wait.length ? wait.map(function (k) {
        var e = DB.get('employees', k.emp), sal = Abs.salary(Abs.uidOf(e));
        return '<div style="border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:8px"><div class="row"><div style="flex:1"><b>' + esc(k.empName) + '</b> <span class="mu">' + fdt(k.date) + '</span><div>' + esc(k.reason || '-') + '</div>' +
          '<div class="mu">Kasbon disetujui bulan ini: ' + rp(kbMonth(k.emp)) + (sal ? ' · gaji berjalan ' + rp(sal.kotor) + ' (' + num(sal.hours, 1) + ' jam), kasbon di absensi ' + rp(sal.kasbon) + ', <b>sisa gaji ' + rp(sal.sisa) + '</b>' : '') + '</div></div>' +
          '<b style="font-size:18px">' + rp(k.amt) + '</b></div><div class="row end" style="margin-top:6px"><button class="btn o sm" data-act="kbNo" data-id="' + k.id + '">Tolak</button><button class="btn g sm" data-act="kbYes" data-id="' + k.id + '">Setujui & bayar</button></div></div>';
      }).join('') : '<p class="mu">Tidak ada.</p>') + '</div>';
      // rekap bulan ini
      h += '<div class="card"><h3>Rekap bulan ini</h3><div class="tw"><table><tr><th>Karyawan</th><th class="num">Kasbon (toko)</th>' + (Abs.loaded ? '<th class="num">Gaji berjalan</th><th class="num">Kasbon di absensi</th><th class="num">Sisa gaji</th>' : '') + '</tr>' +
        emps().map(function (e) { var s = Abs.salary(Abs.uidOf(e)); return '<tr><td>' + esc(e.name) + '</td><td class="num">' + rp(kbMonth(e.id)) + '</td>' + (Abs.loaded ? (s ? '<td class="num">' + rp(s.kotor) + '</td><td class="num">' + rp(s.kasbon) + '</td><td class="num"><b class="' + (s.sisa < 0 ? 'bad' : '') + '">' + rp(s.sisa) + '</b></td>' : '<td colspan="3" class="mu">belum dipasangkan</td>') : '') + '</tr>'; }).join('') + '</table></div></div>';
    }
    if (boss) h += absOnlyCard();
    var kq = Object.assign({ p: 'all' }, q), kpr = period(kq);
    var hist = list.filter(function (k) { return (k.status !== 'menunggu' || !boss) && inPeriod(nz(k.paidAt || k.date), kpr) && (!q.emp || k.emp === q.emp); });
    var paidH = hist.filter(function (k) { return k.status === 'dibayar'; });
    h += '<div class="card"><h3>Riwayat kasbon</h3>' + periodBar('kasbon', kq) + (boss ? '<div class="row" style="margin-bottom:8px"><select data-ch="kbEmpF" style="width:auto">' + opt([{ v: '', l: 'Semua karyawan' }].concat(emps().map(function (e) { return { v: e.id, l: e.name }; })), q.emp || '') + '</select><span>Dibayar: <b>' + rp(sum(paidH, function (k) { return nz(k.paidAmt || k.amt); })) + '</b> (' + paidH.length + ' kasbon)</span></div>' : '') + (hist.length ? '<div class="tw"><table><tr><th>Tanggal</th>' + (boss ? '<th>Karyawan</th>' : '') + '<th>Keperluan</th><th class="num">Jumlah</th><th>Status</th>' + (boss ? '<th>Absensi</th>' : '') + '</tr>' +
      hist.slice(0, 300).map(function (k) {
        var st = KB_ST[k.status] || ['', k.status];
        return '<tr><td>' + fdate(k.date) + '</td>' + (boss ? '<td>' + esc(k.empName) + '</td>' : '') + '<td>' + (k.goods ? '<span class="tag">📦 barang</span> ' : '<span class="tag">💵 uang</span> ') + esc(k.reason || '') + (k.decideNote ? '<div class="mu">' + esc(k.decideNote) + '</div>' : '') + '</td><td class="num">' + rp(k.paidAmt || k.amt) + '</td><td><span class="tag ' + st[0] + '">' + st[1] + '</span>' + (k.decidedByName ? '<div class="mu">' + esc(k.decidedByName) + '</div>' : '') + '</td>' +
          (boss ? '<td>' + (k.status !== 'dibayar' ? '-' : k.absSync ? '<span class="tag ok">✔ terkirim</span>' : '<span class="tag warn">belum</span>' + (Abs.user && Abs.loaded ? ' <button class="btn o sm" data-act="kbSync" data-id="' + k.id + '">Kirim</button>' : '')) + '</td>' : '') + '</tr>';
      }).join('') + '</table></div>' : '<p class="mu">Belum ada.</p>') + '</div>';
    return h;
  }
});
function absCard() {
  var h = '<div class="card"><h3>Sambungan ke aplikasi absensi</h3>';
  if (DB.mode !== 'firebase') return h + '<p class="mu">Mode demo: sambungan ke absensi aktif setelah Firebase toko diatur. Di versi asli, kasbon yang disetujui otomatis masuk ke rekap gaji absensi dan memotong sisa gaji, dan di sini tampil gaji berjalan setiap karyawan.</p></div>';
  if (!Abs.cfg.apiKey) return h + '<p class="mu">Isi <b>ABSENSI_FIREBASE_CONFIG</b> di config.js (lihat PANDUAN.md).</p></div>';
  if (ME.role !== 'owner') return h + '<p class="mu">Kasbon yang Anda setujui akan dikirim ke absensi saat owner membuka menu Kasbon (hanya owner yang boleh mengubah data gaji).</p></div>';
  if (!Abs.ready) return h + '<p class="mu">Memuat…</p></div>';
  if (!Abs.user) return h + '<p class="mu">Masuk sekali dengan Gmail owner (sama dengan di aplikasi absensi) agar kasbon terkirim ke rekap gaji.</p><button class="btn" data-act="absConnect">Sambungkan ke absensi</button></div>';
  h += '<div class="row"><span class="tag ok">Tersambung</span><span class="mu" style="flex:1">' + esc(Abs.user.email) + '</span><button class="btn o sm" data-act="absReload">Muat ulang</button><button class="btn o sm" data-act="absOut">Putuskan</button></div>';
  if (Abs.err) h += '<div class="alert bad">' + esc(Abs.err) + '</div>';
  if (Abs.loaded) {
    var free = absFree();
    if (!Abs.staff.length) h += '<div class="alert warn" style="margin-top:10px">Aplikasi absensi belum punya data karyawan.</div>';
    else if (free.length) h += '<div class="alert warn" style="margin-top:10px"><b>' + free.length + ' karyawan</b> di absensi belum ada di aplikasi toko: ' + esc(free.map(function (s) { return s.name; }).join(', ')) + '<div class="row" style="margin-top:8px"><button class="btn sm" data-act="absImport">Tambahkan ke aplikasi toko</button></div></div>';
    h += '<h3 style="margin-top:10px">Pasangan karyawan ↔ absensi</h3><p class="mu">Otomatis dipasangkan lewat email. Kalau ada yang belum cocok, pilih manual.</p><table>' + emps().map(function (e) {
      return '<tr><td>' + esc(e.name) + '<div class="mu">' + esc(e.email || 'email kosong') + '</div></td><td><select data-ch="absMap" data-id="' + e.id + '">' + opt(Abs.staff.map(function (s) { return { v: s.uid, l: s.name + (s.email ? ' (' + s.email + ')' : '') }; }), Abs.uidOf(e), '— belum dipasangkan —') + '</select></td></tr>';
    }).join('') + '</table>';
  } else if (!Abs.err) h += '<p class="mu">Memuat data absensi…</p>';
  return h + '</div>';
}
ACT.absConnect = function () { Abs.connect(); };
ACT.absOut = function () { Abs.disconnect(); };
ACT.absReload = function () { Abs.load(); };
function absFree() {
  var used = {}; DB.all('employees').forEach(function (e) { var u = Abs.uidOf(e); if (u) used[u] = 1; });
  return Abs.staff.filter(function (s) { return !used[s.uid] && s.name; });
}
ACT.absImport = function () {
  if (!isBoss()) return;
  var free = absFree(); if (!free.length) return;
  var ops = free.map(function (s) { return { t: 'set', c: 'employees', id: newId(), d: { name: s.name, email: s.email || '', absUid: s.uid, position: 'Karyawan', active: true } }; });
  L.audit(ops, 'Tambah karyawan dari absensi', free.map(function (s) { return s.name; }).join(', '));
  DB.commit(ops).then(function () { toast(free.length + ' karyawan ditambahkan. Lengkapi jabatan & no. WA di menu Karyawan.'); rerender(); });
};
ACT.absMap = function (el) { DB.upd('employees', el.dataset.id, { absUid: el.value }).then(function () { toast('Tersimpan'); Abs.autoSync(); }); };
ACT.kbAsk = function () {
  var d = formData('kbF'), boss = isBoss(), e = boss ? DB.get('employees', d.emp) : myEmp();
  if (!e) return toast(boss ? 'Pilih karyawan' : 'Akun belum terhubung ke data karyawan', true);
  if (!(nz(d.amt) > 0)) return toast('Isi jumlah kasbon', true);
  if (!d.reason) return toast('Isi keperluan', true);
  var max = nz(S().kasbonMax); if (max && nz(d.amt) + kbMonth(e.id) > max) return toast('Melebihi batas kasbon per bulan (' + rp(max) + ')', true);
  var id = newId(), k = { emp: e.id, empName: e.name, email: String(boss ? (e.email || '') : ME.email).toLowerCase(), amt: Math.round(nz(d.amt)), reason: d.reason, date: Date.now(), status: 'menunggu', by: ME.email };
  var ops = [{ t: 'set', c: 'kasbon', id: id, d: k }]; L.audit(ops, 'Ajukan kasbon', e.name, rp(k.amt) + ' · ' + k.reason);
  DB.commit(ops).then(function () {
    var own = S().ownerWa, t = '💵 *PERMOHONAN KASBON*\n' + S().storeName + '\n\nNama: ' + e.name + '\nJumlah: *' + rp(k.amt) + '*\nKeperluan: ' + k.reason + '\nWaktu: ' + fdt(k.date) + '\n\nMohon dicek di aplikasi toko → Kasbon.';
    modal('Permohonan terkirim', '<p>Permohonan kasbon <b>' + rp(k.amt) + '</b> tersimpan dan menunggu persetujuan.</p><div class="row end">' + (own ? '<a class="btn g" target="_blank" rel="noopener" href="' + esc(waLink(own, t)) + '">💬 Beri tahu owner</a>' : '') + '<a class="btn o" target="_blank" rel="noopener" href="' + esc(waShare(t)) + '">Kirim ke grup</a><button class="btn o" data-act="closeModal">Tutup</button></div>');
  });
};
ACT.kbYes = function (el) {
  var k = DB.get('kasbon', el.dataset.id), drawer = accs().filter(function (a) { return a.type === 'laci'; })[0];
  modal('Setujui kasbon ' + esc(k.empName), '<p>' + esc(k.reason) + '</p><div class="fr">' + fld('Jumlah dibayar', '<input type="number" id="kyA" value="' + k.amt + '">') + fld('Dibayar dari', '<select id="kyAcc">' + opt(liquidAccs().map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; }), drawer ? drawer.id : accFor('tunai')) + '</select>') + '</div>' +
    fld('Catatan', '<input id="kyN" placeholder="opsional">') + '<p class="mu">Dicatat sebagai pengeluaran kategori <b>Gaji</b> (uang muka gaji). Saat membayar gaji akhir bulan, catat hanya <b>sisa gaji</b> dari aplikasi absensi supaya tidak dobel.</p><div class="row end"><button class="btn g" id="kyGo">Setujui & bayar</button></div>');
  $('kyGo').onclick = function () {
    var amt = Math.round(nz($('kyA').value)); if (amt <= 0) return toast('Isi jumlah', true);
    var ops = [], now = Date.now();
    L.cash(ops, $('kyAcc').value, -amt, 'biaya', k.id, '', 'Kasbon ' + k.empName + ' · ' + k.reason, { cat: 'Gaji' });
    ops.push({ t: 'upd', c: 'kasbon', id: k.id, d: { status: 'dibayar', paidAmt: amt, acc: $('kyAcc').value, paidAt: now, decidedBy: ME.email, decidedByName: ME.name, decidedAt: now, decideNote: $('kyN').value, absSync: false } });
    L.audit(ops, 'Kasbon disetujui', k.empName, rp(amt));
    DB.commit(ops).then(L.afterTx).then(function () {
      var kk = DB.get('kasbon', k.id), e = DB.get('employees', k.emp) || {};
      var after = Abs.user && Abs.loaded ? Abs.push(kk).then(function () { return 'Terkirim ke absensi ✔'; }).catch(function (er) { return er.message; }) : Promise.resolve(ME.role === 'owner' ? 'Belum terkirim ke absensi: sambungkan dulu di kartu "Sambungan ke aplikasi absensi".' : 'Akan terkirim otomatis ke absensi (memotong gaji) saat aplikasi owner terbuka.');
      return after.then(function (msg) {
        var t = 'Assalamualaikum ' + k.empName + ', kasbon ' + rp(amt) + ' (' + k.reason + ') sudah disetujui dan dibayar dari ' + accName($('kyAcc') ? $('kyAcc').value : kk.acc) + '. Akan dipotong dari gaji bulan ini. 🙏';
        modal('Kasbon disetujui', '<p>' + esc(msg) + '</p><div class="row end">' + (e.wa ? '<a class="btn g" target="_blank" rel="noopener" href="' + esc(waLink(e.wa, t)) + '">💬 Kabari ' + esc(k.empName) + '</a>' : '') + '<button class="btn o" data-act="closeModal">Tutup</button></div>');
      });
    });
  };
};
ACT.kbNo = function (el) {
  var k = DB.get('kasbon', el.dataset.id);
  modal('Tolak kasbon ' + esc(k.empName), fld('Alasan', '<input id="knN">') + '<div class="row end"><button class="btn r" id="knGo">Tolak</button></div>');
  $('knGo').onclick = function () {
    var ops = [{ t: 'upd', c: 'kasbon', id: k.id, d: { status: 'ditolak', decidedBy: ME.email, decidedByName: ME.name, decidedAt: Date.now(), decideNote: $('knN').value } }];
    L.audit(ops, 'Kasbon ditolak', k.empName, rp(k.amt)); DB.commit(ops).then(function () { closeModal(); toast('Kasbon ditolak'); });
  };
};
ACT.kbSync = function (el) { Abs.push(DB.get('kasbon', el.dataset.id)).then(function () { toast('Terkirim ke absensi'); }).catch(function (e) { toast(e.message, true); }); };

/* Kasbon dalam bentuk barang: stok berkurang lewat nota penjualan (pembeli = karyawan), lalu nilainya
   dicatat sebagai kasbon (pengeluaran kategori Gaji) yang memotong gaji. Uangnya masuk & keluar di akun yang sama (netral). */
var KBG = { rows: [] };
ACT.kbGoods = function () {
  KBG = { emp: (emps()[0] || {}).id, basis: 'retail', rows: [{ pid: '', unit: '', qty: 1 }], reason: '' };
  kbGoodsForm();
};
function kbgPrice(p, u, basis) { return basis === 'cost' ? r2(nz(p.cost) * (unitOf(p, u).f || 1)) : priceOf(p, u, 'retail'); }
function kbGoodsForm() {
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return p.name; }), tot = 0, cost = canCost();
  var rows = KBG.rows.map(function (r, i) {
    var p = prod(r.pid), u = p ? (r.unit || p.saleUnit || baseUnit(p)) : '', pr = p ? kbgPrice(p, u, KBG.basis) : 0, sub = r2(pr * nz(r.qty)); tot += sub; r.unit = u;
    return '<tr><td class="stH"><select class="kgP" data-i="' + i + '">' + opt([{ v: '', l: '— pilih barang —' }].concat(ps.map(function (x) { return { v: x.id, l: x.name + ' (stok ' + fmtQty(x, x.stock) + ')' }; })), r.pid) + '</select></td>' +
      '<td data-l="Satuan"><select class="kgU" data-i="' + i + '">' + (p ? opt(unitsOf(p).map(function (x) { return x.n; }), u) : '') + '</select></td>' +
      '<td data-l="Jumlah"><input type="number" step="any" min="0" class="kgQ" data-i="' + i + '" value="' + r.qty + '" style="max-width:90px"></td>' +
      '<td class="num" data-l="Harga">' + rp(pr) + '</td><td class="num" data-l="Subtotal"><b>' + rp(sub) + '</b></td><td><button class="btn o sm" data-act="kbgDel" data-i="' + i + '">✕</button></td></tr>';
  }).join('');
  var e = DB.get('employees', KBG.emp), max = nz(S().kasbonMax), used = e ? kbMonth(e.id) : 0;
  modal('📦 Kasbon barang', '<p class="mu">Karyawan mengambil barang toko sebagai kasbon. Stok berkurang, nilainya dicatat sebagai kasbon dan dipotong dari gaji.</p>' +
    '<div class="fr">' + fld('Karyawan', '<select id="kgE">' + opt(emps().map(function (x) { return { v: x.id, l: x.name }; }), KBG.emp) + '</select>') +
    fld('Dihitung dengan', '<select id="kgB">' + opt([{ v: 'retail', l: 'Harga jual biasa' }].concat(cost ? [{ v: 'cost', l: 'Harga modal (tanpa untung)' }] : []), KBG.basis) + '</select>') + '</div>' +
    '<div class="tw"><table class="stack"><tr><th>Barang</th><th>Satuan</th><th>Jumlah</th><th class="num">Harga</th><th class="num">Subtotal</th><th></th></tr>' + rows + '</table></div>' +
    '<button class="btn o sm" data-act="kbgAdd">+ Barang</button>' + fld('Keterangan (opsional)', '<input id="kgN" value="' + esc(KBG.reason) + '" placeholder="misal: untuk kebutuhan rumah">') +
    '<div class="alert" style="margin:8px 0">Total kasbon: <b style="font-size:18px">' + rp(tot) + '</b>' + (e ? '<br><span class="mu">Kasbon ' + esc(e.name) + ' bulan ini sebelumnya: ' + rp(used) + (max ? ' · batas ' + rp(max) : '') + '</span>' : '') + '</div>' +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="kgGo">Simpan kasbon barang</button></div>');
  var keep = function () { KBG.emp = $('kgE').value; KBG.basis = $('kgB').value; KBG.reason = $('kgN').value; };
  $('kgE').onchange = function () { keep(); kbGoodsForm(); }; $('kgB').onchange = function () { keep(); kbGoodsForm(); };
  document.querySelectorAll('.kgP').forEach(function (x) { x.onchange = function () { keep(); var r = KBG.rows[+x.dataset.i]; r.pid = x.value; r.unit = ''; kbGoodsForm(); }; });
  document.querySelectorAll('.kgU').forEach(function (x) { x.onchange = function () { keep(); KBG.rows[+x.dataset.i].unit = x.value; kbGoodsForm(); }; });
  document.querySelectorAll('.kgQ').forEach(function (x) { x.onchange = function () { keep(); KBG.rows[+x.dataset.i].qty = x.value; kbGoodsForm(); }; });
  $('kgGo').onclick = function () { keep(); kbGoodsSave(this); };
}
ACT.kbgAdd = function () { KBG.emp = $('kgE').value; KBG.basis = $('kgB').value; KBG.reason = $('kgN').value; KBG.rows.push({ pid: '', unit: '', qty: 1 }); kbGoodsForm(); };
ACT.kbgDel = function (el) { KBG.emp = $('kgE').value; KBG.basis = $('kgB').value; KBG.reason = $('kgN').value; KBG.rows.splice(+el.dataset.i, 1); if (!KBG.rows.length) KBG.rows.push({ pid: '', unit: '', qty: 1 }); kbGoodsForm(); };
function kbGoodsSave(btn) {
  var e = DB.get('employees', KBG.emp); if (!e) return toast('Pilih karyawan', true);
  var rows = KBG.rows.filter(function (r) { return r.pid && nz(r.qty) > 0; }); if (!rows.length) return toast('Pilih barang dan jumlahnya', true);
  var items = rows.map(function (r) { var p = prod(r.pid); return { pid: r.pid, unit: r.unit, qty: nz(r.qty), price: kbgPrice(p, r.unit, KBG.basis) }; });
  var total = Math.round(sum(items, function (x) { return x.qty * x.price; })); if (total <= 0) return toast('Nilai barang Rp0', true);
  var max = nz(S().kasbonMax); if (max && total + kbMonth(e.id) > max && !confirm('Melebihi batas kasbon per bulan (' + rp(max) + '). Tetap simpan?')) return;
  // akun netral: uang "masuk" dari penjualan lalu langsung "keluar" sebagai kasbon di akun yang sama (tidak menyentuh laci kasir bila ada Kas Owner)
  var acc = (accs().filter(function (a) { return a.type === 'kas'; })[0] || liquidAccs().filter(function (a) { return a.type !== 'laci'; })[0] || liquidAccs()[0] || {}).id;
  if (!acc) return toast('Belum ada akun kas', true);
  var desc = items.map(function (x) { return (prod(x.pid) || {}).name + ' ' + num(x.qty) + ' ' + x.unit; }).join(', '), reason = 'Barang: ' + desc + (KBG.reason ? ' · ' + KBG.reason : '');
  btn.disabled = true;
  var sale;
  try { sale = L.saveSale({ items: items, pays: [{ m: 'tunai', acc: acc, amt: total }], custName: 'Karyawan: ' + e.name, channel: 'Kasbon karyawan', note: 'Kasbon barang ' + e.name + (KBG.basis === 'cost' ? ' (harga modal)' : ''), kasbon: true }); }
  catch (er) { btn.disabled = false; return toast(er.message, true); }
  sale.then(function (s) {
    var id = newId(), now = Date.now(), ops = [];
    ops.push({ t: 'set', c: 'kasbon', id: id, d: { emp: e.id, empName: e.name, email: String(e.email || '').toLowerCase(), amt: total, reason: reason, date: now, status: 'dibayar', by: ME.email, goods: true, saleId: s.id, saleNo: s.no, paidAmt: total, acc: acc, paidAt: now, decidedBy: ME.email, decidedByName: ME.name, decidedAt: now, absSync: false } });
    L.cash(ops, acc, -total, 'biaya', id, s.no, 'Kasbon barang ' + e.name + ' · ' + desc, { cat: 'Gaji' });
    L.audit(ops, 'Kasbon barang', e.name, rp(total) + ' · ' + desc);
    return DB.commit(ops).then(L.afterTx).then(function () {
      var kk = DB.get('kasbon', id);
      var after = Abs.user && Abs.loaded ? Abs.push(kk).then(function () { return 'Terkirim ke absensi ✔ (memotong gaji).'; }).catch(function (er) { return er.message; }) : Promise.resolve(ME.role === 'owner' ? 'Belum terkirim ke absensi: sambungkan dulu di kartu "Sambungan ke aplikasi absensi", lalu tekan Kirim.' : 'Akan terkirim otomatis ke absensi (memotong gaji) saat aplikasi owner terbuka.');
      return after.then(function (msg) {
        var t = 'Assalamualaikum ' + e.name + ', kasbon barang ' + rp(total) + ' sudah dicatat:\n' + desc + '\nAkan dipotong dari gaji bulan ini. 🙏';
        modal('Kasbon barang dicatat', '<p>Nota <b>' + esc(s.no) + '</b> · ' + rp(total) + '<br>Stok sudah berkurang. ' + esc(msg) + '</p><div class="row end">' + (e.wa ? '<a class="btn g" target="_blank" rel="noopener" href="' + esc(waLink(e.wa, t)) + '">💬 Kabari ' + esc(e.name) + '</a>' : '') + '<button class="btn o" data-act="closeModal">Tutup</button></div>');
      });
    });
  }).catch(function (er) { btn.disabled = false; toast('Gagal: ' + er.message, true); });
}

/* Sinkron otomatis ke absensi di latar belakang: setiap kali owner membuka aplikasi (halaman apa pun),
   kasbon uang maupun barang yang belum terkirim langsung dikirim sehingga gaji di absensi langsung terpotong. */
(function () {
  function tick() {
    try {
      if (typeof ME === 'undefined' || ME.role !== 'owner' || !Abs.can()) return;
      if (!Abs.ready) { Abs.init(); return; }
      if (Abs.user && Abs.loaded) Abs.autoSync();
    } catch (e) { console.warn('abs sync', e); }
  }
  setTimeout(tick, 4000); setInterval(tick, 60000);
})();

ACT.kbEmpF = function (el) { go(link('kasbon', Object.assign({}, CUR.q, { emp: el.value }))); };
/* Kasbon yang dicatat langsung di aplikasi absensi (bukan dari toko): tidak punya catatan uang di toko, jadi tidak masuk biaya operasional.
   Di absensi, kasbon dari toko berkunci 't<id>'; selain itu = dicatat langsung di absensi. */
function absOnlyList() {
  if (!Abs.loaded) return [];
  var linked = {}; DB.all('kasbon').forEach(function (k) { if (k.absKey) linked[k.absKey] = 1; });
  var out = [];
  Abs.staff.forEach(function (st) {
    var R = Abs.rates[st.uid] || {}, e = emps().filter(function (x) { return Abs.uidOf(x) === st.uid; })[0];
    Object.keys(R.kasbon || {}).forEach(function (key) { var x = R.kasbon[key]; if (!x || key.charAt(0) === 't' || linked[st.uid + '|' + key] || !(nz(x.amt) > 0)) return; out.push({ uid: st.uid, key: key, e: e, name: e ? e.name : st.name, amt: nz(x.amt), date: nz(x.date), note: x.note || '' }); });
  });
  return sortBy(out, function (x) { return x.date; }, true);
}
function absOnlyCard() {
  var l = absOnlyList(); if (!l.length) return '';
  return '<div class="card"><h3>Kasbon yang dicatat langsung di aplikasi absensi (' + l.length + ')</h3><p class="mu">Kasbon ini memotong gaji di absensi, tapi <b>belum ada di catatan toko</b>, jadi tidak masuk biaya operasional (gaji) di laporan. Tekan <b>Catat ke toko</b> satu per satu.</p><div class="tw"><table class="stack"><tr><th>Tanggal</th><th>Karyawan</th><th>Catatan</th><th class="num">Jumlah</th><th></th></tr>' +
    l.map(function (x, i) { return '<tr><td class="stH">' + fdate(x.date) + '</td><td data-l="Karyawan">' + esc(x.name) + (x.e ? '' : ' <span class="tag warn">belum dipasangkan</span>') + '</td><td data-l="Catatan">' + esc(x.note) + '</td><td class="num" data-l="Jumlah">' + rp(x.amt) + '</td><td>' + (x.e ? '<button class="btn o sm" data-act="kbImp" data-i="' + i + '">Catat ke toko</button>' : '') + '</td></tr>'; }).join('') + '</table></div></div>';
}
ACT.kbImp = function (el) {
  var x = absOnlyList()[+el.dataset.i]; if (!x) return;
  modal('Catat kasbon ' + esc(x.name) + ' · ' + rp(x.amt), '<p>Kasbon tanggal <b>' + fdate(x.date) + '</b>' + (x.note ? ' (' + esc(x.note) + ')' : '') + ' dari aplikasi absensi.</p>' +
    '<label class="f inl"><input type="radio" name="kiM" value="cost" checked> <span><b>Catat sebagai biaya gaji, saldo akun tidak diubah</b>: uangnya sudah lama keluar dan saldo laci/rekening sudah dicocokkan (paling umum).</span></label>' +
    '<label class="f inl"><input type="radio" name="kiM" value="acc"> <span><b>Catat & kurangi saldo akun</b>: uangnya keluar dari akun ini dan belum tercatat sama sekali. <select id="kiA" style="width:auto">' + opt(liquidAccs().map(function (a) { return { v: a.id, l: a.name }; }), accFor('tunai')) + '</select></span></label>' +
    '<label class="f inl"><input type="radio" name="kiM" value="link"> <span><b>Sudah tercatat di toko sebagai biaya gaji</b> (misal lewat Pengeluaran): hanya ditautkan, tidak dicatat lagi.</span></label>' +
    '<div class="row end" style="margin-top:8px"><button class="btn o" data-act="closeModal">Batal</button><button class="btn" id="kiGo">Simpan</button></div>');
  $('kiGo').onclick = function () {
    var m = (document.querySelector('input[name=kiM]:checked') || {}).value, id = newId(), ops = [], acc = m === 'acc' ? $('kiA').value : '';
    var note = 'Kasbon ' + x.name + ' · ' + (x.note || 'dari absensi');
    ops.push({ t: 'set', c: 'kasbon', id: id, d: { emp: x.e.id, empName: x.e.name, email: String(x.e.email || '').toLowerCase(), amt: x.amt, paidAmt: x.amt, reason: x.note || 'Kasbon (dicatat di absensi)', date: x.date, paidAt: x.date, status: 'dibayar', acc: acc, by: ME.email, absSync: true, absUid: x.uid, absKey: x.uid + '|' + x.key, fromAbs: true, noCash: m === 'link' } });
    if (m !== 'link') {
      ops.push({ t: 'set', c: 'cash', id: newId(), d: { date: x.date, acc: acc, amt: -x.amt, kind: 'biaya', cat: 'Gaji', ref: id, refNo: '', note: note + (acc ? '' : ' (saldo akun tidak diubah)'), by: ME.email, branch: branch(), noBal: !acc } });
      if (acc) ops.push({ t: 'upd', c: 'accounts', id: acc, d: { balance: DB.inc(-x.amt) } });
    }
    L.audit(ops, 'Kasbon dari absensi dicatat', x.name, rp(x.amt) + ' · ' + fdate(x.date) + ' · ' + (m === 'link' ? 'tautkan saja' : acc ? 'dari ' + accName(acc) : 'biaya saja'));
    DB.commit(ops).then(function () { closeModal(); toast('Kasbon tercatat di toko'); rerender(); }, function (e) { toast(e.message, true); });
  };
};
