/* start.js: menyalakan aplikasi (mode demo atau Firebase + login Google). */
function navBadges() {
  var b = {}, low = lowStock().length, s = S();
  var old = ageBadgeCount(); if (low + old) b.inventory = low + old;
  var soon = Date.now() + s.dueWarnDays * DAY, ap = L.payables().filter(function (p) { return nz(p.dueDate) <= soon; }).length;
  var unv = DB.all('purchases').filter(function (p) { return p.status === 'diterima' && p.verified === false; }).length;
  if (ap + unv) b.purchases = ap + unv;
  var kb = DB.all('kasbon').filter(function (k) { return k.status === 'menunggu'; }).length;
  if (kb && isBoss()) b.kasbon = kb;
  if (isBoss() && typeof atmPending === 'function') { var atp = atmPending().length; if (atp) b.setor = atp; }
  else if (typeof canRecv === 'function' && canRecv() && typeof depPending === 'function') { var rcp = depPending().filter(function (s) { return s.by !== ME.email; }).length; if (rcp) b.setor = rcp; }
  var tchk = DB.all('tasks').filter(function (t) { var st = taskStamp(t, dk(Date.now())); return st && !(st.review && st.review.ok); }).length;
  if (tchk && isBoss()) b.control = tchk;
  if (isStaffMode()) { var me = myEmp(), redo = DB.all('tasks').filter(function (t) { return (!t.emp || (me && t.emp === me.id)) && !taskStamp(t, dk(Date.now())); }).length; if (redo) b.mytasks = redo; }
  var ship = DB.all('sales').filter(function (x) { return x.status !== 'batal' && x.ship && x.ship.status && x.ship.status !== 'selesai'; }).length;
  if (ship) b.ops = ship;
  var dv = DB.all('antar').filter(function (d) { return d.status === 'jalan'; }).length + DB.all('sales').filter(function (x) { return x.status !== 'batal' && x.ship && (x.ship.status === 'dikemas' || x.ship.status === 'siap'); }).length;
  if (dv) b.antar = dv;
  return b;
}
function loadScript(src) { return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { bad(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }); }
function startApp() {
  DB.onChange = rerender;
  // sekali saja: menu baru "Kemas ulang / sortir" diizinkan untuk karyawan (owner bisa mematikannya di Pengaturan → Pengguna & hak akses)
  try {
    var st = DB.get('settings', 'main');
    if (ME.role === 'owner' && st && st.roles && st.roles.karyawan && !st.kemasInit) {
      var roles = JSON.parse(JSON.stringify(st.roles));
      if (roles.karyawan.mods.indexOf('kemas') < 0) roles.karyawan.mods.push('kemas');
      DB.commit([{ t: 'upd', c: 'settings', id: 'main', d: { roles: roles, kemasInit: true } }]);
    }
  } catch (e) { console.warn(e); }
  render();
  // pencairan QRIS otomatis: dicek saat aplikasi dibuka dan tiap 5 menit
  setTimeout(L.autoSettleTick, 4000); setInterval(L.autoSettleTick, 5 * 60000);
  setTimeout(function () { L.kkTick && L.kkTick(); }, 8000); setInterval(function () { L.kkTick && L.kkTick(); }, 5 * 60000);
}
function showLogin(msg) {
  $('title').textContent = 'Masuk';
  $('nav').innerHTML = ''; $('who').innerHTML = '';
  $('app').innerHTML = '<div class="card" style="max-width:420px;margin:8vh auto;text-align:center"><div style="font-size:48px">🥚</div><h2>' + esc(window.NAMA_TOKO || 'BRAS TELUR') + '</h2><p class="mu">Sistem Toko: kasir, stok, pembelian, keuangan, pelanggan, laporan</p>' +
    (msg ? '<div class="alert bad">' + msg + '</div>' : '') + '<button class="btn big" id="gLogin">Masuk dengan Google</button></div>';
  $('gLogin').onclick = function () {
    var pv = new firebase.auth.GoogleAuthProvider();
    firebase.auth().signInWithPopup(pv).catch(function (e) {
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') firebase.auth().signInWithRedirect(pv);
      else toast('Gagal masuk: ' + e.code, true);
    });
  };
}
ACT.logout = function () { if (DB.mode === 'firebase') firebase.auth().signOut().then(function () { location.reload(); }); };

(function boot() {
  var cfg = window.FIREBASE_CONFIG || {};
  if (!cfg.apiKey || !cfg.projectId) {
    DB.mode = 'local';
    if (!DB.loadLocal()) Demo.seed();
    demoMe();
    $('banner').innerHTML = 'Mode demo: data hanya tersimpan di browser ini. Ikuti <b>PANDUAN.md</b> untuk menyambungkan Firebase agar HP dan laptop memakai data yang sama.';
    startApp();
    return;
  }
  DB.mode = 'firebase';
  var v = '10.12.2', base = 'https://www.gstatic.com/firebasejs/' + v + '/';
  loadScript(base + 'firebase-app-compat.js').then(function () {
    return Promise.all([loadScript(base + 'firebase-auth-compat.js'), loadScript(base + 'firebase-firestore-compat.js')]);
  }).then(function () {
    firebase.initializeApp(cfg);
    DB.fs = firebase.firestore();
    DB.fs.enablePersistence({ synchronizeTabs: true }).catch(function () { });
    firebase.auth().onAuthStateChanged(function (u) {
      if (!u) { showLogin(); return; }
      var email = (u.email || '').toLowerCase(), owners = (window.OWNER_EMAILS || []).map(function (x) { return x.toLowerCase(); });
      ME = { email: email, name: u.displayName || email, role: '', isOwner: owners.indexOf(email) >= 0, uid: u.uid };
      $('app').innerHTML = '<div class="card">Memuat data…</div>';
      var getRole = ME.isOwner ? Promise.resolve('owner') : DB.fs.collection('users').doc(email).get().then(function (d) { return d.exists && d.data().active !== false ? d.data().role : ''; });
      getRole.then(function (role) {
        if (!role) { showLogin('Email <b>' + esc(email) + '</b> belum terdaftar. Minta owner menambahkan email ini di menu Pengaturan → Pengguna.'); firebase.auth().signOut(); return; }
        ME.role = normRole(role);
        return DB.listen().then(function () {
          var rec = DB.get('users', email); if (rec && rec.name) ME.name = rec.name;
          // login owner pertama kali: buat dokumen pengaturan supaya karyawan bisa menyimpan
          if (ME.isOwner && !DB.get('settings', 'main')) DB.set('settings', 'main', { storeName: window.NAMA_TOKO || 'BRAS TELUR', created: Date.now() });
          startApp();
        });
      }).catch(function (e) { showLogin('Tidak bisa membaca data: ' + esc(e.code || e.message) + '. Periksa internet dan aturan Firestore.'); });
    });
  }).catch(function (e) { $('app').innerHTML = '<div class="alert bad">' + esc(e.message) + '. Periksa koneksi internet.</div>'; });
})();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  var hadSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(function (reg) {
    // cek versi baru saat aplikasi dibuka lagi dari latar belakang (iPhone sering tidak memuat ulang aplikasi)
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') reg.update().catch(function () { }); });
    setInterval(function () { reg.update().catch(function () { }); }, 30 * 60000);
  }).catch(function () { });
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!hadSW || document.getElementById('updBar')) return;
    var d = document.createElement('div'); d.id = 'updBar';
    d.style.cssText = 'position:fixed;left:10px;right:10px;bottom:12px;z-index:9999;background:#14532d;color:#fff;padding:12px 14px;border-radius:12px;display:flex;gap:10px;align-items:center;box-shadow:0 6px 20px rgba(0,0,0,.25)';
    d.innerHTML = '<span style="flex:1">🔄 Versi baru aplikasi tersedia.</span><button class="btn" style="background:#fff;color:#14532d">Muat ulang</button>';
    d.querySelector('button').onclick = function () { location.reload(); };
    document.body.appendChild(d);
  });
}
// tampilkan versi aplikasi di bawah menu (dibaca dari sw.js)
fetch('sw.js', { cache: 'no-cache' }).then(function (r) { return r.text(); }).then(function (t) { var m = t.match(/toko-v(\d+)/); if (m) { window.APP_VER = 'v' + m[1]; var n = document.getElementById('nav'); if (n && !document.getElementById('verTag')) { var v = document.createElement('div'); v.id = 'verTag'; v.className = 'mu'; v.style.cssText = 'padding:10px 14px;font-size:12px'; v.textContent = 'Versi aplikasi ' + window.APP_VER; n.parentNode.insertBefore(v, n.nextSibling); } } }).catch(function () { });

// Mode demo: saat mencoba peran karyawan, pakai nama & email karyawan yang dipilih
function demoMe() {
  var r = normRole(localStorage.getItem('bt_demo_role') || 'owner');
  ME = { email: 'demo@toko', name: 'Owner (Demo)', role: r, isOwner: true };
  if (r === 'karyawan') {
    var e = DB.get('employees', localStorage.getItem('bt_demo_emp') || 'e1');
    if (e && e.email) { ME.email = e.email; ME.name = e.name; }
  }
}
