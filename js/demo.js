/* demo.js: data contoh untuk MODE DEMO (tidak dipakai kalau Firebase sudah diatur). */
var Demo = {
  base: function () {
    DB.apply({ t: 'set', c: 'settings', id: 'main', d: { storeName: window.NAMA_TOKO || 'BRAS TELUR', address: 'Jl. Contoh No. 1', phone: '0812-0000-0000' } });
    [['laci', 'Laci Kasir', 'laci', 1], ['kas', 'Kas Owner', 'kas', 2], ['bca', 'BCA Toko', 'bank', 3], ['bri', 'BRI Toko', 'bank', 4], ['qris', 'QRIS (belum cair)', 'tertunda', 5]].forEach(function (a) {
      DB.apply({ t: 'set', c: 'accounts', id: a[0], d: { name: a[1], type: a[2], order: a[3], balance: 0, active: true } });
    });
    DB.apply({ t: 'upd', c: 'accounts', id: 'qris', d: { settleTo: 'bca', fee: 0.3, settleDays: 1 } });
    DB.apply({ t: 'upd', c: 'settings', id: 'main', d: { payMap: { tunai: 'laci', transfer: 'bca', qris: 'qris' } } });
  },
  seed: function () {
    var realNow = Date.now, realMe = ME, seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function pick(a) { return a[Math.floor(rnd() * a.length)]; }
    var T0 = dayStart(realNow()), at = function (dayOff, h, m) { return T0 + dayOff * DAY + (h || 9) * 3600000 + (m || 0) * 60000; };
    function setNow(t) { Date.now = function () { return t; }; }
    try {
      ME = { email: 'owner@demo', name: 'Owner', role: 'owner', isOwner: true };
      setNow(at(-36));
      Demo.base();
      function P(id, d) { DB.apply({ t: 'set', c: 'products', id: id, d: Object.assign({ stock: 0, cost: 0, soldQty: 0, active: true, created: Date.now() }, d) }); }
      P('telur', { sku: 'TLR-0001', name: 'Telur Ayam Negeri', cat: 'Telur', icon: '🥚', baseUnit: 'butir', units: [{ n: 'butir', f: 1, retail: 2200, grosir: 2000, reseller: 2050, barcode: '' }, { n: 'kg', f: 16, retail: 30000, grosir: 28500, reseller: 29000 }, { n: 'rak', f: 30, retail: 62000, grosir: 58000, reseller: 59500, barcode: '8990001000301' }], saleUnit: 'rak', buyUnit: 'rak', minStock: 600, location: 'Rak depan' });
      P('telurkpg', { sku: 'TLR-0002', name: 'Telur Ayam Kampung', cat: 'Telur', icon: '🥚', baseUnit: 'butir', units: [{ n: 'butir', f: 1, retail: 3000, grosir: 2700, reseller: 2800 }, { n: 'pack', f: 10, retail: 29000, grosir: 26500, reseller: 27500 }], saleUnit: 'pack', buyUnit: 'butir', minStock: 100, location: 'Rak depan' });
      P('beras', { sku: 'BRS-0001', name: 'Beras Premium Pandan Wangi', cat: 'Beras', icon: '🍚', baseUnit: 'kg', units: [{ n: 'kg', f: 1, retail: 15500, grosir: 14800, reseller: 15000 }, { n: 'liter', f: 0.8, retail: 12500, grosir: 11900, reseller: 12000 }, { n: 'karung', f: 25, retail: 380000, grosir: 365000, reseller: 370000, barcode: '8990002000251' }], saleUnit: 'kg', buyUnit: 'karung', minStock: 100, location: 'Gudang A' });
      P('berasmed', { sku: 'BRS-0002', name: 'Beras Medium', cat: 'Beras', icon: '🍚', baseUnit: 'kg', units: [{ n: 'kg', f: 1, retail: 13000, grosir: 12400, reseller: 12600 }, { n: 'liter', f: 0.8, retail: 10500, grosir: 10000, reseller: 10100 }, { n: 'karung', f: 50, retail: 630000, grosir: 610000, reseller: 615000 }], saleUnit: 'kg', buyUnit: 'karung', minStock: 100, location: 'Gudang A' });
      P('ajwa', { sku: 'KRM-0001', name: 'Kurma Ajwa Curah', cat: 'Kurma', icon: '🌴', baseUnit: 'kg', units: [{ n: 'kg', f: 1, retail: 260000, grosir: 245000, reseller: 250000 }, { n: 'ons', f: 0.1, retail: 27000, grosir: 25500, reseller: 26000 }], saleUnit: 'kg', buyUnit: 'kg', minStock: 10, location: 'Gudang B (sejuk)' });
      P('ajwa1', { sku: 'KRM-0002', name: 'Kurma Ajwa 1 kg (pack)', cat: 'Kurma', icon: '🌴', baseUnit: 'pack', units: [{ n: 'pack', f: 1, retail: 285000, grosir: 270000, reseller: 275000, barcode: '8990003001000' }], saleUnit: 'pack', buyUnit: 'pack', minStock: 5, location: 'Etalase kurma', repackOf: { pid: 'ajwa', size: 1 } });
      P('ajwa500', { sku: 'KRM-0003', name: 'Kurma Ajwa 500 g (pack)', cat: 'Kurma', icon: '🌴', baseUnit: 'pack', units: [{ n: 'pack', f: 1, retail: 145000, grosir: 138000, reseller: 140000, barcode: '8990003000500' }], saleUnit: 'pack', buyUnit: 'pack', minStock: 10, location: 'Etalase kurma', repackOf: { pid: 'ajwa', size: 0.5 } });
      P('ajwa250', { sku: 'KRM-0004', name: 'Kurma Ajwa 250 g (pack)', cat: 'Kurma', icon: '🌴', baseUnit: 'pack', units: [{ n: 'pack', f: 1, retail: 75000, grosir: 71000, reseller: 72000 }], saleUnit: 'pack', buyUnit: 'pack', minStock: 10, location: 'Etalase kurma', repackOf: { pid: 'ajwa', size: 0.25 } });
      P('sukari', { sku: 'KRM-0005', name: 'Kurma Sukari Box 3 kg', cat: 'Kurma', icon: '📦', baseUnit: 'box', units: [{ n: 'box', f: 1, retail: 235000, grosir: 220000, reseller: 225000 }, { n: 'dus', f: 4, retail: 920000, grosir: 870000, reseller: 885000 }], saleUnit: 'box', buyUnit: 'dus', minStock: 4, location: 'Gudang B (sejuk)' });
      P('minyak', { sku: 'SMB-0001', name: 'Minyak Goreng 2 L', cat: 'Sembako', icon: '🫙', baseUnit: 'botol', units: [{ n: 'botol', f: 1, retail: 36000, grosir: 34500, reseller: 35000 }, { n: 'dus', f: 6, retail: 210000, grosir: 204000, reseller: 206000 }], saleUnit: 'botol', buyUnit: 'dus', minStock: 12, location: 'Rak B' });
      P('gula', { sku: 'SMB-0002', name: 'Gula Pasir', cat: 'Sembako', icon: '🧂', baseUnit: 'kg', units: [{ n: 'kg', f: 1, retail: 18000, grosir: 17200, reseller: 17500 }, { n: 'karung', f: 50, retail: 870000, grosir: 850000, reseller: 855000 }], saleUnit: 'kg', buyUnit: 'karung', minStock: 25, location: 'Gudang A' });

      [['s1', 'CV Telur Makmur', 'Pak Hadi', '081211110001', 7], ['s2', 'UD Beras Sentosa', 'Bu Rina', '081211110002', 14], ['s3', 'PT Kurma Nusantara Import', 'Pak Faisal', '081211110003', 30], ['s4', 'Toko Grosir Sembako Jaya', 'Koh Ali', '081211110004', 0]].forEach(function (s) {
        DB.apply({ t: 'set', c: 'suppliers', id: s[0], d: { name: s[1], contact: s[2], wa: s[3], terms: s[4], addr: '', due: 0, created: Date.now() } });
      });
      DB.apply({ t: 'set', c: 'suppliers', id: 'w1', d: { name: 'Pak Darman', type: 'warga', wa: '081277770001', addr: 'Desa Sukamaju RT 02', terms: 0, due: 0, notes: 'Peternak ayam kampung' } });
      [['c1', 'Bu Siti', '081300000001', 'Pelanggan Tetap', 'Suka telur rak, minta yang besar'], ['c2', 'Warung Bu Yati', '081300000002', 'Grosir', 'Ambil beras karungan tiap minggu'], ['c3', 'Pak Rahmat', '081300000003', 'Retail', ''],
        ['c4', 'Ummu Aisyah', '081300000004', 'Reseller', 'Reseller kurma, aktif di grup pengajian'], ['c5', 'Mas Dimas (Dropship)', '081300000005', 'Dropshipper', 'Jualan di Instagram'], ['c6', 'Katering Barokah', '081300000006', 'Grosir', 'Tempo 2 minggu'], ['c7', 'Mbak Lina', '081300000007', 'Retail', '']].forEach(function (c) {
        var lv = c[3] === 'Reseller' ? { level: 'Silver', rate: 3 } : c[3] === 'Dropshipper' ? { level: 'Bronze', rate: 5 } : {};
        DB.apply({ t: 'set', c: 'customers', id: c[0], d: Object.assign({ name: c[1], wa: c[2], cat: c[3], notes: c[4], addr: 'Jl. Contoh', created: Date.now() }, lv) });
      });
      [['e1', 'Andi', 'Kasir', 'andi@demo'], ['e2', 'Budi', 'Gudang', 'budi@demo'], ['e3', 'Citra', 'Admin online', 'citra@demo']].forEach(function (e) {
        DB.apply({ t: 'set', c: 'employees', id: e[0], d: { name: e[1], position: e[2], email: e[3], active: true, joined: dk(at(-200)), schedule: { 0: '07-15', 1: '07-15', 2: '07-15', 3: '07-15', 4: '07-15', 5: '08-14', 6: 'Libur' } } });
        DB.apply({ t: 'set', c: 'users', id: e[3], d: { name: e[1], role: e[2] === 'Admin online' ? 'manager' : 'karyawan', active: true } });
      });
      DB.apply({ t: 'set', c: 'promos', id: 'pr1', d: { name: 'Promo Kurma Jumat Berkah', code: 'JUMAT10', type: '%', val: 10, min: 100000, start: dk(at(-20)), end: dk(at(10)), channel: 'Instagram', active: true, used: 0 } });

      L.cashEntry({ kind: 'modal', acc: 'bca', amt: 60000000, note: 'Modal awal' });
      L.cashEntry({ kind: 'modal', acc: 'laci', amt: 1000000, note: 'Modal laci' });
      setNow(at(-35, 10));
      L.receivePurchase({ supId: 's1', items: [{ pid: 'telur', unit: 'rak', qty: 80, price: 54000 }, { pid: 'telurkpg', unit: 'butir', qty: 400, price: 2200 }], extra: { ongkir: 100000 } }, null, { acc: 'bca', amt: 0 });
      L.receivePurchase({ supId: 's2', items: [{ pid: 'beras', unit: 'karung', qty: 20, price: 335000 }, { pid: 'berasmed', unit: 'karung', qty: 6, price: 560000 }], extra: { ongkir: 150000, bongkar: 60000 } }, null, { acc: 'bca', amt: 5000000 });
      L.receivePurchase({ supId: 's3', items: [{ pid: 'ajwa', unit: 'kg', qty: 60, price: 205000 }, { pid: 'sukari', unit: 'dus', qty: 6, price: 760000, exp: dk(at(20)) }], extra: { ongkir: 250000 } }, null, { acc: 'bca', amt: 8000000 });
      L.receivePurchase({ supId: 's4', items: [{ pid: 'minyak', unit: 'dus', qty: 10, price: 190000 }, { pid: 'gula', unit: 'karung', qty: 1, price: 790000 }] }, null, { acc: 'bca', amt: 2690000 });
      setNow(at(-34, 14));
      L.repack({ src: 'ajwa', qty: 40, outs: [{ pid: 'ajwa1', qty: 15, size: 1 }, { pid: 'ajwa500', qty: 30, size: 0.5 }, { pid: 'ajwa250', qty: 38, size: 0.25 }], extra: { kemasan: 180000, tenaga: 100000 }, payAcc: 'laci' });
      setNow(at(-34, 15)); L.adjust('telur', -18, 'rusak', 'Pecah saat bongkar');

      var BUY = { telur: ['s1', 'rak', 54000], telurkpg: ['s1', 'butir', 2200], beras: ['s2', 'karung', 335000], berasmed: ['s2', 'karung', 560000], ajwa: ['s3', 'kg', 205000], sukari: ['s3', 'dus', 760000], minyak: ['s4', 'dus', 190000], gula: ['s4', 'karung', 790000] };
      var PAYK = { s1: 0.5, s2: 0, s3: 0.3, s4: 1 };
      function restock(d) { // belanja ulang & kemas ulang kalau stok menipis (khusus data contoh)
        var keep = d > -4 ? ['gula', 'ajwa250', 'telurkpg', 'minyak'] : [];
        setNow(at(d, 7, 15));
        var a = DB.get('products', 'ajwa250'), b = DB.get('products', 'ajwa500'), c1 = DB.get('products', 'ajwa1');
        if ((a.stock < 12 && keep.indexOf('ajwa250') < 0 || b.stock < 12 || c1.stock < 6) && DB.get('products', 'ajwa').stock >= 10)
          L.repack({ src: 'ajwa', qty: 10, outs: [{ pid: 'ajwa1', qty: 4, size: 1 }, { pid: 'ajwa500', qty: 6, size: 0.5 }, { pid: 'ajwa250', qty: 11, size: 0.25 }], extra: { kemasan: 45000, tenaga: 25000 }, payAcc: 'laci' });
        var bySup = {};
        Object.keys(BUY).forEach(function (pid) {
          var p = DB.get('products', pid), b = BUY[pid], u = unitOf(p, b[1]);
          if (keep.indexOf(pid) >= 0 || p.stock >= p.minStock * 2) return;
          var q = Math.max(1, Math.ceil((p.minStock * 4 - p.stock) / u.f));
          (bySup[b[0]] = bySup[b[0]] || []).push({ pid: pid, unit: b[1], qty: q, price: Math.round(b[2] * (1 + 0.0015 * (d + 36)) / 100) * 100 });
        });
        Object.keys(bySup).forEach(function (sid) {
          var draft = { supId: sid, items: bySup[sid], extra: { ongkir: sid === 's4' ? 0 : 100000 } }, tot = L.calcPurchase(draft).total;
          L.receivePurchase(draft, null, { acc: 'bca', amt: Math.round(tot * PAYK[sid] / 1000) * 1000 });
        });
      }
      var cust = ['', '', '', '', 'c1', 'c3', 'c7', 'c2', 'c6', 'c4'], kasir = [{ email: 'andi@demo', name: 'Andi', role: 'karyawan' }, { email: 'citra@demo', name: 'Citra', role: 'manager' }];
      for (var d = -30; d <= 0; d++) {
        ME = { email: 'owner@demo', name: 'Owner', role: 'owner', isOwner: true };
        setNow(at(d, 8, 30)); var qb = DB.get('accounts', 'qris').balance; if (d < 0 && qb >= 1) L.settle('qris', 'bca', qb, Math.round(qb * 0.003)); // QRIS cair H+1 pagi
        ME = { email: 'budi@demo', name: 'Budi', role: 'karyawan' }; restock(d);
        var ANDI = { email: 'andi@demo', name: 'Andi', role: 'karyawan' }, BUDI = { email: 'budi@demo', name: 'Budi', role: 'karyawan' };
        if (d >= -2 && at(d, 7, 45) < realNow()) { setNow(at(d, 7, 45)); ME = ANDI; L.openShift('laci', DB.get('accounts', 'laci').balance); }
        if (d === -5) { // kasbon yang sudah disetujui
          setNow(at(d, 9)); ME = { email: 'owner@demo', name: 'Owner', role: 'owner', isOwner: true };
          var kops = []; L.cash(kops, 'laci', -200000, 'biaya', 'kb2', '', 'Kasbon Budi · Servis motor', { cat: 'Gaji' });
          kops.push({ t: 'set', c: 'kasbon', id: 'kb2', d: { emp: 'e2', empName: 'Budi', email: 'budi@demo', amt: 200000, reason: 'Servis motor', date: at(d, 8), status: 'dibayar', paidAmt: 200000, acc: 'laci', paidAt: Date.now(), decidedBy: 'owner@demo', decidedByName: 'Owner', decidedAt: Date.now(), absSync: false, by: 'budi@demo' } });
          DB.commit(kops);
        }
        if (d % 7 === 0) { setNow(at(d, 16)); L.payables().filter(function (x) { return x.dueDate < Date.now() + 3 * DAY; }).slice(0, 2).forEach(function (x) { L.payPurchase(x, 'bca', x.due); }); }
        var n = 5 + Math.floor(rnd() * 7);
        if (d === 0) n = 4;
        for (var k = 0; k < n; k++) {
          setNow(at(d, 8 + Math.floor(rnd() * 11), Math.floor(rnd() * 60)));
          if (d === 0 && Date.now() > realNow()) continue;
          ME = pick(kasir);
          var cid = pick(cust), c = DB.get('customers', cid), tier = c ? tierFor(c.cat) : 'retail', items = [], ch = 'Toko', ref = '';
          var nItems = 1 + Math.floor(rnd() * 3);
          for (var j = 0; j < nItems; j++) {
            var opts = cid === 'c2' || cid === 'c6' ? [['beras', 'karung', 1, 2], ['berasmed', 'kg', 10, 30], ['telur', 'rak', 5, 10], ['minyak', 'dus', 1, 2], ['gula', 'kg', 5, 10]] :
              cid === 'c4' ? [['ajwa500', 'pack', 2, 6], ['ajwa1', 'pack', 1, 3], ['sukari', 'box', 1, 2], ['ajwa250', 'pack', 3, 6]] :
                [['telur', 'rak', 1, 2], ['telur', 'butir', 5, 15], ['telurkpg', 'pack', 1, 2], ['beras', 'kg', 2, 10], ['beras', 'liter', 2, 5], ['berasmed', 'kg', 3, 10], ['ajwa250', 'pack', 1, 2], ['ajwa500', 'pack', 1, 1], ['minyak', 'botol', 1, 2], ['gula', 'kg', 1, 3], ['ajwa', 'ons', 2, 5]];
            var o = pick(opts), p = DB.get('products', o[0]), qty = o[2] + Math.floor(rnd() * (o[3] - o[2] + 1));
            if (items.some(function (x) { return x.pid === o[0]; }) || p.stock < qty * unitOf(p, o[1]).f) continue;
            items.push({ pid: o[0], unit: o[1], qty: qty, price: priceOf(p, o[1], tier, c), disc: 0 });
          }
          if (rnd() < 0.15) { ch = pick(['WhatsApp', 'Instagram', 'Shopee']); if (rnd() < 0.5) ref = 'c5'; }
          if (cid === 'c4') ch = 'Reseller';
          var draft = { items: items, custId: cid, refId: ref, channel: ch, tier: tier, disc: 0, promo: ch === 'Instagram' && rnd() < 0.5 && d > -20 ? 'JUMAT10' : '', pays: [] };
          var tot = L.calcSale(draft).total, r = rnd();
          if (cid === 'c6' || (cid === 'c2' && r < 0.4)) draft.pays = [{ m: 'transfer', acc: 'bca', amt: Math.round(tot * 0.3 / 1000) * 1000 }];
          else if (r < 0.55) draft.pays = [{ m: 'tunai', acc: 'laci', amt: Math.ceil(tot / 10000) * 10000 }];
          else if (r < 0.75) draft.pays = [{ m: 'qris', acc: 'qris', amt: tot }];
          else if (r < 0.9) draft.pays = [{ m: 'transfer', acc: rnd() < 0.6 ? 'bca' : 'bri', amt: tot }];
          else { var half = Math.round(tot / 2000) * 1000; draft.pays = [{ m: 'tunai', acc: 'laci', amt: half }, { m: 'qris', acc: 'qris', amt: tot - half }]; }
          if (ch !== 'Toko') draft.ship = { status: d > -2 ? pick(['dikemas', 'dikirim']) : 'selesai', addr: 'Jl. Contoh', courier: pick(['JNE', 'Gojek', 'J&T']) };
          if (!items.length || (draft.pays[0].amt < tot && !cid)) continue;
          draft.dueDate = Date.now() + 14 * DAY;
          L.saveSale(draft);
        }
        if (d >= -2 && at(d, 13) < realNow()) { setNow(at(d, 13)); ME = ANDI; L.cashEntry({ kind: 'biaya', acc: 'laci', amt: d === -1 ? 35000 : 20000, cat: d === -1 ? 'Transport' : 'Kemasan', note: d === -1 ? 'Bensin antar pesanan Bu Siti' : 'Beli plastik kresek' }); }
        if (d === -1) { // beli telur kampung dari warga, diinput karyawan dari HP (belum dicek)
          setNow(at(d, 15)); ME = BUDI;
          L.receivePurchase({ supId: 'w1', items: [{ pid: 'telurkpg', unit: 'butir', qty: 120, price: 2300 }], note: '5 butir kecil, harga sudah disepakati' }, null, { acc: 'laci', amt: 276000 });
        }
        if (d === -1 && at(d, 16) < realNow()) { // pesanan WA: transfer termasuk ongkir kurir & uang tunai titipan, lalu diantar
          setNow(at(d, 16)); ME = ANDI;
          L.saveSale({ items: [{ pid: 'telur', unit: 'rak', qty: 2, price: 58000 }, { pid: 'ajwa', unit: 'kg', qty: 1, price: 260000 }], custId: 'c1', channel: 'WhatsApp', tier: 'retail',
            pays: [{ m: 'transfer', acc: 'bca', amt: 401000 }], extra: { ongkir: 15000, ongkirMode: 'kurir', ongkirNote: 'Gojek', tunai: 10000 }, ship: { status: 'dikemas', addr: 'Jl. Melati 12', courier: '', resi: '' } });
          var svT = Date.now(), sv = DB.all('sales').filter(function (x) { return x.date === svT && x.custId === 'c1'; })[0];
          setNow(at(d, 16, 20)); ME = BUDI;
          DB.commit([{ t: 'set', c: 'antar', id: 'dv1', d: { date: Date.now(), departAt: Date.now(), status: 'jalan', saleId: sv.id, saleNo: sv.no, cust: 'Bu Siti', wa: '081234560001', addr: 'Jl. Melati 12', items: '2 rak Telur, 1 kg Ajwa', driver: 'Budi', driverEmail: 'budi@demo', outside: false, ongkir: 0, ongkirPay: 'lunas', note: '', by: 'budi@demo', byName: 'Budi' } }]);
          setNow(at(d, 16, 45)); L.finishDelivery(DB.get('antar', 'dv1'), { cost: 2000, costFrom: 'laci', costNote: 'parkir', km: 3.5 });
        }
        if (d < 0 && d >= -2) { // tutup shift: uang besar disetor, uang kecil jadi modal laci
          setNow(at(d, 20, 30)); ME = ANDI;
          var osh = DB.all('shifts').filter(function (x) { return !x.closed; })[0];
          if (osh) {
            var lb0 = DB.get('accounts', 'laci').balance, small = 500000, cnt = lb0 - (d === -1 ? 5000 : 0), big = Math.max(0, cnt - small), sm0 = shiftSummary(osh);
            L.closeShift(osh, cnt, { to: 'kas', amt: big }, { big: big, small: cnt - big, note: d === -1 ? 'Kurang 5 rb, mungkin salah kembalian' : '', depositTo: 'kas', sum: { cashSales: sm0.cashSales, arIn: sm0.arIn, expTotal: sm0.expTotal, exps: sm0.exps.map(function (c) { return { note: expLabel(c), amt: -c.amt }; }), salesCount: sm0.salesCount, salesTotal: sm0.salesTotal, byMethod: sm0.byMethod, expected: lb0, transfers: sm0.transfers + sm0.other } });
          }
        }
        ME = { email: 'owner@demo', name: 'Owner', role: 'owner', isOwner: true };
        if (d === -28 || d === -1) { setNow(at(d, 20)); L.cashEntry({ kind: 'biaya', acc: 'bca', amt: 3500000, cat: 'Sewa', note: 'Sewa ruko' }); }
        if (d === -25) { setNow(at(d, 20)); L.cashEntry({ kind: 'biaya', acc: 'bca', amt: 650000, cat: 'Listrik & Air', note: 'PLN + PDAM' }); }
        if (d === -20 || d === -6) { setNow(at(d, 21)); L.cashEntry({ kind: 'biaya', acc: 'bca', amt: 300000, cat: 'Iklan', note: 'Instagram Ads kurma', camp: 'pr1' }); }
        if (d === -15) { setNow(at(d, 20)); L.cashEntry({ kind: 'biaya', acc: 'bca', amt: 7500000, cat: 'Gaji', note: 'Gaji 3 karyawan (setengah bulan)' }); L.cashEntry({ kind: 'prive', acc: 'bca', amt: 2000000, note: 'Kebutuhan rumah' }); }
        if (d % 3 === 0) { setNow(at(d, 21, 30)); var lb = DB.get('accounts', 'laci').balance; if (lb > 3000000) { var tg = d % 6 === 0 ? 'bri' : 'bca'; L.transfer('laci', tg, Math.floor((lb - 1000000) / 100000) * 100000, 'Setor laci ke ' + accName(tg)); } }
        if (d === -18) {
          setNow(at(d, 11));
          L.receivePurchase({ supId: 's1', items: [{ pid: 'telur', unit: 'rak', qty: 100, price: 55500 }, { pid: 'telurkpg', unit: 'butir', qty: 300, price: 2250 }], extra: { ongkir: 100000 } }, null, { acc: 'bca', amt: 2000000 });
          L.receivePurchase({ supId: 's2', items: [{ pid: 'berasmed', unit: 'karung', qty: 6, price: 575000 }], extra: { ongkir: 80000 } }, null, { acc: 'bca', amt: 0 });
          var pu = L.payables().filter(function (x) { return x.supId === 's1'; })[0]; if (pu) L.payPurchase(pu, 'bca', pu.due);
        }
        if (d === -10) { setNow(at(d, 12)); L.adjust('telur', -12, 'rusak', 'Telur retak'); L.adjust('sukari', -1, 'kedaluwarsa', 'Box sobek & berjamur'); }
        if (d === -8) { setNow(at(d, 10)); L.receivePurchase({ supId: 's1', items: [{ pid: 'telur', unit: 'rak', qty: 80, price: 56500 }], extra: { ongkir: 100000 } }, null, { acc: 'bca', amt: 0 }); }
        if (d >= -6) {
          setNow(at(d, 17));
          ['e1', 'e2', 'e3'].forEach(function (e) { DB.apply({ t: 'set', c: 'perf', id: 'pf' + e + d, d: { emp: e, day: dk(Date.now()), date: Date.now(), disiplin: 3 + Math.floor(rnd() * 3), pakaian: 3 + Math.floor(rnd() * 3), kebersihan: 3 + Math.floor(rnd() * 3), layanan: 3 + Math.floor(rnd() * 3), by: 'owner@demo' } }); });
        }
      }
      setNow(Math.min(realNow(), at(0, 7, 30)));
      var ar = L.receivables().filter(function (x) { return x.custId === 'c2'; })[0]; if (ar) L.payReceivable(ar, 'bca', Math.round(ar.due / 2));
      DB.apply({ t: 'set', c: 'checks', id: 'buka_' + dk(realNow()), d: { type: 'buka', day: dk(realNow()), date: Date.now(), items: S().checklists.buka, done: { 0: { by: 'andi@demo', at: Date.now() }, 1: { by: 'andi@demo', at: Date.now() } }, total: S().checklists.buka.length, count: 2, note: '' } });
      DB.apply({ t: 'set', c: 'tasks', id: 'tk1', d: { title: 'Kemas ulang kurma Ajwa 500 g untuk stok Jumat', emp: 'e2', due: dk(realNow() + DAY), done: false, date: Date.now() } });
      DB.apply({ t: 'set', c: 'tasks', id: 'tk2', d: { title: 'Foto produk kurma untuk konten Instagram', emp: 'e3', due: dk(realNow() + 2 * DAY), done: false, date: Date.now() } });
      DB.apply({ t: 'set', c: 'tasks', id: 'tk3', d: { title: 'Lap etalase & cek telur retak di rak depan', emp: 'e1', repeat: 'harian', done: false, date: Date.now() } });
      DB.apply({ t: 'set', c: 'tasks', id: 'tk4', d: { title: 'Rapikan rak beras, tulis harga per liter yang jelas', emp: 'e1', due: dk(realNow()), done: false, date: Date.now() } });
      DB.apply({ t: 'set', c: 'tasks', id: 'tk5', d: { title: 'Sapu & pel lantai toko sebelum tutup', repeat: 'harian', done: false, date: Date.now(), doneDays: (function () { var o = {}; o[dk(realNow() - DAY)] = { by: 'andi@demo', name: 'Andi', at: at(-1, 20), review: { ok: true, by: 'owner@demo', byName: 'Owner', at: at(-1, 21) } }; return o; })() } });
      DB.apply({ t: 'set', c: 'tasks', id: 'tk6', d: { title: 'Kebersihan toko (lantai, etalase, rak)', emp: 'e1', repeat: 'harian', needPhoto: true, done: false, date: Date.now() } });
      var cntT = {}; cntT.telur = r2(DB.get('products', 'telur').stock - 6); cntT.telurkpg = DB.get('products', 'telurkpg').stock;
      DB.apply({ t: 'set', c: 'tasks', id: 'tk7', d: { title: 'Stock opname telur', emp: 'e2', kind: 'opname', cat: 'Telur', due: dk(realNow()), done: true, doneAt: Date.now(), doneBy: 'budi@demo', stamp: { by: 'budi@demo', name: 'Budi', at: Date.now(), count: cntT, note: '6 butir pecah di rak bawah' }, date: Date.now() } });
      DB.all('purchases').forEach(function (p) { if (p.supId !== 'w1') p.verified = true; });
      DB.apply({ t: 'set', c: 'kasbon', id: 'kb1', d: { emp: 'e1', empName: 'Andi', email: 'andi@demo', amt: 300000, reason: 'Bayar SPP sekolah anak', date: Date.now(), status: 'menunggu', by: 'andi@demo' } });
      [['sp1', 'Membuka toko', 'Umum', 'Toko siap melayani tepat waktu, bersih dan rapi', 'Setiap pagi, 15 menit sebelum jam buka', ['Datang 15 menit sebelum jam buka, pakai seragam & name tag', 'Buka pintu, nyalakan lampu dan kipas/AC', 'Buka laci kasir di menu Kasir → Laci: hitung uang modal, ketik jumlahnya', 'Cek telur di rak depan: pisahkan yang retak/pecah dan laporkan lewat tombol "Lapor rusak/hilang" di Kasir', 'Lap etalase dan timbangan, pastikan timbangan menunjuk nol', 'Centang Checklist pembukaan toko di menu Operasional'], 'Jangan membuka toko sebelum laci kasir dihitung.'],
        ['sp2', 'Melayani pembeli di kasir', 'Kasir & penjualan', 'Transaksi cepat, benar dan tercatat', 'Setiap ada pembeli', ['Sapa pembeli dengan salam dan senyum', 'Tanyakan nama/nomor WA bila pelanggan tetap, pilih di kolom pelanggan', 'Scan barcode atau cari produk, pilih satuannya (butir/rak/kg/liter/karung)', 'Sebutkan total, terima uang, pilih metode bayar (tunai/transfer/QRIS, bisa digabung)', 'QRIS & transfer: tunggu notifikasi berhasil di HP toko sebelum barang diserahkan', 'Kalau bayar belakangan, tekan "Bayar nanti (tempo)" dan pastikan nomor WA pelanggan benar', 'Cetak nota atau kirim nota lewat WhatsApp'], 'Dilarang memberi diskon di luar promo tanpa izin manager.'],
        ['sp3', 'Telur pecah / barang rusak / hilang', 'Gudang & stok', 'Stok di aplikasi sama dengan stok di rak', 'Setiap menemukan barang rusak, pecah, kedaluwarsa atau kurang', ['Pisahkan barang yang rusak dari rak jual', 'Buka Kasir → tombol "Lapor rusak/hilang"', 'Pilih produk, jenis (rusak / kedaluwarsa / hilang), isi jumlah dan satuannya', 'Tulis penyebab singkat (misal: jatuh saat bongkar, retak dari supplier)', 'Simpan. Stok otomatis berkurang dan owner melihat laporannya di dashboard', 'Kalau rusak dari supplier, foto dan simpan barangnya untuk diretur'], 'Jangan membuang barang rusak dari supplier sebelum dicek manager.'],
        ['sp4', 'Menerima barang dari supplier', 'Gudang & stok', 'Barang yang masuk sesuai pesanan dan tercatat', 'Saat barang supplier datang', ['Cocokkan surat jalan dengan PO (jenis, jumlah, ukuran)', 'Hitung dan periksa kualitas: telur retak, karung bocor, tanggal kedaluwarsa', 'Catat yang kurang/rusak di surat jalan dan minta tanda tangan sopir', 'Manager/owner input penerimaan di menu Pembelian', 'Susun barang baru di BELAKANG barang lama (yang lama dijual duluan)'], 'Barang lama harus keluar lebih dulu (FIFO).'],
        ['sp5', 'Menutup toko & setor uang', 'Keuangan', 'Uang di laci cocok dengan catatan kasir', 'Setiap malam saat tutup', ['Hitung uang di laci per pecahan', 'Buka Kasir → Laci → Tutup laci, ketik jumlah uang yang dihitung', 'Kalau ada selisih, tulis penyebabnya dan lapor ke manager', 'Masukkan uang setoran ke amplop, serahkan ke manager/owner', 'Matikan lampu, kunci pintu, centang Checklist penutupan toko'], 'Jangan menutup laci tanpa menghitung uang fisik.'],
        ['sp6', 'Mengemas ulang kurma', 'Gudang & stok', 'Kemasan rapi, berat tepat, stok tercatat', 'Saat stok pack menipis', ['Cuci tangan, pakai sarung tangan dan masker', 'Timbang tiap pack: 1 kg / 500 g / 250 g (toleransi +5 g)', 'Tempel label dan barcode', 'Catat di Persediaan → Kemas ulang: jumlah curah yang dipakai, jumlah pack jadi dan susut', 'Simpan pack di etalase kurma, sisa curah ke gudang sejuk']]
      ].forEach(function (x) { DB.apply({ t: 'set', c: 'sops', id: x[0], d: { title: x[1], cat: x[2], goal: x[3], when: x[4], steps: x[5], note: x[6] || '', role: 'semua', active: true, read: x[0] === 'sp1' ? { e1: { by: 'andi@demo', name: 'Andi', at: Date.now() } } : {}, updated: Date.now() } }); });
      DB.apply({ t: 'set', c: 'content', id: 'ct1', d: { day: dk(realNow() + DAY), platform: 'Instagram', status: 'rencana', title: 'Reels: cara memilih kurma Ajwa asli', promo: 'pr1' } });
      DB.apply({ t: 'set', c: 'content', id: 'ct2', d: { day: dk(realNow() - 2 * DAY), platform: 'WhatsApp Status', status: 'tayang', title: 'Harga telur hari ini' } });
    } finally {
      Date.now = realNow; ME = realMe;
    }
    DB.saveLocal();
  }
};
