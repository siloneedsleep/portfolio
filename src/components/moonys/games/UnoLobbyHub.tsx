"use client";

import {
  ArrowLeft,
  Bot,
  Crown,
  Eye,
  KeyRound,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { stripEmoji } from "@/components/nocturne";
import { useDiscordActivity, useDiscordPresence } from "@/components/moonys/discord-activity-provider";
import { VoiceChannelRoomsBanner } from "@/src/components/moonys/games/VoiceChannelRoomsBanner";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import { UnoCardBack, UnoCardFace } from "@/src/components/moonys/games/UnoCard";
import type { BotDifficulty, UnoFormat, UnoMode } from "@/src/lib/games/uno-engine";
import type { UnoRoomSummary } from "@/src/lib/games/uno-store";

const WAGERS = [0, 100, 500, 1_000, 5_000, 10_000, 25_000, 50_000] as const;
const SOLO_WAGERS = [0, 100, 500, 1_000, 5_000] as const;
const DIFF_LABEL: Record<BotDifficulty, string> = { easy: "Dễ", normal: "Thường", hard: "Khó" };
const SOLO_MULT: Record<BotDifficulty, string> = { easy: "x2", normal: "x2.5", hard: "x3" };

type ListResponse = {
  ok?: boolean;
  error?: string;
  openCount: number;
  myActiveRoomId: string | null;
  rooms: UnoRoomSummary[];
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

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string; disabled?: boolean }>;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="uno-seg" disabled={disabled}>
      <legend>{label}</legend>
      <div className="uno-seg-row">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={o.value === value}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function wagerLabel(w: number): string {
  return w === 0 ? "Giao hữu 0đ" : `${w.toLocaleString("vi-VN")} MC`;
}

export function UnoLobbyHub({
  inDebt,
  formattedWallet,
}: {
  inDebt: boolean;
  formattedWallet: string;
}) {
  const router = useRouter();
  const activity = useDiscordActivity();
  useDiscordPresence({
    details: "UNO Cổ Điển 1:1",
    state: "Đang tìm bàn đấu",
  });
  const [list, setList] = useState<ListResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [soloDiff, setSoloDiff] = useState<BotDifficulty>("normal");
  const [soloWager, setSoloWager] = useState<number>(0);

  const [showCreate, setShowCreate] = useState(false);
  const [mode, setMode] = useState<UnoMode>("classic");
  const [maxPlayers, setMaxPlayers] = useState<2 | 3 | 4>(4);
  const [format, setFormat] = useState<UnoFormat>("single");
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>("normal");
  const [autoFillBots, setAutoFillBots] = useState(true);
  const [wager, setWager] = useState<number>(0);
  const [isPrivate, setIsPrivate] = useState(false);

  const [code, setCode] = useState("");

  const refresh = useCallback(async () => {
    try {
      const q = activity.channelId ? `?channelId=${encodeURIComponent(activity.channelId)}` : "";
      const res = await fetch(`/moonys/api/games/uno/rooms${q}`, { cache: "no-store" });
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

  const goRoom = (roomId: string) => router.push(`/moonys/games/uno/${roomId}`);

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

  const quickSolo = () =>
    run("solo", async () => {
      const data = await postJson<{ room: { roomId: string } }>("/moonys/api/games/uno/rooms", {
        quickSolo: true,
        mode: "classic",
        maxPlayers: 4,
        format: "single",
        botDifficulty: soloDiff,
        wager: inDebt ? 0 : soloWager,
        isPrivate: true,
        autoFillBots: true,
      });
      goRoom(data.room.roomId);
    });

  const createRoom = (e: FormEvent) => {
    e.preventDefault();
    void run("create", async () => {
      const data = await postJson<{ room: { roomId: string } }>("/moonys/api/games/uno/rooms", {
        mode,
        maxPlayers: mode === "2v2" ? 4 : maxPlayers,
        format,
        botDifficulty,
        autoFillBots,
        wager: inDebt ? 0 : wager,
        isPrivate,
        discordChannelId: activity.channelId,
      });
      goRoom(data.room.roomId);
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
      await postJson(`/moonys/api/games/uno/${clean}/join`, {});
      goRoom(clean);
    });
  };

  const joinRoom = (roomId: string, asSpectator = false) =>
    run(`join-${roomId}`, async () => {
      await postJson(`/moonys/api/games/uno/${roomId}/join`, { asSpectator });
      goRoom(roomId);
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
            MOONYS UNO · CHUẨN GỐC 1:1
          </span>
          <h1 style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Layers size={24} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
            <span>UNO Cổ Điển</span>
          </h1>
          <p className="muted">
            Bộ 108 lá chuẩn Mattel · Thách +4 minh bạch · Hô / Bắt lỗi UNO · Chế độ 2v2 đồng đội.
          </p>
        </div>
        <div className="uno-hero-fan" aria-hidden="true">
          <UnoCardFace card={{ id: "h1", color: "red", value: "7" }} size="sm" />
          <UnoCardFace card={{ id: "h2", color: "blue", value: "reverse" }} size="sm" />
          <UnoCardFace card={{ id: "h3", color: "wild", value: "wild_draw4" }} size="sm" />
          <UnoCardFace card={{ id: "h4", color: "green", value: "skip" }} size="sm" />
          <UnoCardBack size="sm" />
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
            maxPlayers: r.maxPlayers,
            gameLabel: "UNO Cổ Điển",
            gameIcon: "uno",
            joinHref: `/moonys/games/uno/${r.roomId}`,
            joinApi: `/moonys/api/games/uno/${r.roomId}/join`,
          }))}
      />

      {list?.myActiveRoomId ? (
        <SpotlightGlassCard style={{ marginBottom: 16, padding: "14px 18px" }}>
          <div className="uno-row-between">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Target size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#B8A9FF" }} />
              <span>
                Bạn đang có bàn <strong className="mapp-mono">{list.myActiveRoomId}</strong> chưa kết thúc.
              </span>
            </span>
            <button
              type="button"
              className="mapp-btn mapp-btn-ghost"
              onClick={() => goRoom(list.myActiveRoomId as string)}
            >
              Quay lại bàn
            </button>
          </div>
        </SpotlightGlassCard>
      ) : null}

      <div className="uno-lobby-grid">
        <SpotlightGlassCard beam variant="flagship" as="section">
          <h2 className="uno-h2">
            <Bot size={18} aria-hidden="true" /> Chơi Ngay Với Bot AI (Solo)
          </h2>
          <p className="muted uno-small">
            Bạn + 3 Bot AI. Kèo Solo tối đa 5.000 MC, thắng nhận {SOLO_MULT[soloDiff]} tiền cược.
          </p>
          <Segmented
            label="Độ khó Bot"
            value={soloDiff}
            onChange={setSoloDiff}
            options={(["easy", "normal", "hard"] as const).map((d) => ({
              value: d,
              label: `${DIFF_LABEL[d]} (${SOLO_MULT[d]})`,
            }))}
          />
          <Segmented
            label="Mức cược"
            value={inDebt ? 0 : soloWager}
            onChange={setSoloWager}
            options={SOLO_WAGERS.map((w) => ({
              value: w,
              label: wagerLabel(w),
              disabled: inDebt && w > 0,
            }))}
          />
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
            onClick={() => void quickSolo()}
          >
            <Bot size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>{busy === "solo" ? "Đang chia bài…" : "Đấu với Bot AI"}</span>
          </button>
        </SpotlightGlassCard>

        <SpotlightGlassCard as="section">
          <h2 className="uno-h2">
            <KeyRound size={18} aria-hidden="true" /> Vào Bằng Mã Phòng
          </h2>
          <form onSubmit={joinByCode} className="uno-code-form">
            <label htmlFor="uno-room-code" className="sr-only">
              Mã phòng 6 ký tự
            </label>
            <input
              id="uno-room-code"
              className="uno-input mapp-mono"
              value={code}
              maxLength={6}
              autoComplete="off"
              spellCheck={false}
              placeholder="VD: K7M2QX"
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            />
            <button type="submit" className="mapp-btn mapp-btn-ghost" disabled={busy !== null}>
              {busy === "code" ? "Đang vào…" : "Vào phòng"}
            </button>
          </form>

          <button
            type="button"
            className="mapp-btn mapp-btn-ghost uno-create-toggle"
            aria-expanded={showCreate}
            onClick={() => setShowCreate((v) => !v)}
          >
            <Plus size={16} aria-hidden="true" /> {showCreate ? "Ẩn cấu hình" : "Tạo Phòng Mới"}
          </button>

          {showCreate ? (
            <form onSubmit={createRoom} className="uno-create-form">
              <Segmented
                label="Chế độ"
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  if (m === "2v2") setMaxPlayers(4);
                }}
                options={[
                  { value: "classic", label: "Cổ Điển" },
                  { value: "2v2", label: "2v2 Đồng Đội" },
                ]}
              />
              <Segmented
                label="Số người"
                value={mode === "2v2" ? 4 : maxPlayers}
                onChange={setMaxPlayers}
                disabled={mode === "2v2"}
                options={[
                  { value: 2, label: "2" },
                  { value: 3, label: "3" },
                  { value: 4, label: "4" },
                ]}
              />
              <Segmented
                label="Thể thức"
                value={format}
                onChange={setFormat}
                options={[
                  { value: "single", label: "1 Ván Nhanh" },
                  { value: "points500", label: "Đua 500 Điểm" },
                ]}
              />
              <label className="uno-check">
                <input
                  type="checkbox"
                  checked={autoFillBots}
                  onChange={(e) => setAutoFillBots(e.target.checked)}
                />
                Tự điền Bot AI vào ghế trống khi bắt đầu
              </label>
              {autoFillBots ? (
                <Segmented
                  label="Độ khó Bot"
                  value={botDifficulty}
                  onChange={setBotDifficulty}
                  options={(["easy", "normal", "hard"] as const).map((d) => ({
                    value: d,
                    label: DIFF_LABEL[d],
                  }))}
                />
              ) : null}
              <Segmented
                label="Mức cược mỗi người"
                value={inDebt ? 0 : wager}
                onChange={setWager}
                options={WAGERS.map((w) => ({
                  value: w,
                  label: wagerLabel(w),
                  disabled: inDebt && w > 0,
                }))}
              />
              <Segmented
                label="Hiển thị"
                value={isPrivate ? "private" : "public"}
                onChange={(v) => setIsPrivate(v === "private")}
                options={[
                  { value: "public", label: "Công khai" },
                  { value: "private", label: "Phòng kín" },
                ]}
              />
              <button type="submit" className="mapp-btn mapp-btn-ghost uno-cta" disabled={busy !== null}>
                <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>{busy === "create" ? "Đang tạo…" : "Tạo phòng mới"}</span>
              </button>
            </form>
          ) : null}
        </SpotlightGlassCard>
      </div>

      <section className="uno-open-rooms" aria-labelledby="uno-open-title">
        <div className="uno-row-between">
          <h2 id="uno-open-title" className="uno-h2">
            <Sparkles size={18} aria-hidden="true" /> Phòng Đang Mở
            <span className="badge badge-aurora">{list?.openCount ?? 0}</span>
          </h2>
          <button type="button" className="mapp-btn mapp-btn-ghost" onClick={() => void refresh()}>
            <RefreshCw size={14} aria-hidden="true" /> Làm mới
          </button>
        </div>
        {!list ? (
          <p className="muted">Đang tải danh sách phòng…</p>
        ) : list.rooms.length === 0 ? (
          <p className="muted">Chưa có phòng công khai nào. Hãy tạo phòng đầu tiên!</p>
        ) : (
          <ul className="uno-room-grid">
            {list.rooms.map((r) => {
              const full = r.seatedCount >= r.maxPlayers;
              const locked = inDebt && r.wager > 0;
              return (
                <li key={r.roomId} className="uno-room-card">
                  <div className="uno-row-between">
                    <strong className="mapp-mono">{r.roomId}</strong>
                    <span className={`badge ${r.status === "waiting" ? "badge-good" : "badge-warn"}`}>
                      {r.status === "waiting" ? "Đang chờ" : "Đang chơi"}
                    </span>
                  </div>
                  <div className="uno-room-meta">
                    <span>
                      <Crown size={12} strokeWidth={1.5} aria-hidden="true" /> {r.hostName}
                    </span>
                    <span>
                      <Users size={12} strokeWidth={1.5} aria-hidden="true" /> {r.seatedCount}/{r.maxPlayers}
                    </span>
                    <span>{r.mode === "2v2" ? "2v2" : "Cổ Điển"}</span>
                    <span>{r.format === "points500" ? "500 Điểm" : "1 Ván"}</span>
                    <span className={r.wager > 0 ? "uno-wager" : undefined}>{wagerLabel(r.wager)}</span>
                  </div>
                  <div className="uno-room-actions">
                    {r.status === "waiting" && !full ? (
                      <button
                        type="button"
                        className="mapp-btn mapp-btn-ghost"
                        disabled={busy !== null || locked}
                        title={locked ? "Đang âm ví — không thể vào phòng có cược" : undefined}
                        onClick={() => void joinRoom(r.roomId)}
                      >
                        {locked ? (
                          <>
                            <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
                            <span>Khóa nợ</span>
                          </>
                        ) : (
                          "Vào chơi"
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
