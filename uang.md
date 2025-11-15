Baik! Berikut saya berikan **FLOW FINAL LENGKAP (versi dokumentasi resmi)** dan **ERD DATABASE LENGKAP** untuk sistem SaaS Anda. Ini adalah versi yang sudah disesuaikan dengan semua fitur yang telah kita bahas sebelumnya.

---

# 📘 **FLOW FINAL LENGKAP – SaaS Pencatatan Keuangan + Telegram Bot + Payment Gateway + Cron**

Flow ini merupakan gabungan dari seluruh modul:

* Registrasi & Koneksi Bot
* Login OTP Telegram
* Transaksi via Bot
* Dashboard Pelanggan
* Dashboard Admin
* Template Pesan
* Penggantian Bot Telegram
* Pembayaran Duitku (Invoice, Callback, Expired, Reminder)
* Laporan Harian/Mingguan/Bulanan
* Budgeting
* Cron aktif
* Import & Export
* Activity Log

---

# 🔵 **1. REGISTRASI PELANGGAN**

```
User membuka halaman registrasi
→ Isi data (nama, email, username Telegram)
→ Sistem membuat akun dengan subscription_status = inactive
→ User diarahkan untuk menghubungkan Bot Telegram (deep link /start <token>)
→ Bot membaca token → kirim chat_id + user_id ke server
→ Server menyimpan chat_id ke tabel users
→ Akun siap digunakan
```

---

# 🟢 **2. LOGIN OTP VIA TELEGRAM**

```
User klik “Login via Telegram”
→ Sistem membuat OTP unik (hash)
→ Bot mengirim pesan ke telegram user berisi link login
→ User klik link login
→ Server verifikasi OTP
→ Login berhasil
```

---

# 🟡 **3. PEMBAYARAN / LANGGANAN (DUITKU)**

### 3.1 User klik “Bayar / Perpanjang”

```
Server membuat order_id
→ Server hit API Duitku (createInvoice)
→ Duitku membalas: paymentUrl, reference
→ Sistem menyimpan invoice ke DB:
       - status = pending
       - amount, payment_url, expiry_time, reference
→ Sistem kirim paymentUrl ke pelanggan via Telegram
```

### 3.2 User melakukan pembayaran → DUITKU CALLBACK

```
Duitku → server callback via POST
→ Server verifikasi signature
→ Jika resultCode = “00”:
       - invoice.status = paid
       - subscription_end = today + 30 days
       - update user subscription_status = active
       - buat payment_history
       - kirim pesan “Pembayaran Berhasil”
```

### 3.3 CRON INVOICE EXPIRED

```
Cron 15 menit:
→ Cari invoice pending yang lewat expiry_time
→ Set status = expired
→ Kirim pesan invoice expired
```

### 3.4 CRON REMINDER PEMBAYARAN

```
Cron 1 jam:
→ Invoice pending > 3 jam
→ Kirim reminder paymentUrl via Telegram
```

---

# 🟠 **4. PERPANJANGAN & MASA AKTIF LANGGANAN**

```
Cron harian cek masa aktif:
→ Jika 7/3/1 hari sebelum habis → kirim reminder
→ Jika expired:
      - subscription_status = inactive
      - bot kirim pesan “langganan berakhir”
```

---

# 🟣 **5. TRANSAKSI VIA BOT TELEGRAM**

Format:

```
/in 200000 bonus
/out 50000 makan siang
```

Flow:

```
Bot menerima perintah
→ Server parsing data
→ Cek subscription_status
→ Simpan transaksi
→ Balas konfirmasi menggunakan template
```

---

# 🟤 **6. DASHBOARD PELANGGAN (MOBILE, BOTTOM NAVBAR)**

Menu:

* Home
* Transaksi
* Kategori
* Laporan
* Akun

Isi utama:

* Ringkasan pemasukan & pengeluaran
* Grafik bulanan
* Kategori
* Status langganan
* Tombol bayar

---

# 🟧 **7. BUDGETING / ANGGARAN**

```
User membuat anggaran per kategori
→ Set limit (misal Makanan = 1.000.000)
→ Saat transaksi disimpan:
      hitung progres
→ Jika >80% → warning
→ Jika melewati limit → alert
```

---

# 🟩 **8. LAPORAN OTOMATIS (CRON)**

### Harian – setiap 23:30

```
Cron mengambil transaksi hari ini
→ Kirim ringkasan harian via Telegram
```

### Mingguan – Senin pagi

### Bulanan – tanggal 1

Semua menggunakan template pesan admin.

---

# 🟥 **9. IMPORT & EXPORT**

### Import CSV/XLSX

```
User upload file
→ Sistem validasi
→ Simpan batch transaksi
```

### Export

```
User pilih format (CSV, XLSX, PDF)
→ Sistem generate file
→ User download atau kirim via Telegram
```

---

# 🟦 **10. ACTIVITY LOG**

```
Setiap transaksi dibuat/ubah/hapus:
→ Catat: user_id, old_value, new_value, jenis aksi
→ Disimpan di activity_log
```

---

# 🟪 **11. FLOW ADMIN**

## Login awal admin

```
username: admin
password: admin
→ Sistem memaksa admin mengganti credential
```

## Admin dapat:

* Mengubah harga langganan
* Melihat pelanggan & status
* Melihat invoice
* Reset chat_id pelanggan
* Mengirim ulang paymentUrl
* Mengatur template pesan Telegram
* **Mengganti bot Telegram (token + webhook)**
* Mengganti username/password admin
* Melihat log callback Duitku
* Melihat aktivitas pengguna

---

# 🟨 **12. ADMIN MENGELOLA TEMPLATE PESAN**

Template mencakup:

* OTP login
* Tagihan baru
* Reminder
* Pembayaran berhasil
* Pembayaran expired
* Laporan harian
* Weekly & monthly report
* Warning anggaran
* Error bot

Flow edit:

```
Admin buka menu template
→ Edit template (placeholder wajib dijaga)
→ Simpan
→ Bot langsung pakai template baru
```

---

# 🟫 **13. ADMIN MENGUBAH BOT TELEGRAM**

```
Admin buka menu Bot Settings
→ Masukkan token bot baru
→ Sistem cek getMe
→ Sistem set webhook baru
→ Bot langsung aktif
→ Bot lama tidak digunakan lagi
```

---

# 🟩 **FLOW FINAL — SELESAI**

Dokumentasi ini sudah mencakup seluruh proses sistem level enterprise.

---

# 🗂️ **ERD DATABASE LENGKAP**

Berikut adalah struktur ERD versi teks (siap Anda gambar ulang di Draw.io / DBML):

---

## **1. users**

| Field               | Type                   | Description       |
| ------------------- | ---------------------- | ----------------- |
| id                  | PK                     | integer           |
| name                | varchar                | Nama pengguna     |
| email               | varchar                | email unik        |
| telegram_username   | varchar                | username Telegram |
| chat_id             | varchar                | ID Telegram       |
| subscription_status | enum(active, inactive) |                   |
| subscription_end    | date                   |                   |
| created_at          | datetime               |                   |
| updated_at          | datetime               |                   |

---

## **2. invoices**

| Field       | Type                                 |
| ----------- | ------------------------------------ |
| id          | PK                                   |
| user_id     | FK → users.id                        |
| order_id    | varchar                              |
| payment_url | varchar                              |
| reference   | varchar                              |
| amount      | int                                  |
| status      | enum(pending, paid, expired, failed) |
| expiry_time | datetime                             |
| created_at  | datetime                             |

---

## **3. payment_history**

| Field          | Type     |
| -------------- | -------- |
| id             | PK       |
| user_id        | FK       |
| invoice_id     | FK       |
| amount         | int      |
| payment_method | varchar  |
| paid_at        | datetime |

---

## **4. transactions**

| Field       | Type          |
| ----------- | ------------- |
| id          | PK            |
| user_id     | FK            |
| category_id | FK            |
| type        | enum(in, out) |
| amount      | int           |
| note        | varchar       |
| date        | date          |
| created_at  | datetime      |

---

## **5. categories**

| Field      | Type                  |
| ---------- | --------------------- |
| id         | PK                    |
| user_id    | FK                    |
| name       | varchar               |
| type       | enum(income, expense) |
| created_at | datetime              |

---

## **6. budgets**

| Field        | Type                  |
| ------------ | --------------------- |
| id           | PK                    |
| user_id      | FK                    |
| category_id  | FK                    |
| limit_amount | int                   |
| period       | enum(monthly, weekly) |
| created_at   | datetime              |

---

## **7. activity_logs**

| Field      | Type     |
| ---------- | -------- |
| id         | PK       |
| user_id    | FK       |
| action     | varchar  |
| old_value  | text     |
| new_value  | text     |
| created_at | datetime |

---

## **8. bots**

(Admin dapat mengganti bot Telegram)

| Field        | Type     |
| ------------ | -------- |
| id           | PK       |
| bot_token    | varchar  |
| bot_username | varchar  |
| webhook_url  | varchar  |
| active       | boolean  |
| updated_at   | datetime |

---

## **9. message_templates**

| Field      | Type                                        |
| ---------- | ------------------------------------------- |
| id         | PK                                          |
| name       | varchar (misal: otp_login, payment_success) |
| content    | text                                        |
| updated_at | datetime                                    |

---

## **10. admin_users**

| Field         | Type     |
| ------------- | -------- |
| id            | PK       |
| username      | varchar  |
| password_hash | varchar  |
| updated_at    | datetime |

---

# 🎉 Selesai!

