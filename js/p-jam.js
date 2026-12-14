/* p-jam.js: kapan toko ramai & sepi — dari jam transaksi kasir (hari × jam) */
var JAM_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
function jamDow(d) { return (d.getDay() + 6) % 7; } // Senin = 0
function rpJam(q, pr) {
  var met = q.m || 'n', kanal = q.k || 'Toko', cost = canCost();
  var sales = DB.all('sales').filter(function (s) { return s.status !== 'batal' && !s.hist && !s.late && !s.imp && inPeriod(s.date, pr) && (kanal === 'all' || (s.channel || 'Toko') === kanal); });
  var kanals = {}; DB.all('sales').forEach(function (s) { kanals[s.channel || 'Toko'] = 1; });
  var h = '<div class="card row" style="flex-wrap:wrap"><select data-ch="jamSet" data-k="m" style="width:auto">' + opt([{ v: 'n', l: 'Jumlah transaksi (pembeli)' }, { v: 'o', l: 'Omzet' }].concat(cost ? [{ v: 'p', l: 'Laba kotor' }] : []), met) + '</select>' +
    '<select data-ch="jamSet" data-k="k" style="width:auto">' + opt([{ v: 'Toko', l: 'Penjualan langsung di toko' }, { v: 'all', l: 'Semua kanal' }].concat(Object.keys(kanals).filter(function (k) { return k !== 'Toko'; }).map(function (k) { return { v: k, l: k }; })), kanal) + '</select>' +
    '<span class="mu">Dihitung dari jam setiap transaksi kasir. Data lama / impor (jamnya tidak asli) tidak dihitung.</span></div>';
  if (!sales.length) return h + '<div class="card">' + empty('Belum ada transaksi pada periode ini') + '</div>';
  var val = function (s) { return met === 'o' ? nz(s.total) : met === 'p' ? nz(s.profit) : 1; }, fmt = met === 'n' ? function (v) { return num(v, v < 10 ? 1 : 0); } : shortRp;
  // hari buka per hari-dalam-minggu = tanggal yang ada transaksinya
  var open = [{}, {}, {}, {}, {}, {}, {}], cell = [], hourTot = {}, dayTot = [0, 0, 0, 0, 0, 0, 0], hMin = 23, hMax = 0, i, j;
  for (i = 0; i < 7; i++) cell.push(new Array(24).fill(0));
  sales.forEach(function (s) { var d = new Date(s.date), w = jamDow(d), hr = d.getHours(), v = val(s); open[w][dk(s.date)] = 1; cell[w][hr] += v; dayTot[w] += v; hourTot[hr] = nz(hourTot[hr]) + v; if (hr < hMin) hMin = hr; if (hr > hMax) hMax = hr; });
  var nOpen = open.map(function (o) { return Object.keys(o).length; }), daysAll = sum(nOpen, function (x) { return x; });
  var avg = cell.map(function (r, w) { return r.map(function (v) { return nOpen[w] ? v / nOpen[w] : 0; }); });
  var mx = 0; avg.forEach(function (r) { r.forEach(function (v) { if (v > mx) mx = v; }); });
  // ringkasan
  var hours = []; for (j = hMin; j <= hMax; j++) hours.push(j);
  var hourAvg = hours.map(function (hr) { return { hr: hr, v: daysAll ? nz(hourTot[hr]) / daysAll : 0 }; });
  var active = hourAvg.filter(function (x) { return x.v > 0; });
  var busy = sortBy(active, function (x) { return -x.v; }).slice(0, 3), quiet = sortBy(active, function (x) { return x.v; }).slice(0, 3);
  var dayAvg = JAM_DAYS.map(function (n, w) { return { w: w, v: nOpen[w] ? dayTot[w] / nOpen[w] : 0 }; }).filter(function (x) { return nOpen[x.w]; });
  var bd = sortBy(dayAvg, function (x) { return -x.v; })[0], qd = sortBy(dayAvg, function (x) { return x.v; })[0];
  var slots = []; avg.forEach(function (r, w) { if (!nOpen[w]) return; hours.forEach(function (hr) { slots.push({ w: w, hr: hr, v: r[hr] }); }); });
  var top = sortBy(slots.filter(function (x) { return x.v > 0; }), function (x) { return -x.v; }).slice(0, 5);
  var hl = function (hr) { return p2(hr) + '.00–' + p2(hr + 1) + '.00'; }, unit = met === 'n' ? ' transaksi' : '';
  h += '<div class="grid g4" style="margin-bottom:14px">' +
    '<div class="stat"><div class="k">Jam paling ramai</div><div class="v">' + (busy[0] ? hl(busy[0].hr) : '-') + '</div><div class="s">rata-rata ' + (busy[0] ? fmt(busy[0].v) : 0) + unit + ' per hari</div></div>' +
    '<div class="stat"><div class="k">Jam paling sepi (saat buka)</div><div class="v">' + (quiet[0] ? hl(quiet[0].hr) : '-') + '</div><div class="s">rata-rata ' + (quiet[0] ? fmt(quiet[0].v) : 0) + unit + ' per hari</div></div>' +
    '<div class="stat"><div class="k">Hari paling ramai</div><div class="v">' + (bd ? JAM_DAYS[bd.w] : '-') + '</div><div class="s">rata-rata ' + (bd ? fmt(bd.v) : 0) + unit + '</div></div>' +
    '<div class="stat"><div class="k">Hari paling sepi</div><div class="v">' + (qd ? JAM_DAYS[qd.w] : '-') + '</div><div class="s">rata-rata ' + (qd ? fmt(qd.v) : 0) + unit + '</div></div></div>';
  // grafik per jam
  h += '<div class="card"><h3>Rata-rata per jam (per hari buka)</h3>' + bars(hourAvg.map(function (x) { return { l: p2(x.hr), v: x.v, hi: busy.some(function (b) { return b.hr === x.hr; }) }; }), fmt) +
    '<p class="mu">Batang kuning = 3 jam teramai. Dihitung dari ' + daysAll + ' hari yang ada transaksinya, ' + sales.length + ' transaksi.</p></div>';
  // peta panas
  h += '<div class="card"><h3>Peta keramaian: hari × jam</h3><div class="tw"><table class="heat" style="border-collapse:separate;border-spacing:2px;font-size:12px"><tr><th></th>' + hours.map(function (hr) { return '<th style="text-align:center;font-weight:500">' + p2(hr) + '</th>'; }).join('') + '<th class="num">Rata²/hari</th></tr>';
  JAM_DAYS.forEach(function (n, w) {
    h += '<tr><td><b>' + n + '</b><div class="mu">' + nOpen[w] + ' hari</div></td>' + hours.map(function (hr) {
      var v = avg[w][hr], t = mx ? v / mx : 0, bg = v ? 'rgba(22,163,74,' + (0.08 + t * 0.85).toFixed(2) + ')' : '#f4f6f5', fg = t > 0.55 ? '#fff' : 'inherit';
      return '<td title="' + esc(n + ' ' + hl(hr) + ': ' + fmt(v) + unit + ' rata-rata') + '" style="text-align:center;min-width:34px;padding:6px 2px;border-radius:5px;background:' + bg + ';color:' + fg + '">' + (v ? fmt(v) : '') + '</td>';
    }).join('') + '<td class="num">' + (nOpen[w] ? fmt(dayTot[w] / nOpen[w]) : '-') + '</td></tr>';
  });
  h += '</table></div><p class="mu">Angka = rata-rata ' + (met === 'n' ? 'jumlah transaksi' : met === 'o' ? 'omzet' : 'laba kotor') + ' pada jam itu, per hari buka. Makin hijau makin ramai.</p></div>';
  // saran
  var tips = [];
  if (top.length) tips.push('Waktu tersibuk: ' + top.slice(0, 3).map(function (x) { return '<b>' + JAM_DAYS[x.w] + ' ' + hl(x.hr) + '</b>'; }).join(', ') + '. Pastikan kasir lengkap, stok etalase penuh, dan uang kecil cukup sebelum jam ini.');
  if (quiet.length) tips.push('Jam sepi ' + quiet.map(function (x) { return '<b>' + hl(x.hr) + '</b>'; }).join(', ') + ' cocok untuk istirahat bergantian, isi ulang rak, kemas ulang, stock opname, atau pergantian shift.');
  if (bd && qd && bd.w !== qd.w) tips.push('Promo bisa dicoba di hari sepi (<b>' + JAM_DAYS[qd.w] + '</b>) untuk meratakan keramaian.');
  h += '<div class="card"><h3>Saran</h3><ul style="margin:0;padding-left:18px">' + tips.map(function (t) { return '<li style="margin-bottom:6px">' + t + '</li>'; }).join('') + '</ul>' +
    '<p class="mu">Catatan: yang dihitung adalah pembeli yang bertransaksi. Pengunjung yang datang tapi tidak membeli tidak tercatat.</p></div>';
  return h;
}
ACT.jamSet = function (el) { var q = Object.assign({}, CUR.q); q[el.dataset.k] = el.value; go(link('reports', q)); };
