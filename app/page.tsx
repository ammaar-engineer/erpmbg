import type { Metadata } from "next";
import LandingNavigation from "@/components/landing-navigation";

export const metadata: Metadata = {
  title: "MBG-ERP — Platform Manajemen Program Gizi",
  description:
    "Platform manajemen program makan bergizi terintegrasi untuk perencanaan menu, pengadaan, penerimaan, dan laporan operasional.",
};

const consultationUrl = "https://wa.me/6281261828159?text=Halo%2C%20saya%20ingin%20konsultasi%20tentang%20MBG-ERP.";

const features = [
  ["⇄", "Pengadaan terintegrasi", "Susun kebutuhan, pesanan, dan pengadaan bahan dalam alur yang mudah ditelusuri."],
  ["▤", "Invoice & pembayaran", "Cocokkan invoice dengan pesanan dan penerimaan, lalu catat pembayaran eksternal."],
  ["♧", "Menu & standar gizi", "Rencanakan menu dan komposisi bahan agar kebutuhan dapur lebih terukur."],
  ["➤", "Penerimaan digital", "Catat barang yang diterima, jumlah aktual, serta selisih dari pesanan."],
  ["♙", "Akses sesuai peran", "Berikan setiap anggota akses operasional sesuai peran dan kewenangannya."],
  ["▥", "Dashboard & laporan", "Pantau aktivitas dan ringkasan transaksi dalam satu tempat."],
];

const steps = [
  ["01", "Rencanakan menu", "Ahli gizi menyusun menu, lalu dapur melihat kebutuhan bahan."],
  ["02", "Buat pesanan", "Dapur menyiapkan PO dan mengirim kebutuhan kepada mitra."],
  ["03", "Catat penerimaan", "Dapur mencatat jumlah barang yang datang dan selisihnya."],
  ["04", "Periksa & catat", "Invoice dicocokkan, pembayaran eksternal dicatat, laporan diperbarui."],
];

function Brand() {
  return (
    <a className="brand" href="#beranda" aria-label="MBG-ERP, ke halaman utama">
      <span className="brand-mark" aria-hidden="true">G</span>
      <span>MBG-ERP<small>FOOD MANAGEMENT SYSTEM</small></span>
    </a>
  );
}

export default function Home() {
  return (
    <div className="landing" id="beranda">
      <div className="topline">✦ PLATFORM DIGITAL MANAJEMEN PROGRAM GIZI · TERINTEGRASI · TRANSPARAN ✦</div>
      <LandingNavigation consultationUrl={consultationUrl} />

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">Platform manajemen terpadu</p>
              <h1 id="hero-title">Kelola Program Gizi.<br /><span>Dari Dapur ke Meja.</span></h1>
              <p className="lede">Satu platform digital untuk menghubungkan ahli gizi, dapur produksi, koperasi, dan supplier. Kelola perencanaan menu, pengadaan bahan pangan, penerimaan, hingga laporan operasional dalam satu sistem.</p>
              <div className="hero-actions"><a className="button button-gold" href={consultationUrl} target="_blank" rel="noreferrer">Minta demo ↗</a><a className="button button-red" href="#fitur">Jelajahi fitur ↓</a></div>
              <div className="proof-row"><div><b>End-to-end</b><span>Alur kerja terkoneksi</span></div><div><b>Terpantau</b><span>Aktivitas lebih jelas</span></div><div><b>Multi-role</b><span>Akses sesuai peran</span></div></div>
            </div>
            <div className="hero-art">
              <div className="hero-image"><img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=88" alt="Hidangan sehat dengan sayuran segar dan protein" /><div className="image-shade" /></div>
              <div className="seal">NUTRISI<br />TERENCANA<br /><span>✓ TERUKUR</span></div>
              <div className="floating-note"><b>Satu sistem terintegrasi</b><span>Menu · Pengadaan · Penerimaan · Laporan</span></div>
            </div>
          </div>
        </section>

        <div className="trust-band"><div className="container trust-row"><strong>SATU EKOSISTEM UNTUK SEMUA</strong><span>✦ Ahli gizi</span><span>♨ Dapur produksi</span><span>▦ Koperasi</span><span>◈ Supplier</span><span>↗ Manajemen</span></div></div>

        <section className="section" id="tentang">
          <div className="container about-grid">
            <div className="about-image"><img src="https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1100&q=85" alt="Dapur profesional untuk persiapan makanan" /><div className="image-label"><b>Smart Food Ecosystem</b><span>Teknologi untuk operasional pangan</span></div></div>
            <div><p className="eyebrow">Tentang MBG-ERP</p><h2>Platform manajemen <span className="highlight">program gizi terintegrasi</span></h2><p className="body-copy">MBG-ERP mendukung pengelolaan program makan bergizi melalui proses kerja yang saling terhubung. Setiap pihak bekerja dalam satu ekosistem digital dengan data yang lebih rapi, transparan, dan mudah dipantau.</p><p className="body-copy">Mulai dari perencanaan menu dan kebutuhan dapur hingga pengadaan, pencatatan penerimaan, serta ringkasan transaksi.</p><div className="check-grid"><span>✓ Perencanaan menu terarah</span><span>✓ Pesanan dan pengadaan terhubung</span><span>✓ Penerimaan tercatat jelas</span><span>✓ Ringkasan transaksi terpusat</span></div></div>
          </div>
        </section>

        <section className="section feature-section" id="fitur">
          <div className="container"><div className="section-heading"><p className="eyebrow">Fitur unggulan</p><h2>Operasional lebih tertata.<br /><span className="highlight">Dalam satu platform.</span></h2><p>Alur kerja yang membantu tim mengurangi pencatatan manual dan menjaga visibilitas proses.</p></div>
            <div className="feature-grid">{features.map(([icon, title, copy]) => <article className="feature-card" key={title}><div className="feature-icon" aria-hidden="true">{icon}</div><h3>{title}</h3><p>{copy}</p><a href="#alur">Pelajari alur <span aria-hidden="true">→</span></a></article>)}</div>
          </div>
        </section>

        <section className="section" id="tampilan">
          <div className="container"><div className="section-heading"><p className="eyebrow">Tampilan sistem</p><h2>Informasi terstruktur.<br /><span className="highlight">Mudah dipahami.</span></h2><p>Visual operasional yang dirancang agar tim dapat menemukan informasi dan menjalankan tugasnya dengan mudah.</p></div>
            <div className="gallery-grid"><article className="gallery-main"><img src="https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=85" alt="Pengelolaan data dan aktivitas bisnis" /><div className="gallery-caption"><small>01 / DASHBOARD</small><h3>Ringkasan aktivitas operasional</h3></div></article><div className="gallery-stack"><article><img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85" alt="Hidangan sehat untuk perencanaan menu" /><div className="gallery-caption"><small>02 / MENU</small><h3>Perencanaan menu dan bahan</h3></div></article><article><img src="https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=900&q=85" alt="Area dapur dan operasional" /><div className="gallery-caption"><small>03 / OPERASIONAL</small><h3>Kontrol aktivitas dapur</h3></div></article></div></div>
          </div>
        </section>

        <section className="section workflow-section" id="alur">
          <div className="container"><div className="section-heading"><p className="eyebrow">Cara kerja</p><h2>Empat langkah mudah.<br /><span className="highlight">Terhubung dan terukur.</span></h2><p>Dari perencanaan kebutuhan hingga pencatatan pembayaran, proses utama tersusun dalam satu alur.</p></div>
            <div className="steps-grid">{steps.map(([number, title, copy]) => <article className="step-card" key={number}><span className="step-number">{number}</span><h3>{title}</h3><p>{copy}</p></article>)}</div>
            <div className="integrated-panel"><div><p className="eyebrow">Alur operasional</p><h3>Satu sistem.<br /><span className="highlight">Semua terkoneksi.</span></h3><p>Hubungkan menu, pengadaan, penerimaan, dan laporan. Bangun visibilitas yang lebih baik di setiap tahap.</p></div><div className="stat-grid"><div><b>360°</b><span>Visibilitas proses operasional</span></div><div><b>4 tahap</b><span>Dari rencana hingga pencatatan</span></div></div></div>
          </div>
        </section>

        <section className="section pricing-section" id="harga">
          <div className="container"><div className="section-heading"><p className="eyebrow">Harga transparan & fleksibel</p><h2>Solusi untuk program gizi<br /><span className="highlight">yang lebih efisien.</span></h2><p>Pilih paket operasional atau konsultasikan kebutuhan khusus organisasi Anda.</p></div>
            <div className="price-grid"><article className="price-card featured"><span className="popular-tag">PAKET UNGGULAN</span><p className="eyebrow">Paket terintegrasi</p><h3>Professional</h3><p>Solusi untuk membantu mengelola operasional program makan bergizi.</p><div className="price">Rp300.000 <small>/ bulan</small></div><a className="button button-gold full-button" href={consultationUrl} target="_blank" rel="noreferrer">Konsultasikan paket ↗</a><ul><li>Pengelolaan menu dan kebutuhan</li><li>Pengadaan dan pesanan tercatat</li><li>Penerimaan barang dan selisih</li><li>Invoice dan pencatatan pembayaran</li><li>Ringkasan operasional</li><li>Dukungan implementasi</li></ul></article><article className="price-card"><p className="eyebrow">Solusi khusus</p><h3>Custom enterprise</h3><p>Diskusikan kebutuhan organisasi dan proses bisnis yang lebih spesifik.</p><div className="price">Custom <small>/ sesuai kebutuhan</small></div><a className="button button-red full-button" href={consultationUrl} target="_blank" rel="noreferrer">Hubungi tim ↗</a><ul><li>Penyesuaian sesuai proses</li><li>Ruang lingkup implementasi</li><li>Pendampingan kebutuhan khusus</li><li>Diskusi integrasi</li></ul></article></div>
          </div>
        </section>

        <section className="section contact-section" id="kontak"><div className="container contact-panel"><div><p className="eyebrow">Hubungi kami</p><h2>Siap membangun operasional gizi yang <span className="highlight">lebih baik?</span></h2><p>Konsultasikan kebutuhan organisasi Anda untuk mendapatkan gambaran solusi dan demo platform.</p><div className="contact-details"><a href="mailto:adyandigital@gmail.com"><span aria-hidden="true">✉</span><span><small>EMAIL</small>adyandigital@gmail.com</span></a><a href="tel:+6281261828159"><span aria-hidden="true">☎</span><span><small>TELEPON / WHATSAPP</small>+62 812-6182-8159</span></a></div></div><div className="contact-cta"><span className="contact-symbol" aria-hidden="true">↗</span><h3>Mari mulai percakapan</h3><p>Hubungi tim kami untuk membicarakan kebutuhan program Anda. Tautan konsultasi tidak mengirim atau menyimpan data formulir.</p><a className="button button-gold" href={consultationUrl} target="_blank" rel="noreferrer">Konsultasi via WhatsApp ↗</a></div></div></section>
      </main>

      <footer className="site-footer"><div className="container footer-row"><Brand /><p>© 2026 MBG-ERP. Platform manajemen program gizi.</p><nav aria-label="Navigasi footer"><a href="#fitur">Fitur</a><a href="#alur">Cara kerja</a><a href="#kontak">Kontak</a></nav></div></footer>
    </div>
  );
}
