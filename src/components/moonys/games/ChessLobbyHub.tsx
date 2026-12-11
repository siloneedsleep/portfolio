"use client";

import {
  ArrowLeft,
  Bot,
  Clock,
  Crown,
  Eye,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { stripEmoji } from "@/components/nocturne";
import { useDiscordActivity, useDiscordPresence } from "@/components/moonys/discord-activity-provider";
import { ChessPieceSvg } from "@/src/components/moonys/games/ChessPieceSvg";
import { VoiceChannelRoomsBanner } from "@/src/components/moonys/games/VoiceChannelRoomsBanner";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import type { ChessTimeControlSec } from "@/src/lib/games/chess-engine";
import type { ChessRoomSummary } from "@/src/lib/games/chess-store";
import type { BotDifficulty } from "@/src/lib/games/uno-engine";

const WAGERS = [0, 100, 500, 1_000, 5_000, 10_000, 25_000, 50_000] as const;
const SOLO_WAGERS = [0, 100, 500, 1_000, 5_000] as const;
const DIFF_LABEL: Record<BotDifficulty, string> = { easy: "Dễ", normal: "Thường", hard: "Khó" };
const SOLO_MULT: Record<BotDifficulty, string> = { easy: "x2", normal: "x2.5", hard: "x3" };
const TIME_LABEL: Record<ChessTimeControlSec, string> = {
  180: "3 Phút (Blitz)",
  300: "5 Phút (Blitz)",
  600: "10 Phút (Rapid)",
};

type ListResponse = {
  openCount: number;
  myActiveRoomId: string | null;
  rooms: ChessRoomSummary[];
};

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "Yêu cầu thất bại.");
  return data;
}

function wagerLabel(w: number): string {
  return w === 0 ? "Giao hữu 0đ" : `${w.toLocaleString("vi-VN")} MC`;
}

export function ChessLobbyHub({
  inDebt,
  formattedWallet,
  myElo,
}: {
  inDebt: boolean;
  formattedWallet: string;
  myElo: number;
}) {
  const router = useRouter();
  const activity = useDiscordActivity();
  useDiscordPresence({
    details: "Cờ Vua FIDE",
    state: "Đang ở sảnh Cờ Vua",
  });
  const [list, setList] = useState<ListResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [soloDiff, setSoloDiff] = useState<BotDifficulty>("normal");
  const [soloTime, setSoloTime] = useState<ChessTimeControlSec>(300);
  const [soloColor, setSoloColor] = useState<"w" | "b" | "random">("w");
  const [soloWager, setSoloWager] = useState<number>(0);

  const [showCreate, setShowCreate] = useState(false);
  const [timeControlSec, setTimeControlSec] = useState<ChessTimeControlSec>(300);
  const [wager, setWager] = useState<number>(0);
  const [autoFillBot, setAutoFillBot] = useState(false);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>("normal");
  const [isPrivate, setIsPrivate] = useState(false);
  const [code, setCode] = useState("");

  const refresh = useCallback(async () => {
    try {
      const q = activity.channelId ? `?channelId=${encodeURIComponent(activity.channelId)}` : "";
      const res = await fetch(`/moonys/api/games/chess/rooms${q}`, { cache: "no-store" });
      const data = (await res.json()) as ListResponse;
      if (res.ok) setList(data);
    } catch {
      return;
    }
  }, [activity.channelId]);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 5000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Đã có lỗi xảy ra.");
    } finally {
      setBusy(null);
    }
  };

  const startSolo = () =>
    run("solo", async () => {
      const data = await postJson<{ room: { roomId: string } }>("/moonys/api/games/chess/rooms", {
        quickSolo: true,
        timeControlSec: soloTime,
        botDifficulty: soloDiff,
        preferredColor: soloColor,
        wager: inDebt ? 0 : soloWager,
        isPrivate: true,
        autoFillBot: true,
      });
      router.push(`/moonys/games/chess/${data.room.roomId}`);
    });

  const createRoom = (e: FormEvent) => {
    e.preventDefault();
    void run("create", async () => {
      const data = await postJson<{ room: { roomId: string } }>("/moonys/api/games/chess/rooms", {
        timeControlSec,
        wager: inDebt ? 0 : wager,
        autoFillBot,
        botDifficulty,
        isPrivate,
        discordChannelId: activity.channelId,
      });
      router.push(`/moonys/games/chess/${data.room.roomId}`);
    });
  };

  const joinByCode = (e: FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) {
      setError("Mã phòng gồm đúng 6 ký tự chữ và số.");
      return;
    }
    void run("code", async () => {
      await postJson(`/moonys/api/games/chess/${clean}/join`, {});
      router.push(`/moonys/games/chess/${clean}`);
    });
  };

  const joinRoom = (roomId: string, asSpectator = false) =>
    run(`join-${roomId}`, async () => {
      await postJson(`/moonys/api/games/chess/${roomId}/join`, { asSpectator });
      router.push(`/moonys/games/chess/${roomId}`);
    });

  return (
    <div className="uno-lobby">
      <header className="uno-lobby-hero">
        <div>
          <Link href="/moonys/games" className="uno-back-link inline-flex items-center gap-1.5">
            <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Kho Trò Chơi</span>
          </Link>
          <span className="eyebrow" style={{ display: "block", marginTop: 4 }}>
            MOONYS CHESS · CHUẨN FIDE &amp; ELO
          </span>
          <h1 style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Crown size={24} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
            <span>Cờ Vua Moonys</span>
          </h1>
          <p className="muted">
            Đủ luật FIDE (nhập thành, bắt tốt qua đường, phong cấp, hòa lặp 3 lần &amp; 50 nước),
            đồng hồ Blitz/Rapid và bảng Elo máy chủ.
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="badge badge-aurora" style={{ fontSize: 13.5, padding: "9px 14px" }}>
            <Trophy size={15} aria-hidden="true" /> Elo của bạn:{" "}
            <strong className="mapp-mono">{myElo}</strong>
          </span>
          <div style={{ display: "flex", gap: 4 }} aria-hidden="true">
            <ChessPieceSvg type="k" color="w" size={44} />
            <ChessPieceSvg type="q" color="b" size={44} />
          </div>
        </div>
      </header>

      {error ? (
        <div className="uno-alert" role="alert">
          {error}
        </div>
      ) : null}

      <VoiceChannelRoomsBanner
        inlineRooms={(list?.rooms ?? [])
          .filter((r) => Boolean(activity.channelId && r.discordChannelId === activity.channelId))
          .map((r) => ({
            roomId: r.roomId,
            hostName: r.hostName,
            wager: r.wager,
            status: r.status,
            seatedCount: r.seatedCount,
            maxPlayers: 2,
            gameLabel: "Cờ Vua FIDE",
            gameIcon: "chess",
            joinHref: `/moonys/games/chess/${r.roomId}`,
            joinApi: `/moonys/api/games/chess/${r.roomId}/join`,
          }))}
      />

      {list?.myActiveRoomId ? (
        <SpotlightGlassCard style={{ marginBottom: 16, padding: "14px 18px" }}>
          <div className="uno-row-between">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Crown size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#B8A9FF" }} />
              <span>
                Bạn đang có ván Cờ Vua <strong className="mapp-mono">{list.myActiveRoomId}</strong>{" "}
                chưa kết thúc.
              </span>
            </span>
            <button
              type="button"
              className="mapp-btn mapp-btn-ghost"
              onClick={() => router.push(`/moonys/games/chess/${list.myActiveRoomId}`)}
            >
              Quay lại bàn cờ
            </button>
          </div>
        </SpotlightGlassCard>
      ) : null}

      <div className="uno-lobby-grid">
        <SpotlightGlassCard beam variant="flagship" as="section">
          <h2 className="uno-h2">
            <Bot size={18} aria-hidden="true" /> Đấu Ngay Với Bot AI (Solo)
          </h2>
          <p className="muted uno-small">
            Luyện tập không tính Elo. Kèo Solo tối đa 5.000 MC, thắng nhận {SOLO_MULT[soloDiff]}.
          </p>

          <fieldset className="uno-seg">
            <legend>Độ khó AI</legend>
            <div className="uno-seg-row">
              {(["easy", "normal", "hard"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={soloDiff === d}
                  onClick={() => setSoloDiff(d)}
                >
                  {DIFF_LABEL[d]} ({SOLO_MULT[d]})
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="uno-seg">
            <legend>Đồng hồ thi đấu</legend>
            <div className="uno-seg-row">
              {([180, 300, 600] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={soloTime === t}
                  onClick={() => setSoloTime(t)}
                >
                  {TIME_LABEL[t]}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="uno-seg">
            <legend>Chọn màu quân</legend>
            <div className="uno-seg-row">
              {(
                [
                  { v: "w", l: "Quân Trắng" },
                  { v: "b", l: "Quân Đen" },
                  { v: "random", l: "Ngẫu nhiên" },
                ] as const
              ).map((item) => (
                <button
                  key={item.v}
                  type="button"
                  aria-pressed={soloColor === item.v}
                  onClick={() => setSoloColor(item.v)}
                >
                  {item.l}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="uno-seg">
            <legend>Mức cược</legend>
            <div className="uno-seg-row">
              {SOLO_WAGERS.map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={(inDebt ? 0 : soloWager) === w}
                  disabled={inDebt && w > 0}
                  onClick={() => setSoloWager(w)}
                >
                  {wagerLabel(w)}
                </button>
              ))}
            </div>
          </fieldset>

          {inDebt ? (
            <p className="uno-debt-note">
              <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
              <span>Đang âm ví ({stripEmoji(formattedWallet)}) — chỉ mở Giao hữu 0đ.</span>
            </p>
          ) : null}

          <button
            type="button"
            className="mapp-btn mapp-cta-btn uno-cta"
            disabled={busy !== null}
            onClick={() => void startSolo()}
          >
            <Bot size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>{busy === "solo" ? "Đang xếp bàn cờ…" : "Vào đấu Bot AI"}</span>
          </button>
        </SpotlightGlassCard>

        <SpotlightGlassCard as="section">
          <h2 className="uno-h2">
            <KeyRound size={18} aria-hidden="true" /> Thách Đấu PvP (Tính Elo)
          </h2>
          <form onSubmit={joinByCode} className="uno-code-form">
            <label htmlFor="chess-room-code" className="sr-only">
              Mã phòng 6 ký tự
            </label>
            <input
              id="chess-room-code"
              className="uno-input mapp-mono"
              value={code}
              maxLength={6}
              autoComplete="off"
              spellCheck={false}
              placeholder="VD: C8V2QX"
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            />
            <button type="submit" className="mapp-btn mapp-btn-ghost" disabled={busy !== null}>
              {busy === "code" ? "Đang vào…" : "Vào bàn"}
            </button>
          </form>

          <button
            type="button"
            className="mapp-btn mapp-btn-ghost uno-create-toggle"
            aria-expanded={showCreate}
            onClick={() => setShowCreate((v) => !v)}
          >
            <Plus size={16} aria-hidden="true" /> {showCreate ? "Ẩn cấu hình" : "Tạo Phòng PvP Mới"}
          </button>

          {showCreate ? (
            <form onSubmit={createRoom} className="uno-create-form">
              <fieldset className="uno-seg">
                <legend>Đồng hồ mỗi bên</legend>
                <div className="uno-seg-row">
                  {([180, 300, 600] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={timeControlSec === t}
                      onClick={() => setTimeControlSec(t)}
                    >
                      {TIME_LABEL[t]}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="uno-seg">
                <legend>Mức cược mỗi kỳ thủ</legend>
                <div className="uno-seg-row">
                  {WAGERS.map((w) => (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={(inDebt ? 0 : wager) === w}
                      disabled={inDebt && w > 0}
                      onClick={() => setWager(w)}
                    >
                      {wagerLabel(w)}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="uno-check">
                <input
                  type="checkbox"
                  checked={autoFillBot}
                  onChange={(e) => setAutoFillBot(e.target.checked)}
                />
                Cho phép lấp Bot AI nếu bấm bắt đầu khi chưa có đối thủ
              </label>
              {autoFillBot ? (
                <fieldset className="uno-seg">
                  <legend>Độ khó Bot dự phòng</legend>
                  <div className="uno-seg-row">
                    {(["easy", "normal", "hard"] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={botDifficulty === d}
                        onClick={() => setBotDifficulty(d)}
                      >
                        {DIFF_LABEL[d]}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ) : null}

              <fieldset className="uno-seg">
                <legend>Chế độ phòng</legend>
                <div className="uno-seg-row">
                  <button type="button" aria-pressed={!isPrivate} onClick={() => setIsPrivate(false)}>
                    Công khai
                  </button>
                  <button type="button" aria-pressed={isPrivate} onClick={() => setIsPrivate(true)}>
                    Phòng kín
                  </button>
                </div>
              </fieldset>

              <button type="submit" className="mapp-btn mapp-btn-ghost uno-cta" disabled={busy !== null}>
                <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>{busy === "create" ? "Đang tạo…" : "Tạo bàn Cờ Vua"}</span>
              </button>
            </form>
          ) : null}
        </SpotlightGlassCard>
      </div>

      <section className="uno-open-rooms" aria-labelledby="chess-open-title">
        <div className="uno-row-between">
          <h2 id="chess-open-title" className="uno-h2">
            <Sparkles size={18} aria-hidden="true" /> Bàn Cờ Đang Mở
            <span className="badge badge-aurora">{list?.openCount ?? 0}</span>
          </h2>
          <button type="button" className="mapp-btn mapp-btn-ghost" onClick={() => void refresh()}>
            <RefreshCw size={14} aria-hidden="true" /> Làm mới
          </button>
        </div>

        {!list ? (
          <p className="muted">Đang tải danh sách bàn cờ…</p>
        ) : list.rooms.length === 0 ? (
          <p className="muted">Chưa có bàn Cờ Vua công khai nào. Hãy tạo bàn đầu tiên!</p>
        ) : (
          <ul className="uno-room-grid">
            {list.rooms.map((r) => {
              const full = r.seatedCount >= 2;
              const locked = inDebt && r.wager > 0;
              return (
                <li key={r.roomId} className="uno-room-card">
                  <div className="uno-row-between">
                    <strong className="mapp-mono">{r.roomId}</strong>
                    <span className={`badge ${r.status === "waiting" ? "badge-good" : "badge-warn"}`}>
                      {r.status === "waiting" ? "Đang chờ" : "Đang đấu"}
                    </span>
                  </div>
                  <div className="uno-room-meta">
                    <span>
                      <Crown size={12} strokeWidth={1.5} aria-hidden="true" /> {r.hostName}
                    </span>
                    <span>
                      <Users size={12} strokeWidth={1.5} aria-hidden="true" /> {r.seatedCount}/2
                    </span>
                    <span>
                      <Clock size={12} strokeWidth={1.5} aria-hidden="true" /> {r.timeControlSec / 60} phút
                    </span>
                    <span className={r.wager > 0 ? "uno-wager" : undefined}>{wagerLabel(r.wager)}</span>
                  </div>
                  <div className="uno-room-actions">
                    {r.status === "waiting" && !full ? (
                      <button
                        type="button"
                        className="mapp-btn mapp-btn-ghost"
                        disabled={busy !== null || locked}
                        onClick={() => void joinRoom(r.roomId)}
                      >
                        {locked ? (
                          <>
                            <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
                            <span>Khóa nợ</span>
                          </>
                        ) : (
                          "Vào đấu"
                        )}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="mapp-btn mapp-btn-ghost"
                      disabled={busy !== null}
                      onClick={() => void joinRoom(r.roomId, true)}
                    >
                      <Eye size={14} strokeWidth={1.5} aria-hidden="true" />
                      <span>Xem</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
