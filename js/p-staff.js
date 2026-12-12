/* p-staff.js: halaman untuk karyawan: Tugas saya, SOP & alur kerja */

/* karyawan yang sedang login (dicocokkan dari email di data karyawan) */
function myEmp() {
  var es = DB.all('employees').filter(function (e) { return e.active !== false; });
  var me = es.filter(function (e) { return e.email && e.email.toLowerCase() === String(ME.email).toLowerCase(); })[0];
  if (!me && DB.mode === 'local') me = DB.get('employees', localStorage.getItem('bt_demo_emp')) || (es.filter(function (e) { var u = DB.get('users', e.email); return u && normRole(u.role) === 'karyawan'; })[0] || es[0]);
  return me || null;
}
function taskIsDone(t, day) { return t.repeat === 'harian' ? !!(t.doneDays || {})[day] : !!t.done; }
function myTasks(emp) {
  return DB.all('tasks').filter(function (t) { return !t.emp || (emp && t.emp === emp.id); });
}

page('mytasks', {
  title: 'Tugas saya', short: 'Tugas', icon: '📝',
  render: function (q) {
    var emp = myEmp(), today = dk(Date.now()), list = myTasks(emp);
    var open = list.filter(function (t) { return !taskIsDone(t, today); }), done = list.filter(function (t) { return taskIsDone(t, today); });
    var h = '';
    if (DB.mode === 'local') h += '<div class="card row"><span class="mu">Mode demo, lihat sebagai:</span><select data-ch="myEmpPick" style="width:auto">' + opt(emps().map(function (e) { return { v: e.id, l: e.name }; }), emp && emp.id) + '</select></div>';
    else if (!emp) h += '<div class="card"><b>Akun Anda belum terhubung ke data karyawan.</b><div class="mu">Minta owner/manager mengisi email Anda (' + esc(ME.email) + ') di menu Karyawan → Data karyawan. Sementara ini hanya tugas untuk "Semua" yang tampil.</div></div>';
    var sched = emp && emp.schedule ? emp.schedule[(new Date().getDay() + 6) % 7] : '';
    h += '<div class="grid g3"><div class="stat"><div class="k">Belum selesai</div><div class="v ' + (open.length ? 'warn' : 'ok') + '">' + open.length + '</div></div>' +
      '<div class="stat"><div class="k">Selesai hari ini</div><div class="v">' + done.length + '</div></div>' +
      '<div class="stat"><div class="k">Jadwal hari ini</div><div class="v" style="font-size:18px">' + esc(sched || '-') + '</div></div></div>';
    var row = function (t) { return taskRow(t, today, false); };
    h += '<div class="card"><h3>Tugas yang harus dikerjakan</h3>' + (open.length ? sortBy(open, function (t) { return t.due || '9'; }).map(row).join('') : empty('Semua tugas sudah selesai 👍')) + '</div>';
    if (done.length) h += '<div class="card"><h3>Sudah selesai</h3>' + done.map(row).join('') + '</div>';
    h += '<p class="mu">Centang tugas begitu selesai dikerjakan. Owner/manager langsung melihat siapa yang mencentang dan jam berapa. Checklist buka/tutup toko ada di menu Operasional.</p>';
    return h;
  }
});
ACT.myEmpPick = function (el) { localStorage.setItem('bt_demo_emp', el.value); if (DB.mode === 'local') demoMe(); rerender(); };
/* catatan penyelesaian tugas: tugas harian per tanggal (doneDays), tugas sekali di t.stamp */
function taskStamp(t, day) { return t.repeat === 'harian' ? (t.doneDays || {})[day] || null : (t.done ? (t.stamp || { by: t.doneBy, at: t.doneAt }) : null); }
function taskStampOps(ops, t, day, stamp) {
  if (t.repeat === 'harian') {
    var dd = Object.assign({}, t.doneDays || {});
    if (stamp) dd[day] = stamp; else delete dd[day];
    ops.push({ t: 'rep', c: 'tasks', id: t.id, d: { doneDays: dd } });
  } else ops.push({ t: 'rep', c: 'tasks', id: t.id, d: { done: !!stamp, doneAt: stamp ? stamp.at : 0, doneBy: stamp ? stamp.by : '', stamp: stamp || null } });
}
function taskRow(t, day, boss) {
  var st = taskStamp(t, day), d = !!st, late = !d && t.due && fromDk(t.due) < dayStart(Date.now()), rv = st && st.review;
  var redo = t.redo && t.redo.day === day && !d ? '<div class="alert bad" style="margin:6px 0 0;padding:6px 10px">↺ Diminta ulang oleh ' + esc(t.redo.byName || '') + (t.redo.note ? ': ' + esc(t.redo.note) : '') + '</div>' : '';
  var info = '<div class="mu">' + (t.repeat === 'harian' ? '<span class="tag">setiap hari</span> ' : '') + (t.kind === 'opname' ? '<span class="tag">hitung stok</span> ' : '') + (t.needPhoto ? '<span class="tag">📷 wajib foto</span> ' : '') +
    (t.emp ? (boss ? esc((DB.get('employees', t.emp) || {}).name || '') + ' · ' : '') : 'Untuk semua · ') + (t.due ? '<span class="' + (late ? 'bad' : '') + '">tenggat ' + fdate(fromDk(t.due)) + '</span>' : '') + (t.note ? ' · ' + esc(t.note) : '') +
    (st && st.at ? ' · ✔ ' + esc(st.name || String(st.by || '').split('@')[0]) + ' ' + ftime(st.at) : '') + (rv ? (rv.ok ? ' · <span class="ok">✔ sudah dicek ' + esc(rv.byName || '') + '</span>' : '') : '') + '</div>';
  var ctrl;
  if (d) ctrl = '<input type="checkbox" style="width:22px;height:22px" data-ch="myTaskTick" data-id="' + t.id + '" checked' + (rv && rv.ok ? ' disabled' : '') + '>';
  else if (t.kind === 'opname') ctrl = '<button class="btn sm" data-act="myTaskCount" data-id="' + t.id + '">📋 Hitung</button>';
  else if (t.needPhoto) ctrl = '<label class="btn sm">📷 Foto<input type="file" accept="image/*" capture="environment" data-ch="myTaskPhoto" data-id="' + t.id + '" hidden></label>';
  else ctrl = '<input type="checkbox" style="width:22px;height:22px" data-ch="myTaskTick" data-id="' + t.id + '">';
  return '<div class="check" style="padding:12px 4px;align-items:flex-start">' + ctrl + '<div style="flex:1"><b style="' + (d ? 'text-decoration:line-through;color:var(--mu)' : '') + '">' + esc(t.title) + '</b>' + info + redo +
    (st && st.photo ? '<img src="' + esc(st.photo) + '" data-act="photoView" style="height:64px;border-radius:6px;margin-top:6px;cursor:zoom-in">' : '') +
    (st && st.count ? '<div class="mu">Dihitung ' + Object.keys(st.count).length + ' produk</div>' : '') + '</div>' + (boss ? taskReviewBtns(t, day, st) : '') + '</div>';
}
function myStamp(extra) { var e = myEmp(); return Object.assign({ by: ME.email, name: e ? e.name : ME.name, at: Date.now() }, extra || {}); }
function taskFinish(t, stamp, label) {
  var ops = [], today = dk(Date.now());
  taskStampOps(ops, t, today, stamp);
  if (t.redo && stamp) ops.push({ t: 'upd', c: 'tasks', id: t.id, d: { redo: null } });
  L.audit(ops, label || (stamp ? 'Tugas selesai' : 'Tugas dibatalkan'), t.id, t.title);
  return DB.commit(ops);
}
ACT.myTaskTick = function (el) {
  var t = DB.get('tasks', el.dataset.id); if (!t) return;
  if (el.checked && (t.needPhoto || t.kind === 'opname')) { el.checked = false; return toast(t.kind === 'opname' ? 'Tekan "Hitung" untuk mengisi hasil hitung stok' : 'Tugas ini perlu foto bukti', true); }
  taskFinish(t, el.checked ? myStamp() : null);
};
ACT.myTaskPhoto = function (el) {
  var t = DB.get('tasks', el.dataset.id), f = el.files[0]; if (!t || !f) return;
  resizeImage(f, 640, function (img) { taskFinish(t, myStamp({ photo: img }), 'Tugas selesai (foto)').then(function () { toast('Tugas selesai, foto terkirim'); }); });
};
ACT.photoView = function (el) { modal('Foto', '<img src="' + esc(el.getAttribute('src')) + '" style="width:100%;border-radius:8px">'); };
/* tugas hitung stok: karyawan mengisi jumlah fisik, manager yang menerapkan sebagai stock opname */
ACT.myTaskCount = function (el) {
  var t = DB.get('tasks', el.dataset.id), ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false && (!t.cat || p.cat === t.cat); }), function (p) { return (p.cat || '') + p.name; });
  modal('Hitung stok' + (t.cat ? ': ' + esc(t.cat) : ''), '<p class="mu">Hitung barang yang ada di rak & gudang. Isi jumlahnya dalam satuan yang tertulis (boleh pakai koma). Kosongkan kalau tidak dihitung.</p>' +
    '<div id="tcF">' + ps.map(function (p) {
      var u = unitsOf(p), big = u.filter(function (x) { return x.f > 1; }).sort(function (a, b) { return b.f - a.f; })[0];
      return '<div class="row" style="flex-wrap:nowrap;border-bottom:1px solid var(--line);padding:6px 0"><span style="flex:1">' + esc(p.name) + '<div class="mu">' + esc(p.location || '') + '</div></span>' +
        (big ? '<input type="number" step="any" min="0" inputmode="decimal" data-p="' + p.id + '" data-f="' + big.f + '" placeholder="' + esc(big.n) + '" style="width:80px">' : '') +
        '<input type="number" step="any" min="0" inputmode="decimal" data-p="' + p.id + '" data-f="1" placeholder="' + esc(u[0].n) + '" style="width:80px"></div>';
    }).join('') + '</div>' + fld('Catatan', '<input id="tcN" placeholder="misal: 1 karung bocor">') + '<button class="btn big g" id="tcGo">Kirim hasil hitung</button>');
  $('tcGo').onclick = function () {
    var cnt = {}; document.querySelectorAll('#tcF input').forEach(function (i) { if (i.value !== '') cnt[i.dataset.p] = r2(nz(cnt[i.dataset.p]) + nz(i.value) * nz(i.dataset.f)); });
    if (!Object.keys(cnt).length) return toast('Isi minimal satu produk', true);
    taskFinish(t, myStamp({ count: cnt, note: $('tcN').value }), 'Hitung stok').then(function () { closeModal(); toast('Hasil hitung terkirim ke manager'); });
  };
};

/* ---------- SOP & alur kerja ---------- */
var SOP_CATS = ['Kasir & penjualan', 'Gudang & stok', 'Kebersihan & kerapian', 'Pelayanan pelanggan', 'Keuangan', 'Umum'];
var SOP_SAMPLES = [['sp1', 'Membuka toko', 'Umum', 'Toko siap melayani tepat waktu, bersih dan rapi', 'Setiap pagi, 15 menit sebelum jam buka', ['Datang 15 menit sebelum jam buka, pakai seragam & name tag', 'Buka pintu, nyalakan lampu dan kipas/AC', 'Buka laci kasir di menu Kasir → Laci: hitung uang modal, ketik jumlahnya', 'Cek telur di rak depan: pisahkan yang retak/pecah dan laporkan lewat tombol "Lapor rusak/hilang" di Kasir', 'Lap etalase dan timbangan, pastikan timbangan menunjuk nol', 'Centang Checklist pembukaan toko di menu Operasional'], 'Jangan membuka toko sebelum laci kasir dihitung.'],
        ['sp2', 'Melayani pembeli di kasir', 'Kasir & penjualan', 'Transaksi cepat, benar dan tercatat', 'Setiap ada pembeli', ['Sapa pembeli dengan salam dan senyum', 'Tanyakan nama/nomor WA bila pelanggan tetap, pilih di kolom pelanggan', 'Scan barcode atau cari produk, pilih satuannya (butir/rak/kg/liter/karung)', 'Sebutkan total, terima uang, pilih metode bayar (tunai/transfer/QRIS, bisa digabung)', 'QRIS & transfer: tunggu notifikasi berhasil di HP toko sebelum barang diserahkan', 'Kalau bayar belakangan, tekan "Bayar nanti (tempo)" dan pastikan nomor WA pelanggan benar', 'Cetak nota atau kirim nota lewat WhatsApp'], 'Dilarang memberi diskon di luar promo tanpa izin manager.'],
        ['sp3', 'Telur pecah / barang rusak / hilang', 'Gudang & stok', 'Stok di aplikasi sama dengan stok di rak', 'Setiap menemukan barang rusak, pecah, kedaluwarsa atau kurang', ['Pisahkan barang yang rusak dari rak jual', 'Buka Kasir → tombol "Lapor rusak/hilang"', 'Pilih produk, jenis (rusak / kedaluwarsa / hilang), isi jumlah dan satuannya', 'Tulis penyebab singkat (misal: jatuh saat bongkar, retak dari supplier)', 'Simpan. Stok otomatis berkurang dan owner melihat laporannya di dashboard', 'Kalau rusak dari supplier, foto dan simpan barangnya untuk diretur'], 'Jangan membuang barang rusak dari supplier sebelum dicek manager.'],
        ['sp4', 'Menerima barang dari supplier', 'Gudang & stok', 'Barang yang masuk sesuai pesanan dan tercatat', 'Saat barang supplier datang', ['Cocokkan surat jalan dengan PO (jenis, jumlah, ukuran)', 'Hitung dan periksa kualitas: telur retak, karung bocor, tanggal kedaluwarsa', 'Catat yang kurang/rusak di surat jalan dan minta tanda tangan sopir', 'Manager/owner input penerimaan di menu Pembelian', 'Susun barang baru di BELAKANG barang lama (yang lama dijual duluan)'], 'Barang lama harus keluar lebih dulu (FIFO).'],
        ['sp5', 'Menutup toko & setor uang', 'Keuangan', 'Uang di laci cocok dengan catatan kasir', 'Setiap malam saat tutup', ['Hitung uang di laci per pecahan', 'Buka Kasir → Laci → Tutup laci, ketik jumlah uang yang dihitung', 'Kalau ada selisih, tulis penyebabnya dan lapor ke manager', 'Masukkan uang setoran ke amplop, serahkan ke manager/owner', 'Matikan lampu, kunci pintu, centang Checklist penutupan toko'], 'Jangan menutup laci tanpa menghitung uang fisik.'],
        ['sp6', 'Mengemas ulang kurma', 'Gudang & stok', 'Kemasan rapi, berat tepat, stok tercatat', 'Saat stok pack menipis', ['Cuci tangan, pakai sarung tangan dan masker', 'Timbang tiap pack: 1 kg / 500 g / 250 g (toleransi +5 g)', 'Tempel label dan barcode', 'Catat di Persediaan → Kemas ulang: jumlah curah yang dipakai, jumlah pack jadi dan susut', 'Simpan pack di etalase kurma, sisa curah ke gudang sejuk']],
  ['al1', 'Alur pesanan WhatsApp sampai diantar', 'Pelayanan pelanggan', 'Pesanan online tercatat, dikemas, diantar dan dibayar tanpa terlewat', 'Setiap ada pesanan lewat WhatsApp / Instagram', ['Admin/Kasir: balas chat, pastikan barang, jumlah, alamat dan cara bayar', 'Kasir: buat transaksi di Kasir, pilih sumber WhatsApp, isi alamat kirim dan ongkir', 'Kasir: kirim nota digital ke pelanggan lewat tombol WA', 'Gudang: kemas pesanan, cek ulang isi dengan nota', 'Pengantar: buka menu Antar → Berangkat, kabari pelanggan', 'Pengantar: setelah sampai, foto bukti, terima uang bila bayar di tempat, tekan Sudah sampai', 'Kasir: pastikan uang antar masuk laci / transfer sudah masuk rekening'], 'Pesanan yang belum dibayar wajib dicatat sebagai tempo atas nama pelanggan.', 'alur'],
  ['al2', 'Alur pembelian ke supplier sampai lunas', 'Gudang & stok', 'Barang datang sesuai pesanan, stok dan utang tercatat, dibayar tepat waktu', 'Saat stok menyentuh batas minimum', ['Owner/Manager: cek peringatan stok minimum, buat PO di menu Pembelian', 'Owner/Manager: kirim PO ke supplier lewat WA', 'Karyawan: saat barang datang, cocokkan dengan PO lalu input di menu Barang masuk (foto nota)', 'Aplikasi: laporan barang masuk terkirim ke grup WA', 'Manager: cek dan setujui barang masuk, stok bertambah otomatis', 'Keuangan: bayar sebelum jatuh tempo di Pembelian → Utang supplier', 'Keuangan: kirim bukti bayar ke supplier dan grup WA'], 'Barang rusak / kurang dari supplier dicatat sebagai retur, jangan dihapus.', 'alur'],
  ['al3', 'Alur kasbon karyawan', 'Keuangan', 'Kasbon tercatat dan memotong gaji secara otomatis', 'Saat karyawan membutuhkan kasbon', ['Karyawan: ajukan di menu Kasbon, isi jumlah dan keperluan', 'Owner/Manager: periksa sisa gaji berjalan, setujui atau tolak', 'Owner/Manager: serahkan uang dan tandai Dibayar (pilih dari laci atau rekening)', 'Aplikasi: kasbon terkirim ke absensi dan memotong sisa gaji', 'Saat gajian: bayarkan sisa gaji sesuai rekap absensi'], '', 'alur'],
  ['al4', 'Alur shift kasir & setor uang', 'Keuangan', 'Uang laci selalu cocok antara pergantian shift', 'Setiap pergantian shift dan tutup toko', ['Kasir shift 1: buka laci dan hitung modal awal', 'Kasir shift 1: saat ganti shift, buka Laporan shift: hitung uang besar, uang kecil dan pengeluaran laci', 'Kasir shift 1: kirim laporan shift ke grup WA', 'Kasir shift 2: hitung ulang uang laci, lanjutkan dengan modal yang sama', 'Kasir terakhir: tutup laci, setor uang besar ke owner / rekening', 'Owner: cek selisih di Keuangan → Laci kasir'], 'Selisih lebih dari Rp5.000 wajib dilaporkan hari itu juga.', 'alur']
];
function sopDoc(x, read) { return { title: x[1], cat: x[2], goal: x[3], when: x[4], steps: x[5], note: x[6] || '', kind: x[7] || 'sop', role: 'semua', active: true, read: read || {}, updated: Date.now() }; }
var SOP_KINDS = [{ v: 'sop', l: 'SOP' }, { v: 'alur', l: 'Alur kerja' }];
function sopKind(s) { return s.kind === 'alur' ? 'alur' : 'sop'; }
page('sop', {
  title: 'SOP & alur kerja', short: 'SOP', icon: '📘',
  render: function (q) {
    var boss = isBoss(), emp = myEmp(), cat = q.cat || '', kind = q.kind || '';
    var list = sortBy(DB.all('sops').filter(function (s) { return (boss || s.active !== false) && (!cat || s.cat === cat) && (!kind || sopKind(s) === kind) && (boss || !s.role || s.role === 'semua' || s.role === ME.role); }), function (s) { return (s.cat || '') + (s.order || 0) + s.title; });
    var tab = function (v, l) { return '<a class="btn ' + (kind === v ? '' : 'o ') + 'sm" href="' + link('sop', { cat: cat, kind: v }) + '">' + l + '</a>'; };
    var h = '<div class="card row">' + tab('', 'Semua') + tab('sop', '📘 SOP') + tab('alur', '🔀 Alur kerja') + '<span class="sp"></span>' +
      (boss ? '<button class="btn a" data-act="sopEdit" data-kind="sop">+ SOP baru</button><button class="btn a" data-act="sopEdit" data-kind="alur">+ Alur kerja baru</button>' : '') +
      '<select data-ch="sopCat" style="width:auto">' + opt(SOP_CATS, cat, 'Semua kategori') + '</select></div>' +
      '<p class="mu" style="margin:-4px 2px 10px"><b>SOP</b> = cara baku mengerjakan satu pekerjaan. <b>Alur kerja</b> = urutan proses dari awal sampai selesai, siapa mengerjakan apa. Ketuk judul untuk membaca langkah-langkahnya.</p>';
    var missing = SOP_SAMPLES.filter(function (x) { return !DB.all('sops').some(function (s) { return s.title === x[1]; }); });
    if (boss && missing.length) h += '<div class="alert warn">Tersedia ' + missing.length + ' contoh SOP & alur kerja toko (buka toko, kasir, telur pecah, terima barang, tutup & setor, kemas ulang, pesanan WA, pembelian, kasbon, shift kasir). <button class="btn sm" data-act="sopSeed">Pasang contoh</button> <span class="mu">— bisa diubah atau dihapus setelahnya.</span></div>';
    if (!list.length) return h + '<div class="card">' + empty(kind === 'alur' ? 'Belum ada alur kerja' : 'Belum ada SOP') + '</div>';
    var who = emp ? emp.id : ME.email;
    h += '<div class="grid g2">' + list.map(function (s) {
      var readers = s.read || {}, n = Object.keys(readers).length, mine = readers[who];
      return '<div class="card"><div class="row"><span class="tag ' + (sopKind(s) === 'alur' ? 'info' : '') + '">' + (sopKind(s) === 'alur' ? '🔀 Alur kerja' : '📘 SOP') + '</span><span class="tag">' + esc(s.cat || 'Umum') + '</span>' + (s.active === false ? '<span class="tag bad">nonaktif</span>' : '') + '<span class="sp"></span>' + (mine ? '<span class="tag ok">✔ sudah paham</span>' : '<span class="tag warn">belum dibaca</span>') + '</div>' +
        '<h3 style="margin:8px 0 4px"><a href="#" data-act="sopView" data-id="' + s.id + '">' + esc(s.title) + '</a></h3><div class="mu">' + (s.steps || []).length + ' langkah' + (s.goal ? ' · ' + esc(s.goal) : '') + (boss ? ' · dipahami ' + n + ' orang' : '') + '</div></div>';
    }).join('') + '</div>';
    if (boss) {
      var es = emps(), all = DB.all('sops').filter(function (s) { return s.active !== false; });
      h += '<div class="card"><h3>Siapa yang sudah membaca SOP</h3><div class="tw"><table><tr><th>Karyawan</th><th>Sudah paham</th><th>Belum</th></tr>' + es.map(function (e) {
        var miss = all.filter(function (s) { return !(s.read || {})[e.id]; });
        return '<tr><td>' + esc(e.name) + '</td><td>' + (all.length - miss.length) + '/' + all.length + '</td><td class="mu">' + esc(miss.map(function (s) { return s.title; }).join(', ')) + '</td></tr>';
      }).join('') + '</table></div></div>';
    }
    return h;
  }
});
ACT.sopCat = function (el) { go(link('sop', { cat: el.value, kind: parseHash().q.kind || '' })); };
ACT.sopSeed = function () {
  if (!isBoss()) return;
  var have = DB.all('sops').map(function (s) { return s.title; });
  var ops = SOP_SAMPLES.filter(function (x) { return have.indexOf(x[1]) < 0; }).map(function (x) { var d = sopDoc(x); d.by = ME.email; return { t: 'set', c: 'sops', id: newId(), d: d }; });
  var n = ops.length; if (!n) return;
  L.audit(ops, 'Pasang contoh SOP & alur kerja', n + ' dokumen');
  DB.commit(ops).then(function () { toast(n + ' contoh dipasang. Sesuaikan isinya dengan kebiasaan toko Anda.'); });
};
function sopStep(x) { var m = /^([^:]{2,30}):\s+(.+)$/.exec(x); return m ? '<b>' + esc(m[1]) + '</b><br>' + esc(m[2]) : esc(x); }
ACT.sopView = function (el) {
  var s = DB.get('sops', el.dataset.id), emp = myEmp(), who = emp ? emp.id : ME.email, mine = (s.read || {})[who];
  modal(esc(s.title), (s.goal ? '<p><b>Tujuan:</b> ' + esc(s.goal) + '</p>' : '') + (s.when ? '<p><b>Kapan:</b> ' + esc(s.when) + '</p>' : '') +
    '<div class="flow">' + (s.steps || []).map(function (x, i) { return '<div class="st"><div class="no">' + (i + 1) + '</div><div class="tx">' + sopStep(x) + '</div></div>'; }).join('') + '</div>' +
    (s.note ? '<div class="card flat" style="background:#fbf6e8"><b>Penting:</b> ' + esc(s.note) + '</div>' : '') +
    '<div class="row end">' + (isBoss() ? '<button class="btn o" id="sopEd">Ubah</button><span class="sp"></span>' : '') + (mine ? '<span class="tag ok">✔ Anda sudah menandai paham (' + fdate(mine.at) + ')</span>' : '<button class="btn a" id="sopOk">Saya sudah membaca & paham</button>') + '</div>');
  if ($('sopOk')) $('sopOk').onclick = function () {
    var r = Object.assign({}, s.read || {}); r[who] = { by: ME.email, name: emp ? emp.name : ME.name, at: Date.now() };
    DB.commit([{ t: 'rep', c: 'sops', id: s.id, d: { read: r } }]).then(function () { closeModal(); toast('Terima kasih, tercatat'); });
  };
  if ($('sopEd')) $('sopEd').onclick = function () { ACT.sopEdit({ dataset: { id: s.id } }); };
};
ACT.sopEdit = function (el) {
  var s = el.dataset.id ? DB.get('sops', el.dataset.id) : { cat: 'Umum', role: 'semua', steps: [], kind: el.dataset.kind || 'sop' }, al = sopKind(s) === 'alur';
  modal((s.id ? 'Ubah ' : 'Buat ') + (al ? 'alur kerja' : 'SOP'), '<div id="sopF">' + fld('Judul', inp('title', s.title)) +
    '<div class="fr">' + fld('Jenis', '<select name="kind">' + opt(SOP_KINDS, sopKind(s)) + '</select>') + fld('Kategori', '<select name="cat">' + opt(SOP_CATS, s.cat) + '</select>') + fld('Untuk', '<select name="role">' + opt([{ v: 'semua', l: 'Semua' }, { v: 'karyawan', l: 'Karyawan' }, { v: 'manager', l: 'Manager' }], s.role) + '</select>') + '</div>' +
    fld('Tujuan', inp('goal', s.goal)) + fld('Kapan dilakukan', inp('when', s.when)) +
    fld('Langkah-langkah (satu baris = satu langkah)' + (al ? '. Tulis siapa yang mengerjakan di depan, misal: <i>Kasir: buat transaksi…</i>' : ''), '<textarea name="steps" rows="8">' + esc((s.steps || []).join('\n')) + '</textarea>') +
    fld('Catatan penting / larangan', inp('note', s.note)) +
    '<label class="check"><input type="checkbox" name="active"' + (s.active === false ? '' : ' checked') + '> Aktif</label></div>' +
    '<div class="row end">' + (s.id ? '<button class="btn r" id="sopDel">Hapus</button><span class="sp"></span>' : '') + (s.id ? '<label class="check" style="margin-right:auto"><input type="checkbox" id="sopReset"> Minta semua membaca ulang</label>' : '') + '<button class="btn" id="sopGo">Simpan</button></div>');
  $('sopGo').onclick = function () {
    var d = formData('sopF'); if (!d.title) return toast('Isi judul', true);
    d.steps = String(d.steps || '').split('\n').map(function (x) { return x.replace(/^\s*\d+[.)]\s*/, '').trim(); }).filter(Boolean);
    d.active = !!d.active; d.updated = Date.now(); d.by = ME.email;
    var ops = [{ t: s.id ? 'upd' : 'set', c: 'sops', id: s.id || newId(), d: d }];
    if (s.id && $('sopReset') && $('sopReset').checked) ops.push({ t: 'rep', c: 'sops', id: s.id, d: { read: {} } });
    DB.commit(ops).then(function () { closeModal(); toast((d.kind === 'alur' ? 'Alur kerja' : 'SOP') + ' tersimpan'); });
  };
  if ($('sopDel')) $('sopDel').onclick = function () { DB.del('sops', s.id).then(closeModal); };
};
