/* ============ COCOKKAN MUTASI BANK (Mandiri, BRI, dll) ============
   File mutasi (CSV / Excel / teks yang disalin) dibaca di browser, lalu dicocokkan
   dengan catatan kas aplikasi untuk rekening yang sama. Tidak ada data yang dikirim ke luar. */
var MT = null; // { acc, bank, name, table, hdr, map, rows, res }
var MT_BANKS = {
  mandiri: { l: 'Mandiri', how: 'Livin\' by Mandiri / Mandiri Internet Banking / Kopra (MCM): buka <b>Mutasi rekening</b>, pilih tanggal, lalu <b>Unduh / Download</b> dalam format <b>Excel atau CSV</b>.' },
  bri: { l: 'BRI', how: 'Internet Banking BRI (ib.bri.co.id) atau Qlola: buka <b>Mutasi Rekening</b>, pilih tanggal, lalu <b>Download</b> (Excel/CSV). BRImo hanya memberi <b>PDF</b>: buka PDF-nya, blok seluruh tabel (Ctrl+A), salin (Ctrl+C), lalu tempel di kotak <b>Tempel teks</b> di bawah.' },
  lain: { l: 'Bank lain', how: 'Unduh mutasi rekening dari internet banking dalam format Excel atau CSV.' }
};
var MT_ROLES = [['date', 'Tanggal'], ['desc', 'Keterangan'], ['debit', 'Debet (keluar)'], ['credit', 'Kredit (masuk)'], ['amount', 'Nominal (satu kolom)'], ['dir', 'Kode DB/CR'], ['bal', 'Saldo']];
var MT_MON = { jan: 1, feb: 2, peb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, nop: 11, des: 12, dec: 12 };

/* ---------- membaca angka & tanggal format Indonesia / internasional ---------- */
function mtAmt(v) {
  if (typeof v === 'number') return { v: v, dir: 0 };
  var s = String(v == null ? '' : v).trim(); if (!s) return { v: 0, dir: 0 };
  var dir = 0, u = s.toUpperCase();
  if (/(^|[\s\d])(CR|K)\.?$/.test(u)) dir = 1; else if (/(^|[\s\d])(DB|DR|D)\.?$/.test(u)) dir = -1;
  var neg = /^\(.*\)$/.test(s) || /^-|-$|^−/.test(s.replace(/\s/g, ''));
  s = s.replace(/[^\d.,]/g, '');
  if (!/\d/.test(s)) return { v: 0, dir: dir };
  var lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) { var dec = lc > ld ? ',' : '.'; s = s.split(dec === ',' ? '.' : ',').join(''); s = s.replace(dec, '.'); }
  else if (lc >= 0 || ld >= 0) {
    var ch = lc >= 0 ? ',' : '.', parts = s.split(ch);
    if (parts.length > 2 || parts[parts.length - 1].length === 3) s = parts.join(''); else s = parts.join('.');
  }
  var n = parseFloat(s) || 0;
  return { v: neg ? -n : n, dir: dir };
}
function mtDate(v, yearHint) {
  if (v instanceof Date && !isNaN(v)) return v.getTime();
  if (typeof v === 'number') { if (v > 20000 && v < 80000) return Math.round((v - 25569) * DAY + new Date().getTimezoneOffset() * 60000); return 0; }
  var s = String(v == null ? '' : v).trim().toLowerCase(); if (!s) return 0;
  var t = s.match(/(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?/), hh = 0, mi = 0, sec = 0, m, y, mo, d;
  if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) { y = +m[1]; mo = +m[2]; d = +m[3]; s = s.slice(m[0].length); }
  else if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})(?:[-\/.](\d{2,4}))?(?!\d)/))) { d = +m[1]; mo = +m[2]; y = m[3] ? +m[3] : 0; s = s.slice(m[0].length); }
  else if ((m = s.match(/^(\d{1,2})[\s\-\/.]*([a-z]{3})[a-z]*\.?[\s\-\/.]*(\d{2,4})?/)) && MT_MON[m[2]]) { d = +m[1]; mo = MT_MON[m[2]]; y = m[3] ? +m[3] : 0; s = s.slice(m[0].length); }
  else return 0;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return 0;
  if (y && y < 100) y += 2000;
  if (!y) { y = yearHint || new Date().getFullYear(); if (new Date(y, mo - 1, d).getTime() > Date.now() + DAY) y--; }
  t = s.match(/(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?/);
  if (t) { hh = +t[1]; mi = +t[2]; sec = +(t[3] || 0); } else hh = 12;
  return new Date(y, mo - 1, d, hh, mi, sec).getTime();
}

/* ---------- membaca file / teks menjadi tabel ---------- */
function mtCsv(text) {
  var lines = text.replace(/\r\n?/g, '\n').split('\n'), sample = lines.slice(0, 40).join('\n');
  var delims = ['\t', ';', ',', '|'], best = ',', bc = 0;
  delims.forEach(function (d) { var c = lines.slice(0, 40).reduce(function (s, l) { return s + (l.split(d).length > 2 ? 1 : 0); }, 0); if (c > bc) { bc = c; best = d; } });
  if (bc < 2) return null; // bukan tabel (misal teks dari PDF)
  if (best === ',' || best === '.') { // koma di dalam angka (1,500,000.00) tanpa tanda kutip = teks biasa, bukan CSV
    var ls = lines.filter(function (l) { return l.trim(); }).slice(0, 40);
    var numComma = ls.filter(function (l) { return /\d,\d{3}(?!\d)/.test(l.replace(/"[^"]*"/g, '')); }).length;
    if (numComma > ls.length / 3) return null;
  }
  var rows = [], row = [], cur = '', q = false;
  for (var i = 0; i < text.length; i++) {
    var ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
    if (ch === '"' && cur === '') q = true;
    else if (ch === best) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  row.push(cur); rows.push(row);
  return rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
}
// teks yang disalin dari PDF (BRImo, e-statement): satu baris = satu transaksi, angka di akhir baris
var MT_NUM = /\(?-?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?\)?(?:\s?(?:CR|DB|DR|K|D)\b)?|\(?-?\d+[.,]\d{2}\)?(?:\s?(?:CR|DB|DR|K|D)\b)?/gi;
function mtLines(text) {
  var out = [], last = null;
  text.replace(/\r/g, '').split('\n').forEach(function (line) {
    var l = line.trim(); if (!l) return;
    var dm = l.match(/^(\d{1,2}[-\/.](\d{1,2}|[A-Za-z]{3,9})(?:[-\/.]\d{2,4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4})(\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?/);
    if (!dm || !mtDate(dm[0])) { if (last && !/^(saldo|total|halaman|page|tanggal|date)/i.test(l)) last.desc += ' ' + l; return; }
    var rest = l.slice(dm[0].length), nums = rest.match(MT_NUM) || [];
    if (!nums.length) { last = { date: dm[0], desc: rest.trim(), nums: [] }; out.push(last); return; }
    var firstIdx = rest.search(MT_NUM), desc = rest.slice(0, firstIdx).trim();
    last = { date: dm[0], desc: desc, nums: nums }; out.push(last);
  });
  // ubah menjadi tabel standar: tanggal, keterangan, debet, kredit, nominal, saldo
  var three = out.some(function (r) { return r.nums.length >= 3; });
  var rows = [three ? ['Tanggal', 'Keterangan', 'Debet', 'Kredit', 'Saldo'] : ['Tanggal', 'Keterangan', 'Nominal', 'Saldo']];
  out.forEach(function (r) {
    var n = r.nums.filter(function (x) { return x.trim(); }), k = n.length;
    if (!k) return;
    if (three) rows.push(k >= 3 ? [r.date, r.desc, n[k - 3], n[k - 2], n[k - 1]] : [r.date, r.desc, '', n[0], n[1] || '']);
    else rows.push([r.date, r.desc, n[0], k > 1 ? n[1] : '']);
  });
  return rows.length > 1 ? rows : null;
}
function mtLoadXlsx() { return window.XLSX ? Promise.resolve() : loadScript('js/vendor/xlsx.full.min.js'); }
function mtReadFile(f) {
  var name = (f.name || '').toLowerCase();
  if (/\.(xlsx|xls|xlsm|ods)$/.test(name)) {
    return mtLoadXlsx().then(function () { return f.arrayBuffer(); }).then(function (buf) {
      var wb = XLSX.read(buf, { type: 'array', cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
      return XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    });
  }
  if (/\.pdf$/.test(name)) return Promise.reject(new Error('File PDF belum bisa dibaca langsung. Buka PDF-nya, blok tabelnya (Ctrl+A), salin (Ctrl+C), lalu tempel di kotak "Tempel teks".'));
  return f.text().then(function (t) { return mtCsv(t) || mtLines(t) || []; });
}

/* ---------- mengenali kolom ---------- */
var MT_KEY = {
  date: /^(tgl|tanggal|date|posting|trans(action)? date|tanggal transaksi|tgl\.? transaksi|tanggal ?& ?waktu)/,
  desc: /(keterangan|uraian|deskripsi|description|remark|berita|catatan|transaksi$|^transaksi|detail)/,
  debit: /(debet|debit|^dr$|^db$|keluar|withdraw|pengeluaran)/,
  credit: /(kredit|credit|^cr$|masuk|deposit|pemasukan)/,
  amount: /(nominal|jumlah|amount|mutasi|nilai)/,
  dir: /(db\s*\/\s*cr|d\s*\/\s*k|cr\s*\/\s*db|tipe|type|jenis|dk)/,
  bal: /(saldo|balance)/
};
function mtGuess(table) {
  var hi = -1, best = 0;
  for (var i = 0; i < Math.min(table.length, 40); i++) {
    var hits = 0;
    table[i].forEach(function (c) { var s = String(c).trim().toLowerCase(); if (!s || s.length > 40) return; for (var k in MT_KEY) if (MT_KEY[k].test(s)) { hits++; break; } });
    if (hits > best) { best = hits; hi = i; }
  }
  var map = { date: -1, desc: [], debit: -1, credit: -1, amount: -1, dir: -1, bal: -1 }, hdr;
  if (best >= 2) {
    hdr = table[hi].map(function (c) { return String(c).trim(); });
    hdr.forEach(function (h, j) {
      var s = h.toLowerCase(); if (!s) return;
      if (MT_KEY.bal.test(s)) { if (map.bal < 0) map.bal = j; }
      else if (MT_KEY.dir.test(s) && !/date|tanggal/.test(s)) { if (map.dir < 0) map.dir = j; }
      else if (MT_KEY.date.test(s)) { if (map.date < 0 && !/^val/.test(s)) map.date = j; }
      else if (MT_KEY.debit.test(s)) { if (map.debit < 0) map.debit = j; }
      else if (MT_KEY.credit.test(s)) { if (map.credit < 0) map.credit = j; }
      else if (MT_KEY.amount.test(s)) { if (map.amount < 0) map.amount = j; }
      else if (MT_KEY.desc.test(s)) map.desc.push(j);
    });
  } else { // tanpa judul kolom: tebak dari isi
    hi = -1; var w = Math.max.apply(null, table.slice(0, 50).map(function (r) { return r.length; }));
    hdr = []; for (var j = 0; j < w; j++) hdr.push('Kolom ' + (j + 1));
    var body = table.slice(0, 50);
    var score = function (j, fn) { return body.filter(function (r) { return fn(r[j]); }).length; };
    for (j = 0; j < w; j++) if (map.date < 0 && score(j, function (v) { return mtDate(v); }) > body.length / 2) map.date = j;
    var numCols = []; for (j = 0; j < w; j++) if (j !== map.date && score(j, function (v) { return v !== '' && mtAmt(v).v !== 0 && /^[\s\dRp.,()\-CRDBK]+$/i.test(String(v)); }) > body.length / 3) numCols.push(j);
    if (numCols.length >= 3) { map.debit = numCols[0]; map.credit = numCols[1]; map.bal = numCols[numCols.length - 1]; }
    else if (numCols.length === 2) { map.amount = numCols[0]; map.bal = numCols[1]; } else if (numCols.length) map.amount = numCols[0];
    for (j = 0; j < w; j++) if (j !== map.date && numCols.indexOf(j) < 0) map.desc.push(j);
  }
  if (map.debit >= 0 && map.credit >= 0) map.amount = -1;
  return { hi: hi, hdr: hdr, map: map };
}
function mtRows() {
  var t = MT.table, m = MT.map, rows = [], body = t.slice(MT.hi + 1), yr = 0;
  body.forEach(function (r) { var d = mtDate(r[m.date]); if (d) yr = Math.max(yr, new Date(d).getFullYear()); });
  body.forEach(function (r, i) {
    var ts = m.date >= 0 ? mtDate(r[m.date], yr || 0) : 0;
    var desc = m.desc.map(function (j) { return String(r[j] == null ? '' : r[j]).trim(); }).filter(Boolean).join(' · ');
    if (!ts) { if (rows.length && desc && !/^(saldo|total|jumlah)/i.test(desc)) rows[rows.length - 1].desc += ' ' + desc; return; }
    var amt = 0, dir = 0;
    if (m.debit >= 0 || m.credit >= 0) {
      var c = m.credit >= 0 ? Math.abs(mtAmt(r[m.credit]).v) : 0, d = m.debit >= 0 ? Math.abs(mtAmt(r[m.debit]).v) : 0;
      amt = c - d; dir = amt ? 1 : 0;
    } else if (m.amount >= 0) {
      var a = mtAmt(r[m.amount]); amt = Math.abs(a.v);
      var dt = m.dir >= 0 ? String(r[m.dir]).trim().toUpperCase() : '';
      if (/^(CR|C|K|KREDIT|CREDIT|\+)/.test(dt)) dir = 1; else if (/^(DB|DR|D|DEBET|DEBIT|-)/.test(dt)) dir = -1;
      else if (a.dir) dir = a.dir; else if (a.v < 0) dir = -1;
      if (dir) amt = dir * amt;
    }
    var bal = m.bal >= 0 && String(r[m.bal]).trim() !== '' ? mtAmt(r[m.bal]).v : null;
    rows.push({ i: i, ts: ts, desc: desc, amt: r2(amt), dir: dir, bal: bal });
  });
  // arah belum diketahui (teks PDF, satu kolom nominal): tentukan dari perubahan saldo
  var desc = rows.length > 1 && rows[0].ts > rows[rows.length - 1].ts;
  var chrono = desc ? rows.slice().reverse() : rows;
  chrono.forEach(function (r, k) {
    if (r.dir || !r.amt) return;
    var prev = chrono[k - 1];
    if (prev && prev.bal != null && r.bal != null) { var ch = r2(r.bal - prev.bal); if (Math.abs(Math.abs(ch) - Math.abs(r.amt)) < 1) r.amt = ch > 0 ? Math.abs(r.amt) : -Math.abs(r.amt), r.dir = ch > 0 ? 1 : -1; }
  });
  rows = rows.filter(function (r) { return r.amt; });
  // kunci unik per baris (untuk menandai baris yang sudah dicocokkan)
  var seen = {};
  rows.forEach(function (r) { var k = MT.acc + '|' + dk(r.ts) + '|' + r.amt + '|' + r.desc.replace(/\s+/g, ' ').slice(0, 40); seen[k] = (seen[k] || 0) + 1; r.key = k + '|' + seen[k]; });
  MT.desc = desc;
  return rows;
}

/* ---------- mencocokkan dengan catatan aplikasi ---------- */
function mtMatch() {
  var rows = MT.rows, acc = MT.acc; if (!rows.length) return null;
  var lo = dayStart(Math.min.apply(null, rows.map(function (r) { return r.ts; }))), hi = dayStart(Math.max.apply(null, rows.map(function (r) { return r.ts; }))) + DAY;
  var cs = DB.all('cash').filter(function (c) { return c.acc === acc && c.date >= lo - 3 * DAY && c.date < hi + 3 * DAY; });
  var byKey = {}; cs.forEach(function (c) { if (c.bankRef) (byKey[c.bankRef] = byKey[c.bankRef] || []).push(c); });
  var used = {};
  // kandidat: satu catatan, atau gabungan catatan dengan nomor referensi yang sama (misal transfer + ongkir, pencairan QRIS − MDR)
  var cand = cs.filter(function (c) { return !c.bankRef; }).map(function (c) { return { m: [c], amt: r2(c.amt), date: c.date }; });
  var groups = {}; cs.forEach(function (c) { if (!c.bankRef && c.ref) (groups[c.ref] = groups[c.ref] || []).push(c); });
  Object.keys(groups).forEach(function (k) { var g = groups[k]; if (g.length > 1) { var n = r2(sum(g, function (c) { return c.amt; })); if (n) cand.push({ m: g, amt: n, date: Math.max.apply(null, g.map(function (c) { return c.date; })), grp: 1 }); } });
  var res = { ok: [], bank: [], app: [], lo: lo, hi: hi };
  sortBy(rows.slice(), function (r) { return r.ts; }).forEach(function (r) {
    if (byKey[r.key]) { byKey[r.key].forEach(function (c) { used[c.id] = 1; }); res.ok.push({ r: r, m: byKey[r.key], prev: true }); return; }
    var best = null, bd = 99;
    cand.forEach(function (k) {
      if (Math.abs(k.amt - r.amt) >= 1 || k.m.some(function (c) { return used[c.id]; })) return;
      var dd = Math.abs(daysBetween(k.date, r.ts)) + (k.grp ? 0.5 : 0) + (k.date > r.ts + DAY ? 1 : 0); // dana biasanya masuk bank pada/after catatan kasir
      if (dd <= 3 && dd < bd) { bd = dd; best = k; }
    });
    if (best) { best.m.forEach(function (c) { used[c.id] = 1; }); res.ok.push({ r: r, m: best.m, days: Math.round(bd) }); }
    else res.bank.push(r);
  });
  // catatan aplikasi di periode mutasi yang tidak ada di bank (abaikan pasangan batal yang saling meniadakan & koreksi)
  var left = cs.filter(function (c) { return !used[c.id] && !c.bankRef && c.date >= lo && c.date < hi && c.kind !== 'koreksi'; });
  var net = {}; left.forEach(function (c) { if (c.ref) net[c.ref] = r2((net[c.ref] || 0) + c.amt); });
  res.app = sortBy(left.filter(function (c) { return !(c.ref && Math.abs(net[c.ref]) < 1 && left.filter(function (x) { return x.ref === c.ref; }).length > 1); }), function (c) { return c.date; });
  // saldo akhir menurut bank vs aplikasi
  var withBal = rows.filter(function (r) { return r.bal != null; });
  if (withBal.length) {
    var lastR = MT.desc ? withBal[0] : withBal[withBal.length - 1], end = dayStart(lastR.ts) + DAY;
    var a = DB.get('accounts', acc), after = sum(DB.all('cash').filter(function (c) { return c.acc === acc && c.date >= end; }), function (c) { return c.amt; });
    res.bankBal = lastR.bal; res.appBal = r2(nz(a.balance) - after); res.balDay = lastR.ts;
  }
  return res;
}

/* ---------- tampilan ---------- */
function finMutasi() {
  if (!isBoss()) return '<div class="alert">Hanya owner / manager.</div>';
  var banks = accs().filter(function (a) { return a.type === 'bank' || a.type === 'ewallet'; });
  if (!banks.length) return '<div class="alert">Belum ada akun bertipe rekening bank. Buat dulu di tab Akun & rekonsiliasi (misal: Mandiri, BRI).</div>';
  if (!MT || !DB.get('accounts', MT.acc)) MT = { acc: banks[0].id, bank: /bri/i.test(banks[0].name) ? 'bri' : /mandiri/i.test(banks[0].name) ? 'mandiri' : 'lain' };
  var B = MT_BANKS[MT.bank] || MT_BANKS.lain;
  var h = '<div class="card"><p class="mu">Unduh mutasi rekening dari internet banking, lalu unggah di sini. Aplikasi mencocokkan setiap uang masuk/keluar dengan catatan kasir & keuangan, sehingga terlihat transfer yang <b>belum masuk</b>, uang masuk yang <b>belum dicatat</b>, dan selisih saldo. File hanya dibaca di perangkat ini, tidak dikirim ke mana pun.</p><div class="fr">' +
    fld('Rekening di aplikasi', '<select data-ch="mtAcc">' + opt(banks.map(function (a) { return { v: a.id, l: a.name + ' (' + rp(a.balance) + ')' }; }), MT.acc) + '</select>') +
    fld('Bank', '<select data-ch="mtBank">' + opt(Object.keys(MT_BANKS).map(function (k) { return { v: k, l: MT_BANKS[k].l }; }), MT.bank) + '</select>') + '</div>' +
    '<div class="mu" style="margin:6px 0 10px">📥 ' + B.how + '</div>' +
    '<div class="row"><label class="btn a">📄 Pilih file mutasi (Excel / CSV)<input type="file" accept=".csv,.txt,.xls,.xlsx,.ods,.pdf" data-ch="mtFile" hidden></label><button class="btn o" data-act="mtPaste">📋 Tempel teks</button>' +
    (MT.name ? '<span class="mu">' + esc(MT.name) + '</span><button class="btn o sm" data-act="mtClear">Hapus</button>' : '') + '</div></div>';
  if (!MT.table) return h;
  // pemetaan kolom
  var cols = [{ v: '-1', l: '— tidak ada —' }].concat(MT.hdr.map(function (x, j) { return { v: String(j), l: (x || 'Kolom ' + (j + 1)) }; }));
  h += '<div class="card"><h3>Kolom yang dibaca</h3><p class="mu">Sudah ditebak otomatis. Ubah bila ada yang keliru.</p><div class="grid g4">' + MT_ROLES.map(function (rl) {
    var v = rl[0] === 'desc' ? String(MT.map.desc[0] != null ? MT.map.desc[0] : -1) : String(MT.map[rl[0]]);
    return fld(rl[1], '<select data-ch="mtMap" data-k="' + rl[0] + '">' + opt(cols, v) + '</select>');
  }).join('') + '</div>';
  var rows = MT.rows;
  h += '<p class="mu">' + rows.length + ' transaksi terbaca' + (rows.length ? ', ' + fdate(Math.min.apply(null, rows.map(function (r) { return r.ts; }))) + ' – ' + fdate(Math.max.apply(null, rows.map(function (r) { return r.ts; }))) + '. Masuk ' + rp(sum(rows.filter(function (r) { return r.amt > 0; }), function (r) { return r.amt; })) + ' · keluar ' + rp(-sum(rows.filter(function (r) { return r.amt < 0; }), function (r) { return r.amt; })) : '') + '</p>';
  if (!rows.length) return h + '<div class="alert bad">Belum ada transaksi yang terbaca. Periksa pilihan kolom Tanggal dan Debet/Kredit (atau Nominal) di atas.</div></div>';
  h += '</div>';
  var R = MT.res = mtMatch();
  h += '<div class="grid g4" style="margin-bottom:12px"><div class="stat"><div class="k">Cocok</div><div class="v ok">' + R.ok.length + '</div></div>' +
    '<div class="stat"><div class="k">Ada di bank, belum dicatat</div><div class="v ' + (R.bank.length ? 'warn' : '') + '">' + R.bank.length + '</div><div class="s">' + rp(sum(R.bank, function (r) { return Math.abs(r.amt); })) + '</div></div>' +
    '<div class="stat"><div class="k">Dicatat, tidak ada di bank</div><div class="v ' + (R.app.length ? 'bad' : '') + '">' + R.app.length + '</div><div class="s">' + rp(sum(R.app, function (c) { return Math.abs(c.amt); })) + '</div></div>' +
    (R.bankBal != null ? '<div class="stat"><div class="k">Saldo ' + fdate(R.balDay) + '</div><div class="v">' + rp(R.bankBal) + '</div><div class="s">aplikasi ' + rp(R.appBal) + (Math.abs(R.bankBal - R.appBal) >= 1 ? ' · <b class="bad">selisih ' + rp(R.bankBal - R.appBal) + '</b>' : ' · ✔ sama') + '</div></div>' : '<div class="stat"><div class="k">Saldo</div><div class="v">-</div><div class="s">file tanpa kolom saldo</div></div>') + '</div>';

  if (R.bank.length) {
    h += '<div class="card"><h3>❓ Ada di rekening, belum dicatat di aplikasi (' + R.bank.length + ')</h3><p class="mu">Pilih jenisnya lalu tekan <b>Catat</b>. Tanggalnya mengikuti tanggal mutasi.</p><div class="tw"><table>' + R.bank.map(function (r, i) { return mtBankRow(r, i); }).join('') + '</table></div></div>';
  }
  if (R.app.length) {
    h += '<div class="card"><h3>⚠️ Dicatat di aplikasi, tidak ada di mutasi (' + R.app.length + ')</h3><p class="mu">Periksa: transfer pelanggan belum masuk / bukti transfer palsu, salah pilih rekening saat di kasir, atau dana masuk di luar tanggal file ini.</p><div class="tw"><table><tr><th>Waktu</th><th>Catatan</th><th>Jenis</th><th class="num">Jumlah</th><th></th></tr>' + R.app.map(function (c) {
      var s = c.ref && DB.get('sales', c.ref);
      return '<tr><td>' + fdt(c.date) + '</td><td>' + esc(c.note || '') + (c.refNo ? ' <span class="mu">' + esc(c.refNo) + '</span>' : '') + '<div class="mu">' + esc((c.by || '').split('@')[0]) + '</div></td><td>' + esc(CASH_KINDS[c.kind] || c.kind) + '</td><td class="num ' + (c.amt < 0 ? 'bad' : 'ok') + '">' + rp(c.amt) + '</td><td>' + (s ? '<button class="btn o sm" data-act="saleView" data-id="' + s.id + '">Lihat nota</button>' : '') + '</td></tr>';
    }).join('') + '</table></div></div>';
  }
  var fresh = R.ok.filter(function (x) { return !x.prev; });
  h += '<div class="card"><div class="row"><h3 style="flex:1;margin:0">✔ Cocok (' + R.ok.length + ')</h3>' + (fresh.length ? '<button class="btn g" data-act="mtMark">Tandai ' + fresh.length + ' transaksi sudah dicek</button>' : '') + '</div>' +
    '<p class="mu">Transaksi yang sudah ditandai tidak dicocokkan ulang saat Anda mengunggah file berikutnya.</p>' +
    (R.ok.length ? '<details><summary>Lihat daftar</summary><div class="tw"><table><tr><th>Mutasi bank</th><th class="num">Jumlah</th><th>Catatan aplikasi</th></tr>' + R.ok.map(function (x) {
      return '<tr><td>' + fdate(x.r.ts) + '<div class="mu">' + esc(x.r.desc.slice(0, 60)) + '</div></td><td class="num">' + rp(x.r.amt) + '</td><td>' + x.m.map(function (c) { return esc(c.note || CASH_KINDS[c.kind]) + ' <span class="mu">' + fdt(c.date) + '</span>'; }).join('<br>') + (x.prev ? ' <span class="tag ok">sudah dicek</span>' : x.days ? ' <span class="tag">selisih ' + x.days + ' hari</span>' : '') + '</td></tr>';
    }).join('') + '</table></div></details>' : '') + '</div>';
  if (R.bankBal != null && Math.abs(R.bankBal - R.appBal) >= 1) {
    h += '<div class="card"><h3>Selisih saldo ' + rp(R.bankBal - R.appBal) + '</h3><p class="mu">Catat dulu transaksi di bagian ❓ di atas; selisih biasanya hilang sendiri. Bila masih ada (biaya admin, bunga, pajak bunga), samakan saldo dengan tombol ini: selisihnya dicatat sebagai <b>koreksi</b>.</p><button class="btn o" data-act="mtRecon">Samakan saldo dengan bank</button></div>';
  }
  return h;
}
function mtBankRow(r, i) {
  var inn = r.amt > 0, a = Math.abs(r.amt), others = accs().filter(function (x) { return x.id !== MT.acc; });
  var o = [];
  if (inn) {
    L.receivables().filter(function (s) { return Math.abs(nz(s.due) - a) < 1; }).slice(0, 5).forEach(function (s) { o.push({ v: 'ar:' + s.id, l: 'Pelunasan piutang ' + (s.custName || '') + ' ' + s.no }); });
    o.push({ v: 'lain', l: 'Pemasukan lain' }, { v: 'modal', l: 'Setor modal' });
    others.forEach(function (x) { o.push({ v: 'tf:' + x.id, l: 'Pindahan dari ' + x.name }); });
    L.receivables().filter(function (s) { return nz(s.due) > a + 1; }).slice(0, 10).forEach(function (s) { o.push({ v: 'ar:' + s.id, l: 'Cicilan piutang ' + (s.custName || '') + ' ' + s.no + ' (sisa ' + rp(s.due) + ')' }); });
  } else {
    L.payables().filter(function (p) { return Math.abs(nz(p.due) - a) < 1; }).slice(0, 5).forEach(function (p) { o.push({ v: 'ap:' + p.id, l: 'Bayar ' + p.supName + ' ' + p.no }); });
    if (/adm|biaya|fee|charge|pajak|tax/i.test(r.desc)) o.push({ v: 'biaya:Biaya admin & MDR', l: 'Biaya admin bank' });
    S().expenseCats.forEach(function (c) { o.push({ v: 'biaya:' + c, l: 'Pengeluaran: ' + c }); });
    o.push({ v: 'prive', l: 'Ambil pribadi (prive)' });
    others.forEach(function (x) { o.push({ v: 'tf:' + x.id, l: 'Pindah ke ' + x.name }); });
    L.payables().filter(function (p) { return nz(p.due) > a + 1; }).slice(0, 10).forEach(function (p) { o.push({ v: 'ap:' + p.id, l: 'Cicilan ' + p.supName + ' ' + p.no + ' (sisa ' + rp(p.due) + ')' }); });
  }
  return '<tr><td>' + fdate(r.ts) + '</td><td style="max-width:320px">' + esc(r.desc) + '</td><td class="num ' + (inn ? 'ok' : 'bad') + '">' + rp(r.amt) + '</td><td><select id="mtA' + i + '" style="min-width:220px">' + opt(o, o[0] && o[0].v) + '</select></td><td><button class="btn sm" data-act="mtBook" data-i="' + i + '">Catat</button></td></tr>';
}

/* ---------- aksi ---------- */
function mtSetTable(table, name) {
  if (!table || !table.length) return toast('Tidak ada tabel yang terbaca dari file ini', true);
  var g = mtGuess(table), saved = null;
  try { saved = JSON.parse(localStorage.getItem('bt_mtmap_' + MT.acc) || 'null'); } catch (e) { }
  MT.table = table; MT.hi = g.hi; MT.hdr = g.hdr; MT.map = g.map; MT.name = name;
  if (saved && saved.hdr && saved.hdr.join('|') === g.hdr.join('|')) MT.map = saved.map; // format sama dengan file sebelumnya
  MT.rows = mtRows(); MT.res = mtMatch(); render();
}
ACT.mtAcc = function (el) { var a = DB.get('accounts', el.value); MT = { acc: el.value, bank: /bri/i.test(a.name) ? 'bri' : /mandiri/i.test(a.name) ? 'mandiri' : (MT ? MT.bank : 'lain') }; render(); };
ACT.mtBank = function (el) { MT.bank = el.value; render(); };
ACT.mtClear = function () { MT = { acc: MT.acc, bank: MT.bank }; render(); };
ACT.mtFile = function (el) {
  var f = el.files[0]; if (!f) return;
  toast('Membaca ' + f.name + '…');
  mtReadFile(f).then(function (t) { mtSetTable(t, f.name); }).catch(function (e) { toast(e.message, true); });
};
ACT.mtPaste = function () {
  modal('Tempel teks mutasi', '<p class="mu">Salin tabel mutasi dari halaman internet banking atau dari file PDF (blok tabelnya, Ctrl+C), lalu tempel di sini (Ctrl+V).</p><textarea id="mtT" rows="12" style="font-family:monospace;font-size:12px"></textarea><div class="row end"><button class="btn a" id="mtGo">Baca</button></div>', true);
  $('mtGo').onclick = function () { var t = $('mtT').value; if (!t.trim()) return; closeModal(); mtSetTable(mtCsv(t) || mtLines(t), 'Teks yang ditempel'); };
};
ACT.mtMap = function (el) {
  var k = el.dataset.k, v = +el.value;
  if (k === 'desc') MT.map.desc = v >= 0 ? [v].concat(MT.map.desc.filter(function (x) { return x !== v; }).slice(1)) : []; else MT.map[k] = v;
  localStorage.setItem('bt_mtmap_' + MT.acc, JSON.stringify({ hdr: MT.hdr, map: MT.map }));
  MT.rows = mtRows(); MT.res = mtMatch(); render();
};
ACT.mtBook = function (el) {
  var r = MT.res.bank[+el.dataset.i], act = $('mtA' + el.dataset.i).value, a = Math.abs(r.amt), acc = MT.acc, p;
  var note = r.desc.slice(0, 80);
  L.tag = { acc: acc, d: { bankRef: r.key } };
  try {
    p = L.at(r.ts, function () {
      if (act.indexOf('ar:') === 0) { var s = DB.get('sales', act.slice(3)); return L.payReceivable(s, acc, a); }
      if (act.indexOf('ap:') === 0) { var pu = DB.get('purchases', act.slice(3)); return L.payPurchase(pu, acc, a); }
      if (act.indexOf('tf:') === 0) { var o = act.slice(3); return r.amt > 0 ? L.transfer(o, acc, a, note) : L.transfer(acc, o, a, note); }
      if (act.indexOf('biaya:') === 0) return L.cashEntry({ kind: 'biaya', acc: acc, amt: a, cat: act.slice(6), note: note });
      return L.cashEntry({ kind: act, acc: acc, amt: a, note: note });
    });
  } catch (e) { L.tag = null; return toast(e.message, true); }
  L.tag = null;
  Promise.resolve(p).then(function () { toast('Tercatat ' + rp(r.amt)); render(); }).catch(function (e) { toast(e.message, true); });
};
ACT.mtMark = function () {
  var ops = [];
  MT.res.ok.filter(function (x) { return !x.prev; }).forEach(function (x) { x.m.forEach(function (c) { ops.push({ t: 'upd', c: 'cash', id: c.id, d: { bankRef: x.r.key, bankAt: Date.now() } }); }); });
  L.audit(ops, 'Cocokkan mutasi', accName(MT.acc), ops.length + ' catatan');
  DB.commit(ops).then(function () { toast('Ditandai sudah dicek'); render(); });
};
ACT.mtRecon = function () {
  var R = MT.res, a = DB.get('accounts', MT.acc), diff = r2(R.bankBal - R.appBal);
  confirmBox('Catat koreksi ' + rp(diff) + ' supaya saldo ' + esc(a.name) + ' sama dengan bank per ' + fdate(R.balDay) + '?', 'Samakan saldo', function () {
    L.reconcile(MT.acc, r2(nz(a.balance) + diff), 'Samakan dengan mutasi bank ' + fdate(R.balDay)).then(function () { toast('Saldo disamakan'); render(); });
  });
};
