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
    var row = function (t) {
      var d = taskIsDone(t, today), late = !d && t.due && fromDk(t.due) < dayStart(Date.now()), by = t.repeat === 'harian' ? (t.doneDays || {})[today] : (t.done ? { by: t.doneBy, at: t.doneAt } : null);
      return '<label class="check" style="padding:12px 4px"><input type="checkbox" style="width:22px;height:22px" data-ch="myTaskTick" data-id="' + t.id + '"' + (d ? ' checked' : '') + '><div style="flex:1"><b style="' + (d ? 'text-decoration:line-through;color:var(--mu)' : '') + '">' + esc(t.title) + '</b>' +
        '<div class="mu">' + (t.repeat === 'harian' ? '<span class="tag">setiap hari</span> ' : '') + (t.emp ? '' : 'Untuk semua · ') + (t.due ? '<span class="' + (late ? 'bad' : '') + '">tenggat ' + fdate(fromDk(t.due)) + '</span>' : '') + (t.note ? ' · ' + esc(t.note) : '') +
        (d && by && by.at ? ' · ✔ ' + esc(String(by.by || '').split('@')[0]) + ' ' + ftime(by.at) : '') + '</div></div></label>';
    };
    h += '<div class="card"><h3>Tugas yang harus dikerjakan</h3>' + (open.length ? sortBy(open, function (t) { return t.due || '9'; }).map(row).join('') : empty('Semua tugas sudah selesai 👍')) + '</div>';
    if (done.length) h += '<div class="card"><h3>Sudah selesai</h3>' + done.map(row).join('') + '</div>';
    h += '<p class="mu">Centang tugas begitu selesai dikerjakan. Owner/manager langsung melihat siapa yang mencentang dan jam berapa. Checklist buka/tutup toko ada di menu Operasional.</p>';
    return h;
  }
});
ACT.myEmpPick = function (el) { localStorage.setItem('bt_demo_emp', el.value); rerender(); };
ACT.myTaskTick = function (el) {
  var t = DB.get('tasks', el.dataset.id), today = dk(Date.now()), stamp = { by: ME.email, at: Date.now() };
  if (!t) return;
  var ops = [];
  if (t.repeat === 'harian') {
    var dd = Object.assign({}, t.doneDays || {});
    if (el.checked) dd[today] = stamp; else delete dd[today];
    ops.push({ t: 'rep', c: 'tasks', id: t.id, d: { doneDays: dd } });
  } else ops.push({ t: 'upd', c: 'tasks', id: t.id, d: { done: el.checked, doneAt: Date.now(), doneBy: ME.email } });
  L.audit(ops, el.checked ? 'Tugas selesai' : 'Tugas dibatalkan', t.id, t.title);
  DB.commit(ops);
};

/* ---------- SOP & alur kerja ---------- */
var SOP_CATS = ['Kasir & penjualan', 'Gudang & stok', 'Kebersihan & kerapian', 'Pelayanan pelanggan', 'Keuangan', 'Umum'];
page('sop', {
  title: 'SOP & alur kerja', short: 'SOP', icon: '📘',
  render: function (q) {
    var boss = isBoss(), emp = myEmp(), cat = q.cat || '';
    var list = sortBy(DB.all('sops').filter(function (s) { return (boss || s.active !== false) && (!cat || s.cat === cat) && (boss || !s.role || s.role === 'semua' || s.role === ME.role); }), function (s) { return (s.cat || '') + (s.order || 0) + s.title; });
    var h = '<div class="card row">' + (boss ? '<button class="btn a" data-act="sopEdit">+ SOP baru</button>' : '') + '<select data-ch="sopCat" style="width:auto">' + opt(SOP_CATS, cat, 'Semua kategori') + '</select><span class="mu">Ketuk judul untuk membaca langkah-langkahnya.</span></div>';
    if (!list.length) return h + '<div class="card">' + empty('Belum ada SOP') + '</div>';
    var who = emp ? emp.id : ME.email;
    h += '<div class="grid g2">' + list.map(function (s) {
      var readers = s.read || {}, n = Object.keys(readers).length, mine = readers[who];
      return '<div class="card"><div class="row"><span class="tag">' + esc(s.cat || 'Umum') + '</span>' + (s.active === false ? '<span class="tag bad">nonaktif</span>' : '') + '<span class="sp"></span>' + (mine ? '<span class="tag ok">✔ sudah paham</span>' : '<span class="tag warn">belum dibaca</span>') + '</div>' +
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
ACT.sopCat = function (el) { go(link('sop', { cat: el.value })); };
ACT.sopView = function (el) {
  var s = DB.get('sops', el.dataset.id), emp = myEmp(), who = emp ? emp.id : ME.email, mine = (s.read || {})[who];
  modal(esc(s.title), (s.goal ? '<p><b>Tujuan:</b> ' + esc(s.goal) + '</p>' : '') + (s.when ? '<p><b>Kapan:</b> ' + esc(s.when) + '</p>' : '') +
    '<div class="flow">' + (s.steps || []).map(function (x, i) { return '<div class="st"><div class="no">' + (i + 1) + '</div><div class="tx">' + esc(x) + '</div></div>'; }).join('') + '</div>' +
    (s.note ? '<div class="card flat" style="background:#fbf6e8"><b>Penting:</b> ' + esc(s.note) + '</div>' : '') +
    '<div class="row end">' + (isBoss() ? '<button class="btn o" id="sopEd">Ubah</button><span class="sp"></span>' : '') + (mine ? '<span class="tag ok">✔ Anda sudah menandai paham (' + fdate(mine.at) + ')</span>' : '<button class="btn a" id="sopOk">Saya sudah membaca & paham</button>') + '</div>');
  if ($('sopOk')) $('sopOk').onclick = function () {
    var r = Object.assign({}, s.read || {}); r[who] = { by: ME.email, name: emp ? emp.name : ME.name, at: Date.now() };
    DB.commit([{ t: 'rep', c: 'sops', id: s.id, d: { read: r } }]).then(function () { closeModal(); toast('Terima kasih, tercatat'); });
  };
  if ($('sopEd')) $('sopEd').onclick = function () { ACT.sopEdit({ dataset: { id: s.id } }); };
};
ACT.sopEdit = function (el) {
  var s = el.dataset.id ? DB.get('sops', el.dataset.id) : { cat: 'Umum', role: 'semua', steps: [] };
  modal(s.id ? 'Ubah SOP' : 'SOP baru', '<div id="sopF">' + fld('Judul', inp('title', s.title)) +
    '<div class="fr">' + fld('Kategori', '<select name="cat">' + opt(SOP_CATS, s.cat) + '</select>') + fld('Untuk', '<select name="role">' + opt([{ v: 'semua', l: 'Semua' }, { v: 'karyawan', l: 'Karyawan' }, { v: 'manager', l: 'Manager' }], s.role) + '</select>') + '</div>' +
    fld('Tujuan', inp('goal', s.goal)) + fld('Kapan dilakukan', inp('when', s.when)) +
    fld('Langkah-langkah (satu baris = satu langkah)', '<textarea name="steps" rows="8">' + esc((s.steps || []).join('\n')) + '</textarea>') +
    fld('Catatan penting / larangan', inp('note', s.note)) +
    '<label class="check"><input type="checkbox" name="active"' + (s.active === false ? '' : ' checked') + '> Aktif</label></div>' +
    '<div class="row end">' + (s.id ? '<button class="btn r" id="sopDel">Hapus</button><span class="sp"></span>' : '') + (s.id ? '<label class="check" style="margin-right:auto"><input type="checkbox" id="sopReset"> Minta semua membaca ulang</label>' : '') + '<button class="btn" id="sopGo">Simpan</button></div>');
  $('sopGo').onclick = function () {
    var d = formData('sopF'); if (!d.title) return toast('Isi judul', true);
    d.steps = String(d.steps || '').split('\n').map(function (x) { return x.replace(/^\s*\d+[.)]\s*/, '').trim(); }).filter(Boolean);
    d.active = !!d.active; d.updated = Date.now(); d.by = ME.email;
    var ops = [{ t: s.id ? 'upd' : 'set', c: 'sops', id: s.id || newId(), d: d }];
    if (s.id && $('sopReset') && $('sopReset').checked) ops.push({ t: 'rep', c: 'sops', id: s.id, d: { read: {} } });
    DB.commit(ops).then(function () { closeModal(); toast('SOP tersimpan'); });
  };
  if ($('sopDel')) $('sopDel').onclick = function () { DB.del('sops', s.id).then(closeModal); };
};
