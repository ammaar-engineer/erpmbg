# Pengelompokan Fitur dan Kegunaannya

Dokumen ini mengelompokkan fitur aplikasi MBG-ERP berdasarkan tujuan operasional dan menjelaskan siapa yang menggunakannya serta keluaran yang dihasilkan. Cakupan dan fase mengacu pada PRD di [`index.md`](./index.md). Seluruh fitur di sini merupakan kebutuhan/rencana produk; keberadaannya di dokumen tidak berarti sudah tersedia di aplikasi.

## Daftar Isi

- [Ringkasan modul](#ringkasan-modul)
- [Ringkasan modul](#ringkasan-modul)
- [1. Perencanaan menu dan gizi](#1-perencanaan-menu-dan-gizi)
  - Siklus menu digital, bank resep, kalkulator gizi, food costing, persetujuan menu
- [2. Pengadaan dan rantai pasok (Procurement)](#2-pengadaan-dan-rantai-pasok-procurement)
  - Perhitungan kebutuhan bahan, katalog produk/pemasok, PO, koordinasi pemasok, kontrol harga, notifikasi
- [3. Penerimaan barang (GRN / Receipts)](#3-penerimaan-barang-goods-receipt-note-grn-atau-receipts)
  - Pencatatan penerimaan, pemeriksaan kualitas, selisih, bukti penerimaan, retur, offline-sync
- [4. Operasional dapur dan inventaris](#4-operasional-dapur-dan-inventaris)
  - Manajemen stok, batch/kedaluwarsa/FEFO, stok minimum, production sheet, kontrol porsi, QC pangan
- [5. Distribusi dan bukti serah terima](#5-distribusi-dan-bukti-serah-terima)
  - Lokasi penerima, rute, status pengiriman, e-POD, pengembalian wadah, offline-sync
- [6. Keuangan dan pelaporan](#6-keuangan-dan-pelaporan)
  - Invoice, 3-way matching, buku besar/arus kas, pembayaran, laporan/LPJ, analitik
- [7. Administrasi, pengguna, keamanan, dan audit](#7-administrasi-pengguna-keamanan-dan-audit)
  - Manajemen pengguna/organisasi, RBAC, audit trail, keamanan data
- [8. Pengelompokan berdasarkan fase roadmap](#8-pengelompokan-berdasarkan-fase-roadmap)
- [9. Hubungan antarfitur dalam alur kerja](#9-hubungan-antarfitur-dalam-alur-kerja)
- [10. Istilah yang digunakan](#10-istilah-yang-digunakan)

## Ringkasan modul

| Modul | Kegunaan utama | Pengguna utama | Fase rencana |
| --- | --- | --- | --- |
| Perencanaan menu dan gizi | Menetapkan menu, kecukupan gizi, dan estimasi biaya sebelum pengadaan | Ahli gizi, koordinator, keuangan | Fase 1 / MVP |
| Pengadaan dan rantai pasok | Mengubah kebutuhan bahan menjadi pesanan dan mengoordinasikan pemasok | Dapur, koperasi, supplier | Fase 1 / MVP |
| Penerimaan barang (GRN) | Mencatat kuantitas dan kondisi barang yang benar-benar diterima | Dapur, supplier | Fase 1 / MVP |
| Operasional dapur dan inventaris | Mengendalikan stok, produksi, dan keamanan pangan | Dapur | Fase 2 |
| Distribusi dan serah terima | Mengatur pengiriman porsi dan merekam bukti barang diterima | Dapur, kurir, penerima | Fase 2 |
| Keuangan dan pelaporan | Memeriksa transaksi, mengelola anggaran, dan menyediakan laporan | Keuangan, koperasi, manajemen, auditor | Dasar di Fase 1; analitik lanjutan Fase 3 |
| Administrasi dan akses | Mengatur pengguna, peran, organisasi, dan keterlacakan aktivitas | Admin, pemilik organisasi, auditor | Fondasi lintas fase |

---

## 1. Perencanaan menu dan gizi

**Tujuan:** memastikan menu yang direncanakan sesuai kelompok penerima, kebutuhan gizi, ketersediaan bahan, dan batas biaya sebelum diteruskan ke pengadaan.

### Fitur dan kegunaannya

- **Siklus menu digital** — menyusun menu harian, mingguan, atau bulanan untuk kelompok seperti PAUD, SD, SMP, dan ibu hamil. Menyediakan satu rencana yang dapat ditinjau oleh ahli gizi dan dapur.
- **Bank resep dan komposisi bahan** — menyimpan resep, takaran, satuan, dan jumlah porsi sebagai dasar perhitungan nutrisi dan kebutuhan pengadaan.
- **Kalkulator gizi** — menghitung energi, protein, lemak, karbohidrat, dan mikronutrien dari komposisi bahan pangan, dengan acuan TKPI sesuai PRD.
- **Food costing** — mengestimasi biaya per porsi berdasarkan harga bahan yang tersedia di sistem agar konsekuensi biaya terlihat saat menu dirancang.
- **Persetujuan menu** — memberi alur review dan persetujuan oleh pihak berwenang sebelum menu menjadi dasar kebutuhan bahan.

**Keluaran:** menu terjadwal dan disetujui, informasi gizi, jumlah porsi, serta estimasi biaya yang dapat digunakan untuk menghitung bahan.

## 2. Pengadaan dan rantai pasok (Procurement)

**Tujuan:** mengoordinasikan pembelian bahan yang dibutuhkan dapur berdasarkan menu dan jumlah porsi, serta menjaga keterlacakan dari permintaan sampai pesanan diterima.

### Fitur dan kegunaannya

- **Perhitungan kebutuhan bahan (MRP sederhana)** — mengalikan resep/menu yang disetujui dengan target porsi untuk menghasilkan daftar kebutuhan bahan baku.
- **Katalog produk dan pemasok** — menampilkan produk, spesifikasi, satuan, harga kontrak/harian, ketersediaan, dan informasi supplier/koperasi.
- **Pengelolaan permintaan dan Purchase Order (PO)** — membuat pesanan berisi bahan, jumlah, harga, tujuan, dan jadwal kirim; status PO membantu pihak terkait mengetahui apakah pesanan menunggu konfirmasi, dikirim, atau selesai.
- **Pemilihan dan koordinasi pemasok** — membantu koperasi mengalokasikan kebutuhan ke supplier berdasarkan harga, stok, dan jadwal yang disepakati.
- **Perubahan harga dan batas toleransi** — memperbarui harga secara berkala dan menandai perubahan yang melewati ambang batas untuk ditinjau atau dieskalasi.
- **Status dan notifikasi pesanan** — memberi informasi kepada dapur, koperasi, dan supplier saat pesanan dibuat, dikonfirmasi, atau mengalami perubahan.

**Keluaran:** PO yang disepakati, rencana pengiriman, dan jejak status pesanan. PO mencatat apa yang dipesan, bukan jumlah yang akhirnya diterima.

## 3. Penerimaan barang (Goods Receipt Note / GRN, atau Receipts)

**Tujuan:** membuktikan dan mencatat apa yang benar-benar tiba di dapur, lalu membandingkannya dengan PO.

### Fitur dan kegunaannya

- **Pencatatan penerimaan** — memilih PO terkait dan mencatat tanggal, pemasok, bahan, satuan, serta kuantitas aktual.
- **Pemeriksaan kualitas** — merekam kesegaran, kondisi, kesesuaian spesifikasi, dan hasil pemeriksaan barang.
- **Pencatatan selisih** — menunjukkan perbedaan antara jumlah dipesan dan jumlah diterima, serta menandai penerimaan yang perlu tindak lanjut.
- **Bukti penerimaan** — menyimpan foto atau dokumen pendukung sesuai kebutuhan operasional.
- **Retur atau penolakan** — mencatat bahan yang ditolak atau dikembalikan ketika kuantitas atau kualitas tidak sesuai.
- **Dukungan offline-sync (rencana)** — memungkinkan data GRN disimpan sementara saat koneksi terbatas dan disinkronkan ketika perangkat kembali online.

**Keluaran:** catatan GRN yang menunjukkan kuantitas dan kondisi aktual. Data ini menjadi dasar pembaruan stok serta pencocokan PO dengan invoice.

> **Perbedaan Procurement dan Receipts:** Procurement mencatat apa yang dipesan melalui PO. Receipts mencatat apa yang diterima secara aktual melalui GRN. Keduanya diperlukan agar selisih jumlah atau kualitas dapat diketahui sebelum tagihan dibayar.

## 4. Operasional dapur dan inventaris

**Tujuan:** memastikan bahan yang diterima tersimpan, digunakan, dan diolah dengan tepat serta mendukung keamanan pangan.

### Fitur dan kegunaannya

- **Manajemen stok** — mencatat stok masuk dan keluar untuk mengetahui bahan yang tersedia.
- **Pelacakan batch dan kedaluwarsa** — menghubungkan stok dengan batch dan tanggal kedaluwarsa; metode FEFO (First Expired, First Out) membantu menggunakan bahan yang lebih dulu kedaluwarsa.
- **Peringatan stok minimum** — mengingatkan dapur saat jumlah bahan mendekati ambang persediaan yang ditentukan.
- **Production sheet** — memberi instruksi bahan, takaran, jumlah porsi, dan kebutuhan per sif/hari berdasarkan menu yang akan diproduksi.
- **Kontrol porsi dan pencatatan produksi** — membantu dapur membandingkan rencana porsi dengan hasil produksi.
- **QC dan keamanan pangan** — menyediakan checklist higienitas, pencatatan suhu penyimpanan, dan pencatatan sampel makanan.

**Keluaran:** gambaran stok dan kedaluwarsa, instruksi produksi, serta rekaman kontrol kualitas dapur.

## 5. Distribusi dan bukti serah terima

**Tujuan:** mengirim makanan jadi ke titik penerima dengan jumlah dan waktu yang terpantau, kemudian merekam hasil serah terima.

### Fitur dan kegunaannya

- **Lokasi dan kebutuhan penerima** — menyimpan sekolah/posko tujuan, alamat, jumlah porsi, serta catatan alergi atau pantangan yang relevan.
- **Penjadwalan rute/pengiriman** — mengelompokkan titik distribusi dan membantu tim menyiapkan pengiriman.
- **Status pengiriman** — melacak tahapan seperti Disiapkan, Siap Kirim, Dalam Perjalanan, dan Diterima.
- **e-POD (electronic Proof of Delivery)** — mencatat jumlah porsi/wadah yang diterima, waktu serah terima, foto, serta tanda tangan penerima.
- **Pengembalian wadah** — mencatat baki atau kotak yang harus dikembalikan.
- **Dukungan offline-sync (rencana)** — menyimpan sementara bukti serah terima di perangkat saat sinyal terbatas dan menyinkronkannya kembali saat online.

**Keluaran:** status distribusi dan bukti digital bahwa makanan telah diserahkan.

## 6. Keuangan dan pelaporan

**Tujuan:** mengendalikan pengeluaran, memeriksa dasar tagihan, mencatat pembayaran, dan menyusun laporan operasional/keuangan.

### Fitur dan kegunaannya

- **Pencatatan invoice** — menghubungkan tagihan supplier/koperasi dengan PO dan penerimaan terkait.
- **3-way matching (PO–GRN–Invoice)** — membandingkan jumlah dan nilai yang dipesan, diterima, dan ditagihkan. Ketidaksesuaian dapat ditinjau sebelum pembayaran disetujui.
- **Buku besar dan arus kas** — merangkum anggaran masuk, biaya dapur, biaya logistik, utang/piutang, dan pembayaran supplier.
- **Pencatatan pembayaran** — menyimpan nilai, tanggal, status, dan rujukan transaksi pembayaran. Integrasi pencairan otomatis merupakan rencana Fase 3, bukan asumsi bahwa pembayaran berlangsung otomatis pada MVP.
- **Laporan keuangan dan LPJ** — menyiapkan ringkasan transaksi serta ekspor Excel/PDF sesuai kebutuhan pelaporan.
- **Dashboard analitik** — menampilkan realisasi anggaran, kepatuhan gizi, performa supplier, keterlambatan, dan tingkat food waste sesuai hak akses.

**Keluaran:** transaksi yang dapat ditelusuri, daftar tagihan yang perlu ditinjau, dan laporan untuk operasional maupun audit.

## 7. Administrasi, pengguna, keamanan, dan audit

**Tujuan:** memberi setiap pengguna akses sesuai tanggung jawabnya dan menjaga perubahan penting dapat ditelusuri.

### Fitur dan kegunaannya

- **Manajemen pengguna dan organisasi** — mengelola anggota, dapur, koperasi, supplier, dan titik distribusi dalam lingkup organisasi.
- **Role-Based Access Control (RBAC)** — membatasi menu, data, dan tindakan sesuai peran seperti ahli gizi, dapur, koperasi, supplier, kurir, keuangan, dan admin.
- **Audit trail** — mencatat siapa mengubah data penting, apa yang berubah, dan kapan perubahan dilakukan, termasuk pada menu, PO, stok, dan transaksi.
- **Keamanan data** — menerapkan autentikasi, otorisasi, serta perlindungan data saat transit dan tersimpan sesuai kebijakan sistem.

**Keluaran:** akses yang terpisah menurut peran serta histori perubahan yang mendukung peninjauan dan audit.

## 8. Pengelompokan berdasarkan fase roadmap

### Fase 1 — MVP

- Perencanaan menu dan gizi, termasuk persetujuan dan estimasi biaya.
- Pengadaan bahan, PO, dan penerimaan barang/GRN.
- Pencocokan PO–GRN–invoice dan laporan keuangan dasar dengan ekspor.

### Fase 2 — Operasional dan distribusi

- Inventaris, FEFO, production sheet, dan QC dapur.
- Portal koperasi/supplier.
- Tampilan mobile/PWA kurir, status pengiriman, serta e-POD.

### Fase 3 — Otomatisasi dan skala

- Integrasi pembayaran/perbankan untuk pencairan otomatis.
- Demand forecasting berbasis AI.
- Dashboard eksekutif dan audit pemerintah.

## 9. Hubungan antarfitur dalam alur kerja

1. Ahli gizi menyusun dan mengajukan menu.
2. Setelah disetujui, sistem menghitung kebutuhan bahan berdasarkan jumlah porsi.
3. Dapur/koperasi menerbitkan PO kepada pemasok yang dipilih.
4. Supplier mengirim barang; dapur memeriksa dan membuat GRN, termasuk selisih atau retur.
5. Stok yang diterima digunakan pada produksi dan pengendalian kualitas dapur.
6. Makanan dikirim ke titik distribusi dan serah terimanya dicatat melalui e-POD.
7. Keuangan mencocokkan PO, GRN, dan invoice, mencatat pembayaran, lalu menyiapkan laporan.

## 10. Istilah yang digunakan

| Istilah | Arti dalam aplikasi |
| --- | --- |
| **Menu / siklus menu** | Rencana makanan untuk tanggal/periode dan kelompok penerima tertentu |
| **MRP** | Perhitungan kebutuhan bahan berdasarkan resep/menu dan jumlah porsi |
| **PO (Purchase Order)** | Dokumen pesanan pembelian yang dikirim ke koperasi atau supplier |
| **GRN (Goods Receipt Note)** | Catatan barang yang benar-benar diterima, termasuk jumlah dan kondisi aktual |
| **Invoice** | Tagihan dari supplier/koperasi atas pesanan atau barang yang dipasok |
| **3-way matching** | Pemeriksaan kesesuaian antara PO, GRN, dan invoice |
| **FEFO** | Pengeluaran stok dengan tanggal kedaluwarsa terdekat lebih dahulu |
| **e-POD** | Bukti digital bahwa pengiriman telah diterima di lokasi tujuan |
| **RBAC** | Pengaturan akses berdasarkan peran pengguna |
