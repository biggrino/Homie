# 🏠 Homie — Manajemen Rumah Tangga

**Keuangan, Belanja & Agenda Keluarga** — aplikasi web gratis untuk membantu keluarga Indonesia mengelola
keuangan, rekening, kartu kredit, cicilan, anggaran, daftar belanja, agenda/tugas, dan dokumen keluarga dalam satu tempat.

- Berjalan di browser HP maupun laptop, dan bisa dipasang ke layar utama HP (PWA, nama **Rumah**).
- Hanya memakai **GitHub** (kode) dan **Vercel** (website, backend, dan database) — paket gratis (Hobby) sudah cukup untuk satu keluarga.
- Database disimpan privat di **Vercel Blob**; backend berjalan sebagai **Vercel Function** (`api/index.js`). Tidak butuh akun Google.
- Bahasa Indonesia, format Rupiah (`Rp15.400.000`), tanggal `dd/mm/yyyy`, zona waktu `Asia/Jakarta`.

> Panduan instalasi langkah demi langkah ada di **[INSTALASI.md](INSTALASI.md)** (GitHub + Vercel, termasuk pindah data dari Google Sheets).
> Petunjuk khusus backend ada di **[backend/README.md](backend/README.md)**.

---

## Daftar isi

- [A. Arsitektur aplikasi](#a-arsitektur-aplikasi)
- [B. Struktur folder](#b-struktur-folder)
- [Fitur](#fitur)
- [Screenshot](#screenshot)
- [Teknologi](#teknologi)
- [C & D. Source code](#c--d-source-code)
- [E. Struktur database](#e-struktur-database)
- [F. Sample data](#f-sample-data)
- [G–I. Instalasi & deployment](#gi-instalasi--deployment)
- [Konfigurasi](#konfigurasi)
- [Cara kerja perhitungan](#cara-kerja-perhitungan)
- [Keamanan & keterbatasan](#keamanan--keterbatasan)
- [J. Testing checklist](#j-testing-checklist)
- [K. Troubleshooting](#k-troubleshooting)
- [L. Cara update aplikasi](#l-cara-update-aplikasi)
- [Backup database](#backup-database)

---

## A. Arsitektur aplikasi

```
┌──────────────────────────────┐
│  Frontend (Vercel, statis)   │  HTML5 + CSS3 + JavaScript ES6 (modul), Bootstrap 5,
│  index.html, css/, js/       │  Bootstrap Icons, Chart.js, SheetJS, jsPDF, PWA
└──────────────┬───────────────┘
               │ HTTPS POST /api (JSON, Content-Type text/plain)
┌──────────────▼───────────────┐
│  Backend: Vercel Function    │  api/index.js → lib/server.js → router handleRequest_ (backend/*.gs)
│  (Node.js, region sin1)      │  validasi → hitung → respons JSON
└──────────────┬───────────────┘
               │ @vercel/blob (privat, ETag)
┌──────────────▼───────────────┐
│  Database: Vercel Blob       │  homie/db.json berisi 12 tabel: Users, Accounts, Transactions, Categories, Budgets,
│  (store privat)              │  CreditCards, Installments, Shopping, Agenda, FamilyDocuments, Contracts, Settings
└──────────────────────────────┘  Backup: homie/backups/*.json
```

Alur singkat:

1. Pengguna membuka website (Vercel) → memilih nama & memasukkan PIN.
2. Frontend mengirim `{"action":"login","data":{...}}` ke `/api`. Server memeriksa hash PIN di tabel **Users**, lalu memberi token sesi
   yang ditandatangani (HMAC, berlaku 12 jam).
3. Setiap permintaan berikutnya membawa token. Server memeriksa role (Admin/Bapak/Ibu/Viewer), memvalidasi input, membaca/menulis database,
   menghitung saldo & ringkasan, lalu mengembalikan JSON:

```json
{ "success": true, "message": "Data berhasil disimpan", "data": {} }
```

atau bila gagal:

```json
{ "success": false, "message": "Saldo Mandiri tidak mencukupi untuk transaksi ini." }
```

**Kenapa ada file `.gs`?** Logika backend aslinya ditulis untuk Google Apps Script. Agar semua fitur & perhitungan tetap sama persis,
kode itu kini dijalankan oleh `js/gas-runtime.js`, yang meniru `SpreadsheetApp`, `CacheService`, dan lainnya dengan JavaScript biasa.
"Sheet" disimpan sebagai array baris di `homie/db.json`. Penulisan memakai ETag (*ifMatch*): bila dua orang menyimpan bersamaan,
permintaan yang kalah otomatis diulang dengan data terbaru, jadi tidak ada data yang tertimpa.

**Mode Demo.** Jika `API_URL` di `js/config.js` dikosongkan (atau `DEMO_MODE: true`), kode backend yang sama dijalankan langsung di browser
dengan database tiruan di memori. Data demo hilang saat halaman dimuat ulang.

## B. Struktur folder

```
homie/
├── index.html                  Halaman utama (single page app)
├── manifest.json               Manifest PWA
├── service-worker.js           Cache file frontend untuk PWA/offline shell (tidak pernah cache /api)
├── vercel.json                 Konfigurasi Vercel (region sin1, file backend ikut ke Function, header)
├── package.json                Dependensi backend (@vercel/blob) dan `npm test`
├── README.md                   Dokumen ini
├── INSTALASI.md                Panduan instalasi GitHub + Vercel
├── api/
│   └── index.js                Vercel Function: endpoint POST /api (GET /api?action=ping)
├── lib/
│   └── server.js               Muat/simpan database di Vercel Blob, token sesi HMAC, UrlFetchApp
├── scripts/
│   └── smoke-test.js           Uji backend tanpa internet (`npm test`)
├── backend/                    Logika backend (gaya Apps Script; dijalankan server & Mode Demo)
│   ├── Code.gs                 Konfigurasi, router, login/PIN, pengaturan, backup, impor
│   ├── Database.gs             Skema tabel, setupDatabase(), helper tabel, data contoh
│   ├── Transactions.gs         Tambah/edit/hapus transaksi + validasi
│   ├── Finance.gs              Saldo, kartu, cicilan, anggaran, kategori, dashboard, laporan
│   ├── Shopping.gs             Belanja
│   ├── Agenda.gs               Agenda & tugas
│   ├── Documents.gs            Dokumen keluarga
│   ├── Receipt.gs              Baca struk dengan Google Gemini (opsional)
│   └── README.md               Format API & catatan teknis
├── css/                        style.css, responsive.css
├── js/
│   ├── app.js                  Titik masuk: login, layout, router, tema, PWA
│   ├── api.js                  Komunikasi ke /api + Mode Demo + data master
│   ├── config.js               API_URL ("/api") — bukan rahasia
│   ├── gas-runtime.js          Peniru layanan Apps Script (dipakai server & Mode Demo)
│   ├── demo-backend.js         Pemuat Mode Demo
│   ├── dashboard.js, finance.js, creditcard.js, contracts.js, shopping.js, agenda.js,
│   ├── documents.js, reports.js, settings.js, receipt.js, ui.js, utils.js
└── assets/                     Ikon & screenshot
```

## Fitur

| Menu | Isi |
|---|---|
| **Dashboard** | Total saldo, pemasukan & pengeluaran bulan berjalan, tagihan kartu, total & sisa anggaran (angka ringkas `Rp15,4 Jt`, ketuk untuk angka lengkap), Cash Position per rekening, grafik donat porsi pengeluaran, 5 transaksi terakhir, belanja belum selesai, agenda hari ini, tagihan terdekat (kartu kredit + kredit kontrak yang jatuh tempo bulan ini), cicilan aktif. |
| **Keuangan → Ringkasan** | Total aset kas, saldo rekening, saldo tunai, tagihan kartu (+ limit terpakai), cicilan belum ditagih, pemasukan, pengeluaran, cash flow; filter bulan & tahun. |
| **Keuangan → Rekening** | Mandiri, BRI, BCA, BLU, Cash Bapak, Cash Ibu (bisa ditambah). Saldo awal, total pemasukan/pengeluaran, transfer masuk/keluar, status aktif. Saldo dihitung otomatis. |
| **Tambah transaksi** | Pemasukan, Pengeluaran, Transfer, Pembayaran kartu kredit. ID unik `TRX-20260928-0001`. Field tujuan otomatis nonaktif kecuali transfer/bayar kartu. **Pengeluaran dengan sumber kartu kredit membuka opsi *Bayar penuh / Cicilan*** dengan kalkulator cicilan otomatis (sumber rekening/tunai menampilkan petunjuk untuk memilih kartu). Pengeluaran dari rekening/tunai bisa dipilih sebagai **pembayaran kredit kontrak**: nominal, kategori, dan keterangan terisi otomatis dan cicilan ke- kontrak naik. Lampiran berupa link Google Drive. |
| **Transaksi dari gambar** | Di form **Tambah transaksi** (atau tombol + → *Dari foto struk / bukti transfer*): pilih gambar, foto dengan kamera HP, **tempel (Ctrl+V)**, atau seret gambar struk/nota/screenshot bukti transfer. Jenis, tanggal, nominal, keterangan, kategori, metode bayar, dan rekening terisi otomatis untuk diperiksa sebelum disimpan. Menempel gambar di halaman mana saja juga langsung membuka form. Memakai **AI Google Gemini** bila Admin sudah menyimpan API key (akurat, termasuk daftar barang), atau **OCR di perangkat** (Tesseract.js, tanpa setup, hanya menebak total/tanggal/metode). |
| **Keuangan → Jurnal** | Tabel (desktop) / daftar kartu (HP): tanggal, ID, jenis, rekening, kategori, keterangan, masuk, keluar. Filter tanggal/bulan/tahun/rekening/kategori/jenis, pencarian, urutkan, pagination, **Export Excel & PDF**, lihat detail, edit, hapus. |
| **Kartu Kredit** | Per kartu: **nomor kartu** (hanya 4 digit terakhir, tampil `•••• •••• •••• 4321`), limit, limit terpakai, available limit, tanggal cetak, jatuh tempo, minimum payment, dan tabel **Pembelian, Tenor, Cicilan ke-, Nominal, Selesai pada, Tagihan bulan ini** (cicilan aktif + belanja bayar penuh bulan ini) dengan total tagihan bulan ini. Ketuk baris untuk detail transaksi. Rincian tagihan (belanja + cicilan ditagihkan − pembayaran), tombol **Bayar tagihan** (penuh/minimum, tidak dihitung pengeluaran dua kali), dan riwayat pembayaran kartu. |
| **Cicilan & Kredit** | **Satu daftar untuk semua cicilan keluarga**: cicilan kartu kredit dan kredit kontrak (leasing, KPR, kredit elektronik, paylater) dengan kolom Kartu/Nomor Kontrak, Pembelian, Tenor, Cicilan ke-, Nominal, Selesai pada; ringkasan cicilan per bulan & sisa; filter status dan jenis. Tombol **Catat cicilan** menanyakan satu hal (lewat kartu kredit atau kredit kontrak) lalu membuka form yang sesuai. Kontrak: rekam/ubah/hapus, tombol **Bayar**, riwayat pembayaran, "sudah dibayar" diperkirakan otomatis dari jatuh tempo pertama. Cicilan kartu: jadwal tagihan tiap **tanggal 16**, ubah lewat transaksinya. |
| **Anggaran** | Budget per kategori, realisasi, sisa, persentase + progress bar; tambah/edit/hapus kategori, ubah budget, salin budget bulan lalu. |
| **Laporan** | Bulanan (saldo awal, pemasukan, pengeluaran, transfer, bayar kartu, saldo akhir) & tahunan (per bulan, cash flow, per kategori, budget vs realisasi) dengan grafik; export Excel & PDF. |
| **Belanja** | Mandatory (otomatis disalin dari bulan lalu saat bulan baru) & Complementary (kosong tiap bulan, tombol **Salin Bulan Lalu**). Centang barang yang dibeli → **Catat ke Keuangan / Selesai Belanja**: satu struk jadi satu transaksi Pengeluaran (tunai, rekening, atau kartu kredit). Budget & terpakai sama dengan anggaran di Keuangan, plus "belum dicatat" dan perkiraan sisa budget. |
| **Agenda** | Urutan: Tugas → Kalender bulanan → Agenda tanggal terpilih. Tambah/edit/hapus, tandai selesai, prioritas, status, penanggung jawab. |
| **Lainnya → Dokumen Keluarga** | KK, dokumen Bapak/Ibu/Anak, nomor disamarkan, link Drive, badge masa berlaku: ≤90 hari *Perhatian*, ≤30 hari *Segera diperpanjang*, lewat *Expired*. |
| **Pengaturan** | Light/Dark mode (disimpan di localStorage), angka ringkas, **Akun Saya** (foto profil, ganti nama, ganti PIN), kelola rekening/kartu/kategori, aturan transfer & tanggal tagihan cicilan (Admin), **Kelola Akun Pengguna** (Admin: ubah nama, foto, role, status, reset PIN semua akun), **Backup** (tombol **Backup sekarang** ke Vercel Blob, **Impor dari Excel** untuk Admin, CSV transaksi, Excel semua data, PDF laporan, tanggal backup terakhir), hapus data contoh, tes koneksi. |

Lainnya: toast notification, loading bar + skeleton, penanganan offline/API gagal, validasi frontend **dan** backend,
PWA (Add to Home Screen), bottom navigation di HP dan sidebar di desktop.

## Screenshot

Screenshot dari Mode Demo (ganti dengan screenshot Anda sendiri di `assets/images/`):

| Dashboard (HP) | Dashboard (desktop) | Laporan tahunan |
|---|---|---|
| <img src="assets/images/dashboard-mobile.png" width="200" alt="Dashboard HP"> | <img src="assets/images/dashboard-desktop.png" width="360" alt="Dashboard desktop"> | <img src="assets/images/laporan.png" width="360" alt="Laporan"> |

## Teknologi

HTML5, CSS3, JavaScript ES6+ (ES modules, async/await), Bootstrap 5.3, Bootstrap Icons, Chart.js 4,
SheetJS (xlsx) & jsPDF + AutoTable (dimuat hanya saat export/impor), Vercel Functions (Node.js), Vercel Blob (store privat).
Kode di GitHub; website, backend, dan database di Vercel.

## C & D. Source code

Seluruh source code ada di folder ini: frontend di `index.html`, `css/`, `js/`; backend di `api/`, `lib/`, dan `backend/`.
Tidak ada fungsi kosong atau bagian "TODO" pada fitur utama.

Aksi API yang tersedia (semua dikirim sebagai POST ke `/api`):

| Kelompok | Aksi |
|---|---|
| GET (baca) | `getDashboard`, `getSummary`, `getTransactions`, `getAccounts`, `getBudgets`, `getCreditCards`, `getInstallments`, `getContracts`, `getCategories`, `getReport`, `getShopping`, `getAgenda`, `getDocuments`, `getSettings`, `getMasterData`, `exportAll`, `ping`, `getUsers` |
| POST (tambah) | `addTransaction`, `payCreditCard`, `payContract`, `backupToDrive`, `addShopping`, `addAgenda`, `addDocument`, `copyShopping`, `copyBudget` |
| UPDATE | `updateTransaction`, `updateShopping`, `updateAgenda`, `updateDocument`, `saveAccount`, `saveCreditCard`, `saveContract`, `saveCategory`, `saveBudget`, `updateSettings`, `saveUser`, `changePin`, `recordBackup` |
| DELETE | `deleteTransaction`, `deleteContract`, `deleteShopping`, `deleteAgenda`, `deleteDocument`, `deleteCategory`, `deleteSampleData` |
| Admin | `importDatabase` (impor dari Excel; mengganti tabel yang dikenali) |
| Sesi | `login`, `logout` |

Contoh permintaan:

```json
{
  "action": "addTransaction",
  "token": "token-dari-login",
  "data": { "date": "2026-09-28", "type": "Pengeluaran", "sourceAccount": "ACC-006",
            "category": "Belanja Bahan Makanan", "amount": 150000, "description": "Sayur" }
}
```

## E. Struktur database

Database: file privat `homie/db.json` di Vercel Blob. Semua tabel ("sheet") & header dibuat otomatis oleh `setupDatabase()` saat aplikasi pertama kali dibuka.

| Sheet | Kolom |
|---|---|
| **Users** | ID, Name, Role, PinHash, Active, CreatedAt, Photo, UpdatedAt |
| **Accounts** | ID, AccountName, AccountType, OpeningBalance, CurrentBalance, Active |
| **Transactions** | ID, Date, Type, SourceAccount, DestinationAccount, Category, SubCategory, Amount, Description, PaymentMethod, CreatedBy, CreatedAt, UpdatedAt, Attachment, ContractID |
| **Categories** | ID, Name, Type, SubCategories, Color, Active |
| **Budgets** | ID, Month, Year, Category, Amount |
| **CreditCards** | ID, CardName, Bank, Limit, Outstanding, AvailableLimit, StatementDate, DueDate, MinimumPayment, Active, CurrentBill, CardNumber |
| **Installments** | ID, TransactionID, CardID, Description, Principal, Interest, AdminFee, Tenor, MonthlyPayment, TotalAmount, PaidMonths, RemainingMonths, StartDate, EndDate, Status, FirstBillingDate |
| **Contracts** | ID, ContractNo, Lender, Item, Tenor, MonthlyPayment, FirstDueDate, EndDate, PaidBefore, PaidMonths, Status, PaymentAccount, Category, Notes, CreatedAt, UpdatedAt |
| **Shopping** | ID, Month, Year, Group, Item, Category, Quantity, Unit, EstimatedPrice, ActualPrice, Status, Notes, TransactionID, PurchaseDate |
| **Agenda** | ID, Title, Date, Time, Category, Owner, Priority, Status, Description |
| **FamilyDocuments** | ID, Owner, DocumentType, DocumentName, DocumentNumber, IssueDate, ExpiryDate, DriveURL, Notes |
| **Settings** | Key, Value, Description |

Catatan kolom:

- Kolom minimal dari spesifikasi dipertahankan. Kolom tambahan dan alasannya: `Transactions.Attachment` (lampiran opsional berupa link),
  `Installments.AdminFee` & `TotalAmount` (biaya admin terpisah dari bunga), `Users.PinHash` (PIN tidak disimpan asli).
- **Versi 2 (Homie)** menambah kolom di ujung kanan: `Users.Photo` (foto profil kecil ±10–30 KB dalam format data URL JPEG) & `UpdatedAt`,
  `CreditCards.CurrentBill` (tagihan saat ini), `Installments.FirstBillingDate` (tanggal tagihan cicilan pertama),
  `Shopping.TransactionID` & `PurchaseDate` (kaitan item belanja dengan transaksi Keuangan). Database versi 1 diperbarui **otomatis**
  pada request pertama setelah kode baru di-deploy (header baru ditambahkan, data lama tidak diubah).
- **Versi 3** menambah sheet **Contracts** (kredit kontrak), kolom `Transactions.ContractID` (pembayaran yang terhubung ke kontrak),
  `CreditCards.CardNumber` (hanya 4 digit terakhir; nomor lengkap kartu ditolak), kategori **Kredit & Cicilan**, dan setting `BACKUP_FOLDER_URL`.
  Database versi 2 diperbarui otomatis dengan cara yang sama.
- **Versi 4** menambah kolom pencatat `CreatedBy`, `CreatedAt`, `UpdatedBy`, `UpdatedAt` di ujung kanan sheet Accounts, Categories, Budgets,
  CreditCards, Installments, Shopping, Agenda, FamilyDocuments (Transactions dapat `UpdatedBy`, Contracts dapat `CreatedBy` & `UpdatedBy`).
  Kolom ini diisi otomatis oleh server dengan nama pengguna yang sedang login, lalu tampil sebagai catatan kecil
  *"Dicatat Ibu · 29/10/2026 10:02 · Diubah Bapak · 29/10/2026 11:30"* di bawah setiap data. Data contoh bertanda *Contoh*, data bawaan bertanda *Sistem*,
  dan data lama dari sebelum versi 4 tidak menampilkan catatan sampai diubah. Catatan ini mengikuti nama login aplikasi
  (PIN bersama), jadi bukan jejak audit tingkat produksi.
- Kontrak: **Cicilan ke-** = `PaidBefore` (cicilan yang sudah dibayar sebelum dicatat di aplikasi) + jumlah pembayaran yang terhubung;
  **Selesai pada** = jatuh tempo pertama + (tenor − 1) bulan. Menghapus kontrak tidak menghapus pembayarannya di Jurnal.
- `PaidMonths` cicilan = jumlah bulan yang **sudah ditagihkan** ke kartu (dibayar lewat tombol Bayar tagihan di Kartu Kredit).
- `SourceAccount`/`DestinationAccount`/`CardID` berisi ID (`ACC-001`, `CC-001`) agar nama rekening bisa diganti tanpa merusak data.
- `Type` transaksi: `Pemasukan`, `Pengeluaran`, `Transfer`, `Pembayaran Kartu Kredit`, `Cicilan`.
- `Installments.Interest` = bunga flat **% per bulan**. `CreditCards.MinimumPayment` = **persen** dari tagihan (default 10).
  `StatementDate` & `DueDate` = tanggal (1–31) setiap bulan.
- `Shopping.Group` hanya `MANDATORY` atau `COMPLEMENTARY`. `EstimatedPrice`/`ActualPrice` = harga total baris.
- Tanggal disimpan sebagai teks `yyyy-mm-dd` (kolom diformat teks) agar tidak bergeser zona waktu; aplikasi menampilkannya `dd/mm/yyyy`.
- `CurrentBalance`, `Outstanding`, `AvailableLimit`, `CurrentBill`, `PaidMonths`, `RemainingMonths`, `Status`, `EndDate` cicilan ditulis ulang otomatis setelah setiap perubahan transaksi — **jangan diedit manual**, karena akan dihitung ulang dari transaksi.

## F. Sample data

Saat `setupDatabase()` pertama kali dijalankan, dibuat:

- **Rekening**: Mandiri (Rp10.000.000), BRI (Rp5.000.000), BCA (Rp7.500.000), BLU (Rp2.000.000), Cash Bapak (Rp500.000), Cash Ibu (Rp750.000) — saldo awal.
- **Kartu kredit**: Mandiri Visa (limit Rp20 Jt, cetak tgl 17, jatuh tempo tgl 5), Tokopedia Card (limit Rp10 Jt, cetak tgl 25, jatuh tempo tgl 12).
- **Kategori pengeluaran**: Rumah, Transportasi, Pendidikan, Belanja Bahan Makanan, Jajan, Tagihan, Kesehatan, Lainnya (+ subkategori).
  **Kategori pemasukan**: Gaji, Bonus, Pendapatan Lain.
- **Pengguna**: Admin, Bapak, Ibu, Tamu (Viewer) — PIN awal semuanya `1234` (**wajib diganti**).
- **Data contoh** (mudah dihapus): ±14 transaksi (gaji, transfer ke kas, belanja, tagihan, belanja kartu, pembayaran kartu, cicilan kulkas 6 bulan),
  anggaran bulan lalu & bulan ini, daftar belanja bulan lalu, 6 agenda, 8 dokumen contoh (nomor `CONTOH-...`).

Menghapus data contoh: **Pengaturan → Data Contoh → Hapus data contoh** (Admin). Rekening, kartu, kategori, dan pengguna default tetap ada.

## G–I. Instalasi & deployment

Langkah lengkap ada di **[INSTALASI.md](INSTALASI.md)**. Ringkasnya:

1. Kode ada di repository GitHub (mis. `biggrino/Homie`).
2. Di Vercel: **Add New → Project → Import** repository itu → Deploy (tanpa pengaturan build).
3. Di project Vercel: **Storage → Create → Blob**, pilih akses **Private**, hubungkan ke project.
4. **Settings → Environment Variables**: tambahkan `SESSION_SECRET` (teks acak panjang) → Redeploy.
5. Buka alamat `https://NAMA-PROJECT.vercel.app`, masuk sebagai **Admin** (PIN `1234`), lalu segera **ganti PIN** semua pengguna.
6. Pindah dari Google Sheets (opsional): **Pengaturan → Backup → Impor data dari Excel**.

Setiap `git push` ke branch `main` otomatis di-deploy ulang oleh Vercel.

## Konfigurasi

`js/config.js`:

```js
const CONFIG = {
  API_URL: "/api",
  DEMO_MODE: false
};
```

- `API_URL` kosong atau `DEMO_MODE: true` → **Mode Demo**.
- Environment Variables di Vercel:

| Nama | Wajib | Isi |
|---|---|---|
| `SESSION_SECRET` | Ya | Teks acak panjang untuk menandatangani token login. Mengganti nilainya membuat semua orang harus login ulang. |
| `BLOB_STORE_ID` / `BLOB_READ_WRITE_TOKEN` | Otomatis | Dibuat Vercel saat Blob store dihubungkan ke project. |
| `HOMIE_DB_PATH` | Tidak | Lokasi file database di Blob (bawaan `homie/db.json`). |

- **Baca struk dengan AI (opsional)**: buat API key gratis di [Google AI Studio](https://aistudio.google.com/apikey), lalu Admin menempelnya di
  **Pengaturan → Baca Struk dengan AI → Simpan & coba**. Key disimpan di database server (bukan di `config.js`, tidak ikut export) dan tidak pernah dikirim ke browser.
  Tanpa key, fitur tetap jalan memakai OCR di perangkat.
- Pengaturan lain (izin transfer antar bank, transfer dari kas tunai, kategori budget belanja) diatur Admin dari menu **Pengaturan** dan disimpan di tabel **Settings**.

## Cara kerja perhitungan

Semua angka dihitung dari transaksi — saldo tidak pernah diisi manual. Fungsi utama ada di `js/utils.js` dan `Finance.gs`
(`formatRupiah`, `formatCompactRupiah`, `calculateAccountBalance`, `calculateCreditCardOutstanding`, `calculateBudgetRemaining`, `calculateInstallment`). Pembulatan selalu ke rupiah terdekat.

- **Saldo rekening** = Saldo Awal + Pemasukan − Pengeluaran + Transfer Masuk − Transfer Keluar (pembayaran kartu dihitung sebagai transfer keluar ke kartu).
- **Transfer** hanya memindahkan kas: tidak dihitung pemasukan/pengeluaran keluarga. Default: bank → Cash Bapak/Cash Ibu, dan antar bank (bisa dimatikan Admin). Transfer dari kas tunai nonaktif secara default.
Hubungan **Pengeluaran – Kartu Kredit – Cicilan – Bayar tagihan kartu** mengikuti kebiasaan pemakai kartu kredit di Indonesia, dan tidak ada yang dihitung dua kali:

| Kejadian | Saldo rekening | Limit kartu | Tagihan kartu | Pengeluaran/anggaran |
|---|---|---|---|---|
| Belanja tunai/debit/QRIS | berkurang | – | – | dicatat pada tanggal belanja |
| Belanja pakai kartu kredit (bayar penuh) | – | terpakai | naik | dicatat pada tanggal belanja |
| Beli dengan cicilan kartu | – | terpakai **seluruh** total cicilan | naik 1× cicilan setiap tanggal 16 | dicatat 1× cicilan per bulan (tgl 16) |
| Bayar kartu | berkurang | kembali | turun | **bukan** pengeluaran |

- **Tagihan saat ini** = belanja pakai kartu + cicilan yang sudah ditagihkan − pembayaran. Hanya ini yang bisa dibayar lewat **Bayar tagihan**;
  cicilan bulan berikutnya belum ditagih sehingga belum perlu dibayar.
- **Limit terpakai (Outstanding)** = belanja pakai kartu + total seluruh cicilan − pembayaran. **Available Limit = Limit − Outstanding.**
  Bank langsung mengunci limit sebesar total cicilan, lalu limit kembali setiap kali tagihan dibayar.
- **Minimum payment** = persen kartu × tagihan saat ini, paling sedikit Rp50.000 (atau seluruh tagihan bila lebih kecil).
- **Cicilan** (bunga flat): bunga total = harga × bunga% × tenor; cicilan/bulan = (harga + bunga total) ÷ tenor; biaya admin ikut tagihan pertama.
  Cicilan **ditagihkan setiap tanggal 16** (bisa diubah Admin di Pengaturan, berlaku untuk cicilan baru). Pembelian tanggal 1–16 mulai ditagih tanggal 16 bulan itu;
  pembelian tanggal 17 ke atas mulai ditagih tanggal 16 bulan berikutnya. Contoh: kulkas Rp6.000.000, 6 bulan, 0%, dibeli 20 September
  → Rp1.000.000 ditagih 16 Oktober, 16 November, … 16 Maret.
- **Anggaran**: realisasi = pengeluaran kategori pada bulan itu (termasuk cicilan yang ditagih bulan itu). Sisa = budget − realisasi.
- **Belanja → Keuangan**: centang barang saat dibeli (harga aktual otomatis = estimasi, bisa diubah), lalu tekan **Catat ke Keuangan**.
  Barang dalam satu struk menjadi **satu transaksi Pengeluaran** dari rekening/kas/kartu kredit yang dipilih, dengan kategori anggaran belanja
  (default *Belanja Bahan Makanan*). Setelah tercatat, harga & status item dikunci supaya Belanja dan Jurnal selalu sama; menghapus transaksinya
  di Jurnal membuat item kembali berstatus "belum dicatat". Angka **Terpakai** di menu Belanja = realisasi anggaran kategori itu di Keuangan
  (termasuk pengeluaran kategori yang sama yang dicatat langsung di Keuangan), sehingga tidak ada dua angka yang berbeda.

## Keamanan & keterbatasan

Harap dibaca — aplikasi ini untuk keluarga, **bukan** sistem keamanan tingkat produksi:

- **Login PIN sederhana.** PIN 4–8 digit disimpan sebagai hash SHA-256 + salt di tabel Users (bukan teks asli), dibatasi 5 kali salah lalu dikunci 15 menit.
  Gunakan PIN 6–8 digit yang tidak mudah ditebak, dan **ganti PIN bawaan `1234` segera setelah deploy**.
- **Endpoint `/api` bersifat publik** agar bisa dipanggil dari website. Tanpa token login yang sah hanya `ping` dan daftar nama pengguna yang bisa dibaca.
- **Database privat.** Blob store dibuat dengan akses *Private*: file `homie/db.json` tidak bisa dibuka lewat URL publik, hanya oleh Function di project ini
  dan pemilik akun Vercel.
- Token sesi ditandatangani HMAC dengan `SESSION_SECRET`, disimpan di `sessionStorage` browser (hilang saat tab ditutup), berlaku maksimal 12 jam.
  Nama, role, dan status aktif dibaca ulang dari tabel Users di setiap request, jadi menonaktifkan akun langsung berlaku.
- **Foto profil** dikecilkan di browser menjadi JPEG 192×192 lalu disimpan di tabel Users.
- **Dokumen**: jangan upload KTP/KK/paspor ke GitHub. Simpan di penyimpanan pribadi; aplikasi hanya menyimpan link & metadata. Nomor dokumen disamarkan di tampilan.
- Repository tidak berisi password, API key, atau token. Jangan commit file `.env`.
- **Nomor kartu kredit**: hanya 4 digit terakhir yang disimpan.
- **Backup** (`homie/backups/*.json`) berisi seluruh database termasuk hash PIN. Hanya pemilik akun Vercel yang bisa mengunduhnya (Storage → Blob → Browser).
- **Baca struk dengan AI**: gambar dikirim server ke Google Gemini hanya bila Admin mengisi API key. Pada key gratis Google dapat memakai data permintaan
  untuk meningkatkan layanannya. OCR di perangkat memproses gambar sepenuhnya di browser.
- Siapa pun yang punya akses ke akun Vercel atau akses tulis ke repository GitHub dapat mengubah aplikasi/data. Aktifkan 2FA di GitHub dan Vercel.

## J. Testing checklist

Centang setelah setup:

- [ ] Website terbuka lewat alamat Vercel, tidak ada banner "Mode Demo".
- [ ] Tampilan rapi di HP (bottom navigation) dan laptop (sidebar).
- [ ] Login Admin dengan PIN `1234`, lalu ganti PIN.
- [ ] Akun Saya: tambah foto profil dan ganti nama → avatar & nama di sidebar/topbar ikut berubah.
- [ ] Admin → Kelola Akun Pengguna: ubah nama/foto/role Ibu, reset PIN, nonaktifkan lalu aktifkan lagi.
- [ ] Dashboard menampilkan saldo, grafik donat, dan daftar dari database.
- [ ] Tambah pengeluaran dari Cash Ibu → saldo Cash Ibu berkurang, baris baru muncul di sheet Transactions.
- [ ] Edit transaksi → nominal & `UpdatedAt` berubah di sheet.
- [ ] Hapus transaksi → baris hilang, saldo kembali.
- [ ] Transfer Mandiri → Cash Bapak → saldo berpindah, pemasukan/pengeluaran bulan ini tidak berubah.
- [ ] Transfer ke rekening yang sama ditolak; nominal negatif ditolak; saldo tidak cukup ditolak dengan pesan jelas.
- [ ] Belanja dengan Mandiri Visa → outstanding naik, available limit turun; melebihi limit ditolak.
- [ ] Bayar tagihan kartu dari BCA → saldo BCA turun, tagihan turun, tidak menambah pengeluaran; nominal di atas tagihan saat ini ditolak.
- [ ] Cicilan Rp6.000.000 × 6 bulan → Rp1.000.000/bulan, jadwal tagihan tanggal 16, limit langsung terpakai Rp6.000.000, tagihan hanya bertambah per bulan.
- [ ] Anggaran: ubah budget, lihat realisasi & persentase, salin budget bulan lalu.
- [ ] Belanja: Mandatory bulan ini otomatis terisi dari bulan lalu; Complementary → Salin Bulan Lalu.
- [ ] Belanja: centang 2 barang → Catat ke Keuangan pakai Cash Ibu → 1 transaksi baru di Jurnal, saldo Cash Ibu turun, Terpakai belanja naik.
- [ ] Agenda: tambah, edit, hapus, tandai selesai; klik tanggal di kalender.
- [ ] Dokumen: tambah dokumen dengan masa berlaku 20 hari → badge "Segera diperpanjang".
- [ ] Laporan bulanan & tahunan tampil dengan grafik; Export Excel & PDF terunduh.
- [ ] Dark mode aktif dan tetap setelah halaman dimuat ulang.
- [ ] Login sebagai Tamu (Viewer) → tombol tambah tidak muncul, penyimpanan ditolak.
- [ ] Matikan internet → muncul pesan offline yang jelas.
- [ ] Tidak ada credential rahasia di repository (`git grep -i "password\|secret\|private_key"`).

## K. Troubleshooting

| Masalah | Solusi |
|---|---|
| Muncul banner **Mode Demo** | `API_URL` di `js/config.js` kosong atau `DEMO_MODE: true`. Isi `"/api"`, push, lalu *hard refresh* (Ctrl+Shift+R). |
| "Server gagal memproses permintaan" | Buka `https://ALAMAT-ANDA/api?action=ping` — harus tampil JSON `"API aktif"`. Bila gagal: pastikan Blob store sudah dihubungkan ke project dan `SESSION_SECRET` sudah diisi, lalu **Redeploy**. Lihat log di Vercel → project → **Logs**. |
| "SESSION_SECRET belum diatur" di log | Tambahkan env `SESSION_SECRET` di Settings → Environment Variables, lalu Redeploy. |
| Lupa PIN | Admin: Pengaturan → Kelola Akun Pengguna → Edit → isi Reset PIN. Bila Admin sendiri lupa: pulihkan dari backup lama, atau hapus `homie/db.json` di Storage → Blob agar database dibuat ulang (semua data hilang — impor ulang dari Excel). |
| "Terlalu banyak percobaan PIN" | Tunggu 15 menit. |
| "Sesi Anda sudah berakhir" | Token berlaku 12 jam atau tab ditutup — masuk lagi. |
| "Server sedang sibuk" | Banyak penyimpanan bersamaan; coba lagi beberapa detik. |
| Saldo terlihat salah | Periksa saldo awal di menu Rekening dan transaksi di Jurnal. |
| Impor Excel: "Users dilewati" | File tidak berisi sheet **Settings** (dengan `AUTH_SALT`) atau kolom `PinHash`, jadi akun & PIN di Vercel dipertahankan. Unduh langsung spreadsheet Google (File → Download → Microsoft Excel) agar akun ikut pindah. |
| Tampilan lama setelah update | PWA menyimpan cache. Tutup semua tab aplikasi lalu buka lagi, atau *hard refresh*. |
| Export Excel/PDF gagal | Butuh internet untuk memuat library dari CDN pertama kali. |

## L. Cara update aplikasi

Cukup ubah file di GitHub (lewat browser atau `git push`). Vercel otomatis membangun dan men-deploy ulang dalam ±1 menit;
setiap pull request juga mendapat *Preview Deployment* untuk dicoba dulu.

Saat merilis versi baru, samakan nomor versi di `SERVER_VERSION` (`backend/Code.gs`), `APP_VERSION` (`js/settings.js`), dan
`CACHE_VERSION` (`service-worker.js`). Jalankan `npm install && npm test` sebelum push untuk menguji backend.

**Struktur database**: jangan mengganti nama tabel/kolom yang sudah ada. Jika menambah kolom, tambahkan di **akhir** array `SCHEMA` pada `backend/Database.gs`,
naikkan `DB_VERSION`, dan tambahkan langkah di `migrateDatabase_()` — kolom baru ditambahkan otomatis saat request pertama setelah deploy.

Menambah menu baru: buat file `js/namafitur.js` yang mengekspor `renderNamaFitur(container)`, daftarkan di `PAGES` dan `NAV` pada `js/app.js`,
lalu tambahkan aksinya di `ROUTES` pada `backend/Code.gs`.

## Backup database

- **Pengaturan → Backup → Backup sekarang**: menyimpan salinan lengkap database ke Vercel Blob (`homie/backups/backup-homie-….json`).
  Unduh dari Vercel → Storage → (store Blob) → Browser bila perlu.
- **Pengaturan → Backup**: *Export transaksi (CSV)*, *Export semua data (Excel)*, *Download laporan bulan ini (PDF)*.
- **Pulihkan / pindah data**: Admin → **Impor data dari Excel**. Menerima unduhan Google Sheets lama (File → Download → Microsoft Excel)
  atau file *Export semua data*. Tabel yang ada di file menggantikan isi tabel yang sama.
- Sarankan backup minimal sebulan sekali dan simpan file export di tempat pribadi (bukan di repository GitHub).


---

Lisensi: [MIT](LICENSE).
