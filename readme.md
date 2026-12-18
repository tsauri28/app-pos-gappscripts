# Kasir POS — Aplikasi Kasir untuk HP

Aplikasi kasir (Point of Sale) untuk warung, kedai, dan toko kecil. Dipakai langsung dari HP: ketuk produk,
atur jumlah, masukkan uang bayar, kembalian dihitung otomatis, lalu **cetak atau bagikan struk**. Berjalan di
**Google Apps Script** dan datanya disimpan di **Google Spreadsheet** milik Anda sendiri. Tidak perlu server
atau hosting, dan tidak ada biaya.

---

## 1. Gambaran aplikasi

| Menu | Fungsi |
|---|---|
| **Beranda** | Omzet hari ini dan bulan ini, jumlah transaksi, produk paling laris, grafik omzet 7 hari, stok menipis, dan transaksi terbaru. |
| **Kasir** | Layar jualan. Cari atau pilih produk per kategori, atur jumlah, beri diskon, pilih Tunai / QRIS / Transfer, lalu proses dan cetak struk. |
| **Riwayat** | Daftar transaksi per periode (hari ini, kemarin, 7 hari, bulan ini, atau rentang tanggal). Buka ulang struk, cetak ulang, atau batalkan transaksi *(admin)*. |
| **Produk** | Kartu produk dengan foto, kode/barcode, kategori, harga, stok, dan stok minimum. |
| **Kategori** | Pengelompokan produk (Kopi, Makanan, dan seterusnya). |
| **Laporan** *(admin)* | Omzet, jumlah transaksi, rata-rata per transaksi, produk terlaris, rekap metode bayar, dan grafik harian. Bisa diunduh sebagai CSV atau dicetak. |

**Menu akun** (klik avatar di pojok kanan atas): Profil saya, Ganti kata sandi, Mode gelap/terang (per perangkat),
Pengguna *(admin)*, Pengaturan *(admin)*, dan Keluar.

**Di HP**: menu atas diringkas menjadi tombol **☰**. Di halaman Kasir, bar hijau di bawah layar menampilkan jumlah
item dan total. Ketuk untuk membuka keranjang dan pembayaran.

### Tabel di spreadsheet (dibuat otomatis)

| Sheet | Isi |
|---|---|
| `produk` | Data produk dan stok terkini |
| `kategori` | Data kategori |
| `transaksi` | Kepala transaksi: tanggal, jam, subtotal, diskon, pajak, total, bayar, kembali, metode, status, kasir |
| `detail_transaksi` | Rincian item per transaksi. Nama dan harga disalin saat transaksi, jadi struk lama tidak berubah walau produk diedit. |
| `pengguna` | Akun admin dan kasir. Sandi disimpan sebagai hash + salt. |
| `pengaturan` | Nama usaha, alamat/telepon struk, lebar kertas, pajak, dan tema |
| `media` | Gambar (logo, foto produk, sampul) dalam bentuk base64 |
| `log` | Catatan aktivitas pengguna |

> Kelola data **lewat aplikasi**, jangan mengedit spreadsheet langsung. Jangan mengganti nama sheet atau judul kolom.

---

## 2. Instalasi di Google Apps Script (±5 menit)

### Langkah 1: Buat proyek
1. Buka **https://script.google.com** lalu klik **Proyek baru**.
2. Beri nama proyek, misalnya `Kasir POS`.

### Langkah 2: Salin file kode
Di panel **File**, buat file berikut lalu tempel isinya (hapus dulu isi bawaannya):

| File di folder ini | Cara membuat di editor | Nama di editor |
|---|---|---|
| `Konfigurasi.gs` | Ganti nama `Code.gs` bawaan, atau **＋ › Skrip** | `Konfigurasi` |
| `Inti.gs` | **＋ › Skrip** | `Inti` |
| `Domain.gs` | **＋ › Skrip** | `Domain` |
| `Index.html` | **＋ › HTML** | `Index` |
| `Style.html` | **＋ › HTML** | `Style` |
| `JsInti.html` | **＋ › HTML** | `JsInti` |
| `JsHalaman.html` | **＋ › HTML** | `JsHalaman` |

> Ketik nama file **tanpa ekstensi** dan dengan huruf besar-kecil yang persis sama.

### Langkah 3: Manifes (izin akses)
1. Klik ⚙️ **Setelan proyek**, lalu centang **"Tampilkan file manifes 'appsscript.json' di editor"**.
2. Buka `appsscript.json` di editor, lalu ganti seluruh isinya dengan file `appsscript.json` dari folder ini.
3. Simpan (Ctrl+S).

### Langkah 4: Deploy sebagai aplikasi web
1. Klik **Terapkan › Deployment baru**, lalu di ikon ⚙️ pilih **Aplikasi web**.
2. **Jalankan sebagai:** *Saya (email Anda)*. **Yang memiliki akses:** *Siapa saja* (pengguna tetap harus login dengan akun aplikasi).
3. Klik **Terapkan**, lalu **Izinkan akses** dengan akun Google Anda. Bila muncul *"Google belum memverifikasi aplikasi ini"*, klik **Lanjutan › Buka (tidak aman)**. Ini normal untuk skrip buatan sendiri.
4. Salin **URL aplikasi web** (berakhiran `/exec`).

### Langkah 5: Wizard pemasangan
Buka URL `/exec`. Wizard memandu: identitas usaha, tema warna dan logo, akun admin, aturan (alamat/telepon struk, lebar kertas, pajak, stok), lalu pasang. Centang *data contoh* bila ingin mencoba dulu.

> ⚠️ **Selesaikan wizard segera setelah deploy** agar tidak didahului orang lain. Setelah selesai, wizard terkunci.

### Langkah 6: Pasang di layar utama HP
Buka URL `/exec` di Chrome HP, lalu menu **⋮ › Tambahkan ke layar utama**. Aplikasi bisa dibuka seperti aplikasi biasa.

---

## 3. Penggunaan sehari-hari

### Menyiapkan produk
1. Menu **Kategori** › tambah kategori.
2. Menu **Produk** › *Tambah Produk*: isi nama, kategori, harga, dan stok. Foto dan kode/barcode boleh dikosongkan.
3. Untuk minuman atau jasa yang stoknya tidak dihitung, pilih **Hitung stok? = Tidak**.
4. Saat barang datang atau setelah stok opname, ubah angka **Stok** langsung di produk.
5. Produk yang tidak dijual lagi diubah ke **Nonaktif** (jangan dihapus). Produk yang pernah terjual memang tidak bisa dihapus agar riwayat tetap utuh.

### Melayani pembeli
1. Buka **Kasir**. Ketuk produk untuk menambah. Ketuk lagi untuk menambah jumlah. Angka pada pojok produk menunjukkan jumlah di keranjang.
2. Cari produk lewat kolom pencarian atau chip kategori. Bila produk punya **kode/barcode**, ketik atau pindai kodenya lalu tekan Enter, dan produk langsung masuk keranjang (scanner barcode Bluetooth/USB bekerja seperti keyboard).
3. Ketuk bar hijau di bawah untuk membuka keranjang. Atur jumlah dengan **− / +** atau ketik angkanya.
4. Opsional: buka **Diskon & nama pelanggan** untuk diskon (Rp atau %) dan nama pelanggan.
5. Pilih **Tunai**, **QRIS**, atau **Transfer**. Untuk tunai, ketik uang diterima atau ketuk tombol cepat (*Uang pas*, 50.000, 100.000, dan seterusnya). Kembalian atau kekurangan langsung tampil.
6. Ketuk **Proses Pembayaran**. Struk muncul beserta kembalian dalam huruf besar.

### Mencetak struk
Di jendela struk tersedia:

| Tombol | Fungsi |
|---|---|
| **Cetak struk** | Membuka dialog cetak peramban. Hanya struk yang dicetak (bukan halaman aplikasi). Lebar struk mengikuti Pengaturan: **58 mm** atau **80 mm**. |
| **Bagikan** | Mengirim struk sebagai teks lewat WhatsApp atau aplikasi lain. Bila tidak tersedia, teks disalin ke papan klip. |
| **Transaksi baru** | Menutup struk dan kembali ke layar kasir. |

**Cara mencetak ke printer thermal dari HP Android:**
1. Hubungkan printer thermal Bluetooth (58/80 mm) ke HP lewat pengaturan Bluetooth.
2. Pasang aplikasi pencetak yang menyediakan *layanan cetak* untuk printer Anda (misalnya aplikasi bawaan merek printer, atau aplikasi layanan cetak thermal seperti RawBT). Aktifkan di **Setelan › Cetak**.
3. Di Kasir, ketuk **Cetak struk**, pilih printer tersebut di dialog cetak Chrome, atur **ukuran kertas** sesuai printer (58 mm / roll) dan **margin: tidak ada**, lalu **Cetak**.
4. Tanpa printer, pilih **Simpan sebagai PDF** untuk mengarsipkan struk, atau gunakan **Bagikan**.

Tip: di Pengaturan, isi **alamat** dan **telepon/WhatsApp** usaha serta **teks penutup** agar tampil di struk.

### Riwayat dan pembatalan
- Menu **Riwayat** › ketuk **Struk** pada transaksi untuk melihat, mencetak ulang, atau membagikan.
- **Batalkan** *(admin)*: transaksi ditandai batal, stok dikembalikan, dan tidak dihitung di laporan. Barisnya tidak dihapus sehingga ada jejak audit.

### Pengaturan penting (Pengaturan › Umum)
| Pengaturan | Fungsi |
|---|---|
| Alamat, telepon, teks penutup struk | Tampil di struk |
| Lebar kertas struk | 58 mm atau 80 mm |
| Pajak (%) | Ditambahkan otomatis ke total. Isi 0 bila tidak memungut pajak. |
| Jual saat stok habis | Tolak (bawaan) atau izinkan stok minus |
| Stok minimum bawaan | Batas "stok menipis" bila produk tidak punya batas sendiri |
| Awalan mata uang | Bawaan `Rp` |

### Peran pengguna
- **Admin**: semua fitur, termasuk Laporan, Pengguna, Pengaturan, dan membatalkan transaksi.
- **Petugas (kasir)**: Beranda, Kasir, Riwayat, Produk, dan Kategori.

---

## 4. Tampilan: warna, mode gelap, logo

Buka **Pengaturan › Tampilan**: pilih tema siap pakai atau atur warna sendiri, mode Terang/Gelap/Ikuti perangkat, unggah **logo**, dan ganti gambar serta teks sampul beranda (atau klik **Ubah sampul** di Beranda). Klik **Simpan Tampilan** agar berlaku untuk semua pengguna.

## 5. Backup & ganti spreadsheet

Buka **Pengaturan › Data & Backup**:

| Fitur | Penjelasan |
|---|---|
| **Backup sekarang** | Menyalin utuh spreadsheet database ke folder "<Nama> — Backup" di Google Drive Anda. |
| **Backup otomatis** | Harian (±01.00) atau setiap Senin, dengan batas jumlah backup tersimpan. |
| **Ganti / pulihkan database** | Pilih spreadsheet atau backup di Drive lalu **Gunakan**. Struktur dicek lebih dulu dan kekurangannya dilengkapi otomatis. |
| **Buat database baru** | Spreadsheet kosong baru, misalnya untuk tutup buku tahunan. Akun dan tampilan ikut disalin. |

Spreadsheet lama tidak pernah dihapus saat database diganti. Setelah diganti, semua pengguna lain diminta masuk ulang.

**Darurat (spreadsheet terhapus):** buka file `Inti` di editor, isi `var DARURAT_URL = '';` dengan URL spreadsheet backup, jalankan fungsi **`daruratGantiDatabase`**, lalu kosongkan lagi barisnya.

## 6. Memperbarui kode tanpa kehilangan data

1. Tempel kode baru di editor lalu simpan.
2. **Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan**.
3. URL tetap sama dan data aman. Sheet atau kolom baru ditambahkan otomatis.
4. Sebelum update besar, buat **Backup sekarang** dulu.

## 7. Batasan

- Cocok untuk usaha kecil sampai menengah (ribuan sampai puluhan ribu transaksi, beberapa kasir bersamaan). Setiap penjualan dikunci (`LockService`) agar dua kasir tidak saling menimpa stok.
- **Butuh koneksi internet.** Tidak ada mode offline.
- **QRIS dan Transfer hanya dicatat**, tidak ada verifikasi pembayaran otomatis. Tampilkan QR toko Anda secara terpisah.
- Pencetakan memakai dialog cetak peramban. Tidak ada perintah langsung ke printer Bluetooth tanpa aplikasi layanan cetak. Tombol buka laci kas (cash drawer) belum tersedia.
- Satu produk dihitung satu stok (tidak ada varian atau resep bahan).
- Batas Google: 10 juta sel per spreadsheet dan 6 menit eksekusi per permintaan. Sesi login 6 jam. Setelah 5 kali salah sandi, akun dikunci 5 menit.

## 8. Pemecahan masalah

| Gejala | Solusi |
|---|---|
| Halaman putih / "Gagal memuat" | Pastikan semua file HTML ada dan namanya persis `Index`, `Style`, `JsInti`, `JsHalaman`. |
| "Stok … tinggal N" saat menjual | Stok kurang. Ubah stok di Produk, atau izinkan stok minus di Pengaturan. |
| Tombol Cetak tidak menampilkan printer | Pasang dan aktifkan layanan cetak printer di Setelan HP, lalu coba lagi. Atau pakai Simpan sebagai PDF / Bagikan. |
| Struk terpotong atau terlalu lebar | Ubah **Lebar kertas struk** (58/80 mm) di Pengaturan, dan atur margin ke "tidak ada" di dialog cetak. |
| Tombol Bagikan hanya menyalin teks | Peramban tidak mendukung berbagi langsung. Tempel teks di WhatsApp. |
| Tidak bisa login setelah ganti database | Akun yang berlaku adalah akun di spreadsheet baru. Gunakan opsi *Salin akun saya* saat mengganti database. |
| Backup otomatis tidak jalan | Simpan ulang jadwal di Pengaturan › Data & Backup, lalu cek menu **Pemicu** (⏰) di editor. |
