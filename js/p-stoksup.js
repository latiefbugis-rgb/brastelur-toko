/* p-stoksup.js: stok per supplier. Stok sekarang = kiriman (lot) terbaru (FIFO); setiap lot tahu asalnya. */
function lotSupMap() {
  var pu = {}; DB.all('purchases').forEach(function (x) { if (x.status === 'diterima') pu[x.id] = x.supId || ''; });
  return pu;
}
// { pid: [{ sup, qty, val }] } sisa stok tiap produk dibagi menurut supplier asal kirimannya
function stockBySup() {
  var pu = lotSupMap(), byP = {}, beli = {}, out = {};
  DB.all('batches').forEach(function (b) {
    if (nz(b.rem) > 1e-9) (byP[b.pid] = byP[b.pid] || []).push(b);
    if (b.src === 'beli' && pu[b.ref] != null) (beli[b.pid] = beli[b.pid] || []).push(b);
  });
  function supOfLot(b, p, depth) {
    if (b.src === 'beli' && pu[b.ref] != null) return pu[b.ref];
    if (b.src === 'kemas' && p && p.repackOf && p.repackOf.pid && (depth || 0) < 3) { // hasil kemas ulang → supplier kiriman bahan terakhir sebelum dikemas
      var src = prod(p.repackOf.pid); if (!src) return '';
      var bl = sortBy((beli[src.id] || []).filter(function (x) { return x.date <= b.date; }), function (x) { return -x.date; })[0];
      return bl ? supOfLot(bl, src, (depth || 0) + 1) : '';
    }
    return '';
  }
  DB.all('products').forEach(function (p) {
    var lots = sortBy(byP[p.id] || [], function (b) { return b.date; }), left = Math.max(0, nz(p.stock)), m = {};
    for (var i = lots.length - 1; i >= 0 && left > 1e-9; i--) {
      var q = Math.min(nz(lots[i].rem), left); left -= q;
      var s = supOfLot(lots[i], p); m[s] = m[s] || { sup: s, qty: 0, val: 0 }; m[s].qty += q; m[s].val += q * nz(lots[i].cost);
    }
    if (left > 1e-9) { m[''] = m[''] || { sup: '', qty: 0, val: 0 }; m[''].qty += left; m[''].val += left * nz(p.cost); }
    var arr = Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { return x.qty > 1e-9; });
    if (arr.length) out[p.id] = sortBy(arr, function (x) { return -x.qty; });
  });
  return out;
}
function supLabel(id) { if (!id) return 'Tanpa supplier (stok awal / penyesuaian)'; var s = DB.get('suppliers', id); return s ? s.name + (s.type === 'warga' ? ' (warga)' : '') : '(supplier terhapus)'; }

function invSup(q) {
  var cost = canCost(), map = stockBySup(), sups = {};
  Object.keys(map).forEach(function (pid) {
    var p = prod(pid); if (!p || p.active === false) return;
    map[pid].forEach(function (x) { var s = sups[x.sup] = sups[x.sup] || { sup: x.sup, rows: [], val: 0 }; s.rows.push({ p: p, qty: x.qty, val: x.val, multi: map[pid].length > 1 }); s.val += x.val; });
  });
  DB.all('suppliers').forEach(function (sp) { if (sp.active === false || sups[sp.id]) return; sups[sp.id] = { sup: sp.id, rows: [], val: 0 }; });
  var keys = sortBy(Object.keys(sups), function (k) { return (k ? (sups[k].rows.length ? '0' : '1') : '2') + supLabel(k).toLowerCase(); });
  var h = '<div class="card"><p class="mu">Sisa stok sekarang dikelompokkan menurut supplier asal kirimannya (dari Pembelian / Barang masuk). Satu produk bisa muncul di beberapa supplier kalau stoknya berasal dari lebih dari satu kiriman. Stok dianggap terjual dari kiriman paling lama lebih dulu (FIFO).</p>' +
    '<div class="row"><select data-ch="invMF" data-k="sup" style="width:auto">' + opt(keys.map(function (k) { return { v: k || '_none', l: supLabel(k) + ' · ' + (sups[k].rows.length ? sups[k].rows.length + ' produk' : 'tidak ada sisa stok') }; }), q.sup, 'Semua supplier') + '</select></div></div>';
  if (!keys.length) return h + '<div class="card">' + empty('Belum ada stok.') + '</div>';
  keys.filter(function (k) { return !q.sup || (q.sup === '_none' ? !k : q.sup === k); }).forEach(function (k) {
    var s = sups[k], sp = DB.get('suppliers', k);
    if (!s.rows.length) { if (!q.sup) return; h += supEmptyCard(k); return; }
    h += '<div class="card"><div class="row"><h3 style="margin:0;flex:1">' + esc(supLabel(k)) + '</h3>' + (cost ? '<span class="mu">nilai stok <b>' + rp(s.val) + '</b></span>' : '') +
      (sp && sp.wa ? ' <a class="btn o sm" target="_blank" rel="noopener" href="' + esc(waLink(sp.wa)) + '">WA</a>' : '') + '</div>' +
      '<div class="tw"><table><tr><th>Produk</th><th class="num">Stok dari supplier ini</th><th class="num">Stok total</th>' + (cost ? '<th class="num">Nilai</th>' : '') + '</tr>' +
      sortBy(s.rows, function (r) { return r.p.name; }).map(function (r) {
        return '<tr><td><b>' + esc(r.p.name) + '</b>' + (r.multi ? ' <span class="tag">beberapa supplier</span>' : '') + '</td><td class="num">' + esc(fmtQty(r.p, r2(r.qty))) + '</td><td class="num mu">' + esc(fmtQty(r.p, r.p.stock)) + '</td>' + (cost ? '<td class="num">' + rp(r.val) + '</td>' : '') + '</tr>';
      }).join('') + '</table></div></div>';
  });
  return h;
}
// supplier tanpa sisa stok: jelaskan kenapa
function supEmptyCard(k) {
  var pus = DB.all('purchases').filter(function (x) { return x.supId === k; });
  var rcv = pus.filter(function (x) { return x.status === 'diterima' && !x.hist; }).length, hist = pus.filter(function (x) { return x.hist; }).length, po = pus.filter(function (x) { return x.status === 'po'; }).length;
  var why = [];
  if (!pus.length) why.push('Belum ada pembelian/barang masuk yang dicatat dari supplier ini.');
  if (rcv) why.push(rcv + ' kiriman sudah diterima, tapi stoknya sudah habis terjual (stok terjual dari kiriman paling lama lebih dulu).');
  if (hist) why.push(hist + ' pembelian dicatat sebagai <b>data lama</b> (barang sudah termasuk stok awal) — stoknya dihitung di "Tanpa supplier (stok awal / penyesuaian)".');
  if (po) why.push(po + ' pesanan (PO) belum ditandai diterima — stok baru masuk setelah diterima.');
  return '<div class="card"><h3 style="margin:0 0 6px">' + esc(supLabel(k)) + '</h3><p class="mu" style="margin:0 0 6px">Tidak ada sisa stok yang tercatat dari supplier ini.</p><ul style="margin:0 0 8px;padding-left:18px">' + why.map(function (w) { return '<li>' + w + '</li>'; }).join('') + '</ul>' +
    '<a class="btn o sm" href="' + link('purchases', {}) + '">Lihat Pembelian</a></div>';
}
// baris kecil "dari: A 5 rak · B 3 rak" untuk daftar stok
function supLine(p, map) {
  var arr = map[p.id]; if (!arr || !arr.length) return '';
  return '<div class="mu" style="font-size:12px">dari: ' + arr.map(function (x) { return esc(x.sup ? supLabel(x.sup) : 'stok awal') + (arr.length > 1 ? ' ' + esc(fmtQty(p, r2(x.qty))) : ''); }).join(' · ') + '</div>';
}
