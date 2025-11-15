# CatatUang - SaaS Pencatatan Keuangan

Aplikasi SaaS berbasis web untuk pencatatan keuangan pribadi yang terintegrasi dengan bot Telegram dan gateway pembayaran Duitku.

## Fitur Utama

- **Registrasi & Koneksi Bot Telegram**: Pengguna dapat mendaftar dan menghubungkan akun Telegram mereka
- **Login OTP via Telegram**: Sistem otentikasi menggunakan OTP yang dikirim melalui Telegram
- **Pencatatan Transaksi via Bot**: Pengguna dapat mencatat pemasukan/pengeluaran langsung dari bot Telegram
- **Sistem Pembayaran Duitku**: Integrasi pembayaran bulanan melalui gateway Duitku
- **Dashboard Pelanggan**: Menampilkan ringkasan keuangan dan laporan
- **Budgeting**: Fitur penganggaran berdasarkan kategori
- **Laporan Otomatis**: Laporan harian, mingguan, dan bulanan yang dikirim otomatis
- **Import & Export Data**: Mendukung format CSV dan Excel
- **Activity Log**: Mencatat semua aktivitas pengguna
- **Dashboard Admin**: Panel administrasi untuk mengelola pengguna dan sistem
- **Pengelolaan Template Pesan**: Admin dapat mengelola pesan-pesan yang dikirim ke pengguna
- **Penggantian Bot Telegram**: Admin dapat mengganti bot Telegram secara dinamis

## Teknologi yang Digunakan

- **Backend**: Node.js & Express.js
- **Database**: MongoDB (menggunakan Mongoose ODM)
- **Autentikasi**: JWT (JSON Web Tokens)
- **Bot Telegram**: Telegram Bot API
- **Gateway Pembayaran**: Duitku Payment Gateway
- **Penjadwalan**: node-cron untuk tugas otomatis
- **File Processing**: dukungan untuk CSV dan Excel
- **Frontend**: (akan diintegrasikan dengan framework seperti React/Vue)

## Instalasi

1. Clone atau buat proyek ini
2. Install dependensi:
   ```bash
   npm install
   ```

3. Buat file `.env` berdasarkan contoh:
   ```bash
   cp .env.example .env
   ```

4. Atur konfigurasi pada file `.env`:
   - `MONGODB_URI`: URI koneksi ke database MongoDB
   - `TELEGRAM_BOT_TOKEN`: Token bot Telegram Anda
   - `DUITKU_MERCHANT_CODE`: Kode merchant Duitku
   - `DUITKU_SECRET_KEY`: Kunci rahasia Duitku
   - `JWT_SECRET`: Kunci rahasia untuk JWT

5. Jalankan aplikasi:
   ```bash
   npm run dev  # untuk development
   # atau
   npm start    # untuk production
   ```

## Struktur Proyek

```
catat-uang/
├── controllers/         # Logic untuk setiap endpoint
├── models/             # Schema database (Mongoose)
├── routes/             # Definisi endpoint
├── services/           # Logic eksternal (Telegram, Duitku, dll)
├── middleware/         # Middleware aplikasi
├── utils/             # Fungsi utilitas (cron, inisialisasi, dll)
├── config/            # Konfigurasi aplikasi
├── .env               # File konfigurasi environment
├── server.js          # Entry point aplikasi
└── README.md
```

## API Endpoints

### Otentikasi
- `POST /api/auth/register` - Registrasi pengguna baru
- `POST /api/auth/request-otp` - Permintaan OTP ke Telegram
- `POST /api/auth/verify-otp` - Verifikasi OTP dan login
- `GET /api/auth/me` - Informasi pengguna saat ini

### Transaksi
- `GET /api/transactions` - Mendapatkan semua transaksi pengguna
- `POST /api/transactions` - Membuat transaksi baru
- `PUT /api/transactions/:id` - Memperbarui transaksi
- `DELETE /api/transactions/:id` - Menghapus transaksi

### Kategori
- `GET /api/categories` - Mendapatkan kategori milik pengguna
- `POST /api/categories` - Membuat kategori baru
- `PUT /api/categories/:id` - Memperbarui kategori
- `DELETE /api/categories/:id` - Menghapus kategori

### Anggaran (Budgeting)
- `GET /api/budgets` - Mendapatkan anggaran milik pengguna
- `POST /api/budgets` - Membuat anggaran baru
- `PUT /api/budgets/:id` - Memperbarui anggaran
- `DELETE /api/budgets/:id` - Menghapus anggaran

### Invoice
- `GET /api/invoices` - Mendapatkan invoice milik pengguna
- `POST /api/invoices/create` - Membuat invoice baru
- `POST /api/invoices/callback` - Callback dari Duitku (harus publik)

### Import & Export
- `POST /api/import-export/import/csv` - Impor transaksi dari CSV
- `POST /api/import-export/import/xlsx` - Impor transaksi dari Excel
- `GET /api/import-export/export/csv` - Ekspor transaksi ke CSV
- `GET /api/import-export/export/xlsx` - Ekspor transaksi ke Excel
- `GET /api/import-export/export/pdf` - Ekspor transaksi ke PDF

### Admin
- `POST /api/admin/login` - Login admin
- `GET /api/admin/dashboard` - Dashboard admin
- `GET /api/admin/users` - Mendapatkan semua pengguna
- `PUT /api/admin/users/:id` - Memperbarui data pengguna
- `GET /api/admin/invoices` - Mendapatkan semua invoice
- `PUT /api/admin/invoices/:id` - Memperbarui status invoice
- `GET /api/admin/templates` - Mendapatkan template pesan
- `PUT /api/admin/templates/:name` - Memperbarui template pesan
- `GET/PUT /api/admin/bot` - Pengaturan bot Telegram

## Konfigurasi Bot Telegram

1. Dapatkan token bot dari [@BotFather](https://t.me/BotFather) di Telegram
2. Atur webhook bot ke endpoint `/bot` di server Anda (contoh: `https://domain-anda.com/bot`)
3. Masukkan token bot ke variabel environment `TELEGRAM_BOT_TOKEN`

## Konfigurasi Duitku

1. Dapatkan merchant code dan secret key dari akun Duitku Anda
2. Masukkan ke variabel environment `DUITKU_MERCHANT_CODE` dan `DUITKU_SECRET_KEY`
3. Atur callback URL ke endpoint `/api/invoices/callback` (contoh: `https://domain-anda.com/api/invoices/callback`)

## Cron Jobs

Aplikasi ini menggunakan cron jobs untuk tugas-tugas otomatis:

- Laporan harian dikirim setiap pukul 23:30
- Laporan mingguan dikirim setiap Senin pagi pukul 8
- Laporan bulanan dikirimi setiap tanggal 1 pukul 9 pagi
- Pemeriksaan kedaluwarsa langganan setiap jam
- Pemeriksaan kedaluwarsa invoice setiap 15 menit
- Pengingat pembayaran setiap jam
- Pemeriksaan anggaran setiap hari pukul 10 pagi

## Kontribusi

Kontribusi sangat diterima! Silakan buat pull request untuk perbaikan atau penambahan fitur.

## Lisensi

Proyek ini dilisensikan di bawah [ISC License](https://opensource.org/licenses/ISC).