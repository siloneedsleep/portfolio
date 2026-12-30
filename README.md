<div align="center">

# siloneedsleep.xyz — Studio Landing Page & Moonys Web Hub

**Personal Indie Studio Landing Page + Full-Stack Discord Ecosystem Dashboard**

[![English](https://img.shields.io/badge/Lang-English-38BDF8?style=for-the-badge&logoColor=061121)](README.md)
[![Tiếng Việt](https://img.shields.io/badge/Ngôn_ngữ-Tiếng_Việt-0D1629?style=for-the-badge)](README.vi.md)

<br />

[![Next.js](https://img.shields.io/badge/Next.js-15-070D1A?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-070D1A?style=flat-square&logo=react&logoColor=38BDF8)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](LICENSE)

*Editorial Deep Blue & Sky Blue landing page for Đỗ Trường Thịnh (`@siloneedsleep`) alongside the real-time Moonys Web Hub, Discord Activity Arcade, and Playground / Silo Zone control plane.*

[Live Site](https://www.siloneedsleep.xyz) • [Bio](https://silo.name.vn) • [Moonys Hub](https://www.siloneedsleep.xyz/moonys) • [Quick Start](#-quick-start) • [Architecture](#-architecture) • [Testing](#-testing) • [License](#-license)

</div>

---

## ✨ Highlights

### 1. Personal Studio Landing Page (`/`, `/en`)
- **Deep Blue & Sky Blue Editorial Aesthetic:** High-contrast midnight navy (`#070D1A`) with crisp sky-blue accents (`#38BDF8` / `#7DD3FC`), **Instrument Serif** + **Inter** + **JetBrains Mono**, subtle archival grain, and 1px architectural hairlines — zero floating orbs, zero pulsing badges, zero AI-slop templates.
- **Full Light & Dark Modes:** Seamless toggle between Deep Blue Dark Mode (default) and Ice-Paper Light Mode (`#F5F8FC`).
- **Bilingual (`vi` / `en`):** Powered by `next-intl` with verified key parity across `messages/vi.json` and `messages/en.json`.
- **Flagship Showcase & Archive Ledger:** Highlights the **Moonys Ecosystem**, active products (**VelunaMusic**, **AuraType**, **Antigravity Mod**) with dedicated case studies (`/projects/[slug]`), and a compact archive ledger for retired experiments.
- **Validated Contact Pipeline:** Rate-limited, honeypot-protected `/api/contact` endpoint with real-time field validation and direct links (`silo.name.vn`, GitHub, Discord, Facebook).

### 2. Moonys Web Hub (`/moonys/**`)
- **Nocturne Editorial & Tactile Glass Dashboard:** Real-time MongoDB-backed web interface synchronized with [`moonys-bot`](https://github.com/siloneedsleep/moonys-bot).
- **Playground / Silo Zone (`/moonys/playground`, `/moonys/silo-zone`):** Multi-tenant AES-256-GCM encrypted control panel for 24/7 Go Live AutoBadge, 1-Account Voice Keeper (Opcode 20 `STREAM_WATCH`), Game Playtime badge engine, and Custom Presence synced with [`zyhost`](https://github.com/siloneedsleep/zyhost).
- **Discord Activity Arcade & Mini-Games:** Multiplayer Chess, UNO, Connect 4, Caro, and 2048 built with `@discord/embedded-app-sdk`.
- **Economy, Pets, Albums & Seasonal Events:** Live leaderboards, Astral Pets Observatory, Season Pass, Jukebox Lounge, Giftcode Vault, and Tết / Winter hubs.

## 🏗️ Architecture

```mermaid
flowchart LR
    Visitor["Visitor / Browser"] --> Root["siloneedsleep.xyz (Editorial Landing · VI/EN)"]
    Member["Discord Member / Activity"] --> Hub["/moonys/** (Web Hub · Arcade · Playground)"]
    Root --> ContactAPI["/api/contact (Rate-limited)"]
    Hub --> SiloAPI["/api/silo-zone/** (AES-256-GCM)"]
    SiloAPI --> DB[("MongoDB")]
    DB <--> Bot["moonys-bot (discord.py)"]
    DB <--> Worker["zyhost (24/7 Python Worker)"]
```

## 🚀 Quick Start

### Prerequisites
- **Node.js 22+** and **pnpm 9+**
- Optional: MongoDB URI and `SILO_ENCRYPTION_KEY` for `/moonys/**` features

### Installation & Development
```bash
git clone https://github.com/siloneedsleep/portfolio.git
cd portfolio
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Open `http://localhost:3000` (Vietnamese) or `http://localhost:3000/en` (English).

### Build & Lint
```bash
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

## 📁 Project Structure

```text
portfolio/
├── app/
│   ├── [locale]/            # Bilingual landing page, case studies, legal pages
│   ├── moonys/              # Moonys Web Hub, Dashboard, Arcade & Playground
│   ├── api/                 # Contact & Silo Zone encrypted sync APIs
│   └── globals.css          # Deep Blue & Sky Blue Editorial design tokens
├── components/
│   ├── layout/              # Editorial Navbar, Footer, Theme & Locale toggles
│   ├── sections/            # Hero, SelectedWork, Practice/Skills, Contact
│   └── ui/                  # ProjectCard, Dialogs, Inputs, Toast
├── src/
│   ├── components/moonys/   # Moonys Hub, Games, Pets & SiloZoneHub UI
│   └── lib/                 # Silo Zone crypto/sync, game engines, catalogs
├── data/                    # Profile, projects, case studies, skills, legal
├── messages/                # vi.json & en.json localization files
├── tests/                   # 64 automated unit tests (node --test)
└── LICENSE                  # GNU General Public License v3.0
```

## 🧪 Testing

Run the full automated test suite (contact validation, i18n key parity, project catalog integrity, Moonys game engines & validation):

```bash
pnpm test
```

## 📄 License

This project is licensed under the **GNU General Public License v3.0 (GPL-3.0)** — see the [LICENSE](LICENSE) file for the full text.

---

<div align="center">
  Crafted by <a href="https://silo.name.vn">Đỗ Trường Thịnh (Silo)</a> • <a href="https://www.siloneedsleep.xyz">siloneedsleep.xyz</a>
</div>
