# Tahapan Pengerjaan Aplikasi MBG-ERP

Dokumen ini menjadi rencana kerja bertahap untuk membangun aplikasi MBG-ERP. Rencana memprioritaskan alur inti yang dapat digunakan dan diuji lebih awal, sambil mencatat fitur yang sengaja tidak dimasukkan ke MVP agar dapat dipertimbangkan kembali pada fase lanjutan.

**Cakupan MVP:** landing page, autentikasi, dashboard ringkasan, perencanaan menu dasar, pengadaan/PO, penerimaan barang/GRN tanpa foto, invoice dengan pencocokan sederhana, pencatatan pembayaran, dan laporan dasar.

**Dokumen acuan:** [`../index.md`](../index.md), [`../routes_page.md`](../routes_page.md), [`../routes_backend.md`](../routes_backend.md), [`../pengelompokan_fitur.md`](../pengelompokan_fitur.md), dan [`../skema_database.md`](../skema_database.md).

## Prinsip pelaksanaan

- Kerjakan irisan produk secara vertikal: halaman, API, data, validasi, dan pengujian untuk satu alur sebelum berpindah ke modul berikutnya.
- Dahulukan alur **menu → PO → GRN → invoice → pembayaran tercatat**.
- Jangan membuat tabel atau endpoint untuk fitur tertunda sebelum kebutuhan dan fase implementasinya disetujui.
- Setiap migrasi database harus disertai constraint, indeks yang relevan, dan pengujian tenant/role.
- Database hanya diakses oleh server aplikasi melalui Prisma; browser/client tidak mendapat kredensial database atau akses SQL langsung.
- Semua akses data melewati server yang memvalidasi session, hak akses, dan organisasi aktif; client tidak dapat menentukan sendiri data/organisasi yang boleh dibaca atau diubah.
- Batasi query dan relasi data berdasarkan organisasi yang sudah diverifikasi server. RLS bukan bagian dari setup MVP selama akses database tetap hanya melalui server aplikasi.
- Gunakan data contoh di lingkungan pengembangan; jangan memasukkan data pribadi atau transaksi nyata ke seed demo.
- Catat perubahan scope dan keputusan produk dalam dokumentasi terkait.

## Tahapan pengerjaan

### Tahap 0 — Validasi scope dan persiapan proyek

**Tujuan:** mengunci batas MVP dan memastikan fondasi proyek sesuai rancangan.

**Pekerjaan:**
- Meninjau PRD, pengelompokan fitur, route frontend/backend, dan skema database agar istilah dan nama entitas konsisten.
- Memutuskan kebijakan akun (misalnya undangan/admin), organisasi/dapur awal, dan peran minimum.
- Menegaskan batas transaksi MVP: satu PO untuk satu mitra, satu invoice untuk satu PO, dan pembayaran hanya dicatat.
- Memeriksa konfigurasi Next.js, Supabase, environment variables, lint, build, dan pola pengujian.
- Menetapkan konvensi API, validasi payload, format error, serta strategi migrasi.
- Mengonfirmasi bahwa Tailwind CSS dan shadcn/ui sudah tersedia dan berfungsi; tidak membuat tahap instalasi atau konfigurasi ulang shadcn/ui.

**Keluaran:** scope MVP yang disetujui, keputusan produk tercatat, dan daftar pekerjaan teknis siap diimplementasikan.

**Kriteria selesai:** tidak ada pertentangan besar antara daftar route MVP, tabel MVP, dan kontrak API; fondasi Tailwind/shadcn/ui yang ada tetap bekerja.

### Tahap 1 — Setup data layer, provider, dan infrastruktur migrasi

**Tujuan:** membangun fondasi konsisten untuk request client, cache server-state, akses database, serta perubahan skema yang terlacak.

**Pekerjaan TanStack Query:**
- Membuat `QueryClientProvider` pada provider client terdedikasi dan memasangnya pada layout global tanpa mengubah shell dashboard.
- Membuat `QueryClient` baru per request pada server; untuk browser gunakan instance stabil agar cache tidak ter-reset saat render.
- Menetapkan `staleTime`, retry, invalidation, query key convention, serta perilaku error/loading yang sesuai untuk MVP.
- Menggunakan `useQuery` untuk baca data dan `useMutation` untuk perubahan; invalidasi query terkait setelah mutasi berhasil.
- Tidak menyimpan data autentikasi sensitif atau menggunakan cache query sebagai pengganti otorisasi server.

**Pekerjaan Axios:**
- Membuat satu instance Axios terpusat, misalnya `lib/api/client.ts`, dengan `baseURL` ke `/api`, timeout, header default, dan serializer yang disepakati.
- Membuat interceptor untuk penanganan response/error terstandar dan request correlation bila tersedia.
- Menggunakan cookie sesi same-origin dengan konfigurasi aman (`withCredentials` hanya bila arsitektur cookie membutuhkannya); jangan menaruh access token rahasia di localStorage.
- Menormalkan error Axios agar konsisten dikonsumsi hook TanStack Query dan UI.
- Menyediakan pembatalan request menggunakan `AbortSignal` bila request terkait query dibatalkan.

**Pekerjaan Prisma dan migrasi:**
- Memasang Prisma CLI dan Prisma Client dengan versi yang kompatibel dengan proyek, lalu menyiapkan `schema.prisma` dan provider PostgreSQL.
- Memisahkan URL koneksi runtime dan direct/migration connection sesuai dukungan hosting/database yang dipilih; menyimpan kredensial hanya pada environment server.
- Membuat Prisma Client singleton untuk development agar hot reload tidak membuka terlalu banyak koneksi; melarang impor Prisma Client ke komponen/browser client.
- Mengatur command package untuk `prisma generate`, membuat migrasi development (`prisma migrate dev`), menerapkan migrasi deployment (`prisma migrate deploy`), dan menjalankan seed lokal secara eksplisit.
- Menentukan proses migrasi: perubahan schema melalui file migration yang ditinjau dan diuji, bukan `db push` sebagai cara deployment produksi.
- Menyiapkan database lokal/dev, staging, dan production secara terpisah; migrasi production berjalan pada pipeline/deployment yang terkendali.
- Menggunakan session Supabase yang divalidasi pada server sebagai dasar identitas dan otorisasi request.
- Membatasi akses Prisma ke kode server; jangan mengimpor Prisma Client ke komponen/browser client dan jangan mengekspos URL/kredensial database melalui variabel `NEXT_PUBLIC_*`.
- Menyediakan koneksi runtime dan koneksi migrasi sesuai kebutuhan provider database; rahasia hanya tersedia di environment server.
- Menjalankan semua query operasional melalui lapisan server yang menentukan organisasi aktif dari keanggotaan tervalidasi, memeriksa role/izin, dan membatasi query serta foreign key ke tenant yang sama.
- Menambahkan pengujian untuk akses anonim, session tidak valid, anggota/role tanpa izin, serta baca/tulis lintas tenant.
- Tidak membuat kebijakan atau konfigurasi RLS khusus aplikasi pada MVP ini karena database hanya diakses melalui server aplikasi. Evaluasi ulang bila kelak client atau layanan lain diberi akses database langsung.
- Menambahkan `.env.example` tanpa nilai rahasia dan memastikan variabel database hanya tersedia di server.

**Keluaran:** Query Provider, Axios instance, Prisma Client, model awal, serta alur migrasi yang dapat dijalankan ulang di development dan diterapkan secara terkontrol ke staging.

**Kriteria selesai:** aplikasi dapat membaca endpoint contoh melalui Axios + TanStack Query; Prisma dapat terhubung dari server; migrasi awal dapat dibuat dan diterapkan ke database development; tidak ada secret database pada bundle client; lint/build lulus.

### Tahap 2 — Rebuild landing page dengan Next.js, shadcn/ui, dan Tailwind CSS

**Tujuan:** mengganti starter page pada `app/page.tsx` dengan landing page MBG-ERP yang mengikuti konten, struktur, interaksi, dan identitas visual pada `docs/assets/index.html`.

**Pekerjaan:**
- Meninjau section dan interaksi pada HTML referensi, lalu memetakan kontennya ke komponen React yang sesuai di `app/page.tsx` dan komponen terpisah bila diperlukan.
- Membangun ulang navigasi, hero, tentang, fitur, tampilan sistem, cara kerja, harga, kontak, dan footer menggunakan Tailwind CSS serta komponen shadcn/ui yang relevan; jangan menginstal atau menginisialisasi ulang shadcn/ui.
- Mengambil warna dari tema navy/biru es/emas dan tema cerah pada HTML referensi, lalu memetakannya ke CSS custom properties di `app/globals.css` agar konsisten dan dapat digunakan oleh token shadcn/ui/Tailwind.
- Mempertahankan pilihan tema dan interaksi responsif yang penting dari referensi, termasuk navigasi mobile dan tombol CTA; semua kontrol interaktif harus berfungsi dan dapat diakses dengan keyboard.
- Meninjau tautan eksternal, gambar, serta form kontak/WhatsApp; jangan mengirim atau menyimpan data form ke server tanpa kebutuhan dan persetujuan terpisah.
- Memastikan tampilan responsif, kontras teks memadai pada kedua tema, struktur semantik dan teks alternatif gambar tersedia, serta metadata halaman sesuai.

**Keluaran:** landing page `/` berbasis Next.js yang memakai Tailwind dan shadcn/ui, dengan token warna pada `app/globals.css` dan konten yang selaras dengan HTML referensi.

**Kriteria selesai:** seluruh section utama referensi terwakili; navigasi, tema, dan CTA berfungsi; tampilan mobile dan desktop diperiksa; lint dan build lulus.

### Tahap 3 — Fondasi aplikasi dan autentikasi

**Tujuan:** pengguna dapat mengakses aplikasi dengan sesi aman dan memiliki organisasi/dapur kerja.

**Pekerjaan:**
- Menyiapkan shell dashboard.
- Menyelesaikan halaman login dan alur pemulihan akun yang diperlukan.
- Mengimplementasikan guard server untuk seluruh `/dashboard` dan `/api/*` yang memerlukan login.
- Menghubungkan pengguna ke organisasi dan dapur aktif.
- Menyiapkan validasi sesi, RLS, pola pengambilan organisasi aktif, logging request, dan penanganan error.

**Keluaran:** pengguna dapat login, logout, dan masuk ke dashboard; pengguna tanpa sesi tidak dapat mengakses route dashboard atau API operasional.

**Kriteria selesai:** pengujian akses anonim dan lintas organisasi lulus; rahasia server tidak pernah dikirim ke browser.

### Tahap 4 — Migrasi database dan master data minimum

**Tujuan:** menyiapkan struktur database MVP tanpa memasang tabel fase lanjut terlalu dini.

**Pekerjaan:**
- Membuat migrasi untuk 17 tabel MVP yang tercantum di `skema_database.md`.
- Menyamakan nama kanonis `food_ingredients` (jangan membuat tabel duplikat bernama `ingredients`).
- Menetapkan field status/catatan pencocokan sederhana pada `supplier_invoices` sebelum migrasi.
- Membuat constraint tenant, foreign key, unique nomor dokumen, check kuantitas/harga, dan indeks dasar.
- Menyusun seed bahan/resep demo yang jelas ditandai sebagai data contoh.

**Keluaran:** database lokal/staging dapat dimigrasikan ulang dan diisi data demo secara konsisten.

**Kriteria selesai:** migrasi kosong-ke-terbaru berhasil; constraint menolak data tidak valid; RLS membatasi data berdasarkan organisasi.

### Tahap 5 — Menu, resep, dan perhitungan dasar

**Tujuan:** pengguna dapat menyusun menu yang menjadi dasar pengadaan.

**Pekerjaan:**
- Membuat halaman `/dashboard/menu` untuk daftar dan form menu plan.
- Membuat fungsi API bahan, resep, dan menu sesuai scope; katalog TKPI dibaca sebagai acuan terkelola.
- Menyimpan komposisi resep melalui `recipe_ingredients` dan item menu melalui `menu_plan_items`.
- Menghitung jumlah kebutuhan bahan dan estimasi biaya dasar di server berdasarkan data yang tersedia.
- Menyimpan snapshot nutrisi/biaya yang relevan agar perubahan resep tidak mengubah data historis.
- Menggunakan status menu dasar; approval berjenjang tidak dibangun sebelum kebijakannya ditetapkan.

**Keluaran:** menu dan resep dapat dibuat/dilihat serta digunakan sebagai dasar kebutuhan PO.

**Kriteria selesai:** kalkulasi menggunakan satuan yang tervalidasi, hasil tidak bergantung pada perhitungan tepercaya dari browser, dan tidak ada bahan yang hilang dari hasil kebutuhan.

### Tahap 6 — Pengadaan dan Purchase Order

**Tujuan:** kebutuhan bahan dapat dibuat menjadi PO yang dapat dilacak.

**Pekerjaan:**
- Membuat halaman `/dashboard/procurement` untuk daftar, pencarian, filter, detail, dan pembuatan PO.
- Mengimplementasikan API mitra minimum dan API PO.
- Menyimpan snapshot nama bahan, spesifikasi, satuan, jumlah, harga, jadwal, dan nilai total di item PO.
- Membuat nomor PO di server dan mengelola status/transisi PO dasar.
- Menampilkan ringkasan kebutuhan dari menu bila relasi tersebut tersedia.

**Keluaran:** PO tersimpan, dapat dibuka kembali, dan memiliki status yang dapat diikuti.

**Kriteria selesai:** pembuatan header dan item bersifat atomik; jumlah/harga/total divalidasi server; PO tidak dapat diedit setelah status terkunci tanpa alur yang sesuai.

### Tahap 7 — Penerimaan barang / GRN tanpa foto

**Tujuan:** dapur dapat merekam jumlah dan kondisi barang yang benar-benar diterima tanpa kewajiban unggah foto pada MVP.

**Pekerjaan:**
- Membuat halaman `/dashboard/receipts` untuk daftar GRN dan pencatatan penerimaan.
- Mengambil PO yang dapat diterima dan memastikan item GRN berasal dari PO terkait.
- Mencatat waktu, petugas, kuantitas aktual, jumlah diterima/ditolak, status kualitas, dan catatan selisih.
- Mendukung penerimaan parsial untuk satu PO.
- Memperbarui status pemenuhan PO secara konsisten.
- Menyediakan nomor GRN serta audit event untuk tindakan penting.

**Keluaran:** GRN yang membandingkan jumlah dipesan dengan jumlah aktual dan menjelaskan ketidaksesuaian melalui catatan.

**Kriteria selesai:** constraint `accepted_quantity + rejected_quantity <= received_quantity` berlaku; penerimaan parsial tidak menyelesaikan PO secara prematur; GRN final tidak dapat diedit diam-diam.

**Batas MVP:** foto, lampiran file, dan unggah surat jalan tidak dibuat pada tahap ini. Bila diperlukan bukti, pengguna mengacu pada dokumen fisik di luar aplikasi.

### Tahap 8 — Invoice, pencocokan sederhana, dan pembayaran tercatat

**Tujuan:** finance dapat memeriksa tagihan berdasarkan pesanan dan penerimaan, lalu merekam pembayaran.

**Pekerjaan:**
- Membuat halaman `/dashboard/finance` untuk daftar invoice, detail, status, dan rekap.
- Membuat API pembuatan invoice dengan batas MVP satu invoice untuk satu PO.
- Mencocokkan item invoice dengan PO dan akumulasi GRN terkait.
- Menyimpan status/hasil ringkas matching dan alasan selisih pada invoice.
- Membatasi approval invoice jika terdapat selisih di luar kebijakan.
- Merekam pembayaran penuh atau cicilan yang dilakukan di luar aplikasi.

**Keluaran:** invoice memiliki status pemeriksaan yang jelas, dan pembayaran tercatat beserta jumlah, tanggal, dan referensinya.

**Kriteria selesai:** total dihitung server; invoice duplikat ditolak; pembayaran tidak melampaui saldo tanpa mekanisme koreksi yang disepakati; seluruh tindakan finance dicatat di audit.

**Batas MVP:** tidak ada transfer uang otomatis, integrasi bank/payment gateway, pencocokan multi-PO/GRN dengan tabel alokasi, ataupun ledger double-entry resmi.

### Tahap 9 — Dashboard ringkasan dan laporan dasar

**Tujuan:** pengguna memperoleh gambaran aktivitas tanpa membuat duplikasi data transaksi.

**Pekerjaan:**
- Menyediakan `/dashboard` dengan ringkasan menu, PO aktif, GRN yang perlu ditinjau, invoice, dan pembayaran.
- Mengambil ringkasan melalui agregasi server dari tabel domain; jangan menyimpan angka KPI terduplikasi.
- Menyediakan filter periode dan dapur sesuai hak akses.
- Menyiapkan ekspor laporan dasar yang disetujui untuk MVP, bila kebutuhan format dan kolom sudah ditetapkan.

**Keluaran:** dashboard menampilkan data yang konsisten dengan modul transaksi dan membantu menemukan tindak lanjut.

**Kriteria selesai:** angka dashboard dapat diverifikasi terhadap daftar transaksi; query dibatasi tenant; kondisi loading, kosong, dan error ditangani.

### Tahap 10 — Pengujian, hardening, dan rilis MVP

**Tujuan:** memastikan alur inti aman, dapat diandalkan, dan dapat dipakai untuk demo/pilot.

**Pekerjaan:**
- Menambahkan pengujian unit untuk kalkulasi, status, dan validasi.
- Menambahkan pengujian integrasi untuk PO, penerimaan parsial, invoice matching, dan pembayaran.
- Menguji RLS dan otorisasi lintas tenant serta role.
- Menguji kondisi koneksi/API gagal, input invalid, konflik status, dan pengiriman ulang request.
- Memeriksa aksesibilitas dasar, responsivitas mobile, performa query, logging, backup, dan prosedur pemulihan.
- Menjalankan lint, test, dan build produksi; melakukan smoke test alur end-to-end di staging.

**Keluaran:** kandidat rilis MVP dan checklist rilis/pilot.

**Kriteria selesai:** alur utama lulus dari login hingga pencatatan pembayaran, tidak ada kebocoran lintas tenant yang diketahui, dan isu yang belum selesai terdokumentasi.

## Fitur yang dikecualikan dari MVP dan harus ditinjau kembali

Fitur berikut **sengaja ditunda**, bukan dibatalkan. Tinjau kembali saat perencanaan fase terkait atau saat kebutuhan operasional mengharuskannya.

| Fitur tertunda | Status MVP | Rencana evaluasi | Catatan agar tidak terlupakan |
| --- | --- | --- | --- |
| Unggah foto/lampiran GRN dan surat jalan | Tidak termasuk; GRN dicatat tanpa foto | Fase 2 atau saat pilot mensyaratkan bukti digital | Tambahkan storage privat, metadata bukti, batas ukuran/jenis file, akses, dan retensi |
| Offline-sync GRN | Tidak termasuk | Fase 2; lebih awal bila lokasi uji memiliki koneksi tidak stabil | Perlu idempotency key, antrean lokal, resolusi konflik, dan penanda status sinkronisasi |
| Katalog produk dan harga supplier terpisah | Tidak termasuk sebagai modul penuh | Fase 2 bersama portal supplier/koperasi | MVP menggunakan snapshot nama/spesifikasi/satuan/harga di item PO |
| Multi-lokasi supplier/koperasi (`partner_sites`) | Tidak termasuk | Saat mitra membutuhkan banyak alamat gudang/titik serah | Alamat utama tetap berada pada `partners` |
| Multi-lokasi gudang (`inventory_locations`) | Tidak termasuk | Fase 2 jika dapur perlu memisahkan gudang kering/chiller/freezer | Stok lanjutan dapat dimulai per dapur sebelum lokasi diperkenalkan |
| Batch stok, FEFO, dan ledger pergerakan (`inventory_lots`, `stock_movements`) | Tidak termasuk dalam alur stok penuh MVP | Fase 2 modul inventaris | GRN MVP belum menghasilkan ledger stok operasional lengkap |
| Production sheet, batch produksi, QC, suhu, dan sampel makanan | Tidak termasuk | Fase 2 | Implementasikan bersama modul produksi dan keamanan pangan |
| Distribusi, rute, e-POD, tanda tangan/foto, dan pengembalian wadah | Tidak termasuk | Fase 2 | Meliputi `deliveries`, `delivery_stops`, `delivery_items`, `proofs_of_delivery`, dan `container_movements` |
| Retur dengan workflow dan status kredit/penggantian | Tidak termasuk sebagai workflow penuh | Fase 2 atau saat pilot memerlukan proses retur terstruktur | MVP tetap mencatat jumlah ditolak dan alasan pada GRN; keputusan perlu ditinjau agar barang ditolak tidak hilang jejak |
| Approval menu/PO berjenjang dan histori approval terpisah | Tidak termasuk sebagai workflow kompleks | Setelah matriks persetujuan stakeholder ditetapkan | MVP memakai status dasar dan audit event |
| Matching dengan histori percobaan dan tabel selisih khusus | Tidak termasuk; status dan catatan ringkas disimpan pada invoice | Fase 3 atau ketika audit memerlukan histori/review per baris | Tambahkan `matching_runs`, `matching_discrepancies`, dan alokasi invoice-GRN bila diperlukan |
| Invoice gabungan untuk banyak PO/GRN | Tidak termasuk; satu invoice terkait satu PO | Saat pola tagihan mitra dikonfirmasi | Perlu desain alokasi invoice ke baris PO/GRN dan aturan rekonsiliasi |
| Ledger double-entry resmi dan tutup buku | Tidak termasuk; laporan MVP berupa rekap transaksi | Fase 3 setelah aturan akuntansi disepakati | Jangan memakai ringkasan MVP sebagai pengganti pembukuan resmi |
| Pembayaran otomatis dan integrasi bank/payment gateway | Tidak termasuk; aplikasi hanya mencatat pembayaran eksternal | Fase 3 | Perlu idempotensi callback, rekonsiliasi bank, keamanan kredensial, serta penanganan refund/gagal |
| Demand forecasting berbasis AI dan dashboard audit eksekutif | Tidak termasuk | Fase 3 | Butuh kualitas data historis, definisi KPI, dan evaluasi model |
| Portal supplier/koperasi dan akses eksternal khusus | Tidak termasuk | Fase 2 | Perlu identitas mitra, pembatasan akses data, dan RLS khusus pihak eksternal |
| Ekspor laporan PDF/Excel lengkap | Cakupan perlu dibatasi pada laporan dasar yang disetujui | Fase 1 untuk format dasar; perluas bertahap | Tentukan kolom, filter, periode, dan hak akses sebelum implementasi |

## Daftar keputusan scope MVP yang berlaku

- Route aplikasi operasional menggunakan prefix `/dashboard`; API operasional menggunakan prefix `/api`.
- Semua halaman MVP setelah login memerlukan sesi yang valid. Aksi sensitif tetap divalidasi server-side.
- Tabel inti MVP berjumlah 17 sesuai batas pada `skema_database.md`; nama kanonis bahan adalah `food_ingredients`.
- Satu PO ditujukan kepada satu mitra; kebutuhan ke beberapa mitra menghasilkan PO terpisah.
- Satu invoice mengacu pada satu PO.
- GRN mencatat penerimaan aktual tanpa foto pada MVP.
- Pembayaran hanya dicatat; aplikasi belum memindahkan dana.
- Dashboard dan laporan dasar membaca data transaksi yang ada; tidak menyimpan salinan KPI.
- Offline-sync, inventaris penuh, produksi/QC, distribusi/e-POD, portal eksternal, katalog harga penuh, matching kompleks, ledger resmi, dan AI tidak termasuk implementasi MVP.

## Kriteria keberhasilan MVP

MVP dianggap memenuhi tujuan awal ketika pengguna dapat:

1. Login dan masuk ke dashboard yang dilindungi.
2. Mengelola bahan/resep dan membuat rencana menu dasar.
3. Membuat PO dengan beberapa baris bahan dan snapshot harga.
4. Mencatat penerimaan penuh atau parsial tanpa foto serta menandai selisih.
5. Mencatat invoice untuk satu PO dan melihat hasil pencocokan PO–GRN–invoice.
6. Merekam pembayaran eksternal dan melihat rekap transaksi dasar.
7. Menjalankan alur tersebut tanpa dapat membaca atau mengubah data organisasi lain.

## Catatan pemeliharaan dokumen

Saat fitur tertunda mulai diprioritaskan:

1. Pindahkan fitur terkait ke daftar pekerjaan fase aktif.
2. Perbarui [`routes_page.md`](../routes_page.md), [`routes_backend.md`](../routes_backend.md), dan [`skema_database.md`](../skema_database.md) secara konsisten.
3. Catat migrasi database sebagai perubahan aditif bila memungkinkan.
4. Hapus label “tertunda” hanya setelah route, API, database, keamanan, dan pengujiannya benar-benar tersedia.
