# **Product Requirements Document (PRD)**

# **Platform Manajemen Terpadu: Program Gizi (Dari Dapur ke Meja)**

| Atribut Dokumen | Keterangan |
| :---- | :---- |
| **Nama Produk** | Platform Manajemen Terpadu Program Gizi (Working Title: GiziHub / NutriChain) |
| **Versi Dokumen** | 1.0 (Draft Awal) |
| **Tanggal** | 18 Desember 2026 |
| **Target Pasar** | Program Makan Bergizi Gratis (MBG), Katering Institusi, Sekolah, Koperasi Pangan, & Pemerintah Daerah |
| **Status** | Siap untuk Review Stakeholder |

# **1\. Ringkasan Eksekutif (Executive Summary)**

Platform Manajemen Terpadu adalah ekosistem digital *end-to-end* yang dirancang untuk mengorkestrasi seluruh rantai pasok dan operasional program gizi—mulai dari perancangan menu oleh ahli gizi hingga distribusi makanan ke penerima manfaat dan pelaporan keuangan.

Dengan menghubungkan ahli gizi, dapur produksi, koperasi, dan supplier dalam satu sistem terintegrasi, platform ini menghilangkan silo data, mencegah kebocoran anggaran, meminimalkan food waste (limbah makanan), serta memastikan standar kecukupan gizi dan keamanan pangan (HACCP) terpenuhi secara konsisten.

# **2\. Latar Belakang & Pernyataan Masalah (Problem Statement)**

Saat ini, operasional program gizi berskala besar masih mengandalkan koordinasi manual (spreadsheet, aplikasi pesan instan, dan nota kertas) yang menimbulkan berbagai masalah:

* **Ketidaksinkronan Perencanaan & Pengadaan:** Menu yang dibuat ahli gizi sering tidak sesuai dengan ketersediaan stok atau fluktuasi harga bahan pangan di supplier/koperasi lokal.  
* **Inefisiensi & Kebocoran Anggaran:** Sulit melacak biaya riil per porsi (*cost per meal*) dan memverifikasi kesesuaian antara pesanan (PO), barang diterima, dan tagihan (invoice).  
* **Risiko Keterlambatan & Kualitas Distribusi:** Tidak adanya pelacakan *real-time* dari dapur produksi ke titik distribusi (sekolah/posko) meningkatkan risiko makanan basi atau terlambat sampai.  
* **Beban Administrasi Pelaporan:** Penyusunan laporan pertanggungjawaban (LPJ) keuangan dan rekapitulasi pemenuhan gizi memakan waktu lama dan rentan *human error*.

# **3\. Tujuan & Metrik Keberhasilan (Goals & Success Metrics)**

## **Tujuan Bisnis & Operasional**

* Mengdigitalisasi 100% alur kerja dari perencanaan menu hingga pencairan pembayaran supplier.  
* Menjamin standar gizi (kalori, protein, mikronutrien) terpenuhi di setiap porsi yang didistribusikan.  
* Memberdayakan koperasi dan supplier lokal melalui transparansi permintaan (*demand forecasting*) dan pembayaran tepat waktu.

## **Key Performance Indicators (KPIs)**

| Kategori | Metrik | Target (6 Bulan Pasca-Launch) |
| :---- | :---- | :---- |
| **Efisiensi Pengadaan** | Pengurangan selisih stok & *food waste* | Turun ≥ 20% |
| **Akurasi Distribusi** | Tingkat pengiriman tepat waktu (*On-Time Delivery*) | ≥ 98% |
| **Kepatuhan Gizi** | Kesesuaian nutrisi aktual vs standar menu | ≥ 95% |
| **Kecepatan Laporan** | Waktu tutup buku & pembuatan LPJ bulanan | Dari 7–14 hari menjadi \< 24 jam |
| **Adopsi Pengguna** | Retensi aktif bulanan (*Monthly Active Users*) tiap role | ≥ 85% |

# **4\. Target Pengguna & Peran (User Personas & Roles)**

| Peran (Role) | Tanggung Jawab Utama | Kebutuhan di Platform |
| :---- | :---- | :---- |
| **Ahli Gizi (Nutritionist)** | Menyusun siklus menu, menghitung AKG, memvalidasi kualitas bahan. | Bank resep terstandar, kalkulator gizi otomatis, estimasi biaya per porsi. |
| **Dapur Produksi (SPPG/Katering)** | Mengelola produksi harian, manajemen inventaris, dan pengemasan. | Rekap kebutuhan bahan otomatis, *production sheet*, kontrol porsi, *batch tracking*. |
| **Koperasi** | Mengoordinasikan pasokan dari anggota/petani lokal & mengelola transaksi. | Agregasi Purchase Order (PO), manajemen margin/kredit, pencatatan pembayaran. |
| **Supplier / Petani** | Menyediakan bahan pangan segar/kering sesuai spesifikasi dan jadwal. | Notifikasi PO masuk, konfirmasi pengiriman, unggah surat jalan & faktur. |
| **Kurir / Tim Distribusi** | Mengantarkan makanan jadi dari dapur ke titik penerima manfaat. | Aplikasi/tampilan mobile untuk checklist serah terima & bukti foto/tanda tangan. |
| **Admin Keuangan / Stakeholder** | Mengawasi anggaran, memverifikasi pembayaran, mengaudit program. | Dashboard eksekutif, *3-way matching* (PO–GRN–Invoice), laporan laba/rugi & *audit trail*. |

# **5\. Ruang Lingkup Fitur Utama (Functional Requirements)**

## **Modul 1: Perencanaan Menu & Gizi (Menu & Nutrition Planning)**

* **Siklus Menu Digital:** Pembuatan jadwal menu harian/mingguan/bulanan berdasarkan kelompok usia/penerima manfaat (mis. PAUD, SD, SMP, Ibu Hamil).  
* **Kalkulator Gizi Otomatis:** Menghitung makronutrien (energi, protein, lemak, karbohidrat) dan mikronutrien secara otomatis dari database komposisi pangan (mengacu pada TKPI/Tabel Komposisi Pangan Indonesia).  
* **Estimasi Biaya (Food Costing):** Menampilkan estimasi harga per porsi secara *real-time* berdasarkan harga bahan terkini dari koperasi/supplier.  
* **Alur Persetujuan (Approval Workflow):** Validasi menu oleh koordinator ahli gizi dan tim keuangan sebelum dieksekusi ke tahap pengadaan.

## **Modul 2: Pengadaan & Manajemen Rantai Pasok (Procurement & SCM)**

* **Konversi Resep ke Kebutuhan Bahan (MRP Sederhana):** Mengalikan menu yang disetujui dengan jumlah porsi penerima manfaat untuk menghasilkan daftar kebutuhan bahan baku otomatis.  
* **Manajemen Koperasi & Supplier:** Katalog produk, daftar harga kontrak/harian, SLA pengiriman, dan rating performa supplier.  
* **Penerbitan PO Otomatis:** Pembuatan dan pengiriman Purchase Order langsung ke koperasi atau supplier yang ditunjuk.  
* **Penerimaan Barang (Goods Receipt Note / GRN):** Pencatatan barang datang di dapur (berat aktual, kualitas/kesegaran, foto bukti) serta fitur retur jika bahan tidak sesuai spesifikasi.

## **Modul 3: Operasional Dapur & Inventaris (Kitchen Operations)**

* **Manajemen Stok (Inventory):** Pelacakan stok masuk, stok keluar, tanggal kedaluwarsa (FEFO \- *First Expired, First Out*), dan peringatan stok minimum.  
* **Instruksi Kerja Dapur (Production Sheet):** Panduan takaran bahan dan jumlah porsi yang harus dimasak per sif/hari.  
* **Kontrol Kualitas (QC) & Keamanan Pangan:** *Checklist* higienitas dapur, pencatatan suhu penyimpanan, dan pengambilan sampel makanan (*food sample retention*).

## **Modul 4: Distribusi & Serah Terima (Distribution & Proof of Delivery)**

* **Manajemen Rute & Titik Distribusi:** Daftar penerima manfaat (sekolah/posko) beserta alamat dan jumlah porsi spesifik per lokasi (termasuk catatan alergi/pantangan jika ada).  
* **Pelacakan Pengiriman (Live Status):** Status berubah dari *Disiapkan* → *Siap Kirim* → *Dalam Perjalanan* → *Diterima*.  
* **Bukti Serah Terima Digital (e-POD):** Unggah foto makanan tiba, konfirmasi jumlah wadah/porsi yang diterima, pencatatan baki/kotak kembali, dan tanda tangan digital penerima.

## **Modul 5: Keuangan & Pelaporan (Finance & Analytics)**

* **3-Way Matching Otomatis:** Mencocokkan data Purchase Order (PO), Goods Receipt Note (GRN), dan Invoice supplier sebelum proses pembayaran disetujui.  
* **Buku Besar & Arus Kas:** Pencatatan anggaran masuk, pengeluaran operasional dapur, biaya logistik, dan pembayaran ke koperasi/supplier.  
* **Dashboard Analitik & Ekspor Laporan:** Laporan eksekutif *real-time* (realisasi anggaran, kepatuhan gizi, performa supplier, tingkat *waste*) yang dapat diekspor ke format PDF/Excel untuk kebutuhan audit/LPJ.

# **6\. Alur Kerja Utama (End-to-End User Flow)**

* **Tahap 1 — Perencanaan (H-14 s.d. H-7):** Ahli gizi merancang siklus menu dan sistem menghitung kebutuhan gizi serta estimasi biaya. Admin menyetujui menu.  
* **Tahap 2 — Pengadaan (H-7 s.d. H-2):** Sistem mengagregasi kebutuhan bahan baku, menerbitkan PO ke koperasi/supplier, dan supplier mengonfirmasi ketersediaan.  
* **Tahap 3 — Penerimaan & Produksi (H-1 s.d. Hari H):** Supplier mengirim bahan ke dapur. Tim dapur memverifikasi kuantitas & kualitas (GRN), lalu memproduksi makanan sesuai *production sheet*.  
* **Tahap 4 — Distribusi (Hari H):** Kurir mengantar makanan ke sekolah/posko penerima. Penerima manfaat menandatangani e-POD melalui aplikasi/tautan mobile.  
* **Tahap 5 — Keuangan & Evaluasi (H+1 s.d. Akhir Bulan):** Sistem mencocokkan PO–GRN–Invoice secara otomatis. Admin memproses pembayaran, serta laporan keuangan dan capaian gizi terbentuk.

# **7\. Kebutuhan Non-Fungsional (Non-Functional Requirements)**

* **Aksesibilitas & Platform:** Web Dashboard (responsif) untuk Ahli Gizi, Admin Keuangan, dan Manajemen Dapur; Mobile-first Web/PWA atau aplikasi ringan untuk Kurir, Supplier, dan Penerima di lokasi dengan koneksi internet terbatas.  
* **Dukungan Offline Terbatas (Offline-first Capability):** Formulir penerimaan barang (GRN) dan bukti pengiriman (e-POD) dapat disimpan sementara di perangkat saat sinyal lemah dan tersinkronisasi otomatis saat kembali online.  
* **Keamanan Data & Audit:** *Role-Based Access Control* (RBAC) yang ketat; *Immutable Audit Trail* untuk setiap perubahan menu, PO, stok, dan transaksi keuangan; Enkripsi data saat transit (HTTPS/TLS) dan saat disimpan (*at rest*).  
* **Skalabilitas:** Arsitektur modular siap menangani *multi-dapur* (*multi-tenant*), ratusan supplier, dan ribuan titik distribusi secara paralel.

# **8\. Roadmap Pengembangan (Phasing)**

| Fase | Estimasi Durasi | Fokus Utama |
| :---- | :---- | :---- |
| **Fase 1: MVP** | Bulan 1–3 | Modul Perencanaan Menu & Gizi, Pengadaan (PO & GRN), serta Laporan Keuangan Dasar (Ekspor Excel/PDF). |
| **Fase 2: Operasional & Distribusi** | Bulan 4–6 | Modul Operasional Dapur (Inventaris/QC), Aplikasi Mobile/PWA untuk Kurir & e-POD, serta Portal Supplier/Koperasi. |
| **Fase 3: Otomatisasi & Skala** | Bulan 7–12 | Integrasi Payment Gateway/Perbankan untuk pencairan otomatis, Demand Forecasting berbasis AI, dan Dashboard Audit Pemerintah/Eksekutif. |

# **9\. Risiko & Strategi Mitigasi**

* **Literasi Digital Pengguna Lapangan (Supplier/Petani/Kurir):**  
  * *Mitigasi:* Menyediakan antarmuka yang sangat sederhana (minim teks padat, berbasis ikon dan panduan foto visual), serta mengintegrasikan notifikasi pesanan melalui WhatsApp API.  
* **Keterbatasan Sinyal di Daerah Terpencil:**  
  * *Mitigasi:* Mengimplementasikan arsitektur *offline-sync* lokal pada modul penerimaan barang dapur dan modul bukti distribusi (e-POD).  
* **Fluktuasi Harga Bahan Pangan Lokal:**  
  * *Mitigasi:* Menghadirkan fitur pembaruan harga fleksibel secara harian/mingguan dengan batas toleransi (*price cap*) yang disetujui otomatis atau dieskalasi ke admin keuangan bila melampaui ambang batas.