<div align="center">

# siloneedsleep.xyz — Studio Landing Page & Moonys Web Hub

**Trang Cá Nhân Phong Cách Studio Độc Lập + Hệ Sinh Thái Web Moonys Full-Stack**

[![English](https://img.shields.io/badge/Lang-English-0D1629?style=for-the-badge)](README.md)
[![Tiếng Việt](https://img.shields.io/badge/Ngôn_ngữ-Tiếng_Việt-38BDF8?style=for-the-badge&logoColor=061121)](README.vi.md)

<br />

[![Next.js](https://img.shields.io/badge/Next.js-15-070D1A?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-070D1A?style=flat-square&logo=react&logoColor=38BDF8)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](LICENSE)

*Trang chủ editorial phối màu Deep Blue & Sky Blue của Đỗ Trường Thịnh (`@siloneedsleep`), tích hợp đồng bộ với Moonys Web Hub, Discord Activity Arcade và bảng điều khiển Playground / Silo Zone.*

[Trang chủ](https://www.siloneedsleep.xyz) • [Bio](https://silo.name.vn) • [Moonys Hub](https://www.siloneedsleep.xyz/moonys) • [Cài đặt nhanh](#-cài-đặt-nhanh) • [Kiến trúc](#-kiến-trúc-hệ-thống) • [Kiểm thử](#-kiểm-thử) • [Giấy phép](#-giấy-phép)

</div>

---

## ✨ Điểm nổi bật

### 1. Trang Landing Page Cá Nhân (`/`, `/en`)
- **Phong cách Editorial Deep Blue & Sky Blue:** Nền xanh đêm sâu (`#070D1A`) kết hợp điểm nhấn Sky Blue (`#38BDF8` / `#7DD3FC`), bộ chữ **Instrument Serif** + **Inter** + **JetBrains Mono**, lớp grain siêu mịn và đường kẻ kiến trúc `1px` — loại bỏ hoàn toàn các khuôn mẫu AI Slop (không orb phát sáng, không hạt bay, không chấm nhấp nháy).
- **Hỗ trợ đầy đủ Dark & Light Mode:** Chuyển mượt giữa nền tối Deep Blue (mặc định) và nền sáng băng (`#F5F8FC`).
- **Song ngữ Việt – Anh (`vi` / `en`):** Sử dụng `next-intl`, kiểm tra tự động khớp 100% khóa dịch giữa `messages/vi.json` và `messages/en.json`.
- **Sản phẩm tiêu biểu & Bảng Lưu trữ:** Nổi bật **Moonys Ecosystem**, các dự án đang vận hành (**VelunaMusic**, **AuraType**, **Antigravity Mod**) kèm trang Case Study (`/projects/[slug]`), và bảng Archive Ledger gọn gàng cho dự án đã ngừng phát triển.
- **Form liên hệ an toàn:** Endpoint `/api/contact` tích hợp giới hạn tần suất (rate limit), bẫy honeypot, kiểm tra dữ liệu thời gian thực và danh sách kênh kết nối từ `silo.name.vn`.

### 2. Phân khu Moonys Web Hub (`/moonys/**`)
- **Giao diện Nocturne Editorial & Tactile Glass:** Bảng điều khiển thời gian thực dùng chung MongoDB với [`moonys-bot`](https://github.com/siloneedsleep/moonys-bot).
- **Playground / Silo Zone (`/moonys/playground`, `/moonys/silo-zone`):** Bảng cấu hình mã hóa AES-256-GCM cho Go Live AutoBadge 24/7, Giữ Voice 1 tài khoản (Opcode 20 `STREAM_WATCH`), cày Huy hiệu Thời gian chơi Game và Discord Custom Presence đồng bộ với [`zyhost`](https://github.com/siloneedsleep/zyhost).
- **Discord Activity Arcade & Mini-Games:** Cờ vua, UNO, Connect 4, Caro, 2048 hỗ trợ `@discord/embedded-app-sdk`.
- **Kinh tế, Thú cưng, Album & Sự kiện:** Bảng xếp hạng trực tiếp, Astral Pets Observatory, Season Pass, Jukebox Lounge, Giftcode Vault và khu sự kiện Tết / Mùa Đông.

## 🏗️ Kiến trúc hệ thống

```mermaid
flowchart LR
    Visitor["Khách truy cập"] --> Root["siloneedsleep.xyz (Landing Page · VI/EN)"]
    Member["Thành viên Discord"] --> Hub["/moonys/** (Web Hub · Arcade · Playground)"]
    Root --> ContactAPI["/api/contact (Rate-limited)"]
    Hub --> SiloAPI["/api/silo-zone/** (AES-256-GCM)"]
    SiloAPI --> DB[("MongoDB")]
    DB <--> Bot["moonys-bot (discord.py)"]
    DB <--> Worker["zyhost (Worker Python 24/7)"]
```

## 🚀 Cài đặt nhanh

### Yêu cầu hệ thống
- **Node.js 22+** và **pnpm 9+**
- Tùy chọn: `MONGO_URI` và `SILO_ENCRYPTION_KEY` nếu chạy đầy đủ tính năng `/moonys/**`

### Chạy cục bộ
```bash
git clone https://github.com/siloneedsleep/portfolio.git
cd portfolio
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Mở `http://localhost:3000` (Tiếng Việt) hoặc `http://localhost:3000/en` (Tiếng Anh).

### Kiểm tra Type & Build
```bash
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

## 📁 Cấu trúc thư mục

```text
portfolio/
├── app/
│   ├── [locale]/            # Trang chủ song ngữ, case studies, điều khoản & quyền riêng tư
│   ├── moonys/              # Moonys Web Hub, Dashboard, Arcade & Playground
│   ├── api/                 # API liên hệ & đồng bộ mã hóa Silo Zone
│   └── globals.css          # Design tokens Deep Blue & Sky Blue Editorial
├── components/
│   ├── layout/              # Navbar, Footer, chuyển Theme & Ngôn ngữ
│   ├── sections/            # Hero, SelectedWork, Practice/Skills, Contact
│   └── ui/                  # ProjectCard, Dialogs, Inputs, Toast
├── src/
│   ├── components/moonys/   # Giao diện Moonys Hub, Games, Pets & SiloZoneHub
│   └── lib/                 # Mã hóa Silo Zone, engine game, danh mục
├── data/                    # Hồ sơ, dự án, case study, kỹ năng, pháp lý
├── messages/                # Bản dịch vi.json & en.json
├── tests/                   # 64 bài kiểm thử tự động (node --test)
└── LICENSE                  # Giấy phép GNU General Public License v3.0
```

## 🧪 Kiểm thử

Chạy toàn bộ 64 bài test tự động (validation form liên hệ, khớp khóa dịch song ngữ, danh mục dự án, engine game & kiểm định Moonys):

```bash
pnpm test
```

## 📄 Giấy phép

Dự án được phát hành theo **Giấy phép Công cộng GNU phiên bản 3.0 (GNU GPL v3.0)** — xem toàn văn tại file [LICENSE](LICENSE).

---

<div align="center">
  Phát triển bởi <a href="https://silo.name.vn">Đỗ Trường Thịnh (Silo)</a> • <a href="https://www.siloneedsleep.xyz">siloneedsleep.xyz</a>
</div>
