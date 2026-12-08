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

        <span className="eyebrow">MOONYS HUB • KẾT NỐI TẠM GIÁN ĐOẠN</span>
        <h1 style={{ fontSize: 23, margin: "8px 0 10px" }}>
          Tạm Thời <span className="mapp-text-gradient">Chưa Thể Tải Trang</span>
        </h1>
        <p className="muted" style={{ margin: "0 0 22px", fontSize: 13.5 }}>
          Máy chủ dữ liệu hoặc đường truyền Discord Activity vừa có nhịp trễ ngắn. Dữ liệu ví
          MoonCoin và bàn chơi của bạn vẫn an toàn 100%.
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
            <RefreshCw size={16} aria-hidden="true" />
            <span>🔄 Thử Lại</span>
          </button>
          <Link href="/moonys" className="mapp-btn mapp-btn-ghost">
            <Home size={15} aria-hidden="true" />
            <span>Về Moonys Hub</span>
          </Link>
        </div>
      </SpotlightGlassCard>
    </main>
  );
}
