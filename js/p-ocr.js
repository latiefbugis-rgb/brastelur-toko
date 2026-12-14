/* p-ocr.js: baca tulisan dari foto nota / daftar barang (OCR di perangkat, tanpa server),
   lalu cocokkan ke produk dan masukkan ke formulir pembelian / barang masuk.
   Pustaka: Tesseract.js (Apache-2.0), dimuat hanya saat dipakai. */
var OCR = null;
var OCR_UNIT = {
  karung: ['karung', 'krg', 'krung', 'sak', 'zak', 'kr'], rak: ['rak', 'rk'], '½ rak': ['½rak', '1/2rak', 'setengahrak', '½', '1/2'], butir: ['butir', 'btr', 'btir'],
  pcs: ['pcs', 'pc', 'bh', 'buah', 'biji', 'bj', 'pce', 'pack', 'pak', 'pck', 'bks', 'bungkus', 'pouch', 'botol', 'btl', 'toples', 'tpl'],
  dus: ['dus', 'ds', 'dos', 'box', 'ctn', 'karton', 'krt', 'bal'], kg: ['kg', 'kilo', 'kgs'], liter: ['liter', 'ltr', 'lt', 'l'], gram: ['gram', 'gr', 'g'], ml: ['ml']
};
var OCR_MEASURE = { kg: 1, liter: 1, gram: 1, ml: 1 };
var OCR_SKIP = /(sub\s*total|total|jumlah|grand|tanggal|tgl|nota|faktur|invoice|kasir|terima\s*kasih|telp|tlp|hp\b|kembali|bayar|tunai|diskon|disc|ppn|pajak|hormat|alamat|jl\.|no\.\s*\d|hal\b|halaman|penerima|pengirim|sisa|dp\b|lunas|rekening|bank|bca|bri\b|mandiri)/i;

function ocrUnitOf(w) {
  w = String(w || '').toLowerCase().replace(/[^a-z½\/0-9]/g, '');
  for (var k in OCR_UNIT) if (OCR_UNIT[k].indexOf(w) >= 0) return k;
  return '';
}
function ocrNum(t) {
  t = String(t || '').toLowerCase().replace(/^rp\.?/, '').replace(/^@/, '').replace(/,-$|\.-$|-$/, '');
  if (/^[0-9oOlI.,]+(rb|k|jt)?$/i.test(t) && /\d/.test(t)) t = t.replace(/[oO]/g, '0').replace(/[lI]/g, '1');
  var m = t.match(/^(\d+(?:[.,]\d+)*)(rb|k|jt)?$/); if (!m) return null;
  var s = m[1], mult = m[2] === 'rb' || m[2] === 'k' ? 1000 : m[2] === 'jt' ? 1e6 : 1, v;
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) v = +s.replace(/[.,]/g, '');
  else v = +s.replace(/\./g, '').replace(',', '.');
  return isNaN(v) ? null : { v: v * mult, money: /[.,]\d{3}$/.test(s) || !!m[2] || v * mult >= 1000 };
}
var OCR_ABBR = { brs: 'beras', bras: 'beras', tlr: 'telur', tlur: 'telur', myk: 'minyak', mnyk: 'minyak', kurma: 'kurma', grm: 'gram' };
function ocrNorm(s) {
  return String(s || '').toLowerCase().replace(/½/g, ' setengah ').replace(/(\d)([a-z])/g, '$1 $2').replace(/[^a-z0-9]+/g, ' ').trim()
    .split(' ').map(function (t) { return OCR_ABBR[t] || t; }).join(' ');
}
function ocrDice(a, b) {
  a = a.replace(/ /g, ''); b = b.replace(/ /g, ''); if (!a || !b) return 0; if (a === b) return 1;
  var g = {}, n = 0, i; for (i = 0; i < a.length - 1; i++) { var x = a.substr(i, 2); g[x] = (g[x] || 0) + 1; }
  for (i = 0; i < b.length - 1; i++) { var y = b.substr(i, 2); if (g[y]) { g[y]--; n++; } }
  return 2 * n / (a.length + b.length - 2);
}
function ocrMatch(name, supId) {
  var nn = ocrNorm(name); if (!nn) return { p: null, s: 0 };
  var tok = nn.split(' '), best = null, bs = 0;
  DB.all('products').filter(function (p) { return p.active !== false; }).forEach(function (p) {
    var cands = [p.name].concat((p.aliases || []).map(function (a) { return a.n || a; }));
    var codes = []; unitsOf(p).forEach(function (u) { String(u.barcode || '').split(',').forEach(function (c) { if (c.trim()) codes.push(c.trim().toLowerCase()); }); });
    var sc = 0;
    if (tok.some(function (t) { return codes.indexOf(t) >= 0; })) sc = 0.95;
    cands.forEach(function (c) {
      var cn = ocrNorm(c), ct = cn.split(' '), hit = ct.filter(function (t) { return t.length > 1 && tok.indexOf(t) >= 0; }).length;
      var v = Math.max(ocrDice(nn, cn), ct.length ? hit / Math.max(ct.length, Math.min(tok.length, ct.length + 1)) : 0);
      if (v > sc) sc = v;
    });
    if (supId && p.lastSup === supId) sc += 0.08;
    if (sc > bs) { bs = sc; best = p; }
  });
  return bs >= 0.4 ? { p: best, s: bs } : { p: null, s: bs };
}
function ocrPickUnit(p, u) {
  if (!p) return u || '';
  var us = unitsOf(p);
  if (u) { var hit = us.filter(function (x) { return ocrUnitOf(x.n) === u || x.n.toLowerCase() === u; })[0]; if (hit) return hit.n; }
  return p.buyUnit || us[us.length - 1].n;
}
// satu baris teks → { name, qty, unit, price }
function ocrLine(line, supId) {
  var raw = line.trim(); if (!raw || !/[a-z]/i.test(raw)) return null;
  var ex = raw.match(/\b(ongkir|ongkos(\s*kirim)?|biaya\s*kirim|kirim|bongkar(\s*muat)?|kuli|angkut)\b/i);
  if (ex) { var nums = raw.split(/\s+/).map(ocrNum).filter(function (x) { return x && x.v >= 100; }); if (nums.length) return { extra: /bongkar|kuli|angkut/i.test(ex[0]) ? 'bongkar' : 'ongkir', on: true, raw: raw, amt: nums[nums.length - 1].v }; }
  if (OCR_SKIP.test(raw)) return null;
  var s = raw.replace(/[|_~*"“”]/g, ' ').replace(/(\d)\s*([xX×])\s*(?=\d)/g, '$1 x ').replace(/[@]/g, ' @').replace(/rp\.?\s*/gi, ' ');
  var tk = s.split(/\s+/).filter(Boolean), items = [];
  tk.forEach(function (t) {
    var m = t.match(/^(\d+(?:[.,]\d+)?)([a-z½\/]+)$/i);
    if (m && ocrUnitOf(m[2])) { items.push({ t: m[1], n: ocrNum(m[1]) }); items.push({ t: m[2], u: ocrUnitOf(m[2]) }); return; }
    var m2 = t.match(/^[xX×](\d+(?:[.,]\d+)?)$/); if (m2) { items.push({ t: m2[1], n: ocrNum(m2[1]), x: 1 }); return; }
    if (t === '1/2' || t === '½') { items.push({ t: t, half: 1 }); return; }
    var u = /^[a-z½\/]+\.?$/i.test(t) ? ocrUnitOf(t) : '';
    if (u) { items.push({ t: t, u: u }); return; }
    var n = ocrNum(t); items.push(n ? { t: t, n: n } : { t: t });
  });
  // pasangan angka + satuan; satuan kemasan (karung/rak/pcs/dus) lebih diutamakan dari ukuran (kg/liter)
  var pairs = [];
  items.forEach(function (it, i) {
    if (it.half && items[i + 1] && items[i + 1].u === 'rak') { var pre = items[i - 1] && items[i - 1].n && !items[i - 1].n.money ? i - 1 : -1; pairs.push({ i: i, j: i + 1, q: pre >= 0 ? items[pre].n.v : 1, u: '½ rak', pre: pre }); return; }
    if (it.u && items[i - 1] && items[i - 1].n && !items[i - 1].n.money) pairs.push({ i: i - 1, j: i, q: items[i - 1].n.v, u: it.u, pre: -1 });
  });
  function build(pick) {
    var used = {}, qty = 0, unit = '';
    if (pick) { qty = pick.q; unit = pick.u; used[pick.i] = used[pick.j] = 1; if (pick.pre >= 0) used[pick.pre] = 1; }
    else {
      var xi = -1;
      items.forEach(function (it, i) { if (it.x || (it.n && !it.n.money && ((items[i + 1] && /^[xX×]$/.test(items[i + 1].t)) || (items[i - 1] && /^[xX×]$/.test(items[i - 1].t))))) xi = i; });
      var inPair = {}; pairs.forEach(function (q) { inPair[q.i] = inPair[q.j] = 1; });
      if (xi < 0) items.forEach(function (it, i) { if (xi < 0 && !inPair[i] && it.n && !it.n.money && it.n.v > 0 && it.n.v < 1000 && i > 0 && items.slice(i + 1).some(function (x) { return x.n && x.n.money; })) xi = i; });
      if (xi < 0 && items[0] && items[0].n && !items[0].n.money && items.length > 2) xi = 0;
      if (xi >= 0) { qty = items[xi].n.v; used[xi] = 1; }
    }
    var money = []; items.forEach(function (it, i) { if (!used[i] && it.n && it.n.money && it.n.v >= 100) { money.push(it.n.v); used[i] = 1; } });
    var name = items.filter(function (it, i) { return !used[i] && !/^[xX×@:=\-–.,]+$/.test(it.t); }).map(function (it) { return it.t; }).join(' ').replace(/\s+/g, ' ').replace(/^[\d.)\-–\s]+(?=[a-z])/i, '').trim();
    return { qty: qty || 1, unit: unit, money: money, name: name };
  }
  var pick = pairs.filter(function (q) { return !OCR_MEASURE[q.u]; }).pop() || pairs[pairs.length - 1] || null;
  if (!items.some(function (x) { return x.n; })) return null;
  var b = build(pick); if (!b.name || !/[a-z]{2}/i.test(b.name)) return null;
  var m = ocrMatch(b.name, supId), p = m.p;
  // "Beras Lahap 25kg" → 25kg bagian dari nama bila produknya tidak punya satuan kg
  if (pick && OCR_MEASURE[pick.u] && (!p || !unitsOf(p).some(function (u) { return ocrUnitOf(u.n) === pick.u; }))) {
    var b2 = build(null), m2 = ocrMatch(b2.name, supId);
    if (m2.p && m2.s >= m.s) { b = b2; m = m2; p = m2.p; }
  }
  var qty = b.qty, money = b.money, u = ocrPickUnit(p, b.unit), price = 0, good = false;
  if (money.length >= 2) {
    var a = money[0], z = money[money.length - 1];
    if (a > z) { var tt = a; a = z; z = tt; }
    var fx = ocrFix(qty, a, z); qty = fx.q; price = fx.p; good = !!fx.g;
  } else if (money.length === 1) {
    var v = money[0], lp = p && p.lastBuy ? nz(p.lastBuy) * unitOf(p, u).f : 0;
    price = v; if (qty > 1 && lp && Math.abs(v / qty - lp) < Math.abs(v - lp)) price = r2(v / qty);
  }
  return { on: !!(p && price), raw: raw, name: b.name, pid: p ? p.id : '', score: m.s, qty: qty, unit: u, rawUnit: b.unit, price: price, full: good };
}
function ocrNameOnly(l) { return l.split(/\s+/).filter(function (t) { return /[a-z]{2}/i.test(t) && !ocrNum(t) && !ocrUnitOf(t); }).join(' '); }
// nota bergaya kasir: nama barang di satu baris, "10 SAK 375,000 3,750,000" di baris berikutnya
// angka 0 sering terbaca 9 (atau 6/8): cari harga & jumlah yang cocok dengan subtotal
function ocrVar(v) {
  var t = String(Math.round(v)), out = [v], idx = [];
  for (var i = 0; i < t.length; i++) if (i > 0 && /[968]/.test(t[i])) idx.push(i);
  idx = idx.slice(-4);
  for (var m = 1; m < (1 << idx.length); m++) { var a = t.split(''); idx.forEach(function (k, j) { if (m & (1 << j)) a[k] = '0'; }); out.push(+a.join('')); }
  return out;
}
function ocrFix(qty, a, z) {
  var tol = 2, ok = function (q, p) { return q > 0 && p > 0 && Math.abs(q * p - z) <= tol; };
  var ps0 = ocrVar(a), qs0 = ocrVar(qty), i0, j0;
  for (i0 = 0; i0 < qs0.length; i0++) for (j0 = 0; j0 < ps0.length; j0++) if (ok(qs0[i0], ps0[j0])) return { q: qs0[i0], p: ps0[j0], g: 1 };
  tol = Math.max(2, z * 0.0002);
  if (ok(qty, a)) return { q: qty, p: a, g: 1 };
  var ps = ocrVar(a), qs = ocrVar(qty), zs = ocrVar(z), i, j;
  for (i = 0; i < qs.length; i++) for (j = 0; j < ps.length; j++) if (ok(qs[i], ps[j])) return { q: qs[i], p: ps[j], g: 1 };
  for (i = 0; i < ps.length; i++) { var q = z / ps[i]; if (q >= 1 && Math.abs(q - Math.round(q * 2) / 2) < 0.005) return { q: Math.round(q * 2) / 2, p: ps[i], g: 1 }; }
  if (qty > 1 && z % qty === 0 && (z / qty) % 100 === 0 && Math.abs(z / qty - a) < a * 0.1) return { q: qty, p: z / qty, g: 1 };
  for (i = 0; i < zs.length; i++) for (j = 0; j < ps.length; j++) if (Math.abs(qty * ps[j] - zs[i]) < 2) return { q: qty, p: ps[j], g: 1 };
  if (Math.abs(a * qty - z) <= z * 0.02) return { q: qty, p: a };
  return { q: qty === 1 ? (Math.round(z / a * 100) / 100 || 1) : qty, p: a };
}
function ocrParse(text, supId) {
  var out = [], prev = null;
  text.split(/\r?\n/).map(function (l) { return l.replace(/[|“”"’'`]+/g, ' ').replace(/(\d)([.,])\s+(\d{3})(?!\d)/g, '$1$2$3').replace(/(\d)\s+([.,]\d{3})(?!\d)/g, '$1$2').trim(); }).filter(Boolean).forEach(function (l) {
    var r = ocrLine(l, supId), money = /\d[.,]\d{3}/.test(l);
    if (prev && money && !(prev.r && prev.r.full && prev.r.pid) && (!r || !r.pid)) {
      var pn = ocrNameOnly(prev.l), r2 = pn ? ocrLine(pn + ' ' + l, supId) : null;
      if (r2 && r2.pid && (!r || !r.pid || r2.score > r.score)) { r2.raw = prev.l + ' / ' + l; if (prev.r) out.splice(out.indexOf(prev.r), 1); out.push(r2); prev = null; return; }
    }
    if (r) out.push(r);
    prev = { l: l, r: r };
  });
  return out;
}
function ocrQuality(rows) { return rows.filter(function (r) { return r.pid && r.price; }).length * 2 + rows.filter(function (r) { return r.pid && r.full; }).length; }

/* ---------- gambar → teks ---------- */
function ocrLib(cb) {
  if (window.Tesseract) return cb();
  var s = document.createElement('script'); s.src = 'js/vendor/ocr/tesseract.min.js';
  s.onload = cb; s.onerror = function () { $('ocMsg') && ($('ocMsg').innerHTML = '<span class="bad">Pembaca tulisan gagal dimuat. Pastikan ada internet (hanya perlu sekali), lalu coba lagi.</span>'); };
  document.head.appendChild(s);
}
function ocrPrep(file, cb) {
  var fr = new FileReader();
  fr.onload = function () {
    var im = new Image();
    im.onload = function () {
      var L0 = Math.max(im.width, im.height), sc = Math.max(0.5, Math.min(2, 1800 / L0)), w = Math.round(im.width * sc), h = Math.round(im.height * sc);
      var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d');
      x.drawImage(im, 0, 0, w, h);
      var d = x.getImageData(0, 0, w, h), a = d.data, n = w * h, g = new Float32Array(n), i;
      for (i = 0; i < n; i++) g[i] = a[i * 4] * 0.299 + a[i * 4 + 1] * 0.587 + a[i * 4 + 2] * 0.114;
      // haluskan sedikit: menghilangkan pola garis (moiré) dari foto layar & bintik JPEG
      var r = Math.max(1, Math.round(Math.min(w, h) / 900)); g = ocrBox(ocrBox(g, w, h, r), w, h, r);
      var bg = ocrBox(g, w, h, Math.round(Math.max(w, h) / 50)), dd = new Float32Array(n), hist = new Uint32Array(256);
      var lo = 255, hi = 0;
      for (i = 0; i < n; i++) { dd[i] = Math.max(0, bg[i] - g[i]); hist[Math.min(255, Math.round(dd[i]))]++; }
      var acc = 0, top = 255; for (i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.01) { top = Math.max(i, 8); break; } }
      // varian A: ambang adaptif (hitam-putih), varian B: hanya dihaluskan + kontras
      var cA = document.createElement('canvas'), cB = document.createElement('canvas'); cA.width = cB.width = w; cA.height = cB.height = h;
      var dA = cA.getContext('2d').createImageData(w, h), dB = cB.getContext('2d').createImageData(w, h), th = top * 60 / 255;
      for (i = 0; i < n; i++) { if (g[i] < lo) lo = g[i]; if (g[i] > hi) hi = g[i]; }
      var k = 255 / Math.max(1, hi - lo);
      for (i = 0; i < n; i++) {
        var vA = dd[i] > th ? 0 : 255, vB = Math.max(0, Math.min(255, (g[i] - lo) * k));
        dA.data[i * 4] = dA.data[i * 4 + 1] = dA.data[i * 4 + 2] = vA; dA.data[i * 4 + 3] = 255;
        dB.data[i * 4] = dB.data[i * 4 + 1] = dB.data[i * 4 + 2] = vB; dB.data[i * 4 + 3] = 255;
      }
      cA.getContext('2d').putImageData(dA, 0, 0); cB.getContext('2d').putImageData(dB, 0, 0);
      cb([cA, cB], fr.result);
    };
    im.src = fr.result;
  };
  fr.readAsDataURL(file);
}
// rata-rata kotak (box blur) memakai integral image
function ocrBox(src, w, h, r) {
  if (r < 1) return src;
  var I = new Float64Array((w + 1) * (h + 1)), out = new Float32Array(w * h), x, y;
  for (y = 0; y < h; y++) { var row = 0; for (x = 0; x < w; x++) { row += src[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
  for (y = 0; y < h; y++) { var y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (x = 0; x < w; x++) { var x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      out[y * w + x] = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((y1 - y0) * (x1 - x0)); } }
  return out;
}
function ocrRead(canvases, prog) {
  var base = new URL('js/vendor/ocr/', location.href).href, done = 0, n = canvases.length;
  return Tesseract.createWorker('ind', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base + 'lang', gzip: false, logger: function (m) { if (m.status === 'recognizing text') prog((done + m.progress) / n); } })
    .then(function (w) {
      return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }).then(function () {
        var texts = [], ch = Promise.resolve();
        canvases.forEach(function (cv) { ch = ch.then(function () { return w.recognize(cv); }).then(function (r) { texts.push(r.data.text); done++; }); });
        return ch.then(function () { w.terminate(); return texts; });
      });
    });
}

/* ---------- jendela ---------- */
// opt: { supId, onDone(items[]), title }
function ocrStart(o) {
  OCR = { o: o, text: '', rows: [] };
  modal('📷 Baca dari foto / teks', '<p class="mu">Foto <b>nota / daftar barang dari supplier</b> dengan terang dan lurus (tidak miring, tidak buram). Tulisan cetak terbaca paling baik; tulisan tangan sering salah baca. Pembacaan dilakukan di perangkat ini.</p>' +
    '<div class="row" style="flex-wrap:wrap"><label class="btn">📷 Ambil / pilih foto<input type="file" accept="image/*" id="ocFile" data-ch="ocFile" hidden></label><button class="btn o" data-act="ocPaste">✎ Tempel teks (misal pesan WA supplier)</button></div>' +
    '<div id="ocMsg" class="mu" style="margin-top:8px"></div><div id="ocImg"></div>', true);
}
ACT.ocFile = function (el) {
  var f = el.files[0]; if (!f) return;
  $('ocMsg').textContent = 'Menyiapkan gambar…';
  ocrPrep(f, function (cvs, url) {
    $('ocImg').innerHTML = '<img src="' + url + '" style="max-width:100%;max-height:220px;border-radius:8px;margin-top:8px">';
    $('ocMsg').innerHTML = 'Memuat pembaca tulisan… <span class="mu">(pertama kali ± 9 MB, berikutnya lebih cepat)</span>';
    ocrLib(function () {
      ocrRead(cvs, function (p) { if ($('ocMsg')) $('ocMsg').innerHTML = 'Membaca tulisan… <b>' + Math.round(p * 100) + '%</b>'; })
        .then(function (ts) { // pakai bacaan yang menghasilkan barang paling lengkap
          var best = ts[0], bq = -1; ts.forEach(function (t) { var q = ocrQuality(ocrParse(t, OCR.o.supId)); if (q > bq) { bq = q; best = t; } });
          OCR.text = best; ocrText(); })
        .catch(function (e) { if ($('ocMsg')) $('ocMsg').innerHTML = '<span class="bad">Gagal membaca: ' + esc(e && e.message || e) + '</span>'; });
    });
  });
};
ACT.ocPaste = function () { OCR.text = ''; ocrText(); };
function ocrText() {
  modal('📷 Periksa teks yang terbaca', '<p class="mu">Betulkan huruf/angka yang salah baca kalau perlu. <b>Satu barang per baris</b>, misal: <code>Telur Besar 20 rak 58.000</code> atau <code>Beras Lahap 25kg 2 krg 382.500 765.000</code>.</p>' +
    '<textarea id="ocT" rows="10" style="width:100%;font-family:monospace">' + esc(OCR.text) + '</textarea>' +
    '<div class="row end"><button class="btn o" data-act="ocAgain">← Foto lain</button><button class="btn" data-act="ocProc">Cocokkan ke produk →</button></div>', true);
}
ACT.ocAgain = function () { ocrStart(OCR.o); };
ACT.ocProc = function () {
  OCR.text = $('ocT').value; OCR.rows = ocrParse(OCR.text, OCR.o.supId);
  if (!OCR.rows.length) return toast('Tidak ada baris barang yang dikenali. Pastikan tiap baris berisi nama barang dan angka.', true);
  ocrReview();
};
function ocrRows() {
  document.querySelectorAll('#ocR [data-i]').forEach(function (tr) {
    var r = OCR.rows[+tr.dataset.i];
    if (r.extra) { r.on = tr.querySelector('.ocOn').checked; r.amt = nz(tr.querySelector('.ocPr').value); return; }
    r.on = tr.querySelector('.ocOn').checked; r.pid = tr.querySelector('.ocP').value; r.qty = tr.querySelector('.ocQ').value;
    r.unit = tr.querySelector('.ocU') ? tr.querySelector('.ocU').value : r.unit; r.price = tr.querySelector('.ocPr').value;
  });
}
function ocrReviewM(ps) {
  var tot = 0, h = '<p class="mu">Periksa setiap barang. Yang tidak dicentang atau belum punya produk tidak dimasukkan.</p><div id="ocR">';
  OCR.rows.forEach(function (r, i) {
    var box = '<div data-i="' + i + '" style="border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:10px' + (!r.extra && !prod(r.pid) ? ';background:#fff7e6' : '') + '">';
    var chk = '<label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" class="ocOn"' + (r.on ? ' checked' : '') + ' data-ch="ocSet" style="width:auto;margin-top:3px"><span style="font-size:12px">' + esc(r.raw) + '</span></label>';
    if (r.extra) { h += box + chk + fld(r.extra === 'ongkir' ? 'Ongkos kirim (biaya tambahan)' : 'Bongkar muat (biaya tambahan)', '<input type="number" step="500" class="ocPr" value="' + esc(r.amt) + '" data-ch="ocSet">') + '</div>'; return; }
    var p = prod(r.pid), sub = nz(r.qty) * nz(r.price); if (r.on && p) tot += sub;
    h += box + chk + (p && r.score < 0.6 ? '<div class="mu">cek: kecocokan rendah</div>' : '') + (!p ? '<div class="mu">"' + esc(r.name) + '" belum cocok, pilih produknya</div>' : '') +
      fld('Produk', '<select class="ocP" data-ch="ocSet">' + opt(ps, r.pid, '— pilih produk —') + '</select>') +
      '<div class="fr">' + fld('Jumlah', '<input type="number" step="any" inputmode="decimal" class="ocQ" value="' + esc(r.qty) + '" data-ch="ocSet">') +
      fld('Satuan', p ? '<select class="ocU" data-ch="ocSet">' + opt(unitsOf(p).map(function (u) { return { v: u.n, l: u.n }; }), r.unit) + '</select>' : '<input disabled value="' + esc(r.rawUnit || '') + '">') +
      fld('Harga / satuan', '<input type="number" step="500" inputmode="numeric" class="ocPr" value="' + esc(r.price) + '" data-ch="ocSet">' + (p && p.lastBuy ? '<div class="mu">terakhir ' + rp(nz(p.lastBuy) * unitOf(p, r.unit).f) + '</div>' : '')) + '</div>' +
      '<div class="mu" style="text-align:right">Subtotal <b>' + rp(sub) + '</b></div></div>';
  });
  return h + '</div><div class="tot">Total dipilih: ' + rp(tot) + '</div><div class="row end"><button class="btn o" data-act="ocBack">← Ubah teks</button><button class="btn g" data-act="ocDone">Masukkan ke formulir ✔</button></div>';
}
function ocrReview() {
  var ps = sortBy(DB.all('products').filter(function (p) { return p.active !== false; }), function (p) { return p.name; }).map(function (p) { return { v: p.id, l: p.name }; });
  if (window.innerWidth < 700) return modal('📷 Cocokkan barang (' + OCR.rows.length + ' baris)', ocrReviewM(ps), true);
  var tot = 0, h = '<p class="mu">Periksa setiap baris. Baris tanpa produk tidak dimasukkan. Produk yang belum ada: buat dulu di menu Produk, lalu baca ulang.</p><div class="tw"><table id="ocR"><tr><th></th><th>Tertulis di nota</th><th>Produk</th><th>Jumlah</th><th>Satuan</th><th>Harga / satuan</th><th class="num">Subtotal</th></tr>';
  OCR.rows.forEach(function (r, i) {
    if (r.extra) {
      h += '<tr data-i="' + i + '"><td><input type="checkbox" class="ocOn"' + (r.on ? ' checked' : '') + ' data-ch="ocSet" style="width:auto"></td><td style="font-size:12px">' + esc(r.raw) + '</td><td colspan="3"><b>' + (r.extra === 'ongkir' ? 'Ongkos kirim' : 'Bongkar muat') + '</b> <span class="mu">→ biaya tambahan (masuk HPP)' + (OCR.o.noExtra ? ', isi manual di formulir' : '') + '</span></td><td><input type="number" step="500" class="ocPr" value="' + esc(r.amt) + '" data-ch="ocSet" style="width:100px"></td><td class="num">' + rp(r.amt) + '</td></tr>';
      return;
    }
    var p = prod(r.pid), sub = nz(r.qty) * nz(r.price); if (r.on && p) tot += sub;
    h += '<tr data-i="' + i + '"' + (!p ? ' style="background:#fff7e6"' : '') + '><td><input type="checkbox" class="ocOn"' + (r.on ? ' checked' : '') + ' data-ch="ocSet" style="width:auto"></td>' +
      '<td style="max-width:220px"><div style="font-size:12px">' + esc(r.raw) + '</div>' + (p && r.score < 0.6 ? '<div class="mu" style="color:var(--warn,#b7791f)">cek: kecocokan rendah</div>' : '') + (!p ? '<div class="mu">"' + esc(r.name) + '" belum cocok</div>' : '') + '</td>' +
      '<td><select class="ocP" data-ch="ocSet" style="min-width:150px">' + opt(ps, r.pid, '— pilih produk —') + '</select></td>' +
      '<td><input type="number" step="any" class="ocQ" value="' + esc(r.qty) + '" data-ch="ocSet" style="width:70px"></td>' +
      '<td>' + (p ? '<select class="ocU" data-ch="ocSet">' + opt(unitsOf(p).map(function (u) { return { v: u.n, l: u.n }; }), r.unit) + '</select>' : esc(r.rawUnit || '')) + '</td>' +
      '<td><input type="number" step="500" class="ocPr" value="' + esc(r.price) + '" data-ch="ocSet" style="width:100px">' + (p && p.lastBuy ? '<div class="mu">terakhir ' + rp(nz(p.lastBuy) * unitOf(p, r.unit).f) + '</div>' : '') + '</td>' +
      '<td class="num">' + rp(sub) + '</td></tr>';
  });
  h += '</table></div><div class="tot">Total dipilih: ' + rp(tot) + '</div><div class="row end"><button class="btn o" data-act="ocBack">← Ubah teks</button><button class="btn g" data-act="ocDone">Masukkan ke formulir ✔</button></div>';
  modal('📷 Cocokkan barang (' + OCR.rows.length + ' baris)', h, true);
}
ACT.ocSet = function (el) {
  var tr = el.closest('[data-i]'), r = OCR.rows[+tr.dataset.i], old = r.pid, oldU = r.unit;
  ocrRows();
  var p = prod(r.pid);
  if (el.classList.contains('ocP') && p && r.pid !== old) { r.unit = ocrPickUnit(p, r.rawUnit); r.on = true; if (!nz(r.price) && p.lastBuy) r.price = r2(nz(p.lastBuy) * unitOf(p, r.unit).f); }
  if (el.classList.contains('ocU') && p && r.unit !== oldU && p.lastBuy && !nz(r.price)) r.price = r2(nz(p.lastBuy) * unitOf(p, r.unit).f);
  ocrReview();
};
ACT.ocBack = function () { ocrRows(); ocrText(); };
ACT.ocDone = function () {
  ocrRows();
  var ext = {}; OCR.rows.forEach(function (r) { if (r.extra && r.on && r.amt) ext[r.extra] = nz(ext[r.extra]) + r.amt; });
  var out = OCR.rows.filter(function (r) { return !r.extra && r.on && prod(r.pid) && nz(r.qty) > 0; }).map(function (r) { return { pid: r.pid, unit: r.unit || ocrPickUnit(prod(r.pid), ''), qty: String(r.qty), price: r.price === '' ? '' : String(r.price), exp: '' }; });
  if (!out.length) return toast('Belum ada baris yang dicentang dan punya produk', true);
  var cb = OCR.o.onDone; OCR = null; cb(out, ext);
  toast(out.length + ' barang dimasukkan. Periksa lagi sebelum menyimpan.');
};

/* ---------- tombol di formulir ---------- */
ACT.puOcr = function () {
  puRead(); puKeep(true);
  ocrStart({ supId: PU.supId, onDone: function (items, ext) {
    PU.extra = PU.extra || {}; if (ext.ongkir) PU.extra.ongkir = ext.ongkir; if (ext.bongkar) PU.extra.bongkar = ext.bongkar;
    PU.items = PU.items.filter(function (i) { return i.pid; }).concat(items);
    PU._prev = PU.items.map(function (x) { return { pid: x.pid, unit: x.unit }; }); puForm(!!PU.id); puKeep(true);
  } });
};
ACT.trOcr = function () {
  ocrStart({ supId: TR.supId, noExtra: true, onDone: function (items) {
    TR.items = TR.items.filter(function (i) { return i.pid; }).concat(items); closeModal(); trRe();
  } });
};
