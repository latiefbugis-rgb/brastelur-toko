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
1. **Keuangan → Akun & rekonsiliasi:** buat akun, misalnya *Laci Kasir* (laci), *Kas Owner* (kas), *BCA* (bank), *QRIS* (e-wallet), lengkap dengan saldo awalnya. Atur akun tujuan untuk Tunai, Transfer, dan QRIS.
2. **Pengaturan → Satuan, kategori, kanal:** sesuaikan daftar satuan, kategori, dan sumber penjualan.
3. **Pembelian → Supplier:** masukkan data supplier.
4. **Produk:** masukkan produk beserta satuan, harga, dan stok minimum. Isi **stok awal** untuk barang yang sudah ada di toko.
5. **Pengaturan → Pengguna & hak akses:** tambahkan Gmail karyawan beserta perannya.

## Peran pengguna

| Peran | Bawaan bisa membuka |
|---|---|
| Owner | Semua menu |
| Admin | Semua menu kecuali Pengaturan |
| Kasir | Dashboard, Kasir, Pelanggan, Operasional (tidak melihat modal & laba) |
| Gudang | Dashboard, Produk, Persediaan, Pembelian, Operasional |
| Keuangan | Dashboard, Keuangan, Pembelian, Pelanggan, Laporan |

Semua bisa diubah owner di **Pengaturan → Pengguna & hak akses**. Hanya Owner dan Admin yang bisa membatalkan atau meretur transaksi. Data transaksi tidak bisa dihapus siapa pun kecuali owner; transaksi yang salah **dibatalkan** supaya jejaknya tetap ada. Setiap perubahan tercatat di **Karyawan → Aktivitas transaksi**.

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
Stok tidak pernah diubah langsung. Setiap perubahan adalah satu catatan: pembelian, penjualan, batal, retur, rusak, kedaluwarsa, koreksi, stock opname, atau kemas ulang. Lihat di **Persediaan → Riwayat pergerakan**.

### Satuan bertingkat
Setiap produk punya **satuan dasar** (stok dihitung dalam satuan ini) dan satuan lain sebagai kelipatannya. Contoh:
- Telur: butir = 1, rak = 30, peti = 300, kg = 16
- Beras: kg = 1, karung = 25
- Minyak: botol = 1, dus = 6

Kasir bisa menjual dalam satuan apa saja dan stok otomatis dikonversi. Satuan dengan isi kurang dari 1 (misal ons = 0,1 kg) juga bisa dipakai untuk menjual.

### Kemas ulang (repacking)
Contoh: beli kurma Ajwa curah 100 kg, lalu dikemas menjadi pack 1 kg, 500 g, dan 250 g.
1. Buat produk curah (*Kurma Ajwa Curah*, satuan dasar kg) dan produk hasil (*Kurma Ajwa 500 g*, satuan dasar pack).
2. Buka **Persediaan → Kemas ulang**, pilih bahan dan jumlahnya, isi hasil per ukuran (isi per pack dalam kg: 1; 0,5; 0,25), lalu isi biaya kemasan dan tenaga.
3. Stok curah berkurang dan stok pack bertambah, jadi tidak ada stok ganda. Susut dihitung otomatis. HPP tiap pack = (biaya bahan + kemasan + tenaga) dibagi isi, jadi biaya susut ikut masuk ke harga pokok.

### HPP: metode rata-rata tertimbang
HPP dihitung dengan metode **rata-rata tertimbang (weighted average)** secara konsisten. Setiap barang diterima dari supplier, harga modal diperbarui:

```
HPP baru = (stok lama × HPP lama + jumlah beli × harga beli bersih) ÷ (stok lama + jumlah beli)
```

Harga beli bersih **sudah termasuk** ongkos kirim, bongkar muat, dan biaya lain, dikurangi diskon supplier. Biaya tambahan dibagi ke setiap barang sesuai nilainya.

### Omzet ≠ laba
- **Omzet** = penjualan bersih (tanpa pajak, dikurangi retur).
- **Laba kotor** = omzet − HPP.
- **Laba bersih** = laba kotor − barang rusak/kedaluwarsa/selisih opname − komisi reseller − biaya operasional + pemasukan lain.
- Setor modal, ambil pribadi (prive), pembelian stok, dan bayar utang **tidak** dihitung sebagai laba atau biaya.

### Pembayaran
- Satu transaksi bisa memakai beberapa metode sekaligus (misal tunai + QRIS).
- Kalau dibayar kurang dan pelanggan dipilih, sisanya menjadi **piutang (tempo)** dengan tanggal jatuh tempo.
- Pembelian ke supplier bisa langsung lunas, dibayar sebagian, atau tempo, lalu dicicil di **Pembelian → Utang supplier**.

## Google Sheets
Buka **Pengaturan → Google Sheets** dan ikuti langkahnya. Aplikasi mengirim salinan data ke sheet: Penjualan, Item Penjualan, Pembelian, Produk & Stok, Pergerakan Stok, Kas, Saldo Akun, Pelanggan, Supplier, dan Ringkasan Harian. Bisa dikirim manual atau otomatis setelah setiap transaksi.

## Backup
**Pengaturan → Backup → Unduh backup**, minimal seminggu sekali. Simpan filenya di Google Drive atau laptop.

## Batasan versi ini
- **Cabang:** transaksi diberi label cabang, tetapi stok masih dihitung gabungan semua cabang.
- **Hak akses modal & laba** disembunyikan di tampilan. Karyawan yang paham teknis masih bisa membaca data mentah dari database. Kalau ini penting, beri tahu untuk pemisahan data di versi berikutnya.
- **Poin pelanggan** baru dikumpulkan; penukaran poin belum ada.
- **QRIS** dicatat sebagai metode bayar. Aplikasi tidak membuat kode QRIS atau mengecek mutasi bank secara otomatis.
- **Data yang dimuat** ke HP/laptop: transaksi 400 hari terakhir (bisa diubah di Pengaturan → Toko). Piutang yang belum lunas selalu dimuat.
- **Absensi** tetap memakai aplikasi absensi yang terpisah. Isi alamatnya di Pengaturan → Toko agar ada tombol pintas di menu Karyawan.
