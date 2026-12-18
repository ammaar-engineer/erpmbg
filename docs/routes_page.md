# Dokumentasi Routing Page Frontend

Dokumen ini menjelaskan rancangan routing frontend MBG-ERP menggunakan **Next.js App Router**. Struktur berikut adalah target yang disepakati untuk aplikasi: landing page tetap di root, route autentikasi terpisah, dan semua halaman setelah login berada di bawah `/dashboard`. Route dan folder yang dijelaskan merupakan rancangan; belum tentu seluruhnya sudah diimplementasikan.

## Daftar Isi

- [Prinsip routing](#prinsip-routing)
- [Target route MVP](#target-route-mvp)
- [Struktur folder yang direncanakan](#struktur-folder-yang-direncanakan)
- [Peta route dan kegunaannya](#peta-route-dan-kegunaannya)
- [Tanggung jawab file per halaman](#tanggung-jawab-file-per-halaman)
- [Tanggung jawab layout dan alur akses](#tanggung-jawab-layout-dan-alur-akses)
- [Perbedaan komponen global dan komponen halaman](#perbedaan-komponen-global-dan-komponen-halaman)
- [Catatan implementasi](#catatan-implementasi)
- [Hubungan dengan dokumentasi lain](#hubungan-dengan-dokumentasi-lain)

## Prinsip routing

- `app/page.tsx` menghasilkan route publik `/` dan digunakan sebagai landing page.
- Folder di bawah `app/` membentuk segmen URL. Contoh: `app/dashboard/menu/page.tsx` menghasilkan `/dashboard/menu`.
- `app/dashboard/layout.tsx` menyediakan shell yang digunakan bersama oleh seluruh halaman dashboard, seperti navigasi, header, dan pemeriksaan sesi.
- Setiap modul dashboard memiliki `page.tsx`, `api.ts`, dan folder `components/` masing-masing.
- `api.ts` pada frontend mengelompokkan fungsi akses API serta hook modul. File tersebut bukan endpoint backend.
- Komponen lintas halaman disimpan di folder global `components/`; komponen spesifik halaman disimpan dekat halaman yang menggunakannya.
- Pemeriksaan sesi dan otorisasi data harus dilakukan pada server. Menyembunyikan tautan berdasarkan role di UI saja tidak cukup.

## Target route MVP

Route di bawah adalah cakupan awal yang selaras dengan skema database MVP: landing page publik, autentikasi, dashboard ringkasan, serta modul menu, pengadaan, penerimaan, dan keuangan dasar. Route inventaris dan distribusi tetap ada di peta target jangka panjang, tetapi bukan bagian implementasi route MVP.

| Prioritas | URL MVP | Kegunaan pada MVP | Ketergantungan data utama |
| --- | --- | --- | --- |
| MVP | `/` | Landing page publik dan tautan demo/login | Konten statis |
| MVP | `/auth/login` | Masuk ke akun | Penyedia autentikasi |
| MVP | `/auth/sign-up` | Registrasi bila diaktifkan oleh kebijakan organisasi | Penyedia autentikasi |
| MVP | `/auth/forgot-password` | Memulai pemulihan kata sandi | Penyedia autentikasi |
| MVP | `/auth/update-password` | Menetapkan kata sandi baru dari alur pemulihan | Sesi pemulihan autentikasi |
| MVP | `/auth/confirm` | Memproses callback autentikasi | Endpoint callback |
| MVP | `/dashboard` | Ringkasan aktivitas dari menu, PO, GRN, invoice, dan pembayaran | Tabel inti MVP; tidak perlu tabel dashboard khusus |
| MVP | `/dashboard/menu` | Daftar dan pengelolaan menu/resep/gizi sesuai cakupan awal | Bahan, resep, komposisi resep, menu plan, item menu |
| MVP | `/dashboard/procurement` | Daftar PO, detail, dan pembuatan pesanan | Mitra, PO, item PO |
| MVP | `/dashboard/receipts` | Daftar GRN dan pencatatan penerimaan aktual | PO, GRN, item GRN |
| MVP | `/dashboard/finance` | Daftar invoice, status pencocokan sederhana, pembayaran, dan rekap dasar | Invoice, item invoice, PO/GRN, pembayaran |

### Route yang ditunda setelah MVP

- `/dashboard/inventory` — ditambahkan saat stok, batch/lot, FEFO, dan lokasi inventaris mulai dibangun.
- `/dashboard/distribution` — ditambahkan saat titik distribusi, pengiriman, e-POD, serta pengembalian wadah mulai dibangun.
- Detail dinamis seperti `/dashboard/procurement/[orderId]` dan `/dashboard/receipts/[receiptId]` dapat dibuat saat kebutuhan detail record dan alur operasionalnya ditetapkan. MVP dapat menampilkan detail melalui panel/dialog terlebih dahulu.
- Portal khusus supplier/koperasi dan route pengguna eksternal ditunda sampai kebijakan tenant, keanggotaan, dan akses mitra siap.

### Batas fungsi halaman MVP

- Landing page dan autentikasi adalah route pendukung; bukan bagian dari modul transaksi database.
- Dashboard menyajikan agregasi data dari tabel domain, bukan menyimpan salinan KPI dalam tabel terpisah.
- Menu MVP dapat dimulai dengan daftar, form, kalkulasi, dan status dasar. Approval berjenjang dapat menyusul jika workflow persetujuan belum diputuskan.
- Pengadaan MVP mencakup PO dan snapshot bahan/harga pada item PO; katalog dan histori harga supplier dapat ditunda.
- Penerimaan MVP mencakup GRN, kuantitas aktual, dan kondisi dasar. Bukti file/retur mengikuti keputusan scope MVP.
- Keuangan MVP mencakup invoice, hasil pencocokan sederhana, pembayaran yang dicatat, dan rekap. Ledger double-entry serta matching multi-PO/GRN belum termasuk.

## Struktur folder yang direncanakan

```text
app/
├── layout.tsx                              # Layout global, metadata, provider, dan CSS
├── page.tsx                                # Landing page publik: /
├── auth/
│   ├── login/page.tsx                      # /auth/login
│   ├── sign-up/page.tsx                    # /auth/sign-up
│   ├── sign-up-success/page.tsx            # /auth/sign-up-success
│   ├── forgot-password/page.tsx            # /auth/forgot-password
│   ├── update-password/page.tsx            # /auth/update-password
│   ├── error/page.tsx                      # /auth/error
│   └── confirm/route.ts                    # Endpoint callback autentikasi
└── dashboard/
    ├── layout.tsx                          # Shell dashboard dan proteksi sesi
    ├── page.tsx                            # Ringkasan utama: /dashboard
    ├── api.ts                              # API/hook ringkasan dashboard
    ├── components/                         # Komponen khusus halaman ringkasan
    │   ├── dashboard-summary.tsx
    │   └── recent-activity.tsx
    ├── menu/
    │   ├── page.tsx                        # /dashboard/menu
    │   ├── api.ts                          # API/hook perencanaan menu
    │   └── components/                     # Komponen khusus modul menu
    ├── procurement/
    │   ├── page.tsx                        # /dashboard/procurement
    │   ├── api.ts                          # API/hook pengadaan dan PO
    │   └── components/                     # Komponen khusus pengadaan
    ├── receipts/
    │   ├── page.tsx                        # /dashboard/receipts
    │   ├── api.ts                          # API/hook penerimaan barang dan GRN
    │   └── components/                     # Komponen khusus penerimaan
    ├── finance/
    │   ├── page.tsx                        # /dashboard/finance
    │   ├── api.ts                          # API/hook keuangan dan invoice
    │   └── components/                     # Komponen khusus keuangan
    ├── inventory/
    │   ├── page.tsx                        # /dashboard/inventory
    │   ├── api.ts                          # API/hook inventaris
    │   └── components/                     # Komponen khusus inventaris
    └── distribution/
        ├── page.tsx                        # /dashboard/distribution
        ├── api.ts                          # API/hook distribusi dan e-POD
        └── components/                     # Komponen khusus distribusi

components/                                 # Komponen UI yang dipakai lintas route
├── dashboard/                              # Shell/navigasi dashboard bersama (bila perlu)
└── ui/                                     # Komponen dasar, mis. button, dialog, input
```

Nama file di dalam `components/` adalah contoh. Bentuk komponen akhirnya ditentukan saat implementasi modul dimulai. Folder `components/dashboard/` di tingkat global dapat menampung sidebar atau header yang digunakan seluruh area dashboard; `app/dashboard/components/` tetap khusus untuk konten halaman ringkasan `/dashboard`.

## Peta route dan kegunaannya

| URL | File App Router | Kegunaan | Akses |
| --- | --- | --- | --- |
| `/` | `app/page.tsx` | Landing page produk: pengenalan, fitur, alur, demo/kontak | Publik |
| `/auth/login` | `app/auth/login/page.tsx` | Masuk ke akun | Publik |
| `/auth/sign-up` | `app/auth/sign-up/page.tsx` | Registrasi akun | Publik sesuai kebijakan organisasi |
| `/auth/sign-up-success` | `app/auth/sign-up-success/page.tsx` | Konfirmasi setelah registrasi | Publik/terautentikasi sesuai alur |
| `/auth/forgot-password` | `app/auth/forgot-password/page.tsx` | Meminta reset kata sandi | Publik |
| `/auth/update-password` | `app/auth/update-password/page.tsx` | Membuat kata sandi baru | Sesi pemulihan |
| `/auth/error` | `app/auth/error/page.tsx` | Menampilkan error autentikasi | Publik |
| `/auth/confirm` | `app/auth/confirm/route.ts` | Memproses callback konfirmasi autentikasi | Endpoint, bukan halaman UI |
| `/dashboard` | `app/dashboard/page.tsx` | Ringkasan KPI, aktivitas, dan hal yang perlu ditindaklanjuti | Login wajib |
| `/dashboard/menu` | `app/dashboard/menu/page.tsx` | Siklus menu, resep, informasi gizi, estimasi biaya, dan persetujuan | Login wajib; pada tahap awal semua role dapat mengakses |
| `/dashboard/procurement` | `app/dashboard/procurement/page.tsx` | Kebutuhan bahan, supplier, PO, dan status pengadaan | Login wajib; pada tahap awal semua role dapat mengakses |
| `/dashboard/receipts` | `app/dashboard/receipts/page.tsx` | GRN, kuantitas aktual, kualitas, bukti, selisih, dan retur | Login wajib; pada tahap awal semua role dapat mengakses |
| `/dashboard/finance` | `app/dashboard/finance/page.tsx` | Invoice, pencocokan PO–GRN–invoice, pembayaran, dan laporan | Login wajib; pada tahap awal semua role dapat mengakses |
| `/dashboard/inventory` | `app/dashboard/inventory/page.tsx` | Stok, batch, kedaluwarsa, FEFO, dan stok minimum | Login wajib; pada tahap awal semua role dapat mengakses |
| `/dashboard/distribution` | `app/dashboard/distribution/page.tsx` | Jadwal/rute, status pengiriman, dan bukti e-POD | Login wajib; pada tahap awal semua role dapat mengakses |

## Tanggung jawab file per halaman

### `page.tsx`

Menjadi entry point route dan menyusun tampilan halaman. File ini dapat menggabungkan komponen spesifik modul dengan data dari `api.ts`. Jaga agar halaman tetap mudah dibaca; rincian tabel, form, dan dialog dapat dipisahkan ke komponen.

### `components/`

Menyimpan komponen yang hanya berkaitan dengan halaman atau modul tersebut, misalnya tabel PO, form GRN, kartu ringkasan, atau dialog persetujuan. Jika komponen digunakan lintas beberapa route, pindahkan ke folder global `components/` agar tidak diduplikasi.

### `api.ts`

Menjadi pintu masuk akses data frontend untuk modul bersangkutan, misalnya:

- fungsi untuk membaca daftar dan detail data;
- fungsi mutasi untuk membuat atau memperbarui data;
- hook React yang membungkus fungsi tersebut jika pola aplikasi menggunakan hooks.

Setiap modul memiliki batas tanggung jawab datanya sendiri. Contohnya, `dashboard/api.ts` mengambil data ringkasan dashboard, `procurement/api.ts` menangani PO, dan `receipts/api.ts` menangani GRN. Detail implementasi seperti library data-fetching, penamaan endpoint, dan kontrak request/response ditetapkan pada dokumentasi backend/API dan saat modul mulai dibangun.

## Tanggung jawab layout dan alur akses

1. `app/layout.tsx` menyediakan fondasi global seperti font, metadata, theme/provider, dan stylesheet.
2. `app/dashboard/layout.tsx` menyediakan navigasi aplikasi (sidebar/header) serta memeriksa bahwa pengguna memiliki sesi yang valid.
3. Pengunjung membuka `/` untuk melihat landing page. Landing page dapat menyediakan tautan menuju `/auth/login` dan ajakan demo/kontak.
4. Setelah login berhasil, pengguna diarahkan ke `/dashboard`.
5. Pengguna tanpa sesi yang membuka route dashboard diarahkan ke `/auth/login`, idealnya dengan parameter tujuan kembali yang divalidasi.
6. Pengguna yang telah login dan membuka halaman login dapat diarahkan kembali ke `/dashboard`.
7. Untuk tahap awal MVP, seluruh pengguna yang sudah login dapat mengakses semua halaman dashboard tanpa pembatasan berdasarkan role. Jangan menganggap pembatasan tautan di UI sebagai kontrol akses.
8. Pemeriksaan sesi tetap wajib dilakukan di server untuk seluruh route dashboard. Setiap query dan mutasi juga harus memvalidasi sesi di server; pembatasan data antar-tenant atau batas keamanan lain tetap harus diterapkan bila sudah berlaku.
9. RBAC per modul/aksi belum diberlakukan pada tahap awal. Saat RBAC diaktifkan, menu navigasi boleh disesuaikan menurut role, tetapi setiap query dan mutasi tetap harus memeriksa otorisasi di server.
10. Kebijakan akses semua role ini adalah keputusan sementara untuk MVP dan perlu ditinjau sebelum penggunaan produksi atau portal eksternal dibuka.

## Perbedaan komponen global dan komponen halaman

- **`components/ui/`**: komponen dasar generik seperti button, input, dialog, tabel, dan tooltip.
- **`components/dashboard/`**: bagian shell dashboard yang digunakan bersama, seperti sidebar dan header.
- **`app/dashboard/components/`**: komponen khusus isi halaman ringkasan `/dashboard`.
- **`app/dashboard/<modul>/components/`**: komponen yang hanya relevan untuk modul tersebut.

Aturan praktis: simpan komponen dekat tempat pemakaiannya terlebih dahulu. Pindahkan ke tingkat global ketika benar-benar digunakan lintas modul.

## Catatan implementasi

- Direktori `app/dashboard/` menghasilkan prefix URL `/dashboard`; nama direktori menjadi bagian URL.
- Route `/protected` yang tersedia dari starter saat ini adalah contoh area terlindungi. Dalam rancangan produk, fungsinya dapat digantikan oleh `/dashboard` setelah guard autentikasi siap.
- Buat route dinamis untuk detail record hanya saat dibutuhkan. Contoh yang mungkin ditambahkan: `/dashboard/procurement/[orderId]` dan `/dashboard/receipts/[receiptId]`.
- Tambahkan state loading, kosong, error, dan akses ditolak pada halaman data.
- Daftar besar perlu mendukung pencarian, filter, dan pagination.
- Route serta komponen untuk inventaris dan distribusi mengikuti fase roadmap dan dapat ditambahkan setelah prioritas MVP disepakati.

## Hubungan dengan dokumentasi lain

- Kebutuhan produk dan roadmap: [`index.md`](./index.md)
- Kegunaan dan pengelompokan fitur: [`pengelompokan_fitur.md`](./pengelompokan_fitur.md)
- Endpoint backend/API: [`routes_backend.md`](./routes_backend.md)
- Autentikasi dan otorisasi: [`auth.md`](./auth.md)
- Skema data: [`skema_database.md`](./skema_database.md)
