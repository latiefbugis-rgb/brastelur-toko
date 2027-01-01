/* p-panduan.js: panduan pemakaian di dalam aplikasi (bisa dibaca ulang kapan saja, bisa dicari) */
var GUIDE = [];
function G(id, cat, title, who, pg, html) { GUIDE.push({ id: id, cat: cat, title: title, who: who, pg: pg, html: html }); }
var GUIDE_CATS = ['Mulai', 'Kasir', 'Barang', 'Uang', 'Laporan', 'Karyawan & toko'];
var GUIDE_ICON = { 'Mulai': '🚀', 'Kasir': '🧾', 'Barang': '📦', 'Uang': '💰', 'Laporan': '📊', 'Karyawan & toko': '👥' };
function guideCats() { var l = guideFor(); return GUIDE_CATS.filter(function (c) { return l.some(function (g) { return g.cat === c; }); }); }
function guideChips(cur) {
  return '<div class="row" style="flex-wrap:wrap;gap:6px">' + '<a class="btn sm ' + (cur ? 'o' : '') + '" href="' + link('panduan', {}) + '">📖 Semua</a>' +
    guideCats().map(function (c) { var n = guideFor().filter(function (g) { return g.cat === c; }).length; return '<a class="btn sm ' + (cur === c ? '' : 'o') + '" href="' + link('panduan', { c: c }) + '">' + GUIDE_ICON[c] + ' ' + esc(c) + ' <span style="font-size:11px;opacity:.7">' + n + '</span></a>'; }).join('') + '</div>';
}

/* ---------- Mulai ---------- */
G('pasang', 'Mulai', 'Memasang aplikasi di HP & laptop', 'all', 'dashboard',
  '<p>Alamat aplikasi: <b>' + location.origin + location.pathname + '</b>. Login dengan Gmail yang sudah didaftarkan owner.</p>' +
  '<ol><li><b>Android (Chrome)</b>: buka alamat di atas → <b>⋮</b> → <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>.</li>' +
  '<li><b>iPhone (Safari)</b>: tombol <b>Bagikan</b> → <b>Tambah ke Layar Utama</b>.</li>' +
  '<li><b>Laptop (Chrome/Edge)</b>: ikon <b>Instal</b> di ujung kanan kolom alamat, lalu sematkan ke taskbar.</li></ol>' +
  '<p class="mu">Data HP dan laptop sama karena memakai database yang sama. Setelah ada pembaruan, tutup lalu buka lagi aplikasinya.</p>');
G('bagikan-panduan', 'Mulai', 'Menyalin & membagikan panduan ke WhatsApp', 'all', 'panduan',
  '<ol><li>Buka <b>Panduan</b>, lalu pilih topiknya.</li><li>Di bawah judul (dan di akhir panduan) ada <b>💬 Bagikan ke WhatsApp</b> (WhatsApp langsung terbuka dengan teks rapi, tinggal pilih grup) dan <b>📋 Salin</b> (tempel sendiri di WhatsApp).</li><li>Kalau Salin tidak bisa, muncul kotak teks: tekan lama → Pilih semua → Salin.</li></ol>' +
  '<p class="mu">Tombol tidak muncul? Tutup aplikasi sepenuhnya lalu buka lagi agar versi terbaru termuat.</p>');
G('akun', 'Mulai', 'Menyiapkan akun kas & rekening', 'boss', 'finance',
  '<p>Semua uang toko dicatat per <b>akun</b>. Buat dulu sebelum mulai berjualan.</p><ol>' +
  '<li>Buka <b>Keuangan → Akun & rekonsiliasi → + Akun</b>.</li>' +
  '<li>Buat: <b>Laci Kasir</b> (jenis <i>Laci kasir</i>), <b>BRI Toko</b> & <b>Mandiri Toko</b> (jenis <i>Bank</i>), <b>QRIS</b> (jenis <i>QRIS / dana tertunda</i>), dan bila perlu <b>Kas Owner</b> (jenis <i>Kas</i>).</li>' +
  '<li>Isi <b>saldo awal</b> sesuai uang yang ada <b>hari ini</b> (QRIS = 0).</li></ol>' +
  '<p class="mu">Pembayaran kasir, pembayaran supplier, dan pengeluaran semuanya memilih dari akun-akun ini.</p>');
G('produk', 'Mulai', 'Menambah produk', 'boss', 'products',
  '<ol><li><b>Produk → + Produk</b>. Isi nama (tanpa satuan, misal <i>TA Kampung</i>), kategori (pilih <b>+ Kategori baru…</b> kalau belum ada) dan merek bila perlu.</li>' +
  '<li>Isi tabel <b>Satuan & harga</b> (lihat panduan <i>Aturan satuan</i>).</li>' +
  '<li>Atur <b>Satuan default di kasir</b> dan <b>Satuan default pembelian</b> (misal rak / karung).</li>' +
  '<li>Isi <b>Stok minimum</b> supaya muncul peringatan saat stok menipis. Foto produk bisa diambil langsung dari kamera.</li>' +
  '<li>Tekan <b>Simpan</b> → isi <b>Stok awal</b> (jumlah + harga modal per satuan).</li></ol>');
G('satuan', 'Mulai', 'Aturan satuan (butir, rak, kg, liter, karung)', 'boss', 'products',
  '<p><b>Baris pertama = satuan dasar = satuan terkecil.</b> Stok dihitung dalam satuan ini. Satuan lain = kelipatannya.</p>' +
  '<table><tr><th>Produk</th><th>Isi satuan</th></tr>' +
  '<tr><td>Telur</td><td>butir = 1 · ½ rak = 15 · rak = 30</td></tr>' +
  '<tr><td>Beras curah dari karung 25 kg</td><td>kg = 1 · liter = 0,82 (timbang sendiri) · karung = 25</td></tr>' +
  '<tr><td>Karung tersegel 5/10 kg</td><td>produk sendiri, karung = 1</td></tr>' +
  '<tr><td>Minyak 2 liter per pouch</td><td>pcs = 1 · dus = 6 (bukan satuan liter)</td></tr></table>' +
  '<ul><li>Kalau satuan dasarnya karung, satuan kecil diisi pecahan: kg = <b>1/25</b>.</li>' +
  '<li>Hapus centang <b>Dijual di kasir</b> untuk satuan yang tidak dijual (misal butir untuk telur selain ukuran besar).</li>' +
  '<li>Isi <b>Kode kasir</b> (misal TRB, TBB). Beberapa kode dipisah koma.</li>' +
  '<li><b>Paket isi beberapa butir</b> (misal paket 3 butir Telur E): di produk Telur E tekan <b>+ Satuan</b> → <i>+ Satuan baru…</i> "paket 3", isi <b>3</b> (kalau satuan dasar rak: <b>3/30</b>), isi harga & kode (misal TE3). Stoknya tetap satu: tiap paket terjual mengurangi 3 butir. Kalau paket dikemas lebih dulu dan mau punya stok sendiri, buat produk terpisah lalu isi lewat <b>Kemas ulang</b>.</li>' +
  '<li><b>Produk bahan</b> (misal Telur Belum Sortir): boleh hapus centang <b>Dijual di kasir</b> di semua satuan. Produk tidak tampil di kasir, tetapi tetap ada di Persediaan, Pembelian, Stock opname, dan Kemas ulang.</li>' +
  '<li>Kolom <b>Isi</b> di baris pertama terkunci di 1 (satuan dasar). Kalau baris pertama terlanjur "rak", ganti menjadi "butir", lalu tambah baris rak = 30.</li>' +
  '<li>Satuan dasar salah nama (misal "kg" padahal karung)? Ganti di baris pertama lalu Simpan → pilih <b>Ganti</b>; stok & riwayat ikut berganti.</li></ul>');
G('modal', 'Mulai', 'Stok awal & harga modal', 'boss', 'products',
  '<ul><li><b>Barang yang sudah ada di toko</b>: buka produk → <b>Stok awal</b> → isi jumlah, satuan (misal rak), dan harga modal per satuan itu.</li>' +
  '<li><b>Barang dari supplier</b>: modal tercatat otomatis dari <b>Pembelian</b> (termasuk ongkir & bongkar muat).</li>' +
  '<li><b>Membetulkan modal</b>: produk → kotak 💰 <b>Harga modal → ✎ Atur modal</b>.</li>' +
  '<li>Harga beli berubah? Sisa stok lama tetap memakai modal lama, stok baru memakai modal baru (FIFO). Tidak perlu membuat produk baru.</li></ul>' +
  '<p><b>Melihat satu produk dengan dua modal</b> (misal Telur A 44.000 dan 43.000): <b>Persediaan → Stok</b> → tombol <b>Lot</b> pada produk. Tampil tiap kiriman: tanggal, supplier, sisa, modal. Lot paling lama terjual lebih dulu; kolom HPP rata-rata hanya rata-rata sisa.</p>' +
  '<p><b>Mengubah harga modal / harga jual di menu Produk</b></p><table><tr><th>Yang diubah</th><th>Berpengaruh ke</th><th>Tidak berpengaruh ke</th></tr>' +
  '<tr><td>Harga jual</td><td>Transaksi kasir berikutnya</td><td>Nota & laporan lama, data pembelian</td></tr>' +
  '<tr><td>✎ Atur modal</td><td>Modal <b>semua sisa stok</b> (semua lot disamakan) & laba penjualan berikutnya</td><td>Nota pembelian, utang supplier, HPP & laba penjualan lama</td></tr></table>' +
  '<ul><li>Barang datang dengan harga beda → catat lewat <b>Pembelian</b>, jangan Atur modal (supaya modal per kiriman tetap tersimpan).</li>' +
  '<li>Harga beli di nota salah ketik → betulkan di nota <b>Pembelian</b> itu, supaya utang supplier ikut benar.</li>' +
  '<li>Setiap perubahan modal tercatat di <b>Pengaturan → Riwayat aktivitas</b>.</li></ul>');

/* ---------- Kasir ---------- */
G('jual', 'Kasir', 'Melayani penjualan', 'all', 'pos',
  '<ol><li>Buka <b>Kasir</b>. Ketuk produk, atau ketik nama / <b>kode kasir</b> (misal TRB) lalu Enter, atau pindai barcode.</li>' +
  '<li>Pilih satuan (butir · ½ rak · rak, kg · liter · karung) pada kartu produk atau di keranjang.</li>' +
  '<li>Pilih pelanggan bila ada (untuk harga khusus, poin, dan piutang). Diskon per barang / per transaksi ada di keranjang.</li>' +
  '<li>Tekan <b>Bayar</b>, pilih metode, lalu simpan. Nota bisa dicetak atau dikirim lewat WhatsApp.</li></ol>');
G('bayar', 'Kasir', 'Tunai, transfer, QRIS, campuran & tempo', 'all', 'pos',
  '<ul><li><b>Tunai</b>: isi uang diterima, kembalian dihitung otomatis. Uang masuk ke Laci Kasir.</li>' +
  '<li><b>Transfer</b>: pilih rekening tujuan (BRI/Mandiri). Pastikan uang sudah masuk sebelum barang diserahkan.</li>' +
  '<li><b>QRIS</b>: cek notifikasi berhasil di HP/mesin toko (bukan layar HP pelanggan). Uang masuk ke akun QRIS (belum cair).</li>' +
  '<li><b>Campuran</b>: tambah baris pembayaran, misal sebagian tunai + sebagian QRIS.</li>' +
  '<li><b>Tempo / bayar nanti</b>: pilih pelanggan → <b>Bayar nanti</b>. Stok langsung berkurang; nota menjadi piutang sampai dilunasi.</li></ul>');
G('ubah-nota', 'Kasir', 'Mengubah barang pada transaksi yang sudah disimpan', 'all', 'pos',
  '<p>Contoh: pelanggan menambah 1 rak telur, salah pilih produk, atau jumlahnya keliru setelah nota disimpan.</p>' +
  '<ol><li>Buka <b>Kasir → Riwayat transaksi</b>, tekan nomor notanya.</li>' +
  '<li>Tekan <b>✏️ Ubah barang</b> → <b>Ubah</b>. Semua barang, pelanggan, dan pembayarannya dimuat ke keranjang kasir (keranjang yang sedang berjalan ditunda dulu).</li>' +
  '<li>Tambah, hapus, atau ubah jumlah/harga barang seperti biasa.</li>' +
  '<li>Tekan <b>Bayar</b>, cek pembayarannya (sesuaikan bila totalnya berubah), lalu <b>Simpan</b>.</li></ol>' +
  '<p>Saat disimpan, nota lama <b>dibatalkan otomatis</b> (stok dan uangnya dikembalikan) dan diganti <b>nota baru</b>. Kedua nota saling terhubung ("diganti dengan" / "hasil perubahan dari"). Nota lama dari hari sebelumnya tetap tercatat di tanggal aslinya.</p>' +
  '<p>Tidak jadi mengubah? Tekan <b>Batal ubah</b> di keranjang. Nota lama tidak berubah.</p>' +
  '<p class="mu">Karyawan hanya bisa mengubah nota miliknya sendiri selama shift-nya masih buka. Owner bisa mengubah semua nota. Nota yang sudah ada retur tidak bisa diubah (pakai retur).</p>'
);
G('tunai-keluar', 'Kasir', 'Ongkir & tarik tunai dari laci', 'all', 'pos',
  '<ul><li>Pelanggan transfer/QRIS termasuk ongkir, ongkirnya dibayar tunai dari laci ke kurir: isi <b>Ongkir</b> dan pilih <b>kurir luar</b>.</li>' +
  '<li>Pelanggan bayar lebih untuk mengambil uang tunai (misal parkir): isi <b>Uang tunai untuk pelanggan</b>.</li>' +
  '<li>Hanya tukar transfer jadi tunai tanpa belanja: <b>Laci kasir → ⇄ Tukar transfer jadi tunai</b>.</li></ul>' +
  '<p class="mu">Semua tercatat di laporan shift sebagai "Tunai keluar", jadi hitungan laci tetap cocok. Untuk QRIS, pastikan notifikasi sudah masuk sebelum memberi uang.</p>');
G('jenis-pengeluaran-laci', 'Kasir', 'Pengeluaran laci: modal barang, operasional, atau pribadi', 'all', 'pos',
  '<p>Saat mengambil uang dari laci, tekan <b>Laci kasir → − Pengeluaran laci</b>, lalu pilih <b>uangnya dipakai untuk apa</b>:</p>' +
  '<table><tr><th>Pilihan</th><th>Contoh</th><th>Pengaruh ke laba</th></tr>' +
  '<tr><td><b>📦 Beli barang dagangan</b></td><td>telur dari warga, beras dari toko lain</td><td>Bukan biaya. Uang menjadi stok (modal tetap). Dicatat lewat <b>Barang masuk</b>, bayar dari laci.</td></tr>' +
  '<tr><td><b>🧾 Operasional toko</b></td><td>plastik, bensin, parkir, makan karyawan</td><td><b>Mengurangi laba.</b> Pilih kategorinya.</td></tr>' +
  '<tr><td><b>👤 Kebutuhan pribadi owner</b></td><td>belanja dapur, uang sekolah</td><td>Tidak mengurangi laba. Dicatat sebagai <b>ambil pribadi (prive)</b>, mengurangi modal.</td></tr></table>' +
  '<ul><li>Semua tetap mengurangi uang laci dan muncul di laporan shift dengan labelnya (misal "Pribadi owner: belanja dapur"), jadi laci tetap cocok.</li>' +
  '<li>Laba bersih (Laporan → Laba rugi) hanya dikurangi pengeluaran <b>operasional</b>. Barang dagangan baru menjadi biaya (HPP) saat terjual.</li>' +
  '<li>Uang yang dipinjam karyawan dicatat di menu <b>Kasbon</b>, bukan di sini.</li>' +
  '<li>Di <b>Tutup bulan</b>, pengeluaran laci dirinci per jenis, dan "Uang pribadi owner" punya bagian sendiri.</li></ul>' +
  '<h4>⚡ Pengeluaran yang berulang (sekali klik)</h4><ul><li>Di jendela <b>− Pengeluaran laci</b>, <b>+ Pengeluaran</b>, dan <b>− Ambil pribadi</b> muncul tombol <b>⚡ Sering dicatat</b>.</li>' +
  '<li>Tombol dibuat otomatis dari pengeluaran yang pernah dicatat 4 bulan terakhir (yang paling sering di depan). Tidak perlu diatur.</li>' +
  '<li>Klik tombolnya: jenis, kategori, keterangan, dan jumlah terakhir terisi sendiri. Kalau jumlahnya beda, ubah saja, lalu <b>Simpan</b>.</li>' +
  '<li>Supaya tombolnya rapi, tulis keterangan yang sama setiap kali (misal selalu "Plastik kresek", bukan kadang "beli plastik").</li></ul>');
G('ongkir-laci', 'Kasir', 'Tutorial: transfer + ongkir, ongkir diambil tunai dari laci', 'all', 'pos',
  '<p>Dipakai kalau pelanggan <b>mentransfer harga barang + ongkir</b>, lalu ongkirnya diberikan <b>tunai dari laci</b> kepada pengantar/kurir.</p>' +
  '<h4>Langkah di kasir</h4><ol>' +
  '<li>Masukkan barang ke keranjang, lalu tekan <b>Bayar</b>.</li>' +
  '<li>Buka <b>Ongkir &amp; uang tunai</b>, lalu isi <b>Ongkir dibayar pelanggan</b> (misal 15000).</li>' +
  '<li><b>Ongkir untuk:</b> pilih <b>Diambil pengantar/kurir tunai dari laci</b>.</li>' +
  '<li>Metode bayar <b>Transfer</b> (atau QRIS) sebesar <b>barang + ongkir</b>. Contoh: barang Rp200.000 + ongkir Rp15.000 = Rp215.000.</li>' +
  '<li>Pastikan dana sudah masuk (cek notifikasi atau mutasi), lalu tekan <b>Simpan transaksi</b>.</li>' +
  '<li>Aplikasi menampilkan <b>💵 Keluarkan Rp15.000 tunai dari laci</b>. Ambil uangnya, lalu berikan ke pengantar.</li></ol>' +
  '<h4>Yang tercatat otomatis</h4><ul>' +
  '<li>Rekening: +Rp215.000.</li>' +
  '<li>Laci: −Rp15.000, dengan keterangan "Ongkir dibayar tunai ke kurir".</li>' +
  '<li>Omzet: Rp200.000. Ongkir bukan omzet dan bukan biaya.</li>' +
  '<li>Laporan shift: baris <b>Tunai keluar, sudah dibayar lewat transfer/QRIS</b>. "Seharusnya di laci" sudah dikurangi, jadi <b>tidak ada selisih</b> saat tutup shift.</li></ul>' +
  '<h4>Kapan memilih "Disimpan toko"?</h4>' +
  '<p>Hanya kalau ongkir <b>disimpan toko</b> (masuk pemasukan ongkir) dan <b>tidak ada uang yang diambil dari laci</b>. Kalau pengantar menerima ongkirnya tunai, pilih <b>Diambil pengantar/kurir tunai dari laci</b>.</p>' +
  '<h4>Terlanjur memilih "Disimpan toko", padahal uangnya diambil dari laci</h4>' +
  '<p>Transaksi tidak perlu dibatalkan. Pilih salah satu cara:</p><ol>' +
  '<li><b>Cara cepat (kasir):</b> buka <b>Laci kasir → − Pengeluaran laci</b>. Jumlah: ongkir yang diambil (misal 15000). Kategori: <b>Transport</b>. Keterangan: <i>Ongkir nota PJ-xxxx, salah pilih mode</i>. Hasilnya laci cocok lagi saat tutup shift. Pemasukan ongkir dan biaya transportnya saling menghapus, jadi laba tidak berubah.</li>' +
  '<li><b>Cara rapi (owner):</b> buka Riwayat transaksi → nota itu → <b>Batalkan</b>, lalu input ulang dengan <b>Diambil pengantar/kurir tunai dari laci</b>. Dipakai kalau ingin laporan ongkir benar-benar bersih.</li></ol>' +
  '<h4>Ongkir lama terlanjur jadi "Pemasukan lain"</h4><p>Owner buka <b>Keuangan → Ringkasan → Ringkasan laba</b>, klik <b>Pemasukan lain ›</b>. Di tiap baris ongkir ada tombol <b>Bukan pemasukan</b>, atau pakai <b>Ubah semua ongkir</b>. Saldo akun tidak berubah, hanya laba yang dikoreksi. Ongkir yang memang disimpan toko biarkan saja.</p>' +
  '<p class="mu">Jangan mengambil uang laci tanpa dicatat. Laci akan kurang saat tutup shift, dan selisihnya menjadi tanggung jawab kasir yang membuka shift.</p>' +
  '<h4>Transaksi tempo + ongkir</h4><p>Kalau pelanggan bayar nanti dan ongkirnya untuk <b>pengantar toko</b>, ongkir ikut masuk tagihan (piutang): pilih pelanggan, isi ongkir, Ongkir untuk: <b>Disimpan toko</b>, lalu <b>Bayar nanti (tempo)</b>. Kalau ongkirnya untuk kurir luar (uang laci keluar), ongkir harus dibayar dulu lewat transfer/QRIS.</p>');
G('shift-akun', 'Kasir', 'Shift, akun karyawan & aturan ganti shift', 'all', 'pos',
  '<h4>Shift berbeda dengan akun</h4><table><tr><th></th><th>Akun karyawan</th><th>Shift</th></tr>' +
  '<tr><td>Apa</td><td>Login tiap orang (email &amp; peran)</td><td>Satu periode jaga laci: Mulai shift sampai Laporan &amp; ganti shift</td></tr>' +
  '<tr><td>Dibuat</td><td>Sekali oleh owner</td><td>Setiap kali mulai jaga, oleh kasir</td></tr>' +
  '<tr><td>Isi</td><td>Nama &amp; hak akses</td><td>Modal awal, penjualan, pengeluaran laci, uang besar/kecil, selisih</td></tr></table>' +
  '<p>Shift selalu dibuka <b>atas nama akun yang sedang login</b>. Satu laci hanya punya satu shift terbuka.</p>' +
  '<h4>Aturan transaksi</h4><ul><li>Karyawan hanya bisa transaksi di <b>shift yang dibukanya sendiri</b>. Kalau laci belum dibuka atau shift milik kasir lain, Bayar ditolak.</li><li>Owner &amp; admin tetap bisa bertransaksi. Setiap nota mencatat nama akun yang membuatnya.</li></ul>' +
  '<h4>Laporan &amp; ganti shift tidak otomatis membuka shift baru</h4><ol><li>Kasir lama: <b>Laporan &amp; ganti shift</b>, lalu <b>Logout</b>.</li><li>Kasir baru: <b>Login dengan akunnya sendiri</b>, lalu <b>Mulai shift</b>.</li></ol>' +
  '<p><b>Shift 2 tutup jam 23.00, shift 1 baru mulai jam 06.00:</b> tidak masalah. Malam hari laci berstatus belum dibuka (kasir menampilkan peringatan). Pagi, kasir shift 1 menekan Mulai shift dan menghitung uang di laci. Satu shift per hari juga sama: buka pagi, tutup malam.</p>' +
  '<h4>Shift terbuka dengan akun yang salah</h4><p>Misal HP masih login akun kasir malam, lalu kasir pagi menekan Mulai shift. Owner: <b>Keuangan → Laci kasir → Ganti nama kasir</b>, pilih kasir yang sebenarnya. Uang &amp; transaksi tidak berubah. Kasir pagi segera logout lalu login dengan akunnya sendiri.</p>');
G('mulai-shift', 'Kasir', 'Tutorial karyawan: memulai shift kasir', 'all', 'pos',
  '<p>Lakukan setiap kali mulai jaga kasir: pagi hari, atau saat menggantikan kasir sebelumnya. Shift dimulai saat tombol <b>Mulai shift</b> ditekan, jamnya bebas.</p>' +
  '<p><b>1. Masuk ke aplikasi</b></p><ol>' +
  '<li>Buka aplikasi BRAS TELUR di HP/tablet kasir.</li>' +
  '<li>Pastikan yang tertulis di pojok kanan atas adalah <b>nama Anda sendiri</b>. Kalau nama orang lain: tekan <b>Keluar</b>, lalu masuk dengan akun Anda. Nama ini tercatat di setiap transaksi dan laporan shift.</li></ol>' +
  '<p><b>2. Cek laci</b></p><ol>' +
  '<li>Buka menu <b>Kasir</b>.</li>' +
  '<li>Lihat bagian atas layar:<ul>' +
  '<li>Kotak kuning <b>⚠️ Laci belum dibuka</b> → lanjut ke langkah 3.</li>' +
  '<li>Tulisan <b>🟢 Shift berjalan: [nama kasir lain]</b> → kasir sebelumnya <b>belum tutup shift</b>. Minta dia (atau owner) menekan <b>Kasir → Laci kasir → Laporan &amp; ganti shift</b> dulu. Jangan berjualan memakai shift orang lain.</li>' +
  '<li>Tulisan <b>🟢 Shift berjalan: [nama Anda]</b> → shift Anda sudah aktif, langsung berjualan.</li></ul></li></ol>' +
  '<p><b>3. Hitung uang modal di laci</b></p><ol>' +
  '<li>Ambil uang kecil untuk modal kembalian (dari laci atau dari tas uang kecil). Hitung semuanya, misal <b>Rp500.000</b>.</li>' +
  '<li>Tekan <b>Mulai shift</b> di kotak kuning (atau <b>Kasir → Laci kasir → Mulai shift (buka laci)</b>).</li>' +
  '<li>Muncul jendela <b>Mulai shift: Laci Kasir</b>. Di atasnya tertulis uang di laci <i>menurut catatan</i> — itu angka aplikasi, belum tentu sama dengan uang asli.</li>' +
  '<li>Hapus angka di kotak <b>Hitung uang di laci sekarang</b>, ketik uang yang <b>benar-benar Anda hitung</b>: <b>500000</b> (tanpa titik).</li>' +
  '<li>Tekan <b>Mulai shift</b>. Muncul tulisan <b>Shift dimulai</b>, dan di layar Kasir tertulis 🟢 <b>Shift berjalan: [nama Anda] sejak [jam]</b>.</li></ol>' +
  '<p class="mu">Kalau hitungan Anda beda dengan catatan, selisihnya tercatat otomatis dan terlihat oleh owner. Jangan mengikuti angka catatan — selalu ketik hasil hitungan sendiri.</p>' +
  '<p><b>4. Selama shift</b></p><ul>' +
  '<li>Layani penjualan di tab <b>Kasir</b> seperti biasa (cash, QRIS, transfer, atau gabungan).</li>' +
  '<li>Ambil uang dari laci untuk keperluan toko (es, parkir, plastik, dll.)? Catat di <b>Kasir → Laci kasir → − Pengeluaran laci</b> + keterangan, dan simpan notanya.</li>' +
  '<li>Telur pecah / barang rusak di rak? <b>⚠️ Lapor rusak/hilang</b> di layar Kasir.</li></ul>' +
  '<p><b>5. Selesai shift</b> → lihat panduan <b>Buka &amp; tutup shift (ganti kasir)</b>: <b>Kasir → Laci kasir → Laporan &amp; ganti shift</b>, isi uang besar dan uang kecil, kirim laporan ke grup WA.</p>' +
  '<p><b>Contoh singkat</b></p><div class="tw"><table><tr><th>Jam</th><th>Kejadian</th><th>Yang dilakukan</th></tr>' +
  '<tr><td>07.30</td><td>Andi datang, laci tertutup</td><td>Kasir → <b>Mulai shift</b> → hitung modal Rp500.000 → ketik 500000 → Mulai shift</td></tr>' +
  '<tr><td>10.15</td><td>Beli es batu Rp10.000 pakai uang laci</td><td>Laci kasir → <b>− Pengeluaran laci</b> Rp10.000 "es batu"</td></tr>' +
  '<tr><td>14.00</td><td>Ganti ke Budi</td><td>Andi: <b>Laporan &amp; ganti shift</b> → kirim laporan → Budi login → <b>Mulai shift</b> → hitung uang kecil yang ditinggal Andi</td></tr></table></div>' +
  '<p><b>Kesalahan yang sering terjadi</b></p><ul>' +
  '<li>Langsung menekan Mulai shift tanpa menghitung uang (memakai angka catatan) → selisih tidak ketahuan.</li>' +
  '<li>Berjualan saat masih login akun orang lain → transaksi tercatat atas nama orang lain.</li>' +
  '<li>Lupa tutup shift sebelum pulang → kasir berikutnya tidak bisa memulai shiftnya sendiri.</li>' +
  '<li>Mengetik 500.000 dengan titik atau "500rb" → ketik angka saja: <b>500000</b>.</li></ul>' +
  '<p><b>Aturan:</b> karyawan hanya bisa membuat transaksi di <b>shift yang dia buka sendiri</b>. Kalau laci belum dibuka, atau shift yang berjalan milik kasir lain, tombol Bayar ditolak. Owner dan admin tetap bisa bertransaksi kapan saja.</p>');
G('tutup-kasir', 'Kasir', 'Tutorial karyawan: tutup kasir & laporan ke grup', 'all', 'pos',
  '<p>Lakukan di akhir shift, sebelum menyerahkan uang ke owner.</p><ol>' +
  '<li><b>Kasir → Laci kasir → Laporan &amp; ganti shift</b>. Di atas tampil hitungan aplikasi: modal awal, penjualan tunai, pengeluaran laci, dan <b>Seharusnya di laci</b>.</li>' +
  '<li><b>Hitung uang di laci</b>, pisahkan:<ul><li><b>Uang besar</b> = yang diserahkan ke owner.</li><li><b>Uang kecil</b> = modal kembalian yang tinggal di laci (biasanya sama dengan modal awal).</li></ul>Ketik keduanya. Muncul <b>Total dihitung</b> dan <b>selisih</b> — harus <b>cocok</b>. Kalau kurang/lebih, hitung ulang dulu.</li>' +
  '<li><b>Cek transfer &amp; QRIS</b>: untuk setiap baris (Transfer BRI, Transfer Mandiri, QRIS BRI, QRIS Mandiri) cek sumbernya: <b>QRIS BRI</b> → aplikasi <b>BRI Merchant</b>, menu riwayat/transaksi hari ini, jumlahkan transaksi sejak jam mulai shift sampai sekarang; <b>QRIS Mandiri</b> → aplikasi merchant Mandiri (Livin\' Merchant); <b>Transfer</b> → notifikasi/mutasi rekening atau bukti transfer pelanggan. Ketik jumlah yang <b>benar-benar masuk</b> selama shift (tidak ada = 0). Samping kotak harus <b>cocok ✔</b>. Kalau <b>kurang/lebih</b>: cari transaksi yang salah metode/rekening, atau tulis di <b>Catatan shift</b>.</li>' +
  '<li class="mu">Di BRI Merchant yang dilihat adalah <b>transaksi masuk</b> (nominal yang dibayar pelanggan), bukan dana yang sudah cair ke rekening. Pencairan ke rekening dicatat owner lewat <b>Keuangan → Catat pencairan</b>.</li>' +
  '<li><b>Uang besar disetor ke</b>: pilih <b>Kas Owner</b> (uang tunai belum masuk bank). Setelah tutup shift, uang besar keluar dari laci tapi <b>belum</b> menambah Kas Owner: statusnya <b>setoran belum diterima</b>. Kas Owner baru bertambah saat owner / penerima setoran menekan <b>✔ Terima</b> sesuai jumlah yang benar-benar dihitung.</li>' +
  '<li>Tekan <b>Tutup shift &amp; buat laporan</b>.</li>' +
  '<li>Serahkan <b>uang besar</b> ke owner. Owner menghitung, memilih akun tempat uang disimpan (misal Kas Owner), lalu menekan <b>Terima</b>. Setelah itu muncul <b>laporan setoran diterima</b> yang bisa disalin atau dikirim ke grup WhatsApp (bisa dibuka lagi lewat tautan 📤 Laporan di riwayat shift).</li>' +
  '<li>Di jendela <b>Laporan shift</b>: tekan <b>💬 Kirim ke grup WhatsApp</b> (atau <b>📋 Salin</b> lalu tempel di grup).</li>' +
  '<li>Kasir berikutnya: <b>Mulai shift berikutnya</b>.</li></ol>' +
  '<p><b>Isi laporan ke grup</b></p><pre style="white-space:pre-wrap;background:#f5faf7;padding:8px;border-radius:8px;font-size:12px">🧾 LAPORAN TUTUP KASIR\n• Modal awal\n• Uang masuk (tunai)\n• Uang besar (diserahkan ke Kas Owner)\n• Uang kecil (tinggal di laci)\n• Transfer BRI Toko ✔\n• Transfer Mandiri Toko ✔\n• QRIS BRI ✔\n• QRIS Mandiri ✔\nTotal penjualan, pengeluaran laci, selisih laci\n✅ Semua data cocok.</pre>' +
  '<p class="mu">Kalau ada yang tidak cocok, laporan menulis ⚠️ beserta selisihnya supaya owner bisa langsung mengecek.</p>' +
  '<h4>Uang besar &amp; uang kecil, apakah termasuk modal awal?</h4><p><b>Uang besar + uang kecil = seluruh uang di laci</b> (termasuk modal awal). Aplikasi hanya mencocokkan totalnya dengan <b>Seharusnya di laci</b>.</p>' +
  '<table><tr><th>Cara membagi (contoh seharusnya Rp1.465.500)</th><th>Uang besar</th><th>Uang kecil</th></tr><tr><td>Modal tetap di laci</td><td>Rp1.168.000</td><td>Rp297.500</td></tr><tr><td>Laci disisakan Rp500.000</td><td>Rp965.500</td><td>Rp500.000</td></tr><tr><td>Semua ke owner (modal berikutnya dari tas uang kecil)</td><td>Rp1.465.500</td><td>Rp0</td></tr></table>' +
  '<p>Kalau semua diserahkan, uang besar sudah termasuk modal awal. Itu bukan pendapatan tambahan, dan omzet tidak berubah.</p>');
G('koreksi', 'Uang', 'Salah input: cara memperbaiki data', 'boss', 'finance',
  '<p>Prinsipnya: data yang salah <b>tidak dihapus</b>, tapi <b>dibatalkan</b> lalu dicatat ulang. Catatan aslinya tetap terlihat (bertanda dibatalkan) supaya jejaknya jelas.</p>' +
  '<div class="tw"><table><tr><th>Yang salah</th><th>Cara memperbaiki</th></tr>' +
  '<tr><td>Transaksi penjualan (produk, jumlah, harga, metode bayar)</td><td><b>Kasir → Riwayat transaksi</b> → buka nota → <b>Batalkan</b> → input ulang yang benar. Sebagian barang dikembalikan → <b>Retur</b>.</td></tr>' +
  '<tr><td>Pengeluaran, pindah dana, setor tunai, setor modal, ambil pribadi, koreksi manual</td><td><b>Keuangan → Kas masuk &amp; keluar</b> → cari barisnya → <b>Batalkan</b> (isi alasan) → catat ulang. Pindah dana/setor tunai dibatalkan kedua sisinya sekaligus.</td></tr>' +
  '<tr><td>Pembelian dari supplier</td><td>Masih PO (belum diterima): buka PO lalu ubah saat <b>Terima barang</b>. Sudah diterima: jumlah/harga <b>kelebihan</b> → buka nota → <b>Retur ke supplier</b> untuk bagian yang salah (stok &amp; utang ikut turun); <b>kekurangan</b> → catat pembelian tambahan untuk selisihnya. Salah semua → retur seluruhnya lalu input ulang. Salah akun bayar → <b>Pindah dana</b> antar akun.</td></tr>' +
  '<tr><td>Stok tidak cocok</td><td><b>Persediaan → Stock opname</b> (centang <i>Penyesuaian data awal</i> kalau tidak boleh memengaruhi laba).</td></tr>' +
  '<tr><td>Saldo akun beda dengan saldo asli (selisih yang tidak ketemu)</td><td><b>Keuangan → Akun &amp; rekonsiliasi → Cocokkan saldo</b>: ketik saldo asli, selisih dicatat sebagai koreksi.</td></tr>' +
  '<tr><td>Setoran kasir jumlahnya beda</td><td>Saat <b>Terima</b> setoran, isi jumlah yang benar-benar diterima.</td></tr>' +
  '<tr><td>Kemas ulang / sortir</td><td>Owner menyesuaikan lewat <b>Stock opname</b> untuk bahan dan hasilnya.</td></tr></table></div>' +
  '<p class="mu">Catatan yang berasal dari penjualan, pembelian, shift, kemas ulang, pinjaman, dan kasbon tidak punya tombol Batalkan di Kas masuk &amp; keluar — perbaiki lewat menunya masing-masing. Tombol Batalkan hanya untuk owner/manager.</p>');
G('cek-kasir', 'Kasir', 'Owner: mengecek pencatatan kasir', 'boss', 'pos',
  '<p><b>Setiap tutup shift (5 menit)</b></p><ol>' +
  '<li><b>Baca laporan di grup WA</b>: semua baris ✔ dan tertulis <i>✅ Semua data cocok</i>? Kalau ada ⚠️, lihat baris mana yang selisih.</li>' +
  '<li><b>Hitung uang besar</b> yang diserahkan → <b>Kasir → Laci kasir → Konfirmasi setoran → Terima</b> dengan jumlah yang benar-benar diterima.</li>' +
  '<li><b>Cocokkan QRIS &amp; transfer</b> dengan BRI Merchant / BRImo / Livin\' sendiri (jangan hanya percaya angka kasir).</li>' +
  '<li><b>Kasir → Laci kasir</b>, tabel riwayat shift: kolom <b>Selisih</b> harus Rp0 (hijau). Tombol 💬 membuka laporan lengkap shift itu.</li></ol>' +
  '<p><b>Kalau ada selisih, cari penyebabnya</b></p><ul>' +
  '<li><b>Kasir → Riwayat transaksi</b>, filter <b>Kasir</b> dan <b>Shift</b>: periksa metode bayar tiap nota (tunai/QRIS/transfer, rekening tujuan), diskon, dan nota yang dibatalkan.</li>' +
  '<li><b>Karyawan → Aktivitas transaksi</b>: semua tindakan per orang dan jam (jual, batal, pengeluaran laci, lapor rusak, buka/tutup laci).</li>' +
  '<li><b>Keuangan → Kas masuk &amp; keluar</b>, akun <b>Laci Kasir</b>: setiap uang masuk/keluar laci beserta keterangan dan siapa yang mencatat.</li>' +
  '<li><b>Persediaan → Riwayat pergerakan</b>: laporan rusak/hilang dari kasir.</li></ul>' +
  '<p><b>Mingguan</b></p><ul>' +
  '<li><b>Keuangan → Cocokkan mutasi bank</b>: unggah/tempel mutasi BRImo &amp; Livin\' → transfer pelanggan yang tidak tercatat (atau sebaliknya) langsung terlihat.</li>' +
  '<li><b>Keuangan → Akun &amp; rekonsiliasi → Cocokkan saldo</b> tiap rekening dengan saldo asli. Selisih kecil wajar (biaya admin), selisih besar = ada transaksi terlewat.</li>' +
  '<li><b>Stock opname</b> untuk produk utama (telur, beras): stok fisik vs aplikasi. Selisih stok sering berarti barang keluar tanpa dicatat di kasir.</li></ul>' +
  '<p><b>Tanda yang perlu diperhatikan</b>: selisih laci berulang pada kasir yang sama · banyak transaksi dibatalkan · diskon tidak wajar · pengeluaran laci tanpa nota · penjualan tunai turun tapi stok tetap berkurang.</p>' +
  '<p class="mu">Penilaian kerapian kasir bisa dicatat di <b>Karyawan → Penilaian kinerja</b> (bulanan); kejadian pelanggaran di <b>Karyawan → Pelanggaran</b>.</p>' +
  '<h4>Fitur Cek setoran kasir</h4><p>Buka <b>Keuangan → 🔍 Cek setoran kasir</b>. Setiap shift dicek dari 3 sisi: <b>Seharusnya di laci</b> (dari transaksi), <b>Dihitung kasir</b> (uang besar + kecil), dan <b>Uang besar → diterima</b> owner. Kolom Status menandai ⚠️ selisih laci, transfer/QRIS tidak cocok, setoran belum diterima, selisih saat diterima, dan pembatalan nota. Pilih <b>Tampilkan: Hanya yang perlu dicek</b> untuk melihat yang bermasalah saja. Tombol <b>Rincian</b> menampilkan hitungan laci, setoran, cek transfer/QRIS, daftar nota tunai, pengeluaran laci, dan pembatalan di shift itu.</p>' +
  '<h4>Penjualan tunai di laci minus?</h4><p>Artinya selama shift ada <b>nota tunai yang dibatalkan/diretur</b>, termasuk nota hari sebelumnya. Uangnya dianggap keluar dari laci. Klik tulisan merah <b>"termasuk X pembatalan/retur"</b> di kartu laci untuk melihat daftarnya. Kalau pembatalan itu hanya koreksi data (uangnya tidak benar-benar keluar), lakukan di luar shift kasir, atau koreksi dengan Cocokkan saldo.</p>' +
  '<h4>Selisih lebih besar</h4><p>Biasanya ada penjualan tunai yang tidak diinput, atau tercatat dengan metode lain (transfer/tempo padahal tunai). Cocokkan dengan Riwayat transaksi pada jam shift itu.</p>' +
  '<h4>Setoran tercatat ke akun yang salah</h4><p>Misal saat tutup kasir tujuannya BRI Toko, padahal uangnya Anda pegang. Saat menekan <b>Terima</b>, pilih <b>Uang ini sekarang dipegang di: Kas Owner</b>. Nilainya dipindah otomatis. Setelah Terima, kirim <b>laporan setoran diterima</b> ke grup.</p>');
G('shift', 'Kasir', 'Buka & tutup shift (ganti kasir)', 'all', 'pos',
  '<p>Jam pergantian bebas: shift dimulai saat ditekan <b>Mulai shift</b> dan selesai saat ditekan <b>Tutup shift</b>. Satu shift sehari juga boleh.</p><ol>' +
  '<li><b>Login</b> dengan akun karyawan sendiri (di HP/tablet kasir), supaya namanya tercatat di setiap transaksi.</li>' +
  '<li><b>Mulai shift</b>: di layar <b>Kasir</b> muncul kotak kuning <b>Laci belum dibuka</b> → tekan <b>Mulai shift</b> (atau lewat <b>Kasir → Laci kasir</b>). Hitung uang modal di laci, isi jumlahnya, simpan. Setelah itu tertulis 🟢 <b>Shift berjalan</b> dengan nama kasir.</li>' +
  '<li>Layani penjualan di tab <b>Kasir</b>. Uang yang diambil dari laci selama shift (es, parkir, dll.) dicatat lewat <b>Kasir → Laci kasir → Pengeluaran laci</b> + keterangan.</li>' +
  '<li><b>Tutup shift</b> (<b>Kasir → Laci kasir → Laporan &amp; ganti shift</b>): isi uang besar &amp; uang kecil, lalu bagian <b>Cek transfer &amp; QRIS</b>: untuk setiap rekening/QRIS (Transfer BRI, Transfer Mandiri, QRIS BRI, QRIS Mandiri) ketik jumlah yang <b>benar-benar masuk</b> menurut notifikasi/mutasi/aplikasi QRIS (boleh 0). Di sampingnya langsung tertulis <b>cocok ✔</b> atau <b>kurang/lebih</b> dibanding catatan kasir. Selain itu isi <b>uang besar</b> (disetor) dan <b>uang kecil</b> (modal tinggal di laci). Selisih langsung terlihat.</li>' +
  '<li>Kirim laporan ke grup WhatsApp, lalu <b>Mulai shift berikutnya</b> untuk kasir berikutnya.</li></ol>' +
  '<p><b>Sebelum shift pertama (owner):</b> samakan dulu catatan laci dengan uang yang benar-benar ada. Misal catatan laci masih berisi uang dari impor penjualan lama: kalau uangnya sudah dipegang owner → <b>Keuangan → ⇄ Pindah dana</b> dari Laci Kasir ke Kas Owner/rekening; kalau hanya ingin menyamakan → <b>Keuangan → Cocokkan saldo</b> pada Laci Kasir. Kalau tidak, modal yang diisi kasir saat Mulai shift akan tampak selisih besar.</p>' +
  '<p><b>Owner menerima setoran:</b> kartu <b>💵 Konfirmasi setoran kasir</b> selalu ada di <b>Kasir → Laci kasir</b> (hanya terlihat oleh owner/manager). Setelah kasir tutup shift dengan uang besar lebih dari Rp0, kartu berubah menjadi <b>Setoran kasir menunggu diterima</b> di Laci kasir (dan peringatan di Dashboard). Owner menghitung uang yang diserahkan → <b>✔ Terima</b> → isi jumlah yang benar-benar diterima. Kalau beda, selisihnya dicatat di Kas Owner dan tampil di riwayat shift.</p>' +
  '<p><b>Isi laporan ke grup:</b> 1. Modal awal · 2. Transaksi cash · 3. Transaksi QRIS · 4. Transaksi transfer (dirinci per rekening tujuan), lalu total penjualan, pengeluaran laci, uang besar, uang kecil, dan selisih.</p>' +
  '<p><b>Uang kecil dari tas kecil:</b> tas kecil dianggap bagian dari laci. Buka shift: ambil modal (misal 500.000) dari tas → Mulai shift isi 500.000. Tutup shift: uang besar = semua uang − 500.000 (disetor ke Kas Owner), uang kecil = 500.000. Menukar pecahan dengan owner/tas tidak perlu dicatat karena jumlahnya sama.</p>' +
  '<p><b>Transaksi shift sebelumnya tidak hilang.</b> Di <b>Kasir → Riwayat transaksi</b> ada kolom <b>Kasir</b> dan filter <b>Kasir</b> &amp; <b>Shift</b> (misal "16/12 07:45 – 14:10 · Andi") untuk melihat transaksi satu orang atau satu shift saja. Nama kasir juga ada di detail transaksi dan nota.</p>' +
  '<p class="mu">Nama kasir diambil dari akun yang login, jadi setiap karyawan sebaiknya memakai akunnya sendiri.</p>');
G('retur', 'Kasir', 'Membatalkan & retur penjualan', 'all', 'pos',
  '<ul><li><b>Kasir → Riwayat transaksi</b> → buka nota.</li><li><b>Batalkan</b>: untuk transaksi yang salah input. Stok, uang, dan piutang dikembalikan.</li>' +
  '<li><b>Retur</b>: pelanggan mengembalikan sebagian barang. Pilih barangnya dan cara pengembalian uang.</li></ul>');
G('tunda-nota', 'Kasir', 'Menunda nota (simpan sementara)', 'all', 'pos',
  '<p>Dipakai kalau nota belum tuntas, misalnya pelanggan mengambil uang dulu atau masih memilih barang, padahal pelanggan berikutnya sudah menunggu.</p>' +
  '<ol><li>Di Kasir, saat keranjang berisi barang, tekan <b>⏸ Tunda</b>.</li><li>Isi nama atau tanda pelanggan (misal: <i>Ibu baju merah</i>), lalu tekan Tunda. Keranjang menjadi kosong.</li><li>Layani pelanggan berikutnya seperti biasa.</li><li>Nota yang ditunda muncul di kotak <b>⏸ Nota ditunda</b> di atas keranjang. Tekan <b>Lanjutkan</b> untuk membukanya lagi, lalu Bayar.</li></ol>' +
  '<ul><li>Kalau keranjang sedang berisi barang saat menekan Lanjutkan, keranjang itu ikut ditunda otomatis, jadi tidak ada yang hilang.</li><li>Nota ditunda <b>belum mengurangi stok</b> dan belum tercatat sebagai penjualan sampai dibayar.</li><li>Nota ditunda tersimpan di <b>HP/laptop yang dipakai</b>, jadi selesaikan di perangkat yang sama.</li><li>Tombol ✕ menghapus nota ditunda yang batal.</li></ul>');
G('ubah-bayar', 'Kasir', 'Salah pilih metode pembayaran (tunai / transfer / QRIS)', 'all', 'pos',
  '<p>Contoh: pelanggan bayar QRIS Rp65.000, tapi kasir mencatat Tunai Rp15.000 + QRIS Rp50.000. Nota tidak perlu dibatalkan.</p><ol>' +
  '<li>Buka <b>Kasir → Riwayat</b>, tekan nota itu.</li>' +
  '<li>Tekan <b>✏️ Ubah pembayaran</b>.</li>' +
  '<li>Ganti metode dan akunnya, atau ubah pembagiannya. Tambah baris dengan <b>+ Metode</b>, hapus baris dengan ✕. Jumlahnya harus tetap sama dengan total yang dibayar (muncul ✅).</li>' +
  '<li>Isi <b>Alasan</b>, lalu <b>Simpan perubahan</b>.</li></ol>' +
  '<h4>Yang berubah otomatis</h4><ul><li>Saldo akun: laci berkurang, QRIS/rekening bertambah (atau sebaliknya).</li><li>Laporan shift dan Cek setoran kasir memakai metode yang baru.</li>' +
  '<li>Barang, harga, stok, omzet, dan laba <b>tidak berubah</b>.</li><li>Di detail nota muncul catatan <b>✏️ Pembayaran pernah diubah</b>: kapan, oleh siapa, dari apa ke apa, dan alasannya. Tercatat juga di log aktivitas.</li></ul>' +
  '<h4>Siapa yang bisa</h4><p>Kasir bisa mengubah nota di <b>shift yang masih berjalan</b>. Kalau shift-nya sudah ditutup, hanya owner/manager. Setelah diubah, cek lagi laci di shift berikutnya, karena saldo laci ikut berubah.</p>' +
  '<p class="mu">Nota yang ada ongkir atau uang tunai untuk pelanggan tidak bisa diubah di sini: batalkan lalu input ulang. Kalau yang salah barang atau jumlahnya, lihat topik "Salah ambil barang".</p>');
G('salah-ambil', 'Kasir', 'Salah ambil barang (tercatat A, diberikan B)', 'all', 'pos',
  '<p><b>A. Ketahuan cepat (hari itu juga): batalkan lalu input ulang</b> — cara paling rapi.</p><ol>' +
  '<li><b>Kasir → Riwayat transaksi</b> → buka nota → <b>Batalkan</b>, alasan misal <i>"salah produk, seharusnya B"</i>. Stok A kembali, uang yang tercatat dikeluarkan dulu dari akunnya.</li>' +
  '<li>Buat transaksi baru dengan <b>produk B</b> dan cara bayar yang sama. Stok B berkurang, uang tercatat lagi.</li>' +
  '<li>Harga A dan B berbeda? Tagih kekurangannya atau kembalikan kelebihannya. Kalau tidak ditagih, beri <b>diskon</b> di transaksi baru supaya totalnya sama dengan yang sudah dibayar.</li></ol>' +
  '<p class="mu">Hasil: stok A &amp; B benar, laporan penjualan mencatat B, saldo laci/rekening tetap cocok. Tombol Batalkan hanya untuk owner/manager; kasir cukup melapor.</p>' +
  '<p><b>B. Baru ketahuan belakangan (misal saat stock opname)</b></p><ol>' +
  '<li><b>Persediaan → Stock opname</b>: isi jumlah fisik produk A (stok aplikasi kurang) dan produk B (stok aplikasi lebih).</li>' +
  '<li>Simpan <b>tanpa</b> mencentang <i>Penyesuaian data awal</i>, supaya selisih modal A dan B tercatat di laba rugi.</li></ol>' +
  '<p class="mu">Kekurangan cara B: laporan penjualan tetap mencatat A yang terjual. Stok benar, rekap produk sedikit meleset.</p>' +
  '<p><b>Supaya jarang terjadi</b></p><ul><li>Bedakan produk yang mirip dengan <b>kode kasir</b> (TRB, TRS) atau foto produk.</li>' +
  '<li>Biasakan mencocokkan isi keranjang dengan barang yang diserahkan sebelum menekan <b>Bayar</b>.</li></ul>');
G('ubah-po', 'Barang', 'Mengubah Purchase Order (PO) & mengirimnya ke supplier', 'all', 'purchases',
  '<p>✏️ <b>Mengubah kalimat pesanan:</b> tekan <b>✏️ Atur kalimat</b> (di Rencana pesan atau di jendela Kirim PO). Pakai kode <b>{nama}</b> (nama kontak supplier), <b>{toko}</b>, <b>{daftar}</b> (daftar barang, wajib ada), <b>{no}</b> (nomor PO) dan <b>{tanggal}</b>. Contoh hasilnya langsung terlihat. Tekan <b>Kembalikan bawaan</b> untuk kalimat awal.</p>' +
  '<ol><li>Buka <b>Pembelian & Supplier → Purchase Order</b>.</li>' +
  '<li>Tekan <b>✏️ Ubah</b> pada PO: tambah/hapus barang atau ubah jumlahnya, lalu tekan <b>Simpan perubahan PO ✔</b>.</li>' +
  '<li>Setelah tersimpan, muncul jendela <b>Kirim ke supplier</b> berisi pesanan (tanpa harga). Edit kalau perlu, lalu tekan <b>💬 Kirim ke [nama supplier]</b> atau <b>📋 Salin</b>.</li>' +
  '<li>Untuk mengirim ulang tanpa mengubah, tekan <b>💬 Kirim</b> di daftar PO.</li>' +
  '<li>Saat barang datang, tekan <b>Terima barang</b> dan isi harga sesuai nota.</li></ol>' +
  '<p class="mu">Kalau nomor WA supplier belum diisi, tombol WhatsApp membuka pilihan kontak. Isi nomornya di <b>Supplier & warga → Ubah</b>.</p>'
);
G('tabel-harga', 'Kasir', 'Tabel harga jual & stok ready (termahal ke termurah)', 'all', 'pos',
  '<ol><li>Buka <b>Kasir → 📋 Pricelist</b> → tekan <b>📊 Tabel harga & stok</b>.</li>' +
  '<li>Satu tabel per <b>kategori</b>. <b>Ke samping</b>: ukuran / satuan (karung, kg, liter, rak, butir, pcs, dll). <b>Ke bawah</b>: merk / produk, diurutkan dari <b>termahal ke termurah</b> berdasarkan ukuran terbesarnya. Geser tabel ke samping kalau kolomnya banyak.</li>' +
  '<li>Di bawah setiap harga ada <b>stok ready</b> dalam ukuran itu (misal beras 8 karung = 200 kg). Yang habis bertanda <b>HABIS</b>.</li>' +
  '<li>Saring dengan <b>Kategori</b>, <b>Ukuran / satuan</b>, dan <b>Jenis harga</b> (eceran / grosir / reseller). Centang <b>Hanya yang ready</b> untuk menyembunyikan yang habis.</li>' +
  '<li>Tekan <b>📋 Salin</b>, <b>💬 WhatsApp</b>, atau <b>🖨 Cetak</b> untuk membagikan tabelnya.</li></ol>' +
  '<p class="mu">Karyawan melihat tanda <b>tersedia</b>, bukan jumlah stok.</p>'
);
G('pricelist', 'Kasir', 'Mengirim pricelist ke pelanggan / grup', 'all', 'pos',
  '<ol><li><b>Kasir → 📋 Pricelist</b>.</li>' +
  '<li>Atur <b>judul</b> & baris kedua ({toko} dan {tanggal} terisi otomatis), <b>jenis harga</b> (eceran / grosir / reseller), dan <b>satuan</b> yang ditampilkan.</li>' +
  '<li>Pilih produk <b>per kategori</b> (misal hanya Telur) atau <b>satu per satu</b>.</li>' +
  '<li><b>Tampilkan stok</b>: jumlah stok (owner/manager), tanda tersedia ✅, atau tanpa keterangan. Produk yang habis otomatis diberi <b>❌ HABIS</b>, atau centang <i>Sembunyikan produk yang habis</i>.</li>' +
  '<li>Pratinjau bisa diedit langsung (misal tambah promo), lalu <b>💬 Kirim ke WhatsApp</b> (ke grup/kontak, atau pilih pelanggan), <b>📋 Salin</b>, atau <b>🖨 Cetak</b>.</li></ol>' +
  '<p class="mu">Pengaturan tersimpan di HP/laptop masing-masing, jadi tidak perlu diatur ulang setiap kali. Harga dan stok selalu mengikuti data terbaru.</p>');
G('piutang', 'Kasir', 'Piutang pelanggan & tagihan lewat WhatsApp', 'all', 'pos',
  '<ul><li>Daftar ada di <b>Kasir → Piutang pelanggan</b>.</li><li>Tekan tombol WhatsApp pada pelanggan (atau <b>Tagih utang via WA</b> di menu Pelanggan) untuk mengirim pengingat.</li>' +
  '<li>Saat pelanggan membayar: <b>Terima pembayaran</b>, pilih akun (laci/rekening). Bisa dicicil.</li></ul>');

/* ---------- Barang ---------- */
G('piutang-lama', 'Kasir', 'Mencatat piutang lama (tanpa mengurangi stok)', 'boss', 'pos',
  '<p>Untuk pelanggan yang dulu mengambil barang tapi belum bayar, dan transaksinya belum tercatat di aplikasi.</p>' +
  '<ol><li>Buka <b>Kasir</b>, pilih <b>Pelanggan</b> yang berutang (wajib, supaya bisa ditagih).</li>' +
  '<li>Masukkan barang yang dulu diambil, dengan jumlah & harga saat itu.</li>' +
  '<li>Tekan <b>Bayar</b> → <b>📅 Transaksi tanggal lalu</b> → isi tanggal pengambilan.</li>' +
  '<li><b>Centang</b> "Stok & uangnya sudah termasuk stok awal / saldo awal" → stok dan saldo <b>tidak berubah</b>.</li>' +
  '<li>Tekan <b>Bayar nanti (tempo)</b> (atau isi uang muka jika sudah dibayar sebagian) → Simpan.</li></ol>' +
  '<p>Hasil: muncul di <b>Kasir → Piutang pelanggan</b> dan bisa ditagih lewat WA. Saat dibayar, pakai <b>Terima pembayaran</b> → uang masuk ke laci/rekening.</p>' +
  '<p class="mu">Catatan: penjualannya ikut terhitung omzet di tanggal lama tersebut (memang terjadi penjualan saat itu).</p>');

G('beli', 'Barang', 'Mencatat pembelian dari supplier', 'boss', 'purchases',
  '<p>💡 <b>Cari produk dengan mengetik:</b> ketuk kolom Produk lalu ketik sebagian nama (misal <i>tel b</i> untuk Telur B). Berlaku juga untuk semua pilihan panjang lain (supplier, ubah barang, ambil barang pribadi, dll.).</p>' +
  '<ol><li><b>Pembelian → + Pembelian</b>. Pilih supplier (atau <b>+</b> untuk supplier baru).</li>' +
  '<li>Isi barang, jumlah, satuan (misal karung/rak) dan <b>harga per satuan itu</b>. Ongkir & bongkar muat diisi di <b>Biaya tambahan</b> (masuk ke modal).</li>' +
  '<li>Pembayaran: kosong = utang penuh · isi sebagian = cicil · <b>Lunas sekarang</b>. Pilih <b>Dari akun</b> dan <b>Jatuh tempo</b> sisa.</li>' +
  '<li><b>Barang diterima ✔</b> → stok & modal bertambah. Laporan bisa dikirim ke owner / supplier lewat WA.</li></ol>' +
  '<p class="mu">Barang belum datang? <b>Simpan sebagai PO</b>, lalu tandai diterima saat datang.</p>');
G('draf', 'Barang', 'Simpan sementara saat input pembelian', 'boss', 'purchases',
  '<ul><li>Tekan <b>⏸ Simpan sementara</b> untuk berhenti sejenak (misal melihat stok/harga lama).</li>' +
  '<li>Lanjutkan dari <b>+ Pembelian → Lanjutkan</b> atau kotak <b>📝 Draf</b> di tab Pembelian.</li>' +
  '<li>Isian juga tersimpan otomatis saat mengetik. Draf hanya ada di perangkat tempat mengisi.</li></ul>');
G('foto-nota', 'Barang', 'Input barang dari foto nota', 'all', 'terima',
  '<ol><li>Di formulir Pembelian atau Barang masuk, tekan <b>📷 Baca foto nota</b>.</li>' +
  '<li>Foto nota lurus, dekat, terang (atau <b>Tempel teks</b> dari pesan WA supplier).</li>' +
  '<li>Betulkan teks yang salah baca → <b>Cocokkan ke produk</b> → periksa produk, jumlah, satuan, harga. Baris kuning = pilih produknya sendiri.</li>' +
  '<li><b>Masukkan ke formulir</b>, periksa lagi, lalu simpan.</li></ol>' +
  '<p class="mu">Tulisan cetak terbaca baik; foto layar komputer dan tulisan tangan lebih sering salah. Selalu cek angkanya.</p>');
G('barang-masuk', 'Barang', 'Barang masuk dari HP (karyawan)', 'all', 'terima',
  '<ol><li>Buka <b>Barang masuk</b>. Pilih <b>Dari supplier</b> atau <b>Beli dari warga</b>.</li>' +
  '<li>Pilih supplier/warga, isi jenis barang, jumlah, satuan, harga, dan pembayaran / jatuh tempo.</li>' +
  '<li>Foto nota bila ada, lalu kirim. Laporan bisa diteruskan ke grup WhatsApp.</li></ol>' +
  '<p class="mu">Owner/manager memeriksa di Pembelian (tanda "belum dicek").</p>');
G('utang', 'Barang', 'Utang supplier & pembayarannya', 'boss', 'purchases',
  '<ul><li><b>Pembelian → Utang supplier</b>: daftar tagihan dan jatuh tempo. Dashboard mengingatkan yang mendekati jatuh tempo.</li>' +
  '<li><b>Bayar</b>: isi jumlah (boleh cicil) dan akun asal uang. Laporan pembayaran bisa dikirim ke supplier lewat WA.</li>' +
  '<li><b>Biaya transfer antar bank / admin</b> (misal Rp6.500): saat input pembelian isi kolom <b>Biaya admin / transfer</b> di bagian Pembayaran; saat bayar utang belakangan isi kolom <b>Biaya transfer antar bank</b>. Saldo rekening berkurang jumlah bayar + biaya, tapi utang supplier hanya berkurang jumlah bayar. Biayanya masuk pengeluaran operasional kategori <b>Biaya admin & MDR</b>.</li>' +
  '<li><b>Lupa mengisi biaya transfer di pembayaran yang sudah lewat?</b> Keuangan → <b>− Pengeluaran</b> → Jumlah 6500, Dibayar dari: rekening yang dipakai, Kategori <b>Biaya admin & MDR</b>, Keterangan misal "Biaya transfer bayar [supplier] [no. nota]", lalu ubah <b>Tanggal & jam</b> ke waktu pembayaran → Simpan.</li>' +
  '<li><b>Rekening supplier</b>: di jendela Bayar tampil rekening yang pernah dicatat untuk supplier itu, dengan tombol <b>Salin no.</b> (nomor rekening tersalin tanpa spasi, tinggal tempel di m-banking). Belum ada? Ketik lalu <b>Simpan rekening</b>. Lebih dari satu rekening: <b>Supplier &amp; warga → Ubah</b>, tulis satu rekening per baris.</li>' +
  '<li><b>Bayar sesuai yang laku</b>: di jendela Bayar ada tabel <b>Tagihan sesuai yang sudah laku</b> — per produk: jumlah diterima, sudah laku, sisa di toko, dan nilainya (harga nota termasuk ongkir/diskon). Tekan <b>Bayar sesuai laku</b> untuk mengisi jumlahnya otomatis (nilai laku dikurangi yang sudah dibayar). Kolom <b>Sesuai laku</b> juga ada di daftar Utang supplier.</li>' +
  '<li><b>Angka "Sesuai laku" terlalu kecil?</b> Biasanya karena barang sudah terjual sebelum pembeliannya dicatat (stok sempat minus). Di <b>Utang supplier</b> akan muncul kotak merah <b>⚠️ … produk tercatat masih punya sisa kiriman lebih banyak dari stoknya</b> → tekan <b>Perbaiki sekarang</b>. Stok dan kas tidak berubah; hanya hitungan laku yang disamakan. Mulai versi ini, pembelian yang dicatat setelah barangnya terjual otomatis dihitung benar.</li>' +
  '<li><b>"Sesuai laku" kosong (–)?</b> Pembelian itu <b>data lama</b> yang belum dihubungkan ke stok. Tekan banner <b>🔗 pembelian data lama belum terhubung</b> di Utang supplier → Hubungkan. <b>Barang yang dikemas ulang</b> (misal karung dipecah ke kemasan 5 kg) baru dihitung laku setelah hasil kemasannya terjual; yang masih di rak tampil sebagai "sudah dikemas ulang, belum laku".</li>' +
  '<li><b>Pembelian data lama</b> (dicatat dengan centang "barang sudah termasuk stok awal") awalnya tidak bisa dihitung. Di <b>Utang supplier</b> tekan <b>🔗 Hubungkan ke stok sekarang</b>: sisa stok yang belum punya asal supplier (stok awal / opname) dibagi ke nota data lama, mulai dari nota <b>terbaru</b> (nota lama dianggap laku duluan). Muncul pratinjau per nota sebelum disimpan. Jumlah stok, nilai stok, modal, kas dan utang <b>tidak berubah</b>. Lakukan setelah stok disamakan lewat stock opname. Salah? <b>Bayar → Lepas hubungan</b> per nota.</li>' +
  '<li>"Sudah laku" dihitung dari kiriman paling lama lebih dulu dan mencakup barang yang keluar karena dikemas ulang atau rusak/hilang.</li>' +
  '<li>Utang lama sebelum pakai aplikasi: buat pembelian dengan <b>📅 tanggal lama</b> dan centang <b>"Barang ini sudah termasuk stok yang saya input"</b>.</li></ul>');
G('laku-stok', 'Barang', 'Produk paling laku, stok tersedia & batas minimum', 'all', 'inventory',
  '<p>Buka <b>Persediaan → 🔥 Laku & stok</b>.</p>' +
  '<ol><li><b>Rekap penjualan</b>: berapa hari ke belakang yang dihitung (3, 7, 14, 30, atau ketik sendiri).</li>' +
  '<li><b>Stok minimum untuk</b>: berapa hari ke depan stok harus cukup (misal <b>2</b>). Minimum = rata-rata terjual per hari × jumlah hari itu, dibulatkan ke atas.</li>' +
  '<li>Tabel diurutkan dari yang <b>paling laku</b> (omzet), atau pilih <b>Paling sering dibeli</b> (jumlah nota). Kolom: terjual, rata-rata per hari, <b>stok tersedia</b>, <b>minimum</b>, dan status (aman / <b>kurang …</b>) beserta perkiraan stok cukup berapa hari.</li>' +
  '<li><b>Tampilkan → Hanya di bawah minimum</b> untuk melihat yang perlu segera dipesan.</li>' +
  '<li><b>📋 Salin</b> / <b>💬 Kirim ke WhatsApp</b>: daftar produk, stok, minimum, dan kekurangannya (tanpa harga & modal).</li></ol>' +
  '<p class="mu">Untuk memesan ke supplier dengan saran jumlah dalam karung/dus, pakai <b>Pembelian → 📋 Rencana pesan</b>.</p>');
G('laba-harian', 'Uang', 'Laporan laba bersih harian (dilihat setiap pagi)', 'boss', 'reports',
  '<p>Buka <b>Laporan → 💰 Laba bersih</b>, atau ketuk kartu <b>Laba bersih kemarin</b> di Dashboard. Setiap pagi, setelah shift malam tutup dan sebelum shift pagi dibuka, kartu itu tampil hijau bertuliskan <b>🌅 Laporan pagi · semua shift sudah tutup</b>.</p>' +
  '<p>Bawaannya menampilkan <b>Kemarin</b>. Periode bisa diganti (hari ini, 7 hari, bulan ini, rentang tanggal).</p>' +
  '<ol><li><b>A. Dari penjualan sampai laba bersih</b>: omzet − modal barang terjual = <b>laba kotor</b>, lalu dikurangi biaya operasional (per kategori), komisi, barang rusak/hilang/kedaluwarsa/selisih opname, dikurangi <b>uang kasir kurang</b> (dihitung per shift: buka/tutup laci & terima setoran), ditambah pemasukan lain = <b>💰 LABA BERSIH</b>. Di bawahnya, kotak <b>Tidak dihitung laba</b>: <b>uang kasir lebih</b> (dicatat, tidak menambah laba) dan koreksi saldo rekening/kas.</li>' +
  '<li><b>B. Diambil untuk keperluan pribadi</b>: uang (dari kas owner, laci, atau rekening) dan barang toko (harga modal). <b>Tidak mengurangi laba bersih</b>. Di bawahnya: laba bersih − ambil pribadi = <b>sisa laba yang tetap di usaha</b>.</li>' +
  '<li><b>C. Memengaruhi uang, tapi bukan laba</b>: stok, piutang pelanggan, utang supplier, uang muka, pinjaman, dan total uang. Menjelaskan kenapa uang di laci/rekening tidak sama dengan laba. <b>Koreksi saldo rekening/kas</b> (hasil mencocokkan saldo dengan mutasi) juga tampil di sini dan <b>tidak dihitung laba</b>.</li>' +
  '<li><b>D. Laba bersih ditotal</b>: tabel per hari (7 hari terakhir, atau setiap hari dalam periode) dengan baris TOTAL, plus total bulan ini.</li></ol>' +
  '<p>Tombol <b>📋 Salin ringkasan</b> / <b>💬 Kirim ke WhatsApp</b> untuk mengirim ringkasannya. Kalau masih ada shift terbuka, muncul peringatan bahwa angka bisa berubah. Transaksi setelah jam 00.00 masuk ke hari berikutnya.</p>');
G('stok-kasir', 'Kasir', 'Jumlah stok di layar kasir (karyawan)', 'all', 'pos',
  '<p>Di layar <b>Kasir</b>, setiap produk menampilkan <b>jumlah stok</b> di aplikasi (misal <i>Stok: 3 karung 10 kg</i>), atau <b>Habis</b> kalau sudah 0. Karyawan juga melihatnya.</p>' +
  '<p>Owner bisa memilih karyawan <b>hanya melihat status</b> (Tersedia / Hampir habis / Habis): <b>Pengaturan → Toko → Kasir → Stok di layar kasir untuk karyawan</b>. Pilihan ini berguna saat stock opname supaya karyawan menghitung fisik, bukan menyalin angka aplikasi.</p>');
G('kartu-stok', 'Barang', 'Stok di aplikasi beda dengan di toko: melacak dengan kartu stok', 'all', 'inventory',
  '<ol><li>Buka <b>Persediaan → Stok</b>, lalu <b>ketuk nama produknya</b> (misal Lahap 25 kg). Atau <b>Persediaan → Riwayat pergerakan</b> → pilih produknya.</li>' +
  '<li>Muncul <b>📇 Kartu stok</b>: stok awal periode, total masuk, total keluar per jenis (penjualan, rusak, kemas ulang, opname, dll.), dan stok di aplikasi sekarang.</li>' +
  '<li>Di tabel, kolom <b>Sisa stok</b> menunjukkan stok setelah setiap transaksi. Pilih periode <b>Semua waktu</b> kalau perlu dari awal.</li>' +
  '<li>Cari <b>kapan terakhir angkanya masih cocok</b> dengan kondisi di toko (misal saat kiriman terakhir datang). Periksa transaksi sesudahnya.</li></ol>' +
  '<p><b>Penyebab yang paling sering</b> (stok di aplikasi lebih banyak dari di toko):</p><ul>' +
  '<li><b>Dijual dengan produk/ukuran lain</b>: misal Lahap 25 kg terjual tapi kasir memilih Lahap 5 kg atau merk lain. Cek kartu stok produk yang mirip: biasanya produk itu jadi <b>minus</b>.</li>' +
  '<li><b>Satuan salah</b>: terjual 1 karung tapi tercatat 1 kg / 1 liter.</li>' +
  '<li><b>Kemas ulang</b> (karung dipecah jadi kemasan kecil) atau barang rusak/diambil yang tidak dicatat.</li>' +
  '<li><b>Pembelian tercatat dobel</b> atau jumlahnya salah (cek baris <b>Pembelian</b> di kartu stok).</li></ul>' +
  '<p>Setelah ketemu: perbaiki notanya (Kasir → Riwayat → ✏️ Ubah barang) atau pembeliannya (✏️ Ubah barang & jumlah). Kalau penyebabnya tidak ketemu, samakan dengan <b>Stock opname</b> dan isi keterangan.</p>');
G('rusak', 'Barang', 'Telur pecah, barang rusak/hilang & stock opname', 'all', 'inventory',
  '<p>📝 <b>Catatan stock opname:</b> setiap produk punya kolom <b>Keterangan</b> untuk alasan selisih (misal: pecah 3, salah hitung kemarin). Catatan umum di bawah tabel berlaku untuk semua. Riwayatnya ada di <b>Persediaan → Riwayat pergerakan</b>, pilih jenis <b>Stock opname</b>: tampil catatan, stok sebelum → sesudah, siapa yang mengisi, dan nilai selisihnya.</p>' +
  '<ul><li><b>Persediaan → Lapor rusak / hilang</b>: pilih barang, jumlah (telur pecah bisa per butir), dan alasannya. Stok berkurang dengan catatan sumbernya.</li>' +
  '<li><b>Stock opname</b>: hitung fisik barang, isi jumlahnya. Selisih dicatat otomatis tanpa mengubah data penjualan atau saldo. Kekurangan barang masuk laporan Laba rugi sebagai barang hilang/susut.</li>' +
  '<li><b>Menyamakan stok tanpa pengaruh keuangan</b> (masa penyesuaian data): di Stock opname centang <b>Penyesuaian data awal</b> sebelum menyimpan. Kas, rekening, utang, laporan penjualan, dan laba rugi tidak berubah; hanya stok (dan nilai persediaan) yang disamakan. Khusus owner/manager.</li>' +
  '<li>Riwayat semua perubahan stok ada di <b>Persediaan → Riwayat pergerakan</b>.</li></ul>' +
  '<h4>📷 Foto bukti (mencegah kecurangan)</h4><ul><li>Karyawan melapor dari <b>Kasir → ⚠️ Lapor rusak</b>. Untuk jenis <b>Rusak / pecah</b> dan <b>Kedaluwarsa</b>, <b>foto wajib</b>: tekan <b>📷 Ambil / pilih foto</b>, foto barangnya (sebelum dibuang), lalu Simpan. Tanpa foto, laporan tidak bisa disimpan.</li>' +
  '<li>Untuk <b>Hilang</b> foto tidak wajib (barangnya memang tidak ada), tapi keterangan tetap wajib.</li>' +
  '<li>Owner/manager melihat fotonya di <b>Dashboard</b> (peringatan barang rusak hari ini, ikon 📷) dan di <b>Persediaan → Riwayat pergerakan</b> (tautan <b>📷 foto</b>), lengkap dengan jam dan nama karyawan yang melapor.</li>' +
  '<li>Laporan lama atau yang dicatat owner tanpa foto ditandai <b>tanpa foto</b>.</li>' +
  '<li>Tips: foto barang bersama tempatnya (rak/karung) agar jelas jumlahnya, misal telur pecah dijejer di atas tray.</li></ul>');
G('keuangan-keluarga', 'Uang', 'Sambungan ke aplikasi Keuangan Keluarga', 'boss', 'settings',
  '<p>Barang dan uang yang diambil owner dari toko otomatis tercatat di aplikasi <b>Keuangan Keluarga</b>.</p>' +
  '<h4>Cara mencatatnya di keuangan keluarga</h4><ul>' +
  '<li><b>Barang toko</b> (misal beras untuk rumah): masuk sebagai <b>pemasukan</b> lalu <b>pengeluaran</b> dengan nilai sama (harga modal). Saldo dompet keluarga tidak berubah, tapi konsumsinya tercatat.</li>' +
  '<li><b>Uang, langsung dipakai belanja</b>: sama, pemasukan lalu pengeluaran (kategori bisa dipilih).</li>' +
  '<li><b>Uang, jadi kas keluarga</b> (belum dipakai): pemasukan saja, masuk ke dompet pilihan atau <b>Belum dibagi</b>.</li></ul>' +
  '<p>Pilihan <b>kas keluarga / langsung dipakai belanja</b> muncul saat mencatat <b>Ambil uang pribadi (prive)</b>, baik oleh owner maupun kasir (pengeluaran laci → 👤 Kebutuhan pribadi owner).</p>' +
  '<h4>Memilih kategori & dompet setiap kali</h4><ul>' +
  '<li><b>Ambil barang pribadi</b>: tiap barang punya kolom <b>🏠 Kategori keluarga</b> sendiri (misal telur → Bahan Makanan, buku → Pendidikan), dan ada pilihan <b>Dompet</b> untuk pengambilan itu. Kategori terakhir yang dipakai sebuah produk otomatis jadi bawaan berikutnya.</li>' +
  '<li><b>Ambil uang pribadi</b>: pilih dompet; kalau <b>langsung dipakai belanja</b>, pilih juga kategorinya.</li>' +
  '<li>Pilihan di <b>Pengaturan → 🏠 Keuangan keluarga</b> hanya bawaan awal. Kalau dompet/kategori di keuangan keluarga berubah, tekan <b>Hubungkan ulang</b> di sana.</li></ul>' +
  '<h4>Menghubungkan (sekali saja)</h4><ol>' +
  '<li>Di hosting aplikasi keuangan keluarga (Vercel → Settings → Environment Variables, atau Render → Environment) tambahkan <b>TOKO_KEY</b> berisi kunci acak minimal 16 karakter, lalu deploy ulang.</li>' +
  '<li>Di HP owner buka <b>Pengaturan → 🏠 Keuangan keluarga</b>. Isi alamat aplikasi keuangan keluarga dan kunci yang sama, tekan <b>Hubungkan</b>.</li>' +
  '<li>Pilih kategori pemasukan, dompet, kategori pengeluaran, dan tanggal mulai, lalu tekan <b>Simpan & aktifkan</b>.</li></ol>' +
  '<h4>Perlu diketahui</h4><ul>' +
  '<li>Alamat & kunci hanya disimpan di HP owner. Kasir tidak bisa melihatnya.</li>' +
  '<li>Pengiriman berjalan saat aplikasi toko dibuka di HP owner (dan tiap 5 menit). Pengambilan yang dicatat kasir ikut terkirim saat HP owner online.</li>' +
  '<li>Tidak akan tercatat dua kali. Pengambilan uang yang dibatalkan setelah terkirim ikut terhapus di keuangan keluarga.</li>' +
  '<li>Status, jumlah yang menunggu, dan tombol <b>Kirim sekarang</b> ada di halaman pengaturan yang sama.</li></ul>');
G('prive-barang', 'Uang', 'Owner mengambil barang toko untuk keperluan pribadi', 'boss', 'finance',
  '<p>Contoh: owner mengambil 2 rak telur dan 1 karung beras untuk di rumah.</p>' +
  '<ol><li>Buka <b>Keuangan → Ringkasan</b>, tekan <b>👤 Ambil barang pribadi</b>. (Bisa juga dari <b>Persediaan → ± Sesuaikan / rusak / hilang</b>, jenis <b>👤 Diambil pribadi owner</b>.)</li>' +
  '<li>Pilih produk, satuan, dan jumlah. Untuk barang lain tekan <b>+ Barang</b> (bisa banyak barang sekaligus). Nilai tiap barang dan totalnya tampil otomatis dengan <b>harga modal</b>.</li>' +
  '<li>Isi keterangan (misal "untuk rumah"), lalu <b>Simpan</b>.</li></ol>' +
  '<table><tr><th>Yang terjadi</th><th></th></tr><tr><td>Stok</td><td>berkurang</td></tr><tr><td>Uang kas / rekening</td><td>tidak berubah</td></tr>' +
  '<tr><td>Omzet & laba</td><td><b>tidak berubah</b> (bukan penjualan, bukan kerugian)</td></tr><tr><td>Modal berputar</td><td>berkurang sebesar harga modal barang</td></tr>' +
  '<tr><td>Tutup bulan</td><td>masuk bagian <b>3. Uang pribadi owner</b> sebagai "Diambil pribadi: barang", dijumlahkan dengan ambil pribadi uang</td></tr></table>' +
  '<ul><li><b>Jangan</b> mencatatnya sebagai penjualan di Kasir (omzet jadi palsu dan uang laci tidak cocok), dan <b>jangan</b> sebagai rusak/hilang (laba jadi terpotong padahal barangnya dipakai owner).</li>' +
  '<li>Sama seperti ambil pribadi uang: aman selama total yang diambil tidak melebihi laba bersih bulan itu.</li>' +
  '<li>Riwayatnya ada di <b>Persediaan → Riwayat pergerakan</b> (jenis "Diambil pribadi owner").</li>' +
  '<li><b>Siapa yang bisa:</b> owner/manager (Keuangan → 👤 Ambil barang pribadi), dan <b>kasir</b> lewat tombol <b>👤 Diambil owner</b> di layar Kasir (di atas keranjang). Kasir mengisi barang, jumlah, dan <b>Diambil oleh</b>. Kasir tidak melihat nilai modalnya.</li>' +
  '<li><b>Laporan harian:</b> barang yang diambil selama shift otomatis tercantum di <b>laporan tutup kasir</b> (bagian 👤 Barang diambil owner) yang dikirim ke grup. Tidak memengaruhi uang laci.</li></ul>' +
  '<h4>Contoh: mengambil beberapa barang sekaligus</h4><ol><li><b>👤 Ambil barang pribadi</b> → baris 1: <b>Telur Besar</b>, satuan <b>rak</b>, jumlah <b>2</b>.</li>' +
  '<li>Tekan <b>+ Barang</b> → baris 2: <b>Beras</b>, satuan <b>karung</b>, jumlah <b>1</b>. Tambah baris lain bila perlu; baris yang salah hapus dengan <b>✕</b>.</li>' +
  '<li>Periksa <b>Total nilai (harga modal)</b>, isi keterangan, lalu <b>Simpan</b>. Semua barang tersimpan dalam satu kali simpan.</li></ol>');
G('kasbon-barang', 'Karyawan & toko', 'Kasbon dalam bentuk barang (karyawan mengambil produk)', 'boss', 'kasbon',
  '<p>Contoh: karyawan mengambil 2 rak telur dan 1 karung beras untuk di rumah, dibayar dengan potong gaji.</p>' +
  '<ol><li>Buka <b>Kasbon</b>, tekan <b>📦 Kasbon barang</b> (khusus owner/manager).</li>' +
  '<li>Pilih <b>karyawan</b> dan <b>dihitung dengan</b>: <b>Harga jual biasa</b> atau <b>Harga modal</b> (tanpa untung, sebagai keringanan untuk karyawan).</li>' +
  '<li>Pilih barang, satuan, dan jumlah. Tekan <b>+ Barang</b> untuk barang lain. Total kasbon tampil di bawah.</li>' +
  '<li>Tekan <b>Simpan kasbon barang</b>, lalu <b>💬 Kabari</b> karyawannya lewat WhatsApp.</li></ol>' +
  '<table><tr><th>Yang terjadi</th><th>Keterangan</th></tr>' +
  '<tr><td>Stok berkurang</td><td>Lewat nota penjualan atas nama "Karyawan: nama", saluran <b>Kasbon karyawan</b></td></tr>' +
  '<tr><td>Kasbon tercatat</td><td>Status dibayar, keterangan "Barang: …", dikirim ke aplikasi absensi untuk <b>memotong gaji</b></td></tr>' +
  '<tr><td>Uang</td><td><b>Tidak ada uang keluar/masuk.</b> Tercatat masuk lalu keluar di Kas Owner pada saat yang sama (saldo tetap). Laci kasir tidak tersentuh.</td></tr>' +
  '<tr><td>Laporan</td><td>Omzet & laba penjualan barang tercatat; nilainya juga masuk <b>Gaji</b> (uang muka gaji). Saat bayar gaji akhir bulan, bayar hanya <b>sisa gaji</b> dari absensi.</td></tr></table>' +
  '<p><b>Sinkron dengan kasbon uang:</b> kasbon barang dan kasbon uang masuk ke daftar yang sama (ditandai 📦 barang / 💵 uang), dijumlahkan di batas kasbon bulanan dan di <b>Rekap bulan ini</b>, dan sama-sama dikirim ke aplikasi absensi untuk memotong gaji. Selama aplikasi owner terbuka (halaman apa pun) dan sudah tersambung ke absensi, kasbon yang belum terkirim dikirim otomatis dalam 1 menit, jadi <b>gaji langsung terpotong saat barang diambil</b>. Status pengiriman terlihat di kolom <b>Absensi</b> (✔ terkirim / belum).</p>' +
  '<ul><li><b>Jangan</b> mencatatnya di Kasir sebagai penjualan biasa lalu ditambah kasbon uang, karena kasbon dan uang laci akan dobel.</li>' +
  '<li>Kalau terlanjur dicatat sebagai penjualan biasa di kasir (uang belum dibayar): batalkan nota itu, lalu catat ulang lewat <b>📦 Kasbon barang</b>.</li>' +
  '<li><b>Siapa yang bisa:</b> hanya owner dan manager. Karyawan tidak bisa mencatat kasbon barang sendiri: karyawan minta izin (lisan / WhatsApp), lalu owner/manager mencatatnya di <b>Kasbon → 📦 Kasbon barang</b> (bisa dari HP di mana saja). Kasbon <b>uang</b> tetap bisa diajukan karyawan sendiri di menu Kasbon.</li></ul>');
G('setor-tunai', 'Uang', 'Setor tunai ke rekening (ATM / teller) dan laporannya', 'boss', 'finance',
  '<p>Uang tunai (misal setoran kasir yang dipegang di <b>Kas Owner</b>) disetor ke rekening toko lewat ATM setor tunai atau teller bank.</p>' +
  '<ol><li>Buka <b>Keuangan → Ringkasan</b>, tekan <b>🏧 Setor tunai ke rekening</b>.</li>' +
  '<li><b>Uang tunai dari</b>: biasanya <b>Kas Owner</b> (atau Laci Kasir kalau langsung dari laci).</li>' +
  '<li><b>Ke rekening</b>: misal <b>BRI Toko</b>. Isi <b>jumlah disetor</b>, <b>biaya admin</b> kalau ada, dan keterangan (misal "ATM BRI Pasar").</li>' +
  '<li>Tekan <b>Simpan</b>. Langsung muncul <b>🏧 Laporan setor tunai</b>: dari akun mana, ke rekening mana, jumlah, biaya admin, dan saldo kedua akun sekarang.</li>' +
  '<li>Tekan <b>📤 Kirim ke WhatsApp</b> (pilih grup) atau <b>📋 Salin</b>. Kirim juga <b>foto struk ATM / slip setoran</b> di grup sebagai bukti.</li></ol>' +
  '<ul><li>Setor tunai <b>bukan omzet dan bukan biaya</b>: uang hanya pindah dari tunai ke rekening. Biaya admin dicatat sebagai biaya (Biaya admin &amp; MDR).</li>' +
  '<li>Laporan bisa dibuat ulang: <b>Keuangan → Kas masuk &amp; keluar</b>, cari baris "Setor tunai dari …", tekan <b>📤 Laporan</b>.</li>' +
  '<li>Cocokkan saldo rekening di aplikasi dengan m-banking. Kalau beda, pakai <b>Akun &amp; rekonsiliasi → Cocokkan saldo</b>.</li>' +
  '<li>Salah input? Batalkan di <b>Kas masuk &amp; keluar</b> lalu catat ulang.</li></ul>');
G('info-harga', 'Barang', 'Mengabarkan perubahan harga ke grup WhatsApp', 'boss', 'products',
  '<p><b>Setelah mengubah harga satu produk:</b></p><ol><li>Ubah harga di <b>Barang → Produk</b> → edit produk → Simpan.</li>' +
  '<li>Kalau ada harga jual yang berubah (eceran, grosir, atau reseller), otomatis muncul jendela <b>📢 Harga berubah</b> berisi pesan siap kirim, misal: <i>Telur A rak: Rp44.000 → Rp45.000 ⬆️</i>.</li>' +
  '<li>Centang harga yang mau dikabarkan (misal hanya eceran untuk grup pelanggan, semua untuk grup karyawan). Pesannya bisa diedit langsung.</li>' +
  '<li>Tekan <b>📤 Kirim ke WhatsApp</b>, lalu pilih grupnya. Atau tekan <b>📋 Salin</b> dan tempel di grup.</li></ol>' +
  '<p><b>Mengubah banyak harga sekaligus:</b> ubah semua produknya dulu (tekan <b>Nanti saja</b> di setiap jendela), lalu tekan <b>📢 Info harga</b> di atas halaman Produk. Pilih tanggal (default hari ini), lalu <b>Buat pesan WhatsApp</b>: semua perubahan digabung dalam satu pesan.</p>' +
  '<ul><li>Riwayat perubahan harga tersimpan per produk dan tercatat di <b>Log aktivitas</b>.</li>' +
  '<li>Untuk mengirim daftar harga lengkap (bukan hanya yang berubah), pakai <b>Kasir → Pricelist</b>.</li></ul>');
G('retur-beli', 'Barang', 'Retur barang ke supplier', 'boss', 'purchases',
  '<ol><li>Buka <b>Pembelian</b>, tekan nota pembeliannya, lalu <b>Retur ke supplier</b>.</li>' +
  '<li>Isi jumlah yang diretur di baris barangnya (dalam satuan yang sama dengan saat beli, misal 2 liter = isi 2).</li>' +
  '<li>Pilih ke mana nilai returnya:<ul>' +
  '<li>Kalau nota <b>belum lunas</b>: otomatis memotong sisa utang dulu.</li>' +
  '<li>Kalau supplier <b>mengembalikan uang</b>: pilih akun tempat uangnya masuk (BRI Toko, Laci, Kas Owner).</li>' +
  '<li>Kalau uangnya <b>tidak dikembalikan</b> dan dipotong di pembelian berikutnya: pilih <b>🧾 Tidak dikembalikan: jadi uang muka di supplier</b>.</li></ul></li>' +
  '<li>Isi alasan, lalu <b>Simpan retur</b>.</li></ol>' +
  '<h4>Hasilnya terlihat di mana?</h4><ul><li><b>Daftar pembelian</b>: di bawah total muncul <b>retur −Rp…</b>. Angka total nota tetap (itu nilai yang dibeli).</li>' +
  '<li><b>Detail nota</b>: baris <b>Diretur</b>, <b>Total setelah retur</b>, dan <b>Riwayat retur</b> (barang, jumlah, ke mana nilainya).</li>' +
  '<li><b>Stok</b> berkurang; riwayatnya di <b>Persediaan → Riwayat pergerakan</b> jenis Retur pembelian.</li>' +
  '<li>Uang yang dikembalikan muncul di riwayat akun yang dipilih, jenis <b>Retur pembelian</b>.</li></ul>' +
  '<h4>Salah input produk / jumlah: ✏️ Ubah barang & jumlah</h4><p>Buka nota pembelian → <b>✏️ Ubah barang & jumlah</b>. Ganti produk yang tertukar, ubah jumlahnya, tambah atau hapus baris, isi alasan, lalu <b>Simpan koreksi</b>. Hanya <b>selisihnya</b> yang masuk/keluar stok (barang yang sudah terjual tidak terganggu). Utang ke supplier ikut menyesuaikan total baru; kalau ternyata sudah dibayar lebih, kelebihannya menjadi <b>uang muka</b> di supplier itu. Riwayat koreksinya tampil di nota.</p>' +
  '<h4>Tidak jadi beli / salah input: batalkan pembelian</h4><p>Kalau seluruh nota salah atau tidak jadi, tidak perlu retur. Buka nota → <b>Batalkan pembelian</b> (owner/manager), isi alasan. Stok dari nota itu dikeluarkan lagi, uang yang sudah dibayar kembali ke akun asalnya (dikurangi uang retur yang sudah diterima), utangnya dihapus, dan nota hilang dari daftar. Hanya bisa kalau <b>belum ada barang dari nota itu yang terjual</b>; kalau sudah, pakai retur untuk sisanya.</p>' +
  '<p class="mu">Kalau supplier menukar dengan barang baru, catat retur dulu, lalu catat barang penggantinya sebagai pembelian baru (dibayar dari uang muka supplier kalau nilainya dijadikan uang muka).</p>');
G('koreksi-harga-beli', 'Barang', 'Harga dari supplier berubah setelah barang diterima', 'boss', 'purchases',
  '<p>Contoh: telur sudah diinput Rp43.000/rak, lalu supplier mengabarkan harganya jadi Rp42.000/rak (atau naik).</p>' +
  '<ol><li>Buka <b>Pembelian</b>, tekan nota pembelian yang harganya berubah.</li>' +
  '<li>Tekan <b>✏️ Koreksi harga</b>.</li>' +
  '<li>Isi <b>harga baru per satuan</b> di setiap barang yang berubah. Jumlah barang tidak perlu diubah.</li>' +
  '<li>Periksa ringkasannya: total nota lama → baru, utang ke supplier, perubahan modal stok tersisa, dan modal barang yang sudah terjual.</li>' +
  '<li>Biarkan centang <b>Perbaiki juga modal penjualan yang sudah terjadi</b> supaya laba di laporan ikut benar, lalu <b>Simpan koreksi harga</b>.</li></ol>' +
  '<table><tr><th>Yang berubah</th><th>Yang tidak berubah</th></tr><tr><td>Total nota & utang ke supplier<br>Modal stok yang tersisa dari nota ini<br>Modal produk (rata-rata)<br>Modal & laba penjualan yang memakai barang nota ini</td><td>Jumlah stok<br>Uang yang sudah dibayar (kas/rekening)<br>Omzet & harga jual</td></tr></table>' +
  '<ul><li><b>Sudah lunas lalu harga turun:</b> kelebihan bayar otomatis menjadi <b>uang muka (saldo) di supplier</b>, bisa dipotong di pembelian berikutnya (Bayar → pilih Uang muka) atau dikembalikan supplier.</li>' +
  '<li><b>Sudah lunas lalu harga naik:</b> nota kembali punya sisa utang sebesar kenaikannya; bayar lewat <b>Bayar / cicil</b>.</li>' +
  '<li>Harga awal tetap tersimpan ("awal Rp…") dan setiap koreksi tercatat di <b>Log aktivitas</b>.</li>' +
  '<li>Kalau yang berubah <b>jumlah barangnya</b> (bukan harga), pakai <b>Retur ke supplier</b> atau stock opname, bukan koreksi harga.</li>' +
  '<li>Barang hasil kemas ulang dari nota ini tidak ikut dikoreksi otomatis; bila perlu perbaiki lewat <b>✏️ perbaiki modal</b> di Laporan.</li></ul>');
G('selisih', 'Laporan', 'Memantau selisih kasir & selisih stock opname', 'boss', 'reports',
  '<ol><li>Buka <b>Laporan → ⚖️ Selisih kasir & stok</b> dan atur rentang tanggalnya.</li>' +
  '<li>Kotak di atas: total <b>selisih uang kasir</b>, total <b>selisih stok</b> (nilai modal dari stock opname), dan <b>gabungannya</b>. Minus = toko rugi.</li>' +
  '<li>Tabel per hari membandingkan dalam satu baris: uang kasir (selisih saat <b>buka</b> laci, <b>tutup</b> laci, dan saat setoran <b>diterima</b>) dan stok opname (nilai barang <b>kurang</b> dan <b>lebih</b>).</li>' +
  '<li>Tekan tanggal untuk rincian: shift mana & kasir siapa yang selisih, produk apa yang berubah di opname beserta catatannya.</li>' +
  '<li>Di bawah ada ringkasan <b>per kasir</b> (berapa shift yang selisih dan totalnya) dan <b>per produk</b> (produk yang paling sering kurang).</li>' +
  '<li>Hilangkan centang <b>Tampilkan semua hari</b> untuk melihat hari yang ada selisih saja. <b>📋 Salin</b> / <b>💬 WhatsApp</b> untuk membagikan ringkasannya.</li></ol>' +
  '<p class="mu">Selisih stok di sini hanya dari <b>Stock opname</b> biasa. Penyesuaian data awal, barang rusak/kedaluwarsa, dan kemas ulang tidak dihitung.</p>' +
  '<h4>Opname karena salah input (bukan barang hilang)</h4><p>Misal stok Ketupat Pandan tercatat 99 pcs lebih banyak karena salah ketik saat stok awal/pembelian, lalu disamakan lewat opname. Itu bukan kerugian. Caranya:</p>' +
  '<ol><li>Di tabel <b>Per produk (stock opname)</b>, tekan nama produknya (atau tekan tanggal di tabel per hari).</li>' +
  '<li>Tekan <b>Salah input</b> pada baris opname itu, lalu <b>Tandai</b>.</li></ol>' +
  '<p>Cara lebih cepat: <b>Keuangan → Ringkasan laba → Barang rusak / hilang / susut ›</b> → tekan <b>✏️ Salah input</b> di baris yang salah (berlaku juga untuk catatan rusak/hilang/kedaluwarsa yang ternyata salah ketik).</p>' +
  '<p>Nilainya tidak lagi dihitung sebagai selisih maupun barang hilang di Laba rugi. <b>Stok tetap</b> seperti hasil opname. Daftar yang sudah ditandai ada di kartu <b>✏️ koreksi salah input → Lihat / kembalikan</b> (bisa dibatalkan).</p>' +
  '<p>Untuk koreksi berikutnya, saat Stock opname centang <b>Penyesuaian data awal / koreksi salah input</b> sebelum menyimpan, supaya langsung tidak dihitung untung/rugi.</p>'
);
G('satuan-impor', 'Laporan', 'Memperbaiki satuan penjualan data lama yang salah (liter tercatat karung)', 'boss', 'reports',
  '<p>Gejala: di <b>Laporan → Rekap penjualan</b> sebuah beras karung terlihat "7 karung" tapi omzetnya hanya Rp94.500. Artinya baris <b>liter</b> dari impor penjualan lama tercatat dengan satuan <b>karung</b>. Omzet dan laba sudah benar, hanya jumlah/satuannya yang salah.</p>' +
  '<ol><li>Buka <b>Laporan → Rekap penjualan</b>, pilih periode <b>Semua</b>, lalu pilih produknya (misal Sushi 25).</li>' +
  '<li>Tekan <b>🔧 Perbaiki satuan data lama</b>.</li>' +
  '<li>Baris dikelompokkan per satuan & harga. Yang harganya jauh di bawah harga satuannya (misal "karung Rp13.500") sudah dicentang otomatis. Penjualan karung yang asli (Rp340.000) tidak dicentang.</li>' +
  '<li>Di kolom <b>Perbaiki menjadi</b>, satuan yang benar sudah ditebak dari harga terdekat (misal karung Rp17.000 → <b>kg</b>, karung Rp13.500 → <b>liter</b>). Cek, ubah bila perlu, lalu <b>Simpan perbaikan</b>. Semua baris diperbaiki sekaligus.</li></ol>' +
  '<h4>Kalau satuannya sudah "liter" tapi tetap dihitung karung</h4><p>Berarti <b>isi satuan produknya</b> salah (1 liter / 1 kg diisi sama dengan 1 karung). Tombol akan menampilkan peringatan merah. Perbaiki dulu di <b>Barang → Produk</b>: 1 kg = 0,04 karung, 1 liter ≈ 0,0333 karung (untuk karung 25 kg). Lalu buka lagi tombolnya: baris yang isinya salah sudah dicentang, biarkan pilihan <b>(hitung ulang isi)</b>, lalu Simpan.</p>' +
  '<p>Yang berubah hanya satuan dan jumlah terjual. <b>Omzet, modal, laba, stok, dan uang tidak berubah</b>. Hanya penjualan data lama (impor) yang bisa diperbaiki di sini.</p>');
G('rekap-ukuran', 'Laporan', 'Rekap penjualan per merk × ukuran (rentang tanggal bebas)', 'boss', 'reports',
  '<ol><li>Buka <b>Laporan → Rekap penjualan</b>.</li>' +
  '<li>Atur rentang tanggal di atas: pilih <b>7 hari, Bulan ini, Bulan lalu</b>, dll., atau isi tanggal <b>dari</b> dan <b>sampai</b> sendiri.</li>' +
  '<li>Di pilihan <b>Tampilan</b>, pilih <b>merk × ukuran</b>.</li>' +
  '<li>Satu tabel per <b>kategori</b>. <b>Ke samping</b>: ukuran yang terjual (karung, kg, liter, rak, butir, …). <b>Ke bawah</b>: merk/produk dari omzet <b>terbesar ke terkecil</b>.</li>' +
  '<li>Setiap sel berisi jumlah terjual dalam ukuran itu dan omzetnya (sudah dikurangi retur). Kolom terakhir = total omzet produk itu.</li>' +
  '<li>Saring per <b>supplier</b> atau <b>kategori</b> kalau perlu. Tekan <b>📋 Salin</b> atau <b>💬 WhatsApp</b> untuk membagikan.</li></ol>'
);
G('riwayat-produk', 'Laporan', 'Riwayat transaksi satu produk beserta modal & labanya', 'boss', 'reports',
  '<ol><li>Buka <b>Laporan → Produk</b> dan pilih periodenya (hari ini, 7 hari, bulan ini, rentang tanggal).</li>' +
  '<li><b>Ketuk nama produk</b>. Muncul <b>Riwayat transaksi</b>: total terjual, omzet, modal (HPP), laba kotor & margin, lalu daftar per nota: tanggal, no. nota & pelanggan, jumlah, harga jual, omzet, <b>modal</b> (termasuk modal per satuan) dan <b>laba</b>. Retur ditandai merah.</li>' +
  '<li>Ketuk <b>no. nota</b> untuk membuka notanya. Kalau modalnya salah, tekan <b>✏️ Perbaiki modal</b>.</li></ol>' +
  '<p class="mu">Karyawan bisa melihat jumlah & omzet, tetapi kolom modal dan laba hanya untuk owner/manager.</p>');
G('perbaiki-modal', 'Laporan', 'Memperbaiki modal (HPP) penjualan yang sudah lewat', 'boss', 'reports',
  '<p>Kalau laba suatu hari terlihat salah karena <b>modal produk tercatat salah</b> (misal data lama diimpor dengan modal keliru), modalnya bisa diperbaiki tanpa membatalkan nota.</p>' +
  '<ol><li>Buka <b>Laporan → Rekap penjualan</b>, pilih periode yang mencakup tanggalnya (misal 7 hari terakhir atau pilih tanggal).</li>' +
  '<li>Di baris tanggal itu tekan <b>📋 rincian per produk</b>.</li>' +
  '<li>Di produk yang modalnya salah, tekan <b>✏️ perbaiki modal</b>.</li>' +
  '<li>Isi <b>modal yang benar</b> dan pilih satuannya (misal Rp42.000 per rak). Aplikasi menunjukkan total modal lama → baru dan berapa laba naik/turun.</li>' +
  '<li>Tekan <b>Simpan perbaikan</b>. Semua penjualan produk itu pada tanggal tersebut ikut diperbaiki.</li></ol>' +
  '<p><b>Cara lain:</b> <b>Laporan → Produk</b>, pilih periode/tanggal di atas, lalu tekan <b>✏️ perbaiki modal</b> di bawah nama produk. Semua penjualan produk itu dalam periode yang dipilih ikut diperbaiki.</p>' +
  '<ul><li><b>Yang berubah:</b> modal (HPP) dan laba di semua laporan (Rekap, Produk, Laba rugi, Tutup bulan).</li>' +
  '<li><b>Yang tidak berubah:</b> omzet, harga jual, stok, uang laci/rekening, piutang, dan modal produk saat ini.</li>' +
  '<li>Kalau modal produknya sendiri juga salah untuk penjualan berikutnya, perbaiki juga di <b>Barang → Produk</b> (kolom modal).</li>' +
  '<li>Setiap perbaikan tercatat di <b>Log aktivitas</b> (siapa, kapan, modal lama → baru). Khusus owner/manager.</li></ul>');
G('susut', 'Barang', 'Telur pecah & susut: lihat di mana, dampaknya ke laporan', 'boss', 'reports',
  '<p>Ada <b>dua jenis</b> pencatatan barang berkurang, dan dampaknya ke laporan berbeda:</p>' +
  '<div class="tw"><table><tr><th></th><th>A. Susut saat kemas ulang / sortir</th><th>B. Lapor rusak / hilang</th></tr>' +
  '<tr><td><b>Contoh</b></td><td>Sortir 300 butir, hasil 297 → 3 butir pecah</td><td>Telur pecah di rak, jatuh saat melayani, kedaluwarsa, hilang</td></tr>' +
  '<tr><td><b>Dicatat lewat</b></td><td>Menu Kemas (otomatis = bahan − hasil)</td><td>Kasir → <b>⚠️ Lapor rusak/hilang</b>, atau Persediaan → Stock opname</td></tr>' +
  '<tr><td><b>Lihat jumlahnya</b></td><td><b>Kemas ulang / sortir</b>: kotak <b>Susut bulan ini</b> + kolom <b>Susut</b> dan <b>Nilai susut</b> di riwayat</td><td><b>Persediaan → Riwayat pergerakan</b> (jenis rusak/hilang/kedaluwarsa/opname)</td></tr>' +
  '<tr><td><b>Dampak ke laba rugi</b></td><td>Nilainya <b>dibebankan ke harga modal (HPP)</b> hasil sortir. Contoh: 300 butir × Rp1.450 = Rp435.000 dibagi 297 butir → modal Rp1.465/butir. Kerugiannya terbaca di <b>Laba kotor</b> saat telur terjual.</td><td>Masuk baris <b>Barang rusak / kedaluwarsa / selisih opname</b> di Laporan → Laba rugi dan 📅 Tutup bulan — <b>mengurangi laba bersih</b> di periode dicatat.</td></tr>' +
  '<tr><td><b>Kas/rekening</b></td><td colspan="2">Tidak berubah — uangnya sudah keluar saat membeli. Yang turun adalah <b>nilai stok</b> dan <b>laba</b>.</td></tr></table></div>' +
  '<p><b>Di Laporan → Laba rugi</b> ada catatan ℹ️ <i>Susut kemas ulang/sortir periode ini Rp… — sudah termasuk di HPP</i>, supaya terlihat berapa rupiah yang hilang karena pecah walau tidak dikurangkan dua kali.</p>' +
  '<p><b>Mana yang dipakai?</b></p><ul><li>Pecah <b>saat proses sortir/kemas</b> → biarkan jadi susut di menu Kemas (tidak perlu lapor terpisah).</li>' +
  '<li>Pecah/rusak <b>setelah</b> di rak toko atau saat melayani → <b>⚠️ Lapor rusak/hilang</b>, supaya stok cocok dan kerugiannya tercatat di laba rugi.</li>' +
  '<li>Jangan dicatat dua kali untuk telur yang sama.</li></ul>' +
  '<p class="mu">Pantau persentase susut di riwayat kemas (misal 1%). Kalau sering jauh di atas biasanya, periksa cara penanganan, kualitas telur dari supplier, atau ketelitian timbang.</p>');
G('umur', 'Barang', 'Umur stok: barang terlalu lama', 'boss', 'inventory',
  '<p>Aplikasi menghitung berapa hari setiap kiriman barang sudah ada di toko, sejak dicatat di <b>Pembelian</b> / <b>Barang masuk</b> (atau stok awal).</p><ul>' +
  '<li><b>Atur umur ideal</b>: Persediaan → <b>Umur stok</b> → <i>Umur ideal per kategori</i> (misal Telur 14 hari, Beras 60 hari). Produk tertentu bisa berbeda: isi <b>Umur ideal stok (hari)</b> di formulir produk.</li>' +
  '<li><b>⛔ Lewat umur</b>: ada stok yang lebih lama dari umur ideal. Cek kualitasnya, jual lebih dulu, beri potongan harga bila perlu. Modal yang tertahan ikut ditampilkan.</li>' +
  '<li><b>⚠ Mendekati</b>: umur sudah 75% dari ideal. Letakkan di depan / tawarkan lebih dulu.</li>' +
  '<li><b>🐢 Lambat</b>: dengan kecepatan jual 30 hari terakhir, stok baru habis setelah lewat umur ideal. Kurangi jumlah pembelian berikutnya.</li>' +
  '<li>Ketuk nama produk untuk melihat umur tiap kiriman. Barang lama yang sudah rusak/habis dicatat lewat Lapor rusak atau Stock opname.</li></ul>' +
  '<p class="mu">Peringatan juga muncul di dashboard dan angka merah di menu Persediaan.</p>');
G('rencana-pesan', 'Barang', 'Rencana pesan ke supplier (berdasarkan penjualan)', 'boss', 'purchases',
  '<p>Menghitung berapa yang perlu dipesan dari <b>penjualan beberapa hari terakhir dikurangi stok</b>.</p>' +
  '<p><b>Satuan pesan</b> otomatis memakai satuan beli produk (atau satuan pembelian terakhir dari supplier itu, atau satuan terbesar seperti karung/dus). Bisa diganti per produk lewat pilihan satuan di sebelah kolom Pesan; saran jumlah ikut dihitung ulang. Bisa juga diatur di data produk: <b>Satuan default pembelian</b>.</p>' +
  '<ol><li>Buka <b>Pembelian → 📋 Rencana pesan</b>.</li>' +
  '<li>Pilih <b>Supplier</b>. Muncul produk yang biasa dipesan dari supplier itu, yang paling sering di atas. Centang <b>Tampilkan juga produk lain</b> kalau ingin menambah produk yang belum pernah dipesan dari supplier itu.</li>' +
  '<li>Atur <b>Rekap penjualan</b>: ketik jumlah hari, atau tekan 3 / 7 / 14 / 30.</li>' +
  '<li>Lihat kolomnya: <b>Terjual</b> (dan rata-rata per hari), <b>Stok sekarang</b>, <b>Sudah di-PO</b> (pesanan yang belum datang), dan <b>Kurang</b> = terjual − stok − sudah di-PO.</li>' +
  '<li>Kolom <b>Pesan</b> terisi saran dalam satuan beli (misal rak/karung), dibulatkan ke atas. Ubah sesuai kebutuhan. Isi 0 kalau tidak dipesan.</li>' +
  '<li>Lalu pilih: <b>💬 Kirim ke supplier</b> (teks pesanan ke WhatsApp), <b>📋 Salin pesanan</b>, atau <b>Buat Purchase Order</b> (harga dikosongkan karena bisa berubah, lalu Simpan sebagai PO). Pesan WA ke supplier juga tidak mencantumkan harga. Saat barang datang: Purchase Order → <b>Terima barang</b>.</li></ol>' +
  '<p class="mu">Penjualan dihitung dari semua nota yang tidak dibatalkan, termasuk penjualan satuan kecil (kg, liter, butir) dari produk yang sama. "Stok cukup ±X hari" = stok sekarang ÷ rata-rata terjual per hari.</p>');
G('kiriman-po', 'Barang', 'Tutorial: kiriman pre-order datang (contoh Bu Riry)', 'boss', 'purchases',
  '<p>Contoh: Anda sudah membayar di muka ke Bu Riry untuk 288 rak @Rp42.000 dan 200 rak @Rp40.000. Hari ini datang <b>100 rak</b>.</p>' +
  '<ol><li>Buka <b>Pembelian</b>, tekan <b>+ Pembelian</b>.</li>' +
  '<li><b>Supplier</b>: pilih <b>Bu Riry</b>. Karena Bu Riry punya uang muka, <b>Dari akun</b> otomatis berubah menjadi <b>💰 Potong uang muka supplier</b>.</li>' +
  '<li>Pilih <b>produk telur</b>, satuan <b>rak</b>, isi jumlah <b>100</b>. <b>Harga/satuan terisi otomatis</b> sesuai pesanan (Rp42.000 untuk tahap pertama). Di bawah harga tampil info <i>📦 Pre-order: sisa … rak @Rp42.000</i>.</li>' +
  '<li>Kalau jumlahnya melewati sisa tahap harga pertama (misal sisa 88 rak @42.000 tapi datang 100), muncul saran memecah jadi 2 baris: 88 rak @42.000 dan 12 rak @40.000. Tekan <b>+ Barang</b> untuk baris kedua.</li>' +
  '<li>Periksa <b>Dibayar sekarang</b>: otomatis terisi sebesar total (selama sisa uang muka cukup).</li>' +
  '<li>Tekan <b>Barang diterima ✔</b>, lalu kirim <b>💬 Laporan WA</b> bila perlu.</li></ol>' +
  '<table><tr><th>Hasilnya</th><th></th></tr><tr><td>Stok telur</td><td>bertambah 100 rak</td></tr><tr><td>Uang muka di Bu Riry</td><td>berkurang Rp4.200.000</td></tr><tr><td>Progres pesanan</td><td>bertambah, misal 200/288 rak</td></tr><tr><td>Kas / rekening</td><td><b>tidak berkurang</b> (sudah dibayar di muka)</td></tr><tr><td>Utang supplier</td><td>tidak bertambah</td></tr></table>' +
  '<h4>Kalau ada masalah</h4><ul><li><b>Sisa uang muka kurang</b> dari total kiriman: yang kurang otomatis menjadi utang tempo biasa. Bayar lagi uang muka atau bayar utangnya lewat <b>Bayar / cicil</b>.</li>' +
  '<li><b>Terlanjur tersimpan sebagai tempo/utang</b> (misal diinput karyawan lewat Barang masuk): buka <b>Pembelian → Utang supplier</b> → kartu uang muka menampilkan <b>⚠️ Utang … belum dipotong</b> → tekan <b>Potong … sekarang</b>.</li>' +
  '<li><b>Tidak mau memotong uang muka</b> untuk kiriman ini (dibayar terpisah): ganti <b>Dari akun</b> ke rekening/kas yang dipakai.</li>' +
  '<li><b>Harga dari supplier ternyata berubah</b> setelah disimpan: buka notanya → <b>✏️ Koreksi harga</b>.</li>' +
  '<li><b>Kiriman tanggal kemarin</b>: isi <b>📅 Tanggal barang diterima</b> di atas formulir.</li></ul>' +
  '<p class="mu">Sisa uang dan sisa rak yang belum dikirim selalu terlihat di kartu <b>💰 Uang muka / pre-order</b> (Pembelian → Utang supplier).</p>');
G('uang-muka', 'Barang', 'Uang muka / pre-order ke supplier', 'boss', 'purchases',
  '<p>Dipakai kalau toko <b>membayar dulu</b>, lalu supplier mengirim barangnya bertahap. Contoh: bayar Rp8.000.000 untuk 500 rak telur, datang 100 rak per kiriman.</p>' +
  '<h4>1. Saat membayar di awal</h4><ol><li>Buka <b>Pembelian → Utang supplier</b>.</li><li>Di kartu <b>💰 Uang muka / pre-order</b>, tekan <b>+ Bayar uang muka</b>.</li><li>Pilih supplier dan akun pembayaran (misal BRI Toko).</li><li>Boleh isi pesanannya: produk, satuan <b>rak</b>, jumlah <b>500</b>, harga <b>16.000</b>. Jumlah uang muka terisi otomatis Rp8.000.000.</li><li>Simpan.</li></ol>' +
  '<p>Saldo rekening berkurang Rp8 juta, tapi <b>bukan biaya</b>. Uangnya tercatat sebagai <b>uang muka di supplier</b>, jadi modal berputar tidak berubah dan laba tidak terpotong.</p>' +
  '<p><b>Uang muka lama</b> (sudah dibayar sebelum dicatat di aplikasi): di <b>Dibayar dari akun</b> pilih <b>⏮ Sudah dibayar sebelumnya</b>. Saldo rekening tidak berkurang, hanya sisa uang Anda di supplier yang tercatat. Kalau harga berbeda per tahap (misal 288 rak @42.000 lalu 200 rak @40.000), catat <b>dua kali</b>, satu per harga. Kiriman dihitung ke tahap yang dicatat lebih dulu. Isi <b>Hitung kiriman mulai tanggal</b> dengan tanggal kiriman pertama yang belum dihitung.</p>' +
  '<h4>2. Setiap kiriman datang</h4><p class="mu">Tutorial lengkap: topik <b>Kiriman pre-order datang</b>.</p><ol><li>Catat di <b>Pembelian</b> seperti biasa, misal 100 rak.</li><li>Di <b>Dari akun</b> otomatis terpilih <b>💰 Potong uang muka supplier</b> (kalau belum, pilih), lalu isi Dibayar sekarang dengan nilai barangnya.</li><li>Simpan. Stok bertambah, uang muka berkurang, dan tidak ada uang keluar dari rekening.</li></ol>' +
  '<p>Kalau barang sudah dicatat tapi belum dipotong, buka utangnya lalu <b>Bayar</b> dan pilih akun <b>Potong uang muka supplier</b>.</p>' +
  '<h4>3. Memantau</h4><ul><li>Kartu uang muka menampilkan <b>sisa uang muka</b> dan <b>datang 100 / 500 rak · sisa 400 rak</b>.</li><li><b>Riwayat</b> menampilkan setiap pembayaran dan potongan.</li><li>Kalau supplier mengembalikan sisa uang, pakai <b>Uang muka dikembalikan</b>. Kalau pesanan sudah tuntas, pakai <b>Tandai pre-order selesai</b>.</li></ul>' +
  '<p class="mu">Kalau harga barang yang datang lebih mahal dari sisa uang muka, kekurangannya menjadi utang supplier biasa.</p>' +
  '<h4>4. Membayar lagi (pesanan / PO berikutnya)</h4><ol><li>Buka <b>Pembelian → Utang supplier</b>, tekan <b>+ Bayar uang muka</b>.</li>' +
  '<li>Pilih supplier yang sama (misal Bu Riry), akun pembayarnya (BRI / Mandiri / Kas Owner), produk, satuan, <b>jumlah dipesan</b>, dan <b>harga per satuan</b> pesanan baru. <b>Hitung kiriman mulai tanggal</b> biarkan hari ini.</li>' +
  '<li>Jumlah uang muka terisi otomatis (jumlah × harga), bisa diubah kalau yang dibayar berbeda. Tekan <b>Simpan</b>.</li></ol>' +
  '<ul><li>Saldo akun berkurang, saldo uang muka di supplier bertambah. Pesanan baru tampil sebagai baris sendiri, misal <i>0/200 rak @41.000</i>.</li>' +
  '<li>Kiriman berikutnya memotong <b>pesanan lama dulu</b> (urut tanggal), baru pesanan baru. Harga di form pembelian ikut urutan itu.</li>' +
  '<li>Sudah transfer tapi lupa dicatat? Pilih <b>⏮ Sudah dibayar sebelumnya</b> di Dibayar dari akun agar saldo rekening tidak terpotong dua kali.</li>' +
  '<li>Kirim bukti transfer ke supplier dan ke grup seperti biasa.</li></ul>' +
  '<h4>Pertanyaan yang sering muncul</h4><ul>' +
  '<li><b>Harga/satuan diisi berapa?</b> Harga tahap pre-order yang sedang berjalan. Harga terisi otomatis kalau uang muka dicatat dengan produk yang sama, dan di bawahnya muncul info "📦 Pre-order: sisa … @…".</li>' +
  '<li><b>Pembelian malah jadi utang tempo?</b> Pembelian disimpan tanpa memotong uang muka. Tidak perlu dihapus: di kartu uang muka muncul <b>⚠️ Utang … belum dipotong</b>, tekan <b>Potong sekarang</b> (atau Bayar → akun Potong uang muka supplier).</li>' +
  '<li><b>Supplier mengirim produk lain / harga berubah?</b> Catat pembelian seperti biasa dengan produk & harga yang benar-benar dikirim, <b>Dari akun: 💰 Potong uang muka</b>. Uang muka berkurang sesuai nilainya. Lalu buka <b>Pembelian → Utang supplier → kartu Uang muka</b>: muncul pemberitahuan nilai pesanan ≠ sisa uang muka → <b>✏️ Sesuaikan pesanan</b> → <b>Sesuaikan otomatis</b> (pesanan terakhir dikurangi senilai produk pengganti) atau ubah jumlah/harga sendiri → isi alasan → Simpan. Bisa juga lewat Riwayat → <b>✏️ Ubah pesanan</b>.</li>' +
  '<li><b>Jumlah rak sudah berkurang, tapi uang belum?</b> Progres rak dihitung dari barang yang datang. Sisa uang baru berkurang setelah pembeliannya dibayar dengan Potong uang muka.</li>' +
  '<li><b>Apakah masuk modal berputar?</b> Ya, sebagai baris "Uang muka di supplier (pre-order)" di Keuangan dan Tutup bulan. Saat barang datang dan dipotong, nilainya pindah dari uang muka ke stok, jadi total modal tetap.</li></ul>');
G('kemas-telur', 'Barang', 'Tutorial: kemas ulang / sortir TELUR', 'all', 'kemas',
  '<p>Dipakai setiap kali telur <b>belum sortir</b> ditimbang lalu dipisah ke ukuran Telur A, B, C, D, E. Boleh dicicil: sortir sebagian hari ini, sisanya besok — catat setiap selesai satu kelompok.</p>' +
  '<p><b>Sebelum mulai</b></p><ul><li>Siapkan hitungan: berapa rak/butir telur belum sortir yang diambil, dan setelah ditimbang berapa butir masuk tiap ukuran.</li>' +
  '<li>Telur pecah/retak saat sortir tidak perlu dicatat terpisah — otomatis jadi <b>susut</b>.</li><li>Ingat: <b>1 rak = 30 butir</b>, ½ rak = 15 butir.</li></ul>' +
  '<p><b>Langkah di aplikasi</b></p><ol>' +
  '<li>Buka menu <b>Kemas</b> (karyawan: menu atas) atau <b>🔄 Kemas ulang / sortir</b> (owner/manager: menu samping, grup Barang).</li>' +
  '<li><b>Bahan (produk curah)</b>: pilih <b>Telur belum sortir</b>. Terlihat stoknya, misal "stok 33 rak".</li>' +
  '<li><b>Bahan dipakai (butir)</b>: jumlah telur yang diambil untuk disortir, dalam <b>butir</b>. Contoh 10 rak → ketik <b>300</b>.</li>' +
  '<li>Baris <b>Produk hasil</b>: pilih <b>Telur A</b>. Kolom <b>Isi</b> otomatis <b>1</b> (1 butir hasil = 1 butir bahan), jangan diubah.</li>' +
  '<li><b>Jumlah hasil</b>: jumlah butir yang masuk ukuran itu. Contoh 2 rak → <b>60</b>. Di bawah kotak muncul "= 2 rak" untuk mengecek.</li>' +
  '<li>Tekan <b>+ Hasil kemasan</b> untuk ukuran berikutnya (Telur B, C, D, E), isi dengan cara yang sama.</li>' +
  '<li>Cek kotak kuning: <b>Isi hasil … dari 300 · Susut …</b>. Susut = telur pecah/rusak. Kalau susutnya besar sekali, berarti ada ukuran yang lupa diisi — periksa lagi.</li>' +
  '<li>Tekan <b>Simpan kemas ulang</b>. Stok telur belum sortir berkurang, stok Telur A–E bertambah. Riwayatnya tampil di tabel di bawah.</li></ol>' +
  '<p><b>Contoh lengkap: 10 rak telur belum sortir (300 butir)</b></p>' +
  '<div class="tw"><table><tr><th>Produk hasil</th><th class="num">Isi</th><th class="num">Jumlah hasil</th><th>Keterangan</th></tr>' +
  '<tr><td>Telur A</td><td class="num">1</td><td class="num">60</td><td>2 rak</td></tr>' +
  '<tr><td>Telur B</td><td class="num">1</td><td class="num">90</td><td>3 rak</td></tr>' +
  '<tr><td>Telur C</td><td class="num">1</td><td class="num">105</td><td>3½ rak</td></tr>' +
  '<tr><td>Telur D</td><td class="num">1</td><td class="num">30</td><td>1 rak</td></tr>' +
  '<tr><td>Telur E</td><td class="num">1</td><td class="num">12</td><td>12 butir</td></tr></table></div>' +
  '<p>Total hasil 297 butir dari 300 → <b>susut 3 butir</b> (pecah).</p>' +
  '<p><b>Kesalahan yang sering terjadi</b></p><ul>' +
  '<li>Mengisi jumlah dalam <b>rak</b> (misal 2) padahal kolomnya butir → harus <b>60</b>. Lihat tulisan di samping kotak (butir) dan konversi "= … rak".</li>' +
  '<li>Hanya mengisi satu ukuran lalu simpan → sisanya dianggap susut dan modal per butir jadi terlalu mahal. Isi <b>semua</b> ukuran dulu.</li>' +
  '<li>Mengubah kolom <b>Isi</b> menjadi 30 → salah, untuk telur biarkan <b>1</b>.</li>' +
  '<li>Salah input dan sudah tersimpan? Jangan input ulang. Laporkan ke owner/manager untuk diperbaiki.</li></ul>' +
  '<p class="mu">Biaya kemasan/tenaga hanya diisi owner/manager. Karyawan cukup mengisi bahan dan hasil.</p>');
G('kemas-beras', 'Barang', 'Tutorial: kemas ulang BERAS (karung besar → kemasan kecil)', 'all', 'kemas',
  '<p>Dipakai saat beras dari karung besar (misal <b>Bunga Mawar 25 kg</b>) dibuka lalu dikemas ulang menjadi kemasan kecil yang dijual sebagai produk tersendiri (misal <b>MawarKu 10 kg</b> dan <b>MawarKu 5 kg</b>).</p>' +
  '<p class="mu">Penjualan <b>per kg / per liter</b> dari karung 25 kg <b>tidak perlu</b> kemas ulang — cukup jual satuan kg/liter dari produk 25 kg itu di kasir. Kemas ulang hanya untuk membuat kemasan baru yang punya nama/produk sendiri.</p>' +
  '<p><b>Sekali saja (owner/manager)</b>: produk hasil (MawarKu 10 kg, MawarKu 5 kg) sudah dibuat di menu <b>Produk</b>, satuan dasarnya <b>pcs</b>/karung.</p>' +
  '<p><b>Langkah</b></p><ol>' +
  '<li>Buka menu <b>Kemas</b> (karyawan) atau <b>🔄 Kemas ulang / sortir</b> (owner/manager).</li>' +
  '<li><b>Bahan (produk curah)</b>: pilih <b>Bunga Mawar 25 kg</b>.</li>' +
  '<li><b>Bahan dipakai</b>: jumlah beras yang dibuka, dalam satuan yang tertulis di judul kolom (biasanya <b>kg</b>). Contoh 2 karung 25 kg → ketik <b>50</b>. Di bawah kotak muncul "= 2 karung" untuk mengecek.</li>' +
  '<li>Baris <b>Produk hasil</b>: pilih <b>MawarKu 10 kg</b>. <b>Isi per 1 satuan dasar hasil</b> = berapa kg dalam 1 kemasan → <b>10</b>.</li>' +
  '<li><b>Jumlah hasil</b>: berapa kemasan yang jadi → misal <b>3</b> (pcs).</li>' +
  '<li><b>+ Hasil kemasan</b> → <b>MawarKu 5 kg</b>, Isi <b>5</b>, Jumlah hasil misal <b>4</b>.</li>' +
  '<li>Cek kotak kuning: <b>Isi hasil 50 kg dari 50 · Susut 0</b>. Beras tercecer/timbangan kurang = susut.</li>' +
  '<li><b>Simpan kemas ulang</b>. Stok Bunga Mawar 25 kg berkurang 2 karung, stok MawarKu 10 kg +3 dan 5 kg +4.</li></ol>' +
  '<p><b>Contoh: 2 karung Bunga Mawar 25 kg (50 kg)</b></p>' +
  '<div class="tw"><table><tr><th>Produk hasil</th><th class="num">Isi</th><th class="num">Jumlah hasil</th><th class="num">Total kg</th></tr>' +
  '<tr><td>MawarKu 10 kg</td><td class="num">10</td><td class="num">3</td><td class="num">30</td></tr>' +
  '<tr><td>MawarKu 5 kg</td><td class="num">5</td><td class="num">4</td><td class="num">20</td></tr></table></div>' +
  '<p>Total 50 kg dari 50 kg → susut 0. Kalau hasilnya 49,5 kg → susut 0,5 kg.</p>' +
  '<p><b>Perbedaan dengan telur</b></p><ul><li>Telur: satuan dasar bahan dan hasil sama-sama <b>butir</b> → Isi = <b>1</b>, jumlah hasil dalam butir.</li>' +
  '<li>Beras: bahan dalam <b>kg</b>, hasil dalam <b>pcs</b> kemasan → Isi = <b>berat 1 kemasan</b> (10 atau 5), jumlah hasil = <b>banyaknya kemasan</b>.</li></ul>' +
  '<p><b>Kesalahan yang sering terjadi</b></p><ul>' +
  '<li>Bahan dipakai diisi 2 (karung) padahal kolomnya kg → harus <b>50</b>. Lihat konversi "= … karung" di bawah kotak.</li>' +
  '<li>Isi diisi 1 untuk kemasan 10 kg → harus <b>10</b>.</li>' +
  '<li>Jumlah hasil diisi 30 (kg) → harus jumlah kemasan, <b>3</b>.</li>' +
  '<li>Sudah tersimpan tapi salah? Jangan input ulang — lapor owner/manager.</li></ul>');
G('sortir', 'Barang', 'Telur datang belum disortir (harga rata)', 'all', 'kemas',
  '<p>Untuk kiriman telur dengan harga rata (misal 100 rak × Rp43.000) yang baru ditimbang/disortir setelah datang, bahkan esok harinya.</p>' +
  '<p><b>Sekali saja: buat produk "Telur Belum Sortir"</b></p><ol>' +
  '<li><b>Produk → + Produk</b>. Nama <i>Telur Belum Sortir</i>, kategori <i>Telur</i>.</li>' +
  '<li>Satuan: <b>butir = 1</b> (baris pertama) dan <b>rak = 30</b>. Hapus centang <b>Dijual di kasir</b> kalau telur campur tidak dijual langsung.</li>' +
  '<li><b>Satuan default pembelian</b> = rak. <b>Umur ideal stok</b> = 2 hari (supaya ada peringatan kalau sortiran tertunda).</li>' +
  '<li>Simpan. Kalau muncul peringatan, pastikan aplikasi sudah versi terbaru (produk bahan boleh tanpa centang Dijual di kasir). Jendela Stok awal boleh ditutup. Pastikan produk hasil sortir (Jumbo, Besar, Sedang, Kecil, …) juga sudah ada.</li></ol>' +
  '<p><b>Melihat stoknya:</b> <b>Persediaan → Stok</b>, ketik "sortir". Kosong = produknya belum dibuat. <b>Mengisi stok yang sudah ada tanpa mengubah keuangan:</b> Persediaan → Stock opname → isi jumlah → centang <b>Penyesuaian data awal</b>.</p>' +
  '<p><b>1. Saat telur datang: langsung catat</b></p><ul>' +
  '<li><b>Pembelian</b> atau <b>Barang masuk</b>: pilih <i>Telur Belum Sortir</i>, isi 100 rak × 43.000, pembayaran / jatuh tempo.</li>' +
  '<li>Utang supplier, stok, dan modal langsung benar walaupun telur belum ditimbang.</li></ul>' +
  '<p><b>2. Saat ditimbang &amp; disortir (boleh dicicil beberapa hari)</b></p><ol>' +
  '<li><b>Persediaan → Kemas ulang</b> (karyawan: menu <b>🔄 Kemas</b>). Bahan: <i>Telur Belum Sortir</i>, isi jumlah butir yang sudah disortir (misal 1.200 butir = 40 rak).</li>' +
  '<li>Tambah <b>Produk hasil</b> per ukuran. Isi per satuan dasar = <b>1</b>; jumlah hasil dalam butir (misal Jumbo 300, Besar 540, Sedang 330, Kecil 24).</li>' +
  '<li>Selisih dengan bahan (telur pecah/retak) otomatis tercatat sebagai <b>susut</b>.</li>' +
  '<li><b>Simpan kemas ulang</b>. Stok belum sortir berkurang, stok tiap ukuran bertambah, tidak dobel. Sisa yang belum ditimbang tetap di Telur Belum Sortir untuk disortir berikutnya.</li></ol>' +
  '<p><b>Modal &amp; laporan</b></p><ul>' +
  '<li>Modal per butir semua ukuran sama (43.000 ÷ 30 = Rp1.433), ditambah bagian dari telur yang pecah. Laba tiap ukuran berbeda karena harga jualnya berbeda.</li>' +
  '<li>Rekap penjualan per supplier tetap menghitung semua ukuran ke supplier telur itu.</li>' +
  '<li>Umur stok hasil sortir dihitung dari tanggal kemas ulang, jadi sortir secepatnya.</li></ul>' +
  '<p class="mu">Karyawan bisa mencatat sendiri lewat menu <b>🔄 Kemas</b> di HP (hanya jumlah; modal dan biaya tidak terlihat). Owner/manager memakai <b>Persediaan → Kemas ulang</b>.</p>');
G('samakan-stok', 'Barang', 'Menyamakan stok dengan toko tanpa pengaruh keuangan', 'boss', 'inventory',
  '<p>Untuk masa penyesuaian data: stok di aplikasi disamakan dengan barang yang benar-benar ada di toko, tanpa mengubah keuangan.</p><ol>' +
  '<li>Buka <b>Persediaan → Stock opname</b>. Saring per kategori bila perlu.</li>' +
  '<li>Isi kolom <b>Hasil hitung</b> dengan jumlah fisik dalam <b>satuan dasar</b> (telur 5 rak 10 butir = <b>160</b> butir; beras 3 karung = <b>75</b> kalau satuan dasarnya kg). Kosongkan produk yang tidak dihitung. Selisih langsung terlihat.</li>' +
  '<li>Centang <b>Penyesuaian data awal</b>, lalu <b>Simpan hasil opname</b>.</li></ol>' +
  '<table><tr><th></th><th>Berubah?</th></tr><tr><td>Stok produk &amp; nilai persediaan</td><td>✔ disamakan</td></tr>' +
  '<tr><td>Kas laci &amp; rekening</td><td>✘</td></tr><tr><td>Utang supplier &amp; piutang</td><td>✘</td></tr>' +
  '<tr><td>Laporan penjualan &amp; omzet</td><td>✘</td></tr><tr><td>Laba rugi</td><td>✘ (selisih tidak dihitung untung/rugi)</td></tr></table>' +
  '<ul><li><b>Centang</b> saat penyesuaian data: stok awal belum tepat, data lama terlewat, satuan pernah salah input.</li>' +
  '<li><b>Jangan dicentang</b> untuk opname rutin, supaya barang hilang/susut tercatat sebagai kerugian di Laba rugi.</li>' +
  '<li>Tercatat di <b>Riwayat pergerakan</b> sebagai "Penyesuaian data awal" dan di Riwayat aktivitas. Khusus owner/manager.</li></ul>');
G('stok-supplier', 'Barang', 'Stok per supplier (satu produk dari beberapa supplier)', 'boss', 'inventory',
  '<p>Setiap kiriman yang dicatat di <b>Pembelian</b> / <b>Barang masuk</b> menyimpan supplier asalnya, jadi satu produk bisa punya stok dari beberapa supplier sekaligus.</p><ul>' +
  '<li><b>Persediaan → Stok</b>: di bawah nama produk tertulis <i>dari: …</i>. Kalau dari lebih dari satu supplier, jumlah per supplier ikut tampil (misal <i>dari: CV Telur Makmur 10 rak · Pak Darman 4 rak</i>).</li>' +
  '<li><b>Persediaan → Per supplier</b>: sisa stok dikelompokkan per supplier, lengkap dengan nilai stok (owner/manager) dan tombol WA. Pilih satu supplier di kotak pilihan untuk melihat barangnya saja.</li>' +
  '<li>Semua supplier tampil di kotak pilihan. Supplier bertanda <b>tidak ada sisa stok</b> berarti: barangnya sudah habis terjual, pembeliannya dicatat sebagai <b>data lama</b> (stoknya ikut di &quot;Tanpa supplier (stok awal / penyesuaian)&quot;), atau PO-nya belum ditandai diterima. Pilih supplier itu untuk melihat alasannya.</li>' +
  '<li><b>Lot</b> pada daftar stok: umur, modal, dan supplier tiap kiriman.</li>' +
  '<li>Stok dianggap terjual dari kiriman paling lama lebih dulu (FIFO), jadi sisa stok selalu milik kiriman terbaru.</li>' +
  '<li>Hasil kemas ulang/sortir mengikuti supplier bahannya. Stok awal dan penyesuaian masuk kelompok <i>Tanpa supplier</i>.</li>' +
  '<li>Penjualan per supplier: <b>Laporan → Rekap penjualan → Tampilan per supplier</b>.</li></ul>');
G('kemas', 'Barang', 'Kemas ulang (curah → kemasan)', 'all', 'kemas',
  '<ol><li>Owner/manager: <b>Persediaan → Kemas ulang</b>. Karyawan: menu <b>🔄 Kemas</b> di HP.</li>' +
  '<li>Pilih <b>bahan</b> (barang curah / belum disortir) dan jumlah yang dipakai.</li>' +
  '<li>Isi <b>produk hasil</b>, isi per satuan, dan jumlah hasil (misal 1 kg, 500 g, 250 g; atau telur per ukuran). Selisihnya tercatat sebagai susut.</li>' +
  '<li>Owner/manager bisa mengisi biaya kemasan/tenaga; karyawan cukup mengisi jumlah.</li>' +
  '<li>Simpan: stok bahan berkurang, stok hasil bertambah, modal hasil dihitung otomatis. Tidak ada stok ganda.</li></ol>' +
  '<p><b>Contoh beras:</b> MawarKu 10 kg & 5 kg diisi dari Bunga Mawar 25 kg. Buat 3 produk terpisah (jangan digabung). Pembelian dicatat di Bunga Mawar. Kemas ulang: bahan Bunga Mawar <b>25 kg</b> → hasil MawarKu 10 kg × 2 dan MawarKu 5 kg × 1, isi biaya karung/tenaga. Di kasir ketiganya tampil sebagai produk sendiri dengan harga & stok masing-masing. Kemas dulu sebelum dijual supaya stok hasil tidak minus.</p>' +
  '<p class="mu">Produk hasil harus sudah dibuat di menu Produk (oleh owner/manager). Menu Kemas untuk karyawan bisa dimatikan di Pengaturan → Pengguna &amp; hak akses.</p>');
G('hapus', 'Barang', 'Menghapus produk lama', 'boss', 'products',
  '<p>Untuk produk yang namanya sudah diganti / tidak akan dipakai lagi. Tombol ini hanya untuk <b>owner</b>.</p><ol>' +
  '<li>Buka <b>Produk</b> → pilih produk lama → tekan <b>🗑 Hapus</b> di bagian bawah formulir.</li>' +
  '<li>Kalau stoknya belum 0, aplikasi menolak dan menampilkan sisa stok. Kosongkan dulu:<ul>' +
  '<li>Barangnya sudah tidak ada → <b>Persediaan → Stock opname</b>, isi jumlah fisik <b>0</b>, atau <b>Lapor rusak</b>.</li>' +
  '<li>Barangnya sama dengan produk bernama baru → pakai <b>🔗 Gabungkan produk</b> (stok &amp; riwayat pindah, nama lama tetap dikenali saat impor).</li></ul></li>' +
  '<li>Periksa konfirmasi, biarkan centang <b>Unduh backup dulu</b>, lalu tekan <b>🗑 Hapus produk</b>.</li></ol>' +
  '<p><b>Hapus banyak sekaligus:</b> <b>Produk → 🗑 Hapus beberapa</b> → cari / centang produknya (bisa <i>Centang yang tampil</i> atau <i>Tampilkan hanya produk nonaktif</i>) → <b>🗑 Hapus … produk</b>. Produk yang stoknya belum 0 tampil abu-abu dan tidak bisa dicentang.</p>' +
  '<p><b>Yang tetap aman:</b> omzet, laba, jumlah transaksi, rekap, dan riwayat kasir tidak berubah; transaksi lama tetap tercatat dengan nama lamanya.</p>' +
  '<p class="mu">Terhapus tidak sengaja? Kembalikan lewat <b>Produk → 🔗 Gabungkan produk → ♻ Pulihkan produk dari backup</b> memakai file backup tadi. Hanya ingin berhenti menjual? Cukup hapus centang <b>Produk aktif</b>.</p>');
G('gabung', 'Barang', 'Gabung, pisah, hapus & pulihkan produk', 'boss', 'products',
  '<ul><li><b>Produk → 🔗 Gabungkan produk</b>: menyatukan produk yang terpisah (misal TA Kampung rak / ½ rak / butir). Riwayat & stok ikut pindah, omzet tidak berubah. Backup terunduh otomatis.</li>' +
  '<li><b>✂ Pisahkan</b>: kebalikan gabung, isi stok fisik tiap produk hasil pisah.</li>' +
  '<li><b>♻ Pulihkan produk dari backup</b>: mengembalikan produk yang terhapus karena digabung.</li>' +
  '<li>Hanya ingin berhenti menjual? Hapus centang <b>Produk aktif</b>; laporan lama tetap ada.</li>' +
  '<li><b>🗑 Hapus</b> (owner, di formulir produk): untuk produk lama yang tidak dipakai lagi. Stok harus 0 dulu (stock opname / lapor rusak). Laporan penjualan lama tetap utuh. Backup terunduh otomatis.</li></ul>');

/* ---------- Uang ---------- */
G('qris-otomatis', 'Uang', 'Pencairan QRIS otomatis (BRImerchant & Livin\' Merchant)', 'boss', 'finance',
  '<p>Uang QRIS dari kasir masuk dulu ke akun <b>dana belum cair</b> (QRIS BRI / QRIS Mandiri), lalu <b>otomatis pindah</b> ke rekening sesuai jadwal pencairan bank. Potongan MDR otomatis dicatat sebagai biaya, bukan selisih.</p>' +
  '<ol><li>Buka <b>Uang → Akun & rekonsiliasi</b>, tekan akun <b>QRIS BRI</b>. Jenisnya harus <b>Dana belum cair (QRIS/marketplace)</b>.</li>' +
  '<li><b>Dana cair ke rekening</b>: BRI Toko. <b>Cara pencairan</b>: Otomatis sesuai jadwal bank. Tekan tombol <b>BRImerchant</b> untuk mengisi jadwal (07:00-10:00, 14:00-15:00, 18:00-19:00, 22:00-23:00 WITA).</li>' +
  '<li>Lakukan hal yang sama untuk <b>QRIS Mandiri</b> → Mandiri Toko, tombol <b>Livin\' Merchant</b> (09:00, 17:00, 21:00 WITA). Kalau di Livin\' Merchant memilih pencairan real-time, pilih <b>Otomatis real-time</b>.</li>' +
  '<li>Isi MDR: <b>0,3%</b>, bebas MDR sampai <b>Rp500.000</b> (usaha mikro; kategori lain Rp100.000). Simpan.</li></ol>' +
  '<p>Cara kerja: <b>09:00</b> = transaksi sebelum 09:00 cair pukul 09:00. <b>07:00-10:00</b> = transaksi sebelum 07:00 dianggap sudah cair pukul 10:00 (akhir jendela). Transaksi malam baru cair besok pagi. Di Ringkasan, akun QRIS menampilkan <b>⚡ Otomatis ke … · berikutnya jam …</b>.</p>' +
  '<p>Pencairan berjalan saat aplikasi terbuka di HP/laptop mana pun (dicek tiap 5 menit). Kalau aplikasi tidak dibuka, pencairan yang terlewat dicatat begitu aplikasi dibuka, dengan jam sesuai jadwalnya.</p>' +
  '<p>Tetap cocokkan sesekali: <b>Akun & rekonsiliasi → Cocokkan saldo</b> BRI/Mandiri dengan mutasi. Kalau ada beda (misal limit harian terlampaui, jadwal bank berubah), koreksi di sana. Transaksi QRIS dari sebelum otomatis diaktifkan dicairkan manual lewat <b>Catat pencairan</b> (hanya sisanya).</p>' +
  '<h4>Pencairan lebih besar dari dana masuk?</h4><p>Kalau saldo akun QRIS di aplikasi lebih kecil dari transaksi yang belum cair (bisa minus), berarti ada pencairan yang tercatat dua kali: misalnya dua HP membuka aplikasi bersamaan, atau ada <b>pencairan manual</b> untuk transaksi yang juga dicairkan otomatis. Di <b>Keuangan</b> muncul peringatan merah → <b>Periksa & perbaiki</b> → cocokkan dengan mutasi bank / BRImerchant → <b>Perbaiki</b>: kelebihannya dikembalikan dari rekening ke akun QRIS beserta MDR-nya. Sejak v176 pencairan otomatis dicek di server (tidak bisa dobel antar HP) dan pencairan manual menandai transaksinya sudah cair.</p>' +
  '<h4>Saldo QRIS tidak kembali ke nol</h4><p>Kartu QRIS memisahkan <b>menunggu jadwal</b> (transaksi yang akan cair di jam berikutnya) dan <b>⚠️ tidak ikut cair otomatis</b>. Yang kedua berasal dari saldo sebelum otomatis diaktifkan, hasil <b>Cocokkan saldo</b>, atau catatan manual: jadwal otomatis hanya memindahkan transaksi penjualan/piutang. Untuk sisa itu tekan <b>Catat pencairan</b> (jumlahnya sudah terisi) sesuai mutasi bank, sekali saja.</p>' +
  '<p class="mu">Transaksi setelah batas jam terakhir (BRI: setelah 22.00 WITA) baru cair di jadwal berikutnya (BRI: 10.00 WITA besok pagi). Pencairan berjalan saat aplikasi dibuka.</p>'
);
G('piutang-sekaligus', 'Pelanggan', 'Laporan piutang satu pelanggan & bayar sekaligus', 'all', 'pos',
  '<h4>Laporan piutang (satu laporan untuk semua nota)</h4><ol><li><b>Kasir → Piutang pelanggan</b> (atau buka nama pelanggan di menu Pelanggan) → <b>📄 Laporan piutang</b>.</li>' +
  '<li>Muncul tabel semua nota yang belum lunas: tanggal, nomor, barang, total, sisa, dan <b>TOTAL PIUTANG</b>.</li>' +
  '<li>Tekan <b>💬 Kirim ke …</b> (langsung ke WA pelanggan), <b>📋 Salin teks</b>, atau <b>Bagikan…</b>.</li></ol>' +
  '<h4>Pelanggan membayar satu kali untuk banyak nota</h4><ol><li>Tekan <b>💰 Terima bayar sekaligus</b> di kartu pelanggan (atau di laporan piutang).</li>' +
  '<li>Isi jumlah yang dibayar dan akun tujuan (laci / BRI Toko / Mandiri Toko). Tabel di bawahnya menunjukkan nota mana yang lunas dan sisa barunya.</li>' +
  '<li>Simpan. Pembayaran otomatis melunasi <b>nota terlama dulu</b>; kalau kurang dari total, sisanya tetap jadi piutang di nota berikutnya.</li></ol>' +
  '<h4>Di mana datanya setelah dibayar?</h4><ul><li><b>Kasir → Piutang pelanggan → Riwayat pembayaran piutang</b> (paling bawah): satu baris per pembayaran (tanggal, akun, jumlah nota, total). <b>Rincian</b> menampilkan nota-nota yang dilunasi, plus tombol <b>Salin / Kirim bukti</b> ke pelanggan.</li><li>Halaman pelanggan → <b>Riwayat pembayaran utang</b>.</li><li>Detail nota → baris <b>Pelunasan piutang</b> (tanggal & akun).</li><li><b>Keuangan → Riwayat</b>, jenis <b>Terima piutang</b>: satu baris per nota.</li></ul>' +
  '<p class="mu">Tombol <b>Terima bayar</b> per nota tetap ada untuk pembayaran nota tertentu.</p>'
);
G('pisah-eceran', 'Barang', 'Memisahkan produk karung 25 kg dengan eceran (kg/liter) & buka karung', 'all', 'products',
  '<h4>Sekali saja (owner/manager)</h4><ol><li><b>Produk → ✂️ Pisah karung/eceran</b>. Muncul daftar produk karung yang masih dijual per kg/liter.</li>' +
  '<li>Centang produknya → <b>Pisahkan yang dicentang</b>. Hasilnya dua produk: <b>"Lahap 25 kg"</b> hanya dijual per <b>karung</b>, dan <b>"Lahap Eceran"</b> dijual per <b>kg / liter</b> dengan harga yang sama seperti sebelumnya.</li>' +
  '<li>Kalau stok karung tidak bulat (misal 3 karung 10 kg), sisa 10 kg langsung dipindah ke produk eceran.</li></ol>' +
  '<h4>Setiap membuka karung untuk eceran (kasir/karyawan)</h4><ol><li><b>Kasir → 📦 Buka karung</b> (atau menu <b>🔎 Cek stok</b> → 📦 Buka).</li><li>Pilih produk karung dan jumlah karung yang dibuka → <b>Buka karung</b>.</li>' +
  '<li>Stok karung berkurang 1 karung, stok eceran bertambah 25 kg. Modalnya ikut pindah, jadi laba eceran tetap benar.</li></ol>' +
  '<p class="mu">Dengan begini stok karung utuh dan stok eceran terlihat terpisah: kalau di toko karungnya habis tapi aplikasi masih ada, mudah dicari di mana selisihnya. Riwayat buka karung ada di Persediaan → Kemas ulang.</p>'
);
G('kasbon-riwayat', 'Orang', 'Melihat kasbon yang sudah lewat & kasbon dari aplikasi absensi', 'boss', 'kasbon',
  '<ol><li><b>Kasbon → Riwayat kasbon</b>: pilih periode (default <b>Semua waktu</b>, bisa Bulan lalu, Tahun ini, atau rentang tanggal) dan karyawan. Total yang dibayar tampil di atas tabel.</li>' +
  '<li>Di laporan laba, kasbon masuk <b>Biaya operasional → Gaji</b> pada <b>bulan kasbon itu dibayar</b>. Kasbon bulan lalu terlihat kalau periode laporan diganti ke Bulan lalu.</li></ol>' +
  '<h4>Kasbon yang dicatat langsung di aplikasi absensi</h4><p>Kasbon yang diinput di aplikasi absensi (bukan dari toko) memotong gaji, tapi tidak punya catatan uang di toko, jadi <b>tidak masuk biaya operasional</b>. Kalau absensi sudah terhubung, daftarnya muncul di kartu <b>Kasbon yang dicatat langsung di aplikasi absensi</b>. Tekan <b>Catat ke toko</b>:</p><ul>' +
  '<li><b>Biaya gaji, saldo akun tidak diubah</b> (paling umum): uang sudah lama keluar dan laci/rekening sudah dicocokkan.</li>' +
  '<li><b>Kurangi saldo akun</b>: uangnya keluar dari akun itu dan belum tercatat sama sekali.</li>' +
  '<li><b>Sudah tercatat</b> (misal lewat Pengeluaran kategori Gaji): hanya ditautkan.</li></ul>' +
  '<p class="mu">Catatan masuk pada tanggal kasbon aslinya. Untuk kasbon berikutnya, catat dari menu Kasbon di toko supaya otomatis masuk laporan dan terkirim ke absensi.</p>'
);
G('gaji-berjalan', 'Keuangan', 'Biaya gaji di laporan terlihat kecil (gaji berjalan)', 'boss', 'finance',
  '<p>Laporan laba mencatat uang yang <b>sudah keluar</b>: kasbon (kategori Gaji) dan gaji yang sudah dibayar. Gaji bulan ini yang baru dibayar saat gajian belum terlihat, jadi biaya terlihat lebih kecil.</p>' +
  '<p>Karena itu di <b>Keuangan → Ringkasan laba</b> (periode bulan ini) ada baris <b>Gaji berjalan belum dibayar (perkiraan dari absensi)</b> = gaji kotor dari absensi (jam × gaji per jam) − kasbon bulan ini, lalu <b>Laba bersih setelah gaji berjalan</b>. Tekan barisnya untuk rincian per karyawan.</p>' +
  '<p class="mu">Perlu: aplikasi absensi sudah dihubungkan di menu Kasbon (owner). Saat gajian, catat pengeluaran kategori <b>Gaji</b> sebesar sisa gaji (bukan gaji penuh, karena kasbon sudah tercatat).</p>'
);
G('dompet-kecil', 'Kasir', 'Dompet uang kecil (cadangan kembalian)', 'all', 'finance',
  '<p>Akun khusus untuk menyimpan pecahan kecil di luar laci.</p><ol>' +
  '<li>Owner: <b>Keuangan → Laci kasir → + Buat dompet uang kecil</b> (sekali saja). Isi saldo awalnya dari Kas Owner/rekening/laci.</li>' +
  '<li><b>+ Tambah uang kecil</b>: dompet bertambah (pilih asal uangnya). Dari laci = uang kecil laci disimpan ke dompet. Dari <b>uang pribadi owner (setor modal)</b> = uang owner sendiri masuk toko: modal bertambah, bukan pendapatan/laba.</li>' +
  '<li><b>− Ambil / pindahkan</b>: dompet berkurang. Ke Laci kasir = tambahan kembalian; ikut terhitung di laporan shift, jadi selisih laci tetap benar.</li></ol>' +
  '<p>Karyawan hanya bisa memindahkan antara dompet dan laci. Owner bisa juga dari/ke Kas Owner dan rekening. <b>Tukar pecahan</b> (uang besar ditukar uang kecil, nominal sama) tidak perlu dicatat.</p>' +
  '<p class="mu">Saldo dompet ikut dihitung di uang siap pakai dan modal berputar. Dompet tidak muncul sebagai pilihan akun pembayaran tunai di kasir.</p>'
);
G('penilaian-pelanggaran', 'Karyawan & toko', 'Penilaian kinerja bulanan & catatan pelanggaran', 'boss', 'team',
  '<p>Keduanya dipisah: <b>penilaian</b> mengukur mutu kerja selama sebulan, <b>pelanggaran</b> mencatat kejadian yang melanggar aturan tertulis. Contoh: inisiatif pantas dinilai, tapi tidak pantas disanksi.</p>' +
  '<h4>Penilaian kinerja bulanan</h4><ol><li>Buka <b>Karyawan → Penilaian kinerja</b>, pilih bulannya.</li>' +
  '<li>Beri skor 1–5 untuk 7 poin: Kedisiplinan, Pakaian/kerapian, Kebersihan toko, Pelayanan, <b>Ketelitian kas</b>, <b>Ketelitian barang</b>, <b>Inisiatif</b>. Arti skor 5 dan 1 tiap poin ada di <i>Panduan skor tiap poin</i>.</li>' +
  '<li>Ketelitian kas & barang punya <b>usulan otomatis</b> dari data aplikasi (shift dengan selisih di atas Rp50.000; barang rusak/pecah/hilang yang dicatat karyawan itu). Tekan <b>pakai</b> atau pilih skor sendiri.</li>' +
  '<li>Tulis catatan bila perlu, tekan <b>Simpan</b>. Rekap bulan, tren 6 bulan, dan tombol <b>📋 Salin rekap untuk WhatsApp</b> ada di bawah.</li></ol>' +
  '<h4>Catatan pelanggaran</h4><ol><li>Buka <b>Karyawan → Pelanggaran → + Catat pelanggaran</b>.</li>' +
  '<li>Pilih karyawan, tanggal, dan jenis pelanggaran. <b>Golongan</b> (ringan/sedang/berat) terisi otomatis. Pelanggaran ringan yang sama <b>3 kali dalam sebulan</b> otomatis naik menjadi <b>sedang</b>.</li>' +
  '<li>Tulis keterangan singkat dan lampirkan foto bukti bila ada.</li>' +
  '<li>Aplikasi mengusulkan sanksi: Teguran lisan → Teguran tertulis → SP 1 → SP 2 → SP 3. Pelanggaran ringan mulai dari teguran lisan, sedang dari teguran tertulis, berat dari SP 2; setiap pelanggaran berikutnya dalam 90 hari naik satu tingkat. Usulan boleh diganti.</li>' +
  '<li>Tekan <b>Simpan</b>. Di riwayat: 📷 lihat foto, 📋 salin untuk dikirim ke karyawan/grup, ✕ batalkan kalau salah catat.</li></ol>' +
  '<p class="mu">Jumlah pelanggaran bulan itu juga tampil di kartu penilaian dan rekap penilaian.</p>');
G('koreksi-tutup', 'Kasir', 'Kasir salah ketik jumlah uang saat tutup laci', 'boss', 'finance',
  '<p>Contoh: uang besar seharusnya <b>3.450.000</b> tapi diketik <b>4.350.000</b>, sehingga laporan menunjukkan selisih lebih 900.000.</p><ol>' +
  '<li><b>Keuangan → Laci kasir</b> → tabel riwayat shift → tekan <b>✏️</b> pada shift itu (owner/manager).</li>' +
  '<li>Isi <b>uang besar</b> dan <b>uang kecil</b> yang benar. Lihat pratinjau: selisih laci & setoran yang belum diterima ikut berubah.</li>' +
  '<li>Isi alasan → <b>Simpan koreksi</b>.</li></ol>' +
  '<p>Penjualan tidak berubah. Selisih kasir di laporan dan setoran yang menunggu diterima menjadi angka yang benar. Koreksi tercatat di log aktivitas.</p>' +
  '<p class="mu">Hanya bisa sebelum setoran shift itu <b>diterima</b>. Kalau sudah diterima, terima dengan jumlah yang benar saja (selisih penerimaan tercatat), atau batalkan penerimaannya dulu.</p>' +
  '<h4>Transaksi susulan setelah shift ditutup</h4><p>Kalau ternyata ada penjualan yang lupa dicatat (uangnya sudah ikut terhitung sebagai <b>lebih</b> saat tutup), owner mencatatnya dengan <b>tanggal & jam sebelum tutup laci</b>. Aplikasi otomatis memasukkannya ke shift itu: kelebihan shift berkurang sebesar nota tersebut, saldo laci sekarang <b>tidak</b> bertambah (uangnya sudah diserahkan/dihitung), dan shift berikutnya tidak tampil kurang. Di riwayat shift tertulis <i>termasuk N susulan</i>. Berlaku juga untuk pengeluaran laci yang dicatat mundur.</p>'
);
G('batal-kemas', 'Barang', 'Membatalkan kemas ulang / buka karung yang salah input', 'boss', 'inventory',
  '<ol><li><b>Persediaan → Kemas ulang / sortir</b>, gulir ke tabel riwayat.</li>' +
  '<li>Pada baris yang salah, tekan <b>✕ Batalkan</b> (owner/manager), isi alasan, lalu <b>Batalkan kemas ulang</b>.</li></ol>' +
  '<p>Bahan (misal 3 karung) kembali ke stok dengan modal semula, hasil kemasan (misal 75 kg eceran) ditarik lagi dari stok, dan biaya kemas yang dibayar dikembalikan ke akunnya. Baris riwayat dicoret dan diberi tanda <b>dibatalkan</b>.</p>' +
  '<p class="mu">Hanya bisa kalau stok hasil kemasan masih cukup (belum terjual). Kalau sebagian sudah terjual, koreksi dengan stok opname.</p>'
);
G('perbaiki-satuan', 'Barang', 'Satuan dasar terlanjur diganti (misal kg jadi karung): memperbaiki riwayat', 'boss', 'inventory',
  '<p>Tanda-tandanya: <b>terjual 7 hari</b> atau <b>stok minimum otomatis</b> sangat besar (misal 317 karung seminggu), karena penjualan lama dalam kg terbaca sebagai karung.</p><ol>' +
  '<li>Pastikan satuan lama sudah ada lagi di produk dengan isi yang benar (misal <b>kg = 1/25</b>, liter = 0,8/25). Satuan dasar biarkan tetap karung.</li>' +
  '<li><b>Persediaan → Stok</b> → klik nama produk (Kartu stok) → <b>🔧 Perbaiki riwayat satuan</b> (owner).</li>' +
  '<li>Waktu perubahan terisi otomatis dari log. Pilih satuan lama (kg). Lihat <b>Stok sekarang → setelah diperbaiki</b>.</li>' +
  '<li>Kalau setelah salah satuan Anda sempat membetulkan stok (opname / rusak / sesuaikan), centang baris koreksi itu supaya dibatalkan: rugi palsunya hilang dari laporan. Pastikan angka <b>setelah diperbaiki</b> sama dengan stok di toko.</li>' +
  '<li><b>Perbaiki</b>. Jalankan <b>sekali saja</b> per produk.</li></ol>' +
  '<p class="mu">Semua nota, pembelian, kartu stok, dan lot sebelum waktu itu dihitung ulang (jumlah × 1/25, modal per satuan × 25). Nota lama akan tampil lagi dalam kg.</p>'
);
G('cek-stok-karyawan', 'Barang', 'Cek stok & rencana pesan untuk karyawan', 'all', 'cekstok',
  '<p>Menu <b>🔎 Cek stok & rencana pesan</b> bisa dibuka karyawan (tanpa harga modal, tanpa tombol ubah stok):</p><ul><li><b>Stok</b>: stok semua produk, cari nama/lokasi.</li><li><b>Hampir habis</b>: produk di bawah stok minimum, bisa disalin / dikirim ke WA.</li>' +
  '<li><b>🔥 Laku & stok</b>: produk paling laku, stok, dan batas aman untuk beberapa hari ke depan.</li><li><b>📋 Rencana pesan</b>: pilih supplier → saran jumlah pesan → <b>Salin</b> / <b>Kirim ke WA supplier</b>. Membuat Purchase Order tetap hanya owner/manager.</li></ul>' +
  '<p class="mu">Owner bisa menonaktifkan menu ini di <b>Pengaturan → Kasir → Cek stok & rencana pesan untuk karyawan</b>.</p>'
);
G('piutang-laba', 'Pelanggan', 'Penjualan tempo dihitung saat dibayar & piutang tak tertagih', 'boss', 'pos',
  '<h4>Kapan penjualan tempo masuk laporan?</h4><p>Bawaannya: <b>saat dibayar</b>. Nota tempo tidak menambah omzet, modal (HPP), dan laba di hari nota. Saat pelanggan membayar (sebagian atau lunas), omzet, HPP, dan laba nota itu masuk ke laporan hari pembayaran, sebanding dengan jumlah yang dibayar. Contoh: nota Rp400.000 (modal Rp360.000) dibayar Rp100.000 hari ini → hari ini omzet +Rp100.000, HPP +Rp90.000, laba +Rp10.000.</p>' +
  '<p>Yang berlaku: Ringkasan Keuangan, Laba bersih (harian/bulanan), dan Tutup buku. Laporan produk & rekap penjualan tetap menghitung barang yang keluar per tanggal nota (untuk stok dan pemesanan). Stok tetap berkurang di hari nota. Bisa diubah di <b>Pengaturan → Kasir → Penjualan tempo (piutang) di laporan laba</b>.</p>' +
  '<h4>Pelanggan tidak membayar / kabur</h4><ol><li><b>Kasir → Piutang pelanggan</b> → kartu pelanggan → <b>🚫 Tak tertagih</b> (owner/manager).</li><li>Centang nota yang tidak akan dibayar, isi alasan, biarkan centang <b>Jangan beri tempo lagi</b> → <b>Hapus piutang</b>.</li></ol>' +
  '<p>Hasilnya: piutang hilang dari daftar, <b>modal barangnya</b> dicatat sebagai pengeluaran <b>Piutang tak tertagih</b> hari ini (karena omzetnya memang belum pernah dihitung), saldo kas tidak berubah. Kasir tidak bisa lagi memberi tempo ke pelanggan itu.</p>' +
  '<p>Pelanggan ternyata bayar? Di daftar <b>🚫 Piutang tak tertagih</b> tekan <b>Pulihkan</b>, lalu terima pembayarannya seperti biasa. Izin tempo bisa dibuka lagi di halaman pelanggan.</p>'
);
G('titipan', 'Pelanggan', 'Pelanggan menitip uang dulu, barang diambil belakangan', 'all', 'customers',
  '<p>Kasus: pelanggan sudah membayar/menitip uang, uangnya sudah dipakai untuk modal, barangnya baru diambil nanti. Uang titipan <b>bukan omzet</b> sampai barangnya diambil, dan merupakan "utang barang" toko ke pelanggan.</p>' +
  '<h4>1. Catat titipannya</h4><ol><li><b>Pelanggan</b> → buka nama pelanggan → kotak <b>💰 Titipan uang</b> → <b>+ Terima titipan</b>.</li>' +
  '<li>Isi jumlah. Di <b>Uang masuk ke</b> pilih rekening/laci tempat uang diterima. Kalau uangnya <b>dulu sudah diterima</b> (sudah tercatat atau sudah terpakai untuk modal), pilih <b>⏮ Sudah diterima sebelumnya</b>: saldo akun tidak berubah, hanya titipannya yang dicatat.</li></ol>' +
  '<h4>2. Saat pelanggan mengambil barang</h4><ol><li><b>Kasir</b> → pilih <b>pelanggan</b> tersebut → masukkan produk → <b>Bayar</b>.</li>' +
  '<li>Metode <b>Titipan</b> otomatis terisi (maksimal sebesar sisa titipan). Kalau belanjanya lebih besar, kekurangannya dibayar tunai/transfer di baris berikutnya.</li>' +
  '<li>Simpan. Stok berkurang, omzet & laba tercatat hari ini, <b>saldo rekening/laci tidak bertambah</b> (uangnya sudah diterima dulu), sisa titipan berkurang.</li></ol>' +
  '<h4>Lainnya</h4><ul><li>Batal beli / uang dikembalikan: owner tekan <b>Kembalikan titipan</b> dan pilih akun sumber uangnya.</li><li>Nota yang dibayar dari titipan dibatalkan → titipan otomatis kembali.</li>' +
  '<li>Total titipan semua pelanggan tampil sebagai pengurang di <b>Modal bersih</b> dan di Laba bersih bagian C, karena itu barang yang masih harus diserahkan.</li></ul>'
);
G('qris', 'Uang', 'Alur QRIS sampai dana masuk rekening', 'boss', 'finance',
  '<p>Pembayaran QRIS masuk ke akun <b>QRIS (belum cair)</b> dulu, jadi saldo bank di aplikasi tidak bertambah sebelum uangnya benar-benar masuk.</p><ol>' +
  '<li>Saat dana cair (biasanya H+1, satu transaksi gabungan di mutasi), buka <b>Keuangan → Ringkasan → Catat pencairan</b> pada kartu QRIS.</li>' +
  '<li>Isi <b>jumlah kotor</b> (total QRIS yang dicairkan) dan <b>uang yang benar-benar masuk</b> (angka di mutasi bank). Potongan MDR terhitung otomatis dari selisihnya, jadi MDR yang berubah-ubah tidak perlu ditebak.</li>' +
  '<li>Saldo rekening bertambah sebesar uang bersih; MDR tercatat sebagai biaya.</li></ol>' +
  '<p class="mu">Cek harian: total QRIS di laporan shift = total di aplikasi merchant. Saldo akun QRIS seharusnya hanya berisi transaksi yang belum cair.</p>');
G('riwayat-qris', 'Uang', 'Melihat riwayat QRIS & transfer yang sudah diinput', 'boss', 'pos',
  '<p><b>Per nota:</b> <b>Kasir → Riwayat transaksi</b>. Pilih tanggal, lalu <b>Metode bayar: QRIS</b> (atau Transfer/Tunai/Tempo) dan <b>Masuk ke akun</b> (QRIS BRI / QRIS Mandiri). Di atas daftar tampil <b>Total QRIS … dari N transaksi</b>. Bisa digabung dengan filter Kasir atau Shift.</p>' +
  '<p><b>Per akun:</b> <b>Keuangan → Kas masuk &amp; keluar</b>, filter akun QRIS BRI (atau klik <b>Riwayat →</b> di kartu akunnya). Terlihat uang masuk dari penjualan dan keluar saat <b>Catat pencairan</b>. Saldo akun QRIS = yang belum cair.</p>' +
  '<ol><li>Riwayat transaksi: filter QRIS + akun + hari ini.</li><li>Cocokkan total &amp; jumlah transaksi dengan BRI Merchant.</li><li>Saat dana cair: Keuangan → kartu QRIS → <b>Catat pencairan</b>.</li></ol>');
G('riwayat-akun', 'Uang', 'Melihat riwayat akun & menambah catatan uang masuk/keluar', 'boss', 'finance',
  '<h4>Melihat riwayat satu akun</h4><ol>' +
  '<li>Buka <b>Keuangan → Ringkasan</b>. Di kartu akun (misal <b>BRI Toko</b>), tekan <b>Riwayat →</b> atau nama akunnya.</li>' +
  '<li>Halaman <b>Kas masuk & keluar</b> terbuka, hanya berisi akun itu. Bisa juga buka tab <b>Kas masuk & keluar</b> lalu pilih akunnya.</li>' +
  '<li>Saring dengan <b>periode</b> dan <b>jenis</b> (penjualan, pembelian, pengeluaran, ambil pribadi, pindah dana, setor tunai, koreksi, dll.).</li>' +
  '<li>Tiap baris: tanggal, keterangan, nomor nota, masuk (+) / keluar (−), dan siapa yang mencatat. Tombol <b>⬇ CSV</b> untuk diunduh ke Excel.</li></ol>' +
  '<h4>Yang tercatat otomatis</h4><p>Penjualan di Kasir (tunai → Laci Kasir, transfer → rekening, QRIS → akun QRIS), pembayaran ke supplier, tutup laci, dan pelunasan piutang.</p>' +
  '<h4>Menambah catatan manual</h4><p>Di <b>Keuangan → Ringkasan</b>:</p><ul>' +
  '<li><b>− Pengeluaran operasional</b>: listrik, plastik, gaji, bensin toko.</li>' +
  '<li><b>+ Setor modal</b>: owner menambah uang ke toko.</li>' +
  '<li><b>+ Pemasukan lain</b>: uang masuk bukan dari jualan (jual kardus, bonus).</li>' +
  '<li><b>− Ambil pribadi</b>: uang toko dipakai untuk keperluan pribadi.</li>' +
  '<li><b>⇄ Pindah dana</b>: uang pindah antar akun toko.</li>' +
  '<li><b>🏧 Setor tunai ke rekening</b>: owner setor tunai di ATM.</li>' +
  '<li><b>Catat pencairan</b> (di kartu QRIS): dana QRIS sudah masuk rekening.</li></ul>' +
  '<p>Kasir mencatat pengeluaran dari laci lewat <b>Laci kasir → − Pengeluaran laci</b>.</p>' +
  '<p class="mu">Kalau saldo aplikasi berbeda dengan saldo asli dan penyebabnya tidak ketemu, pakai <b>Akun & rekonsiliasi</b> (lihat topik "Menyamakan saldo dengan uang asli").</p>');
G('transfer-rekening', 'Uang', 'Mentransfer uang dari rekening toko', 'boss', 'finance',
  '<p>Transfer dulu lewat m-banking seperti biasa, lalu catat di aplikasi. Caranya tergantung <b>uangnya ke mana</b>:</p>' +
  '<h4>1. Ke akun toko yang lain</h4><p>Misal BRI Toko → Mandiri Toko, atau ke Kas Owner. <b>Keuangan → Ringkasan → ⇄ Pindah dana</b>. Dari: BRI Toko, Ke: akun tujuan, isi jumlah dan keterangan. Tidak mengubah laba.</p>' +
  '<h4>2. Bayar supplier</h4><p><b>Pembelian</b> → nota yang belum lunas → <b>Bayar / cicil</b> → Dibayar dari: <b>BRI Toko</b>. Utang supplier langsung berkurang. Nomor rekening supplier yang pernah dicatat tampil di situ. Untuk supplier pre-order (seperti Bu Riry), pakai <b>uang muka supplier</b> (lihat topik uang muka).</p>' +
  '<h4>3. Biaya toko</h4><p>Listrik, sewa, gaji yang ditransfer: <b>− Pengeluaran operasional</b> → Dibayar dari: <b>BRI Toko</b> → pilih kategori.</p>' +
  '<h4>4. Untuk keperluan pribadi owner</h4><p><b>− Ambil pribadi</b> → Dibayar dari: <b>BRI Toko</b>. Muncul di <b>Ringkasan laba</b> pada baris "Diambil pribadi owner: uang".</p>' +
  '<h4>5. Cicilan pinjaman toko</h4><p><b>Keuangan → Pinjaman</b> → pilih pinjaman → bayar dari BRI Toko.</p>' +
  '<p class="mu">Biaya admin transfer dicatat terpisah lewat <b>− Pengeluaran operasional</b>, kategori <b>Lain-lain</b>, keterangan "biaya admin bank". Setelah dicatat, saldo BRI Toko berkurang dan transaksinya muncul di <b>Riwayat</b> akun itu.</p>');
G('hapus-shift', 'Uang', 'Menghapus shift yang dobel / salah tutup', 'boss', 'finance',
  '<p>Kalau satu shift tercatat dua kali (misal kasir menekan tutup shift dua kali dengan uang besar yang sama), hapus salah satunya.</p>' +
  '<ol><li>Buka <b>Keuangan → Laci kasir</b>.</li><li>Di kartu <b>Setoran kasir menunggu diterima</b> (atau di tabel riwayat shift), tekan <b>🗑</b> pada shift yang dobel.</li>' +
  '<li>Periksa daftar catatan uang yang akan dibatalkan (selisih buka/tutup laci dan uang besar yang keluar dari laci), isi alasan, lalu tekan <b>Hapus shift</b>.</li></ol>' +
  '<p>Saldo laci dan Kas Owner kembali seperti sebelum shift itu. Transaksi penjualan tidak ikut terhapus. Catatan aslinya tetap terlihat di riwayat akun dengan tanda <b>dibatalkan</b>.</p>' +
  '<p class="mu">Shift yang setorannya sudah <b>diterima</b> tidak bisa dihapus langsung. Batalkan dulu catatan penerimaannya.</p>'
);
G('penerima-setoran', 'Uang', 'Penerima setoran kasir: karyawan menerima uang besar dari kasir', 'all', 'setor',
  '<p>Owner bisa memberi wewenang ke karyawan tertentu untuk <b>menerima uang besar dari kasir</b> saat tutup shift, misalnya saat owner tidak di toko. Tombol <b>Terima</b> menjadi tanda uangnya sudah diserahkan.</p>' +
  '<h4>Owner: memberi wewenang</h4><ol><li>Buka <b>Karyawan</b> → <b>Ubah</b> pada karyawan itu (email loginnya harus terisi).</li><li>Centang <b>💵 Penerima setoran kasir</b> → <b>Simpan</b>.</li></ol><p>Karyawan yang dicentang <b>🏧 Petugas setor tunai</b> otomatis juga boleh menerima setoran kasir.</p>' +
  '<p>Karyawan itu sekarang punya menu <b>🏧 Setor</b> (angka merah = setoran yang menunggu diterima).</p>' +
  '<h4>Penerima: menerima uang dari kasir</h4><ol><li>Kasir menekan <b>Tutup shift</b> dan mengisi <b>uang besar</b>.</li><li>Buka menu <b>Setor</b>. Di kartu <b>Setoran kasir menunggu diterima</b>, tekan <b>✔ Terima</b> pada nama kasir.</li>' +
  '<li><b>Hitung uangnya di depan kasir.</b> Isi <b>Uang yang benar-benar diterima</b>. Kalau beda, aplikasi menampilkan selisihnya.</li>' +
  '<li>Uang yang dipegang penerima otomatis dicatat sebagai <b>Kas Owner</b>. Isi catatan kalau ada selisih, lalu <b>Simpan</b>.</li><li>Kirim <b>laporan setoran diterima</b> ke grup WhatsApp.</li></ol>' +
  '<h4>Aturan</h4><ul><li>Setoran shift sendiri tidak bisa diterima sendiri. Harus orang lain.</li><li>Satu setoran hanya bisa diterima satu kali.</li><li>Nama penerima tercatat di laporan dan di <b>Keuangan → Cek setoran</b>, jadi owner tetap bisa memeriksa.</li>' +
  '<li>Selisih dicatat sebagai koreksi. Owner menindaklanjuti kalau ada kekurangan.</li></ul>'
);
G('petugas-setor', 'Uang', 'Petugas setor tunai: karyawan setor ke rekening, owner konfirmasi', 'all', 'setor',
  '<p>📷 <a href="img/tutorial-setor-tunai.png" target="_blank" rel="noopener"><b>Buka gambar tutorial setor tunai</b></a> — tekan lama gambarnya untuk menyimpan, lalu kirim ke grup WhatsApp.</p>' +
  '<h4>Owner: menugaskan petugas</h4><ol><li>Buka <b>Karyawan</b> → tekan <b>Ubah</b> pada karyawan yang ditugaskan (email loginnya harus terisi).</li><li>Centang <b>🏧 Petugas setor tunai</b>, lalu <b>Simpan</b>.</li></ol>' +
  '<p>Karyawan itu sekarang punya menu <b>🏧 Setor</b>. Karyawan lain tidak.</p>' +
  '<h4>Petugas: mencatat setoran</h4><ol><li>Setor uang di ATM setor tunai / teller.</li><li>Buka menu <b>Setor</b> → <b>+ Setor tunai</b>.</li>' +
  '<li>Pilih <b>Uang tunai dari</b> (Kas Owner atau Laci Kasir) dan <b>Ke rekening</b>. Isi <b>nominal per struk</b> dan total biaya admin kalau ada.</li>' +
  '<li><b>Foto semua struk</b> dalam satu foto (wajib), lalu <b>Simpan</b>.</li><li>Kirim laporan yang muncul ke grup WhatsApp beserta foto struknya.</li></ol>' +
  '<p>Saldo langsung pindah: uang tunai berkurang, rekening bertambah. Statusnya <b>Menunggu owner</b>.</p>' +
  '<h4>Setor lebih dari sekali</h4><p>Kalau uangnya disetor beberapa kali (misal ATM membatasi jumlah per setoran), cukup <b>satu kali input</b>: foto semua struk dalam <b>satu foto</b>, lalu isi nominal tiap struk dengan tombol <b>+ Tambah struk</b>. Totalnya dihitung otomatis dan laporan WA mencantumkan rincian per struk.</p>' +
  '<h4>Owner: konfirmasi</h4><ol><li>Di Dashboard muncul pemberitahuan <b>🏧 setor tunai menunggu konfirmasi</b>, dan menu <b>Setor</b> diberi angka.</li>' +
  '<li>Buka <b>Setor</b>, lihat foto struknya, lalu cocokkan dengan mutasi di m-banking.</li>' +
  '<li>Kalau uangnya sudah masuk: <b>✔ Konfirmasi</b>. Kalau tidak ada di mutasi: <b>Tolak</b> dan isi alasan. Saldo rekening dikurangi lagi dan uang tunai dikembalikan ke akun asal, lalu tanyakan ke petugas.</li></ol>' +
  '<p class="mu">Semua setoran (menunggu, dikonfirmasi, ditolak) tercatat di halaman Setor beserta petugas, waktu, dan siapa yang mengonfirmasi. Owner tetap bisa setor sendiri lewat <b>Keuangan → 🏧 Setor tunai ke rekening</b>.</p>');
G('cocok', 'Uang', 'Menyamakan saldo dengan uang asli', 'boss', 'finance',
  '<ul><li><b>Keuangan → Akun → Cocokkan saldo</b>: isi saldo sebenarnya (hitung uang / lihat m-banking). Selisih dicatat sebagai koreksi.</li>' +
  '<li><b>Keuangan → Cocokkan mutasi bank</b>: unggah CSV mutasi BRImo (e-Statement → CSV) atau Mandiri, atau tempel teksnya. Aplikasi menandai yang cocok, yang belum dicatat, dan yang tidak ada di bank.</li>' +
  '<li>Sebelum memakai koreksi, cari dulu transaksi yang lupa dicatat.</li></ul>');
G('kas', 'Uang', 'Pengeluaran, setor modal, ambil pribadi, pindah dana', 'boss', 'finance',
  '<ul><li><b>− Pengeluaran operasional</b>: listrik, gaji, plastik, dll. Mengurangi laba.</li>' +
  '<li><b>+ Setor modal</b>: uang owner masuk ke usaha (bukan omzet). <b>− Ambil pribadi</b>: uang usaha dipakai pribadi (bukan biaya).</li>' +
  '<li><b>⇄ Pindah dana</b>: misal setor uang laci ke BRI.</li>' +
  '<li><b>🏧 Setor tunai ke rekening</b>: uang tunai owner disetor lewat ATM / teller. Pilih dari (Kas Owner) dan ke rekening, isi jumlah dan biaya admin (kalau ada). Saldo rekening bertambah; biaya admin masuk pengeluaran.</li>' +
  '<li>Pengeluaran kecil dari laci selama shift: <b>Laci kasir → Pengeluaran laci</b>.</li></ul>');
G('prive', 'Uang', 'Uang keluar dari rekening yang bukan untuk toko', 'boss', 'finance',
  '<p>Contoh: kebutuhan pribadi/keluarga, bayar cicilan pribadi, sumbangan pribadi yang memakai rekening atau laci toko.</p>' +
  '<ol><li>Buka <b>Keuangan</b> → <b>− Ambil pribadi</b>.</li>' +
  '<li>Isi jumlah, pilih <b>Dibayar dari</b> (rekening BRI/Mandiri atau laci), tanggal, dan keterangan (misal "bayar sekolah anak").</li>' +
  '<li>Simpan → saldo rekening berkurang, tetapi <b>tidak dihitung sebagai biaya toko</b>, jadi laba bersih tetap akurat.</li></ol>' +
  '<p>Bedakan dengan:</p><ul><li><b>Pengeluaran operasional</b> — listrik, gaji, plastik, bensin antar (mengurangi laba).</li>' +
  '<li><b>Pembelian / bayar utang supplier</b> — lewat menu Pembelian.</li>' +
  '<li><b>⇄ Pindah dana</b> — uang hanya pindah antar-akun toko (rekening ke laci, BRI ke Mandiri).</li>' +
  '<li><b>Bayar pinjaman</b> — cicilan utang toko ke orang lain (lihat topik Pinjaman).</li></ul>' +
  '<p class="mu">Total yang sudah diambil pribadi terlihat di Keuangan (bagian modal: "diambil (prive)"). Kalau uang dikembalikan ke toko, catat sebagai <b>+ Setor modal</b>.</p>');

G('ringkasan-laba', 'Laporan', 'Ringkasan laba: operasional, ambil pribadi, dan sisa laba', 'boss', 'finance',
  '<p>Buka <b>Keuangan → Ringkasan</b>. Kartu <b>Ringkasan laba</b> ada tepat di bawah saldo akun. Pilih periode di atasnya (Hari ini, Bulan ini, Bulan lalu, atau rentang tanggal).</p>' +
  '<ul><li><b>Laba kotor</b> = omzet − modal barang yang terjual.</li>' +
  '<li><b>Biaya operasional (termasuk gaji)</b>: tekan tulisannya untuk melihat rincian per kategori. Tekan nama kategori untuk melihat tiap pengeluaran (tanggal, keterangan, dibayar dari akun mana).</li>' +
  '<li><b>Laba bersih</b> = laba kotor − operasional − komisi − barang rusak/hilang + pemasukan lain.</li>' +
  '<li><b>Diambil pribadi owner: uang</b>: semua catatan <b>Ambil pribadi</b>, baik dari Kas Owner, Laci Kasir, maupun rekening. Di bawahnya tampil rincian per akun. Tekan tulisannya untuk melihat daftarnya.</li>' +
  '<li><b>Diambil pribadi owner: barang</b>: barang toko yang diambil untuk pribadi, dinilai dengan harga modal.</li>' +
  '<li><b>Sisa laba</b> = laba bersih − uang pribadi − barang pribadi. Kalau <b>plus</b>, laba itu tetap tinggal di toko dan menambah modal. Kalau <b>minus</b>, owner mengambil lebih dari laba, jadi modal toko berkurang.</li></ul>' +
  '<p>Tombol <b>Salin</b> dan <b>WhatsApp</b> mengirim ringkasan ini ke grup.</p>' +
  '<p class="mu">Supaya angkanya benar, pengeluaran pribadi selalu dicatat sebagai <b>Ambil pribadi</b> (bukan operasional), dan barang yang dibawa pulang dicatat lewat <b>👤 Ambil barang pribadi</b>.</p>');
G('laba-bersih', 'Laporan', 'Melihat laba bersih', 'boss', 'reports',
  '<ul><li><b>Laporan → Laba rugi</b> (paling lengkap): pilih periode. Omzet bersih − HPP = <b>Laba kotor</b>, lalu − barang rusak − komisi − biaya per kategori + pemasukan lain = <b>LABA BERSIH</b>. Ada tombol ⬇ CSV.</li>' +
  '<li><b>Laporan → 📅 Tutup bulan</b>: ringkasan bulanan termasuk laba bersih &amp; modal berputar, bisa dikirim ke WhatsApp.</li>' +
  '<li><b>Dashboard</b>: kartu Omzet bulan ini menampilkan laba bersih bulan berjalan.</li></ul>' +
  '<p>Tidak mengurangi laba: pembelian stok (baru menjadi HPP saat terjual), bayar utang supplier, uang muka pre-order, setor modal, ambil pribadi, dan pindah dana. Catat semua biaya lewat <b>+ Pengeluaran</b> atau <b>Pengeluaran laci → Operasional</b> supaya laba akurat.</p>');
G('ambil-laba', 'Uang', 'Mengambil laba bersih harian dari kas', 'boss', 'finance',
  '<p><b>1. Lihat laba hari ini</b>: <b>Laporan → Laba rugi</b>, periode <b>Hari ini</b> (atau Kemarin, kalau diambil esok pagi). Pakai angka <b>LABA BERSIH</b> (sudah dikurangi HPP, pengeluaran, barang rusak).</p>' +
  '<p><b>2. Cek uang yang tersedia</b> (Keuangan → Ringkasan). Laba ≠ uang tunai: laba bisa masih berupa piutang pelanggan, dana QRIS belum cair, atau sudah dipakai belanja stok/bayar supplier. Jangan mengambil dari <b>modal kembalian laci</b> atau uang untuk utang supplier yang jatuh tempo.</p>' +
  '<p><b>3. Catat pengambilannya</b>: <b>Keuangan → − Ambil pribadi</b> → jumlah = laba yang diambil, <b>Dibayar dari</b> = akun asal uang (biasanya <b>Kas Owner</b> dari setoran kasir, atau rekening), keterangan misal "Ambil laba 18/12".</p>' +
  '<ul><li>Saldo akun berkurang, <b>laba tidak berubah</b> (ambil pribadi bukan biaya toko).</li>' +
  '<li>Total yang sudah diambil terlihat di Keuangan (bagian modal: "diambil (prive)") dan di Laporan → Arus kas bagian Pendanaan.</li></ul>' +
  '<p><b>Mau disisihkan dulu, belum dipakai pribadi?</b> Buat akun <b>Dana laba</b> (jenis Kas atau Bank) lalu pakai <b>⇄ Pindah dana</b> setiap hari. Uangnya masih tercatat milik toko; saat benar-benar diambil, catat <b>Ambil pribadi</b> dari akun Dana laba.</p>' +
  '<p class="mu">Saran: ambil sebagian laba (misal 50–70%) dan biarkan sisanya menambah modal berputar, terutama selama utang supplier masih besar. Cek tiap akhir bulan di 📅 Tutup bulan.</p>' +
  '<h4>Mau mengambil dari laba kotor?</h4><p>Laba kotor belum dikurangi gaji, listrik, sewa, dan operasional. Kalau semua diambil, biaya-biaya itu nanti dibayar dari modal, dan modal berputar menyusut. Contoh: laba kotor Rp15 juta − operasional Rp6 juta = <b>laba bersih Rp9 juta</b> (yang aman diambil). Kalau tetap mengambil harian dari laba kotor, ambil sebagian saja (misal 50%), lalu cocokkan di Tutup bulan.</p>' +
  '<p>Kalau uangnya diambil langsung dari laci: <b>Pengeluaran laci → 👤 Kebutuhan pribadi owner</b>.</p>');

G('pinjaman-hapus', 'Uang', 'Menghapus pinjaman atau cicilan yang salah input', 'boss', 'finance',
  '<h4>Salah satu cicilan saja</h4><ol><li>Buka <b>Keuangan → Pinjaman</b>, tekan <b>Riwayat</b> pada pinjaman itu.</li><li>Tekan <b>✕</b> di baris pembayaran yang salah, lalu <b>Batalkan</b>.</li></ol>' +
  '<p>Uangnya kembali ke akun asal dan sisa pinjaman naik lagi. Setelah itu catat ulang pembayaran yang benar lewat <b>Bayar</b>.</p>' +
  '<h4>Seluruh pinjaman</h4><ol><li>Buka <b>Riwayat</b> orang itu, tekan <b>✕</b> di baris <b>Pinjam</b> yang salah.</li><li>Baca keterangannya, lalu <b>Batalkan</b>.</li></ol>' +
  '<p>Uang pinjaman yang dulu masuk dikurangi kembali dari akunnya. Semua cicilan yang sudah dicatat (beserta bunganya) ikut dibatalkan dan uangnya kembali ke akun asal. Pinjaman hilang dari daftar. Semuanya tercatat di riwayat akun dan log aktivitas.</p>' +
  '<p class="mu">Hanya owner/manager. Kalau yang salah hanya jumlah atau nama, batalkan lalu catat ulang dengan <b>+ Terima pinjaman</b> (atau <b>+ Pinjaman lama</b> kalau uangnya masuk sebelum memakai aplikasi).</p>');
G('pinjaman', 'Uang', 'Pinjaman toko & cicilannya', 'boss', 'finance',
  '<p>💵 <b>Uangnya sudah keluar lewat catatan lain</b> (misalnya karyawan mencatat <b>pengeluaran pribadi owner</b> dari laci untuk membayar utang ini): jangan tekan Bayar, nanti dobel. Tekan <b>Sudah dibayar dari catatan lain</b> di baris orangnya, lalu pilih catatan pengeluarannya. Catatan itu diubah jadi bayar pinjaman: sisa pinjaman berkurang, saldo laci/rekening tidak berubah lagi, dan tidak lagi dihitung sebagai pengeluaran pribadi. Salah pilih? Di Riwayat tekan ✕ pada pembayaran itu: catatan kembali jadi pengeluaran semula.</p>' +
  '<p>👥 <b>Pinjaman dari orang yang sama digabung jadi satu baris</b> (total pinjaman, dibayar, sisa, jatuh tempo terdekat). <b>Riwayat</b> menampilkan setiap pinjaman (#1, #2, …) dan setiap pembayaran berurutan dengan sisa berjalan. <b>Bayar</b> otomatis melunasi pinjaman terlama dulu. Salah input: di Riwayat tekan ✕ pada baris pinjaman atau pembayaran yang salah, atau tekan <b>🗑 Hapus</b> di baris orangnya untuk menghapus semua pinjaman orang itu sekaligus (saldo akun ikut dikembalikan).</p>' +
  '<p>🔁 <b>Pinjam lagi dari orang yang sama:</b> tekan <b>+ Pinjam lagi</b> di baris pemberi pinjaman, atau tekan <b>+ Terima pinjaman</b> lalu pilih nama di <b>Pemberi pinjaman yang sudah terdata</b>. Nama & nomor WA terisi otomatis, dan tampil total pinjaman sebelumnya dari orang itu. Pinjaman baru dicatat terpisah dengan cicilan dan jatuh tempo sendiri.</p>' +
  '<ul><li><b>Keuangan → Pinjaman → + Terima pinjaman</b>: nama, WA, jumlah, akun tujuan, jatuh tempo. Bukan omzet.</li>' +
  '<li><b>Bayar</b>: pokok mengurangi sisa pinjaman (bukan biaya); bunga diisi terpisah dan menjadi biaya.</li>' +
  '<li>Pinjaman sebelum pakai aplikasi: <b>+ Pinjaman lama</b> (saldo tidak berubah).</li></ul>');
G('impor-hapus', 'Uang', 'Menghapus satu barang / satu nota dari file impor penjualan lama', 'boss', 'pos',
  '<ol><li>Buka <b>Kasir → Impor penjualan</b>. Di <b>Riwayat impor</b>, tekan <b>👁 Lihat isi</b> pada file yang dimaksud.</li>' +
  '<li>Ketik nama barang, pelanggan, atau tanggal di kolom cari, lalu tekan notanya.</li>' +
  '<li>Di detail nota:<ul><li>Tekan <b>🗑</b> di baris barang untuk menghapus <b>satu barang</b> saja. Isi alasan, lalu <b>Hapus barang</b>.</li>' +
  '<li>Tekan <b>Batalkan</b> untuk menghapus <b>seluruh nota</b> (dipakai juga kalau barangnya tinggal satu).</li></ul></li></ol>' +
  '<p>Karena ini data lama, <b>stok dan saldo tidak berubah</b> (memang tidak pernah berubah saat impor). Yang berubah: total nota, omzet, dan laba di laporan; piutang pelanggan ikut turun kalau notanya tempo. Barang yang dihapus tetap tercatat di detail nota (🗑 Barang yang dihapus) dan di log aktivitas.</p>' +
  '<p class="mu">Kalau hampir semua isi file salah, lebih cepat pakai <b>Batalkan … transaksi</b> di riwayat impor, perbaiki filenya, lalu impor ulang.</p>');
G('data-lama', 'Uang', 'Memasukkan transaksi yang sudah lewat', 'boss', 'pos',
  '<ul><li><b>Penjualan lama</b>: Kasir → masukkan barang → <b>Bayar → 📅 Transaksi tanggal lalu</b>. Centang "Stok & uangnya sudah termasuk stok/saldo awal" bila memang sudah: penjualan masuk laporan omzet/laba tanggal itu, tetapi <b>stok, laci, dan rekening tidak berubah</b>. Tidak dicentang = stok berkurang & uang masuk seperti penjualan biasa, hanya tanggalnya mundur.</li>' +
  '<li><b>Pembelian lama / utang lama</b>: Pembelian → isi <b>📅 Tanggal barang diterima</b> → centang "Barang ini sudah termasuk stok".</li>' +
  '<li><b>Banyak penjualan dari spreadsheet</b>: Kasir → <b>📥 Impor penjualan lama</b>. Salah impor? Batalkan lewat <b>Riwayat impor</b>, lalu impor ulang.</li>' +
  '<li>Setelah semua data lama masuk, lakukan <b>stock opname</b> sekali dan <b>cocokkan saldo</b>.</li></ul>');

/* ---------- Laporan ---------- */
G('tutup-bulan', 'Laporan', 'Tutup bulan: omzet, laba, gaji, laci, modal berputar', 'boss', 'reports',
  '<p><b>Laporan → 📅 Tutup bulan</b> (pilih <i>Bulan ini</i> / <i>Bulan lalu</i> / rentang tanggal). Satu halaman berisi:</p><ol>' +
  '<li><b>Penjualan & laba</b>: omzet, HPP, laba kotor, biaya operasional per kategori, <b>gaji pegawai</b> (pengeluaran kategori Gaji, termasuk kasbon), laba bersih.</li>' +
  '<li><b>Pengeluaran laci kasir</b> sebulan, dirinci per keperluan. Setoran uang besar ke owner tidak dihitung (hanya pindah tempat).</li>' +
  '<li><b>Uang pribadi owner</b>: prive & setor modal.</li>' +
  '<li><b>Modal berputar</b> (posisi hari ini): uang tunai + rekening + QRIS belum cair + stok + piutang − utang supplier − utang perorangan.</li></ol>' +
  '<p>Modal berputar selalu posisi <b>saat dibuka</b>, jadi buka halaman ini di hari terakhir bulan lalu tekan <b>Kirim ke WhatsApp</b> atau <b>Cetak</b> sebagai arsip. Supaya gaji terpisah dari operasional, catat gaji dengan kategori <b>Gaji</b>.</p>');
G('laporan', 'Laporan', 'Membaca laporan', 'boss', 'reports',
  '<ul><li><b>Omzet</b>: penjualan harian/mingguan/bulanan/tahunan.</li>' +
  '<li><b>Rekap penjualan</b>: per hari, minggu, bulan, tahun; per produk, kategori, atau supplier; bisa diunduh CSV.</li>' +
  '<li><b>Jam ramai</b>: kapan pembeli banyak dan sepi (peta hari × jam).</li>' +
  '<li><b>Laba rugi</b>: omzet − HPP = laba kotor; − pengeluaran = laba bersih. <b>Arus kas</b>: uang masuk & keluar per akun.</li>' +
  '<li><b>Produk</b>: terlaris, margin tertinggi, lambat terjual. <b>Persediaan</b>: nilai stok & perputaran. <b>Utang & piutang</b>: umur tagihan.</li>' +
  '<li>Atur rentang tanggal di bagian atas setiap laporan.</li></ul>');

/* ---------- Karyawan & toko ---------- */
G('tugas', 'Karyawan & toko', 'Tugas, checklist & SOP', 'all', 'mytasks',
  '<ul><li><b>Tugas saya</b>: centang tugas yang selesai. Tugas kebersihan perlu foto; stock opname perlu isi jumlah fisik.</li>' +
  '<li><b>Operasional</b>: checklist buka & tutup toko setiap hari.</li>' +
  '<li><b>SOP & alur kerja</b>: baca langkahnya, lalu tekan <b>"Saya sudah membaca & paham"</b>.</li>' +
  '<li>Owner/manager memberi tugas dan menilai hasil di <b>Kontrol tugas</b> (✔ OK / ↺ Ulangi).</li></ul>');
G('kasbon', 'Karyawan & toko', 'Kasbon karyawan', 'all', 'kasbon',
  '<ul><li>Karyawan: <b>Kasbon → Ajukan</b>, isi jumlah dan alasan.</li>' +
  '<li>Owner/manager menyetujui → uang keluar tercatat, dan kasbon masuk ke aplikasi absensi sebagai potongan gaji.</li>' +
  '<li>Saat gajian, catat <b>sisa gaji</b> saja sebagai pengeluaran.</li></ul>');
G('absensi-gaji', 'Karyawan & toko', 'Sambungan absensi: gaji berjalan, kasbon & sisa gaji', 'boss', 'kasbon',
  '<table><tr><th>Data</th><th>Arah</th><th>Keterangan</th></tr>' +
  '<tr><td>Kasbon uang & barang</td><td>Toko → Absensi</td><td>Otomatis memotong gaji di rekap absensi</td></tr>' +
  '<tr><td>Jam kerja & gaji per jam</td><td>Absensi → Toko</td><td>Dipakai menghitung <b>gaji berjalan</b> bulan ini</td></tr>' +
  '<tr><td>Sisa gaji</td><td>Dihitung di toko</td><td>Gaji berjalan − kasbon</td></tr></table>' +
  '<h4>Menyambungkan (sekali saja, akun owner)</h4><ol><li>Buka <b>Kasbon</b> → kartu <b>Sambungan ke aplikasi absensi</b> → <b>Sambungkan ke absensi</b>, masuk dengan Gmail owner yang sama dengan di aplikasi absensi.</li>' +
  '<li>Cek daftar <b>Pasangan karyawan ↔ absensi</b>. Biasanya otomatis lewat email; kalau belum cocok, pilih manual.</li></ol>' +
  '<h4>Melihat gaji</h4><p>Di <b>Kasbon → Rekap bulan ini</b>: per karyawan tampil <b>Kasbon (toko)</b>, <b>Gaji berjalan</b>, <b>Kasbon di absensi</b>, dan <b>Sisa gaji</b> (yang dibayar akhir bulan). Di riwayat kasbon, kolom <b>Absensi</b> menunjukkan ✔ terkirim / belum.</p>' +
  '<ul><li>Selama aplikasi owner terbuka (halaman apa pun), kasbon yang belum terkirim dikirim otomatis dalam 1 menit.</li>' +
  '<li><b>Rincian jam masuk/pulang per hari</b> hanya ada di aplikasi absensi; toko membaca totalnya saja (bulan berjalan).</li>' +
  '<li><b>Shift kasir ≠ absen.</b> Membuka shift di toko tidak menggantikan absen masuk/pulang di aplikasi absensi.</li>' +
  '<li>Setelah membayar gaji akhir bulan, catat <b>sisa gaji</b> di <b>Keuangan → + Pengeluaran</b>, kategori <b>Gaji</b>, supaya Tutup bulan benar.</li></ul>');
G('antar', 'Karyawan & toko', 'Pengantaran pesanan', 'all', 'antar',
  '<ol><li><b>Antar</b>: pilih pesanan siap antar atau <b>+ Antar</b>.</li><li><b>Berangkat</b>: isi penerima, alamat, pengantar, ongkir.</li>' +
  '<li><b>Sudah sampai / Gagal</b>: foto bukti, uang tagihan yang dibawa, biaya jalan. Uang otomatis masuk laci.</li></ol>');
G('akses', 'Karyawan & toko', 'Peran & hak akses karyawan', 'boss', 'settings',
  '<ul><li>Tiga peran: <b>Owner</b> (semua), <b>Manager</b> (menu yang diizinkan), <b>Karyawan</b> (kasir, tugas, SOP, barang masuk, dll).</li>' +
  '<li>Daftarkan Gmail karyawan di <b>Pengaturan → Pengguna & hak akses</b> dan di <b>Karyawan → Data karyawan</b>.</li>' +
  '<li>Centang menu yang boleh dibuka tiap peran, dan apakah boleh melihat harga modal/laba.</li>' +
  '<li>Setiap kasir sebaiknya login dengan akunnya sendiri supaya laporan shift mencatat nama yang benar.</li></ul>');

/* ---------- halaman ---------- */
function guideFor() { return GUIDE.filter(function (g) { return g.who === 'all' || isBoss(); }); }
page('panduan', {
  title: 'Panduan', short: 'Panduan', icon: '📖',
  render: function (q) {
    var list = guideFor();
    if (q.t) {
      var i = list.map(function (g) { return g.id; }).indexOf(q.t), g = list[i];
      if (g) {
        var prev = list[i - 1], next = list[i + 1];
        return '<div class="card" style="max-width:820px"><div class="row"><a class="btn o sm" href="' + link('panduan', q.pg ? { pg: q.pg } : {}) + '">← Semua panduan</a><span class="sp"></span><span class="tag">' + esc(g.cat) + '</span></div>' +
          '<h2 style="margin:12px 0 8px">' + esc(g.title) + '</h2>' +
          '<div class="row" style="margin:0 0 10px;gap:6px"><a class="btn g sm" target="_blank" rel="noopener" href="' + esc(waShare(guideText(g))) + '">💬 Bagikan ke WhatsApp</a><button class="btn o sm" data-act="guideCopy" data-id="' + g.id + '">📋 Salin</button></div>' +
          '<div class="guide">' + g.html + '</div>' +
          '<div class="row" style="margin-top:12px"><a class="btn g sm" target="_blank" rel="noopener" href="' + esc(waShare(guideText(g))) + '">💬 Bagikan ke WhatsApp</a><button class="btn o sm" data-act="guideCopy" data-id="' + g.id + '">📋 Salin teks tutorial</button></div>' +
          (g.pg && PAGES[g.pg] && can(g.pg) && g.pg !== 'panduan' ? '<p style="margin-top:14px"><a class="btn" href="#/' + g.pg + '">Buka menu ' + esc(PAGES[g.pg].title) + ' →</a></p>' : '') +
          '<div class="row" style="margin-top:16px;border-top:1px solid var(--line);padding-top:10px">' + (prev ? '<a href="' + link('panduan', { t: prev.id }) + '">← ' + esc(prev.title) + '</a>' : '') + '<span class="sp"></span>' + (next ? '<a href="' + link('panduan', { t: next.id }) + '">' + esc(next.title) + ' →</a>' : '') + '</div></div>';
      }
    }
    var h = '<div class="card"><input id="gdQ" type="search" placeholder="🔍 Cari panduan, misal: QRIS, shift, telur pecah, satuan…" style="font-size:16px"><div style="margin-top:10px">' + guideChips(q.c) + '</div><p class="mu" style="margin:8px 0 0">Tombol <b>❓</b> di kanan atas setiap halaman membuka panduan untuk halaman itu.</p></div>';
    var here = q.pg ? list.filter(function (g) { return g.pg === q.pg; }) : [];
    function item(g) { var txt = (g.title + ' ' + g.html.replace(/<[^>]+>/g, ' ')).toLowerCase(); return '<a class="gdI" data-s="' + esc(txt) + '" href="' + link('panduan', { t: g.id, pg: q.pg || '' }) + '" style="display:block;padding:10px 12px;border:1px solid var(--line);border-radius:10px;margin-bottom:8px;color:inherit;text-decoration:none"><b>' + esc(g.title) + '</b><div class="mu" style="font-size:12px">' + esc(g.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 110)) + '…</div></a>'; }
    if (here.length && PAGES[q.pg]) h += '<div class="card" style="border-left:4px solid var(--gold)"><h3>Untuk halaman ' + esc(PAGES[q.pg].title) + '</h3>' + here.map(item).join('') + '</div>';
    GUIDE_CATS.forEach(function (c) {
      if (q.c && q.c !== c) return;
      var gs = list.filter(function (g) { return g.cat === c; }); if (!gs.length) return;
      h += '<div class="card gdC"><h3>' + GUIDE_ICON[c] + ' ' + esc(c) + '</h3>' + gs.map(item).join('') + '</div>';
    });
    h += '<div class="card gdNone" hidden>' + empty('Tidak ada panduan yang cocok') + '</div>';
    return h;
  },
  after: function () {
    var qi = $('gdQ'); if (!qi) return;
    qi.oninput = function () {
      var t = qi.value.trim().toLowerCase(), any = false;
      document.querySelectorAll('.gdC').forEach(function (c) {
        var vis = 0; c.querySelectorAll('.gdI').forEach(function (a) { var ok = !t || t.split(/\s+/).every(function (w) { return a.dataset.s.indexOf(w) >= 0; }); a.hidden = !ok; if (ok) vis++; });
        c.hidden = !vis; if (vis) any = true;
      });
      document.querySelector('.gdNone').hidden = any;
    };
  }
});

/* menu samping: satu tombol Panduan yang bisa dibuka per kategori */
function navGuide() {
  var on = CUR.page === 'panduan', open = localStorage.getItem('bt_nav_guide') !== '0';
  var h = '<a href="' + link('panduan', {}) + '" class="' + (on && !CUR.q.c && !CUR.q.t ? 'on' : '') + '"><span>📖</span><span>Semua panduan</span>' +
    '<span class="n" data-act="navGuide" title="Buka/tutup kategori" style="background:rgba(255,255,255,.14);padding:2px 8px;cursor:pointer">' + (open ? '▾' : '▸') + '</span></a>';
  if (open) {
    var tc = CUR.q.t ? (GUIDE.filter(function (g) { return g.id === CUR.q.t; })[0] || {}).cat : '';
    h += guideCats().map(function (c) {
      var cur = on && (CUR.q.c === c || tc === c);
      return '<a href="' + link('panduan', { c: c }) + '" class="' + (cur ? 'on' : '') + '" style="padding:6px 10px 6px 34px;font-size:14px"><span>' + GUIDE_ICON[c] + '</span><span>' + esc(c) + '</span></a>';
    }).join('');
  }
  return h;
}
ACT.navGuide = function (el, e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  localStorage.setItem('bt_nav_guide', localStorage.getItem('bt_nav_guide') === '0' ? '1' : '0');
  renderNav();
};

// ubah panduan (HTML) jadi teks WhatsApp: *tebal*, poin bernomor, tanpa tag
function guideText(g) {
  var h = g.html, n = 0;
  h = h.replace(/<h4[^>]*>([\s\S]*?)<\/h4>/g, '\n\n*$1*\n');
  h = h.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/g, function (m, inner) { n = 0; return '\n' + inner.replace(/<li[^>]*>/g, function () { n++; return '\n' + n + '. '; }) + '\n'; });
  h = h.replace(/<li[^>]*>/g, '\n• ').replace(/<\/(li|ul|ol)>/g, '');
  h = h.replace(/<tr[^>]*>/g, '\n').replace(/<\/t[dh]>\s*<t[dh][^>]*>/g, ' | ');
  h = h.replace(/<br\s*\/?>/g, '\n').replace(/<p[^>]*>/g, '\n\n').replace(/<\/p>/g, '');
  h = h.replace(/<b>([\s\S]*?)<\/b>/g, '*$1*').replace(/<i>([\s\S]*?)<\/i>/g, '_$1_');
  h = h.replace(/<[^>]+>/g, '');
  var d = document.createElement('textarea'); d.innerHTML = h; h = d.value;
  h = h.replace(/\*\s*\*/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return '*📖 PANDUAN ' + S().storeName + '*\n*' + g.title + '*\n\n' + h;
}
ACT.guideCopy = function (el) {
  var g = GUIDE.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!g) return;
  var t = guideText(g);
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Tutorial disalin, tinggal tempel di WhatsApp'); }, function () {
    modal('Salin tutorial', '<textarea style="width:100%;height:320px">' + esc(t) + '</textarea><p class="mu">Tekan lama lalu pilih Salin semua.</p>');
  });
};
