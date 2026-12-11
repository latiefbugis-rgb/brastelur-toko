/*
  PENGATURAN APLIKASI TOKO
  Ikuti PANDUAN.md. Selama FIREBASE_CONFIG masih kosong, aplikasi berjalan
  dalam MODE DEMO: data hanya tersimpan di browser ini (tidak tersambung ke HP/laptop lain).
*/

// 1) Salin dari Firebase Console > Project settings > Your apps > firebaseConfig
//    PAKAI PROJECT FIREBASE BARU, jangan project absensi.
window.FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

// 2) Email Gmail owner (boleh lebih dari satu). Owner bisa membuka semua menu.
//    Email yang sama harus ditulis juga di file firestore.rules.
window.OWNER_EMAILS = ["superteambrastelur@gmail.com"];

// 3) Nama toko (bisa diubah lagi di menu Pengaturan)
window.NAMA_TOKO = "BRAS TELUR";
