/* p-settings.js: pengaturan, pengguna & hak akses, Google Sheets, backup */
page('settings', {
  title: 'Pengaturan', icon: '⚙️',
  render: function (q) {
    var t = q.tab || 'toko';
    return tabs('settings', t, [['toko', 'Toko & nota'], ['users', 'Pengguna & hak akses'], ['list', 'Satuan, kategori, kanal'], ['nomor', 'Nomor transaksi & pajak'], ['check', 'Checklist'], ['sheets', 'Google Sheets'], ['backup', 'Backup']].concat(ME.role === 'owner' ? [['kk', '🏠 Keuangan keluarga']] : [])) +
      ({ toko: stToko, users: stUsers, list: stLists, nomor: stNomor, check: stCheck, sheets: stSheets, backup: stBackup, kk: stKK }[t] || stToko)(q);
  }
});
function saveSettings(d, msg) { var ops = [{ t: 'upd', c: 'settings', id: 'main', d: d }]; L.audit(ops, 'Ubah pengaturan', Object.keys(d).join(', ')); return DB.commit(ops).then(function () { toast(msg || 'Pengaturan tersimpan'); }); }
function stToko() {
  var s = S();
  return '<div class="card" id="stF" style="max-width:720px">' + fld('Nama toko', inp('storeName', s.storeName)) + fld('Alamat (tampil di nota)', inp('address', s.address)) + '<div class="fr">' + fld('No. telepon / WA toko', inp('phone', s.phone)) + fld('No. WA owner untuk laporan', inp('ownerWa', s.ownerWa, 'tel', 'placeholder="0812xxxx"')) + '</div>' +
    fld('Tulisan bawah nota', inp('receiptFooter', s.receiptFooter)) + '<div class="fr">' + fld('Hari pengingat beli ulang (default)', inp('repeatDays', s.repeatDays, 'number')) + fld('Peringatan jatuh tempo (hari sebelumnya)', inp('dueWarnDays', s.dueWarnDays, 'number')) +
    fld('Peringatan kedaluwarsa (hari sebelumnya)', inp('expWarnDays', s.expWarnDays, 'number')) + fld('Poin: 1 poin setiap belanja (Rp)', inp('pointPer', s.pointPer, 'number')) + '</div>' +
    fld('Alamat aplikasi absensi (opsional)', inp('absensiUrl', s.absensiUrl, 'url', 'placeholder="https://....github.io/brastelur-absensi/"')) +
    fld('Data transaksi yang dimuat ke HP/laptop (hari ke belakang)', inp('historyDays', s.historyDays, 'number')) + '<p class="mu">Makin panjang, laporan bisa melihat lebih jauh tetapi aplikasi lebih berat dan kuota Firebase lebih cepat terpakai. Piutang yang belum lunas selalu dimuat.</p>' +
    '<h3>Cetak nota</h3><div class="fr">' + fld('Lebar kertas printer', '<select name="printWidth">' + opt([{ v: '58', l: '58 mm (printer thermal kecil)' }, { v: '80', l: '80 mm (printer thermal besar)' }, { v: 'a4', l: 'Kertas biasa (A4/HVS)' }], s.printWidth) + '</select>') +
    fld('Setelah transaksi', '<select name="autoPrint">' + opt([{ v: '', l: 'Tampilkan nota, cetak manual' }, { v: '1', l: 'Langsung buka jendela cetak' }], s.autoPrint ? '1' : '') + '</select>') + '</div>' +
    '<h3>Kasir</h3><div class="fr">' + fld('Stok di layar kasir untuk karyawan', '<select name="staffStockQty">' + opt([{ v: '1', l: 'Tampilkan jumlah stok (misal 3 karung 10 kg)' }, { v: '0', l: 'Hanya status (Tersedia / Hampir habis / Habis)' }], s.staffStockQty === false ? '0' : '1') + '</select>') + fld('Cek stok & rencana pesan untuk karyawan', '<select name="staffCekStok">' + opt([{ v: '1', l: 'Aktif (menu 🔎 Cek stok & rencana pesan)' }, { v: '0', l: 'Nonaktif' }], s.staffCekStok === false ? '0' : '1') + '</select>') + fld('Penjualan tempo (piutang) di laporan laba', '<select name="arCashBasis">' + opt([{ v: '1', l: 'Dihitung saat dibayar (omzet, modal & laba masuk ketika uang diterima)' }, { v: '0', l: 'Dihitung saat nota dibuat' }], s.arCashBasis === false ? '0' : '1') + '</select>') + '</div>' +
    '<div class="card flat" style="background:#f5faf7"><b>Cara mencetak nota</b><ul class="mu" style="margin:6px 0 0 18px;padding:0"><li><b>Laptop/PC</b>: pasang driver printer thermal (USB/Bluetooth), jadikan printer default. Tombol 🖨 Cetak membuka jendela cetak browser; pilih printer tsb, ukuran kertas sesuai, margin "None".</li>' +
    '<li><b>HP/Tablet Android</b>: pasang aplikasi <b>RawBT</b> (gratis di Play Store), sambungkan printer Bluetooth di RawBT. Saat menekan 🖨 Cetak, pilih "RawBT" sebagai printer.</li><li><b>iPhone/iPad</b>: gunakan printer yang mendukung AirPrint, atau kirim nota lewat WhatsApp.</li>' +
    '<li>Pengaturan cetak disimpan per toko dan dipakai semua perangkat. Nota juga selalu tersimpan di Kasir → Riwayat transaksi, jadi bisa dicetak ulang kapan saja dari perangkat mana saja.</li></ul></div>' +
    '<button class="btn" data-act="stTokoSave">Simpan</button></div>' +
    '<div class="card" style="max-width:720px"><h3>Cabang</h3><p class="mu">Satu nama per baris. Setiap transaksi diberi label cabang dari perangkat yang dipakai. (Stok masih dihitung gabungan semua cabang.)</p><textarea id="stBr" rows="3">' + esc(s.branches.join('\n')) + '</textarea>' +
    '<div class="row" style="margin-top:8px"><button class="btn" data-act="stBrSave">Simpan cabang</button><span class="sp"></span><span>Perangkat ini di cabang:</span><select data-ch="stMyBr" style="width:auto">' + opt(s.branches, branch()) + '</select></div></div>';
}
ACT.stTokoSave = function () {
  var d = formData('stF'); d.autoPrint = d.autoPrint === '1'; d.staffStockQty = d.staffStockQty !== '0'; d.staffCekStok = d.staffCekStok !== '0'; d.arCashBasis = d.arCashBasis !== '0';['repeatDays', 'dueWarnDays', 'expWarnDays', 'pointPer', 'historyDays'].forEach(function (k) { d[k] = nz(d[k]); });
  saveSettings(d).then(function () { renderNav(); });
};
ACT.stBrSave = function () { var l = $('stBr').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); if (!l.length) return; saveSettings({ branches: l }); };
ACT.stMyBr = function (el) { localStorage.setItem('bt_branch', el.value); renderNav(); toast('Perangkat ini: cabang ' + el.value); };

function stUsers() {
  if (ME.role !== 'owner') return '<div class="alert">Hanya owner yang bisa mengatur pengguna.</div>';
  var s = S(), users = sortBy(DB.all('users'), function (u) { return u.id; });
  var h = '<div class="card"><h3>Pengguna aplikasi</h3><p class="mu">Owner: ' + esc((window.OWNER_EMAILS || []).join(', ')) + ' (diatur di config.js dan firestore.rules). Karyawan login dengan Gmail-nya; tambahkan emailnya di sini dan pilih perannya.</p>' +
    '<div class="tw"><table><tr><th>Email Gmail</th><th>Nama</th><th>Peran</th><th>Aktif</th><th></th></tr>';
  users.forEach(function (u) { h += '<tr><td>' + esc(u.id) + '</td><td>' + esc(u.name || '') + '</td><td>' + esc(ROLE_NAMES[u.role] || u.role) + '</td><td>' + (u.active !== false ? '✔' : '✕') + '</td><td><button class="btn o sm" data-act="userEdit" data-id="' + esc(u.id) + '">Ubah</button></td></tr>'; });
  h += '</table></div>' + (users.length ? '' : '<p class="mu">Belum ada pengguna lain.</p>') + '<button class="btn a" data-act="userEdit">+ Pengguna</button></div>';
  h += '<div class="card"><h3>Hak akses per peran</h3><p class="mu">Centang menu yang boleh dibuka. "Lihat modal & laba" = boleh melihat HPP, margin, laba, dan nilai persediaan. "Ubah harga di kasir" = boleh mengganti harga jual saat transaksi.</p><div class="tw"><table id="roleT"><tr><th>Menu</th>' +
    Object.keys(s.roles).map(function (r) { return '<th>' + esc(ROLE_NAMES[r] || r) + '</th>'; }).join('') + '</tr>';
  MODULES.forEach(function (m) {
    h += '<tr><td>' + esc(m.l) + '</td>' + Object.keys(s.roles).map(function (r) { return '<td><input type="checkbox" data-r="' + r + '" data-m="' + m.id + '"' + (s.roles[r].mods.indexOf(m.id) >= 0 ? ' checked' : '') + (m.id === 'settings' ? ' disabled title="Hanya owner"' : '') + '></td>'; }).join('') + '</tr>';
  });
  h += '<tr><td><b>Lihat modal & laba</b></td>' + Object.keys(s.roles).map(function (r) { return '<td><input type="checkbox" data-r="' + r + '" data-x="cost"' + (s.roles[r].cost ? ' checked' : '') + '></td>'; }).join('') + '</tr>';
  h += '<tr><td><b>Ubah harga di kasir</b></td>' + Object.keys(s.roles).map(function (r) { return '<td><input type="checkbox" data-r="' + r + '" data-x="price"' + (s.roles[r].price ? ' checked' : '') + '></td>'; }).join('') + '</tr>';
  h += '</table></div><button class="btn" data-act="roleSave">Simpan hak akses</button><p class="mu">Membatalkan & meretur transaksi hanya bisa dilakukan Owner dan Manager. Karyawan hanya melihat layar kasir, tugas, SOP dan operasional, tanpa modal & laba.</p></div>';
  if (DB.mode === 'local') h += '<div class="card"><h3>Coba sebagai peran lain (mode demo)</h3><div class="row">' + ['owner', 'manager', 'karyawan'].map(function (r) { return '<button class="btn ' + (ME.role === r ? 'a' : 'o') + ' sm" data-act="demoRole" data-r="' + r + '">' + ROLE_NAMES[r] + '</button>'; }).join('') + '</div></div>';
  return h;
}
ACT.demoRole = function (el) { localStorage.setItem('bt_demo_role', el.dataset.r); demoMe(); toast('Sekarang sebagai ' + ROLE_NAMES[el.dataset.r] + (el.dataset.r === 'owner' ? '' : '. Tombol "Kembali jadi Owner" ada di kanan atas.')); go(el.dataset.r === 'karyawan' ? '#/pos' : '#/dashboard'); };
ACT.roleSave = function () {
  var roles = JSON.parse(JSON.stringify(S().roles));
  Object.keys(roles).forEach(function (r) { roles[r].mods = []; });
  document.querySelectorAll('#roleT input[data-m]').forEach(function (i) { if (i.checked) roles[i.dataset.r].mods.push(i.dataset.m); });
  document.querySelectorAll('#roleT input[data-x]').forEach(function (i) { roles[i.dataset.r][i.dataset.x] = i.checked; });
  saveSettings({ roles: roles });
};
ACT.userEdit = function (el) {
  var u = el.dataset.id ? DB.get('users', el.dataset.id) : { role: 'karyawan', active: true };
  modal(u.id ? 'Ubah pengguna' : 'Pengguna baru', '<div id="usF">' + fld('Email Gmail', '<input name="email" type="email" value="' + esc(u.id || '') + '"' + (u.id ? ' readonly' : '') + '>') + fld('Nama', inp('name', u.name)) +
    fld('Peran', '<select name="role">' + opt(['manager', 'karyawan'].map(function (r) { return { v: r, l: ROLE_NAMES[r] }; }), normRole(u.role)) + '</select>') +
    '<label class="inl"><input type="checkbox" name="active"' + (u.active !== false ? ' checked' : '') + '> Aktif (boleh login)</label></div><div class="row end"><button class="btn" id="usGo">Simpan</button></div>');
  $('usGo').onclick = function () {
    var d = formData('usF'), id = (d.email || '').toLowerCase(); delete d.email;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id)) return toast('Email tidak valid', true);
    var ops = [{ t: 'set', c: 'users', id: id, d: d }]; L.audit(ops, 'Atur pengguna', id, d.role + (d.active ? '' : ' (nonaktif)'));
    DB.commit(ops).then(closeModal);
  };
};

function lines(id, arr, rows) { return '<textarea id="' + id + '" rows="' + (rows || 6) + '">' + esc(arr.join('\n')) + '</textarea>'; }
function stLists() {
  var s = S();
  return '<div class="card"><p class="mu">Satu nilai per baris.</p><div class="grid g3">' + fld('Satuan', lines('lsU', s.units, 10)) + fld('Kategori produk', lines('lsC', s.categories, 10)) + fld('Sumber / kanal penjualan', lines('lsCh', s.channels, 10)) +
    fld('Kategori pelanggan', lines('lsCu', s.custCats)) + fld('Kategori pengeluaran', lines('lsE', s.expenseCats)) + '</div><button class="btn" data-act="lsSave">Simpan</button></div>';
}
ACT.lsSave = function () {
  function g(id) { return $(id).value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
  var d = { units: g('lsU'), categories: g('lsC'), channels: g('lsCh'), custCats: g('lsCu'), expenseCats: g('lsE') };
  if (d.expenseCats.indexOf('Iklan') < 0) d.expenseCats.push('Iklan');
  if (d.expenseCats.indexOf('Komisi') < 0) d.expenseCats.push('Komisi');
  saveSettings(d);
};
function stNomor() {
  var s = S(), pf = s.prefix;
  return '<div class="card" style="max-width:720px"><h3>Awalan nomor transaksi</h3><p class="mu">Format: AWALAN-TAHUNBULANTANGGAL-JAMMENITDETIK, misal ' + esc(pf.sale) + '-' + L.no('sale').split('-').slice(1).join('-') + '</p><div class="fr" id="pfF">' +
    fld('Penjualan', inp('sale', pf.sale)) + fld('Pembelian', inp('purchase', pf.purchase)) + fld('Purchase order', inp('po', pf.po)) + fld('Retur', inp('ret', pf.ret)) + fld('Kemas ulang', inp('repack', pf.repack)) + '</div>' +
    '<h3>Pajak</h3><div class="fr" id="txF">' + fld('Nama pajak', inp('taxName', s.taxName)) + fld('Tarif (%) · isi 0 kalau tidak memungut pajak', inp('taxRate', s.taxRate, 'number')) + '</div>' +
    '<p class="mu">Mata uang: Rupiah (Rp). Harga di kasir belum termasuk pajak; pajak ditambahkan di total.</p><button class="btn" data-act="nmSave">Simpan</button></div>';
}
ACT.nmSave = function () { var t = formData('txF'); saveSettings({ prefix: formData('pfF'), taxName: t.taxName, taxRate: nz(t.taxRate) }); };
function stCheck() {
  var cl = S().checklists;
  return '<div class="card"><p class="mu">Satu tugas per baris.</p><div class="grid g2">' + Object.keys(cl).map(function (k) { return fld(CHECK_NAMES[k] || k, '<textarea class="clT" data-k="' + k + '" rows="7">' + esc(cl[k].join('\n')) + '</textarea>'); }).join('') + '</div><button class="btn" data-act="clSave">Simpan</button></div>';
}
ACT.clSave = function () { var o = {}; document.querySelectorAll('.clT').forEach(function (t) { o[t.dataset.k] = t.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }); saveSettings({ checklists: o }); };

/* ---------- Google Sheets ---------- */
var Sheets = {
  tables: function () {
    var t = {};
    t['Penjualan'] = [['Tanggal', 'No', 'Cabang', 'Kanal', 'Pelanggan', 'Reseller', 'Subtotal', 'Diskon', 'Promo', 'Pajak', 'Total', 'Dibayar', 'Piutang', 'Metode', 'HPP', 'Laba kotor', 'Komisi', 'Status', 'Kasir']];
    t['Item Penjualan'] = [['Tanggal', 'No', 'Produk', 'Jumlah', 'Satuan', 'Harga', 'Diskon', 'Subtotal', 'Jumlah (satuan dasar)', 'HPP']];
    sortBy(DB.all('sales'), function (s) { return s.date; }).forEach(function (s) {
      t['Penjualan'].push([fdt(s.date), s.no, s.branch, s.channel, s.custName, s.refName, s.subtotal, nz(s.disc) + nz(s.promoDisc), s.promo, s.tax, s.total, s.paid, s.due, (s.pays || []).map(function (p) { return p.m + ':' + p.amt; }).join(' '), s.hpp, s.profit, s.commission, s.status, s.byName || s.by]);
      s.items.forEach(function (i) { t['Item Penjualan'].push([fdt(s.date), s.no, i.name, i.qty, i.unit, i.price, i.disc, i.sub, i.base, i.cost]); });
    });
    t['Pembelian'] = [['Tanggal terima', 'No', 'Supplier', 'Status', 'Barang', 'Subtotal', 'Biaya tambahan', 'Diskon', 'Total', 'Dibayar', 'Sisa utang', 'Jatuh tempo']];
    sortBy(DB.all('purchases'), function (p) { return p.recvDate || p.date; }).forEach(function (p) {
      var ex = p.extra || {}; t['Pembelian'].push([fdt(p.recvDate || p.date), p.no, p.supName, p.status, p.items.map(function (i) { return i.name + ' ' + i.qty + ' ' + i.unit; }).join('; '), p.subtotal, nz(ex.ongkir) + nz(ex.bongkar) + nz(ex.lain), p.disc, p.total, p.paid, p.due, p.dueDate ? fdate(p.dueDate) : '']);
    });
    t['Produk & Stok'] = [['SKU', 'Produk', 'Kategori', 'Satuan dasar', 'Stok', 'Stok minimum', 'HPP / satuan dasar', 'Nilai stok', 'Harga eceran', 'Lokasi', 'Aktif']];
    sortBy(DB.all('products'), function (p) { return p.name; }).forEach(function (p) { t['Produk & Stok'].push([p.sku, p.name, p.cat, baseUnit(p), p.stock, p.minStock, p.cost, r2(Math.max(0, nz(p.stock)) * nz(p.cost)), unitsOf(p)[0].retail, p.location, p.active !== false ? 'ya' : 'tidak']); });
    t['Pergerakan Stok'] = [['Tanggal', 'Produk', 'Jenis', 'Referensi', 'Jumlah (satuan dasar)', 'HPP / satuan', 'Nilai', 'Keterangan', 'Oleh']];
    sortBy(DB.all('moves'), function (m) { return m.date; }).forEach(function (m) { var p = prod(m.pid); t['Pergerakan Stok'].push([fdt(m.date), p ? p.name : m.pid, MOVE_TYPES[m.type] || m.type, m.refNo, m.qty, m.cost, r2(m.qty * m.cost), m.note, m.by]); });
    t['Kas'] = [['Tanggal', 'Akun', 'Jenis', 'Kategori', 'Referensi', 'Keterangan', 'Jumlah', 'Oleh']];
    sortBy(DB.all('cash'), function (c) { return c.date; }).forEach(function (c) { t['Kas'].push([fdt(c.date), accName(c.acc), CASH_KINDS[c.kind] || c.kind, c.cat, c.refNo, c.note, c.amt, c.by]); });
    t['Saldo Akun'] = [['Akun', 'Jenis', 'Saldo']].concat(accs().map(function (a) { return [a.name, a.type, a.balance]; }));
    t['Pelanggan'] = [['Nama', 'WhatsApp', 'Alamat', 'Kategori', 'Level', 'Total belanja', 'Transaksi', 'Terakhir beli', 'Poin', 'Piutang', 'Komisi belum dibayar']];
    DB.all('customers').forEach(function (c) { t['Pelanggan'].push([c.name, c.wa, c.addr, c.cat, c.level, c.spent, c.txCount, c.lastBuy ? fdate(c.lastBuy) : '', c.points, c.due, c.comm]); });
    t['Supplier'] = [['Nama', 'Kontak', 'WhatsApp', 'Alamat', 'Tempo (hari)', 'Utang']];
    DB.all('suppliers').forEach(function (s) { t['Supplier'].push([s.name, s.contact, s.wa, s.addr, s.terms, s.due]); });
    var days = {}; DB.all('sales').forEach(function (s) { if (s.status === 'batal') return; var k = dk(s.date), d = days[k] || (days[k] = { n: 0, o: 0, h: 0 }); d.n++; d.o += s.total - s.tax; d.h += s.hpp; });
    t['Ringkasan Harian'] = [['Tanggal', 'Transaksi', 'Omzet', 'HPP', 'Laba kotor']].concat(Object.keys(days).sort().map(function (k) { var d = days[k]; return [k, d.n, d.o, d.h, d.o - d.h]; }));
    return t;
  },
  sync: function (silent) {
    var s = S(); if (!s.sheetsUrl) { if (!silent) toast('Isi alamat Web App Google Sheets dulu', true); return Promise.resolve(); }
    var body = JSON.stringify({ token: s.sheetsToken || '', store: s.storeName, at: new Date().toISOString(), sheets: Sheets.tables() });
    return fetch(s.sheetsUrl, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body })
      .then(function () { localStorage.setItem('bt_sheets_at', Date.now()); if (!silent) toast('Data terkirim ke Google Sheets'); })
      .catch(function (e) { if (!silent) toast('Gagal kirim ke Google Sheets: ' + e.message, true); });
  },
  t: null,
  auto: function () { var s = S(); if (!s.sheetsAuto || !s.sheetsUrl || !isBoss()) return; clearTimeout(Sheets.t); Sheets.t = setTimeout(function () { Sheets.sync(true); }, 30000); }
};
function stSheets() {
  var s = S(), at = localStorage.getItem('bt_sheets_at');
  return '<div class="card" style="max-width:820px"><h3>Sambungkan ke Google Sheets</h3><ol class="mu" style="padding-left:18px">' +
    '<li>Buat Google Sheet baru, lalu buka <b>Ekstensi → Apps Script</b>.</li><li>Hapus isinya, tempel isi file <b>google-sheets/Code.gs</b> dari repositori ini. Ganti <code>TOKEN_RAHASIA</code> dengan kata sandi buatan sendiri.</li>' +
    '<li>Klik <b>Terapkan (Deploy) → Deployment baru → Jenis: Aplikasi web</b>. Jalankan sebagai: <b>Saya</b>. Yang memiliki akses: <b>Siapa saja</b>. Klik Terapkan, izinkan aksesnya.</li>' +
    '<li>Salin <b>URL aplikasi web</b> (berakhiran /exec) ke kolom di bawah, isi token yang sama, lalu klik Kirim sekarang.</li></ol>' +
    '<div id="shF">' + fld('URL aplikasi web (…/exec)', inp('sheetsUrl', s.sheetsUrl, 'url')) + fld('Token (sama dengan di Code.gs)', inp('sheetsToken', s.sheetsToken)) +
    '<label class="inl"><input type="checkbox" name="sheetsAuto"' + (s.sheetsAuto ? ' checked' : '') + '> Kirim otomatis 30 detik setelah ada transaksi (dari perangkat Owner/Manager)</label></div>' +
    '<div class="row" style="margin-top:10px"><button class="btn" data-act="shSave">Simpan</button><button class="btn a" data-act="shSync">Kirim sekarang</button><span class="mu">' + (at ? 'Terakhir dikirim dari perangkat ini: ' + fdt(+at) : '') + '</span></div>' +
    '<p class="mu">Sheet yang dibuat/diperbarui: Penjualan, Item Penjualan, Pembelian, Produk & Stok, Pergerakan Stok, Kas, Saldo Akun, Pelanggan, Supplier, Ringkasan Harian. Data di Sheets adalah salinan untuk diolah/dibaca; data utama tetap di aplikasi.</p></div>';
}
ACT.shSave = function () { saveSettings(formData('shF')); };
ACT.shSync = function () { ACT.shSave(); setTimeout(function () { Sheets.sync(); }, 300); };

/* ---------- backup ---------- */
function stBackup() {
  return '<div class="card" style="max-width:720px"><h3>Backup data</h3><p class="mu">Unduh semua data (yang dimuat di perangkat ini) menjadi satu file JSON. Simpan di Google Drive/laptop secara rutin, misal seminggu sekali.</p><button class="btn" data-act="bkDown">⬇ Unduh backup</button></div>' +
    (ME.role === 'owner' ? '<div class="card" style="max-width:720px"><h3>Pulihkan dari backup</h3><p class="mu">Menulis ulang data dari file backup. Data dengan ID yang sama akan ditimpa.</p><input type="file" accept="application/json" id="bkFile"><button class="btn r" style="margin-top:8px" data-act="bkRestore">Pulihkan</button></div>' : '') +
    (DB.mode === 'local' ? '<div class="card" style="max-width:720px"><h3>Mode demo</h3><p class="mu">Hapus semua data demo dan mulai lagi.</p><div class="row"><button class="btn o" data-act="demoReset" data-x="1">Isi ulang contoh data</button><button class="btn r" data-act="demoReset">Kosongkan semua</button></div></div>' : '');
}
ACT.bkDown = function () {
  var o = { app: 'brastelur-toko', at: new Date().toISOString(), data: {} };
  DB.COLS.forEach(function (c) { o.data[c] = DB.cache[c]; });
  downloadFile('backup-toko-' + dk(Date.now()) + '.json', JSON.stringify(o));
  saveSettings({ lastBackup: Date.now() }, 'Backup diunduh');
};
ACT.bkRestore = function () {
  var f = $('bkFile').files[0]; if (!f) return toast('Pilih file backup', true);
  var r = new FileReader();
  r.onload = function () {
    var o; try { o = JSON.parse(r.result); } catch (e) { return toast('File tidak valid', true); }
    if (!o || o.app !== 'brastelur-toko') return toast('Bukan file backup aplikasi ini', true);
    confirmBox('Pulihkan data dari backup ' + esc(o.at) + '?', 'Pulihkan', function () {
      var ops = [];
      Object.keys(o.data).forEach(function (c) { if (DB.COLS.indexOf(c) < 0) return; Object.keys(o.data[c] || {}).forEach(function (id) { var d = Object.assign({}, o.data[c][id]); delete d.id; delete d._q; ops.push({ t: 'set', c: c, id: id, d: d }); }); });
      DB.commit(ops).then(function () { toast(ops.length + ' data dipulihkan'); render(); });
    });
  };
  r.readAsText(f);
};
ACT.demoReset = function (el) {
  confirmBox(el.dataset.x ? 'Ganti semua data dengan contoh data?' : 'Hapus semua data demo?', 'Ya', function () {
    localStorage.removeItem(DB.LKEY); localStorage.removeItem('bt_cart');
    DB.COLS.forEach(function (c) { DB.cache[c] = {}; });
    if (el.dataset.x) Demo.seed(); else { Demo.base(); DB.saveLocal(); }
    setTimeout(function () { location.hash = '#/dashboard'; location.reload(); }, 400);
  });
};
