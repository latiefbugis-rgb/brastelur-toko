/**
 * BRAS TELUR - Sistem Toko → Google Sheets
 * Tempel di Google Sheet: Ekstensi > Apps Script. Lalu Terapkan > Deployment baru > Aplikasi web
 * (Jalankan sebagai: Saya, Akses: Siapa saja). Salin URL /exec ke menu Pengaturan > Google Sheets di aplikasi.
 */
var TOKEN = 'TOKEN_RAHASIA'; // ganti dengan kata sandi buatan sendiri, isi yang sama di aplikasi

function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  if (data.token !== TOKEN) return ContentService.createTextOutput('token salah');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(data.sheets).forEach(function (name) {
    var rows = data.sheets[name];
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    sh.clearContents();
    if (!rows.length) return;
    var width = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    rows = rows.map(function (r) { while (r.length < width) r.push(''); return r.map(function (c) { return c == null ? '' : c; }); });
    sh.getRange(1, 1, rows.length, width).setValues(rows);
    sh.getRange(1, 1, 1, width).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  });
  var info = ss.getSheetByName('Info') || ss.insertSheet('Info', 0);
  info.getRange('A1:B2').setValues([['Toko', data.store], ['Terakhir diperbarui', data.at]]);
  return ContentService.createTextOutput('ok');
}
