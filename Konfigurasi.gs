/**
 * ============================================================
 *  KONFIGURASI APLIKASI — KASIR POS
 *  Aplikasi kasir (Point of Sale) berbasis Google Apps Script +
 *  Google Spreadsheet, dirancang untuk dipakai di HP.
 *
 *  ATURAN PENTING (Apps Script memuat file satu per satu):
 *  - Isi file ini HANYA literal (objek/array/string/angka).
 *  - Jangan memanggil fungsi dari file lain di tingkat atas file.
 * ============================================================
 */

var APP = {
  kode: 'kasirpos',              // huruf kecil + angka saja. Penanda database & backup di Drive.
  nama: 'Kasir POS',             // nama bawaan (bisa diganti di wizard / Pengaturan)
  tagline: 'Kasir praktis untuk warung, kedai, dan toko',
  versi: '1.0.0',
  ikon: 'cart',
  tema: { primer: '#0f766e', latar: '#d6e6e3', mode: 'terang' },
  hero: {
    judul: 'Jualan lancar, struk langsung tercetak',
    lead: 'Catat penjualan dari HP, hitung kembalian otomatis, cetak atau bagikan struk, lalu pantau omzet harian kapan saja.'
  },
  fitur: [
    ['Kasir cepat di HP', 'Ketuk produk, atur jumlah, masukkan uang bayar. Kembalian dihitung otomatis.'],
    ['Cetak struk', 'Struk 58 mm atau 80 mm lewat printer thermal Bluetooth, atau bagikan lewat WhatsApp.'],
    ['Stok otomatis', 'Stok berkurang setiap penjualan dan kembali bila transaksi dibatalkan.'],
    ['Laporan omzet', 'Omzet harian, produk terlaris, dan rekap metode bayar. Unduh sebagai CSV.']
  ],
  contoh: 'Isi dengan data contoh (4 kategori, 12 produk, 8 transaksi)'
};

/**
 * MODUL = tabel master dengan halaman daftar + formulir otomatis.
 */
var MODUL = {
  produk: {
    label: 'Produk', tunggal: 'Produk',
    idKolom: 'id_produk', idPrefix: 'PRD', idPad: 4,
    judul: 'nama', sub: 'id_kategori', gambar: 'foto',
    tampilan: 'kartu',
    field: [
      { k: 'foto', l: 'Foto', t: 'gambar', penuh: 1 },
      { k: 'kode', l: 'Kode / barcode', t: 'teks', unik: 1, maks: 40, ket: 'Opsional. Bila diisi, bisa dicari atau dipindai di halaman Kasir.' },
      { k: 'nama', l: 'Nama produk', t: 'teks', wajib: 1, maks: 80 },
      { k: 'id_kategori', l: 'Kategori', t: 'ref', ref: 'kategori' },
      { k: 'harga', l: 'Harga jual', t: 'uang', wajib: 1, min: 0 },
      { k: 'lacak_stok', l: 'Hitung stok?', t: 'ya_tidak', awal: 'ya', ket: 'Pilih Tidak untuk minuman/jasa yang stoknya tidak dihitung.' },
      { k: 'stok', l: 'Stok', t: 'angka', awal: 0, min: 0, ket: 'Ubah langsung di sini saat barang datang atau setelah stok opname.' },
      { k: 'stok_min', l: 'Stok minimum', t: 'angka', min: 0, ket: 'Kosongkan untuk memakai nilai bawaan di Pengaturan.' },
      { k: 'status', l: 'Status', t: 'pilihan', opsi: [['aktif', 'Aktif (dijual)'], ['nonaktif', 'Nonaktif']], awal: 'aktif' }
    ],
    kolomDaftar: ['kode', 'nama', 'id_kategori', 'harga', 'stok', 'status'],
    cari: ['kode', 'nama'],
    filter: ['id_kategori', 'status'],
    dipakai: [{ tabel: 'detail_transaksi', kolom: 'id_produk', pesan: 'Produk ini sudah pernah terjual. Ubah statusnya menjadi Nonaktif agar riwayat penjualan tetap utuh.' }]
  },
  kategori: {
    label: 'Kategori', tunggal: 'Kategori',
    idKolom: 'id_kategori', idPrefix: 'KTG', idPad: 3,
    judul: 'nama', tampilan: 'tabel',
    field: [
      { k: 'nama', l: 'Nama kategori', t: 'teks', wajib: 1, unik: 1, maks: 60 }
    ],
    kolomDaftar: ['nama'],
    cari: ['nama'],
    dipakai: [{ tabel: 'produk', kolom: 'id_kategori', pesan: 'Kategori masih dipakai oleh produk.' }]
  }
};

/**
 * Tabel transaksi (tanpa CRUD otomatis). '*' = kolom teks.
 * detail_transaksi menyimpan SALINAN nama & harga produk supaya riwayat/struk tidak berubah
 * walau produk diedit kemudian.
 */
var SKEMA_EXTRA = {
  transaksi: ['id_transaksi*', 'tanggal*', 'jam*', 'pelanggan', 'subtotal', 'diskon', 'pajak', 'total', 'bayar', 'kembali', 'metode*', 'status*', 'kasir', 'catatan', 'dibuat_pada*'],
  detail_transaksi: ['id_detail*', 'id_transaksi*', 'id_produk*', 'nama_produk', 'harga', 'qty', 'subtotal']
};

/**
 * Pengaturan khusus aplikasi (wizard langkah "Aturan" + menu Pengaturan).
 */
var PENGATURAN_APP = [
  { k: 'alamat_struk', l: 'Alamat di struk', t: 'teks', awal: '', maks: 120, ket: 'Tampil di bawah nama usaha pada struk. Boleh kosong.' },
  { k: 'telp_struk', l: 'Telepon / WhatsApp di struk', t: 'teks', awal: '', maks: 30 },
  { k: 'kaki_struk', l: 'Teks penutup struk', t: 'teks', awal: 'Terima kasih sudah berbelanja!', maks: 100 },
  { k: 'lebar_kertas', l: 'Lebar kertas struk', t: 'pilihan', awal: '58', opsi: [['58', '58 mm (printer kecil)'], ['80', '80 mm']] },
  { k: 'pajak_persen', l: 'Pajak (%)', t: 'angka', awal: '0', min: 0, max: 100, ket: 'Ditambahkan ke total belanja. Isi 0 bila tidak memungut pajak.' },
  { k: 'stok_minus', l: 'Jual saat stok habis', t: 'pilihan', awal: 'tidak', opsi: [['tidak', 'Tolak (stok tidak boleh minus)'], ['ya', 'Izinkan (stok boleh minus)']] },
  { k: 'stok_min_bawaan', l: 'Stok minimum bawaan', t: 'angka', awal: '5', min: 0, max: 1000000, ket: 'Dipakai bila stok minimum produk dikosongkan.' },
  { k: 'satuan_uang', l: 'Awalan mata uang', t: 'teks', awal: 'Rp', maks: 6 }
];

/**
 * Menu atas. [kunci, label, ikon, 'admin' (opsional)]
 */
var MENU = [
  ['beranda', 'Beranda', 'home'],
  ['kasir', 'Kasir', 'cart'],
  ['riwayat', 'Riwayat', 'swap'],
  ['produk', 'Produk', 'cup'],
  ['kategori', 'Kategori', 'tag'],
  ['laporan', 'Laporan', 'chart', 'admin']
];

/**
 * Menu akun (dropdown avatar).
 */
var MENU_AKUN = [
  ['profil', 'Profil saya', 'user'],
  ['sandi', 'Ganti kata sandi', 'key'],
  ['mode', 'Mode gelap', 'moon'],
  ['-'],
  ['pengguna', 'Pengguna', 'users', 'admin'],
  ['pengaturan', 'Pengaturan', 'gear', 'admin'],
  ['-'],
  ['keluar', 'Keluar', 'out']
];
