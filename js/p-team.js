/* p-team.js: data karyawan, penilaian kinerja, jadwal kerja, tugas, aktivitas transaksi */
var PERF_K = [['disiplin', 'Kedisiplinan'], ['pakaian', 'Pakaian / kerapian'], ['kebersihan', 'Kebersihan toko'], ['layanan', 'Pelayanan']];
var DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
function emps() { return sortBy(DB.all('employees').filter(function (e) { return e.active !== false; }), function (e) { return e.name; }); }
page('team', {
  title: 'Karyawan', icon: '🧑‍🤝‍🧑',
  render: function (q) {
    var t = q.tab || 'nilai';
    return tabs('team', t, [['nilai', 'Penilaian kinerja'], ['jadwal', 'Jadwal kerja'], ['tugas', 'Tugas'], ['data', 'Data karyawan'], ['aktivitas', 'Aktivitas transaksi']]) +
      ({ nilai: tmPerf, jadwal: tmSched, tugas: tmTasks, data: tmData, aktivitas: tmActivity }[t] || tmPerf)(q);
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
function tmPerf(q) {
  var day = q.d || dk(Date.now()), es = emps(), recs = DB.all('perf').filter(function (r) { return r.day === day; });
  var h = '<div class="card"><div class="row"><b>Penilaian harian</b><input type="date" value="' + day + '" data-ch="pfDay" style="width:auto"><span class="mu">Skor 1 (kurang) – 5 (sangat baik)</span></div></div>';
  if (!es.length) return h + '<div class="alert">Tambahkan karyawan dulu di tab "Data karyawan".</div>';
  es.forEach(function (e) {
    var r = recs.filter(function (x) { return x.emp === e.id; })[0] || {}, v = PV[e.id + day] || r;
    h += '<div class="card"><div class="row"><b style="flex:1">' + esc(e.name) + '</b><span class="mu">' + esc(e.position || '') + '</span>' + (r.id ? '<span class="tag ok">sudah dinilai</span>' : '') + '</div>';
    PERF_K.forEach(function (k) {
      h += '<div class="row" style="margin-top:6px"><span style="width:160px">' + k[1] + '</span><span class="score">' + [1, 2, 3, 4, 5].map(function (n) { return '<button class="' + (nz(v[k[0]]) === n ? 'on' : '') + '" data-act="pfSet" data-e="' + e.id + '" data-d="' + day + '" data-k="' + k[0] + '" data-v="' + n + '">' + n + '</button>'; }).join('') + '</span></div>';
    });
    h += '<div class="row" style="margin-top:6px"><input placeholder="Catatan (opsional)" id="pfN_' + e.id + '" value="' + esc(v.note || '') + '" style="flex:1"><button class="btn sm" data-act="pfSave" data-e="' + e.id + '" data-d="' + day + '">Simpan</button></div></div>';
  });
  // rekap bulan berjalan
  var pr = period({ p: q.p || 'month', from: q.from, to: q.to }), all = DB.all('perf').filter(function (r) { return inPeriod(fromDk(r.day), pr); });
  h += '<div class="card"><h3>Rekap ' + pr.label + '</h3><div class="tw"><table><tr><th>Karyawan</th>' + PERF_K.map(function (k) { return '<th class="num">' + k[1] + '</th>'; }).join('') + '<th class="num">Rata-rata</th><th class="num">Hari dinilai</th><th class="num">Transaksi kasir</th></tr>';
  sortBy(es.map(function (e) {
    var rs = all.filter(function (r) { return r.emp === e.id; }), avg = {}, tot = 0, n = 0;
    PERF_K.forEach(function (k) { var vs = rs.filter(function (r) { return r[k[0]]; }); avg[k[0]] = vs.length ? sum(vs, function (r) { return r[k[0]]; }) / vs.length : 0; if (vs.length) { tot += avg[k[0]]; n++; } });
    var tx = e.email ? DB.all('sales').filter(function (s) { return s.by === e.email && s.status !== 'batal' && inPeriod(s.date, pr); }).length : 0;
    return { e: e, avg: avg, all: n ? tot / n : 0, days: rs.length, tx: tx };
  }), function (x) { return -x.all; }).forEach(function (x) {
    h += '<tr><td><b>' + esc(x.e.name) + '</b></td>' + PERF_K.map(function (k) { return '<td class="num">' + (x.avg[k[0]] ? num(x.avg[k[0]], 1) : '-') + '</td>'; }).join('') +
      '<td class="num"><b class="' + (x.all && x.all < 3 ? 'bad' : x.all >= 4 ? 'ok' : '') + '">' + (x.all ? num(x.all, 2) : '-') + '</b></td><td class="num">' + x.days + '</td><td class="num">' + x.tx + '</td></tr>';
  });
  return h + '</table></div></div>';
}
ACT.pfDay = function (el) { go(link('team', { tab: 'nilai', d: el.value })); };
ACT.pfSet = function (el) {
  var key = el.dataset.e + el.dataset.d, r = DB.all('perf').filter(function (x) { return x.emp === el.dataset.e && x.day === el.dataset.d; })[0] || {};
  PV[key] = Object.assign({}, r, PV[key] || {}); PV[key][el.dataset.k] = +el.dataset.v;
  el.parentNode.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === el); });
};
ACT.pfSave = function (el) {
  var e = el.dataset.e, day = el.dataset.d, key = e + day, r = DB.all('perf').filter(function (x) { return x.emp === e && x.day === day; })[0];
  var v = Object.assign({}, r || {}, PV[key] || {}), d = { emp: e, day: day, date: fromDk(day) + 12 * 3600000, note: $('pfN_' + e).value, by: ME.email };
  PERF_K.forEach(function (k) { if (v[k[0]]) d[k[0]] = v[k[0]]; });
  if (!PERF_K.some(function (k) { return d[k[0]]; })) return toast('Pilih minimal satu skor', true);
  delete PV[key];
  DB.commit([{ t: 'set', c: 'perf', id: r ? r.id : newId(), d: d }]).then(function () { toast('Penilaian tersimpan'); render(); });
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
