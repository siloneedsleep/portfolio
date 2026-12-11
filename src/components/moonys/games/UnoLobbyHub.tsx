"use client";

import {
  ArrowLeft,
  BookOpen,
  Bot,
  Coins,
  Crown,
  Eye,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Swords,
  Target,
  Users,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { stripEmoji } from "@/components/nocturne";
import {
  useDiscordActivity,
  useDiscordPresence,
} from "@/components/moonys/discord-activity-provider";
import { UnoCardBack, UnoCardFace } from "@/src/components/moonys/games/UnoCard";
import { UnoLogoEmblem } from "@/src/components/moonys/games/UnoLogoEmblem";
import { VoiceChannelRoomsBanner } from "@/src/components/moonys/games/VoiceChannelRoomsBanner";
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

function UnoRulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="uno-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="uno-rules-title"
    >
      <div className="uno-modal uno-rules-modal">
        <div className="uno-wheel-head" style={{ width: "100%" }}>
          <h2 id="uno-rules-title" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <BookOpen size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FFD400" }} />
            <span>Luật Chơi UNO Cổ Điển</span>
          </h2>
          <button
            type="button"
            className="uno-icon-btn"
            onClick={onClose}
            aria-label="Đóng luật chơi"
          >
            <X size={15} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <ul className="uno-rules-list">
          <li>
            <strong>Bộ bài 108 lá chuẩn Mattel:</strong> Đánh lá trùng màu hoặc trùng số/ký hiệu với lá trên cùng của chồng bài bỏ.
          </li>
          <li>
            <strong>Không cộng dồn +2 / +4:</strong> Khi bị đánh +2 hoặc +4, bạn rút bài và mất lượt ngay (trừ khi Thách +4).
          </li>
          <li>
            <strong>Thách +4 minh bạch:</strong> Nếu nghi người đánh Đổi Màu +4 vẫn còn lá cùng màu trước đó trên tay, hãy bấm Thách +4. Đúng: họ rút 4 lá; Sai: bạn rút 6 lá.
          </li>
          <li>
            <strong>Hô UNO &amp; Bắt lỗi:</strong> Khi chuẩn bị đánh xuống còn 1 lá cuối, bấm nút <strong>UNO!</strong> trước khi hạ bài. Nếu quên, đối thủ bấm <strong>Bắt lỗi UNO!</strong> để phạt +2 lá.
          </li>
          <li>
            <strong>Chế độ 2v2 Đồng Đội:</strong> Hai bạn ngồi đối diện, nhìn thấy bài của nhau và cộng điểm chung khi một người hết bài.
          </li>
        </ul>

        <button
          type="button"
          className="uno-arcade-btn is-gold"
          onClick={onClose}
          style={{ width: "100%", justifyContent: "center" }}
        >
          Đã hiểu, vào bàn ngay
        </button>
      </div>
    </div>
  );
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
  const [showRules, setShowRules] = useState(false);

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

  const quick1v1 = () =>
    run("quick-1v1", async () => {
      const data = await postJson<{ room: { roomId: string } }>("/moonys/api/games/uno/rooms", {
        quickSolo: false,
        mode: "classic",
        maxPlayers: 2,
        format: "single",
        botDifficulty: "normal",
        wager: 0,
        isPrivate: false,
        autoFillBots: false,
        discordChannelId: activity.channelId,
      });
      goRoom(data.room.roomId);
    });

  const quick2v2 = () =>
    run("quick-2v2", async () => {
      const data = await postJson<{ room: { roomId: string } }>("/moonys/api/games/uno/rooms", {
        quickSolo: false,
        mode: "2v2",
        maxPlayers: 4,
        format: "single",
        botDifficulty: "normal",
        wager: 0,
        isPrivate: false,
        autoFillBots: true,
        discordChannelId: activity.channelId,
      });
      goRoom(data.room.roomId);
    });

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
    <>
      <div className="uno-crimson-backdrop" aria-hidden="true" />
      <div className="uno-lobby">
        <div className="uno-topbar">
          <Link href="/moonys/games" className="uno-back-link inline-flex items-center gap-1.5">
            <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Kho Trò Chơi</span>
          </Link>

          <div className="uno-topbar-right">
            <span className="uno-wallet-pill">
              <Coins size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FFD400" }} />
              <span className="mapp-mono">{stripEmoji(formattedWallet)}</span>
              {inDebt ? (
                <span className="uno-debt-chip" title="Đang âm ví — chỉ mở giao hữu 0đ">
                  Nợ
                </span>
              ) : null}
            </span>
            <button
              type="button"
              className="uno-rules-btn"
              onClick={() => setShowRules(true)}
            >
              <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Luật Chơi</span>
            </button>
          </div>
        </div>

        <header className="uno-lobby-hero">
          <div className="uno-hero-copy">
            <div className="uno-hero-brand">
              <UnoLogoEmblem size="lg" />
              <div>
                <span className="uno-eyebrow">MOONYS TABLETOP EDITION</span>
                <h1>Sảnh Đấu UNO Cổ Điển</h1>
              </div>
            </div>
            <p className="uno-hero-sub">
              Bộ 108 lá chuẩn Mattel · Thách +4 minh bạch · Hô &amp; Bắt lỗi UNO · Chế độ 1:1 &amp; 2v2 nhìn bài đồng đội.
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
          <div className="uno-rejoin-banner">
            <span className="inline-flex items-center gap-2">
              <Target size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FFD400" }} />
              <span>
                Bạn đang có bàn <strong className="mapp-mono">{list.myActiveRoomId}</strong> chưa kết thúc.
              </span>
            </span>
            <button
              type="button"
              className="uno-arcade-btn is-gold"
              onClick={() => goRoom(list.myActiveRoomId as string)}
            >
              Quay lại bàn
            </button>
          </div>
        ) : null}

        <section className="uno-arcade-grid" aria-label="Chế độ chơi UNO">
          <article className="uno-arcade-card is-red">
            <div className="uno-arcade-card-head">
              <span className="uno-arcade-badge">1:1 · Giao hữu</span>
              <Swords size={18} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h2>Chơi Nhanh / Đấu 1:1</h2>
            <p>Mở nhanh bàn solo 2 ghế công khai, chia sẻ mã mời bạn bè vào so bài trực tiếp.</p>
            <button
              type="button"
              className="uno-arcade-btn is-white"
              disabled={busy !== null}
              onClick={() => void quick1v1()}
            >
              <Zap size={15} strokeWidth={2} aria-hidden="true" />
              <span>{busy === "quick-1v1" ? "Đang mở bàn…" : "Tạo bàn 1:1 ngay"}</span>
            </button>
          </article>

          <article className="uno-arcade-card is-blue">
            <div className="uno-arcade-card-head">
              <span className="uno-arcade-badge">4 Ghế · Đồng đội</span>
              <Users size={18} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h2>Đấu Đội 2v2</h2>
            <p>Ngồi chéo cánh, nhìn trực tiếp bài đồng đội và phối hợp chốt thắng cả đội.</p>
            <button
              type="button"
              className="uno-arcade-btn is-white"
              disabled={busy !== null}
              onClick={() => void quick2v2()}
            >
              <Users size={15} strokeWidth={2} aria-hidden="true" />
              <span>{busy === "quick-2v2" ? "Đang mở bàn…" : "Tạo bàn 2v2"}</span>
            </button>
          </article>

          <article className="uno-arcade-card is-green">
            <div className="uno-arcade-card-head">
              <span className="uno-arcade-badge">Solo AI · Tối đa {SOLO_MULT[soloDiff]}</span>
              <Bot size={18} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h2>Luyện Tập Với Bot AI</h2>
            <p>Đấu ngay cùng 3 Bot AI thông minh. Thắng nhận {SOLO_MULT[soloDiff]} tiền cược.</p>

            <div className="uno-arcade-inline-opts">
              <Segmented
                label="Độ khó"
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
                  label: w === 0 ? "0đ" : `${w >= 1000 ? `${w / 1000}k` : w}`,
                  disabled: inDebt && w > 0,
                }))}
              />
            </div>

            {inDebt ? (
              <p className="uno-debt-note" style={{ color: "#FFF3BF" }}>
                <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>Đang âm ví — chỉ mở 0đ</span>
              </p>
            ) : null}

            <button
              type="button"
              className="uno-arcade-btn is-white"
              disabled={busy !== null}
              onClick={() => void quickSolo()}
            >
              <Bot size={15} strokeWidth={2} aria-hidden="true" />
              <span>{busy === "solo" ? "Đang chia bài…" : "Đấu với Bot AI"}</span>
            </button>
          </article>

          <article className="uno-arcade-card is-gold">
            <div className="uno-arcade-card-head">
              <span className="uno-arcade-badge is-dark">Cược MoonCoin</span>
              <SlidersHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h2>Tạo Bàn Cược MoonCoin</h2>
            <p>Tùy chỉnh 2–4 người, thể thức 1 Ván hoặc 500 Điểm, mức cược tới 50.000 MC.</p>

            <button
              type="button"
              className="uno-arcade-btn is-dark"
              aria-expanded={showCreate}
              onClick={() => setShowCreate((v) => !v)}
            >
              <Plus size={15} strokeWidth={2} aria-hidden="true" />
              <span>{showCreate ? "Đóng cấu hình bàn" : "Cấu hình bàn cược"}</span>
            </button>
          </article>
        </section>

        {showCreate ? (
          <section className="uno-config-panel" aria-label="Cấu hình bàn cược MoonCoin">
            <div className="uno-row-between">
              <h2 className="uno-h2">
                <SlidersHorizontal size={17} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FFD400" }} />
                <span>Thiết lập bàn đấu tùy chỉnh</span>
              </h2>
              <button
                type="button"
                className="uno-icon-btn"
                onClick={() => setShowCreate(false)}
                aria-label="Đóng thiết lập"
              >
                <X size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={createRoom} className="uno-create-form">
              <div className="uno-create-grid">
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
                    { value: 2, label: "2 người" },
                    { value: 3, label: "3 người" },
                    { value: 4, label: "4 người" },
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
                <Segmented
                  label="Hiển thị"
                  value={isPrivate ? "private" : "public"}
                  onChange={(v) => setIsPrivate(v === "private")}
                  options={[
                    { value: "public", label: "Công khai" },
                    { value: "private", label: "Phòng kín" },
                  ]}
                />
              </div>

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

              <button type="submit" className="uno-arcade-btn is-gold uno-cta" disabled={busy !== null}>
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                <span>{busy === "create" ? "Đang tạo bàn…" : "Mở Bàn Cược Ngay"}</span>
              </button>
            </form>
          </section>
        ) : null}

        <section className="uno-code-bar" aria-label="Vào nhanh bằng mã phòng">
          <div className="uno-code-bar-label">
            <KeyRound size={16} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FFD400" }} />
            <span>Có mã phòng từ bạn bè?</span>
          </div>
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
            <button type="submit" className="uno-arcade-btn is-white" disabled={busy !== null}>
              {busy === "code" ? "Đang vào…" : "Vào Bàn"}
            </button>
          </form>
        </section>

        <section className="uno-open-rooms" aria-labelledby="uno-open-title">
          <div className="uno-row-between">
            <h2 id="uno-open-title" className="uno-h2">
              <span>Phòng Đang Mở</span>
              <span className="uno-count-pill mapp-mono">{list?.openCount ?? 0}</span>
            </h2>
            <button type="button" className="uno-rules-btn" onClick={() => void refresh()}>
              <RefreshCw size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Làm mới</span>
            </button>
          </div>
          {!list ? (
            <p className="uno-muted-crimson">Đang tải danh sách phòng…</p>
          ) : list.rooms.length === 0 ? (
            <div className="uno-empty-rooms">
              <p>Hiện chưa có phòng công khai nào. Chọn một chế độ phía trên để mở bàn đầu tiên.</p>
            </div>
          ) : (
            <ul className="uno-room-grid">
              {list.rooms.map((r) => {
                const full = r.seatedCount >= r.maxPlayers;
                const locked = inDebt && r.wager > 0;
                const initial = (r.hostName || "M").trim().slice(0, 1).toUpperCase();
                return (
                  <li key={r.roomId} className="uno-room-card">
                    <div className="uno-row-between">
                      <div className="uno-room-host">
                        <span className="uno-host-avatar" aria-hidden="true">
                          {initial}
                        </span>
                        <div>
                          <strong className="uno-host-name">{r.hostName}</strong>
                          <span className="uno-room-id mapp-mono">#{r.roomId}</span>
                        </div>
                      </div>
                      <span className={`uno-status-pill ${r.status === "waiting" ? "is-waiting" : "is-playing"}`}>
                        {r.status === "waiting" ? "Đang chờ" : "Đang đấu"}
                      </span>
                    </div>

                    <div className="uno-room-meta">
                      <span className="uno-mode-tag">
                        {r.mode === "2v2" ? "2v2" : r.maxPlayers === 2 ? "1:1" : `${r.maxPlayers}P`}
                      </span>
                      <span className="uno-meta-chip">
                        <Users size={12} strokeWidth={1.5} aria-hidden="true" />
                        <span className="mapp-mono">{r.seatedCount}/{r.maxPlayers}</span>
                      </span>
                      <span className="uno-meta-chip">
                        <Crown size={12} strokeWidth={1.5} aria-hidden="true" />
                        <span>{r.format === "points500" ? "500đ" : "1 Ván"}</span>
                      </span>
                      <span className={`uno-meta-chip ${r.wager > 0 ? "is-wager" : ""}`}>
                        <Coins size={12} strokeWidth={1.5} aria-hidden="true" />
                        <span>{wagerLabel(r.wager)}</span>
                      </span>
                    </div>

                    <div className="uno-room-actions">
                      {r.status === "waiting" && !full ? (
                        <button
                          type="button"
                          className="uno-arcade-btn is-gold"
                          disabled={busy !== null || locked}
                          title={locked ? "Đang âm ví — không thể vào phòng có cược" : undefined}
                          onClick={() => void joinRoom(r.roomId)}
                          style={{ flex: 1, justifyContent: "center" }}
                        >
                          {locked ? (
                            <>
                              <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
                              <span>Khóa nợ</span>
                            </>
                          ) : (
                            <span>Vào Bàn</span>
                          )}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="uno-rules-btn"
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

      {showRules ? <UnoRulesModal onClose={() => setShowRules(false)} /> : null}
    </>
  );
}
