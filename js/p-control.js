/* p-control.js: Kontrol tugas karyawan (owner/manager, nyaman dipakai di HP) */
page('control', {
  title: 'Kontrol tugas', short: 'Kontrol', icon: '🧭',
  top: function () { return '<button class="btn a" data-act="taskEdit">+ Tugas</button>'; },
  render: function (q) {
    var day = q.d || dk(Date.now()), es = emps(), tpl = S().taskTemplates || [], all = DB.all('tasks');
    var active = all.filter(function (t) { return t.repeat === 'harian' || !t.done || dk(t.doneAt || 0) === day || (t.due && t.due >= day); });
    var h = '<div class="card row"><b>Tanggal</b><input type="date" value="' + day + '" data-ch="ctlDay" style="width:auto"><span class="mu">Periksa hasil kerja karyawan: ✔ OK kalau sudah benar, ↺ Ulangi kalau belum.</span></div>';
    h += '<div class="card"><h3>Beri tugas cepat</h3><div class="row">' + tpl.map(function (x, i) {
      return '<button class="btn o sm" data-act="taskEdit" data-tpl="' + i + '">' + (x.photo ? '📷 ' : x.kind === 'opname' ? '📋 ' : '') + esc(x.t) + '</button>';
    }).join('') + '<button class="btn o sm" data-act="taskEdit">+ Tugas lain</button>' + (isBoss() ? '<button class="btn o sm" data-act="tplEdit">✎ Ubah daftar</button>' : '') + '</div></div>';

    // ringkasan
    var pend = 0, done = 0, toCheck = 0;
    active.forEach(function (t) { var st = taskStamp(t, day); if (st) { done++; if (!(st.review && st.review.ok)) toCheck++; } else pend++; });
    var ck = S().checklists, ckTxt = Object.keys(ck).map(function (k) { var d = checkDoc(k, day); return esc(CHECK_NAMES[k] || k) + ' ' + (d ? d.count : 0) + '/' + ck[k].length; }).join(' · ');
    var unread = DB.all('sops').filter(function (x) { return x.active !== false; }).reduce(function (n, x) { return n + es.filter(function (e) { return !(x.read || {})[e.id]; }).length; }, 0);
    h += '<div class="grid g3"><div class="stat"><div class="k">Belum dikerjakan</div><div class="v ' + (pend ? 'warn' : 'ok') + '">' + pend + '</div></div>' +
      '<div class="stat"><div class="k">Selesai, perlu dicek</div><div class="v ' + (toCheck ? 'warn' : '') + '">' + toCheck + '</div><div class="s">' + done + ' selesai</div></div>' +
      '<div class="stat"><div class="k">SOP belum dibaca</div><div class="v">' + unread + '</div><div class="s"><a href="#/sop">lihat SOP</a></div></div></div>';
    h += '<div class="card"><div class="row"><b style="flex:1">Checklist harian</b><a class="btn o sm" href="' + link('ops', { tab: 'check', d: day }) + '">Buka</a></div><div class="mu">' + ckTxt + '</div></div>';

    // per karyawan
    var groups = es.map(function (e) { return { e: e, list: active.filter(function (t) { return t.emp === e.id; }) }; }).concat([{ e: null, list: active.filter(function (t) { return !t.emp; }) }]);
    groups.forEach(function (g) {
      if (!g.list.length && !g.e) return;
      var n = g.list.filter(function (t) { return taskStamp(t, day); }).length, sched = g.e && g.e.schedule ? g.e.schedule[(new Date(fromDk(day)).getDay() + 6) % 7] : '';
      h += '<div class="card"><div class="row"><h3 style="flex:1;margin:0">' + (g.e ? esc(g.e.name) : 'Untuk semua karyawan') + '</h3>' + (sched ? '<span class="tag">' + esc(sched) + '</span>' : '') +
        '<span class="tag ' + (g.list.length && n === g.list.length ? 'ok' : n ? 'warn' : '') + '">' + n + '/' + g.list.length + '</span>' + (g.e ? '<button class="btn o sm" data-act="taskEdit" data-emp="' + g.e.id + '">+</button>' : '') + '</div>' +
        (g.list.length ? sortBy(g.list, function (t) { return (taskStamp(t, day) ? '1' : '0') + (t.due || '9'); }).map(function (t) { return taskRow(t, day, true); }).join('') : '<p class="mu">Belum ada tugas.</p>') + '</div>';
    });
    return h;
  }
});
ACT.ctlDay = function (el) { go(link('control', { d: el.value })); };
function taskReviewBtns(t, day, st) {
  var b = '<div class="row" style="flex-direction:column;gap:4px;align-items:stretch">';
  if (st && st.count) b += '<button class="btn sm" data-act="taskCountView" data-id="' + t.id + '" data-d="' + day + '">Lihat hitungan</button>';
  if (st && !(st.review && st.review.ok)) b += '<button class="btn g sm" data-act="taskOk" data-id="' + t.id + '" data-d="' + day + '">✔ OK</button><button class="btn o sm" data-act="taskRedo" data-id="' + t.id + '" data-d="' + day + '">↺ Ulangi</button>';
  if (!st) b += '<button class="btn o sm" data-act="taskEdit" data-id="' + t.id + '">Ubah</button>';
  return b + '</div>';
}
function reviewStamp(t, day, ok, extra) {
  var st = Object.assign({}, taskStamp(t, day)); st.review = Object.assign({ ok: ok, by: ME.email, byName: ME.name, at: Date.now() }, extra || {});
  var ops = []; taskStampOps(ops, t, day, st); return ops;
}
ACT.taskOk = function (el) {
  var t = DB.get('tasks', el.dataset.id), ops = reviewStamp(t, el.dataset.d, true);
  L.audit(ops, 'Tugas dicek OK', t.id, t.title); DB.commit(ops).then(function () { toast('Ditandai sudah dicek'); });
};
ACT.taskRedo = function (el) {
  var t = DB.get('tasks', el.dataset.id), day = el.dataset.d;
  modal('Minta diulang', '<p><b>' + esc(t.title) + '</b></p>' + fld('Apa yang perlu diperbaiki?', '<input id="rdN" placeholder="misal: etalase kaca masih berdebu">') + '<div class="row end"><button class="btn r" id="rdGo">Minta ulang</button></div>');
  $('rdGo').onclick = function () {
    var ops = []; taskStampOps(ops, t, day, null);
    ops.push({ t: 'upd', c: 'tasks', id: t.id, d: { redo: { day: day, note: $('rdN').value, by: ME.email, byName: ME.name, at: Date.now() } } });
    L.audit(ops, 'Tugas diminta ulang', t.id, t.title + ' · ' + $('rdN').value);
    DB.commit(ops).then(function () { closeModal(); toast('Tugas dikembalikan ke karyawan'); });
  };
};
ACT.taskCountView = function (el) {
  var t = DB.get('tasks', el.dataset.id), day = el.dataset.d, st = taskStamp(t, day), cost = canCost(), rows = [], loss = 0;
  Object.keys(st.count).forEach(function (pid) { var p = prod(pid); if (!p) return; var diff = r2(st.count[pid] - nz(p.stock)); loss += diff * nz(p.cost); rows.push({ p: p, c: st.count[pid], diff: diff }); });
  var applied = st.review && st.review.applied;
  modal('Hasil hitung: ' + esc(t.title), '<p class="mu">Dihitung ' + esc(st.name || st.by) + ' ' + fdt(st.at) + (st.note ? ' · ' + esc(st.note) : '') + '. Stok sistem = stok saat ini; terapkan secepatnya setelah dihitung supaya tidak tercampur penjualan baru.</p>' +
    '<div class="tw"><table><tr><th>Produk</th><th class="num">Sistem</th><th class="num">Dihitung</th><th class="num">Selisih</th>' + (cost ? '<th class="num">Nilai</th>' : '') + '</tr>' +
    rows.map(function (r) { return '<tr><td>' + esc(r.p.name) + '</td><td class="num">' + esc(fmtQty(r.p, r.p.stock)) + '</td><td class="num">' + esc(fmtQty(r.p, r.c)) + '</td><td class="num ' + (r.diff < 0 ? 'bad' : r.diff > 0 ? 'warn' : 'ok') + '">' + (r.diff > 0 ? '+' : '') + esc(fmtQty(r.p, r.diff)) + '</td>' + (cost ? '<td class="num">' + rp(r.diff * nz(r.p.cost)) + '</td>' : '') + '</tr>'; }).join('') + '</table></div>' +
    (cost ? '<p>Total selisih nilai: <b class="' + (loss < 0 ? 'bad' : '') + '">' + rp(loss) + '</b></p>' : '') +
    (applied ? '<div class="alert ok">Sudah diterapkan sebagai stock opname.</div>' : '<div class="row end"><button class="btn o" data-act="closeModal">Tutup</button><button class="btn g" id="cvGo">Terapkan sebagai stock opname</button></div>'));
  if ($('cvGo')) $('cvGo').onclick = function () {
    L.opname(rows.map(function (r) { return { pid: r.p.id, counted: r.c }; }), 'Hitung oleh ' + (st.name || st.by)).then(function () {
      return DB.commit(reviewStamp(DB.get('tasks', t.id), day, true, { applied: true }));
    }).then(function () { closeModal(); toast('Stok disesuaikan dengan hasil hitung'); });
  };
};
ACT.tplEdit = function () {
  var tpl = S().taskTemplates || [];
  modal('Daftar tugas cepat', '<p class="mu">Satu tugas per baris. Awali dengan <b>[foto]</b> untuk wajib foto bukti, <b>[hitung]</b> untuk tugas hitung stok, <b>[harian]</b> untuk tugas setiap hari.</p>' +
    '<textarea id="tplT" rows="10">' + esc(tpl.map(function (x) { return (x.photo ? '[foto] ' : '') + (x.kind === 'opname' ? '[hitung] ' : '') + (x.repeat === 'harian' ? '[harian] ' : '') + x.t; }).join('\n')) + '</textarea><div class="row end"><button class="btn" id="tplGo">Simpan</button></div>');
  $('tplGo').onclick = function () {
    var list = $('tplT').value.split('\n').map(function (l) {
      var x = { t: l };
      x.t = x.t.replace(/\[(foto|hitung|harian)\]\s*/gi, function (m, k) { k = k.toLowerCase(); if (k === 'foto') x.photo = true; if (k === 'hitung') x.kind = 'opname'; if (k === 'harian') x.repeat = 'harian'; return ''; }).trim();
      return x;
    }).filter(function (x) { return x.t; });
    DB.upd('settings', 'main', { taskTemplates: list }).then(function () { closeModal(); toast('Daftar tersimpan'); });
  };
};
