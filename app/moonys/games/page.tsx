import Link from "next/link";
import { Coins, Lock, ShieldCheck, Sparkles, Swords, Users } from "lucide-react";
import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";

export const dynamic = "force-dynamic";

const PLANNED_GAMES = [
  {
    id: "uno",
    icon: "🃏",
    title: "UNO Cổ Điển 1:1",
    badge: "Flagship • Sắp mở cửa — Phase 2",
    flagship: true,
    players: "2 – 4 người chơi • 2v2 & Bot AI",
    description:
      "Bộ bài 108 lá chuẩn gốc, cơ chế Thách thức +4 minh bạch, nút Hô / Bắt lỗi UNO thời gian thực ngay trong Voice Activity và trình duyệt.",
    highlights: ["108 lá chuẩn gốc", "Thách thức +4", "Hô / Bắt lỗi UNO", "Chế độ 2v2 & Bot AI"],
  },
  {
    id: "chess",
    icon: "♟️",
    title: "Cờ Vua (Chess)",
    badge: "Sắp mở cửa — Phase 3",
    flagship: false,
    players: "PvP trực tiếp • Đấu AI & Bảng Elo",
    description:
      "Chuẩn luật FIDE quốc tế (nhập thành, bắt tốt qua đường, phong cấp, đồng hồ blitz/rapid) kèm hệ thống xếp hạng Elo toàn server.",
    highlights: ["Chuẩn luật FIDE", "Đồng hồ Blitz / Rapid", "PvP & AI nhiều cấp", "Bảng xếp hạng Elo"],
  },
  {
    id: "gomoku",
    icon: "❌⭕",
    title: "Cờ Caro 15×15",
    badge: "Sắp mở cửa — Phase 3",
    flagship: false,
    players: "2 người chơi • Tạo phòng 1 chạm",
    description:
      "Bàn cờ 15×15 sắc nét hỗ trợ phóng to trên di động, luật chặn 2 đầu tùy chọn và thách đấu trực tiếp cùng bạn bè trong kênh thoại.",
    highlights: ["Bàn chuẩn 15×15", "Luật chặn 2 đầu", "Thách đấu Voice", "Khán giả xem trực tiếp"],
  },
  {
    id: "connect4",
    icon: "🔴🟡",
    title: "Nối 4 (Connect 4)",
    badge: "Sắp mở cửa — Phase 3",
    flagship: false,
    players: "2 người chơi • Ván nhanh 90 giây",
    description:
      "Thả quân chiến thuật 7 cột × 6 hàng với hiệu ứng vật lý mượt mà, cực hợp giải trí nhanh trong lúc chờ đồng đội vào trận.",
    highlights: ["Ván nhanh 90 giây", "Đấu bạn bè / Bot AI", "Giao hữu 0 MC", "Kèo cược MoonCoin"],
  },
  {
    id: "2048",
    icon: "🔢",
    title: "2048 Moonys",
    badge: "Sắp mở cửa — Phase 3",
    flagship: false,
    players: "1 người chơi • Đua điểm tuần",
    description:
      "Ghép ngọc Ánh Trăng chạm mốc 2048 & 4096, lưu kỷ lục trực tiếp lên hồ sơ Moonys mà không tốn phí tham gia.",
    highlights: ["Miễn phí 100%", "Lưu kỷ lục tuần", "Hỗ trợ phím & vuốt", "Mở ngay cả khi đang nợ"],
  },
] as const;

export default async function MoonysGamesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await loadMoonysPageContext(await searchParams);
  if (ctx.kind === "activity_boot") {
    return <ActivityAutoGate />;
  }

  const { profile } = ctx;

  return (
    <MoonysAppShell
      active="games"
      userId={profile.userId}
      displayName={profile.displayName}
      avatarUrl={profile.avatarUrl}
      roleBadge={profile.roleBadge}
      isAdmin={ctx.isAdmin}
    >
      <header style={{ marginBottom: 22 }}>
        <span className="eyebrow">MOONYS ARCADE LOBBY</span>
        <h1 style={{ fontSize: 28, margin: "6px 0 8px" }}>🎮 Sảnh Game Hub</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 720 }}>
          Tất cả trò chơi hỗ trợ 2 chế độ rõ ràng:{" "}
          <strong style={{ color: "#9ff2c1" }}>Giao hữu miễn phí (0 MoonCoin)</strong> mở tự do cho
          mọi thành viên và{" "}
          <strong style={{ color: "#C8B6FF" }}>Kèo cược MoonCoin</strong> đồng bộ trực tiếp vào ví
          Moonys BOT.
        </p>
      </header>

      {/* Mode & Wager Status Strip */}
      <section className="mapp-glass-card" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <span className="badge badge-good" style={{ fontSize: 12, padding: "7px 12px" }}>
              <ShieldCheck size={14} aria-hidden="true" style={{ marginRight: 6 }} />
              Giao hữu miễn phí (0 MoonCoin): Sẵn sàng cho mọi tài khoản
            </span>

            {profile.inDebt ? (
              <span className="badge badge-bad" style={{ fontSize: 12, padding: "7px 12px" }}>
                <Lock size={14} aria-hidden="true" style={{ marginRight: 6 }} />
                Kèo cược MoonCoin: Đang khóa do nợ ({profile.formattedWallet})
              </span>
            ) : (
              <span
                className="badge"
                style={{
                  fontSize: 12,
                  padding: "7px 12px",
                  background: "rgba(200, 182, 255, 0.16)",
                  color: "#e6dcff",
                }}
              >
                <Coins size={14} aria-hidden="true" style={{ marginRight: 6 }} />
                Kèo cược MoonCoin: Đủ điều kiện ({profile.formattedWallet})
              </span>
            )}
          </div>

          {profile.inDebt ? (
            <Link href="/moonys" className="mapp-btn mapp-btn-emerald">
              Về Trang Chủ cày xóa nợ
            </Link>
          ) : null}
        </div>
      </section>

      {/* Planned Lineup Grid */}
      <section className="mapp-games-grid">
        {PLANNED_GAMES.map((game) => (
          <article
            key={game.id}
            className={`mapp-glass-card ${game.flagship ? "mapp-royal-gold" : ""}`}
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 16,
              gridColumn: game.flagship ? "1 / -1" : undefined,
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 15,
                      display: "grid",
                      placeItems: "center",
                      fontSize: 24,
                      background: game.flagship
                        ? "rgba(241, 196, 15, 0.16)"
                        : "rgba(200, 182, 255, 0.12)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                    }}
                    aria-hidden="true"
                  >
                    {game.icon}
                  </span>
                  <div>
                    <h2 style={{ fontSize: game.flagship ? 21 : 18, margin: 0 }}>{game.title}</h2>
                    <span
                      style={{
                        fontSize: 12,
                        color: "#9f9cb8",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        marginTop: 3,
                      }}
                    >
                      <Users size={13} aria-hidden="true" />
                      {game.players}
                    </span>
                  </div>
                </div>

                <span
                  className="mapp-role-pill"
                  data-tone={game.flagship ? "gold" : "lavender"}
                >
                  <Sparkles size={12} aria-hidden="true" />
                  {game.badge}
                </span>
              </div>

              <p className="muted" style={{ margin: "14px 0 0", fontSize: 13 }}>
                {game.description}
              </p>

              <div className="chip-list" style={{ marginTop: 14 }}>
                {game.highlights.map((chip) => (
                  <span key={chip} className="chip" style={{ fontSize: 11 }}>
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            <div
              style={{
                paddingTop: 14,
                borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                fontSize: 12,
              }}
            >
              <span style={{ color: "#9ff2c1", fontWeight: 600 }}>
                ✓ Giao hữu 0 MoonCoin
              </span>
              <span
                style={{
                  color: profile.inDebt ? "#ff9b9b" : "#d8ccff",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <Swords size={13} aria-hidden="true" />
                {profile.inDebt ? "Kèo cược tạm khóa (Đang nợ)" : "Hỗ trợ Kèo cược MoonCoin"}
              </span>
            </div>
          </article>
        ))}
      </section>
    </MoonysAppShell>
  );
}
