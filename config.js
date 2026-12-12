/*
  PENGATURAN APLIKASI TOKO
  Ikuti PANDUAN.md. Selama FIREBASE_CONFIG masih kosong, aplikasi berjalan
  dalam MODE DEMO: data hanya tersimpan di browser ini (tidak tersambung ke HP/laptop lain).
*/

// 1) Salin dari Firebase Console > Project settings > Your apps > firebaseConfig
//    PAKAI PROJECT FIREBASE BARU, jangan project absensi.
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyDjo5BMeAD6qFJ2jpSiqYiN-x4DixcVVac",
  authDomain: "brastelur-toko.firebaseapp.com",
  projectId: "brastelur-toko",
  storageBucket: "brastelur-toko.firebasestorage.app",
  messagingSenderId: "889575318376",
  appId: "1:889575318376:web:d580c07609080f77c5ecdd"
};

// 2) Email Gmail owner (boleh lebih dari satu). Owner bisa membuka semua menu.
//    Email yang sama harus ditulis juga di file firestore.rules.
window.OWNER_EMAILS = ["superteambrastelur@gmail.com"];

// 3) Nama toko (bisa diubah lagi di menu Pengaturan)
window.NAMA_TOKO = "BRAS TELUR";

// 4) Sambungan ke aplikasi ABSENSI (untuk kasbon & gaji). Ini firebaseConfig project absensi,
//    sama dengan isi config.js di repositori brastelur-absensi. Kosongkan apiKey kalau tidak dipakai.
window.ABSENSI_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCsinp_VYIjgu90FF4S0BBVq04rccxp-8o",
  authDomain: "absensi-pegawai-fa696.firebaseapp.com",
  projectId: "absensi-pegawai-fa696",
  storageBucket: "absensi-pegawai-fa696.firebasestorage.app",
  messagingSenderId: "333385781476",
  appId: "1:333385781476:web:5aff8fabfa7d88308d9cf1"
};
