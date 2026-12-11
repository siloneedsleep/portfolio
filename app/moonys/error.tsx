"use client";

import { Home, RefreshCw } from "lucide-react";
import Link from "next/link";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";

export default function MoonysErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="login-wrap">
      <SpotlightGlassCard
        beam
        beamDuration={10}
        variant="flagship"
        style={{ maxWidth: 468, width: "100%", textAlign: "center", padding: "34px 28px" }}
      >
        <span
          className="mapp-brand-avatar lg"
          style={{ marginInline: "auto", marginBottom: 16 }}
          aria-hidden="true"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/moonys/moonys-avatar.jpg" alt="" width={56} height={56} />
        </span>

        <span className="eyebrow">MOONYS · KẾT NỐI GIÁN ĐOẠN</span>
        <h1 style={{ fontSize: 22, margin: "8px 0 10px" }}>
          Chưa tải được dữ liệu trang
        </h1>
        <p className="muted" style={{ margin: "0 0 22px", fontSize: 13.5 }}>
          Đường truyền tới máy chủ vừa gặp độ trễ ngắn. Số dư MoonCoin và bàn chơi đang dở của bạn vẫn được giữ nguyên.
        </p>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 10,
          }}
        >
          <button
            type="button"
            className="mapp-btn mapp-cta-btn"
            onClick={() => reset()}
          >
            <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Tải lại trang</span>
          </button>
          <Link href="/moonys" className="mapp-btn mapp-btn-ghost">
            <Home size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Về sảnh chính</span>
          </Link>
        </div>
      </SpotlightGlassCard>
    </main>
  );
}
