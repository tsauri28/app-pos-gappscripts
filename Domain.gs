/**
 * ============================================================
 *  LOGIKA DOMAIN — KASIR POS
 *  - HANDLER_DOMAIN : aksi API (dashboard, transaksi, laporan)
 *  - isiContoh()    : data contoh untuk wizard
 *  Semua handler menerima (p, s): p = parameter dari UI, s = sesi {u, n, r}.
 * ============================================================
 */

var HANDLER_DOMAIN = {
  dashboard:       { fn: aksiDashboard_ },
  transaksi_baru:  { fn: aksiTransaksiBaru_, tulis: 1 },
  transaksi_list:  { fn: aksiTransaksiList_ },
  transaksi_batal: { fn: aksiTransaksiBatal_, tulis: 1, admin: 1 },
  laporan:         { fn: aksiLaporan_ }
};

var HOOK = {};

var METODE_BAYAR = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' };

/* ---------- util domain ---------- */
function stokMin_(pr, cfg) { return pr.stok_min === '' || pr.stok_min === undefined ? cfg.stok_min_bawaan : num_(pr.stok_min); }
function hitungStok_(pr) { return pr.lacak_stok !== 'tidak'; }
function namaKategori_() { var o = {}; all_('kategori').forEach(function (k) { o[k.id_kategori] = k.nama; }); return o; }
function rp_(n) {
  var c = cfg_(), x = String(Math.round(num_(n)));
  return (c.satuan_uang || 'Rp') + ' ' + x.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
function jamSekarang_() { return Utilities.formatDate(new Date(), TZ, 'HH:mm'); }

/* ============================================================
 *  Transaksi penjualan (kepala + detail + stok)
 * ============================================================ */
function aksiTransaksiBaru_(p, s) {
  return simpanTransaksi_(p, s.n || s.u, {});
}

/**
 * Validasi SEMUA dulu, baru tulis. opsi.tanggal / opsi.jam dipakai untuk data contoh.
 * Mengembalikan struk lengkap (header + items) agar langsung bisa dicetak.
 */
function simpanTransaksi_(p, kasir, opsi) {
  opsi = opsi || {};
  var cfg = cfg_();
  var items = (p.items || []).filter(function (x) { return x && x.id_produk; });
  if (!items.length) throw new Error('Keranjang masih kosong. Ketuk produk untuk menambahkannya.');

  // gabungkan produk yang sama, jaga urutan
  var qty = {}, urut = [];
  items.forEach(function (x) {
    var id = String(x.id_produk), q = Number(x.qty);
    if (!isFinite(q) || q < 1 || Math.floor(q) !== q) throw new Error('Jumlah harus bilangan bulat minimal 1.');
    if (q > 9999) throw new Error('Jumlah terlalu besar.');
    if (!(id in qty)) { qty[id] = 0; urut.push(id); }
    qty[id] += q;
  });

  var P = idx_(all_('produk'), 'id_produk'), detail = [], subtotal = 0;
  urut.forEach(function (id) {
    var pr = P[id];
    if (!pr) throw new Error('Produk ' + id + ' tidak ditemukan. Muat ulang halaman Kasir.');
    if (pr.status === 'nonaktif') throw new Error('"' + pr.nama + '" sedang tidak dijual.');
    var stok = num_(pr.stok);
    if (hitungStok_(pr) && stok < qty[id] && cfg.stok_minus !== 'ya') {
      throw new Error('Stok "' + pr.nama + '" tinggal ' + stok + '. Kurangi jumlahnya.');
    }
    var harga = num_(pr.harga), sub = harga * qty[id];
    detail.push({ id_produk: id, nama_produk: pr.nama, harga: harga, qty: qty[id], subtotal: sub, _lacak: hitungStok_(pr), _stok: stok });
    subtotal += sub;
  });

  // diskon: nominal (rp) atau persen
  var dv = Math.max(0, num_(p.diskon)), diskon;
  if (p.diskon_tipe === 'persen') {
    if (dv > 100) throw new Error('Diskon persen maksimal 100.');
    diskon = Math.round(subtotal * dv / 100);
  } else {
    diskon = Math.min(subtotal, Math.round(dv));
  }
  var pajak = Math.round((subtotal - diskon) * num_(cfg.pajak_persen) / 100);
  var total = subtotal - diskon + pajak;

  var metode = String(p.metode || 'tunai');
  if (!METODE_BAYAR[metode]) throw new Error('Metode pembayaran tidak valid.');
  var bayar = Math.round(num_(p.bayar));
  if (metode === 'tunai') {
    if (bayar < total) throw new Error('Uang bayar kurang ' + rp_(total - bayar) + '.');
  } else {
    bayar = total;
  }
  var kembali = bayar - total;

  var tanggal = opsi.tanggal || hariIni_(), jam = opsi.jam || jamSekarang_();
  var id = nextId_('transaksi', 'id_transaksi', 'TRX', 6).make(1);
  var gen = nextId_('detail_transaksi', 'id_detail', 'DT', 7);
  var pelanggan = String(p.pelanggan || '').trim().slice(0, 60);
  var catatan = String(p.catatan || '').trim().slice(0, 200);

  insert_('transaksi', {
    id_transaksi: id, tanggal: tanggal, jam: jam, pelanggan: pelanggan, subtotal: subtotal, diskon: diskon, pajak: pajak,
    total: total, bayar: bayar, kembali: kembali, metode: metode, status: 'lunas', kasir: String(kasir || ''),
    catatan: catatan, dibuat_pada: sekarang_()
  });
  insertMany_('detail_transaksi', detail.map(function (d, i) {
    return { id_detail: gen.make(i + 1), id_transaksi: id, id_produk: d.id_produk, nama_produk: d.nama_produk, harga: d.harga, qty: d.qty, subtotal: d.subtotal };
  }));
  detail.forEach(function (d) {
    if (d._lacak) update_('produk', 'id_produk', d.id_produk, { stok: d._stok - d.qty, diubah_pada: sekarang_() });
  });
  log_(String(kasir || ''), 'transaksi', id + ' ' + total);

  return {
    id_transaksi: id, tanggal: tanggal, jam: jam, pelanggan: pelanggan, subtotal: subtotal, diskon: diskon, pajak: pajak,
    total: total, bayar: bayar, kembali: kembali, metode: metode, status: 'lunas', kasir: String(kasir || ''), catatan: catatan,
    jumlah_item: sum_(detail, function (d) { return d.qty; }),
    items: detail.map(function (d) { return { id_produk: d.id_produk, nama: d.nama_produk, harga: d.harga, qty: d.qty, subtotal: d.subtotal }; })
  };
}

/** Gabungkan header + detail menjadi objek struk. */
function gabungTransaksi_(filter) {
  var byT = {};
  all_('detail_transaksi').forEach(function (d) { (byT[d.id_transaksi] = byT[d.id_transaksi] || []).push(d); });
  return all_('transaksi').filter(filter || function () { return true; }).map(function (t) {
    var its = (byT[t.id_transaksi] || []).map(function (d) {
      return { id_produk: d.id_produk, nama: d.nama_produk, harga: num_(d.harga), qty: num_(d.qty), subtotal: num_(d.subtotal) };
    });
    ['subtotal', 'diskon', 'pajak', 'total', 'bayar', 'kembali'].forEach(function (k) { t[k] = num_(t[k]); });
    t.items = its;
    t.jumlah_item = sum_(its, function (x) { return x.qty; });
    return t;
  });
}

function aksiTransaksiList_(p, s) {
  var dari = String(p.dari || hariIni_()), sampai = String(p.sampai || hariIni_());
  if (dari > sampai) throw new Error('Tanggal awal harus sebelum tanggal akhir.');
  return gabungTransaksi_(function (t) { return t.tanggal >= dari && t.tanggal <= sampai; })
    .sort(function (a, b) { return a.id_transaksi < b.id_transaksi ? 1 : -1; }).slice(0, 500);
}

/** Batalkan transaksi (void): stok dikembalikan, baris tidak dihapus, laporan mengecualikannya. */
function aksiTransaksiBatal_(p, s) {
  var t = all_('transaksi').filter(function (x) { return x.id_transaksi === p.id_transaksi; })[0];
  if (!t) throw new Error('Transaksi tidak ditemukan.');
  if (t.status === 'batal') throw new Error('Transaksi ini sudah dibatalkan.');
  var P = idx_(all_('produk'), 'id_produk');
  all_('detail_transaksi').filter(function (d) { return d.id_transaksi === t.id_transaksi; }).forEach(function (d) {
    var pr = P[d.id_produk];
    if (pr && hitungStok_(pr)) update_('produk', 'id_produk', pr.id_produk, { stok: num_(pr.stok) + num_(d.qty), diubah_pada: sekarang_() });
  });
  update_('transaksi', 'id_transaksi', t.id_transaksi, { status: 'batal', catatan: (t.catatan ? t.catatan + ' · ' : '') + 'Dibatalkan ' + (s.n || s.u) + ' ' + sekarang_() });
  log_(s.u, 'transaksi_batal', t.id_transaksi);
  return true;
}

/* ============================================================
 *  Dashboard
 * ============================================================ */
function aksiDashboard_(p, s) {
  var cfg = cfg_(), today = hariIni_(), bulan = today.slice(0, 7), K = namaKategori_();
  var produk = all_('produk').filter(function (x) { return x.status !== 'nonaktif'; });
  var T = gabungTransaksi_(function (t) { return t.status !== 'batal'; });

  var hari = [], peta = {};
  for (var i = 6; i >= 0; i--) { var d = tambahHari_(today, -i); peta[d] = { tgl: d, omzet: 0, transaksi: 0 }; hari.push(peta[d]); }
  var omzetHari = 0, trxHari = 0, itemHari = 0, omzetBulan = 0, trxBulan = 0, laku = {};
  T.forEach(function (t) {
    if (peta[t.tanggal]) { peta[t.tanggal].omzet += t.total; peta[t.tanggal].transaksi++; }
    if (t.tanggal === today) { omzetHari += t.total; trxHari++; itemHari += t.jumlah_item; }
    if (t.tanggal.slice(0, 7) === bulan) { omzetBulan += t.total; trxBulan++; }
    if (selisih_(t.tanggal, today) <= 30) t.items.forEach(function (it) { laku[it.id_produk] = (laku[it.id_produk] || 0) + it.qty; });
  });

  function ringkas(pr) {
    return { id_produk: pr.id_produk, nama: pr.nama, kategori: K[pr.id_kategori] || 'Tanpa kategori', foto: pr.foto, harga: num_(pr.harga),
      stok: num_(pr.stok), lacak_stok: pr.lacak_stok, stok_min: stokMin_(pr, cfg), terjual30: laku[pr.id_produk] || 0 };
  }
  var terlaris = produk.filter(function (x) { return laku[x.id_produk]; })
    .sort(function (a, b) { return laku[b.id_produk] - laku[a.id_produk]; }).slice(0, 10).map(ringkas);
  if (terlaris.length < 8) {
    var ada = {}; terlaris.forEach(function (x) { ada[x.id_produk] = 1; });
    produk.forEach(function (x) { if (terlaris.length < 10 && !ada[x.id_produk]) terlaris.push(ringkas(x)); });
  }
  var pantau = produk.filter(hitungStok_);
  var menipis = pantau.filter(function (x) { return num_(x.stok) <= stokMin_(x, cfg); })
    .sort(function (a, b) { return num_(a.stok) - num_(b.stok); }).map(ringkas);
  var terbaru = T.sort(function (a, b) { return a.id_transaksi < b.id_transaksi ? 1 : -1; }).slice(0, 6).map(function (t) {
    return { id_transaksi: t.id_transaksi, tanggal: t.tanggal, jam: t.jam, total: t.total, metode: t.metode, jumlah_item: t.jumlah_item, kasir: t.kasir };
  });

  return {
    stats: {
      produk: produk.length, omzet_hari: omzetHari, transaksi_hari: trxHari, item_hari: itemHari,
      omzet_bulan: omzetBulan, transaksi_bulan: trxBulan,
      menipis: menipis.length, habis: pantau.filter(function (x) { return num_(x.stok) <= 0; }).length
    },
    tren: hari, terlaris: terlaris, menipis: menipis.slice(0, 8), terbaru: terbaru
  };
}

/* ============================================================
 *  Laporan per periode
 * ============================================================ */
function aksiLaporan_(p, s) {
  var dari = String(p.dari || hariIni_().slice(0, 8) + '01'), sampai = String(p.sampai || hariIni_());
  if (dari > sampai) throw new Error('Tanggal awal harus sebelum tanggal akhir.');
  var semua = gabungTransaksi_(function (t) { return t.tanggal >= dari && t.tanggal <= sampai; });
  var T = semua.filter(function (t) { return t.status !== 'batal'; });
  var harian = {}, produk = {}, metode = {};
  T.forEach(function (t) {
    var h = harian[t.tanggal] = harian[t.tanggal] || { tanggal: t.tanggal, transaksi: 0, omzet: 0 };
    h.transaksi++; h.omzet += t.total;
    var m = metode[t.metode] = metode[t.metode] || { metode: t.metode, label: METODE_BAYAR[t.metode] || t.metode, transaksi: 0, total: 0 };
    m.transaksi++; m.total += t.total;
    t.items.forEach(function (it) {
      var r = produk[it.id_produk] = produk[it.id_produk] || { id_produk: it.id_produk, nama: it.nama, qty: 0, omzet: 0 };
      r.qty += it.qty; r.omzet += it.subtotal;
    });
  });
  var omzet = sum_(T, function (t) { return t.total; });
  return {
    dari: dari, sampai: sampai,
    harian: Object.keys(harian).sort().map(function (k) { return harian[k]; }),
    produk: Object.keys(produk).map(function (k) { return produk[k]; }).sort(function (a, b) { return b.omzet - a.omzet; }),
    metode: Object.keys(metode).map(function (k) { return metode[k]; }).sort(function (a, b) { return b.total - a.total; }),
    total: {
      transaksi: T.length, batal: semua.length - T.length, omzet: omzet, rata: T.length ? Math.round(omzet / T.length) : 0,
      item: sum_(T, function (t) { return t.jumlah_item; }), diskon: sum_(T, function (t) { return t.diskon; }), pajak: sum_(T, function (t) { return t.pajak; })
    }
  };
}

/* ============================================================
 *  Data contoh (dipanggil wizard bila dicentang)
 * ============================================================ */
function isiContoh() {
  var t = sekarang_(), today = hariIni_();
  var kat = ['Kopi', 'Non-Kopi', 'Makanan', 'Camilan'];
  var gk = nextId_('kategori', 'id_kategori', 'KTG', 3);
  insertMany_('kategori', kat.map(function (n, i) { return { id_kategori: gk.make(i + 1), nama: n, dibuat_pada: t, diubah_pada: '' }; }));
  // kode, nama, kategori, harga, hitung stok?, stok, stok min
  var data = [
    ['KPI-001', 'Espresso', 'KTG001', 15000, 'tidak', 0, ''],
    ['KPI-002', 'Americano', 'KTG001', 18000, 'tidak', 0, ''],
    ['KPI-003', 'Kopi Susu Gula Aren', 'KTG001', 22000, 'tidak', 0, ''],
    ['KPI-004', 'Cappuccino', 'KTG001', 24000, 'tidak', 0, ''],
    ['NKP-001', 'Teh Tarik', 'KTG002', 16000, 'tidak', 0, ''],
    ['NKP-002', 'Coklat Dingin', 'KTG002', 20000, 'tidak', 0, ''],
    ['MKN-001', 'Nasi Goreng Spesial', 'KTG003', 28000, 'ya', 20, ''],
    ['MKN-002', 'Mie Goreng', 'KTG003', 24000, 'ya', 18, ''],
    ['MKN-003', 'Roti Bakar Coklat Keju', 'KTG003', 18000, 'ya', 12, ''],
    ['CML-001', 'Kentang Goreng', 'KTG004', 17000, 'ya', 14, ''],
    ['CML-002', 'Pisang Goreng', 'KTG004', 12000, 'ya', 9, 10],
    ['CML-003', 'Air Mineral 600ml', 'KTG004', 5000, 'ya', 30, 12]
  ];
  var gp = nextId_('produk', 'id_produk', 'PRD', 4);
  insertMany_('produk', data.map(function (d, i) {
    return { id_produk: gp.make(i + 1), foto: '', kode: d[0], nama: d[1], id_kategori: d[2], harga: d[3], lacak_stok: d[4], stok: d[5], stok_min: d[6], status: 'aktif', dibuat_pada: t, diubah_pada: '' };
  }));
  // [hari lalu, jam, metode, diskon rp, bayar, items[[id, qty]…], pelanggan]
  var trx = [
    [6, '09:15', 'tunai', 0, 100000, [['PRD0003', 2], ['PRD0009', 1]], ''],
    [6, '12:40', 'qris', 0, 0, [['PRD0007', 2], ['PRD0005', 2]], 'Bu Sari'],
    [5, '10:05', 'tunai', 0, 50000, [['PRD0002', 1], ['PRD0011', 2]], ''],
    [4, '13:20', 'tunai', 0, 60000, [['PRD0008', 1], ['PRD0006', 1], ['PRD0012', 2]], ''],
    [3, '08:50', 'transfer', 0, 0, [['PRD0004', 2], ['PRD0010', 1]], ''],
    [2, '19:30', 'tunai', 10000, 200000, [['PRD0007', 3], ['PRD0003', 3], ['PRD0011', 2]], 'Pak Budi'],
    [1, '11:10', 'tunai', 0, 70000, [['PRD0001', 2], ['PRD0009', 2]], ''],
    [0, '10:00', 'tunai', 0, 100000, [['PRD0003', 1], ['PRD0010', 2], ['PRD0012', 1]], '']
  ];
  trx.forEach(function (x) {
    simpanTransaksi_({
      metode: x[2], diskon: x[3], bayar: x[4], pelanggan: x[6],
      items: x[5].map(function (it) { return { id_produk: it[0], qty: it[1] }; })
    }, 'sistem', { tanggal: tambahHari_(today, -x[0]), jam: x[1] });
  });
}
