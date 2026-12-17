# Backend Homie

File `.gs` di folder ini berisi seluruh logika backend (router, validasi, perhitungan saldo, laporan, dst.). Kode ini awalnya
ditulis untuk Google Apps Script; sekarang dijalankan oleh:

- **Vercel Function** `api/index.js` → `lib/server.js`, dengan database di **Vercel Blob** (file privat `homie/db.json`), dan
- **Mode Demo** di browser (`js/demo-backend.js`), dengan database di memori.

Keduanya memakai `js/gas-runtime.js` yang meniru layanan Apps Script yang dipakai kode ini (`SpreadsheetApp`, `CacheService`,
`LockService`, `PropertiesService`, `Utilities`, `UrlFetchApp` di server). Semua file `.gs` berbagi satu ruang global, urutannya
ada di `GAS_FILES` (`js/gas-runtime.js`).

| File | Isi |
|---|---|
| `Code.gs` | Konfigurasi, router `ROUTES`, login PIN & token sesi, profil, pengaturan, backup (`backupToDrive` → Vercel Blob), `importDatabase`, validasi & tanggal |
| `Database.gs` | `SCHEMA`, `setupDatabase()`, helper baca/tulis tabel, data default & contoh, `deleteSampleData()` |
| `Transactions.gs` | `getTransactions`, `addTransaction`, `updateTransaction`, `deleteTransaction` + validasi |
| `Finance.gs` | Saldo rekening, kartu kredit, cicilan, kategori, anggaran, `getDashboard`, `getSummary`, `getReport` |
| `Shopping.gs` | Belanja (checkout → 1 transaksi Pengeluaran) |
| `Agenda.gs` | Agenda & tugas |
| `Documents.gs` | Dokumen keluarga |
| `Receipt.gs` | Baca struk dengan Google Gemini (opsional, API key disimpan di Script Properties tiruan di database server) |

## Format API

`POST /api` dengan body JSON (header `Content-Type: text/plain` agar tidak memicu CORS preflight):

```json
{ "action": "getDashboard", "token": "…", "data": { "month": 9, "year": 2026 } }
```

Respons selalu:

```json
{ "success": true, "message": "Berhasil", "data": { } }
{ "success": false, "message": "Saldo Mandiri tidak mencukupi untuk transaksi ini. Saldo saat ini Rp1.200.000.", "code": "INSUFFICIENT" }
```

`code` membantu frontend: `AUTH_REQUIRED` (login ulang), `FORBIDDEN` (role tidak cukup), `DUPLICATE` (transaksi kembar — kirim ulang dengan
`allowDuplicate: true` bila memang disengaja), `INSUFFICIENT`, `OVER_LIMIT`, `NOT_FOUND`, `VALIDATION`, `BUSY`, `SERVER_ERROR`.

`GET /api?action=ping` dan `GET /api?action=getUsers` bisa dibuka langsung di browser untuk cek server.

## Hak akses

| Role | Hak |
|---|---|
| Admin | Semua fungsi, termasuk pengguna, aturan transfer, impor database, hapus data contoh |
| Bapak, Ibu | Melihat dan mengubah data, termasuk tombol Backup sekarang |
| Viewer | Hanya melihat (semua aksi tulis ditolak di backend) |

## Catatan teknis

- Satu permintaan = baca `homie/db.json` (cek ETag) → jalankan `handleRequest_` → bila isi berubah, tulis dengan `ifMatch` ETag lama.
  Bila ada penulisan lain lebih dulu, permintaan diulang (maks. 5 kali) dengan data terbaru — pengganti `LockService`.
- Permintaan yang hanya membaca tidak menulis ke Blob.
- Token sesi = `base64url(payload).HMAC-SHA256` dengan `SESSION_SECRET`, berlaku 12 jam. Penghitung PIN salah dan idempotensi `requestId`
  disimpan di cache (dengan TTL) di dalam `db.json`.
- Teks yang diawali `= + - @` tetap disimpan sebagai teks biasa. Kolom `CurrentBalance`, `Outstanding`, `AvailableLimit`, dan progres cicilan
  ditulis ulang dari hasil hitung — sumber kebenarannya tetap tabel Transactions.
- Uji lokal tanpa internet: `npm install && npm test` (memakai penyimpanan memori).
