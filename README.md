# Link2QR — Offline QR Studio

A fast, **100% offline, privacy-first** QR code generator with a vintage perforated stamp design. Everything runs locally in your browser — nothing leaves your device.

**Live Demo:** https://asifraja-web.github.io/link2Qr/

## Features
- **4 QR Modes:** Links/Text, UPI Payments (`INR`), Wi-Fi Auto-Connect, and WhatsApp
- **100% Offline PWA:** Installable on mobile & desktop via Service Worker (`sw.js`) with zero external CDN dependencies
- **Customization:** Foreground & background color pickers, Error Correction levels (`L / M / Q / H`), and custom stamp title
- **Center Logo Support: Upload a logo inside the QR code (automatically switches Error Correction to `H` for scannability)
- **Export Formats: Raw PNG, Stamp PNG (with paper frame & caption), and SVG
- **Local History: Saved on-device using localStorage with search and delete
- **Theme & Shortcuts: Dark / Light mode toggle + Esc to clear

## Project Structure
text
link2qr/
├── index.html
├── style.css
├── app.js
├── manifest.json
├── sw.js
├── qrcode.min.js
├── assets/
│   ├── icon-192.png
│   └── icon-512.png
├── README.md
├── LICENSE
└── CONTRIBUTING.md