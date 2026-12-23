/* p-setor.js: petugas setor tunai.
   Karyawan yang ditugaskan (Karyawan → Ubah → "Petugas setor tunai") mencatat setoran tunai ke rekening + foto bukti.
   Saldo langsung pindah (tunai berkurang, rekening bertambah) supaya laci/kas cocok; owner tinggal cek m-banking lalu Konfirmasi atau Tolak.
   Data: catatan kas dengan atm: 'menunggu' | 'ok' | 'tolak' pada baris rekening tujuan. */
function canAtm() { if (isBoss()) return true; var me = typeof myEmp === 'function' ? myEmp() : null; return !!(me && me.atm); }
function canRecv() { if (isBoss()) return true; var me = typeof myEmp === 'function' ? myEmp() : null; return !!(me && (me.recv || me.atm)); }
function atmList() { return sortBy(DB.all('cash').filter(function (c) { return c.atm; }), function (c) { return -c.date; }); }
function atmPending() { return atmList().filter(function (c) { return c.atm === 'menunggu'; }); }

L.atmReq = function (d) {
  var parts = (d.parts || []).map(function (v) { return r2(nz(v)); }).filter(function (v) { return v > 0; });
  var amt = parts.length ? r2(sum(parts, function (v) { return v; })) : r2(nz(d.amt)), fee = r2(nz(d.fee));
  if (!canAtm()) throw new Error('Anda belum ditugaskan sebagai petugas setor tunai');
  if (amt <= 0 || !d.from || !d.to || d.from === d.to) throw new Error('Periksa akun asal, rekening tujuan, dan jumlah');
  if (fee < 0 || fee >= amt) throw new Error('Biaya admin tidak masuk akal');
  if (!d.photo && !isBoss()) throw new Error('Foto bukti setor (struk ATM / slip) wajib');
  var ops = [], ref = newId(), who = ME.name || ME.email, n = d.note ? ' · ' + d.note : '';
  L.cash(ops, d.from, -amt, 'transfer', ref, '', 'Setor tunai ke ' + accName(d.to) + ' oleh ' + who + n);
  L.cash(ops, d.to, amt, 'transfer', ref, '', 'Setor tunai dari ' + accName(d.from) + ' oleh ' + who + n, { atm: 'menunggu', atmFrom: d.from, atmFee: fee, atmBy: who, atmNote: d.note || '', photo: d.photo || '', atmParts: parts.length > 1 ? parts : [] });
  if (fee > 0) L.cash(ops, d.to, -fee, 'biaya', ref, '', 'Biaya setor tunai' + n, { cat: 'Biaya admin & MDR' });
  L.audit(ops, 'Setor tunai (petugas)', accName(d.from) + ' → ' + accName(d.to), rp(amt) + (fee ? ', biaya ' + rp(fee) : '') + ' · menunggu konfirmasi');
  return DB.commit(ops).then(L.afterTx);
};
L.atmOk = function (c) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  var ops = [{ t: 'upd', c: 'cash', id: c.id, d: { atm: 'ok', atmOkBy: ME.name || ME.email, atmOkAt: Date.now() } }];
  L.audit(ops, 'Konfirmasi setor tunai', accName(c.to || c.acc), rp(c.amt) + ' dari ' + (c.atmBy || ''));
  return DB.commit(ops);
};
// tolak: uang dianggap belum masuk rekening → semua catatannya dibalik (tunai kembali ke akun asal)
L.atmNo = function (c, why) {
  if (!isBoss()) throw new Error('Hanya owner/manager');
  var ops = [];
  DB.all('cash').filter(function (x) { return x.ref === c.ref && !x.atmRev; }).forEach(function (x) { L.cash(ops, x.acc, -x.amt, x.kind, x.ref, '', 'Ditolak: ' + x.note, { cat: x.cat, atmRev: true }); });
  ops.push({ t: 'upd', c: 'cash', id: c.id, d: { atm: 'tolak', atmOkBy: ME.name || ME.email, atmOkAt: Date.now(), atmWhy: why || '' } });
  L.audit(ops, 'Tolak setor tunai', accName(c.acc), rp(c.amt) + ' dari ' + (c.atmBy || '') + (why ? ' · ' + why : ''));
  return DB.commit(ops).then(L.afterTx);
};

// saldo Kas Owner (uang tunai yang dipegang owner / petugas setor) + uang masuk & keluar hari ini
function setorKasCard() {
  var ks = accs().filter(function (a) { return a.type === 'kas'; }); if (!ks.length) return '';
  var t0 = dayStart(Date.now());
  return '<div class="grid g4" style="margin-bottom:12px">' + ks.map(function (a) {
    var td = DB.all('cash').filter(function (c) { return c.acc === a.id && c.date >= t0; }), inn = sum(td, function (c) { return c.amt > 0 ? c.amt : 0; }), out = -sum(td, function (c) { return c.amt < 0 ? c.amt : 0; });
    return '<div class="stat" style="border-top-color:var(--gold)"><div class="k">💰 ' + esc(a.name) + ' (uang tunai yang harus disetor)</div><div class="v ' + (a.balance < 0 ? 'bad' : '') + '">' + rp(a.balance) + '</div><div class="s">hari ini: masuk ' + rp(inn) + ' · keluar ' + rp(out) + '</div>' + (L.transit() ? '<div class="s warn">+ ' + rp(L.transit()) + ' setoran kasir belum diterima (belum dihitung di saldo)</div>' : '') +
      (isBoss() ? '<div class="s"><a href="' + link('finance', { tab: 'kas', acc: a.id }) + '">Riwayat →</a></div>' : '') + '</div>';
  }).join('') + '</div>';
}
page('setor', {
  title: 'Setor tunai', icon: '🏧', short: 'Setor',
  top: function () { return canAtm() ? '<button class="btn a" data-act="atmNew">+ Setor tunai</button>' : ''; },
  render: function () {
    var boss = isBoss(), pend = atmPending(), list = atmList().slice(0, 60);
    var st = function (c) { return c.atm === 'ok' ? '<span class="tag ok">Dikonfirmasi</span>' : c.atm === 'tolak' ? '<span class="tag bad">Ditolak</span>' : '<span class="tag warn">Menunggu owner</span>'; };
    var h = setorKasCard() + ((!boss && canRecv() && typeof depPendingCard === 'function') ? depPendingCard() : '');
    if (!boss && !canAtm()) return h + recvMine();
    var tail = boss ? '' : recvMine();
    h += '<div class="card"><p class="mu" style="margin:0">' + (boss ? 'Setoran yang dicatat petugas langsung memindahkan saldo (tunai berkurang, rekening bertambah). Cek di m-banking, lalu tekan <b>Konfirmasi</b>. Kalau uangnya tidak masuk, tekan <b>Tolak</b>: saldo dikembalikan ke akun asal.' :
      'Setelah setor di ATM/teller: tekan <b>+ Setor tunai</b>, isi jumlah, foto struk, lalu simpan. Owner akan mengecek dan mengonfirmasi.') + '</p></div>';
    if (boss && pend.length) h += '<div class="card" style="border-left:4px solid var(--gold)"><h3>Menunggu konfirmasi (' + pend.length + ')</h3>' + pend.map(function (c) {
      return '<div class="row" style="border-top:1px solid var(--line);padding:8px 0;align-items:flex-start">' + (c.photo ? '<img src="' + esc(c.photo) + '" data-act="photoView" style="width:64px;height:64px;object-fit:cover;border-radius:8px;cursor:zoom-in">' : '<span class="tag bad">tanpa foto</span>') +
        '<div style="flex:1"><b>' + rp(c.amt) + '</b> → ' + esc(accName(c.acc)) + '<div class="mu">dari ' + esc(accName(c.atmFrom)) + ' · ' + fdt(c.date) + ' · oleh ' + esc(c.atmBy || '') + (c.atmFee ? ' · biaya ' + rp(c.atmFee) : '') + (c.atmNote ? ' · ' + esc(c.atmNote) : '') + '</div>' + atmPartsTxt(c) + '</div>' +
        '<div class="row" style="gap:4px"><button class="btn g sm" data-act="atmOk" data-id="' + c.id + '">✔ Konfirmasi</button><button class="btn r sm" data-act="atmNo" data-id="' + c.id + '">Tolak</button></div></div>';
    }).join('') + '</div>';
    h += '<div class="card flat"><div class="tw"><table class="stack"><tr><th>Waktu</th><th>Jumlah</th><th>Dari → ke</th><th>Petugas</th><th>Status</th></tr>' + list.map(function (c) {
      return '<tr><td class="stH">' + fdt(c.date) + '</td><td class="num" data-l="Jumlah"><b>' + rp(c.amt) + '</b>' + (c.atmFee ? '<div class="mu">biaya ' + rp(c.atmFee) + '</div>' : '') + atmPartsTxt(c) + '</td><td data-l="Dari → ke">' + esc(accName(c.atmFrom)) + ' → ' + esc(accName(c.acc)) + (c.photo ? ' <a href="#" data-act="atmPhoto" data-id="' + c.id + '">📷</a>' : '') + '</td><td data-l="Petugas">' + esc(c.atmBy || '') + '</td><td data-l="Status">' + st(c) +
        (c.atmOkAt ? '<div class="mu">' + fdt(c.atmOkAt) + ' · ' + esc(c.atmOkBy || '') + (c.atmWhy ? ' · ' + esc(c.atmWhy) : '') + '</div>' : '') + '</td></tr>';
    }).join('') + '</table>' + (list.length ? '' : empty('Belum ada setoran dari petugas')) + '</div></div>';
    return h + tail;
  }
});

ACT.atmPhoto = function (el) { var c = DB.get('cash', el.dataset.id); if (c && c.photo) modal('Bukti setor', '<img src="' + esc(c.photo) + '" style="width:100%;border-radius:8px">'); };
ACT.atmNew = function () {
  if (!canAtm()) return toast('Anda belum ditugaskan sebagai petugas setor tunai. Minta owner mengaturnya di Karyawan.', true);
  var cashA = accs().filter(function (a) { return a.type === 'kas' || a.type === 'laci'; }), banks = accs().filter(function (a) { return a.type === 'bank' || a.type === 'ewallet'; });
  if (!banks.length) return toast('Belum ada akun rekening bank', true);
  var o = function (l) { return l.map(function (a) { return { v: a.id, l: a.name + (a.type === 'kas' || a.type === 'laci' ? ' (saldo ' + rp(a.balance) + ')' : '') }; }); }, photo = '';
  modal('🏧 Setor tunai ke rekening', '<div class="fr">' + fld('Uang tunai dari', '<select id="snF">' + opt(o(cashA.length ? cashA : accs()), (cashA.filter(function (a) { return a.type === 'kas'; })[0] || cashA[0] || {}).id) + '</select>') +
    fld('Ke rekening', '<select id="snT">' + opt(o(banks), accFor('transfer')) + '</select>') + '</div>' +
    fld('Nominal per struk (Rp)', '<div id="snRows"></div><button type="button" class="btn o sm" id="snAdd">+ Tambah struk</button><div id="snTot" class="mu" style="margin-top:6px"></div>') +
    fld('Total biaya admin (kalau ada)', '<input type="number" step="any" inputmode="numeric" id="snFee" placeholder="0">') +
    fld('Foto semua struk ATM / slip (satu foto cukup)' + (isBoss() ? ' (opsional)' : ' (wajib)'), '<input type="file" accept="image/*" capture="environment" id="snP"><div id="snPv"></div>') +
    fld('Keterangan', '<input id="snN" placeholder="misal: ATM BRI Pasar">') +
    '<div class="row end"><button class="btn o" data-act="closeModal">Batal</button><button class="btn g" id="snGo">Simpan</button></div>');
  var rowH = function () { return '<div class="row" style="gap:6px;margin-bottom:6px"><span class="mu snNo" style="width:60px"></span><input type="number" step="any" inputmode="numeric" class="snA" style="flex:1" placeholder="nominal"><button type="button" class="btn o sm snDel">✕</button></div>'; };
  var parts = function () { return Array.prototype.map.call(document.querySelectorAll('#snRows .snA'), function (i) { return nz(i.value); }).filter(function (v) { return v > 0; }); };
  var tot = function () { document.querySelectorAll('#snRows .snNo').forEach(function (e, i) { e.textContent = 'Struk ' + (i + 1); }); var p = parts(), t = sum(p, function (v) { return v; }); $('snTot').innerHTML = p.length ? p.length + ' struk · total <b>' + rp(t) + '</b>' : ''; };
  var add = function () { $('snRows').insertAdjacentHTML('beforeend', rowH()); var r = $('snRows').lastChild; r.querySelector('.snA').oninput = tot; r.querySelector('.snDel').onclick = function () { if (document.querySelectorAll('#snRows .row').length > 1) { r.remove(); tot(); } }; tot(); };
  add(); $('snAdd').onclick = function () { add(); $('snRows').lastChild.querySelector('.snA').focus(); };
  $('snP').onchange = function () { var f = this.files[0]; if (!f) return; resizeImage(f, 1000, function (d) { photo = d; $('snPv').innerHTML = '<img src="' + d + '" style="max-height:120px;border-radius:8px;margin-top:6px">'; }); };
  $('snGo').onclick = function () {
    var b = this, pp = parts(), x = { from: $('snF').value, to: $('snT').value, parts: pp, amt: sum(pp, function (v) { return v; }), fee: $('snFee').value, note: $('snN').value.trim(), photo: photo };
    try {
      b.disabled = true;
      L.atmReq(x).then(function () { closeModal(); toast('Setoran tercatat, menunggu konfirmasi owner'); atmReport({ from: x.from, to: x.to, amt: nz(x.amt), parts: pp, fee: nz(x.fee), note: x.note + (isBoss() ? '' : ' · menunggu konfirmasi owner'), date: Date.now() }); }, function (e) { b.disabled = false; toast(e.message, true); });
    } catch (e) { b.disabled = false; toast(e.message, true); }
  };
};
ACT.atmOk = function (el) {
  var c = DB.get('cash', el.dataset.id); if (!c) return;
  confirmBox('Uang ' + rp(c.amt) + ' sudah masuk ke ' + accName(c.acc) + ' (sudah dicek di m-banking)?', 'Konfirmasi', function () { try { L.atmOk(c).then(function () { toast('Setoran dikonfirmasi'); render(); }); } catch (e) { toast(e.message, true); } });
};
ACT.atmNo = function (el) {
  var c = DB.get('cash', el.dataset.id); if (!c) return;
  modal('Tolak setoran ' + rp(c.amt), '<p>Saldo ' + esc(accName(c.acc)) + ' dikurangi lagi dan uang tunai dikembalikan ke ' + esc(accName(c.atmFrom)) + '. Tanyakan ke ' + esc(c.atmBy || 'petugas') + ' di mana uangnya.</p>' + fld('Alasan', '<input id="anW" placeholder="misal: tidak ada di mutasi">') +
    '<div class="row end"><button class="btn r" id="anGo">Tolak setoran</button></div>');
  $('anGo').onclick = function () { try { L.atmNo(c, $('anW').value.trim()).then(function () { closeModal(); toast('Setoran ditolak, saldo dikembalikan'); render(); }); } catch (e) { toast(e.message, true); } };
};

// riwayat setoran kasir yang diterima oleh karyawan ini (penerima setoran tanpa tugas setor ATM)
function recvMine() {
  var l = sortBy(DB.all('shifts').filter(function (s) { return s.recvAt && s.recvBy === ME.email; }), function (s) { return -s.recvAt; }).slice(0, 30);
  return '<div class="card flat"><h3>Setoran kasir yang sudah saya terima</h3><div class="tw"><table class="stack"><tr><th>Diterima</th><th>Kasir</th><th>Jumlah</th></tr>' + l.map(function (s) {
    return '<tr><td class="stH">' + fdt(s.recvAt) + '</td><td data-l="Kasir">' + esc(s.byName || '') + '</td><td class="num" data-l="Jumlah"><b>' + rp(s.recvAmt) + '</b>' + (s.recvDiff ? ' <span class="tag bad">selisih ' + rp(s.recvDiff) + '</span>' : '') + ' <a href="#" data-act="depRep" data-id="' + s.id + '" style="font-size:12px">📤 Laporan</a></td></tr>';
  }).join('') + '</table>' + (l.length ? '' : empty('Belum ada')) + '</div></div>';
}
function atmPartsTxt(c) { var p = c.atmParts || []; return p.length > 1 ? '<div class="mu" style="font-size:12px">' + p.length + ' struk: ' + p.map(rp).join(' + ') + '</div>' : ''; }
