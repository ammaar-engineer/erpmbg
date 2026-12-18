# Skema Database MBG-ERP

> Dokumen ini adalah rancangan konseptual dan relasional awal yang diturunkan dari fitur pada [`pengelompokan_fitur.md`](./pengelompokan_fitur.md) dan PRD [`index.md`](./index.md). Skema belum berarti seluruh tabel atau fitur sudah diimplementasikan. Tipe SQL ditulis secara portabel dengan asumsi PostgreSQL/Supabase; detail migrasi dan kebijakan RLS perlu divalidasi sebelum implementasi.

## Daftar Isi

- [Batas skema MVP](#batas-skema-mvp)
- [1. Prinsip rancangan](#1-prinsip-rancangan)
- [2. Konvensi dan tipe data](#2-konvensi-dan-tipe-data)
- [3. Ringkasan entitas](#3-ringkasan-entitas)
- [4. Relasi utama](#4-relasi-utama)
- [5. Rancangan tabel](#5-rancangan-tabel)
  - [5.1 Organisasi, pengguna, dan akses](#51-organisasi-pengguna-dan-akses)
  - [5.2 Menu dan nutrisi](#52-menu-dan-nutrisi)
  - [5.3 Mitra, katalog, dan harga](#53-mitra-katalog-dan-harga)
  - [5.4 Pengadaan dan PO](#54-pengadaan-dan-po)
  - [5.5 Penerimaan barang dan retur](#55-penerimaan-barang-dan-retur)
  - [5.6 Inventaris dan produksi](#56-inventaris-dan-produksi)
  - [5.7 Distribusi dan e-POD](#57-distribusi-dan-e-pod)
  - [5.8 Invoice, pencocokan, dan keuangan](#58-invoice-pencocokan-dan-keuangan)
  - [5.9 Audit dan sinkronisasi offline](#59-audit-dan-sinkronisasi-offline)
- [6. Diagram relasi](#6-diagram-relasi)
- [7. Alur relasi end-to-end](#7-alur-relasi-end-to-end)
- [8. Aturan integritas dan validasi](#8-aturan-integritas-dan-validasi)
- [9. Indeks dan performa](#9-indeks-dan-performa)
- [10. Keamanan dan RLS](#10-keamanan-dan-rls)
- [11. Tahapan implementasi](#11-tahapan-implementasi)
- [12. Pertanyaan yang perlu diputuskan](#12-pertanyaan-yang-perlu-diputuskan)

## Batas skema MVP

Untuk mempercepat MVP, implementasi awal dibatasi pada **17 tabel inti** yang mendukung alur menu → PO → GRN → invoice → pembayaran dan laporan dasar. Tabel di bagian lain yang tidak tercantum sebagai MVP merupakan rancangan target lanjutan, bukan kewajiban dibuat pada migrasi pertama.

**Tabel MVP:** `organizations`, `organization_members`, `kitchens`, `ingredients` (menggunakan entitas `food_ingredients` pada rancangan detail), `recipes`, `recipe_ingredients`, `menu_plans`, `menu_plan_items`, `partners`, `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items`, `supplier_invoices`, `supplier_invoice_items`, `payments`, dan `audit_events`.

**Penyederhanaan MVP:** role disimpan sebagai nilai terkontrol pada `organization_members` (belum memerlukan tabel `roles`); status persetujuan menu disimpan pada `menu_plans` (belum memerlukan `menu_approvals`); satu invoice mengacu pada satu PO; hasil 3-way matching dan catatan selisih sederhana disimpan pada invoice; nama bahan, satuan, dan harga disimpan sebagai snapshot pada item PO; katalog/riwayat harga terpisah belum diwajibkan. Laporan keuangan MVP adalah rekap transaksi, bukan buku besar akuntansi double-entry.

Batas ini adalah keputusan scope awal. Jika offline-sync GRN diwajibkan sejak MVP, tambahkan mekanisme idempotensi (`client_sync_records` atau mekanisme setara) sebelum implementasi offline.

## 1. Prinsip rancangan

1. **Multi-organisasi:** data operasional dimiliki oleh organisasi/tenant. Tabel domain utama membawa `organization_id` secara langsung atau mewarisinya melalui relasi yang wajib.
2. **Pemisahan identitas dan keanggotaan:** identitas login berada di penyedia autentikasi; hubungan pengguna dengan organisasi dan role disimpan di tabel aplikasi.
3. **Dokumen transaksi disimpan sebagai snapshot:** item PO menyimpan nama/spesifikasi/satuan/harga pada waktu pemesanan, dan item invoice menyimpan nilai yang ditagihkan. Perubahan katalog di kemudian hari tidak mengubah transaksi historis.
4. **Kuantitas dimodelkan per baris:** PO, GRN, invoice, dan retur mendukung banyak bahan per dokumen.
5. **Riwayat tidak dihapus secara fisik:** transaksi yang sudah dipakai atau disetujui dibatalkan/diarsipkan melalui status dan timestamp, bukan dihapus, untuk mempertahankan audit.
6. **Satuan dan angka eksplisit:** kuantitas, harga, nilai total, serta satuan disimpan terpisah dan tidak menggunakan tipe floating-point untuk nilai uang.
7. **Status transaksi terkontrol:** status sebaiknya menggunakan enum PostgreSQL atau tabel referensi/constraint, tidak berupa teks bebas.
8. **Bukti media:** gambar dan dokumen disimpan pada object storage; database menyimpan metadata dan object key, bukan byte file besar.
9. **Tahap bertahap:** MVP memprioritaskan menu, PO, GRN, invoice/pencocokan, dan laporan dasar. Inventaris lanjutan, QC, distribusi, dan otomasi menyusul sesuai roadmap.

## 2. Konvensi dan tipe data

- Nama tabel dan kolom menggunakan `snake_case`; tabel berupa nama jamak.
- Primary key internal menggunakan UUID (`uuid`). Nomor dokumen yang terlihat pengguna seperti `PO-2026-0001` disimpan pada kolom nomor bisnis terpisah.
- `created_at`, `updated_at`, dan waktu kejadian disimpan sebagai `timestamptz` UTC.
- Tanggal menu/pengiriman/produksi yang berupa tanggal kalender menggunakan `date`.
- Nilai uang menggunakan `numeric(18,2)` atau presisi yang ditetapkan kebijakan akuntansi; mata uang dicatat dengan `currency_code` (default `IDR`).
- Kuantitas menggunakan `numeric(18,4)` agar mendukung satuan pecahan bila diperlukan.
- Kolom `metadata`/`nutrition_data` bertipe `jsonb` hanya untuk atribut fleksibel; field penting yang digunakan untuk relasi, filter, dan validasi tetap menjadi kolom eksplisit.
- Kolom `organization_id` wajib di tabel transaksi multi-tenant. Foreign key yang terkait tenant harus divalidasi agar tidak merujuk record organisasi lain.
- Semua tabel penting memiliki foreign key, `NOT NULL` sesuai kebutuhan, constraint nilai, dan kebijakan penghapusan yang eksplisit.

## 3. Ringkasan entitas

| Domain | Entitas utama | Fungsi |
| --- | --- | --- |
| Organisasi dan akses | `organizations`, `organization_members`, `roles`, `kitchens`, `distribution_points` | Tenant, anggota/role, dapur, dan titik distribusi |
| Menu dan nutrisi | `beneficiary_groups`, `food_ingredients`, `recipes`, `recipe_ingredients`, `menu_plans`, `menu_plan_items`, `menu_approvals` | Siklus menu, resep, bahan, target penerima, dan persetujuan |
| Mitra dan katalog | `partners`, `partner_sites`, `products`, `supplier_products`, `price_quotes` | Koperasi/supplier, lokasi, katalog, dan riwayat harga |
| Pengadaan | `purchase_orders`, `purchase_order_items`, `purchase_order_events` | PO dan perubahan/statusnya |
| Penerimaan | `goods_receipts`, `goods_receipt_items`, `receipt_evidence`, `returns`, `return_items` | GRN, jumlah/kualitas aktual, bukti, dan retur |
| Inventaris/produksi | `inventory_locations`, `inventory_lots`, `stock_movements`, `production_runs`, `production_run_items`, `food_safety_checks` | Batch stok, transaksi stok, produksi, dan QC |
| Distribusi | `deliveries`, `delivery_stops`, `delivery_items`, `proofs_of_delivery`, `container_movements` | Rute, tujuan, jumlah porsi, e-POD, dan wadah |
| Keuangan | `supplier_invoices`, `supplier_invoice_items`, `matching_runs`, `matching_discrepancies`, `payments`, `ledger_accounts`, `ledger_entries` | Invoice, 3-way matching, pembayaran, dan buku besar |
| Audit/sinkronisasi | `audit_events`, `client_sync_records` | Jejak perubahan dan idempotensi sinkronisasi offline |

## 4. Relasi utama

- Satu `organization` memiliki banyak anggota, dapur, mitra, menu, transaksi, dan titik distribusi.
- Satu `organization_member` menghubungkan satu pengguna autentikasi dengan satu organisasi dan satu role; seorang pengguna dapat menjadi anggota beberapa organisasi.
- Satu `kitchen` dapat membuat banyak menu plan, PO, GRN, inventory location, production run, dan delivery.
- Satu `recipe` terdiri dari banyak `recipe_ingredients`; satu bahan dapat muncul pada banyak resep.
- Satu `menu_plan` memiliki banyak `menu_plan_items`; item mengacu ke resep dan kelompok penerima serta target porsi.
- Satu `purchase_order` dimiliki dapur dan ditujukan kepada satu mitra; PO memiliki banyak item.
- Satu `purchase_order` dapat memiliki beberapa GRN (pengiriman parsial); satu GRN memiliki banyak item penerimaan yang dapat mereferensikan item PO asal.
- Satu GRN dapat menghasilkan beberapa lot inventaris. Penerimaan yang ditolak/retur direkam melalui relasi retur, bukan mengubah jumlah historis yang diterima.
- Satu invoice diterbitkan oleh satu mitra dan dapat mengacu ke PO; item invoice dapat dicocokkan dengan item PO dan/atau penerimaan.
- Satu invoice dapat melewati beberapa proses matching dan diselesaikan oleh satu atau beberapa pembayaran sesuai kebijakan cicilan.
- Satu delivery memiliki banyak stop; setiap stop dapat mencatat e-POD dan banyak item makanan/wadah.

## 5. Rancangan tabel

Kolom di bawah adalah rancangan inti, bukan daftar final semua kolom. Kolom standar `created_at`, `updated_at`, dan bila relevan `created_by` dapat ditambahkan pada tabel sesuai kebutuhan.

### 5.1 Organisasi, pengguna, dan akses

#### `organizations`

Tenant/lembaga pemilik data.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `name` | text | NOT NULL |
| `slug` | text | NOT NULL, UNIQUE |
| `organization_type` | text/enum | Mis. operator MBG, koperasi, katering |
| `status` | text/enum | Aktif, ditangguhkan, ditutup |
| `timezone` | text | Default zona organisasi, mis. `Asia/Jakarta` |
| `created_at` | timestamptz | NOT NULL |

#### `roles`

Daftar role dalam konteks organisasi. Contoh: `org_admin`, `nutritionist`, `kitchen_operator`, `cooperative_operator`, `supplier`, `courier`, `finance`, `auditor`.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `key` | text | UNIQUE, stabil untuk kebijakan akses |
| `name` | text | Nama tampilan |
| `description` | text | Keterangan tanggung jawab |

#### `organization_members`

Keanggotaan user autentikasi pada tenant. `auth_user_id` merujuk ID user dari Supabase Auth; jangan menyimpan kata sandi di tabel ini.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `auth_user_id` | uuid | ID identitas autentikasi, NOT NULL |
| `role_id` | uuid | FK → `roles.id`, NOT NULL |
| `display_name` | text | Nama tampilan |
| `email` | text | Email kerja, bila diperlukan |
| `status` | text/enum | Diundang, aktif, dinonaktifkan |
| `UNIQUE` | `(organization_id, auth_user_id)` | Satu keanggotaan per user per organisasi |

#### `kitchens`

Dapur/SPPG atau fasilitas produksi milik tenant.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `code` | text | Kode internal, unik per organisasi |
| `name` | text | NOT NULL |
| `address` | text | Alamat |
| `timezone` | text | Opsional; default dari organisasi |
| `status` | text/enum | Aktif/nonaktif |

Constraint: `UNIQUE (organization_id, code)`.

#### `distribution_points`

Sekolah/posko atau tujuan penerima manfaat.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `code` | text | Kode unik per organisasi |
| `name` | text | NOT NULL |
| `address` | text | NOT NULL |
| `latitude`, `longitude` | numeric | Opsional; data lokasi dibatasi aksesnya |
| `contact_name`, `contact_phone` | text | Kontak operasional, dengan kebijakan privasi |
| `delivery_notes` | text | Instruksi serah terima |
| `status` | text/enum | Aktif/nonaktif |

### 5.2 Menu dan nutrisi

#### `beneficiary_groups`

Kelompok sasaran menu, misalnya PAUD, SD, SMP, atau ibu hamil.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `name` | text | NOT NULL |
| `age_min_months`, `age_max_months` | integer | Opsional; harus >= 0 dan rentangnya valid |
| `description` | text | Opsional |
| `nutrition_targets` | jsonb | Target gizi per kelompok; versikan sumber/acuan |

#### `food_ingredients`

Bahan pangan standar untuk resep dan kalkulasi nutrisi. Data komposisi dapat bersumber dari TKPI; simpan versi/sumber agar perhitungan historis dapat dijelaskan.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK nullable bila katalog global; pola kepemilikan perlu diputuskan |
| `code` | text | Kode bahan, unik pada katalog terkait |
| `name` | text | NOT NULL |
| `base_unit` | text | Satuan dasar perhitungan |
| `nutrition_per_100g` | jsonb | Energi dan zat gizi per 100 gram |
| `nutrition_source` | text | Mis. TKPI |
| `nutrition_source_version` | text | Versi/tanggal data acuan |
| `is_active` | boolean | Default true |

#### `recipes`

Resep standar yang disusun ahli gizi.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `name` | text | NOT NULL |
| `description` | text | Instruksi/pengolahan |
| `yield_servings` | numeric(18,4) | Jumlah porsi hasil resep, > 0 |
| `version` | integer | Versi resep; perubahan komposisi membuat versi baru atau snapshot |
| `status` | text/enum | Draft, aktif, diarsipkan |
| `created_by` | uuid | FK → `organization_members.id` |

#### `recipe_ingredients`

Tabel penghubung resep dan bahan pangan.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `recipe_id` | uuid | FK → `recipes.id`, NOT NULL |
| `ingredient_id` | uuid | FK → `food_ingredients.id`, NOT NULL |
| `quantity` | numeric(18,4) | Kuantitas untuk hasil resep, > 0 |
| `unit` | text | Satuan resep |
| `preparation_notes` | text | Opsional |
| `UNIQUE` | `(recipe_id, ingredient_id)` | Jika satu bahan hanya boleh satu baris per resep |

#### `menu_plans`

Satu rencana/siklus menu untuk dapur dan periode tertentu.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `kitchen_id` | uuid | FK → `kitchens.id`, NOT NULL |
| `name` | text | NOT NULL |
| `period_start`, `period_end` | date | NOT NULL; akhir >= awal |
| `status` | text/enum | Draft, diajukan, disetujui, ditolak, aktif, selesai |
| `nutrition_source_version` | text | Snapshot versi sumber komposisi gizi |
| `estimated_total_cost` | numeric(18,2) | Estimasi pada saat kalkulasi |
| `created_by` | uuid | FK → `organization_members.id` |

#### `menu_plan_items`

Jadwal menu per tanggal, kelompok, dan resep. Simpan snapshot biaya/nutrisi yang dihitung untuk rencana tersebut bila diperlukan audit historis.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `menu_plan_id` | uuid | FK → `menu_plans.id`, NOT NULL |
| `service_date` | date | NOT NULL |
| `beneficiary_group_id` | uuid | FK → `beneficiary_groups.id`, NOT NULL |
| `recipe_id` | uuid | FK → `recipes.id`, NOT NULL |
| `planned_servings` | integer | NOT NULL, >= 0 |
| `estimated_cost_per_serving` | numeric(18,2) | Snapshot biaya |
| `nutrition_snapshot` | jsonb | Hasil kalkulasi per porsi dan referensi sumber |
| `allergen_notes` | text | Catatan alergen/pantangan |

#### `menu_approvals`

Riwayat keputusan persetujuan, tidak hanya status terakhir.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `menu_plan_id` | uuid | FK → `menu_plans.id`, NOT NULL |
| `reviewer_member_id` | uuid | FK → `organization_members.id`, NOT NULL |
| `decision` | text/enum | Disetujui, ditolak, revisi |
| `comment` | text | Catatan peninjau |
| `decided_at` | timestamptz | NOT NULL |

### 5.3 Mitra, katalog, dan harga

#### `partners`

Koperasi dan supplier/petani sebagai mitra transaksi.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL (organisasi pembeli/pengelola) |
| `partner_type` | text/enum | Koperasi, supplier, petani |
| `name` | text | NOT NULL |
| `business_identifier` | text | Nomor identifikasi badan usaha bila diperlukan; lindungi data sensitif |
| `email`, `phone` | text | Kontak bisnis |
| `address` | text | Alamat utama |
| `status` | text/enum | Aktif, nonaktif, dalam peninjauan |
| `created_at` | timestamptz | NOT NULL |

Jika mitra juga pengguna aplikasi, hubungkan ke tenant/akun melalui tabel keanggotaan atau tabel relasi eksplisit; jangan menganggap `partner` otomatis merupakan akun autentikasi.

#### `partner_sites`

Lokasi pemasok, koperasi, atau titik serah yang berbeda dari alamat utama.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `partner_id` | uuid | FK → `partners.id`, NOT NULL |
| `name` | text | Nama gudang/lokasi |
| `address` | text | NOT NULL |
| `contact_name`, `contact_phone` | text | Opsional |
| `is_active` | boolean | Default true |

#### `products`

Katalog produk/bahan yang berlaku pada tenant atau katalog bersama.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK nullable untuk katalog global; tetapkan aturan katalog |
| `ingredient_id` | uuid | FK nullable → `food_ingredients.id` untuk pemetaan nutrisi |
| `sku` | text | Kode produk |
| `name` | text | NOT NULL |
| `specification` | text | Mutu, grade, ukuran, kemasan |
| `base_unit` | text | Satuan produk |
| `is_active` | boolean | Default true |

#### `supplier_products`

Produk yang ditawarkan mitra tertentu.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `partner_id` | uuid | FK → `partners.id`, NOT NULL |
| `product_id` | uuid | FK → `products.id`, NOT NULL |
| `partner_sku` | text | Kode produk di pihak mitra |
| `minimum_order_quantity` | numeric(18,4) | Minimum pesanan, default 0 |
| `lead_time_days` | integer | Perkiraan lead time, >= 0 |
| `is_available` | boolean | Ketersediaan saat ini |
| `UNIQUE` | `(partner_id, product_id)` | Satu penawaran aktif per produk/mitra; riwayat disimpan terpisah |

#### `price_quotes`

Riwayat harga dan periode berlaku untuk produk yang ditawarkan supplier.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `supplier_product_id` | uuid | FK → `supplier_products.id`, NOT NULL |
| `unit_price` | numeric(18,2) | >= 0 |
| `currency_code` | char(3) | Default `IDR` |
| `valid_from`, `valid_until` | timestamptz | Periode harga; akhir nullable |
| `price_cap` | numeric(18,2) | Opsional, ambang toleransi yang disetujui |
| `created_by` | uuid | FK ke anggota bila harga dimasukkan pengguna |

### 5.4 Pengadaan dan PO

#### `purchase_orders`

Header PO dari organisasi/dapur kepada satu mitra. Nomor dokumen unik dalam organisasi.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `kitchen_id` | uuid | FK → `kitchens.id`, NOT NULL |
| `partner_id` | uuid | FK → `partners.id`, NOT NULL |
| `po_number` | text | NOT NULL, UNIQUE per organisasi |
| `menu_plan_id` | uuid | FK nullable → `menu_plans.id` |
| `ordered_at` | timestamptz | NOT NULL |
| `expected_delivery_at` | timestamptz | Jadwal yang diminta |
| `status` | text/enum | Draft, menunggu persetujuan, disetujui, dikirim, dikonfirmasi, parsial, selesai, dibatalkan |
| `currency_code` | char(3) | Default `IDR` |
| `subtotal`, `tax_amount`, `total_amount` | numeric(18,2) | Snapshot nilai dokumen |
| `notes` | text | Catatan umum |
| `created_by` | uuid | FK → `organization_members.id` |
| `approved_by` | uuid | FK nullable → `organization_members.id` |
| `approved_at` | timestamptz | Opsional |

#### `purchase_order_items`

Baris bahan pada PO; nama dan harga merupakan snapshot saat transaksi dibuat.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `purchase_order_id` | uuid | FK → `purchase_orders.id`, NOT NULL |
| `product_id` | uuid | FK nullable → `products.id` |
| `ingredient_id` | uuid | FK nullable → `food_ingredients.id` |
| `description_snapshot` | text | Nama produk saat dipesan, NOT NULL |
| `specification_snapshot` | text | Spesifikasi saat dipesan |
| `ordered_quantity` | numeric(18,4) | NOT NULL, >= 0 |
| `unit_snapshot` | text | Satuan saat dipesan, NOT NULL |
| `unit_price` | numeric(18,2) | NOT NULL, >= 0 |
| `line_total` | numeric(18,2) | Snapshot hasil hitung |
| `notes` | text | Catatan per item |

#### `purchase_order_events`

Riwayat perubahan status dan aktivitas PO (mis. supplier konfirmasi atau pengiriman dijadwalkan).

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `purchase_order_id` | uuid | FK → `purchase_orders.id`, NOT NULL |
| `event_type` | text/enum | Jenis kejadian |
| `from_status`, `to_status` | text | Nilai status sebelum/sesudah |
| `actor_member_id` | uuid | FK nullable → `organization_members.id` |
| `occurred_at` | timestamptz | NOT NULL |
| `note` | text | Catatan |

### 5.5 Penerimaan barang dan retur

#### `goods_receipts`

Header GRN untuk satu pengiriman/penerimaan fisik. Satu PO dapat memiliki lebih dari satu GRN untuk mendukung pengiriman parsial.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `kitchen_id` | uuid | FK → `kitchens.id`, NOT NULL |
| `purchase_order_id` | uuid | FK → `purchase_orders.id`, NOT NULL |
| `grn_number` | text | NOT NULL, UNIQUE per organisasi |
| `received_at` | timestamptz | Waktu aktual penerimaan |
| `received_by` | uuid | FK → `organization_members.id`, NOT NULL |
| `delivery_note_number` | text | Nomor surat jalan supplier |
| `status` | text/enum | Draft, diterima, parsial, perlu tindak lanjut, dibatalkan |
| `notes` | text | Catatan penerimaan |

#### `goods_receipt_items`

Jumlah dan pemeriksaan aktual per baris penerimaan. Baris dapat merujuk item PO tertentu.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `goods_receipt_id` | uuid | FK → `goods_receipts.id`, NOT NULL |
| `purchase_order_item_id` | uuid | FK → `purchase_order_items.id`, NOT NULL |
| `received_quantity` | numeric(18,4) | Jumlah fisik yang tiba, >= 0 |
| `accepted_quantity` | numeric(18,4) | Jumlah yang diterima ke stok, >= 0 dan <= jumlah tiba |
| `rejected_quantity` | numeric(18,4) | Jumlah ditolak, >= 0 |
| `unit_snapshot` | text | Satuan penerimaan |
| `quality_status` | text/enum | Sesuai, perlu pemeriksaan, rusak, tidak sesuai |
| `quality_notes` | text | Hasil pemeriksaan |
| `expiry_date` | date | Kedaluwarsa, jika berlaku |
| `batch_code` | text | Batch supplier, jika tersedia |

#### `receipt_evidence`

Metadata bukti foto/dokumen untuk GRN. `storage_key` menunjuk objek di storage privat.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `goods_receipt_id` | uuid | FK → `goods_receipts.id`, NOT NULL |
| `goods_receipt_item_id` | uuid | FK nullable → `goods_receipt_items.id` |
| `storage_key` | text | Lokasi objek privat, NOT NULL |
| `file_name` | text | Nama asli yang telah disanitasi |
| `content_type` | text | MIME type yang divalidasi |
| `file_size_bytes` | bigint | Ukuran file |
| `uploaded_by` | uuid | FK → `organization_members.id` |
| `uploaded_at` | timestamptz | NOT NULL |

#### `returns`

Header retur kepada mitra atas barang yang sudah tercatat diterima.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `partner_id` | uuid | FK → `partners.id`, NOT NULL |
| `goods_receipt_id` | uuid | FK → `goods_receipts.id`, NOT NULL |
| `return_number` | text | NOT NULL, UNIQUE per organisasi |
| `status` | text/enum | Draft, diajukan, disetujui, dikirim kembali, dikreditkan, ditolak |
| `reason` | text | Alasan retur |
| `created_by` | uuid | FK → `organization_members.id` |
| `created_at` | timestamptz | NOT NULL |

#### `return_items`

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `return_id` | uuid | FK → `returns.id`, NOT NULL |
| `goods_receipt_item_id` | uuid | FK → `goods_receipt_items.id`, NOT NULL |
| `quantity` | numeric(18,4) | NOT NULL, > 0 |
| `unit_snapshot` | text | NOT NULL |
| `resolution` | text/enum | Penggantian, nota kredit, pengembalian dana, lainnya |

### 5.6 Inventaris dan produksi

#### `inventory_locations`

Lokasi gudang/area penyimpanan di dalam dapur.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `kitchen_id` | uuid | FK → `kitchens.id`, NOT NULL |
| `name` | text | Mis. gudang kering, chiller, freezer |
| `temperature_min`, `temperature_max` | numeric(6,2) | Batas suhu jika berlaku |
| `is_active` | boolean | Default true |

#### `inventory_lots`

Batch stok yang dapat ditelusuri ke GRN dan tanggal kedaluwarsa.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `kitchen_id` | uuid | FK → `kitchens.id`, NOT NULL |
| `inventory_location_id` | uuid | FK → `inventory_locations.id`, NOT NULL |
| `goods_receipt_item_id` | uuid | FK nullable → `goods_receipt_items.id` |
| `product_id` | uuid | FK nullable → `products.id` |
| `ingredient_id` | uuid | FK nullable → `food_ingredients.id` |
| `batch_code` | text | Kode batch internal/supplier |
| `expiry_date` | date | Nullable jika tidak berlaku |
| `quantity_received` | numeric(18,4) | Kuantitas awal, >= 0 |
| `unit` | text | Satuan stok |
| `created_at` | timestamptz | NOT NULL |

Saldo stok sebaiknya dihitung dari ledger `stock_movements` atau dipelihara sebagai proyeksi yang dapat direkonsiliasi, bukan diubah tanpa histori.

#### `stock_movements`

Ledger pergerakan stok yang tidak diubah secara diam-diam. Koreksi dibuat sebagai movement pembalik/penyesuaian baru.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `kitchen_id` | uuid | FK → `kitchens.id`, NOT NULL |
| `inventory_lot_id` | uuid | FK → `inventory_lots.id`, NOT NULL |
| `movement_type` | text/enum | Penerimaan, pemakaian produksi, retur, penyesuaian, transfer |
| `quantity_delta` | numeric(18,4) | Nilai positif/negatif dengan aturan jenis movement |
| `unit` | text | Satuan |
| `source_type`, `source_id` | text, uuid | Referensi GRN/produksi/retur; validasi referensi melalui aplikasi atau FK spesifik |
| `occurred_at` | timestamptz | NOT NULL |
| `created_by` | uuid | FK → `organization_members.id` |
| `reason` | text | Wajib untuk penyesuaian |

#### `production_runs`

Satu batch/sif produksi untuk menu dan target jumlah porsi tertentu.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `kitchen_id` | uuid | FK → `kitchens.id`, NOT NULL |
| `menu_plan_item_id` | uuid | FK → `menu_plan_items.id`, NOT NULL |
| `production_date` | date | NOT NULL |
| `shift_name` | text | Opsional |
| `planned_servings`, `produced_servings` | integer | >= 0 |
| `status` | text/enum | Direncanakan, berlangsung, selesai, dibatalkan |
| `started_at`, `completed_at` | timestamptz | Timestamp aktual |
| `created_by` | uuid | FK → `organization_members.id` |

#### `production_run_items`

Pemakaian bahan aktual per lot dan instruksi bahan yang dibutuhkan.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `production_run_id` | uuid | FK → `production_runs.id`, NOT NULL |
| `inventory_lot_id` | uuid | FK → `inventory_lots.id`, nullable saat rencana |
| `ingredient_id` | uuid | FK → `food_ingredients.id` |
| `planned_quantity`, `actual_quantity` | numeric(18,4) | Nilai rencana dan aktual |
| `unit` | text | Satuan |

#### `food_safety_checks`

Checklist higienitas, suhu, dan retensi sampel. Jenis inspeksi dapat dikembangkan menjadi template/checklist terpisah.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `kitchen_id` | uuid | FK → `kitchens.id`, NOT NULL |
| `production_run_id` | uuid | FK nullable → `production_runs.id` |
| `check_type` | text/enum | Higienitas, suhu, sampel, lainnya |
| `checked_at` | timestamptz | NOT NULL |
| `temperature_celsius` | numeric(6,2) | Untuk pemeriksaan suhu |
| `result` | text/enum | Lulus, gagal, perlu tindak lanjut |
| `details` | jsonb | Jawaban checklist terstruktur |
| `checked_by` | uuid | FK → `organization_members.id` |
| `sample_retain_until` | timestamptz | Opsional untuk sampel makanan |

### 5.7 Distribusi dan e-POD

#### `deliveries`

Header perjalanan pengiriman makanan dari dapur.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `kitchen_id` | uuid | FK → `kitchens.id`, NOT NULL |
| `delivery_number` | text | NOT NULL, unik per organisasi |
| `delivery_date` | date | NOT NULL |
| `courier_member_id` | uuid | FK nullable → `organization_members.id` |
| `status` | text/enum | Disiapkan, siap kirim, dalam perjalanan, sebagian diterima, diterima, gagal, dibatalkan |
| `started_at`, `completed_at` | timestamptz | Timestamp aktual |
| `notes` | text | Catatan rute |

#### `delivery_stops`

Titik berhenti/titik distribusi dalam satu delivery. `stop_order` menentukan urutan kunjungan yang direncanakan.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `delivery_id` | uuid | FK → `deliveries.id`, NOT NULL |
| `distribution_point_id` | uuid | FK → `distribution_points.id`, NOT NULL |
| `stop_order` | integer | NOT NULL, > 0 |
| `planned_arrival_at` | timestamptz | Opsional |
| `arrived_at` | timestamptz | Waktu aktual |
| `status` | text/enum | Menunggu, dalam perjalanan, diterima, sebagian, gagal |
| `UNIQUE` | `(delivery_id, stop_order)` | Urutan tidak duplikat dalam rute |

#### `delivery_items`

Menu/jumlah yang dikirim untuk satu stop. Untuk menghubungkan ke produksi, gunakan `production_run_id` bila tersedia.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `delivery_stop_id` | uuid | FK → `delivery_stops.id`, NOT NULL |
| `production_run_id` | uuid | FK nullable → `production_runs.id` |
| `description_snapshot` | text | Nama menu/produk yang dikirim |
| `planned_quantity` | numeric(18,4) | Jumlah dikirim |
| `accepted_quantity` | numeric(18,4) | Jumlah diterima, >= 0 |
| `unit` | text | Mis. porsi, wadah |
| `allergen_notes_snapshot` | text | Catatan relevan pada saat pengiriman |

#### `proofs_of_delivery`

Bukti penerimaan per stop, termasuk foto/tanda tangan yang disimpan di object storage privat.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `delivery_stop_id` | uuid | FK → `delivery_stops.id`, NOT NULL |
| `received_by_name` | text | Nama penerima yang dicatat |
| `received_at` | timestamptz | NOT NULL |
| `signature_storage_key` | text | Kunci objek privat, nullable |
| `photo_storage_keys` | jsonb | Daftar object key yang telah divalidasi |
| `notes` | text | Catatan serah terima |
| `captured_by` | uuid | FK → `organization_members.id` |
| `sync_client_id` | uuid | ID lokal untuk deduplikasi sinkronisasi |

#### `container_movements`

Pelacakan baki/kotak yang dikirim dan kembali.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `delivery_stop_id` | uuid | FK → `delivery_stops.id`, NOT NULL |
| `container_type` | text | Jenis wadah |
| `sent_quantity` | integer | >= 0 |
| `returned_quantity` | integer | >= 0 |
| `returned_at` | timestamptz | Nullable bila belum kembali |
| `notes` | text | Catatan |

### 5.8 Invoice, pencocokan, dan keuangan

#### `supplier_invoices`

Header invoice yang diterima dari supplier/koperasi. Nama tabel tetap berlaku untuk invoice mitra, termasuk koperasi.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `partner_id` | uuid | FK → `partners.id`, NOT NULL |
| `purchase_order_id` | uuid | FK nullable → `purchase_orders.id` |
| `invoice_number` | text | Nomor dari mitra, NOT NULL |
| `invoice_date` | date | NOT NULL |
| `due_date` | date | Opsional |
| `currency_code` | char(3) | Default `IDR` |
| `subtotal`, `tax_amount`, `total_amount` | numeric(18,2) | Nilai snapshot invoice |
| `status` | text/enum | Diterima, menunggu pencocokan, selisih, disetujui, sebagian dibayar, lunas, ditolak |
| `document_storage_key` | text | Object key invoice privat, nullable |
| `created_by` | uuid | FK → `organization_members.id` |
| `UNIQUE` | `(organization_id, partner_id, invoice_number)` | Cegah duplikasi invoice mitra |

#### `supplier_invoice_items`

Baris tagihan, dapat dipetakan ke item PO. GRN dapat berjumlah banyak sehingga kuantitas diterima dihitung dari penerimaan terkait; untuk pencocokan yang eksplisit dapat ditambahkan tabel alokasi invoice ke GRN.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `supplier_invoice_id` | uuid | FK → `supplier_invoices.id`, NOT NULL |
| `purchase_order_item_id` | uuid | FK nullable → `purchase_order_items.id` |
| `description_snapshot` | text | Deskripsi pada invoice |
| `quantity` | numeric(18,4) | Kuantitas ditagihkan |
| `unit_snapshot` | text | Satuan invoice |
| `unit_price` | numeric(18,2) | Harga pada invoice |
| `line_total` | numeric(18,2) | Nilai baris |

#### `invoice_receipt_allocations`

Tabel penghubung opsional tetapi dianjurkan untuk mencatat invoice item mana dicocokkan dengan item GRN tertentu, terutama untuk PO parsial atau invoice gabungan.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `supplier_invoice_item_id` | uuid | FK → `supplier_invoice_items.id`, NOT NULL |
| `goods_receipt_item_id` | uuid | FK → `goods_receipt_items.id`, NOT NULL |
| `matched_quantity` | numeric(18,4) | Kuantitas yang dialokasikan, >= 0 |
| `matched_amount` | numeric(18,2) | Nilai yang dialokasikan |
| `UNIQUE` | `(supplier_invoice_item_id, goods_receipt_item_id)` | Satu alokasi per pasangan |

#### `matching_runs`

Setiap proses pencocokan 3 arah disimpan agar hasil terdahulu dapat diaudit.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `supplier_invoice_id` | uuid | FK → `supplier_invoices.id`, NOT NULL |
| `run_number` | integer | Urutan percobaan per invoice |
| `result` | text/enum | Cocok, cocok dengan toleransi, ada selisih, gagal data |
| `matched_at` | timestamptz | NOT NULL |
| `matched_by` | uuid | FK → `organization_members.id` atau sistem |
| `summary` | jsonb | Ringkasan hasil, bukan pengganti baris selisih |
| `UNIQUE` | `(supplier_invoice_id, run_number)` | Urutan percobaan unik |

#### `matching_discrepancies`

Selisih kuantitas/harga yang ditemukan saat matching.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `matching_run_id` | uuid | FK → `matching_runs.id`, NOT NULL |
| `supplier_invoice_item_id` | uuid | FK nullable → `supplier_invoice_items.id` |
| `purchase_order_item_id` | uuid | FK nullable → `purchase_order_items.id` |
| `goods_receipt_item_id` | uuid | FK nullable → `goods_receipt_items.id` |
| `discrepancy_type` | text/enum | Kuantitas, harga, item tidak dikenal, penerimaan belum ada, pajak, lainnya |
| `expected_value`, `actual_value` | numeric(18,4) | Nilai pembanding dengan definisi unit yang jelas |
| `unit_or_currency` | text | Unit kuantitas atau kode mata uang |
| `resolution_status` | text/enum | Terbuka, diterima, ditolak, dikoreksi |
| `resolution_note` | text | Alasan penyelesaian |
| `resolved_by` | uuid | FK nullable → `organization_members.id` |
| `resolved_at` | timestamptz | Nullable |

#### `payments`

Pembayaran invoice secara penuh atau bertahap. Satu invoice dapat memiliki banyak pembayaran.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `supplier_invoice_id` | uuid | FK → `supplier_invoices.id`, NOT NULL |
| `payment_reference` | text | Referensi internal/penyedia, unik per organisasi bila ada |
| `amount` | numeric(18,2) | > 0 |
| `currency_code` | char(3) | Default `IDR` |
| `payment_method` | text/enum | Transfer, tunai, gateway, lainnya |
| `status` | text/enum | Dijadwalkan, diproses, berhasil, gagal, dibatalkan |
| `paid_at` | timestamptz | Waktu pembayaran berhasil |
| `recorded_by` | uuid | FK → `organization_members.id` |
| `provider_reference` | text | Referensi gateway/bank yang dibatasi aksesnya |

#### `ledger_accounts` dan `ledger_entries`

Struktur minimum untuk pencatatan buku besar. Desain double-entry lengkap, periode tutup buku, dan aturan akuntansi harus dikonfirmasi dengan kebutuhan finance sebelum dipakai sebagai ledger resmi.

`ledger_accounts`: `id uuid PK`, `organization_id uuid FK`, `code text`, `name text`, `account_type text/enum`, `is_active boolean`; `UNIQUE (organization_id, code)`.

`ledger_entries`: `id uuid PK`, `organization_id uuid FK`, `account_id uuid FK`, `entry_date date`, `debit numeric(18,2)`, `credit numeric(18,2)`, `currency_code char(3)`, `source_type text`, `source_id uuid`, `description text`, `created_by uuid FK`, `created_at timestamptz`. Setiap jurnal yang diposting harus seimbang (total debit = total kredit) dan pembetulan dilakukan dengan jurnal pembalik.

### 5.9 Audit dan sinkronisasi offline

#### `audit_events`

Append-only event untuk perubahan penting. Hindari menyimpan rahasia, token, kata sandi, atau payload sensitif penuh.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `actor_member_id` | uuid | FK nullable → `organization_members.id` (null untuk proses sistem) |
| `action` | text | Mis. create, update, approve, cancel, receive |
| `entity_type` | text | Nama domain/tabel |
| `entity_id` | uuid | ID record yang berubah |
| `occurred_at` | timestamptz | NOT NULL |
| `before_data`, `after_data` | jsonb | Perubahan yang disaring dari data sensitif |
| `request_id` | text | Korelasi lintas service/request |

#### `client_sync_records`

Mencegah duplikasi saat GRN/e-POD dari perangkat offline dikirim ulang setelah koneksi pulih.

| Kolom | Tipe | Aturan/keterangan |
| --- | --- | --- |
| `id` | uuid | PK |
| `organization_id` | uuid | FK → `organizations.id`, NOT NULL |
| `client_id` | text | Identitas instalasi/perangkat yang pseudonim |
| `client_record_id` | uuid | ID record yang dibuat offline |
| `entity_type` | text/enum | GRN, bukti pengiriman, atau jenis yang diizinkan |
| `server_entity_id` | uuid | ID record server setelah sinkronisasi |
| `synced_at` | timestamptz | Waktu server menerima |
| `UNIQUE` | `(organization_id, client_id, client_record_id)` | Idempotensi request sinkronisasi |

## 6. Diagram relasi

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : memiliki
  ROLES ||--o{ ORGANIZATION_MEMBERS : memberi
  ORGANIZATIONS ||--o{ KITCHENS : mengelola
  ORGANIZATIONS ||--o{ DISTRIBUTION_POINTS : memiliki
  ORGANIZATIONS ||--o{ BENEFICIARY_GROUPS : mendefinisikan
  ORGANIZATIONS ||--o{ RECIPES : menyimpan
  RECIPES ||--|{ RECIPE_INGREDIENTS : terdiri_dari
  FOOD_INGREDIENTS ||--o{ RECIPE_INGREDIENTS : digunakan
  ORGANIZATIONS ||--o{ MENU_PLANS : membuat
  KITCHENS ||--o{ MENU_PLANS : menjalankan
  MENU_PLANS ||--|{ MENU_PLAN_ITEMS : berisi
  RECIPES ||--o{ MENU_PLAN_ITEMS : memilih
  BENEFICIARY_GROUPS ||--o{ MENU_PLAN_ITEMS : menargetkan
  MENU_PLANS ||--o{ MENU_APPROVALS : ditinjau
  ORGANIZATIONS ||--o{ PARTNERS : bekerja_sama
  PARTNERS ||--o{ SUPPLIER_PRODUCTS : menawarkan
  PRODUCTS ||--o{ SUPPLIER_PRODUCTS : dipasok
  SUPPLIER_PRODUCTS ||--o{ PRICE_QUOTES : memiliki_harga
  KITCHENS ||--o{ PURCHASE_ORDERS : membuat
  PARTNERS ||--o{ PURCHASE_ORDERS : menerima
  MENU_PLANS ||--o{ PURCHASE_ORDERS : menjadi_dasar
  PURCHASE_ORDERS ||--|{ PURCHASE_ORDER_ITEMS : berisi
  PURCHASE_ORDERS ||--o{ PURCHASE_ORDER_EVENTS : mencatat
  PURCHASE_ORDERS ||--o{ GOODS_RECEIPTS : dipenuhi
  GOODS_RECEIPTS ||--|{ GOODS_RECEIPT_ITEMS : memuat
  PURCHASE_ORDER_ITEMS ||--o{ GOODS_RECEIPT_ITEMS : diterima_sebagai
  GOODS_RECEIPTS ||--o{ RECEIPT_EVIDENCE : didukung
  GOODS_RECEIPTS ||--o{ RETURNS : dapat_diretur
  RETURNS ||--|{ RETURN_ITEMS : berisi
  GOODS_RECEIPT_ITEMS ||--o{ RETURN_ITEMS : merujuk
  GOODS_RECEIPT_ITEMS ||--o{ INVENTORY_LOTS : membentuk
  INVENTORY_LOTS ||--o{ STOCK_MOVEMENTS : bergerak
  MENU_PLAN_ITEMS ||--o{ PRODUCTION_RUNS : diproduksi
  PRODUCTION_RUNS ||--o{ PRODUCTION_RUN_ITEMS : menggunakan
  PRODUCTION_RUNS ||--o{ FOOD_SAFETY_CHECKS : diperiksa
  KITCHENS ||--o{ DELIVERIES : mengirim
  DELIVERIES ||--|{ DELIVERY_STOPS : memiliki
  DISTRIBUTION_POINTS ||--o{ DELIVERY_STOPS : tujuan
  DELIVERY_STOPS ||--|{ DELIVERY_ITEMS : memuat
  DELIVERY_STOPS ||--o{ PROOFS_OF_DELIVERY : dibuktikan
  PARTNERS ||--o{ SUPPLIER_INVOICES : menagih
  PURCHASE_ORDERS ||--o{ SUPPLIER_INVOICES : dirujuk
  SUPPLIER_INVOICES ||--|{ SUPPLIER_INVOICE_ITEMS : berisi
  PURCHASE_ORDER_ITEMS ||--o{ SUPPLIER_INVOICE_ITEMS : ditagihkan
  SUPPLIER_INVOICE_ITEMS ||--o{ INVOICE_RECEIPT_ALLOCATIONS : dialokasikan
  GOODS_RECEIPT_ITEMS ||--o{ INVOICE_RECEIPT_ALLOCATIONS : dicocokkan
  SUPPLIER_INVOICES ||--o{ MATCHING_RUNS : diperiksa
  MATCHING_RUNS ||--o{ MATCHING_DISCREPANCIES : menemukan
  SUPPLIER_INVOICES ||--o{ PAYMENTS : dibayar
  ORGANIZATIONS ||--o{ AUDIT_EVENTS : mencatat
  ORGANIZATIONS ||--o{ CLIENT_SYNC_RECORDS : menyinkronkan
```

## 7. Alur relasi end-to-end

1. Ahli gizi menyusun `recipes` beserta `recipe_ingredients`, lalu menjadwalkannya pada `menu_plans` dan `menu_plan_items`.
2. Persetujuan tercatat sebagai `menu_approvals`. Saat menu disetujui, sistem menghitung kebutuhan bahan dan dapat menyimpan rujukan `menu_plan_id` pada PO.
3. Dapur membuat `purchase_orders` untuk `partners`; setiap bahan menjadi `purchase_order_items` dengan snapshot nama, satuan, dan harga.
4. Pengiriman dapat dilakukan bertahap. Setiap kedatangan membuat `goods_receipts` dan `goods_receipt_items` yang merujuk baris PO. Bukti file dicatat di `receipt_evidence`.
5. Kuantitas diterima yang lolos inspeksi membentuk `inventory_lots` dan movement stok. Barang yang tidak sesuai dapat dicatat pada `returns`/`return_items`.
6. Bahan digunakan oleh `production_runs`; pemakaian lot tercatat pada `production_run_items`. Checklist dan suhu disimpan di `food_safety_checks`.
7. Makanan hasil produksi dikaitkan ke `deliveries`, `delivery_stops`, dan `delivery_items`; penerimaan lokasi disimpan pada `proofs_of_delivery`.
8. Invoice mitra dicatat pada `supplier_invoices` dan `supplier_invoice_items`. Sistem membandingkannya terhadap PO dan GRN serta merekam tiap percobaan pada `matching_runs` dan selisih pada `matching_discrepancies`.
9. Setelah persetujuan, pembayaran dicatat di `payments`; transaksi akuntansi dapat menghasilkan `ledger_entries` sesuai kebijakan finance.
10. Perubahan penting dicatat di `audit_events`; GRN/e-POD yang dibuat offline dideduplikasi menggunakan `client_sync_records`.

## 8. Aturan integritas dan validasi

- Semua baris detail harus berada pada tenant yang sama dengan header dokumennya. Validasi ini tidak cukup hanya berdasarkan FK ID; gunakan composite FK bila skema mendukung atau validasi transaksi di server/database.
- `accepted_quantity + rejected_quantity` tidak boleh melebihi `received_quantity`.
- Akumulasi kuantitas diterima per `purchase_order_item` tidak boleh melewati jumlah dipesan tanpa override beralasan dan ber-audit.
- Jumlah retur per baris tidak boleh melebihi jumlah diterima dikurangi retur sebelumnya.
- Invoice yang disetujui tidak boleh melebihi toleransi harga/kuantitas tanpa keputusan pengguna berwenang dan catatan alasan.
- Jumlah pada invoice receipt allocation tidak boleh melebihi kuantitas invoice atau kuantitas GRN yang tersedia untuk dialokasikan.
- `line_total` dan `total_amount` harus dihitung ulang/diotorisasi oleh server, bukan dipercaya dari input browser.
- Perubahan status harus mengikuti transisi yang diizinkan; contoh PO selesai setelah pemenuhan diterima dan isu terbuka sudah ditangani sesuai kebijakan.
- Catat pembatalan dan koreksi sebagai event/transaksi baru; jangan menghapus dokumen yang telah disetujui atau dibukukan.
- Field alergi, kontak, lokasi, tanda tangan, dan bukti foto dapat memuat data sensitif; terapkan pembatasan akses, retensi, serta penghapusan sesuai kebijakan privasi.
- Gunakan operasi database transaksional untuk perubahan yang memperbarui beberapa tabel, misalnya GRN sekaligus membuat lot dan stock movement.

## 9. Indeks dan performa

Indeks awal yang disarankan:

- Indeks pada seluruh foreign key yang sering dipakai untuk join/filter.
- `organizations.slug` unik; `(organization_id, code)` pada dapur/titik distribusi.
- `(organization_id, status, ordered_at)` dan `(organization_id, po_number)` pada PO.
- `(organization_id, received_at)` dan `(purchase_order_id, received_at)` pada GRN.
- `(organization_id, partner_id, invoice_date)` serta unique `(organization_id, partner_id, invoice_number)` pada invoice.
- `(kitchen_id, ingredient_id, expiry_date)` atau indeks sejenis untuk pencarian stok FEFO.
- `(delivery_date, status, kitchen_id)` pada delivery dan `(delivery_id, stop_order)` unik pada stop.
- `(organization_id, occurred_at)` serta `(entity_type, entity_id, occurred_at)` pada audit.
- Evaluasi indeks berdasarkan query nyata dan `EXPLAIN ANALYZE`; hindari menambah indeks yang tidak digunakan karena memperlambat penulisan.

## 10. Keamanan dan RLS

- Aktifkan RLS pada tabel tenant dan gunakan prinsip **deny by default**.
- Kebijakan baca/tulis memastikan pengguna memiliki keanggotaan aktif pada `organization_id` baris yang diakses.
- Periksa role dan izin untuk tindakan seperti menyetujui menu/PO/invoice, mencatat retur, membukukan pembayaran, atau melihat laporan audit.
- Jangan menerima `organization_id`, `created_by`, atau nilai kewenangan dari browser sebagai bukti otorisasi; tentukan/validasi dari sesi server.
- Supplier hanya boleh melihat PO dan data yang ditujukan kepada mitra terkait; koperasi tidak otomatis boleh membaca semua tenant.
- Kurir hanya boleh mengakses delivery/stop yang ditugaskan dan informasi penerima yang memang dibutuhkan untuk pengiriman.
- Simpan foto, invoice, tanda tangan, dan surat jalan dalam bucket privat; gunakan signed URL berumur pendek setelah otorisasi.
- `audit_events` bersifat append-only untuk aplikasi biasa; batasi siapa yang dapat membaca audit dan jangan izinkan update/delete rutin.
- Jangan mencatat token, password, data pembayaran sensitif, atau isi dokumen lengkap ke log audit.
- Uji kebijakan RLS lintas tenant dan lintas role, termasuk akses objek storage.

## 11. Tahapan implementasi

### MVP — alur menu, pengadaan, penerimaan, dan keuangan dasar

Implementasikan terlebih dahulu 17 tabel inti yang tercantum pada bagian [Batas skema MVP](#batas-skema-mvp):

- Organisasi/akses minimum: `organizations`, `organization_members`, `kitchens`.
- Menu/gizi: `food_ingredients`, `recipes`, `recipe_ingredients`, `menu_plans`, `menu_plan_items`.
- Pengadaan/penerimaan: `partners`, `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items`.
- Keuangan/audit: `supplier_invoices`, `supplier_invoice_items`, `payments`, `audit_events`.

MVP menggunakan satu invoice untuk satu PO; hasil pencocokan sederhana dan alasan selisih dapat disimpan pada invoice. Item PO menyimpan snapshot produk/bahan, satuan, dan harga. Laporan awal berupa rekap PO, GRN, invoice, dan pembayaran. Belum termasuk ledger double-entry, katalog harga terpisah, multi-lokasi stok, atau workflow matching yang menyimpan banyak percobaan.

**Catatan penghitungan jumlah tabel:** jumlah 17 adalah hitungan tabel domain inti di atas. Jika autentikasi menggunakan Supabase, `auth.users` dikelola Supabase dan tidak dihitung sebagai tabel aplikasi; tabel lookup seperti roles juga tidak dibuat terpisah pada versi MVP ini.

### Fase 2 — operasional dapur dan distribusi

Tambahkan tabel saat fitur terkait mulai dibangun:

- `beneficiary_groups`, `menu_approvals` jika target penerima dan approval membutuhkan model terpisah.
- `products`, `supplier_products`, `price_quotes`, `partner_sites` untuk katalog, harga, dan lokasi mitra bila diperlukan.
- `inventory_locations` bila dapur perlu lebih dari satu lokasi; jika tidak, tambahkan `inventory_lots` dan `stock_movements` dengan relasi langsung ke `kitchen_id`.
- `inventory_lots`, `stock_movements`, `production_runs`, `production_run_items`, `food_safety_checks`.
- `distribution_points`, `deliveries`, `delivery_stops`, `delivery_items`, `proofs_of_delivery`, `container_movements`.
- `receipt_evidence` jika bukti GRN memerlukan banyak file atau metadata per file; untuk awal dapat menyimpan satu object key sederhana di GRN.
- `client_sync_records` sebelum mengaktifkan offline-sync GRN/e-POD agar pengiriman ulang data idempoten.

### Fase 3 — keuangan dan otomatisasi lanjutan

- `invoice_receipt_allocations`, `matching_runs`, dan `matching_discrepancies` saat invoice gabungan/parsial atau histori matching detail dibutuhkan.
- `ledger_accounts` dan `ledger_entries` (disarankan ditambah header `ledger_transactions`) setelah aturan pembukuan double-entry disepakati.
- Integrasi perbankan/payment gateway dan pencatatan referensi provider.
- Peramalan kebutuhan; simpan hasil forecast beserta periode, input, versi model, dan jejak persetujuan dalam domain terpisah jika disetujui.
- Dashboard audit/eksekutif dan skala analitik; pertimbangkan view/materialized view atau gudang analitik, bukan membebani tabel transaksi.

## 12. Pertanyaan yang perlu diputuskan

Sebelum membuat migrasi produksi, stakeholder perlu menetapkan:

1. Apakah satu organisasi dapat memiliki banyak dapur, dan apakah koperasi/supplier merupakan organisasi tenant terpisah atau hanya record mitra?
2. Apakah satu PO hanya boleh ditujukan ke satu supplier? Rancangan saat ini menetapkan satu mitra per PO; agregasi kebutuhan ke beberapa pemasok menghasilkan beberapa PO.
3. Apakah invoice dapat mencakup beberapa PO/GRN, dan apakah satu PO dapat ditagih melalui beberapa invoice? Rancangan ini mendukung PO parsial, tetapi aturan alokasi invoice harus dipastikan.
4. Aturan unit konversi: apakah produk yang sama dapat dibeli dalam karung/kilogram atau kemasan lain? Jika ya, perlu tabel `units_of_measure` dan konversi yang berversi.
5. Sumber resmi komposisi gizi/TKPI, cara memperbarui datanya, dan kewajiban menyimpan versi perhitungan historis.
6. Kebijakan approval menu, PO, retur, invoice, serta toleransi perbedaan harga dan jumlah.
7. Kebutuhan pajak, diskon, ongkir, termin, mata uang, dan standar pembukuan/LPJ.
8. Periode retensi bukti, audit log, tanda tangan, kontak, dan data penerima manfaat.
9. Apakah data penerima disimpan sebagai data agregat jumlah porsi saja atau mencakup identitas individu? Rancangan ini mengutamakan data agregat dan tidak mendefinisikan tabel identitas penerima individu.
10. Implementasi autentikasi yang dipilih dan pemetaan `auth_user_id`; jika menggunakan Supabase, ID merujuk `auth.users.id` dan harus diakses melalui pola aman.

## 13. Diagram relasi Mermaid

Diagram berikut merangkum entitas inti beserta foreign key utamanya. Diagram ini membantu memahami struktur relasi secara visual; rincian atribut, constraint, dan aturan bisnis tetap mengacu pada bagian rancangan tabel di atas.

```mermaid
erDiagram
  ORGANIZATIONS {
    uuid id PK
    text name
    text slug
  }
  ORGANIZATION_MEMBERS {
    uuid id PK
    uuid organization_id FK
    uuid auth_user_id
    uuid role_id FK
    text status
  }
  ROLES {
    uuid id PK
    text key
    text name
  }
  KITCHENS {
    uuid id PK
    uuid organization_id FK
    text name
  }
  DISTRIBUTION_POINTS {
    uuid id PK
    uuid organization_id FK
    text name
    text address
  }
  BENEFICIARY_GROUPS {
    uuid id PK
    uuid organization_id FK
    text name
  }
  FOOD_INGREDIENTS {
    uuid id PK
    text name
    text base_unit
    jsonb nutrition_per_100g
  }
  RECIPES {
    uuid id PK
    uuid organization_id FK
    text name
    integer version
  }
  RECIPE_INGREDIENTS {
    uuid id PK
    uuid recipe_id FK
    uuid ingredient_id FK
    numeric quantity
    text unit
  }
  MENU_PLANS {
    uuid id PK
    uuid organization_id FK
    uuid kitchen_id FK
    date period_start
    date period_end
    text status
  }
  MENU_PLAN_ITEMS {
    uuid id PK
    uuid menu_plan_id FK
    uuid recipe_id FK
    uuid beneficiary_group_id FK
    integer planned_servings
    date service_date
  }
  MENU_APPROVALS {
    uuid id PK
    uuid menu_plan_id FK
    uuid reviewer_member_id FK
    text decision
  }
  PARTNERS {
    uuid id PK
    uuid organization_id FK
    text partner_type
    text name
  }
  PRODUCTS {
    uuid id PK
    text name
    text base_unit
  }
  SUPPLIER_PRODUCTS {
    uuid id PK
    uuid partner_id FK
    uuid product_id FK
  }
  PRICE_QUOTES {
    uuid id PK
    uuid supplier_product_id FK
    numeric unit_price
    timestamptz valid_from
  }
  PURCHASE_ORDERS {
    uuid id PK
    uuid organization_id FK
    uuid kitchen_id FK
    uuid partner_id FK
    uuid menu_plan_id FK
    text po_number
    text status
  }
  PURCHASE_ORDER_ITEMS {
    uuid id PK
    uuid purchase_order_id FK
    uuid product_id FK
    numeric ordered_quantity
    numeric unit_price
  }
  PURCHASE_ORDER_EVENTS {
    uuid id PK
    uuid purchase_order_id FK
    text event_type
    timestamptz occurred_at
  }
  GOODS_RECEIPTS {
    uuid id PK
    uuid organization_id FK
    uuid kitchen_id FK
    uuid purchase_order_id FK
    text grn_number
    timestamptz received_at
  }
  GOODS_RECEIPT_ITEMS {
    uuid id PK
    uuid goods_receipt_id FK
    uuid purchase_order_item_id FK
    numeric received_quantity
    numeric accepted_quantity
  }
  RECEIPT_EVIDENCE {
    uuid id PK
    uuid goods_receipt_id FK
    text storage_key
  }
  RETURNS {
    uuid id PK
    uuid goods_receipt_id FK
    uuid partner_id FK
    text return_number
  }
  RETURN_ITEMS {
    uuid id PK
    uuid return_id FK
    uuid goods_receipt_item_id FK
    numeric quantity
  }
  INVENTORY_LOCATIONS {
    uuid id PK
    uuid kitchen_id FK
    text name
  }
  INVENTORY_LOTS {
    uuid id PK
    uuid inventory_location_id FK
    uuid goods_receipt_item_id FK
    uuid product_id FK
    date expiry_date
    numeric quantity_received
  }
  STOCK_MOVEMENTS {
    uuid id PK
    uuid inventory_lot_id FK
    text movement_type
    numeric quantity_delta
  }
  PRODUCTION_RUNS {
    uuid id PK
    uuid kitchen_id FK
    uuid menu_plan_item_id FK
    date production_date
    integer planned_servings
  }
  PRODUCTION_RUN_ITEMS {
    uuid id PK
    uuid production_run_id FK
    uuid inventory_lot_id FK
    numeric actual_quantity
  }
  FOOD_SAFETY_CHECKS {
    uuid id PK
    uuid kitchen_id FK
    uuid production_run_id FK
    text check_type
    text result
  }
  DELIVERIES {
    uuid id PK
    uuid kitchen_id FK
    text delivery_number
    date delivery_date
    text status
  }
  DELIVERY_STOPS {
    uuid id PK
    uuid delivery_id FK
    uuid distribution_point_id FK
    integer stop_order
    text status
  }
  DELIVERY_ITEMS {
    uuid id PK
    uuid delivery_stop_id FK
    uuid production_run_id FK
    numeric planned_quantity
    numeric accepted_quantity
  }
  PROOFS_OF_DELIVERY {
    uuid id PK
    uuid delivery_stop_id FK
    timestamptz received_at
    uuid captured_by FK
  }
  CONTAINER_MOVEMENTS {
    uuid id PK
    uuid delivery_stop_id FK
    integer sent_quantity
    integer returned_quantity
  }
  SUPPLIER_INVOICES {
    uuid id PK
    uuid organization_id FK
    uuid partner_id FK
    uuid purchase_order_id FK
    text invoice_number
    numeric total_amount
    text status
  }
  SUPPLIER_INVOICE_ITEMS {
    uuid id PK
    uuid supplier_invoice_id FK
    uuid purchase_order_item_id FK
    numeric quantity
    numeric line_total
  }
  INVOICE_RECEIPT_ALLOCATIONS {
    uuid id PK
    uuid supplier_invoice_item_id FK
    uuid goods_receipt_item_id FK
    numeric matched_quantity
  }
  MATCHING_RUNS {
    uuid id PK
    uuid supplier_invoice_id FK
    integer run_number
    text result
  }
  MATCHING_DISCREPANCIES {
    uuid id PK
    uuid matching_run_id FK
    text discrepancy_type
    text resolution_status
  }
  PAYMENTS {
    uuid id PK
    uuid supplier_invoice_id FK
    numeric amount
    text status
    timestamptz paid_at
  }
  LEDGER_ACCOUNTS {
    uuid id PK
    uuid organization_id FK
    text code
    text account_type
  }
  LEDGER_ENTRIES {
    uuid id PK
    uuid account_id FK
    date entry_date
    numeric debit
    numeric credit
  }
  AUDIT_EVENTS {
    uuid id PK
    uuid organization_id FK
    uuid actor_member_id FK
    text entity_type
    uuid entity_id
    timestamptz occurred_at
  }
  CLIENT_SYNC_RECORDS {
    uuid id PK
    uuid organization_id FK
    uuid server_entity_id
    text entity_type
    timestamptz synced_at
  }

  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : memiliki
  ROLES ||--o{ ORGANIZATION_MEMBERS : menetapkan
  ORGANIZATIONS ||--o{ KITCHENS : mengelola
  ORGANIZATIONS ||--o{ DISTRIBUTION_POINTS : memiliki
  ORGANIZATIONS ||--o{ BENEFICIARY_GROUPS : mendefinisikan
  ORGANIZATIONS ||--o{ RECIPES : menyimpan
  ORGANIZATIONS ||--o{ MENU_PLANS : memiliki
  ORGANIZATIONS ||--o{ PARTNERS : bekerja_sama
  ORGANIZATIONS ||--o{ PURCHASE_ORDERS : memiliki
  ORGANIZATIONS ||--o{ GOODS_RECEIPTS : memiliki
  ORGANIZATIONS ||--o{ SUPPLIER_INVOICES : memiliki
  ORGANIZATIONS ||--o{ AUDIT_EVENTS : mencatat
  ORGANIZATIONS ||--o{ CLIENT_SYNC_RECORDS : menyinkronkan

  RECIPES ||--|{ RECIPE_INGREDIENTS : terdiri_dari
  FOOD_INGREDIENTS ||--o{ RECIPE_INGREDIENTS : digunakan
  KITCHENS ||--o{ MENU_PLANS : menjalankan
  MENU_PLANS ||--|{ MENU_PLAN_ITEMS : berisi
  RECIPES ||--o{ MENU_PLAN_ITEMS : dipilih
  BENEFICIARY_GROUPS ||--o{ MENU_PLAN_ITEMS : menargetkan
  MENU_PLANS ||--o{ MENU_APPROVALS : ditinjau
  ORGANIZATION_MEMBERS ||--o{ MENU_APPROVALS : menyetujui

  PARTNERS ||--o{ SUPPLIER_PRODUCTS : menawarkan
  PRODUCTS ||--o{ SUPPLIER_PRODUCTS : dipasok
  SUPPLIER_PRODUCTS ||--o{ PRICE_QUOTES : memiliki_harga
  KITCHENS ||--o{ PURCHASE_ORDERS : membuat
  PARTNERS ||--o{ PURCHASE_ORDERS : menerima
  MENU_PLANS o|--o{ PURCHASE_ORDERS : menjadi_dasar
  PURCHASE_ORDERS ||--|{ PURCHASE_ORDER_ITEMS : memuat
  PRODUCTS o|--o{ PURCHASE_ORDER_ITEMS : merujuk
  PURCHASE_ORDERS ||--o{ PURCHASE_ORDER_EVENTS : mencatat
  PURCHASE_ORDERS ||--o{ GOODS_RECEIPTS : dipenuhi
  GOODS_RECEIPTS ||--|{ GOODS_RECEIPT_ITEMS : memuat
  PURCHASE_ORDER_ITEMS ||--o{ GOODS_RECEIPT_ITEMS : diterima_sebagai
  GOODS_RECEIPTS ||--o{ RECEIPT_EVIDENCE : didukung
  GOODS_RECEIPTS ||--o{ RETURNS : dapat_diretur
  RETURNS ||--|{ RETURN_ITEMS : berisi
  GOODS_RECEIPT_ITEMS ||--o{ RETURN_ITEMS : merujuk

  KITCHENS ||--o{ INVENTORY_LOCATIONS : memiliki
  INVENTORY_LOCATIONS ||--o{ INVENTORY_LOTS : menyimpan
  GOODS_RECEIPT_ITEMS o|--o{ INVENTORY_LOTS : membentuk
  INVENTORY_LOTS ||--o{ STOCK_MOVEMENTS : bergerak
  KITCHENS ||--o{ PRODUCTION_RUNS : memproduksi
  MENU_PLAN_ITEMS ||--o{ PRODUCTION_RUNS : dijadwalkan
  PRODUCTION_RUNS ||--o{ PRODUCTION_RUN_ITEMS : menggunakan
  INVENTORY_LOTS o|--o{ PRODUCTION_RUN_ITEMS : dikonsumsi
  PRODUCTION_RUNS o|--o{ FOOD_SAFETY_CHECKS : diperiksa

  KITCHENS ||--o{ DELIVERIES : mengirim
  DELIVERIES ||--|{ DELIVERY_STOPS : memiliki
  DISTRIBUTION_POINTS ||--o{ DELIVERY_STOPS : tujuan
  DELIVERY_STOPS ||--|{ DELIVERY_ITEMS : memuat
  PRODUCTION_RUNS o|--o{ DELIVERY_ITEMS : asal_produksi
  DELIVERY_STOPS ||--o{ PROOFS_OF_DELIVERY : dibuktikan
  DELIVERY_STOPS ||--o{ CONTAINER_MOVEMENTS : melacak_wadah
  ORGANIZATION_MEMBERS o|--o{ PROOFS_OF_DELIVERY : mencatat

  PARTNERS ||--o{ SUPPLIER_INVOICES : menerbitkan
  PURCHASE_ORDERS o|--o{ SUPPLIER_INVOICES : dirujuk
  SUPPLIER_INVOICES ||--|{ SUPPLIER_INVOICE_ITEMS : berisi
  PURCHASE_ORDER_ITEMS o|--o{ SUPPLIER_INVOICE_ITEMS : ditagihkan
  SUPPLIER_INVOICE_ITEMS ||--o{ INVOICE_RECEIPT_ALLOCATIONS : dialokasikan
  GOODS_RECEIPT_ITEMS ||--o{ INVOICE_RECEIPT_ALLOCATIONS : dicocokkan
  SUPPLIER_INVOICES ||--o{ MATCHING_RUNS : diperiksa
  MATCHING_RUNS ||--o{ MATCHING_DISCREPANCIES : menemukan
  SUPPLIER_INVOICES ||--o{ PAYMENTS : dibayar
  ORGANIZATIONS ||--o{ LEDGER_ACCOUNTS : mendefinisikan
  LEDGER_ACCOUNTS ||--o{ LEDGER_ENTRIES : mencatat
```

> Catatan: Diagram Mermaid berfokus pada relasi entitas inti dan sengaja tidak menggambarkan setiap kolom atau seluruh batasan tenant/otorisasi. Bagian tabel, aturan integritas, dan RLS tetap menjadi rujukan detail.
