"use client";

import {
  ArrowLeft,
  Bot,
  CircleDot,
  Crown,
  Eye,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { stripEmoji } from "@/components/nocturne";
import { useDiscordActivity, useDiscordPresence } from "@/components/moonys/discord-activity-provider";
import { VoiceChannelRoomsBanner } from "@/src/components/moonys/games/VoiceChannelRoomsBanner";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import type { Connect4RoomSummary } from "@/src/lib/games/connect4-store";
import type { BotDifficulty } from "@/src/lib/games/uno-engine";

const WAGERS = [0, 100, 500, 1_000, 5_000, 10_000, 25_000, 50_000] as const;
const SOLO_WAGERS = [0, 100, 500, 1_000, 5_000] as const;
const DIFF_LABEL: Record<BotDifficulty, string> = { easy: "Dễ", normal: "Thường", hard: "Khó" };
const SOLO_MULT: Record<BotDifficulty, string> = { easy: "x2", normal: "x2.5", hard: "x3" };

type ListResponse = {
  openCount: number;
  myActiveRoomId: string | null;
  rooms: Connect4RoomSummary[];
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

export function Connect4LobbyHub({
  inDebt,
  formattedWallet,
}: {
  inDebt: boolean;
  formattedWallet: string;
}) {
  const router = useRouter();
  const activity = useDiscordActivity();
  useDiscordPresence({
    details: "Nối 4 (Connect 4)",
    state: "Đang ở sảnh Nối 4",
  });
  const [list, setList] = useState<ListResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [soloDiff, setSoloDiff] = useState<BotDifficulty>("normal");
  const [soloWager, setSoloWager] = useState<number>(0);

  const [showCreate, setShowCreate] = useState(false);
  const [wager, setWager] = useState<number>(0);
  const [autoFillBot, setAutoFillBot] = useState(false);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>("normal");
  const [isPrivate, setIsPrivate] = useState(false);
  const [code, setCode] = useState("");

  const refresh = useCallback(async () => {
    try {
      const q = activity.channelId ? `?channelId=${encodeURIComponent(activity.channelId)}` : "";
      const res = await fetch(`/moonys/api/games/connect4/rooms${q}`, { cache: "no-store" });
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
      const data = await postJson<{ room: { roomId: string } }>(
        "/moonys/api/games/connect4/rooms",
        {
          quickSolo: true,
          botDifficulty: soloDiff,
          wager: inDebt ? 0 : soloWager,
          isPrivate: true,
          autoFillBot: true,
        },
      );
      router.push(`/moonys/games/connect4/${data.room.roomId}`);
    });

  const createRoom = (e: FormEvent) => {
    e.preventDefault();
    void run("create", async () => {
      const data = await postJson<{ room: { roomId: string } }>(
        "/moonys/api/games/connect4/rooms",
        {
          wager: inDebt ? 0 : wager,
          autoFillBot,
          botDifficulty,
          isPrivate,
          discordChannelId: activity.channelId,
        },
      );
      router.push(`/moonys/games/connect4/${data.room.roomId}`);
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
      await postJson(`/moonys/api/games/connect4/${clean}/join`, {});
      router.push(`/moonys/games/connect4/${clean}`);
    });
  };

  const joinRoom = (roomId: string, asSpectator = false) =>
    run(`join-${roomId}`, async () => {
      await postJson(`/moonys/api/games/connect4/${roomId}/join`, { asSpectator });
      router.push(`/moonys/games/connect4/${roomId}`);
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
            MOONYS CONNECT 4 · KHUNG 7×6
          </span>
          <h1 style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <CircleDot size={24} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
            <span>Nối 4 (Connect 4)</span>
          </h1>
          <p className="muted">
            Thả quân chiến thuật trên khung 7 cột × 6 hàng, nối đủ 4 quân thẳng hàng ngang, dọc
            hoặc chéo để chiến thắng.
          </p>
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
            gameLabel: "Nối 4",
            gameIcon: "connect4",
            joinHref: `/moonys/games/connect4/${r.roomId}`,
            joinApi: `/moonys/api/games/connect4/${r.roomId}/join`,
          }))}
      />

      {list?.myActiveRoomId ? (
        <SpotlightGlassCard style={{ marginBottom: 16, padding: "14px 18px" }}>
          <div className="uno-row-between">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <CircleDot size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#B8A9FF" }} />
              <span>
                Bạn đang có ván Nối 4 <strong className="mapp-mono">{list.myActiveRoomId}</strong>{" "}
                chưa kết thúc.
              </span>
            </span>
            <button
              type="button"
              className="mapp-btn mapp-btn-ghost"
              onClick={() => router.push(`/moonys/games/connect4/${list.myActiveRoomId}`)}
            >
              Quay lại bàn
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
            Bạn cầm quân Đỏ thả trước. Kèo Solo tối đa 5.000 MC, thắng nhận {SOLO_MULT[soloDiff]}.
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
            <span>{busy === "solo" ? "Đang dựng bàn…" : "Vào đấu Nối 4 với Bot"}</span>
          </button>
        </SpotlightGlassCard>

        <SpotlightGlassCard as="section">
          <h2 className="uno-h2">
            <KeyRound size={18} aria-hidden="true" /> Thách Đấu Bạn Bè (PvP)
          </h2>
          <form onSubmit={joinByCode} className="uno-code-form">
            <label htmlFor="c4-room-code" className="sr-only">
              Mã phòng 6 ký tự
            </label>
            <input
              id="c4-room-code"
              className="uno-input mapp-mono"
              value={code}
              maxLength={6}
              autoComplete="off"
              spellCheck={false}
              placeholder="VD: N4V7KP"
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
            <Plus size={16} aria-hidden="true" /> {showCreate ? "Ẩn cấu hình" : "Tạo Phòng Nối 4 Mới"}
          </button>

          {showCreate ? (
            <form onSubmit={createRoom} className="uno-create-form">
              <fieldset className="uno-seg">
                <legend>Mức cược mỗi người</legend>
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
                Tự điền Bot AI nếu bấm bắt đầu khi chưa đủ người
              </label>
              {autoFillBot ? (
                <fieldset className="uno-seg">
                  <legend>Độ khó Bot</legend>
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
                <legend>Hiển thị</legend>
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
                <span>{busy === "create" ? "Đang tạo…" : "Tạo bàn Nối 4"}</span>
              </button>
            </form>
          ) : null}
        </SpotlightGlassCard>
      </div>

      <section className="uno-open-rooms" aria-labelledby="c4-open-title">
        <div className="uno-row-between">
          <h2 id="c4-open-title" className="uno-h2">
            <Sparkles size={18} aria-hidden="true" /> Bàn Nối 4 Đang Mở
            <span className="badge badge-aurora">{list?.openCount ?? 0}</span>
          </h2>
          <button type="button" className="mapp-btn mapp-btn-ghost" onClick={() => void refresh()}>
            <RefreshCw size={14} aria-hidden="true" /> Làm mới
          </button>
        </div>

        {!list ? (
          <p className="muted">Đang tải danh sách bàn…</p>
        ) : list.rooms.length === 0 ? (
          <p className="muted">Chưa có bàn Nối 4 công khai nào. Hãy tạo bàn đầu tiên!</p>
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
