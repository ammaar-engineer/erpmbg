"use client";

import { useEffect, useState } from "react";

const themes = [
  { value: "navy", label: "Navy, biru es, dan emas" },
  { value: "bright", label: "Cerah, merah, kuning, dan hitam" },
];

const links = [
  ["Tentang", "#tentang"],
  ["Fitur", "#fitur"],
  ["Tampilan", "#tampilan"],
  ["Cara kerja", "#alur"],
  ["Harga", "#harga"],
  ["Kontak", "#kontak"],
];

export default function LandingNavigation({ consultationUrl }: { consultationUrl: string }) {
  const [theme, setTheme] = useState("navy");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("mbgerp-theme-v2");
      if (saved === "bright" || saved === "navy") setTheme(saved);
    } catch {
      // Storage may be unavailable; keep the accessible navy default.
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "bright" ? "#ff0d45" : "#0a1845");
    try {
      window.localStorage.setItem("mbgerp-theme-v2", theme);
    } catch {
      // Theme selection still works for this page view when storage is unavailable.
    }
  }, [theme]);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="site-header">
      <div className="container nav-wrap">
        <a className="brand" href="#beranda" aria-label="MBG-ERP, ke halaman utama">
          <span className="brand-mark" aria-hidden="true">G</span>
          <span>MBG-ERP<small>FOOD MANAGEMENT SYSTEM</small></span>
        </a>
        <nav className={`desktop-links${menuOpen ? " mobile-open" : ""}`} aria-label="Navigasi utama">
          {links.map(([label, href]) => <a href={href} key={href} onClick={closeMenu}>{label}</a>)}
          <a className="mobile-cta" href={consultationUrl} target="_blank" rel="noreferrer" onClick={closeMenu}>Konsultasi gratis ↗</a>
          <fieldset className="theme-picker">
            <legend>Tema warna</legend>
            {themes.map((option) => (
              <label key={option.value}>
                <input type="radio" name="landing-theme" value={option.value} checked={theme === option.value} onChange={() => setTheme(option.value)} />
                <span>{option.value === "navy" ? "Navy" : "Cerah"}</span>
              </label>
            ))}
          </fieldset>
        </nav>
        <a className="button button-gold nav-cta" href={consultationUrl} target="_blank" rel="noreferrer">Konsultasi gratis ↗</a>
        <button className="menu-toggle" type="button" aria-label={menuOpen ? "Tutup navigasi" : "Buka navigasi"} aria-expanded={menuOpen} aria-controls="landing-nav" onClick={() => setMenuOpen((open) => !open)}>
          <span aria-hidden="true">{menuOpen ? "×" : "☰"}</span>
        </button>
      </div>
      <nav id="landing-nav" className={`mobile-menu${menuOpen ? " is-open" : ""}`} aria-label="Navigasi mobile" aria-hidden={!menuOpen}>
        {links.map(([label, href]) => <a href={href} key={href} onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>{label}</a>)}
        <a className="mobile-cta" href={consultationUrl} target="_blank" rel="noreferrer" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>Konsultasi gratis ↗</a>
        <fieldset className="theme-picker">
          <legend>Tema warna</legend>
          {themes.map((option) => (
            <label key={option.value}>
              <input type="radio" name="mobile-landing-theme" value={option.value} checked={theme === option.value} onChange={() => setTheme(option.value)} />
              <span>{option.value === "navy" ? "Navy" : "Cerah"}</span>
            </label>
          ))}
        </fieldset>
      </nav>
    </header>
  );
}
