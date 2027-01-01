/* p-team.js: data karyawan, penilaian kinerja, jadwal kerja, tugas, aktivitas transaksi */
var DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
function emps() { return sortBy(DB.all('employees').filter(function (e) { return e.active !== false; }), function (e) { return e.name; }); }
page('team', {
  title: 'Karyawan', icon: '🧑‍🤝‍🧑',
  render: function (q) {
    var t = q.tab || 'nilai';
    return tabs('team', t, [['nilai', 'Penilaian kinerja'], ['langgar', 'Pelanggaran'], ['jadwal', 'Jadwal kerja'], ['tugas', 'Tugas'], ['data', 'Data karyawan'], ['aktivitas', 'Aktivitas transaksi']]) +
      ({ nilai: tmPerf, langgar: tmLanggar, jadwal: tmSched, tugas: tmTasks, data: tmData, aktivitas: tmActivity }[t] || tmPerf)(q);
  }
});
function tmData() {
  var list = sortBy(DB.all('employees'), function (e) { return e.name; }), s = S();
  var h = '<div class="card row"><button class="btn a" data-act="empEdit">+ Karyawan</button>' + (s.absensiUrl ? '<a class="btn o" target="_blank" rel="noopener" href="' + esc(s.absensiUrl) + '">Buka aplikasi absensi ↗</a>' : '<span class="mu">Absensi memakai aplikasi terpisah (BRAS TELUR Absensi). Isi alamatnya di Pengaturan agar ada tombol pintas di sini.</span>') + '</div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Nama</th><th>Jabatan</th><th>WhatsApp</th><th>Email login aplikasi</th><th>Hak akses</th><th>Mulai kerja</th><th></th></tr>';
  list.forEach(function (e) {
    var u = e.email ? DB.get('users', e.email.toLowerCase()) : null;
    h += '<tr><td><b>' + esc(e.name) + '</b>' + (e.active === false ? ' <span class="tag">nonaktif</span>' : '') + '</td><td>' + esc(e.position || '') + '</td><td>' + esc(e.wa || '') + '</td><td>' + esc(e.email || '-') + '</td><td>' + (u ? '<span class="tag ok">' + esc(ROLE_NAMES[u.role] || u.role) + '</span>' : '<span class="mu">belum</span>') + '</td>' +
      '<td>' + (e.joined ? fdate(fromDk(e.joined)) : '-') + '</td><td><button class="btn o sm" data-act="empEdit" data-id="' + e.id + '">Ubah</button></td></tr>';
  });
  return h + '</table>' + (list.length ? '' : empty('Belum ada karyawan')) + '</div></div><p class="mu">Hak akses aplikasi (Manager atau Karyawan) diatur owner di Pengaturan → Pengguna & hak akses.</p>';
}
ACT.empEdit = function (el) {
  var e = el.dataset.id ? DB.get('employees', el.dataset.id) : { active: true };
  modal(e.id ? 'Ubah karyawan' : 'Karyawan baru', '<div id="emF"><div class="fr">' + fld('Nama', inp('name', e.name)) + fld('Jabatan', inp('position', e.position, 'text', 'placeholder="Kasir / Gudang / Kurir"')) + fld('No. WhatsApp', inp('wa', e.wa, 'tel')) +
    fld('Email Gmail (untuk login)', inp('email', e.email, 'email')) + fld('Mulai kerja', inp('joined', e.joined, 'date')) + (ME.role === 'owner' ? fld('Gaji pokok / bulan', inp('salary', e.salary, 'number')) : '') + '</div>' +
    fld('Catatan', inp('note', e.note)) + '<label class="inl"><input type="checkbox" name="active"' + (e.active !== false ? ' checked' : '') + '> Masih bekerja</label><label class="inl"><input type="checkbox" name="atm"' + (e.atm ? ' checked' : '') + '> 🏧 Petugas setor tunai (boleh mencatat setoran ke rekening)</label><label class="inl"><input type="checkbox" name="recv"' + (e.recv ? ' checked' : '') + '> 💵 Penerima setoran kasir (boleh menerima uang besar dari kasir saat tutup shift)</label></div><div class="row end"><button class="btn" id="emGo">Simpan</button></div>');
  $('emGo').onclick = function () {
    var d = formData('emF'); if (!d.name) return toast('Isi nama', true); d.email = (d.email || '').toLowerCase();
    var ops = [{ t: e.id ? 'upd' : 'set', c: 'employees', id: e.id || newId(), d: d }]; L.audit(ops, e.id ? 'Ubah karyawan' : 'Tambah karyawan', d.name);
    DB.commit(ops).then(closeModal);
  };
};

/* ---------- penilaian kinerja ---------- */
var PV = {};
/* ---------- penilaian kinerja BULANAN (skor 1-5) ----------
   disimpan di koleksi perf: { kind: 'bulan', emp, month: 'YYYY-MM', day: 'YYYY-MM-01', <poin>: 1..5, note }
   data lama (penilaian harian, tanpa kind) tetap tampil di rekap bila bulan itu belum dinilai bulanan. */
var PERF_M = [
  ['disiplin', 'Kedisiplinan', 'Terlambat, main HP saat kerja', 'Selalu tepat waktu, HP disimpan', 'Sering terlambat / main HP'],
  ['pakaian', 'Pakaian / kerapian', 'Tidak berseragam', 'Selalu berseragam rapi', 'Sering tidak berseragam'],
  ['kebersihan', 'Kebersihan toko', 'Toko kurang bersih', 'Area selalu bersih tanpa diingatkan', 'Jadwal bersih sering tidak dikerjakan'],
  ['layanan', 'Pelayanan', 'Cara melayani', 'Ramah, sigap, ada pujian pembeli', 'Ada keluhan / sering cuek'],
  ['kas', 'Ketelitian kas', 'Selisih laci', 'Tidak ada selisih di shift-nya', 'Sering selisih di atas batas'],
  ['barang', 'Ketelitian barang', 'Lupa lapor barang masuk, selisih stok, telur pecah', 'Input lengkap, telur pecah sedikit', 'Sering lupa input, banyak yang pecah'],
  ['inisiatif', 'Inisiatif', 'Sortir / isi etalase tanpa disuruh', 'Etalase tidak pernah kosong, aktif tanpa disuruh', 'Selalu menunggu disuruh']];
var PERF_K = PERF_M.map(function (k) { return [k[0], k[1]]; });
var LG_TOL = 50000; // batas selisih kas (Rp)
function pfMonthRange(m) { var y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1; return { from: new Date(y, mo, 1).getTime(), to: new Date(y, mo + 1, 1).getTime() - 1 }; }
function pfRec(emp, m) { return DB.all('perf').filter(function (r) { return r.kind === 'bulan' && r.emp === emp && r.month === m; })[0] || null; }
// data aplikasi untuk usulan skor ketelitian kas & barang
function pfAuto(e, m) {
  var R = pfMonthRange(m), em = (e.email || '').toLowerCase(), o = { shifts: 0, over: 0, sumDiff: 0, rusak: 0, rusakVal: 0, hilang: 0 };
  if (!em) return null;
  DB.all('shifts').forEach(function (s) { if (!s.closed || s.void || String(s.by || '').toLowerCase() !== em || nz(s.closeAt) < R.from || nz(s.closeAt) > R.to) return; o.shifts++; var d = nz(s.closeDiff); if (Math.abs(d) > LG_TOL) o.over++; if (d < 0) o.sumDiff += d; });
  DB.all('moves').forEach(function (mv) { if (String(mv.by || '').toLowerCase() !== em || mv.date < R.from || mv.date > R.to || mv.kor) return; if (mv.type === 'rusak') { o.rusak++; o.rusakVal += -nz(mv.qty) * nz(mv.cost); } if (mv.type === 'hilang') o.hilang++; });
  o.kas = !o.shifts ? 0 : o.over === 0 ? 5 : o.over / o.shifts <= 0.1 ? 4 : o.over / o.shifts <= 0.25 ? 3 : o.over / o.shifts <= 0.5 ? 2 : 1;
  var bad = o.rusak + o.hilang * 2; o.barang = bad === 0 ? 5 : bad <= 2 ? 4 : bad <= 5 ? 3 : bad <= 9 ? 2 : 1;
  return o;
}
function tmPerf(q) {
  var m = q.m || dk(Date.now()).slice(0, 7), es = emps();
  var h = '<div class="card"><div class="row"><b>Penilaian kinerja bulanan</b><input type="month" value="' + m + '" data-ch="pfMonth" style="width:auto"><span class="mu">Skor 1 (kurang) – 5 (sangat baik), dinilai sekali per bulan.</span></div>' +
    '<details style="margin-top:6px"><summary class="mu">Panduan skor tiap poin</summary><div class="tw"><table><tr><th>Poin</th><th>Yang diukur</th><th>Skor 5</th><th>Skor 1</th></tr>' + PERF_M.map(function (k) { return '<tr><td><b>' + k[1] + '</b></td><td>' + k[2] + '</td><td>' + k[3] + '</td><td>' + k[4] + '</td></tr>'; }).join('') + '</table></div>' +
    '<p class="mu" style="font-size:12px">Ketelitian kas & barang diusulkan otomatis dari data aplikasi (selisih laci di atas ' + rp(LG_TOL) + ', barang rusak/hilang yang dicatat karyawan itu). Poin lain dari pengamatan owner. Kejadian yang melanggar aturan dicatat di tab <b>Pelanggaran</b>, bukan di sini.</p></details></div>';
  if (!es.length) return h + '<div class="alert">Tambahkan karyawan dulu di tab "Data karyawan".</div>';
  es.forEach(function (e) {
    var r = pfRec(e.id, m) || {}, key = e.id + m, v = PV[key] || r, a = pfAuto(e, m), lg = DB.all('perf').filter(function (x) { return x.kind === 'langgar' && x.emp === e.id && (x.day || '').slice(0, 7) === m && !x.void; });
    h += '<div class="card"><div class="row"><b style="flex:1">' + esc(e.name) + '</b><span class="mu">' + esc(e.position || '') + '</span>' + (lg.length ? '<a class="tag bad" href="' + link('team', { tab: 'langgar', emp: e.id, m: m }) + '">' + lg.length + ' pelanggaran</a>' : '') + (r.id ? '<span class="tag ok">sudah dinilai</span>' : '') + '</div>';
    PERF_M.forEach(function (k) {
      var sug = a && (k[0] === 'kas' || k[0] === 'barang') ? a[k[0]] : 0, cur = nz(v[k[0]]);
      h += '<div class="row" style="margin-top:6px;align-items:flex-start"><span style="width:160px">' + k[1] + '<div class="mu" style="font-size:11px">' + esc(k[2]) + '</div></span><span class="score">' + [1, 2, 3, 4, 5].map(function (n) { return '<button class="' + (cur === n ? 'on' : '') + '" data-act="pfSet" data-e="' + e.id + '" data-d="' + m + '" data-k="' + k[0] + '" data-v="' + n + '">' + n + '</button>'; }).join('') + '</span>' +
        (sug ? '<span class="mu" style="font-size:12px">usulan <b>' + sug + '</b> · ' + (k[0] === 'kas' ? a.shifts + ' shift, ' + a.over + ' selisih > ' + rp(LG_TOL) + (a.sumDiff ? ', kurang total ' + rp(-a.sumDiff) : '') : a.rusak + ' rusak/pecah' + (a.rusakVal ? ' (' + rp(a.rusakVal) + ')' : '') + ', ' + a.hilang + ' hilang') + (cur ? '' : ' <a href="#" data-act="pfSug" data-e="' + e.id + '" data-d="' + m + '" data-k="' + k[0] + '" data-v="' + sug + '">pakai</a>') + '</span>' : '') + '</div>';
    });
    h += '<div class="row" style="margin-top:6px"><input placeholder="Catatan bulan ini (opsional)" id="pfN_' + e.id + '" value="' + esc(v.note || '') + '" style="flex:1"><button class="btn sm" data-act="pfSave" data-e="' + e.id + '" data-d="' + m + '">Simpan</button></div></div>';
  });
  // rekap beberapa bulan
  var months = []; for (var i = 0; i < 6; i++) { var d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 - i, 1); months.push(dk(d.getTime()).slice(0, 7)); }
  h += '<div class="card"><h3>Rekap ' + esc(m) + '</h3><div class="tw"><table><tr><th>Karyawan</th>' + PERF_K.map(function (k) { return '<th class="num">' + k[1] + '</th>'; }).join('') + '<th class="num">Rata-rata</th><th class="num">Pelanggaran</th><th class="num">Transaksi kasir</th></tr>';
  var R = pfMonthRange(m), rows = es.map(function (e) {
    var r = pfRec(e.id, m), sc = {}, tot = 0, n = 0, old = false;
    if (!r) { var ds = DB.all('perf').filter(function (x) { return !x.kind && x.emp === e.id && (x.day || '').slice(0, 7) === m; }); if (ds.length) { old = true; r = {}; PERF_K.forEach(function (k) { var vs = ds.filter(function (x) { return x[k[0]]; }); if (vs.length) r[k[0]] = sum(vs, function (x) { return x[k[0]]; }) / vs.length; }); } }
    PERF_K.forEach(function (k) { if (r && r[k[0]]) { sc[k[0]] = r[k[0]]; tot += r[k[0]]; n++; } });
    var tx = e.email ? DB.all('sales').filter(function (s) { return s.by === e.email && s.status !== 'batal' && s.date >= R.from && s.date <= R.to; }).length : 0;
    var lg = DB.all('perf').filter(function (x) { return x.kind === 'langgar' && x.emp === e.id && (x.day || '').slice(0, 7) === m && !x.void; }).length;
    return { e: e, sc: sc, all: n ? tot / n : 0, old: old, tx: tx, lg: lg };
  });
  sortBy(rows, function (x) { return -x.all; }).forEach(function (x) {
    h += '<tr><td><b>' + esc(x.e.name) + '</b>' + (x.old ? '<div class="mu" style="font-size:11px">dari penilaian harian lama</div>' : '') + '</td>' + PERF_K.map(function (k) { return '<td class="num">' + (x.sc[k[0]] ? num(x.sc[k[0]], 1) : '-') + '</td>'; }).join('') +
      '<td class="num"><b class="' + (x.all && x.all < 3 ? 'bad' : x.all >= 4 ? 'ok' : '') + '">' + (x.all ? num(x.all, 2) : '-') + '</b></td><td class="num ' + (x.lg ? 'bad' : '') + '">' + x.lg + '</td><td class="num">' + x.tx + '</td></tr>';
  });
  h += '</table></div><div class="row end" style="margin-top:6px"><button class="btn o sm" data-act="pfCopy" data-d="' + m + '">📋 Salin rekap untuk WhatsApp</button></div>';
  // tren rata-rata 6 bulan
  h += '<h4>Rata-rata 6 bulan terakhir</h4><div class="tw"><table><tr><th>Karyawan</th>' + months.slice().reverse().map(function (x) { return '<th class="num">' + x + '</th>'; }).join('') + '</tr>' +
    es.map(function (e) { return '<tr><td>' + esc(e.name) + '</td>' + months.slice().reverse().map(function (x) { var r = pfRec(e.id, x), vs = r ? PERF_K.map(function (k) { return nz(r[k[0]]); }).filter(Boolean) : []; return '<td class="num">' + (vs.length ? num(sum(vs, function (v) { return v; }) / vs.length, 2) : '-') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  return h + '</div>';
}
ACT.pfMonth = function (el) { go(link('team', { tab: 'nilai', m: el.value })); };
ACT.pfSet = function (el) {
  var key = el.dataset.e + el.dataset.d, r = pfRec(el.dataset.e, el.dataset.d) || {};
  PV[key] = Object.assign({}, r, PV[key] || {}); PV[key][el.dataset.k] = +el.dataset.v;
  el.parentNode.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === el); });
};
ACT.pfSug = function (el) { var b = el.closest('.row').querySelector('.score button[data-v="' + el.dataset.v + '"]'); if (b) ACT.pfSet(b); el.remove(); };
ACT.pfSave = function (el) {
  var e = el.dataset.e, m = el.dataset.d, key = e + m, r = pfRec(e, m);
  var v = Object.assign({}, r || {}, PV[key] || {}), d = { kind: 'bulan', emp: e, month: m, day: m + '-01', date: pfMonthRange(m).to - 12 * 3600000, note: $('pfN_' + e).value, by: ME.email };
  PERF_K.forEach(function (k) { if (v[k[0]]) d[k[0]] = v[k[0]]; });
  if (!PERF_K.some(function (k) { return d[k[0]]; })) return toast('Pilih minimal satu skor', true);
  delete PV[key];
  DB.commit([{ t: 'set', c: 'perf', id: r ? r.id : newId(), d: d }]).then(function () { toast('Penilaian ' + m + ' tersimpan'); render(); });
};
ACT.pfCopy = function (el) {
  var m = el.dataset.d, t = '*PENILAIAN KINERJA ' + m + '*\n' + (S().storeName || '') + '\n';
  emps().forEach(function (e) {
    var r = pfRec(e.id, m); if (!r) return;
    var vs = PERF_K.filter(function (k) { return r[k[0]]; }), avg = vs.length ? sum(vs, function (k) { return r[k[0]]; }) / vs.length : 0;
    var lg = DB.all('perf').filter(function (x) { return x.kind === 'langgar' && x.emp === e.id && (x.day || '').slice(0, 7) === m && !x.void; }).length;
    t += '\n*' + e.name + '* · rata-rata ' + num(avg, 2) + (lg ? ' · ' + lg + ' pelanggaran' : '') + '\n' + vs.map(function (k) { return '• ' + k[1] + ': ' + r[k[0]]; }).join('\n') + (r.note ? '\n_' + r.note + '_' : '') + '\n';
  });
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Rekap disalin'); }, function () { modal('Rekap', '<textarea style="width:100%;height:260px">' + esc(t) + '</textarea>'); });
};

/* ---------- catatan PELANGGARAN ----------
   perf: { kind: 'langgar', emp, day, date, type, gol: ringan|sedang|berat, note, photo, sanksi, rep (ke-N bulan ini), by } */
var LG_TYPES = [
  ['telat', 'Terlambat tanpa kabar', 'ringan'], ['seragam', 'Tidak berseragam dan tidak memakai seragam cadangan', 'ringan'],
  ['hp', 'Main HP, game, atau media sosial saat jam kerja', 'ringan'], ['bersih', 'Tidak mengerjakan jadwal kebersihan', 'ringan'],
  ['input', 'Barang masuk tidak diinput atau disusun sebelum diinput', 'ringan'], ['etalase', 'Tidak mengisi etalase padahal sudah diminta PJ', 'ringan'],
  ['pecah', 'Telur pecah karena lalai (dilempar, ditumpuk terlalu tinggi)', 'ringan'],
  ['kas', 'Selisih kas di atas Rp50.000 tanpa penjelasan', 'sedang'], ['stok', 'Selisih stok yang tidak bisa dijelaskan', 'sedang'],
  ['kasar', 'Kasar atau tidak sopan kepada pembeli', 'sedang'], ['curang', 'Mengambil uang atau barang tanpa izin, memalsukan input', 'berat'], ['lain', 'Lainnya (tulis di keterangan)', 'ringan']];
var LG_GOL = { ringan: 'Ringan', sedang: 'Sedang', berat: 'Berat' }, LG_LADDER = ['Teguran lisan', 'Teguran tertulis', 'SP 1', 'SP 2', 'SP 3'];
function lgType(id) { return LG_TYPES.filter(function (t) { return t[0] === id; })[0] || ['lain', id, 'ringan']; }
function lgList(emp) { return DB.all('perf').filter(function (x) { return x.kind === 'langgar' && !x.void && (!emp || x.emp === emp); }); }
// usulan sanksi: naik satu tingkat dari sanksi tertinggi 90 hari terakhir, minimal tingkat awal golongan (ringan: lisan, sedang: tertulis, berat: SP 2)
function lgSuggest(emp, gol, ts) {
  var prior = lgList(emp).filter(function (x) { return x.date <= ts && x.date >= ts - 90 * DAY; });
  var base = gol === 'berat' ? 3 : gol === 'sedang' ? 1 : 0, prev = -1;
  prior.forEach(function (x) { prev = Math.max(prev, LG_LADDER.indexOf(x.sanksi)); });
  var lv = Math.min(4, Math.max(base, prior.length ? prev + 1 : base));
  return { lv: lv, s: LG_LADDER[lv], prior: prior.length };
}
function tmLanggar(q) {
  var es = emps(), pr = period({ p: q.p || 'month', from: q.from, to: q.to }), list = sortBy(lgList(q.emp).filter(function (x) { return inPeriod(x.date, pr); }), function (x) { return -x.date; });
  var h = '<div class="card"><div class="row"><b style="flex:1">Catatan pelanggaran aturan</b><button class="btn" data-act="lgNew">+ Catat pelanggaran</button></div>' +
    '<p class="mu" style="font-size:13px">Untuk kejadian yang melanggar aturan tertulis. Golongan terisi otomatis dari jenisnya; pelanggaran ringan yang sama 3 kali dalam sebulan otomatis naik jadi <b>sedang</b>. Aplikasi mengusulkan sanksi: ' + LG_LADDER.join(' → ') + '.</p>' +
    periodBar('team', Object.assign({ tab: 'langgar' }, q)) + '<div class="row" style="margin-top:6px"><select data-ch="lgEmpF" style="width:auto">' + opt([{ v: '', l: 'Semua karyawan' }].concat(es.map(function (e) { return { v: e.id, l: e.name }; })), q.emp || '') + '</select></div></div>';
  // ringkasan per karyawan
  h += '<div class="card"><h3>Ringkasan ' + pr.label + '</h3><div class="tw"><table><tr><th>Karyawan</th><th class="num">Ringan</th><th class="num">Sedang</th><th class="num">Berat</th><th>Sanksi terakhir</th></tr>' +
    es.filter(function (e) { return !q.emp || e.id === q.emp; }).map(function (e) { var xs = list.filter(function (x) { return x.emp === e.id; }), c = function (g) { return xs.filter(function (x) { return x.gol === g; }).length; }; return '<tr><td>' + esc(e.name) + '</td><td class="num">' + (c('ringan') || '-') + '</td><td class="num ' + (c('sedang') ? 'warn' : '') + '">' + (c('sedang') || '-') + '</td><td class="num ' + (c('berat') ? 'bad' : '') + '">' + (c('berat') || '-') + '</td><td>' + (xs[0] ? esc(xs[0].sanksi || '-') + ' <span class="mu">' + fdate(xs[0].date) + '</span>' : '-') + '</td></tr>'; }).join('') + '</table></div></div>';
  h += '<div class="card"><h3>Riwayat</h3>' + (list.length ? '<div class="tw"><table class="stack"><tr><th>Tanggal</th><th>Karyawan</th><th>Pelanggaran</th><th>Golongan</th><th>Sanksi</th><th></th></tr>' + list.map(function (x) {
    var e = DB.get('employees', x.emp) || {};
    return '<tr><td data-l="Tanggal">' + fdate(x.date) + '</td><td data-l="Karyawan"><b>' + esc(e.name || x.emp) + '</b></td><td data-l="Pelanggaran">' + esc(lgType(x.type)[1]) + (x.rep > 1 ? ' <span class="tag">ke-' + x.rep + ' bulan ini</span>' : '') + (x.note ? '<div class="mu">' + esc(x.note) + '</div>' : '') + '</td><td data-l="Golongan"><span class="tag ' + (x.gol === 'berat' ? 'bad' : x.gol === 'sedang' ? 'warn' : '') + '">' + LG_GOL[x.gol] + '</span></td><td data-l="Sanksi">' + esc(x.sanksi || '-') + '</td><td>' + (x.photo ? '<button class="btn o sm" data-act="lgPhoto" data-id="' + x.id + '">📷</button> ' : '') + '<button class="btn o sm" data-act="lgWa" data-id="' + x.id + '">📋</button>' + (isBoss() ? ' <button class="btn o sm" data-act="lgVoid" data-id="' + x.id + '" title="Batalkan (salah catat)">✕</button>' : '') + '</td></tr>';
  }).join('') + '</table></div>' : '<p class="mu">Belum ada pelanggaran di periode ini.</p>') + '</div>';
  return h;
}
ACT.lgEmpF = function (el) { go(link('team', Object.assign({}, CUR.q, { tab: 'langgar', emp: el.value }))); };
ACT.lgNew = function () {
  var es = emps(), photo = '';
  if (!es.length) return toast('Tambahkan karyawan dulu', true);
  modal('Catat pelanggaran', '<div class="fr">' + fld('Karyawan', '<select id="lgE">' + opt(es.map(function (e) { return { v: e.id, l: e.name }; }), CUR.q.emp || es[0].id) + '</select>') + fld('Tanggal', '<input type="date" id="lgD" value="' + dk(Date.now()) + '">') + '</div>' +
    fld('Jenis pelanggaran', '<select id="lgT">' + opt(LG_TYPES.map(function (t) { return { v: t[0], l: t[1] + ' · ' + LG_GOL[t[2]] }; }), 'telat') + '</select>') +
    fld('Keterangan singkat', '<input id="lgN" placeholder="misal: datang 07.40 tanpa kabar">') +
    fld('Foto bukti (opsional)', '<input type="file" accept="image/*" capture="environment" id="lgF"><img id="lgI" style="display:none;max-width:160px;margin-top:6px;border-radius:8px">') +
    '<div id="lgS" class="alert" style="margin:8px 0"></div>' + fld('Sanksi', '<select id="lgX">' + opt(LG_LADDER.concat(['Tanpa sanksi (dicatat saja)']), LG_LADDER[0]) + '</select>') +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn r" id="lgGo">Simpan</button></div>');
  var calc = function () {
    var t = lgType($('lgT').value), emp = $('lgE').value, ts = ($('lgD').value || dk(Date.now())) === dk(Date.now()) ? Date.now() : fromDk($('lgD').value) + 12 * 3600000, mo = ($('lgD').value || '').slice(0, 7);
    var rep = lgList(emp).filter(function (x) { return x.type === t[0] && (x.day || '').slice(0, 7) === mo; }).length + 1, gol = t[2];
    if (gol === 'ringan' && rep >= 3 && t[0] !== 'lain') gol = 'sedang';
    var sg = lgSuggest(emp, gol, ts);
    $('lgS').innerHTML = 'Golongan: <b>' + LG_GOL[gol] + '</b>' + (gol !== t[2] ? ' (pelanggaran ringan yang sama ke-' + rep + ' bulan ini)' : '') + ' · pelanggaran lain 90 hari terakhir: <b>' + sg.prior + '</b><br>Usulan sanksi: <b>' + sg.s + '</b>';
    $('lgX').value = sg.s; return { t: t, gol: gol, rep: rep, ts: ts };
  };
  ['lgE', 'lgT', 'lgD'].forEach(function (id) { $(id).onchange = calc; }); calc();
  $('lgF').onchange = function () { var f = this.files[0]; if (!f) return; resizeImage(f, 720, function (u) { photo = u; $('lgI').src = u; $('lgI').style.display = 'block'; }); };
  $('lgGo').onclick = function () {
    var c = calc(), note = $('lgN').value.trim(); if (c.t[0] === 'lain' && !note) return toast('Tulis keterangannya', true);
    if (c.ts > Date.now() + DAY) return toast('Tanggal tidak boleh di masa depan', true);
    this.disabled = true;
    DB.commit([{ t: 'set', c: 'perf', id: newId(), d: { kind: 'langgar', emp: $('lgE').value, day: $('lgD').value, date: c.ts, type: c.t[0], gol: c.gol, rep: c.rep, note: note, photo: photo, sanksi: $('lgX').value, by: ME.email, byName: ME.name || '' } }])
      .then(function () { closeModal(); toast('Pelanggaran dicatat'); render(); });
  };
};
ACT.lgPhoto = function (el) { var x = DB.get('perf', el.dataset.id); modal('Foto bukti', '<img src="' + esc(x.photo) + '" style="max-width:100%;border-radius:8px">'); };
ACT.lgVoid = function (el) { confirmBox('Batalkan catatan pelanggaran ini (salah catat)?', 'Batalkan', function () { DB.commit([{ t: 'upd', c: 'perf', id: el.dataset.id, d: { void: true, voidBy: ME.email, voidAt: Date.now() } }]).then(function () { toast('Dibatalkan'); render(); }); }); };
ACT.lgWa = function (el) {
  var x = DB.get('perf', el.dataset.id), e = DB.get('employees', x.emp) || {};
  var t = '*CATATAN PELANGGARAN*\n' + (S().storeName || '') + '\n\nNama: ' + (e.name || '') + '\nTanggal: ' + fdate(x.date) + '\nPelanggaran: ' + lgType(x.type)[1] + (x.rep > 1 ? ' (ke-' + x.rep + ' bulan ini)' : '') + '\nGolongan: ' + LG_GOL[x.gol] + (x.note ? '\nKeterangan: ' + x.note : '') + '\nSanksi: ' + (x.sanksi || '-');
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Disalin'); }, function () { modal('Catatan', '<textarea style="width:100%;height:200px">' + esc(t) + '</textarea>'); });
};

/* ---------- jadwal ---------- */
function tmSched() {
  var es = emps();
  var h = '<div class="card"><p class="mu">Tulis shift per hari, misal "07-15", "15-21", atau "Libur". Klik Simpan setelah selesai.</p><div class="tw"><table id="schT"><tr><th>Karyawan</th>' + DAYS.map(function (d) { return '<th>' + d + '</th>'; }).join('') + '</tr>';
  es.forEach(function (e) {
    var s = e.schedule || {};
    h += '<tr data-e="' + e.id + '"><td><b>' + esc(e.name) + '</b></td>' + DAYS.map(function (d, i) { return '<td><input class="schI" data-i="' + i + '" value="' + esc(s[i] || '') + '" style="min-width:70px"></td>'; }).join('') + '</tr>';
  });
  var today = (new Date().getDay() + 6) % 7;
  h += '</table></div><div class="row end" style="margin-top:10px"><button class="btn" data-act="schSave">Simpan jadwal</button></div></div>';
  h += '<div class="card"><h3>Hari ini (' + DAYS[today] + ')</h3>' + es.map(function (e) { var v = (e.schedule || {})[today]; return '<div class="row"><span style="flex:1">' + esc(e.name) + '</span><b>' + esc(v || '-') + '</b></div>'; }).join('') + '</div>';
  return h;
}
ACT.schSave = function () {
  var ops = [];
  document.querySelectorAll('#schT tr[data-e]').forEach(function (tr) { var s = {}; tr.querySelectorAll('.schI').forEach(function (i) { s[i.dataset.i] = i.value.trim(); }); ops.push({ t: 'upd', c: 'employees', id: tr.dataset.e, d: { schedule: s } }); });
  DB.commit(ops).then(function () { toast('Jadwal tersimpan'); });
};

/* ---------- tugas ---------- */
function tmTasks(q) {
  var show = q.show || 'open', today = dk(Date.now()), list = sortBy(DB.all('tasks').filter(function (t) { var d = taskIsDone(t, today); return show === 'all' || (show === 'open' ? !d : d); }), function (t) { return t.due || '9'; });
  var h = '<div class="card row"><button class="btn a" data-act="taskEdit">+ Tugas</button><select data-ch="taskShow" style="width:auto">' + opt([{ v: 'open', l: 'Belum selesai' }, { v: 'done', l: 'Selesai' }, { v: 'all', l: 'Semua' }], show) + '</select></div>';
  h += '<div class="card">' + (list.length ? list.map(function (t) {
    var e = DB.get('employees', t.emp), td = taskIsDone(t, today), late = !td && t.due && fromDk(t.due) < dayStart(Date.now());
    return '<div class="check"><input type="checkbox" data-ch="taskDone" data-id="' + t.id + '"' + (td ? ' checked' : '') + '><div style="flex:1"><b style="' + (td ? 'text-decoration:line-through;color:var(--mu)' : '') + '">' + esc(t.title) + '</b><div class="mu">' + (t.repeat === 'harian' ? '<span class="tag">setiap hari</span> ' : '') + esc(e ? e.name : 'Semua') + (t.due ? ' · <span class="' + (late ? 'bad' : '') + '">tenggat ' + fdate(fromDk(t.due)) + '</span>' : '') + (t.note ? ' · ' + esc(t.note) : '') + '</div></div>' +
      '<button class="btn o sm" data-act="taskEdit" data-id="' + t.id + '">Ubah</button></div>';
  }).join('') : empty('Tidak ada tugas')) + '</div>';
  return h;
}
ACT.taskShow = function (el) { go(link('team', { tab: 'tugas', show: el.value })); };
ACT.taskDone = function (el) { ACT.myTaskTick(el); };
ACT.taskEdit = function (el) {
  var tpl = el.dataset.tpl != null ? S().taskTemplates[+el.dataset.tpl] : null;
  var t = el.dataset.id ? DB.get('tasks', el.dataset.id) : tpl ? { title: tpl.t, needPhoto: !!tpl.photo, kind: tpl.kind || '', repeat: tpl.repeat || '', emp: el.dataset.emp || '' } : { emp: el.dataset.emp || '' };
  var cats = {}; DB.all('products').forEach(function (p) { if (p.cat) cats[p.cat] = 1; });
  modal(t.id ? 'Ubah tugas' : 'Tugas baru', '<div id="tkF">' + fld('Tugas', inp('title', t.title)) + '<div class="fr">' + fld('Untuk', '<select name="emp">' + opt(emps().map(function (e) { return { v: e.id, l: e.name }; }), t.emp, 'Semua') + '</select>') + fld('Tenggat', inp('due', t.due, 'date')) + fld('Ulangi', '<select name="repeat">' + opt([{ v: '', l: 'Sekali saja' }, { v: 'harian', l: 'Setiap hari' }], t.repeat || '') + '</select>') + '</div>' +
    '<div class="fr">' + fld('Jenis', '<select name="kind">' + opt([{ v: '', l: 'Biasa (centang)' }, { v: 'opname', l: 'Hitung stok (stock opname)' }], t.kind || '') + '</select>') + fld('Kategori produk dihitung', '<select name="cat">' + opt(Object.keys(cats).sort(), t.cat, 'Semua produk') + '</select>') + '</div>' +
    '<label class="check"><input type="checkbox" name="needPhoto"' + (t.needPhoto ? ' checked' : '') + '> Wajib foto bukti saat selesai (misal: kebersihan toko)</label>' +
    fld('Catatan', inp('note', t.note)) + '</div><div class="row end">' + (t.id ? '<button class="btn r" id="tkDel">Hapus</button><span class="sp"></span>' : '') + '<button class="btn" id="tkGo">Simpan</button></div>');
  $('tkGo').onclick = function () { var d = formData('tkF'); if (!d.title) return toast('Isi tugas', true); if (!t.id) { d.date = Date.now(); d.by = ME.email; d.done = false; } DB.commit([{ t: t.id ? 'upd' : 'set', c: 'tasks', id: t.id || newId(), d: d }]).then(function () { closeModal(); toast('Tugas tersimpan'); }); };
  if ($('tkDel')) $('tkDel').onclick = function () { DB.del('tasks', t.id).then(closeModal); };
};

/* ---------- aktivitas (audit log) ---------- */
function tmActivity(q) {
  var pr = period(Object.assign({ p: 'today' }, q)), users = {};
  DB.all('audit').forEach(function (a) { users[a.by] = a.byName || a.by; });
  var list = sortBy(DB.all('audit').filter(function (a) { return inPeriod(a.date, pr) && (!q.u || a.by === q.u); }), function (a) { return a.date; }, true);
  var h = periodBar('team', Object.assign({ p: 'today' }, q)) + '<div class="card row"><select data-ch="actU" style="width:auto">' + opt(Object.keys(users).map(function (k) { return { v: k, l: users[k] }; }), q.u, 'Semua pengguna') + '</select></div>';
  h += '<div class="card flat"><div class="tw"><table><tr><th>Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Referensi</th><th>Keterangan</th></tr>' +
    list.slice(0, 500).map(function (a) { return '<tr><td>' + fdt(a.date) + '</td><td>' + esc(a.byName || a.by) + '</td><td>' + esc(a.act) + '</td><td>' + esc(a.ref) + '</td><td class="mu">' + esc(a.info) + '</td></tr>'; }).join('') + '</table>' + (list.length ? '' : empty('Belum ada aktivitas')) + '</div></div>';
  return h;
}
ACT.actU = function (el) { go(link('team', Object.assign({}, CUR.q, { u: el.value }))); };
