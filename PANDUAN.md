# BRAS TELUR – Sistem Toko

Aplikasi toko untuk HP dan laptop: kasir (POS), produk, persediaan, pembelian & supplier, keuangan, pelanggan (CRM), reseller & dropship, pemasaran, karyawan, operasional, laporan, dan pengaturan.

Aplikasi ini **terpisah total dari aplikasi Absensi**: repositori, database Firebase, dan alamat webnya berbeda.

- **Tempat data:** Firebase (Google), project BARU khusus toko
- **Login:** akun Google (Gmail)
- **Alamat aplikasi:** GitHub Pages
- **Coba dulu tanpa pemasangan:** selama `config.js` belum diisi, aplikasi berjalan dalam **mode demo** dengan contoh data 30 hari. Data demo hanya tersimpan di browser itu.

## Isi folder

| File | Fungsi |
|---|---|
| `index.html`, `styles.css` | Tampilan aplikasi |
| `js/core.js` | Database, login, hak akses, navigasi |
| `js/logic.js` | **Aturan bisnis**: penjualan, pembelian, stok, HPP, kas (semua modul terhubung di sini) |
| `js/p-*.js` | Halaman tiap menu |
| `js/demo.js` | Contoh data untuk mode demo |
| `config.js` | **Pengaturan** (kunci Firebase, email owner, nama toko) |
| `firestore.rules` | **Aturan keamanan data** (ditempel di Firebase) |
| `google-sheets/Code.gs` | Skrip untuk menyambungkan ke Google Sheets |
| `manifest.json`, `sw.js`, `icon-*.png` | Supaya bisa dipasang di HP/laptop dan tetap terbuka saat internet putus |

## Langkah pemasangan (sekali saja)

### A. Firebase (tempat data) – buat project BARU
1. Buka https://console.firebase.google.com, lalu masuk dengan Gmail owner.
2. **Create a project** dengan nama `brastelur-toko`. **Jangan** pakai project absensi.
3. Buka **Build → Authentication → Get started**, lalu aktifkan **Google** (**Enable → Save**).
4. Buka **Build → Firestore Database → Create database**. Pilih lokasi `asia-southeast2 (Jakarta)` dan **production mode**.
5. Buka tab **Rules**, hapus semua isinya, lalu tempel isi file `firestore.rules`. Ganti `superteambrastelur@gmail.com` kalau Gmail owner berbeda, lalu klik **Publish**.
6. Buka ⚙️ **Project settings**, gulir ke **Your apps**, lalu klik ikon **`</>`** (Web). Beri nama dan klik **Register app**. Salin isi `firebaseConfig` ke `config.js`.
7. Pastikan email owner di `config.js` (`OWNER_EMAILS`) sama dengan email di `firestore.rules`.
8. **Sambungan kasbon ke absensi:** `config.js` sudah berisi `ABSENSI_FIREBASE_CONFIG` (project `absensi-pegawai-fa696`). Biarkan apa adanya. Di Firebase Console project **absensi**, buka **Authentication → Settings → Authorized domains** dan pastikan `NAMA-AKUN.github.io` sudah ada.

### B. GitHub Pages (alamat aplikasi)
1. Repositori ini dibuat **privat**. GitHub Pages gratis hanya untuk repositori **publik**, jadi buka **Settings → General → Danger Zone → Change visibility → Public**. Kunci Firebase di `config.js` memang aman untuk publik; data dilindungi oleh `firestore.rules` dan login.
2. Buka **Settings → Pages**. Di **Source** pilih *Deploy from a branch*, branch `main`, folder `/ (root)`, lalu **Save**.
3. Tunggu 1–2 menit. Alamatnya akan menjadi `https://NAMA-AKUN.github.io/brastelur-toko/`.
4. Kembali ke Firebase: **Authentication → Settings → Authorized domains → Add domain**, lalu isi `NAMA-AKUN.github.io`.

### C. Pasang di HP dan laptop
- **Android (Chrome):** buka alamat aplikasi, ketuk menu ⋮, lalu **Tambahkan ke layar utama / Install app**.
- **iPhone (Safari):** ketuk tombol Bagikan, lalu **Tambah ke Layar Utama**.
- **Laptop (Chrome/Edge):** klik ikon install ⊕ di ujung kanan kolom alamat.

### D. Pengaturan awal di aplikasi (login sebagai owner)
1. **Keuangan → Akun & rekonsiliasi:** buat akun, misalnya *Laci Kasir* (laci), *Kas Owner* (kas), *BCA* dan *BRI* (rekening bank), *QRIS belum cair* (jenis "Dana belum cair"), lengkap dengan saldo awalnya. Untuk akun QRIS isi rekening tujuan pencairan dan potongan MDR. Atur akun bawaan untuk Tunai, Transfer, dan QRIS.
   Isi juga **Pengaturan → Toko → No. WA owner untuk laporan** dan **lebar kertas printer**.
2. **Pengaturan → Satuan, kategori, kanal:** sesuaikan daftar satuan, kategori, dan sumber penjualan.
3. **Pembelian → Supplier:** masukkan data supplier.
4. **Produk:** masukkan produk beserta satuan, harga, dan stok minimum. Isi **stok awal** untuk barang yang sudah ada di toko.
5. **Pengaturan → Pengguna & hak akses:** tambahkan Gmail karyawan beserta perannya (Manager atau Karyawan).
6. **Karyawan → Data karyawan:** isi email yang sama untuk setiap karyawan, supaya menu *Tugas saya* menampilkan tugas miliknya.
7. **SOP & alur kerja:** periksa SOP contoh, ubah sesuai cara kerja toko Anda.

## Peran pengguna

| Peran | Bisa membuka | Tampilan |
|---|---|---|
| **Owner** | Semua menu, termasuk Pengaturan dan hak akses | Dashboard lengkap di HP, tablet, laptop |
| **Manager** | Semua menu kecuali Pengaturan; melihat modal & laba | Dashboard lengkap di HP, tablet, laptop |
| **Karyawan** | Kasir, Barang masuk, Kasbon, Antar, Tugas saya, SOP, Operasional; **tidak** melihat modal & laba | Tanpa menu samping. Di HP menunya ada di **bar bawah layar** |

Isi menu untuk Manager dan Karyawan bisa diubah owner di **Pengaturan → Pengguna & hak akses** (Pengaturan dan hak akses selalu hanya untuk owner). Hanya Owner dan Manager yang bisa membatalkan atau meretur transaksi dan membayar supplier. Data transaksi tidak bisa dihapus siapa pun kecuali owner; transaksi yang salah **dibatalkan** supaya jejaknya tetap ada. Setiap perubahan tercatat di **Karyawan → Aktivitas transaksi**.

### Yang dikerjakan karyawan di aplikasi
- **Kasir:** melayani penjualan, menerima piutang, buka/tutup **Laci kasir**.
- **⚠️ Lapor rusak/hilang** (di layar Kasir): telur pecah, barang rusak, kedaluwarsa, atau hilang. Wajib menulis penyebab. Stok langsung berkurang dan owner/manager melihatnya di dashboard.
- **Tugas saya:** daftar tugas untuk dirinya dan untuk "Semua". Centang saat selesai; tugas harian muncul lagi setiap hari. Owner/manager melihat siapa yang mencentang dan jamnya di **Karyawan → Tugas**.
- **SOP:** membaca langkah kerja lalu menekan *Saya sudah membaca & paham*. Owner/manager melihat siapa yang belum membaca.
- **Operasional:** checklist buka/tutup toko, kebersihan, pengemasan & pengiriman.
- **📥 Barang masuk:** input barang dari supplier atau **dibeli dari warga**: penjual, jenis produk, jumlah & satuan, harga, deadline bayar (lunas / tempo / bayar sebagian dari laci), foto nota. Stok langsung bertambah, lalu muncul tombol **Kirim ke grup WhatsApp**. Pembelian yang diinput karyawan bertanda *belum dicek* sampai owner/manager menekan **✔ Sudah dicek** di detail pembelian.
- **Laci kasir → Laporan & ganti shift:** catat **− Pengeluaran laci** (wajib keterangan) selama shift. Saat ganti shift, hitung **uang besar** (disetor) dan **uang kecil** (tinggal di laci sebagai modal). Aplikasi menghitung selisih dan membuat laporan: pendapatan tunai, daftar pengeluaran, uang besar/kecil, penjualan per metode. Laporan bisa dikirim ke grup WA atau dicetak.
- **💵 Kasbon:** karyawan mengajukan jumlah dan keperluan. Owner/manager menyetujui di menu Kasbon.

- **🛵 Antar (laporan pengantaran):** pesanan yang punya alamat kirim muncul di *Pesanan siap diantar*; pesanan lain lewat **+ Antar**. Isi penerima, alamat, barang, pengantar (karyawan atau kurir luar), ongkir. Tekan **Berangkat & laporkan** (laporan ke grup WA). Setelah sampai tekan **✔ Sudah sampai**: foto bukti, uang tagihan nota yang belum lunas (otomatis melunasi piutang), ongkir tunai, biaya jalan (bensin/parkir, dari laci atau uang pribadi), jarak. Uang yang dibawa pulang masuk ke laci. Owner melihat rekap per pengantar: jumlah antar, gagal, rata-rata waktu, km, ongkir, biaya jalan, dan biaya yang perlu diganti.

### Uang tunai keluar dari laci padahal pelanggan bayar transfer/QRIS
Di jendela **Pembayaran** kasir, tekan **🛵 + Ongkir** atau **💸 Pelanggan minta uang tunai**:
- **Ongkir untuk kurir luar** (Gojek/Grab): pelanggan mentransfer harga barang + ongkir, kasir memberi ongkir tunai ke kurir dari laci.
- **Ongkir untuk pengantar toko**: ongkir dicatat sebagai pemasukan ongkir toko (tidak keluar dari laci).
- **Uang tunai diminta pelanggan** (misal untuk parkir): pelanggan mentransfer lebih, kasir memberi selisihnya tunai.

Aplikasi mencatat: rekening/QRIS bertambah sebesar seluruh transfer, laci berkurang sebesar uang tunai yang keluar. Omzet tetap hanya harga barang; bagian ini **bukan omzet dan bukan biaya**. Nota menampilkan ongkir, uang tunai, dan total bayar. Di laporan shift ada baris *Tunai keluar (dibayar pelanggan lewat transfer/QRIS)* supaya selisih laci tetap cocok. Kalau transaksinya dibatalkan, semuanya ikut dikembalikan.

Untuk pelanggan yang hanya ingin **menukar transfer menjadi uang tunai** (tanpa belanja), pakai **Laci kasir → ⇄ Tukar transfer jadi tunai** (bisa dengan biaya jasa).

⚠️ Dana QRIS biasanya cair besok. Uang tunai tetap keluar dari laci hari ini, jadi pastikan notifikasi pembayaran QRIS/transfer benar-benar sudah masuk sebelum memberikan uang.

### Kontrol tugas (owner/manager, juga dari HP)
Menu **Kontrol tugas** menampilkan tugas setiap karyawan per tanggal. Tombol *Beri tugas cepat* (kebersihan toko, stock opname telur, dll; daftarnya bisa diubah lewat **✎ Ubah daftar**) membuat tugas dalam satu ketukan.
- Tugas **📷 foto** hanya bisa diselesaikan dengan mengirim foto hasil kerja.
- Tugas **📋 hitung (stock opname)**: karyawan mengisi jumlah fisik per produk. Owner melihat selisihnya dan bisa menekan **Terapkan sebagai stock opname** supaya stok aplikasi disesuaikan.
- Hasil kerja diberi **✔ OK** atau **↺ Ulangi** (dengan catatan; tugas muncul lagi di HP karyawan).

### Kasbon tersambung ke absensi
1. Owner membuka menu **Kasbon** lalu menekan **Sambungkan** pada kartu *Sambungan ke aplikasi absensi* dan login dengan Gmail owner absensi (sekali per perangkat).
2. Cocokkan setiap karyawan toko dengan nama di absensi (otomatis lewat email; bisa diubah manual).
3. Saat kasbon disetujui: uang keluar dari akun yang dipilih (dicatat sebagai biaya kategori *Gaji*), lalu kasbon otomatis **ditulis ke aplikasi absensi** sehingga memotong *sisa gaji* di sana. Saat menyetujui, owner melihat gaji berjalan, kasbon bulan ini, dan sisa gaji karyawan itu.
4. Kasbon yang disetujui manager dikirim ke absensi saat owner membuka menu Kasbon berikutnya (hanya owner yang boleh menulis ke absensi).
5. Karena kasbon sudah dicatat sebagai biaya Gaji, saat gajian cukup catat **sisa gajinya** saja sebagai pengeluaran.

## Cara kerja yang penting dipahami

### Satu transaksi, semua bagian ikut berubah
Saat kasir menjual 1 kg kurma Ajwa, aplikasi otomatis:
1. mencatat transaksi penjualan,
2. mengurangi stok 1 kg (pergerakan stok jenis *Penjualan*),
3. menghitung HPP barang terjual,
4. menambah saldo akun sesuai metode bayar (tunai → laci, QRIS → akun QRIS, dst.),
5. menghitung laba kotor,
6. memperbarui data pelanggan (total belanja, poin, piutang) dan laporan.

### Stok selalu punya sumber
Stok tidak pernah diubah langsung. Setiap perubahan adalah satu catatan: pembelian, penjualan, batal, retur, rusak/pecah, kedaluwarsa, hilang, koreksi, stock opname, atau kemas ulang. Lihat di **Persediaan → Riwayat pergerakan**.

**Penyesuaian stok** (telur pecah, barang hilang): karyawan memakai tombol *Lapor rusak/hilang* di Kasir; owner/manager memakai tombol **±** di **Persediaan → Stok** (ada juga *koreksi kurang/lebih*). Nilainya (dengan HPP) masuk laporan laba rugi sebagai kerugian. Untuk menghitung ulang semua barang sekaligus, pakai **Stock opname**.

**Barang dibawa dulu, bayar menyusul:** stok langsung berkurang saat transaksi disimpan, karena barangnya memang sudah keluar dari toko. Sisa tagihan tercatat sebagai **piutang** pelanggan. Di layar bayar tekan **Bayar nanti (tempo)** (pelanggan wajib dipilih).

### Satuan bertingkat
Setiap produk punya **satuan dasar** (stok dihitung dalam satuan ini) dan satuan lain sebagai kelipatannya. Contoh:
- Telur: butir = 1, rak = 30 (kg = 16 kalau dijual per kg)
- Beras: kg = 1, liter = 0,8 (1 liter beras ± 0,8 kg; sesuaikan dengan timbangan Anda), karung = 25
- Minyak: botol = 1, dus = 6

Kasir bisa menjual dalam satuan apa saja dan stok otomatis dikonversi. Satuan dengan isi kurang dari 1 (misal ons = 0,1 kg, liter beras = 0,8 kg) juga bisa dipakai untuk menjual.

**Menambah jenis satuan:** di form produk, pilih **+ Satuan baru…** pada kolom satuan lalu ketik namanya (misal *sak*). Satuan baru otomatis masuk daftar. Daftar satuan juga bisa diubah di **Pengaturan → Daftar**.

### Kemas ulang (repacking)
Contoh: beli kurma Ajwa curah 100 kg, lalu dikemas menjadi pack 1 kg, 500 g, dan 250 g.
1. Buat produk curah (*Kurma Ajwa Curah*, satuan dasar kg) dan produk hasil (*Kurma Ajwa 500 g*, satuan dasar pack).
2. Buka **Persediaan → Kemas ulang**, pilih bahan dan jumlahnya, isi hasil per ukuran (isi per pack dalam kg: 1; 0,5; 0,25), lalu isi biaya kemasan dan tenaga.
3. Stok curah berkurang dan stok pack bertambah, jadi tidak ada stok ganda. Susut dihitung otomatis. HPP tiap pack = (biaya bahan + kemasan + tenaga) dibagi isi, jadi biaya susut ikut masuk ke harga pokok.

### HPP: metode FIFO (yang masuk duluan, keluar duluan)
Setiap kiriman barang disimpan sebagai **lot** dengan harga modalnya sendiri. Jadi satu produk **bisa punya dua (atau lebih) harga modal** sekaligus, tanpa perlu membuat produk baru.

Contoh: beli 20 pcs @ Rp10.000. Tersisa 5 pcs, lalu restock 20 pcs @ Rp12.000.
- Stok: 25 pcs = lot 1 (5 pcs @ 10.000) + lot 2 (20 pcs @ 12.000).
- Jual 10 pcs: 5 pcs diambil dari lot 1 dan 5 pcs dari lot 2, jadi HPP = 5×10.000 + 5×12.000 = **Rp110.000**.
- Sisa 15 pcs, semuanya modal 12.000.

**Cara input:** cukup catat pembelian baru di **Pembelian** dengan harga beli yang baru. Jangan mengubah harga modal di form produk. Lot bisa dilihat di **Persediaan → Stok → Lot** (atau tautan *lihat lot* di form produk). Kolom "HPP rata-rata" hanya ringkasan nilai stok yang tersisa.

Harga modal tiap lot **sudah termasuk** ongkos kirim, bongkar muat, dan biaya lain, dikurangi diskon supplier (dibagi ke setiap barang sesuai nilainya). Kemas ulang mengambil bahan dari lot terlama juga. Di rak, letakkan barang baru di belakang barang lama supaya fisiknya ikut FIFO.

### Omzet ≠ laba
- **Omzet** = penjualan bersih (tanpa pajak, dikurangi retur).
- **Laba kotor** = omzet − HPP.
- **Laba bersih** = laba kotor − barang rusak/kedaluwarsa/selisih opname − komisi reseller − biaya operasional + pemasukan lain.
- Setor modal, ambil pribadi (prive), pembelian stok, dan bayar utang **tidak** dihitung sebagai laba atau biaya.

### Pembayaran
- Satu transaksi bisa memakai beberapa metode sekaligus (misal tunai + QRIS).
- **Transfer** bisa ke rekening mana saja: di baris pembayaran pilih rekening tujuan (BCA, BRI, dst.). Daftar diambil dari semua akun berjenis *Rekening bank*.
- **QRIS** masuk ke akun *QRIS (belum cair)*, **bukan** langsung ke rekening bank. Saldo bank di aplikasi baru bertambah saat Anda menekan **Catat pencairan** (Keuangan → Ringkasan atau Akun) setelah dana benar-benar masuk; potongan MDR dicatat otomatis sebagai biaya. Dashboard mengingatkan selama masih ada dana belum cair. Simulasi saldo memperhitungkan dana ini pada hari pencairannya.
- **Saldo tidak sama dengan saldo asli?** Buka **Keuangan → Akun & rekonsiliasi → Cocokkan saldo**, isi saldo sebenarnya (dari mutasi bank atau hitung uang). Selisihnya dicatat sebagai *Koreksi*. Kalau selisih karena transaksi yang lupa dicatat, catat transaksinya dulu.
- Kalau dibayar kurang dan pelanggan dipilih, sisanya menjadi **piutang (tempo)** dengan tanggal jatuh tempo.
- Pembelian ke supplier bisa langsung lunas, dibayar sebagian, atau tempo, lalu dicicil di **Pembelian → Utang supplier**.
- **Piutang pelanggan** (Kasir → Piutang pelanggan) dikelompokkan per pelanggan. Tombol **Ingatkan via WA** membuka WhatsApp ke nomor pelanggan dengan rincian semua nota yang belum lunas dan nomor rekening toko.

### Laporan WhatsApp ke owner
**Grup WhatsApp:** WhatsApp tidak mengizinkan aplikasi mengirim langsung ke grup. Tombol *Kirim ke grup* membuka WhatsApp dengan pesan yang sudah terisi; pilih grup toko lalu tekan kirim.

Setelah barang supplier diterima atau supplier dibayar, muncul jendela laporan dengan tombol **Laporkan ke Owner** (ke nomor di Pengaturan → Toko) dan **Kirim ke supplier**. Laporan bisa dikirim ulang dari detail pembelian (tombol *Laporan WA*).

### Cetak nota
Nota tidak dicetak dari server; nota dicetak dari **perangkat yang sedang dipakai** lewat jendela cetak browser. Lebar kertas (58 mm / 80 mm / A4) diatur di **Pengaturan → Toko** dan berlaku di semua perangkat. Semua nota tersimpan di database, jadi bisa dicetak ulang dari Kasir → Riwayat transaksi di HP atau laptop mana pun.
- **Laptop:** pasang driver printer thermal, pilih printer itu di jendela cetak, margin *None*.
- **Android:** pasang aplikasi **RawBT**, sambungkan printer Bluetooth, lalu pilih RawBT saat mencetak.
- **iPhone/iPad:** printer AirPrint, atau kirim nota lewat WhatsApp.

## Memasukkan transaksi lama (sebelum memakai aplikasi)
Owner dan manager bisa mencatat transaksi dengan tanggal yang sudah lewat (maksimal sesuai *Pengaturan → riwayat data*, bawaan 400 hari). Nomor transaksi, stok, kas, dan laporan memakai tanggal itu; riwayat aktivitas tetap mencatat kapan data diinput.

**Pembelian lama / utang supplier lama:** *Pembelian → + Pembelian*, isi **📅 Tanggal barang diterima**. Lalu pilih:
- **Centang "Barang ini sudah termasuk stok yang saya input"** bila stok barang itu sudah Anda masukkan lewat stok awal atau stock opname. Yang tercatat hanya utang dan riwayat pembeliannya. Isi *Sudah dibayar* dengan pembayaran yang dulu sudah dilakukan; saldo rekening sekarang tidak berkurang. Isi jatuh tempo sisa utangnya. Pembayaran utang **mulai sekarang** dicatat lewat *Utang supplier* dan mengurangi saldo seperti biasa.
- **Tanpa centang** bila stok awal Anda **belum** memasukkan barang ini: stok bertambah dan pembayaran mengurangi saldo seperti pembelian biasa.

**Penjualan lama:** di *Kasir*, masukkan barang seperti biasa, tekan **Bayar → 📅 Transaksi tanggal lalu**, pilih tanggal (dan jam bila perlu). Lalu pilih:
- **Centang "Stok & uangnya sudah termasuk stok awal / saldo awal"**: hanya masuk ke laporan omzet, laba, dan produk terlaris pada tanggal itu. Stok, laci, dan rekening tidak berubah. Kalau pelanggan belum bayar, pakai *Bayar nanti (tempo)*: piutangnya tetap tercatat dan bisa ditagih.
- **Tanpa centang**: stok berkurang dan uang masuk ke akun seperti penjualan biasa.

Transaksi seperti ini bertanda **data lama** di daftar. Data lama yang hanya dicatat (dicentang) tidak bisa diretur; bila salah, batalkan lalu input ulang.

**Urutan yang disarankan:** (1) isi saldo awal setiap akun dan stok awal setiap produk sesuai kondisi **hari ini**, (2) catat utang supplier lama dan penjualan lama dengan **centang**. Dengan cara ini stok dan saldo tidak terhitung dua kali.

## Telur: rak, ½ rak, butir, dan kode kasir
Setiap ukuran telur adalah **produk sendiri** (harga dan stok berbeda): Telur Jumbo, Besar, Sedang, Kecil, dan di bawah kecil. Di dalam satu produk ada beberapa satuan, dan stok selalu dihitung dalam **butir**:

| Satuan | Isi | Dijual di kasir |
|---|---|---|
| butir | 1 | hanya Telur Besar (centang **Dijual di kasir**); ukuran lain: hapus centangnya |
| ½ rak | 15 | semua ukuran |
| rak | 30 | semua ukuran |

Isi **Kode kasir** pada satuan, misalnya TRB (rak besar), TBB (butir besar), TRJ, TRS, TRK, TRC. Di kasir, ketik kodenya lalu tekan Enter. Kartu produk di kasir juga menampilkan tombol satuan (butir · ½ rak · rak) untuk sekali ketuk. Satuan butir yang disembunyikan tetap bisa dipakai untuk melaporkan telur pecah.

## Impor penjualan lama dari spreadsheet
Buka **Kasir → 📥 Impor penjualan lama** (khusus owner dan manager). Fitur ini untuk penjualan sebelum memakai aplikasi. Tidak perlu data supplier atau barang masuk.

1. Pilih file **Excel/CSV**, atau blok tabel di Google Sheets (termasuk baris judul kolom), salin, lalu tekan **Tempel dari Google Sheets**.
2. Kolom yang dikenali: Tanggal, Nama produk, Jumlah/Qty, Harga jual, Modal, dan bila ada: Kategori, Satuan, Total, No. nota, Metode bayar, Pelanggan, Kanal. Kolom *Untung* diabaikan karena dihitung sendiri. Kalau satu sheet = satu hari dan nama sheet berupa tanggal (`1`, `Tgl 2`, `03-12`), tanggal diambil dari nama sheet; isi **Bulan**-nya.
3. Periksa tabel **Produk**:
   - Nama yang sama dengan produk di aplikasi otomatis dicocokkan; yang belum ada dibuat sebagai produk baru (stok 0). Pilih satuannya (misal karung, kg, liter).
   - **Harga normal** = harga jual yang paling sering dipakai. Harga di bawahnya dicatat sebagai **potongan harga**.
   - **Modal** dipakai per baris, jadi perubahan modal di tengah bulan ikut terhitung di laba hari itu. Kalau modal terakhir berbeda dengan modal di aplikasi, centang **Ubah modal** agar modal produk (dan stok yang tersisa) mengikuti modal terakhir.
   - **Beras curah (kg, liter, karung):** baris seperti *Beras Lahap (kg)*, *Beras Lahap (liter)*, *Beras Lahap 25 kg* otomatis dicocokkan ke produk *Beras Lahap* bila produk itu sudah punya satuan kg, liter, dan karung. Kalau belum ada, tekan **Jadikan satu produk** di kotak kuning: aplikasi membuat satu produk dengan satuan dasar kg, isi liter (dihitung dari modal liter ÷ modal kg), dan isi karung. Hanya karung **25 kg** (atau lebih besar) yang digabung dengan penjualan kg dan liter. Karung **5 kg** dan **10 kg** selalu menjadi produk sendiri karena karungnya terpisah.
   - **Produk karung yang sudah ada** (misal *MMS 25* atau *Beras Lahap 25 kg*): baris *MMS (kg)* dan *MMS (liter)* diarahkan ke produk itu. Tekan **Tambahkan satuan kg & liter ke MMS 25** di kotak kuning: satuan kg (1/25 karung) dan liter (isi liter ÷ 25) ditambahkan, stok tetap dihitung dalam karung dan tampil seperti "3 karung 22 kg".
4. Pilih cara mengelompokkan transaksi (per nota, satu transaksi per hari, atau per baris), lalu tekan **Impor**.

Penjualan tercatat sebagai **data lama**: masuk laporan omzet, laba, dan produk terlaris pada tanggal aslinya, tetapi **stok dan saldo hari ini tidak berubah**. Transaksi bertanda *tempo/belum bayar* dengan pelanggan terdaftar menjadi piutang pelanggan. Mengimpor file yang sama dua kali aman: transaksi yang sudah diimpor dilewati. Untuk **menginput ulang**, buka **Riwayat impor** di halaman yang sama, tekan **Batalkan … transaksi** pada impor yang salah, lalu impor lagi file yang sudah diperbaiki.

## Cocokkan mutasi bank (Mandiri & BRI)
Aplikasi tidak tersambung langsung ke bank. Sebagai gantinya, unggah file mutasi rekening dan aplikasi mencocokkannya dengan catatan kasir dan keuangan. File hanya dibaca di perangkat Anda, tidak dikirim ke mana pun. Menu ini hanya untuk owner dan manager.

**1. Unduh mutasi**
- **Mandiri:** Livin' by Mandiri versi web atau Kopra → Mutasi Rekening → pilih tanggal → **Unduh** (Excel/CSV).
- **BRI:** Internet Banking BRI (ib.bri.co.id) atau Qlola → Mutasi Rekening → pilih tanggal → **Download** (Excel/CSV).
- **BRImo / Livin' di HP** biasanya hanya memberi **PDF**. Buka PDF-nya, blok seluruh tabel (Ctrl+A), salin (Ctrl+C), lalu di aplikasi tekan **Tempel teks**.

**2. Unggah**
Buka **Keuangan → Cocokkan mutasi bank**, pilih rekening di aplikasi (misalnya BRI Toko) dan banknya, lalu tekan **Pilih file mutasi**. Kolom tanggal, keterangan, nominal, dan saldo ditebak otomatis. Kalau ada yang keliru, ubah di bagian **Kolom yang dibaca**; pilihan itu diingat untuk file berikutnya.

**3. Baca hasilnya**
- **Cocok:** transaksi bank yang sudah ada catatannya (selisih tanggal paling banyak 3 hari, nominal sama).
- **Ada di bank, belum dicatat:** pilih jenisnya (pemasukan lain, pelunasan piutang, setor modal, biaya admin, dan lain-lain) lalu tekan **Catat**. Tanggalnya mengikuti tanggal mutasi.
- **Dicatat, tidak ada di bank:** periksa. Bisa jadi transfer pelanggan belum masuk, bukti transfer palsu, salah pilih rekening di kasir, atau dana masuk di luar tanggal file.
- **Saldo:** saldo terakhir di file dibandingkan dengan saldo aplikasi pada hari yang sama.

**4. Tutup**
Tekan **Tandai … sudah dicek** supaya transaksi itu tidak dicocokkan ulang saat file berikutnya diunggah. Kalau saldo masih berbeda (misalnya bunga atau pajak bunga), tekan **Samakan saldo dengan bank**; selisihnya dicatat sebagai koreksi.

Saran: lakukan setiap hari atau setiap selesai tutup toko, untuk tiap rekening.

## Google Sheets
Buka **Pengaturan → Google Sheets** dan ikuti langkahnya. Aplikasi mengirim salinan data ke sheet: Penjualan, Item Penjualan, Pembelian, Produk & Stok, Pergerakan Stok, Kas, Saldo Akun, Pelanggan, Supplier, dan Ringkasan Harian. Bisa dikirim manual atau otomatis setelah setiap transaksi.

## Backup
**Pengaturan → Backup → Unduh backup**, minimal seminggu sekali. Simpan filenya di Google Drive atau laptop.

## Batasan versi ini
- **Cabang:** transaksi diberi label cabang, tetapi stok masih dihitung gabungan semua cabang.
- **Hak akses modal & laba** disembunyikan di tampilan. Karyawan yang paham teknis masih bisa membaca data mentah dari database. Kalau ini penting, beri tahu untuk pemisahan data di versi berikutnya.
- **Poin pelanggan** baru dikumpulkan; penukaran poin belum ada.
- **QRIS & mutasi bank** dicocokkan manual (Catat pencairan / Cocokkan saldo). Aplikasi tidak membuat kode QRIS atau membaca mutasi bank otomatis.
- **Foto produk** disimpan di database dalam ukuran kecil (maks. 600 px) agar hemat kuota.
- **Data yang dimuat** ke HP/laptop: transaksi 400 hari terakhir (bisa diubah di Pengaturan → Toko). Piutang yang belum lunas selalu dimuat.
- **Absensi** tetap memakai aplikasi absensi yang terpisah. Isi alamatnya di Pengaturan → Toko agar ada tombol pintas di menu Karyawan.

## Rekap penjualan (harian, mingguan, bulanan, tahunan)

Buka **Laporan → Rekap penjualan** (khusus owner/manager, atau peran yang diberi akses Laporan).

1. **Periode** (paling atas): pilih cepat (Hari ini, Minggu ini, Minggu lalu, 7 hari, 30 hari, Bulan ini, Bulan lalu, Tahun ini, Tahun lalu, Semua waktu), **atau langsung ubah tanggal _dari_ dan _sampai_** di sebelahnya. Rekap langsung menyesuaikan begitu tanggal diganti. Kotak tanggal ini ada di semua laporan dan riwayat yang punya periode.
2. **Pengelompokan**: Harian, Mingguan (Senin–Minggu), Bulanan, atau Tahunan.
3. **Saring**: semua supplier atau **satu supplier**, semua produk, satu kategori (misalnya Telur), atau satu produk. Saat satu supplier dipilih, daftar produk hanya berisi barang dari supplier itu.
   - Penjualan dihitung ke supplier asal kiriman barangnya (FIFO). Contoh: 5 kg gula sisa kiriman Supplier A dan 3 kg dari kiriman baru Supplier B terjual dalam satu transaksi, maka 5 kg masuk rekap A dan 3 kg masuk rekap B.
   - Barang dari stok awal atau penjualan yang diimpor dihitung ke supplier pembelian terakhir produk itu. Kalau produk belum pernah dibeli lewat aplikasi, masuk ke **Tanpa supplier**.
4. **Tampilan**:
   - *Per periode*: grafik + tabel berisi jumlah transaksi, produk terlaris, omzet, laba kotor, dan margin setiap hari/minggu/bulan/tahun.
   - *Per supplier*: semua supplier dengan omzet per minggu (atau hari/bulan/tahun), jumlah produk, transaksi, omzet, laba kotor, margin, dan porsinya dari total penjualan. Ketuk nama supplier untuk melihat produk-produknya.
   - *Produk × periode*: tabel semua produk dengan kolom per minggu (atau hari/bulan/tahun). Isinya bisa diganti: jumlah terjual, omzet, atau laba kotor. Ketuk nama produk untuk melihat rekap produk itu saja.
5. Kalau memilih satu produk, tabel juga menunjukkan jumlah terjual **per satuan** (misalnya butir, ½ rak, rak, atau kg, liter, karung).
6. Tombol **⬇ CSV** mengunduh tabel untuk dibuka di Excel/Google Sheets.

**Jalan pintas:** buka **Produk → (pilih produk) → 📈 Riwayat penjualan** untuk langsung melihat penjualan mingguan produk itu selama 30 hari terakhir.

Laporan **Omzet** juga sekarang punya pilihan **Tahunan**. Retur penjualan sudah dikurangkan dari semua angka rekap. Penjualan lama yang diimpor ikut terhitung pada tanggal aslinya.

## Mengatur harga modal produk

Di formulir **Produk → (pilih produk)**, tepat di bawah tabel **Satuan & harga**, ada kotak **💰 Harga modal**. Kotak ini menampilkan modal per satuan (misalnya kg, liter, karung).

- **Barang baru dari supplier:** modal tercatat otomatis dari menu **Pembelian**. Setiap kiriman menyimpan modalnya sendiri (FIFO), dan kotak ini menampilkan rata-ratanya.
- **Barang yang sudah ada sebelum memakai aplikasi:** isi lewat **Stok awal** (jumlah dan modal sekaligus).
- **Membetulkan modal yang salah atau belum diisi:** tekan **✎ Atur modal**, pilih satuannya (misalnya karung), lalu isi harga modal per satuan itu. Modal satuan lain dihitung otomatis. Modal baru dipakai untuk seluruh stok yang tersisa, dan perubahannya tercatat di Riwayat aktivitas.

### Satuan dasar karung: isi kg dan liter berupa pecahan
Kalau baris pertama (satuan dasar) adalah **karung**, satuan yang lebih kecil diisi dengan pecahan karung:
- kg = **1/25** (1 karung = 25 kg)
- liter = **0,82/25** (kalau 1 liter beras = 0,82 kg)

Pecahan boleh diketik dengan garis miring. Di bawah setiap kotak isi muncul keterangan, misalnya "1 karung = 25 kg", untuk memastikan isinya benar. Isi **1** pada kg atau liter ditolak, karena artinya 1 kg sama dengan 1 karung. Kalau satuan kg/liter ditambahkan dan nama produk diakhiri angka (misalnya "MMS 25"), isinya otomatis disarankan.

## Gabungkan produk (satu barang, beberapa satuan)

Kalau satu barang terlanjur tercatat sebagai beberapa produk, misalnya **TA Kampung Butir**, **TA Kampung 1/2 Rak**, dan **TA Kampung Rak**, gabungkan menjadi satu produk **TA Kampung** dengan satuan butir, ½ rak, dan rak. Fitur ini khusus owner.

1. Buka **Produk → 🔗 Gabungkan produk**.
2. Di **Saran dari nama produk**, tekan **Gabungkan…** pada kelompok yang benar. Kalau tidak ada saran, centang sendiri produknya di bagian **Pilih sendiri**.
3. Periksa tabelnya:
   - **Jadi satuan**: nama satuan di produk gabungan (butir, ½ rak, rak).
   - **Isi**: berapa satuan dasar dalam satu satuan itu (butir = 1, ½ rak = 15, rak = 30).
   - **Eceran** dan **Kode kasir** (misalnya TRB) per satuan, serta centang **Dijual di kasir**.
   - Kalau tidak ada produk butir (misalnya hanya rak dan ½ rak), isi **Satuan dasar** dengan `butir`. Satuan dasar itu dibuat otomatis dan tidak dijual di kasir.
4. Tekan **Gabungkan**.

**Dua produk dengan satuan yang sama** (misalnya TRJ dan TRJ super, keduanya per rak) juga bisa digabung. Pilih keduanya di **Pilih sendiri**, lalu isi **Jadi satuan** keduanya dengan `rak` dan **Isi** yang sama (30, dengan butir sebagai satuan dasar). Penjualan, stok, dan modal keduanya digabung ke satuan rak. Harga eceran diambil dari baris paling atas, dan kode kasir keduanya tetap berlaku (misalnya TRJ dan TRJS).

Yang ikut dipindahkan dan dikonversi ke satuan baru: stok, lot modal (FIFO), riwayat penjualan (termasuk penjualan yang diimpor), retur, pembelian, pergerakan stok, harga khusus pelanggan, dan jumlah terjual. Omzet dan laba tidak berubah. Produk lama dihapus, tetapi namanya disimpan, sehingga impor penjualan berikutnya dengan nama lama (misalnya "TA Kampung Rak") otomatis masuk ke produk gabungan dengan satuan yang benar.

Saat menggabung, aplikasi otomatis mengunduh **backup** (kotak centang di jendela Gabungkan).

### Membatalkan gabungan: Pisahkan produk
Buka **Produk → 🔗 Gabungkan produk → Produk hasil gabungan → ✂ Pisahkan lagi…** (atau buka produknya lalu tekan **✂ Pisahkan**). Fitur ini khusus owner.

1. Centang satuan yang ingin dijadikan produk sendiri. Nama lama terisi otomatis.
2. Isi **stok fisik** setiap produk dalam satuannya. Stok gabungan sudah tercampur dan tidak bisa dihitung ulang dari riwayat, jadi hitung barangnya. Angka awal hanya perkiraan, dan selisih dengan stok tercatat dicatat sebagai penyesuaian.
3. Tekan **Pisahkan**.

Riwayat penjualan, retur, dan pembelian dibagi menurut satuannya: semua penjualan "rak" pindah ke produk rak, "½ rak" ke produk ½ rak, dan seterusnya, termasuk penjualan sesudah digabung. Omzet dan laba tidak berubah. Modal setiap produk diambil dari rata-rata modal gabungan.

Cara lain adalah **Pengaturan → Backup → Pulihkan dari backup** dengan file backup yang diunduh sebelum menggabung. Tetapi transaksi yang dicatat sesudah backup itu bisa tidak cocok lagi, jadi lebih aman memakai Pisahkan.

### Urutan satuan: satuan terkecil di baris pertama
Baris pertama di **Satuan & harga** adalah **satuan dasar**, yaitu satuan yang dipakai untuk menghitung stok. Isi baris ini dengan **satuan terkecil**:
- Telur: **butir = 1**, lalu ½ rak = 15, rak = 30. Kalau tidak dijual per butir, hapus centang *Dijual di kasir* pada butir.
- Beras curah: **kg = 1**, liter = 0,8, karung = 25.

Satuan yang paling sering dipakai kasir diatur lewat **Satuan default di kasir** (misalnya rak), jadi tidak perlu ditaruh di baris pertama.

**Mengganti satuan dasar produk yang sudah punya stok** (misalnya dari rak ke butir): susun ulang barisnya (butir = 1, ½ rak = 15, rak = 30), lalu tekan Simpan. Satuan dasar lama (rak) harus tetap ada di daftar dengan isinya. Aplikasi meminta konfirmasi, lalu mengonversi stok, modal, dan riwayat penjualan/pembelian secara otomatis (khusus owner).

### Mengembalikan produk yang terhapus (dari backup)
Saat digabung, produk lama dihapus. Untuk mengembalikannya:
1. Buka **Produk → 🔗 Gabungkan produk → ♻ Pulihkan produk dari backup…**
2. Pilih file **backup** yang diunduh **sebelum** produk itu terhapus. Aplikasi mengunduhnya otomatis setiap kali menggabung atau memisahkan produk, biasanya di folder Download dengan nama *backup-toko-tanggal.json*.
3. Muncul daftar produk yang ada di backup tetapi sudah tidak ada sekarang. Centang produk yang ingin dikembalikan, lalu isi **stok fisik sekarang**.
4. Tekan **Pulihkan yang dicentang**.

Yang dikembalikan: data produk (nama, satuan, harga, kode), serta riwayat penjualan, retur, dan pembeliannya. Omzet tidak berubah. Nama lamanya dilepas dari produk gabungan, sehingga impor berikutnya masuk ke produk ini lagi. Data lain tidak ditimpa.

Setelah itu, cek stok **produk gabungannya**, karena stok produk yang dipulihkan tadinya ikut di sana. Sesuaikan lewat **Stock opname** dengan hitungan fisik.

Dua produk yang digabung dengan **satuan yang sama** (misalnya keduanya rak) tidak bisa dipisah lewat **Pisahkan**, karena penjualannya sudah tercatat dalam satuan yang sama. Pakai **Pulihkan produk dari backup**.

## Pinjaman toko (utang ke perorangan / pihak lain)
Buka **Keuangan → Pinjaman**.
- **+ Terima pinjaman**: isi nama pemberi pinjaman, no. WA, jumlah, akun tempat uang masuk, dan jatuh tempo. Saldo akun bertambah, tetapi **tidak dihitung omzet atau laba**.
- **+ Pinjaman lama**: untuk pinjaman sebelum memakai aplikasi yang uangnya sudah termasuk saldo awal. Isi tanggal pinjam dan yang sudah dibayar. Saldo akun **tidak berubah**; hanya sisa utangnya yang dicatat.
- **Bayar**: isi pokok yang dibayar dan akun asal uang. Pokok mengurangi sisa pinjaman (bukan biaya). **Bunga/biaya tambahan** diisi terpisah dan masuk pengeluaran operasional (kategori "Bunga / biaya pinjaman"). Setelah bayar, bisa langsung kirim bukti lewat WA.
- Sisa pinjaman ikut dihitung di **Modal yang sedang berputar** (sebagai pengurang), di **Laporan → Utang & piutang**, di **Arus kas** (bagian Pendanaan), dan dashboard mengingatkan saat jatuh tempo mendekat.
- Salah input dan belum ada pembayaran: buka **Riwayat → Batalkan pinjaman ini** (khusus owner).

## Simpan sementara saat input pembelian
Di formulir **Pembelian → + Pembelian**, tekan **⏸ Simpan sementara** kalau ingin berhenti sebentar (misalnya untuk melihat stok atau harga lama). Isian otomatis juga tersimpan setiap kali Anda mengetik, jadi tidak hilang walaupun formulir tertutup tidak sengaja.
Untuk melanjutkan: tekan **+ Pembelian** lalu **Lanjutkan**, atau lewat kotak **📝 Draf pembelian** di tab Pembelian. Draf hilang otomatis setelah disimpan sebagai PO atau "Barang diterima". Draf tersimpan di perangkat tempat Anda mengisi; stok dan saldo belum berubah selama masih draf.
Formulir **Barang masuk** di HP karyawan sudah otomatis menyimpan isian sampai dikirim.

## Input barang dari foto nota (baca tulisan)
Di **Pembelian → + Pembelian** dan di **Barang masuk** (HP karyawan), tekan **📷 Baca foto nota**.
1. **Ambil / pilih foto** nota atau daftar barang dari supplier. Foto dengan terang, lurus, tidak buram. Atau tekan **Tempel teks** untuk pesan WhatsApp dari supplier.
2. Periksa **teks yang terbaca**: betulkan angka/huruf yang salah. Satu barang per baris, misal `Telur Besar 20 rak 58.000 1.160.000`.
3. **Cocokkan ke produk**: aplikasi menebak produk, jumlah, satuan (krg = karung, rk = rak, btr = butir, ds = dus, …) dan harga per satuan. Baris berwarna kuning belum cocok: pilih produknya. Baris "Ongkir / ongkos kirim / bongkar" otomatis masuk biaya tambahan.
4. **Masukkan ke formulir**, periksa lagi, lalu simpan seperti biasa.
Nota bergaya kasir (nama barang di satu baris, jumlah & harga di baris bawahnya) juga dikenali; singkatan BRS = beras, TLR = telur, SAK/KRG = karung. Foto layar komputer menimbulkan pola garis: pegang HP lurus, dekat, dan tidak miring; kalau bisa, pakai screenshot atau nota cetak. Pembacaan dilakukan di perangkat (tanpa server). Pertama kali perlu internet untuk mengunduh pembaca tulisan (± 9 MB). Tulisan cetak terbaca baik; tulisan tangan sering salah, jadi selalu periksa angkanya.

## Jam ramai & sepi
**Laporan → Jam ramai** menunjukkan kapan pembeli datang, dihitung dari jam setiap transaksi kasir:
- Jam paling ramai / sepi, hari paling ramai / sepi (rata-rata per hari buka).
- Grafik per jam dan **peta keramaian hari × jam** (makin hijau makin ramai).
- Bisa dilihat berdasarkan jumlah transaksi, omzet, atau laba kotor; untuk penjualan di toko saja atau semua kanal; dan untuk rentang tanggal mana pun.
- Ada saran: kapan kasir perlu lengkap, kapan cocok untuk istirahat, isi rak, stock opname, atau ganti shift.
Transaksi data lama / impor / yang diinput dengan tanggal lalu tidak dihitung karena jamnya bukan jam asli. Pengunjung yang tidak membeli tidak tercatat.

## Panduan di dalam aplikasi

Semua tutorial ini juga bisa dibaca langsung di aplikasi:
- Menu samping (laptop, atau tombol ☰ di HP), grup **Panduan**: **Semua panduan** dan satu tombol per kategori (Mulai, Kasir, Barang, Uang, Laporan, Karyawan & toko). Tanda ▾ membuka/menutup daftar kategori.
- Tombol **❓** di kanan atas setiap halaman membuka panduan untuk halaman itu (karyawan juga bisa).
- Ketik kata kunci di kotak cari, misalnya *QRIS*, *shift*, *telur pecah*, *satuan*.
- Karyawan hanya melihat panduan yang sesuai tugasnya.

## Umur stok (barang terlalu lama)

Umur dihitung per kiriman, sejak barang dicatat masuk (Pembelian, Barang masuk, atau stok awal).

- **Persediaan → Umur stok**: daftar produk yang lewat umur ideal (⛔), mendekati (⚠, ≥ 75%), atau berputar lambat (🐢), lengkap dengan modal tertahan, laku per hari, dan perkiraan stok habis.
- **Umur ideal per kategori** diatur di halaman yang sama (bawaan: Telur 14, Beras 60, Kurma 90, Sembako 90, lainnya 60 hari). Produk tertentu bisa diberi umur sendiri lewat kolom **Umur ideal stok (hari)** di formulir produk.
- Dashboard menampilkan peringatan, dan menu Persediaan memberi angka merah.
- Stok dianggap terjual dari kiriman paling lama lebih dulu (FIFO). Jual juga barang lama lebih dulu secara fisik.

## Telur datang belum disortir (harga rata)

1. Sekali saja: buat produk **Telur Belum Sortir** (kategori Telur, butir = 1, rak = 30, hapus centang *Dijual di kasir* bila tidak dijual campur, satuan pembelian rak, umur ideal 2 hari).
2. Saat telur datang: catat di **Pembelian / Barang masuk** sebagai Telur Belum Sortir, misal 100 rak × Rp43.000.
3. Saat ditimbang (boleh dicicil): **Persediaan → Kemas ulang**, bahan Telur Belum Sortir (jumlah butir yang disortir), hasil per ukuran dengan isi 1 dan jumlah dalam butir. Selisih = telur pecah (susut).
4. Modal per butir semua ukuran sama (harga rata dibagi 30); laba per ukuran mengikuti harga jualnya.

## Menghapus produk

Owner: buka produk → **🗑 Hapus**, atau **Produk → 🗑 Hapus beberapa** untuk mencentang banyak produk sekaligus. Syaratnya stok sudah 0 (kosongkan lewat Stock opname atau Lapor rusak). Laporan penjualan lama tetap utuh dan backup terunduh otomatis. Kalau produknya sama dengan produk lain yang masih dipakai, lebih baik **Gabungkan produk**; kalau hanya berhenti dijual, cukup hapus centang **Produk aktif**.

## Menyamakan stok tanpa pengaruh keuangan

**Persediaan → Stock opname** → isi hasil hitung fisik → centang **Penyesuaian data awal** → Simpan. Stok disamakan dengan hitungan fisik; kas, rekening, utang, laporan penjualan, dan laba rugi tidak berubah (selisih tercatat di Riwayat pergerakan sebagai "Penyesuaian data awal"). Untuk opname rutin (barang hilang/susut), jangan dicentang supaya kerugiannya tercatat.

## Salah ambil barang (tercatat A, diberikan B)

- **Ketahuan hari itu:** Kasir → Riwayat transaksi → buka nota → **Batalkan** (owner/manager), lalu buat transaksi baru dengan produk B. Selisih harga ditagih/dikembalikan, atau beri diskon supaya total sama.
- **Ketahuan belakangan:** Persediaan → Stock opname, isi jumlah fisik A dan B, simpan tanpa centang *Penyesuaian data awal*. Laporan penjualan tetap mencatat A.
- Cegah dengan kode kasir/foto produk dan cek keranjang sebelum Bayar.

## Kemas ulang / sortir oleh karyawan

Karyawan punya menu **🔄 Kemas** di HP: pilih bahan (misal Telur Belum Sortir atau kurma curah), jumlah yang dipakai, lalu jumlah hasil per produk. Modal dan biaya tidak terlihat; owner/manager tetap memakai **Persediaan → Kemas ulang** (bisa mengisi biaya kemasan/tenaga). Menu ini bisa dimatikan untuk karyawan di **Pengaturan → Pengguna & hak akses** (baris *Kemas ulang / sortir*).

## Stok per supplier

- **Persediaan → Stok**: tulisan *dari: …* di bawah nama produk menunjukkan supplier asal sisa stok; kalau lebih dari satu supplier, jumlahnya ikut tampil.
- **Persediaan → Per supplier**: sisa stok dikelompokkan per supplier (dengan nilai stok dan tombol WA).
- Stok dianggap terjual dari kiriman paling lama (FIFO). Hasil kemas ulang mengikuti supplier bahannya; stok awal masuk *Tanpa supplier*.

## Mencatat piutang lama (tanpa mengurangi stok)
Kasir → pilih pelanggan → masukkan barang & harga saat itu → Bayar → 📅 Transaksi tanggal lalu → isi tanggal → centang "Stok & uangnya sudah termasuk stok awal / saldo awal" → Bayar nanti (tempo) → Simpan. Stok dan saldo tidak berubah; tagihan muncul di Kasir → Piutang pelanggan. Omzet tercatat di tanggal lama.

Harga di tombol satuan kasir kini tampil persis (mis. 12.500), tidak dibulatkan.

## Uang keluar dari rekening yang bukan untuk toko (prive)
Keuangan → − Ambil pribadi → isi jumlah, akun asal, keterangan. Saldo berkurang, tetapi tidak dihitung sebagai biaya, jadi laba bersih tetap akurat. Uang dikembalikan ke toko → + Setor modal.

## Tambahan panduan (Desember)
- **Transaksi tanggal lalu**: centang "Stok & uangnya sudah termasuk…" → masuk laporan, stok/laci/rekening tidak berubah.
- **Kemas ulang beras**: MawarKu 10 kg & 5 kg dari Bunga Mawar 25 kg = 3 produk terpisah; stok dipindah lewat Kemas ulang.
- **Telur Belum Sortir**: lihat di Persediaan → Stok; isi stok awal lewat Stock opname + Penyesuaian data awal. Produk bahan boleh tanpa centang "Dijual di kasir" (tidak tampil di kasir).
- **Paket 3 butir**: tambah satuan "paket 3" isi 3 (atau 3/30 bila satuan dasar rak).
- **Kasir & shift**: Riwayat transaksi punya kolom Kasir serta filter Kasir dan Shift; shift lama tetap tersimpan.
- **Dua modal satu produk**: Persediaan → Stok → Lot.
- **Ubah modal/harga jual**: tidak mengubah nota pembelian, utang supplier, atau laporan lama. Atur modal menyamakan modal semua sisa stok.

## Tutup bulan
Laporan → 📅 Tutup bulan: omzet, HPP, laba kotor, operasional, gaji pegawai, laba bersih, pengeluaran laci sebulan, prive/setor modal, dan modal berputar (uang + QRIS belum cair + stok + piutang − utang supplier − utang perorangan). Modal berputar = posisi saat dibuka; kirim ke WA/cetak di akhir bulan sebagai arsip.

## Setoran kasir & setor tunai ATM
- **Terima setoran kasir**: Laci kasir → kartu "Setoran kasir menunggu diterima" → ✔ Terima → isi uang yang benar-benar diterima. Selisih dicatat sebagai koreksi di akun tujuan (Kas Owner).
- **🏧 Setor tunai ke rekening** (Keuangan): dari Kas Owner ke rekening, dengan biaya admin opsional (masuk pengeluaran).

## Pricelist
Kasir → 📋 Pricelist: atur judul, jenis harga (eceran/grosir/reseller), satuan, kategori atau produk pilihan, dan tampilan stok (jumlah / tanda tersedia / tanpa). Produk habis ditandai ❌ HABIS (atau disembunyikan). Pratinjau bisa diedit, lalu kirim ke WhatsApp, salin, atau cetak. Karyawan hanya melihat tanda tersedia, bukan jumlah stok.

### Persediaan → Per supplier: semua supplier tampil
Semua supplier muncul di kotak pilihan. Yang bertanda "tidak ada sisa stok" berarti stoknya sudah habis terjual, pembeliannya dicatat sebagai data lama (stoknya dihitung di "Tanpa supplier (stok awal / penyesuaian)"), atau PO belum diterima. Pilih supplier itu untuk melihat alasannya.

### Bayar utang supplier sesuai barang yang sudah laku
Pembelian → Utang supplier → Bayar: tabel "Tagihan sesuai yang sudah laku" menampilkan per produk jumlah diterima, sudah laku, sisa di toko dan nilainya. Tombol "Bayar sesuai laku" mengisi jumlah = nilai laku − yang sudah dibayar. Kolom "Sesuai laku" juga tampil di daftar utang. Tidak berlaku untuk pembelian data lama.

### Alur shift karyawan (ringkas)
1. Login dengan akun karyawan sendiri.
2. Kasir: kotak kuning "Laci belum dibuka" → Mulai shift → hitung & isi uang modal di laci. Muncul "🟢 Shift berjalan".
3. Selama shift: jual di tab Kasir; uang keluar dari laci dicatat lewat Laci kasir → Pengeluaran laci.
4. Tutup shift (Laci kasir): isi uang besar (disetor) dan uang kecil (tinggal di laci), kirim laporan ke grup WA, kasir berikutnya Mulai shift berikutnya.
5. Owner: Laci kasir → Konfirmasi setoran kasir → Terima.
Sebelum shift pertama, owner menyamakan catatan laci (Pindah dana atau Cocokkan saldo).

### Rekening supplier saat membayar
Jendela Bayar utang supplier menampilkan rekening supplier yang pernah dicatat, dengan tombol "Salin no." Bila belum ada, bisa langsung diketik dan disimpan. Beberapa rekening: Supplier & warga → Ubah, satu rekening per baris.

### Hubungkan pembelian data lama ke stok sekarang
Pembelian → Utang supplier → "🔗 Hubungkan ke stok sekarang". Sisa stok yang belum punya asal supplier (stok awal/opname) dibagi ke nota data lama mulai dari nota terbaru; nota lama dianggap laku duluan. Setelah itu kolom "Sesuai laku" dan Persediaan → Per supplier ikut terisi. Jumlah stok, nilai stok, HPP, kas dan utang tidak berubah. Bisa dibatalkan per nota lewat Bayar → Lepas hubungan.

### Tutorial: kemas ulang / sortir TELUR
1. Menu Kemas → Bahan: Telur belum sortir.
2. Bahan dipakai (butir): 10 rak = 300.
3. Produk hasil Telur A, Isi = 1 (otomatis), Jumlah hasil dalam butir (2 rak = 60). + Hasil kemasan untuk B, C, D, E.
4. Cek susut di kotak kuning (telur pecah). Susut besar = ada ukuran yang lupa diisi.
5. Simpan kemas ulang.
Contoh: 300 butir → A 60, B 90, C 105, D 30, E 12 = 297, susut 3.

### Tutorial: kemas ulang BERAS (karung besar → kemasan kecil)
1. Menu Kemas (karyawan) / Kemas ulang / sortir (owner) → Bahan: Bunga Mawar 25 kg.
2. Bahan dipakai dalam kg: 2 karung = 50 (muncul "= 2 karung").
3. Produk hasil MawarKu 10 kg: Isi 10, Jumlah hasil = banyak kemasan (3). + Hasil kemasan: MawarKu 5 kg, Isi 5, Jumlah 4.
4. Cek susut (50 kg dari 50 → 0), lalu Simpan kemas ulang.
Penjualan per kg/liter dari karung 25 kg tidak perlu kemas ulang.

### Telur pecah & susut: lihat di mana, dampaknya
- Susut saat kemas/sortir: lihat di Kemas ulang / sortir (kotak "Susut bulan ini", kolom Susut & Nilai susut). Nilainya dibebankan ke HPP hasil sortir → terbaca di laba kotor saat terjual. Laba rugi menampilkan catatan ℹ️ jumlahnya (tidak dikurangi dua kali).
- Lapor rusak/hilang & opname: lihat di Persediaan → Riwayat pergerakan; masuk baris "Barang rusak / kedaluwarsa / selisih opname" di Laba rugi dan Tutup bulan, mengurangi laba bersih.
- Kas/rekening tidak berubah pada keduanya.

### Tutorial karyawan: memulai shift kasir
1. Login dengan akun sendiri (cek nama di pojok kanan atas).
2. Kasir: kotak kuning "Laci belum dibuka" → lanjut. "Shift berjalan: orang lain" → minta dia tutup shift dulu (Laci kasir → Laporan & ganti shift).
3. Hitung uang modal di laci (misal 500.000) → Mulai shift → ketik hasil hitungan sendiri (500000) → Mulai shift. Muncul "🟢 Shift berjalan: nama".
4. Selama shift: jual di Kasir; uang keluar laci → Laci kasir → − Pengeluaran laci; barang rusak → ⚠️ Lapor rusak/hilang.
5. Selesai: Laci kasir → Laporan & ganti shift, isi uang besar & kecil, kirim laporan ke grup.

### Tutup kasir: cek transfer & QRIS
Saat Laporan & ganti shift, kasir mengisi uang besar, uang kecil, lalu "Cek transfer & QRIS": jumlah yang benar-benar masuk untuk tiap rekening/QRIS (Transfer BRI, Transfer Mandiri, QRIS BRI, QRIS Mandiri). Langsung tampil cocok ✔ / kurang / lebih. Laporan ke grup: modal awal, uang masuk, uang besar, uang kecil, tiap rekening/QRIS dengan tanda ✔ atau ⚠️ selisih.

### Salah input: membatalkan catatan uang
Keuangan → Kas masuk & keluar → Batalkan (owner/manager) untuk pengeluaran, pindah dana, setor tunai, setor modal, prive, koreksi manual. Dibuat catatan kebalikan; catatan asli tetap terlihat bertanda "dibatalkan". Lalu catat ulang yang benar. Penjualan: Riwayat transaksi → Batalkan/Retur. Pembelian: Retur ke supplier / pembelian tambahan.

### Mengambil laba bersih harian dari kas
1. Laporan → Laba rugi, periode Hari ini → angka LABA BERSIH.
2. Cek uang tersedia di Keuangan (laba bisa masih berupa piutang, QRIS belum cair, atau stok).
3. Keuangan → − Ambil pribadi, dari Kas Owner/rekening, keterangan "Ambil laba [tanggal]". Laba tidak berubah, saldo akun berkurang.
Disisihkan dulu: buat akun "Dana laba", pakai Pindah dana setiap hari.

### Owner: mengecek pencatatan kasir
Setiap shift: baca laporan WA (✔/⚠️), hitung & Terima uang besar, cocokkan QRIS/transfer di BRI Merchant/BRImo/Livin', cek kolom Selisih di riwayat shift. Cari penyebab selisih: Riwayat transaksi (filter kasir & shift), Karyawan → Aktivitas transaksi, Kas masuk & keluar akun Laci, Riwayat pergerakan stok. Mingguan: Cocokkan mutasi bank, Cocokkan saldo, stock opname produk utama.

## Uang muka / pre-order ke supplier

Dipakai kalau toko membayar dulu, lalu supplier mengirim barangnya bertahap. Contoh: bayar Rp8.000.000 untuk 500 rak telur, datang 100 rak per kiriman.

1. **Saat membayar di awal:** Pembelian → Utang supplier → kartu **💰 Uang muka / pre-order** → **+ Bayar uang muka**. Pilih supplier dan akun, lalu isi pesanannya (produk, rak, 500, harga 16.000). Uang keluar dari rekening, tapi tercatat sebagai uang muka di supplier: bukan biaya, dan modal berputar tetap.
   - **Uang muka lama** (sudah dibayar sebelum dicatat): pilih akun **⏮ Sudah dibayar sebelumnya**, maka saldo rekening tidak berkurang. Harga berbeda per tahap dicatat terpisah (misal 288 rak @42.000 dan 200 rak @40.000). Kiriman dihitung ke tahap yang dicatat lebih dulu.
2. **Setiap kiriman datang:** catat di Pembelian seperti biasa, lalu pilih **Dari akun: 💰 Potong uang muka supplier**. Stok bertambah, uang muka berkurang, dan tidak ada uang keluar lagi.
3. **Memantau:** kartu uang muka menampilkan sisa uang dan "datang 100 / 500 rak". Ada juga Riwayat, **Uang muka dikembalikan** dan **Tandai pre-order selesai**.

## Menunda nota (simpan sementara)

Dipakai kalau nota belum tuntas (pelanggan mengambil uang dulu, masih memilih barang) padahal pelanggan berikutnya sudah menunggu.

1. Di Kasir, tekan **⏸ Tunda** di keranjang, lalu isi nama atau tanda pelanggan (misal "Ibu baju merah").
2. Keranjang menjadi kosong. Layani pelanggan berikutnya.
3. Nota yang ditunda muncul di kotak **⏸ Nota ditunda**. Tekan **Lanjutkan**, lalu Bayar.

Catatan: kalau keranjang masih berisi barang saat menekan Lanjutkan, keranjang itu ikut ditunda otomatis. Nota ditunda belum mengurangi stok, dan hanya tersimpan di HP/laptop yang dipakai.

## Owner menerima setoran kasir

Keuangan → Laci kasir → kartu **Setoran kasir menunggu diterima** → **✔ Terima**.

1. Pilih akun tempat uang disimpan (biasanya **Kas Owner**). Kalau saat tutup kasir tercatat ke akun lain, nilainya dipindah otomatis.
2. Isi jumlah yang benar-benar diterima. Kalau berbeda, selisihnya tercatat.
3. Setelah Simpan, muncul **laporan setoran diterima**: tekan **📋 Salin** atau **💬 Kirim ke grup WhatsApp**. Laporan ini bisa dibuka lagi lewat tautan **📤 Laporan** di riwayat shift.

## Aturan transaksi per shift

Karyawan hanya bisa membuat transaksi di **shift yang dibukanya sendiri**. Kalau laci belum dibuka, atau shift yang berjalan milik kasir lain, transaksi ditolak dengan pesan penjelasan. Owner dan admin tetap bisa bertransaksi. Shift yang dibuka sebelum aturan ini berlaku tidak terkena aturan.

## Tutorial: transfer + ongkir, ongkir diambil tunai dari laci

1. Masukkan barang ke keranjang, lalu tekan **Bayar**.
2. Buka **Ongkir & uang tunai**, lalu isi **Ongkir dibayar pelanggan** (misal 15000).
3. **Ongkir untuk:** pilih **Kurir luar: dibayar tunai dari laci**.
4. Metode bayar **Transfer/QRIS** sebesar barang + ongkir (misal 200.000 + 15.000 = 215.000).
5. Pastikan dana masuk, lalu **Simpan transaksi**.
6. Keluarkan ongkir tunai dari laci untuk pengantar, sesuai petunjuk di layar.

Tercatat otomatis: rekening +215.000, laci −15.000 ("Ongkir dibayar tunai ke kurir"), omzet 200.000. Di laporan shift muncul sebagai "Tunai keluar", jadi tidak ada selisih.

**Pengantar toko** hanya dipilih kalau ongkir disimpan toko dan tidak ada uang yang diambil dari laci.

**Terlanjur memilih Pengantar toko, padahal uangnya diambil dari laci:**
- Cara cepat (kasir): Laci kasir → **− Pengeluaran laci**, jumlah = ongkir, kategori **Transport**, keterangan "Ongkir nota PJ-xxxx, salah pilih mode". Laci cocok lagi, laba tidak berubah.
- Cara rapi (owner): batalkan nota, lalu input ulang dengan **Kurir luar**.

Setiap topik panduan di aplikasi sekarang punya tombol **💬 Bagikan ke WhatsApp** dan **📋 Salin teks tutorial**.

## Rencana pesan ke supplier

Buka **Pembelian → 📋 Rencana pesan**:
1. Pilih supplier. Produk yang biasa dipesan dari supplier itu langsung muncul (centang "Tampilkan juga produk lain" untuk produk lain).
2. Atur jumlah hari rekap penjualan (ketik, atau tekan 3/7/14/30).
3. Tabel menampilkan Terjual, Stok sekarang, Sudah di-PO, dan **Kurang = terjual − stok − sudah di-PO**.
4. Kolom **Pesan** terisi saran dalam satuan beli dan bisa diubah.
5. Kirim ke WhatsApp supplier, salin, atau **Buat Purchase Order**.

## Cek setoran kasir (owner)

Buka **Keuangan → 🔍 Cek setoran kasir** (tersedia juga tombol 🔍 di kartu setoran menunggu). Setiap shift dicek dari 3 sisi:
- **Seharusnya di laci**: dihitung dari transaksi (modal awal + penjualan tunai + piutang tunai − pengeluaran laci − tunai keluar).
- **Dihitung kasir**: uang besar + uang kecil saat tutup shift, dan selisihnya.
- **Uang besar → diterima owner**: jumlah yang Anda hitung saat menekan Terima.

Status ⚠️ muncul untuk: selisih laci, transfer/QRIS yang dicek kasir tidak cocok, setoran belum diterima, selisih saat diterima, dan pembatalan/retur nota. Filter per kasir dan "Hanya yang perlu dicek" tersedia. **Rincian** menampilkan daftar nota tunai, pengeluaran laci, dan pembatalan di shift itu.

## Pengeluaran laci: modal barang, operasional, atau pribadi

Laci kasir → **− Pengeluaran laci**, lalu pilih jenisnya:
- **📦 Beli barang dagangan**: bukan biaya, uang menjadi stok. Dicatat lewat **Barang masuk**, bayar dari laci.
- **🧾 Operasional toko** (plastik, bensin, parkir…): **mengurangi laba**.
- **👤 Kebutuhan pribadi owner**: tidak mengurangi laba, dicatat sebagai ambil pribadi (prive) dan mengurangi modal.

Semua tetap mengurangi uang laci dan muncul berlabel di laporan shift. Pinjaman karyawan dicatat di **Kasbon**.

## Shift, akun karyawan & aturan ganti shift

- **Akun** = login tiap orang (dibuat sekali oleh owner). **Shift** = satu periode jaga laci (Mulai shift sampai Laporan & ganti shift). Shift dibuka atas nama akun yang sedang login.
- Karyawan hanya bisa transaksi di shift yang dibukanya sendiri. Owner/admin tetap bisa.
- Laporan & ganti shift **tidak** otomatis membuka shift baru. Kasir lama logout, kasir baru login dengan akunnya, lalu Mulai shift.
- Shift 2 tutup 23.00, shift 1 mulai 06.00: tidak masalah. Malam hari laci berstatus belum dibuka.
- Shift terbuka dengan akun yang salah: owner → Keuangan → Laci kasir → **Ganti nama kasir**.

## Uang besar & uang kecil

Uang besar + uang kecil = seluruh uang di laci (termasuk modal awal). Kalau semua diserahkan ke owner, uang besar sudah termasuk modal awal. Itu bukan pendapatan tambahan.

## Pertanyaan seputar cek kasir

- **Penjualan tunai minus**: ada nota tunai yang dibatalkan/diretur selama shift. Klik tulisan merah "termasuk X pembatalan/retur" untuk melihat daftarnya.
- **Selisih lebih besar**: ada penjualan tunai yang tidak diinput, atau tercatat dengan metode lain.
- **Setoran tercatat ke akun salah**: saat Terima, pilih "Uang ini sekarang dipegang di: Kas Owner".

## Pertanyaan seputar uang muka / pre-order

- Harga/satuan: harga tahap yang berjalan, terisi otomatis dengan info sisa pre-order.
- Pembelian jadi utang tempo: tekan **Potong sekarang** di kartu uang muka.
- Rak berkurang, uang belum: uang baru berkurang setelah pembelian dibayar dengan Potong uang muka.
- Uang muka termasuk modal berputar, sebagai baris "Uang muka di supplier (pre-order)".

## Riwayat QRIS & transfer

- Per nota: Kasir → Riwayat transaksi → Metode bayar QRIS + Masuk ke akun. Total tampil di atas daftar.
- Per akun: Keuangan → Kas masuk & keluar → filter akun QRIS (atau Riwayat → di kartu akun).

## Melihat laba bersih

Laporan → **Laba rugi** (pilih periode), Laporan → **Tutup bulan**, atau kartu Omzet bulan ini di Dashboard.

## Ambil dari laba kotor?

Laba kotor belum dikurangi gaji, listrik, sewa dan operasional. Ambil dari **laba bersih**, atau ambil sebagian saja (misal 50%) lalu cocokkan di Tutup bulan.

## Tempo + ongkir

Ongkir untuk **Pengantar toko** pada transaksi tempo ikut masuk tagihan pelanggan. Ongkir kurir luar (uang laci keluar) harus dibayar dulu lewat transfer/QRIS.

## Membagikan panduan

Buka topik di Panduan, lalu **💬 Bagikan ke WhatsApp** atau **📋 Salin** (tombolnya ada di bawah judul dan di akhir panduan).
