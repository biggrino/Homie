# Panduan Instalasi Homie (GitHub + Vercel)

Homie hanya memakai dua layanan, keduanya gratis untuk pemakaian keluarga:

| Layanan | Dipakai untuk |
|---|---|
| **GitHub** | Menyimpan kode aplikasi (repository). |
| **Vercel** | Website (frontend), backend (`/api`, Vercel Function), dan database (Vercel Blob, privat). |

Tidak perlu Google Sheets, Apps Script, atau Google Drive.

## 1. Kode di GitHub

Repository berisi seluruh folder ini (`index.html`, `css/`, `js/`, `api/`, `lib/`, `backend/`, `vercel.json`, `package.json`, …).
Bila memakai fork/salinan sendiri: **Use this template / Fork**, atau buat repository baru lalu upload semua file.

## 2. Project Vercel

1. Masuk ke [vercel.com](https://vercel.com) dengan akun GitHub.
2. **Add New → Project → Import** repository Homie.
3. *Framework Preset*: **Other**. Build & Output Settings dibiarkan kosong. Klik **Deploy**.

## 3. Database (Vercel Blob)

1. Buka project → tab **Storage** → **Create Database / Create Store** → **Blob**.
2. Beri nama (mis. `homie-db`), pilih akses **Private**, region **Singapore (sin1)**, lalu **Connect** ke project untuk semua environment.
   Vercel otomatis menambahkan kredensial Blob ke Environment Variables.

## 4. Kunci sesi

1. Project → **Settings → Environment Variables → Add**.
2. Name: `SESSION_SECRET`, Value: teks acak panjang (mis. hasil `openssl rand -hex 32`, atau 40+ huruf/angka acak). Centang Production & Preview.
3. Tab **Deployments** → titik tiga pada deployment terbaru → **Redeploy**.

## 5. Mulai memakai

1. Buka `https://NAMA-PROJECT.vercel.app/api?action=ping` → harus tampil `"API aktif"`.
2. Buka `https://NAMA-PROJECT.vercel.app`. Saat pertama dibuka, database dibuat otomatis berisi rekening, kartu, kategori default,
   pengguna **Admin / Bapak / Ibu / Viewer** (PIN `1234`), dan data contoh.
3. Masuk sebagai **Admin**, lalu segera **ganti PIN** semua pengguna (Pengaturan → Kelola Akun Pengguna).
4. Sesuaikan saldo awal rekening & kartu kredit, lalu **hapus data contoh** (Pengaturan → Data Contoh).
5. Di HP: buka alamatnya di Chrome/Safari → **Tambahkan ke Layar Utama** agar terpasang seperti aplikasi.

## 6. Pindah data dari Google Sheets (bila sebelumnya memakai versi Google)

1. Buka spreadsheet database lama → **File → Download → Microsoft Excel (.xlsx)**.
2. Di Homie versi Vercel, masuk sebagai **Admin** (PIN `1234` untuk database baru) → **Pengaturan → Backup → Impor data dari Excel** → pilih file tadi.
3. Semua tabel (transaksi, rekening, kartu, cicilan, kredit kontrak, anggaran, belanja, agenda, dokumen, pengaturan) **menggantikan** data di Vercel.
   Karena sheet **Users** dan **Settings** ikut, akun & PIN lama juga ikut pindah — setelah impor, masuk kembali dengan PIN lama.
4. API key Gemini (Baca Struk AI) tidak ikut; Admin menempelnya lagi di Pengaturan bila dipakai.

## Yang perlu diingat

- `js/config.js` berisi `API_URL: "/api"`. Kosongkan untuk Mode Demo (data contoh di browser, tidak tersimpan).
- Jangan menaruh password, API key, atau file KTP/KK/paspor di repository.
- Setiap perubahan yang di-push ke branch `main` otomatis di-deploy Vercel. Pull request mendapat alamat *Preview* untuk dicoba dulu.
- Login PIN adalah pengaman sederhana untuk keluarga, **bukan** autentikasi tingkat produksi. Baca *Keamanan & keterbatasan* di [README.md](README.md).
