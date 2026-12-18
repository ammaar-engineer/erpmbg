# Dokumentasi Routing Backend MVP

Dokumen ini merancang endpoint backend Next.js App Router untuk menghubungkan halaman frontend pada [`routes_page.md`](./routes_page.md) dengan database pada [`skema_database.md`](./skema_database.md). Cakupan dibatasi pada alur MVP: autentikasi dan organisasi, menu, pengadaan/PO, penerimaan/GRN, invoice, pembayaran, serta ringkasan dashboard.

Endpoint di bawah adalah rancangan target, bukan endpoint yang sudah tersedia. Route Handler Next.js ditempatkan di `app/api/**/route.ts`; jangan mencampur endpoint JSON dengan route halaman di bawah `app/dashboard/`.

## Daftar Isi

- [1. Prinsip API](#1-prinsip-api)
- [2. Struktur folder API](#2-struktur-folder-api)
- [3. Konvensi request dan response](#3-konvensi-request-dan-response)
- [4. Daftar endpoint MVP](#4-daftar-endpoint-mvp)
- [5. Pemetaan halaman ke API](#5-pemetaan-halaman-ke-api)
- [6. Alur transaksi utama](#6-alur-transaksi-utama)
- [7. Validasi dan aturan bisnis](#7-validasi-dan-aturan-bisnis)
- [8. Autentikasi, tenant, dan keamanan](#8-autentikasi-tenant-dan-keamanan)
- [9. Tahapan implementasi endpoint](#9-tahapan-implementasi-endpoint)
- [10. Asumsi rancangan MVP](#10-asumsi-rancangan-mvp)

## 1. Prinsip API

- Browser/client tidak terhubung langsung ke PostgreSQL dan tidak menerima kredensial database; akses database operasional hanya dilakukan server aplikasi melalui Prisma.
- Endpoint API bukan batas kepercayaan: setiap request harus memvalidasi session dan izin di server sebelum mengakses data.
- Gunakan **Next.js Route Handlers** di `app/api/` untuk endpoint HTTP. Halaman frontend tetap pada route seperti `/dashboard/procurement`; endpoint API berada pada `/api/...`.
- Gunakan resource-oriented URL dan metode HTTP standar: `GET` membaca, `POST` membuat atau menjalankan tindakan, `PATCH` memperbarui, `DELETE` hanya untuk data draft yang aman dihapus.
- Semua query dan mutasi mengambil organisasi aktif dari sesi/keanggotaan tervalidasi di server. Jangan mempercayai `organization_id`, `created_by`, harga total, role, atau status akses dari browser.
- Query harus dibatasi oleh organisasi dan, bila relevan, dapur (`kitchen_id`). Validasi bahwa semua foreign key berasal dari tenant yang sama; constraint database digunakan untuk menjaga integritas relasi.
- Validasi input dan perhitungan transaksi dilakukan server-side. Gunakan operasi database transaksional untuk proses multi-tabel seperti membuat PO atau GRN.
- Gunakan nomor dokumen bisnis yang dibuat server dan unik per organisasi.
- Gunakan pagination/filter untuk daftar; jangan mengirim seluruh tabel saat data bertambah.
- Gunakan respons error konsisten dan jangan mengembalikan stack trace atau informasi sensitif.
- Server Action dapat dipakai untuk mutasi internal, tetapi kontrak HTTP di dokumen ini tetap menjadi standar bila frontend menggunakan API Route Handler.

## 2. Struktur folder API

```text
app/
└── api/
    ├── dashboard/summary/route.ts
    ├── ingredients/route.ts
    ├── ingredients/[ingredientId]/route.ts
    ├── recipes/route.ts
    ├── recipes/[recipeId]/route.ts
    ├── menu-plans/route.ts
    ├── menu-plans/[menuPlanId]/route.ts
    ├── menu-plans/[menuPlanId]/items/route.ts
    ├── partners/route.ts
    ├── purchase-orders/route.ts
    ├── purchase-orders/[purchaseOrderId]/route.ts
    ├── purchase-orders/[purchaseOrderId]/status/route.ts
    ├── goods-receipts/route.ts
    ├── goods-receipts/[goodsReceiptId]/route.ts
    ├── supplier-invoices/route.ts
    ├── supplier-invoices/[invoiceId]/route.ts
    ├── supplier-invoices/[invoiceId]/match/route.ts
    └── supplier-invoices/[invoiceId]/payments/route.ts
```

`/api/auth/**` tidak perlu dibuat ulang bila autentikasi ditangani Supabase Auth dan callback yang ada. Endpoint `/auth/confirm` adalah route autentikasi/callback, bukan API resource operasional.

## 3. Konvensi request dan response

### Format response berhasil

Gunakan bentuk konsisten, misalnya:

```json
{
  "data": {},
  "meta": {
    "requestId": "..."
  }
}
```

Untuk daftar dengan pagination:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 0,
    "requestId": "..."
  }
}
```

### Format error

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Periksa kembali data yang dikirim.",
    "fieldErrors": {
      "quantity": "Jumlah harus lebih besar dari 0."
    },
    "requestId": "..."
  }
}
```

Kode status HTTP yang disarankan: `200`/`201` berhasil, `400` input tidak valid, `401` belum login, `403` tidak berhak, `404` resource tidak ditemukan atau tidak terlihat di tenant ini, `409` konflik status/duplikasi, `422` aturan bisnis tidak terpenuhi, `500` kesalahan tak terduga.

### Query parameter daftar

- `page` dan `pageSize` untuk pagination; batasi nilai maksimum `pageSize` di server.
- `q` untuk pencarian yang diizinkan.
- `status` untuk filter status.
- `from` dan `to` untuk rentang tanggal.
- `kitchenId` hanya diterima setelah diverifikasi bahwa pengguna berhak mengakses dapur tersebut.

Gunakan nama JSON `camelCase` pada kontrak API dan petakan ke kolom database `snake_case` di lapisan data.

## 4. Daftar endpoint MVP

### 4.1 Dashboard

| Method | Endpoint | Fungsi | Sumber data |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard/summary` | Ringkasan PO aktif, GRN terbaru, invoice yang perlu ditinjau, total tagihan, dan pembayaran | Agregasi tabel domain MVP |

Parameter opsional: `from`, `to`, `kitchenId`. Endpoint ini tidak membuat tabel dashboard atau menulis snapshot KPI pada MVP.

### 4.2 Bahan pangan dan resep

| Method | Endpoint | Fungsi | Sumber data |
| --- | --- | --- | --- |
| `GET` | `/api/ingredients` | Mencari/menampilkan bahan dan data nutrisi | `food_ingredients` |
| `POST` | `/api/ingredients` | Menambah bahan bila katalog boleh dikelola tenant | `food_ingredients` |
| `GET` | `/api/ingredients/:ingredientId` | Detail bahan | `food_ingredients` |
| `PATCH` | `/api/ingredients/:ingredientId` | Memperbarui bahan yang belum terkunci pada data historis | `food_ingredients` |
| `GET` | `/api/recipes` | Daftar resep, filter status/nama | `recipes`, `recipe_ingredients` |
| `POST` | `/api/recipes` | Membuat resep beserta daftar bahan | `recipes`, `recipe_ingredients` |
| `GET` | `/api/recipes/:recipeId` | Detail resep dan komposisi bahan | `recipes`, `recipe_ingredients`, `food_ingredients` |
| `PATCH` | `/api/recipes/:recipeId` | Memperbarui resep draft; versi/snapshot historis dijaga | `recipes`, `recipe_ingredients` |
| `GET` | `/api/menu-plans` | Daftar rencana menu | `menu_plans`, `menu_plan_items` |
| `POST` | `/api/menu-plans` | Membuat menu plan dan item menu | `menu_plans`, `menu_plan_items` |
| `GET` | `/api/menu-plans/:menuPlanId` | Detail menu plan dan itemnya | `menu_plans`, `menu_plan_items` |
| `PATCH` | `/api/menu-plans/:menuPlanId` | Mengubah plan sesuai aturan status | `menu_plans` |
| `POST` | `/api/menu-plans/:menuPlanId/items` | Menambah atau mengganti item menu secara tervalidasi | `menu_plan_items` |
| `POST` | `/api/menu-plans/:menuPlanId/submit` | Mengajukan menu; status dasar dapat diperbarui di menu plan | `menu_plans` |

Endpoint ingredient/resep hanya dibutuhkan bila admin/ahli gizi mengelola katalog melalui aplikasi. Bila katalog TKPI disediakan sebagai seed/read-only, batasi endpoint bahan menjadi `GET` saja.

### 4.3 Mitra, pengadaan, dan Purchase Order

| Method | Endpoint | Fungsi | Sumber data |
| --- | --- | --- | --- |
| `GET` | `/api/partners` | Daftar/cari supplier atau koperasi | `partners` |
| `POST` | `/api/partners` | Menambahkan mitra untuk organisasi | `partners` |
| `GET` | `/api/purchase-orders` | Daftar PO dengan filter status, mitra, tanggal, dapur | `purchase_orders`, `purchase_order_items` |
| `POST` | `/api/purchase-orders` | Membuat PO dan item snapshot dalam satu transaksi database | `purchase_orders`, `purchase_order_items` |
| `GET` | `/api/purchase-orders/:purchaseOrderId` | Detail PO, item, mitra, status, dan ringkasan GRN | PO, item PO, GRN terkait |
| `PATCH` | `/api/purchase-orders/:purchaseOrderId` | Mengubah PO hanya jika status masih dapat diedit | `purchase_orders`, `purchase_order_items` |
| `POST` | `/api/purchase-orders/:purchaseOrderId/status` | Mengonfirmasi, mengirim, membatalkan, atau mengubah status melalui transisi yang diizinkan | `purchase_orders` |

Pembuatan PO MVP menerima `partnerId`, `kitchenId`, tanggal pesanan/jadwal kirim, catatan, dan array item. Setiap item berisi deskripsi snapshot, spesifikasi, jumlah, satuan, dan harga satuan. Server menghitung subtotal/total; nilai total dari client diabaikan.

### 4.4 Penerimaan barang / GRN

| Method | Endpoint | Fungsi | Sumber data |
| --- | --- | --- | --- |
| `GET` | `/api/goods-receipts` | Daftar GRN dengan filter PO, status, tanggal, dan dapur | `goods_receipts`, `goods_receipt_items` |
| `POST` | `/api/goods-receipts` | Mencatat penerimaan dan item aktual secara transaksional | `goods_receipts`, `goods_receipt_items` |
| `GET` | `/api/goods-receipts/:goodsReceiptId` | Detail penerimaan, item, PO asal, dan bukti sederhana | GRN, item GRN, PO |
| `PATCH` | `/api/goods-receipts/:goodsReceiptId` | Memperbarui draft GRN; GRN final hanya dikoreksi melalui tindakan ber-audit | GRN, item GRN |
| `POST` | `/api/goods-receipts/:goodsReceiptId/finalize` | Memfinalisasi pemeriksaan penerimaan dan memperbarui status PO bila perlu | GRN, item GRN, PO |

Payload item GRN merujuk `purchaseOrderItemId`, `receivedQuantity`, `acceptedQuantity`, `rejectedQuantity`, `qualityStatus`, `qualityNotes`, dan bila diperlukan `expiryDate`/`batchCode`. Bukti media dapat memakai object key privat. Jika MVP mengizinkan unggah file dari browser, unggah file melalui alur storage yang tervalidasi; jangan menerima URL publik arbitrer.

### 4.5 Invoice, pencocokan sederhana, dan pembayaran

| Method | Endpoint | Fungsi | Sumber data |
| --- | --- | --- | --- |
| `GET` | `/api/supplier-invoices` | Daftar invoice dan status pembayaran/matching | `supplier_invoices`, item invoice, payments |
| `POST` | `/api/supplier-invoices` | Mencatat invoice untuk satu PO sesuai batas MVP | `supplier_invoices`, `supplier_invoice_items` |
| `GET` | `/api/supplier-invoices/:invoiceId` | Detail invoice, PO/GRN terkait, hasil pencocokan, pembayaran | Invoice, PO, GRN, payments |
| `PATCH` | `/api/supplier-invoices/:invoiceId` | Mengubah invoice draft/belum disetujui | Invoice, item invoice |
| `POST` | `/api/supplier-invoices/:invoiceId/match` | Menjalankan 3-way matching sederhana PO–GRN–invoice | Invoice, PO, GRN; hasil disimpan pada invoice |
| `POST` | `/api/supplier-invoices/:invoiceId/approve` | Menyetujui invoice jika hasil matching memenuhi aturan/toleransi | Invoice, hasil matching |
| `POST` | `/api/supplier-invoices/:invoiceId/payments` | Mencatat pembayaran penuh atau cicilan | `payments`, `supplier_invoices` |

Batas MVP: satu invoice terkait satu PO. Jika invoice meliputi banyak PO atau GRN parsial memerlukan alokasi eksplisit, tambahkan `invoice_receipt_allocations` dan perluas API pada fase selanjutnya. Hasil matching MVP dapat berupa `matching_status`, `matching_summary`, `matched_at`, dan `matched_by` pada `supplier_invoices`; kolom ini perlu ditambahkan pada rincian skema database sebelum migrasi.

`POST /payments` mencatat pembayaran, bukan memindahkan uang. Integrasi bank/payment gateway dan verifikasi callback provider berada di luar endpoint MVP.

## 5. Pemetaan halaman ke API

| Halaman frontend | API utama | Operasi UI yang didukung |
| --- | --- | --- |
| `/` | Tidak ada API operasional | Landing page; tautan login/demo |
| `/auth/login`, `/auth/sign-up`, reset password | Supabase Auth atau provider autentikasi | Login, registrasi jika diaktifkan, pemulihan akun |
| `/dashboard` | `GET /api/dashboard/summary` | Kartu ringkasan dan aktivitas operasional |
| `/dashboard/menu` | `/api/ingredients`, `/api/recipes`, `/api/menu-plans` | Daftar/detail menu, resep, kalkulasi dan status dasar |
| `/dashboard/procurement` | `/api/partners`, `/api/purchase-orders` | Daftar, pencarian, detail, buat/ubah PO |
| `/dashboard/receipts` | `/api/goods-receipts`, `/api/purchase-orders` | Daftar GRN, pilih PO, catat/finalisasi penerimaan |
| `/dashboard/finance` | `/api/supplier-invoices`, `/api/purchase-orders`, `/api/goods-receipts`, `/api/supplier-invoices/:id/payments` | Catat invoice, jalankan matching, tinjau selisih, catat pembayaran, rekap |
| `/dashboard/inventory` | Belum masuk API MVP | Route dan API ditambahkan saat skema inventaris dibangun |
| `/dashboard/distribution` | Belum masuk API MVP | Route dan API ditambahkan saat skema distribusi/e-POD dibangun |

`/api/dashboard/summary` mengagregasi sumber data yang sudah ada; tidak menjadi jalur tulis bagi modul lain.

## 6. Alur transaksi utama

### Alur PO dan GRN

1. Frontend mengirim `POST /api/purchase-orders` dengan mitra, dapur, jadwal, dan item PO.
2. Server memvalidasi sesi, organisasi, dapur, mitra, kuantitas/harga, lalu menghitung total dan membuat header + item secara atomik.
3. Dapur memuat PO melalui `GET /api/purchase-orders` atau detailnya.
4. Saat barang tiba, frontend mengirim `POST /api/goods-receipts` dengan referensi PO dan jumlah/kondisi aktual per item.
5. Server memastikan PO valid untuk dapur/organisasi tersebut, item memang milik PO itu, dan kuantitas diterima tidak melanggar aturan.
6. Setelah finalisasi, server mengubah status GRN/PO sesuai pemenuhan parsial/penuh dan menulis audit event.

### Alur invoice dan pembayaran

1. Pengguna keuangan mencatat invoice melalui `POST /api/supplier-invoices` untuk satu PO.
2. Server memverifikasi mitra dan nomor invoice unik, lalu menghitung nilai baris dan total.
3. `POST /api/supplier-invoices/:invoiceId/match` membandingkan item invoice dengan item PO dan total kuantitas GRN yang diterima.
4. Jika ada selisih, server menyimpan status dan ringkasan yang dapat dijelaskan. Invoice tidak dapat disetujui otomatis kecuali sesuai kebijakan toleransi yang telah ditetapkan.
5. Pengguna berwenang menjalankan `/approve`; setelah persetujuan, pembayaran dicatat melalui endpoint payments.
6. Dashboard dan laporan membaca data transaksi yang tersimpan; tidak membuat transaksi keuangan baru.

## 7. Validasi dan aturan bisnis

- Validasi body, parameter path, dan query parameter menggunakan schema validator di server. Tolak field yang tidak dikenal bila relevan.
- Semua angka kuantitas/harga harus finite dan berada pada rentang yang diperbolehkan; harga tidak negatif dan kuantitas positif kecuali aturan penerimaan menyatakan sebaliknya.
- Server menghitung `lineTotal`, subtotal, pajak/total sesuai aturan yang diputuskan. Jangan percaya perhitungan browser.
- PO hanya dapat diedit pada status yang diperbolehkan. Perubahan setelah dikirim memerlukan aturan amend/cancel yang eksplisit.
- GRN harus merujuk item PO yang benar. `acceptedQuantity + rejectedQuantity <= receivedQuantity`.
- Penerimaan parsial didukung; satu PO dapat memiliki beberapa GRN. Jumlah kumulatif yang diterima tidak melebihi jumlah dipesan kecuali ada override beralasan dan audit.
- Nomor PO, GRN, invoice (per mitra), dan referensi pembayaran harus memiliki aturan unik yang ditetapkan di database.
- Pencocokan membandingkan jumlah dipesan, jumlah diterima, dan jumlah ditagihkan, serta harga sesuai snapshot. Selisih ditampilkan dan perlu tindakan sebelum approval.
- Pembayaran tidak boleh melebihi saldo invoice yang belum dibayar kecuali terdapat mekanisme kredit/refund yang disepakati.
- Operasi membuat PO/GRN/invoice beserta detail menggunakan transaksi database agar tidak meninggalkan header tanpa baris.
- Untuk mencegah pengiriman ulang mutasi penting, dukung idempotency key pada endpoint create/mutasi saat diperlukan, khususnya ketika jaringan tidak stabil.
- Gunakan soft-delete hanya untuk entitas master yang aman; dokumen transaksi mengikuti pembatalan/status dan audit, bukan penghapusan fisik.

## 8. Autentikasi, tenant, dan keamanan

- Endpoint operasional memerlukan sesi login yang valid. Callback login tetap melalui alur Supabase Auth yang sudah ada.
- Ambil identitas pengguna dari cookie/session yang diverifikasi di server. Validasi keanggotaan aktif pada organisasi sebelum query/mutasi.
- `organization_id` dan `created_by` diturunkan dari sesi aktif/server, bukan dipercaya dari payload.
- Untuk setiap ID yang diberikan client, cek kepemilikan tenant dan hubungan parent-child. Contoh: `purchaseOrderItemId` GRN harus dimiliki PO yang dipilih; invoice dan PO harus mempunyai mitra yang sama.
- Gunakan RLS Supabase sebagai lapisan pertahanan tambahan. Route Handler tidak menggantikan RLS dan tidak boleh mengekspos service role key ke browser.
- Jika memakai service role untuk operasi server, validasi autentikasi, tenant, dan izin aplikasi secara eksplisit sebelum query; gunakan kredensial hanya di server.
- Batasi ukuran body/upload, jenis MIME, dan ukuran file. Simpan bukti pada bucket privat dan keluarkan signed URL berumur pendek setelah otorisasi.
- Terapkan rate limit untuk login-sensitive actions, pembuatan dokumen, dan endpoint yang mahal.
- Audit tindakan penting (create/update/approve/cancel/receive/pay) dengan actor, organisasi, waktu, entitas, dan perubahan yang disaring dari data sensitif.
- Respons `404` dapat digunakan untuk record yang tidak berada pada tenant pengguna agar keberadaan data tenant lain tidak terungkap.

## 9. Tahapan implementasi endpoint

### MVP wajib

1. Infrastruktur validasi sesi dan tenant untuk semua route operasional.
2. Endpoint bahan, resep, dan menu plan sesuai mode katalog yang dipilih.
3. Daftar/detail/buat PO dan mitra.
4. Daftar/detail/buat/finalisasi GRN.
5. Catat/list/detail invoice, matching sederhana, approval, dan pencatatan pembayaran.
6. Ringkasan dashboard agregat.
7. Audit event, validasi constraint, pagination, dan test lintas tenant.

### Ditunda setelah MVP

- Inventory/lot/FEFO, production sheet, QC, dan food safety.
- Delivery, route stops, e-POD, container movements.
- Portal API supplier/koperasi dan role permission yang terpisah untuk mitra eksternal.
- Matching run/discrepancy historis dan invoice yang mencakup beberapa PO/GRN.
- Ledger double-entry dan integrasi bank/payment gateway.
- Sinkronisasi offline penuh; sebelum diaktifkan, tentukan idempotency key dan conflict handling.

## 10. Asumsi rancangan MVP

- `food_ingredients` diperlakukan sebagai katalog bahan yang dikelola server. Jika sumber TKPI disediakan sebagai seed/read-only, endpoint tulis bahan dinonaktifkan; bila katalog dikelola organisasi, endpoint `POST/PATCH /api/ingredients` hanya dapat diakses pengguna yang berwenang.
- Registrasi akun menggunakan kebijakan undangan atau kebijakan organisasi; endpoint sign-up tidak mengizinkan pengguna membuat tenant/role sendiri dari payload.
- Seluruh route dashboard membutuhkan sesi login. Otorisasi server tetap diterapkan pada tindakan sensitif seperti persetujuan invoice dan pencatatan pembayaran.
- Satu invoice MVP mengacu ke satu PO. Invoice multi-PO/GRN dan alokasi rinci ditunda sampai kebutuhan tersebut masuk scope.
- Status dan ringkasan hasil matching sederhana disimpan pada `supplier_invoices`; kolom terkait perlu tercantum pada skema database sebelum migrasi.
- Bukti foto GRN disimpan pada object storage privat. MVP dapat menyimpan satu object key atau memakai `receipt_evidence` bila dibutuhkan banyak file/bukti per penerimaan.
- Offline-sync penuh tidak termasuk implementasi dasar MVP. Jika diaktifkan, endpoint GRN wajib mendukung idempotensi dan penanganan konflik sebelum rilis.
- Endpoint pembayaran hanya mencatat pembayaran yang dilakukan melalui proses eksternal. Transfer uang otomatis dan callback bank/payment gateway berada di luar MVP.

Asumsi ini menjadi batas rancangan sementara dan dapat diperbarui melalui keputusan produk tanpa mengubah tujuan utama API MVP.
