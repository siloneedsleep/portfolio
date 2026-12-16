"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Ban,
  Bot,
  Calendar,
  Coins,
  Database,
  Gift,
  Headphones,
  LayoutDashboard,
  type LucideIcon,
  MessageSquareText,
  Plus,
  Search,
  Settings2,
  Shield,
  ShieldCheck,
  Trash2,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { RedeemCodeView } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import { Automation } from "./automation";
import { AdminTetEventsTab } from "./admin-tet-events";
import { BotBanPanel } from "./bot-ban-panel";
import { Community } from "./community";
import { ConfigEditor } from "./config-editor";
import { Economy } from "./economy";
import { PulseSnapshot } from "./pulse";
import { RbacPanel } from "./rbac-panel";
import { SettingsPanel } from "./settings";
import {
  Badge,
  Empty,
  formatNumber,
  formatTime,
  label,
  Loading,
  Notice,
  obj,
  rows,
  useData,
} from "./ui";

type AdminTab =
  | "overview"
  | "config"
  | "setbal"
  | "giftcodes"
  | "tet-events"
  | "bans"
  | "community"
  | "automation"
  | "rbac"
  | "settings";

export function AdminHub({
  initialGuildId,
  isOwnerEquivalent,
  roleTier = "OWNER_BOT",
}: {
  initialGuildId: string;
  isOwnerEquivalent: boolean;
  roleTier?: "OWNER_BOT" | "OWNER_SERVER" | "BOT_ADMIN" | "EVENT_MANAGER" | "TESTER" | "MEMBER";
}) {
  const isEventManagerOnly = roleTier === "EVENT_MANAGER";
  const canViewBotAdminTabs = isOwnerEquivalent || roleTier === "BOT_ADMIN";
  const prefersReduced = useReducedMotion();
  const guildsReq = useData("guilds");
  const guilds = Array.isArray(guildsReq.data.guilds)
    ? guildsReq.data.guilds.map(String)
    : initialGuildId
      ? [initialGuildId]
      : [];
  const [guild, setGuild] = useState(initialGuildId);
  const activeGuild = guilds.includes(guild) ? guild : guilds[0] || initialGuildId;

  const [tab, setTab] = useState<AdminTab>(isEventManagerOnly ? "giftcodes" : "overview");
  const [configGroup, setConfigGroup] = useState("server");

  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(!isEventManagerOnly);
  const [overviewError, setOverviewError] = useState("");
  const pulse = useData(
    canViewBotAdminTabs && activeGuild ? `pulse?guild=${encodeURIComponent(activeGuild)}` : null,
  );

  const loadOverview = useCallback(async () => {
    if (!canViewBotAdminTabs) return;
    setOverviewLoading(true);
    setOverviewError("");
    try {
      const res = await fetch(
        `/moonys/api/admin/overview?guild=${encodeURIComponent(activeGuild)}`,
        { cache: "no-store" },
      );
      const data = (await res.json()) as Record<string, unknown>;
      if (!res.ok) {
        setOverviewError(String(data.error || "Không thể tải tổng quan quản trị."));
        return;
      }
      setOverview(data);
    } catch {
      setOverviewError("Mất kết nối máy chủ khi tải tổng quan.");
    } finally {
      setOverviewLoading(false);
    }
  }, [activeGuild, canViewBotAdminTabs]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const [targetUserId, setTargetUserId] = useState("");
  const [balMode, setBalMode] = useState<"set" | "add" | "remove" | "infinite">("set");
  const [balAmount, setBalAmount] = useState("0");
  const [balReason, setBalReason] = useState("Điều chỉnh từ Moonys Admin Hub");
  const [balBusy, setBalBusy] = useState(false);
  const [balNotice, setBalNotice] = useState<{ text: string; error?: boolean } | null>(null);

  async function submitSetBal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBalBusy(true);
    setBalNotice(null);
    try {
      const parsedAmt = balMode === "infinite" ? 0 : Number(balAmount);
      if (balMode !== "infinite" && (!Number.isInteger(parsedAmt) || Number.isNaN(parsedAmt))) {
        setBalNotice({
          text: "Vui lòng nhập số nguyên MoonCoin hợp lệ (cho phép số âm để ghi nợ).",
          error: true,
        });
        return;
      }
      const res = await fetch("/moonys/api/admin/setbal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guild: activeGuild,
          userId: targetUserId.trim(),
          mode: balMode,
          amount: parsedAmt,
          reason: balReason.trim() || "Điều chỉnh từ Moonys Admin Hub",
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        result?: { formattedAfter: string; debt_cleared: boolean };
      };
      if (!res.ok || !payload.ok || !payload.result) {
        setBalNotice({ text: payload.error || "Không thể cập nhật số dư.", error: true });
        return;
      }
      setBalNotice({
        text: `Đã cập nhật ví ${targetUserId.trim()} → ${payload.result.formattedAfter}${payload.result.debt_cleared ? " (Đã xóa nợ)" : ""}`,
      });
      void loadOverview();
    } catch {
      setBalNotice({ text: "Lỗi kết nối khi cập nhật số dư.", error: true });
    } finally {
      setBalBusy(false);
    }
  }

  const [codes, setCodes] = useState<RedeemCodeView[]>([]);
  const [codesLoading, setCodesLoading] = useState(false);
  const [codeSearch, setCodeSearch] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newCoins, setNewCoins] = useState("1000");
  const [newXp, setNewXp] = useState("0");
  const [newSnow, setNewSnow] = useState("0");
  const [newMaxUses, setNewMaxUses] = useState("50");
  const [newExpiryHours, setNewExpiryHours] = useState("");
  const [newNote, setNewNote] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeNotice, setCodeNotice] = useState<{ text: string; error?: boolean } | null>(null);

  const loadCodes = useCallback(async () => {
    setCodesLoading(true);
    try {
      const res = await fetch(
        `/moonys/api/admin/giftcodes?guild=${encodeURIComponent(activeGuild)}`,
        { cache: "no-store" },
      );
      if (res.ok) {
        const data = (await res.json()) as { codes?: RedeemCodeView[] };
        setCodes(Array.isArray(data.codes) ? data.codes : []);
      }
    } finally {
      setCodesLoading(false);
    }
  }, [activeGuild]);

  useEffect(() => {
    if (tab === "giftcodes") {
      void loadCodes();
    }
  }, [tab, loadCodes]);

  async function handleCreateCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCodeBusy(true);
    setCodeNotice(null);
    try {
      const res = await fetch("/moonys/api/admin/giftcodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guild: activeGuild,
          code: newCode.trim().toUpperCase(),
          mooncoin: Number(newCoins || 0),
          xp: Number(newXp || 0),
          snowflakes: Number(newSnow || 0),
          maxUses: newMaxUses.trim() === "" ? 1 : Number(newMaxUses),
          expiresInHours: newExpiryHours.trim() ? Number(newExpiryHours) : undefined,
          note: newNote.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; code?: RedeemCodeView };
      if (!res.ok || !data.ok || !data.code) {
        setCodeNotice({ text: data.error || "Không thể tạo giftcode.", error: true });
        return;
      }
      const usesLabel =
        data.code.maxUses === 0
          ? "∞ Không giới hạn lượt"
          : `${data.code.maxUses.toLocaleString("vi-VN")} lượt`;
      setCodeNotice({
        text: `Đã tạo mã ${data.code.code} (${usesLabel}) — đồng bộ tức thì với /redeem.`,
      });
      setNewCode("");
      setNewNote("");
      await loadCodes();
      void loadOverview();
    } catch {
      setCodeNotice({ text: "Lỗi kết nối khi tạo giftcode.", error: true });
    } finally {
      setCodeBusy(false);
    }
  }

  async function handleDeactivateCode(codeToDelete: string) {
    setCodeBusy(true);
    setCodeNotice(null);
    try {
      const res = await fetch("/moonys/api/admin/giftcodes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guild: activeGuild, code: codeToDelete }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setCodeNotice({ text: data.error || "Không thể vô hiệu hóa mã.", error: true });
        return;
      }
      setCodeNotice({ text: `Đã vô hiệu hóa mã ${codeToDelete}.` });
      await loadCodes();
      void loadOverview();
    } finally {
      setCodeBusy(false);
    }
  }

  const allTabs: Array<{ key: AdminTab; label: string; icon: LucideIcon; visible: boolean }> = [
    { key: "overview", label: "Tổng quan", icon: LayoutDashboard, visible: canViewBotAdminTabs },
    { key: "config", label: "Cấu hình", icon: Settings2, visible: isOwnerEquivalent },
    { key: "setbal", label: "Ví & Nợ", icon: WalletCards, visible: canViewBotAdminTabs },
    { key: "giftcodes", label: "Giftcode", icon: Gift, visible: true },
    { key: "tet-events", label: "Sự kiện Tết", icon: Calendar, visible: true },
    { key: "bans", label: "Cấm Bot", icon: Ban, visible: canViewBotAdminTabs },
    { key: "community", label: "Cộng đồng", icon: UsersRound, visible: canViewBotAdminTabs },
    { key: "automation", label: "AutoResponder", icon: Bot, visible: canViewBotAdminTabs },
    { key: "rbac", label: "Phân quyền", icon: ShieldCheck, visible: isOwnerEquivalent },
    { key: "settings", label: "Tài khoản & Sao lưu", icon: Database, visible: isOwnerEquivalent },
  ];
  const tabs = allTabs.filter((item) => item.visible);

  const configSubtabs = [
    ["server", "Chung"],
    ["security", "Bảo mật & Raid"],
    ["greeter", "Chào mừng"],
    ["birthday", "Sinh nhật"],
    ["booster", "Booster"],
    ["leveling", "Cấp độ"],
    ["audit", "Nhật ký"],
    ["voice", "Voice tạm"],
  ] as const;

  const securityObj = obj(overview?.security);

  return (
    <div className="min-w-0 max-w-full overflow-x-hidden">
      <header className="mb-5 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 max-w-full">
          <span className="eyebrow">MOONYS CONTROL CONSOLE</span>
          <h1 className="break-words whitespace-normal" style={{ fontSize: "clamp(22px, 5vw, 28px)", margin: "6px 0 6px" }}>
            Trung tâm Quản trị
          </h1>
          <p className="muted break-words whitespace-normal" style={{ margin: 0 }}>
            Điều hành cấu hình máy chủ, ví MoonCoin, kho giftcode và cộng đồng theo thời gian thực.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:justify-end">
          <span className="mapp-sync-pill">
            <span className="mapp-sync-dot" aria-hidden="true" />
            <span>MongoDB Live Sync</span>
          </span>
          {guilds.length > 1 ? (
            <label className="guild-select">
              <span>SERVER</span>
              <select
                value={activeGuild}
                onChange={(e) => setGuild(e.target.value)}
                aria-label="Chọn máy chủ quản trị"
              >
                {guilds.map((gid) => (
                  <option key={gid} value={gid}>
                    Server · {gid}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </header>

      {/* Segmented Nocturne Admin Navigation */}
      <div className="mapp-segmented" role="tablist" aria-label="Phân hệ quản trị">
        {tabs.map((item) => {
          const selected = tab === item.key;
          const TabIcon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={selected}
              className="mapp-seg-btn"
              onClick={() => setTab(item.key)}
            >
              {selected ? (
                <motion.span
                  layoutId={prefersReduced ? undefined : "moonys-admin-tab"}
                  className="mapp-seg-pill"
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                />
              ) : null}
              <TabIcon size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "overview" ? (
        overviewLoading ? (
          <Loading />
        ) : overviewError ? (
          <Notice message={overviewError} error />
        ) : (
          <div>
            <section className="metrics">
              <SpotlightGlassCard as="article" className="metric-card">
                <div className="metric-head">
                  <span>Thành viên & Lưu thông</span>
                  <span className="metric-icon">
                    <WalletCards size={17} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </div>
                <p className="metric">
                  <AnimatedNumber value={Number(overview?.wallets ?? 0)} />
                </p>
                <p className="metric-detail">
                  Ví: {formatNumber(overview?.walletTotal)} MC · Bank:{" "}
                  {formatNumber(overview?.bankTotal)} MC
                </p>
              </SpotlightGlassCard>

              <SpotlightGlassCard
                as="article"
                variant={Number(overview?.indebtedUsers ?? 0) > 0 ? "crimson" : undefined}
                className="metric-card"
              >
                <div className="metric-head">
                  <span>Tài khoản đang nợ</span>
                  <span className="metric-icon" style={{ color: Number(overview?.indebtedUsers ?? 0) > 0 ? "#E58B94" : undefined }}>
                    <AlertCircle size={17} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </div>
                <p className="metric" style={{ color: Number(overview?.indebtedUsers ?? 0) > 0 ? "#E58B94" : undefined }}>
                  <AnimatedNumber value={Number(overview?.indebtedUsers ?? 0)} />
                </p>
                <p className="metric-detail">
                  Tổng dư nợ: {formatNumber(overview?.totalDebt)} MC ·{" "}
                  {formatNumber(overview?.activeGiftcodes)} Giftcode mở
                </p>
              </SpotlightGlassCard>

              <SpotlightGlassCard as="article" className="metric-card">
                <div className="metric-head">
                  <span>Cặp đôi & Ticket</span>
                  <span className="metric-icon">
                    <UsersRound size={17} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </div>
                <p className="metric">
                  <AnimatedNumber value={Number(overview?.couples ?? 0)} />
                </p>
                <p className="metric-detail">
                  <Headphones size={12} strokeWidth={1.5} style={{ verticalAlign: -2 }} />{" "}
                  {formatNumber(overview?.openTickets)} ticket đang mở /{" "}
                  {formatNumber(overview?.tickets)} tổng
                </p>
              </SpotlightGlassCard>

              <SpotlightGlassCard as="article" className="metric-card">
                <div className="metric-head">
                  <span>Confession</span>
                  <span className="metric-icon">
                    <MessageSquareText size={17} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </div>
                <p className="metric">
                  <AnimatedNumber value={Number(overview?.pendingConfessions ?? 0)} />
                </p>
                <p className="metric-detail">
                  Chờ duyệt · {formatNumber(overview?.approvedConfessions)} bài đã đăng
                </p>
              </SpotlightGlassCard>
            </section>

            <PulseSnapshot guild={activeGuild} {...pulse} />

            <div className="two-column">
              <SpotlightGlassCard>
                <div className="section-head">
                  <div>
                    <p className="eyebrow">LÁ CHẮN BẢO MẬT</p>
                    <h2>Trạng thái BotGuard</h2>
                  </div>
                  <Shield size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                </div>
                <div className="status-grid">
                  {[
                    ["Anti-Raid", securityObj.raid],
                    ["Anti-Nuke", securityObj.nuke],
                    ["Anti-Scam", securityObj.scam],
                    ["Cổng Xác Minh (/start)", securityObj.verify],
                    ["Chế Độ Panic", securityObj.panic],
                  ].map(([name, enabled]) => (
                    <div className="status-row" key={String(name)}>
                      <span>{String(name)}</span>
                      <Badge
                        tone={
                          name === "Chế Độ Panic"
                            ? enabled
                              ? "bad"
                              : "good"
                            : enabled
                              ? "good"
                              : "neutral"
                        }
                      >
                        {name === "Chế Độ Panic"
                          ? enabled
                            ? "Đang khóa khẩn"
                            : "Bình thường"
                          : enabled
                            ? "Đang bật"
                            : "Đang tắt"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </SpotlightGlassCard>

              <SpotlightGlassCard>
                <div className="section-head">
                  <div>
                    <p className="eyebrow">NHẬT KÝ QUẢN TRỊ</p>
                    <h2>Hoạt động gần đây</h2>
                  </div>
                </div>
                {rows(overview?.logs).length > 0 ? (
                  <div className="activity-list">
                    {rows(overview?.logs).map((entry, idx) => (
                      <div className="activity-item" key={label(entry._id, String(idx))}>
                        <span className="activity-dot" />
                        <div>
                          <strong>{label(entry.actor)}</strong> · {label(entry.action)}
                          {entry.target ? (
                            <>
                              {" "}
                              → <code>{label(entry.target)}</code>
                            </>
                          ) : null}
                          <small>{formatTime(entry.created_at)}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty>Chưa có bản ghi nhật ký quản trị.</Empty>
                )}
              </SpotlightGlassCard>
            </div>
          </div>
        )
      ) : null}

      {tab === "setbal" ? (
        <div style={{ display: "grid", gap: 18 }}>
          <SpotlightGlassCard>
            <span className="eyebrow">CÔNG CỤ VÍ &amp; NỢ (/SETBAL)</span>
            <h2 className="break-words whitespace-normal" style={{ fontSize: 18, margin: "6px 0 6px", lineHeight: 1.35 }}>
              Điều chỉnh Ví MoonCoin (Số dư hữu hạn, ∞ Vô Cực &amp; Ghi nợ âm)
            </h2>
            <p className="muted break-words whitespace-normal" style={{ margin: "0 0 18px", fontSize: 13 }}>
              Đồng bộ trực tiếp với lệnh <code>/setbal</code> trên Discord. Đặt số âm (ví dụ{" "}
              <code>-50000</code>) sẽ kích hoạt Khóa Nợ tự động cho tới khi thành viên cày đủ{" "}
              <code>&ge; 0</code>.
            </p>

            <form className="form-grid" onSubmit={submitSetBal}>
              <label>
                <span>Discord User ID thành viên</span>
                <input
                  type="text"
                  className="mapp-mono"
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  placeholder="914831312295165982"
                  required
                />
              </label>

              <label>
                <span>Chế độ thao tác</span>
                <select
                  value={balMode}
                  onChange={(e) =>
                    setBalMode(e.target.value as "set" | "add" | "remove" | "infinite")
                  }
                >
                  <option value="set">Đặt chính xác (= cho phép âm nợ)</option>
                  <option value="add">Cộng thêm (+ MoonCoin)</option>
                  <option value="remove">Trừ đi (- có thể xuống âm nợ)</option>
                  {isOwnerEquivalent ? (
                    <option value="infinite">∞ Đặt Vô Cực (chỉ Owner)</option>
                  ) : null}
                </select>
              </label>

              {balMode !== "infinite" ? (
                <label>
                  <span>Số lượng MoonCoin</span>
                  <input
                    type="number"
                    className="mapp-mono"
                    value={balAmount}
                    onChange={(e) => setBalAmount(e.target.value)}
                    required
                  />
                </label>
              ) : null}

              <label className={balMode === "infinite" ? "wide" : undefined}>
                <span>Lý do ghi sổ kiểm toán</span>
                <input
                  type="text"
                  value={balReason}
                  onChange={(e) => setBalReason(e.target.value)}
                  maxLength={200}
                  required
                />
              </label>

              <div className="wide" style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="submit" className="mapp-btn mapp-cta-btn" disabled={balBusy}>
                  <Coins size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>{balBusy ? "Đang cập nhật..." : "Áp dụng thay đổi số dư"}</span>
                </button>
              </div>
            </form>

            {balNotice ? (
              <p
                className={balNotice.error ? "error" : "success"}
                role="status"
                style={{ marginTop: 14, marginBottom: 0 }}
              >
                {balNotice.text}
              </p>
            ) : null}
          </SpotlightGlassCard>

          {activeGuild ? <Economy guild={activeGuild} /> : null}
        </div>
      ) : null}

      {tab === "giftcodes" ? (
        <div style={{ display: "grid", gap: 18 }}>
          <SpotlightGlassCard>
            <span className="eyebrow">PHÁT HÀNH GIFTCODE MỚI</span>
            <h2 style={{ fontSize: 19, margin: "6px 0 6px" }}>
              Trình Quản Lý Kho Giftcode (Đồng bộ <code>/admin addcode</code>)
            </h2>
            <p className="muted" style={{ margin: "0 0 18px", fontSize: 13 }}>
              Mã tạo tại đây có hiệu lực tức thì trên cả <code>/moonys/redeem</code> lẫn lệnh{" "}
              <code>/redeem</code> trong Discord.
            </p>

            <form className="form-grid" onSubmit={handleCreateCode}>
              <label>
                <span>Mã Giftcode (3–32 ký tự)</span>
                <input
                  type="text"
                  className="mapp-mono"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="MOONYS2027"
                  maxLength={32}
                  required
                />
              </label>

              <label>
                <span>Tổng lượt nhập tối đa (0 = ∞ Không giới hạn)</span>
                <input
                  type="number"
                  className="mapp-mono"
                  min={0}
                  step={1}
                  value={newMaxUses}
                  onChange={(e) => setNewMaxUses(e.target.value)}
                  placeholder="0 = Không giới hạn, hoặc nhập số lượt >= 1"
                  required
                />
              </label>

              <label>
                <span>Thưởng MoonCoin (&ge; 0)</span>
                <input
                  type="number"
                  className="mapp-mono"
                  min={0}
                  value={newCoins}
                  onChange={(e) => setNewCoins(e.target.value)}
                  required
                />
              </label>

              <label>
                <span>Thưởng EXP (&ge; 0)</span>
                <input
                  type="number"
                  className="mapp-mono"
                  min={0}
                  value={newXp}
                  onChange={(e) => setNewXp(e.target.value)}
                  required
                />
              </label>

              <label>
                <span>Thưởng Bông Tuyết (&ge; 0)</span>
                <input
                  type="number"
                  className="mapp-mono"
                  min={0}
                  value={newSnow}
                  onChange={(e) => setNewSnow(e.target.value)}
                  required
                />
              </label>

              <label>
                <span>Thời hạn (giờ — bỏ trống = vĩnh viễn)</span>
                <input
                  type="number"
                  className="mapp-mono"
                  min={0}
                  step="0.5"
                  value={newExpiryHours}
                  onChange={(e) => setNewExpiryHours(e.target.value)}
                  placeholder="Vĩnh viễn"
                />
              </label>

              <label className="wide">
                <span>Ghi chú / Tên sự kiện (hiển thị khi thành viên nhập mã)</span>
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Quà mừng giao diện Tím – Xanh Ánh Trăng"
                  maxLength={200}
                />
              </label>

              <div className="wide" style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="submit" className="mapp-btn mapp-cta-btn" disabled={codeBusy}>
                  <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>{codeBusy ? "Đang phát hành..." : "Phát hành Giftcode"}</span>
                </button>
              </div>
            </form>

            {codeNotice ? (
              <p
                className={codeNotice.error ? "error" : "success"}
                role="status"
                style={{ marginTop: 14, marginBottom: 0 }}
              >
                {codeNotice.text}
              </p>
            ) : null}
          </SpotlightGlassCard>

          <SpotlightGlassCard>
            <div className="section-head flex-wrap gap-3">
              <div>
                <p className="eyebrow">DANH SÁCH ĐANG HOẠT ĐỘNG</p>
                <h2>Giftcode trên máy chủ ({codes.length})</h2>
              </div>
              <div className="relative flex w-full items-center sm:w-64">
                <Search
                  size={13.5}
                  strokeWidth={1.6}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 text-zinc-500"
                />
                <input
                  type="text"
                  value={codeSearch}
                  onChange={(e) => setCodeSearch(e.target.value)}
                  placeholder="Lọc mã code hoặc ghi chú..."
                  aria-label="Lọc danh sách giftcode"
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] py-1.5 pl-8 pr-7 text-xs text-[#EDEDEF] placeholder:text-zinc-500 focus:border-[#B8A9FF]/45 focus:outline-none"
                />
                {codeSearch ? (
                  <button
                    type="button"
                    onClick={() => setCodeSearch("")}
                    aria-label="Xóa tìm kiếm"
                    className="absolute right-2 text-zinc-400 hover:text-white"
                  >
                    <X size={13} strokeWidth={1.6} />
                  </button>
                ) : null}
              </div>
            </div>

            {codesLoading ? (
              <Loading />
            ) : codes.length === 0 ? (
              <Empty>Hiện chưa có mã giftcode nào đang mở.</Empty>
            ) : (
              <div className="table-wrap max-h-[520px] overflow-auto rounded-xl border border-white/[0.07]">
                <table>
                  <thead>
                    <tr>
                      <th>Mã Code</th>
                      <th>Phần thưởng</th>
                      <th className="text-right">Lượt dùng</th>
                      <th>Hạn dùng</th>
                      <th>Ghi chú</th>
                      <th className="text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {codes
                      .filter((item) => {
                        const q = codeSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          item.code.toLowerCase().includes(q) ||
                          (item.note || "").toLowerCase().includes(q)
                        );
                      })
                      .map((item) => (
                      <tr key={item.code}>
                        <td>
                          <code>{item.code}</code>
                        </td>
                        <td className="tabular-nums">
                          {[
                            item.mooncoin > 0
                              ? `${item.mooncoin.toLocaleString("vi-VN")} MC`
                              : null,
                            item.xp > 0 ? `${item.xp.toLocaleString("vi-VN")} EXP` : null,
                            item.snowflakes > 0
                              ? `${item.snowflakes.toLocaleString("vi-VN")} Tuyết`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </td>
                        <td className="mapp-mono text-right tabular-nums">
                          {item.maxUses === 0 ? (
                            <>
                              {item.usedCount.toLocaleString("vi-VN")} / ∞ Không giới hạn
                            </>
                          ) : (
                            <>
                              {item.usedCount.toLocaleString("vi-VN")} /{" "}
                              {item.maxUses.toLocaleString("vi-VN")} (còn{" "}
                              {(
                                item.remainingUses ?? Math.max(0, item.maxUses - item.usedCount)
                              ).toLocaleString("vi-VN")}
                              )
                            </>
                          )}
                        </td>
                        <td className="tabular-nums">
                          {item.expiresAt
                            ? new Date(item.expiresAt * 1000).toLocaleString("vi-VN")
                            : "Vĩnh viễn"}
                        </td>
                        <td className="preview-cell">{item.note || "—"}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="mapp-btn mapp-btn-crimson"
                            disabled={codeBusy}
                            onClick={() => handleDeactivateCode(item.code)}
                            style={{ minBlockSize: 32, padding: "5px 10px", fontSize: 12 }}
                          >
                            <Trash2 size={13} strokeWidth={1.6} aria-hidden="true" />
                            <span>Vô hiệu hóa</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SpotlightGlassCard>
        </div>
      ) : null}

      {tab === "config" ? (
        <div>
          <div className="tabs" role="tablist" aria-label="Nhóm cấu hình máy chủ">
            {configSubtabs.map(([key, name]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={configGroup === key}
                className={configGroup === key ? "tab active" : "tab"}
                onClick={() => setConfigGroup(key)}
              >
                {name}
              </button>
            ))}
          </div>
          <ConfigEditor
            key={`${activeGuild}-${configGroup}`}
            guild={activeGuild}
            group={configGroup}
            owner={isOwnerEquivalent}
          />
        </div>
      ) : null}

      {tab === "community" ? (
        <Community guild={activeGuild} owner={isOwnerEquivalent} />
      ) : null}

      {tab === "bans" && canViewBotAdminTabs ? (
        <BotBanPanel guild={activeGuild} />
      ) : null}

      {tab === "automation" && canViewBotAdminTabs ? (
        <Automation guild={activeGuild} owner={isOwnerEquivalent} />
      ) : null}

      {tab === "rbac" && isOwnerEquivalent ? (
        <RbacPanel guild={activeGuild} />
      ) : null}

      {tab === "settings" && isOwnerEquivalent ? (
        <SettingsPanel guild={activeGuild} owner={isOwnerEquivalent} />
      ) : null}

      {tab === "tet-events" ? (
        <AdminTetEventsTab guild={activeGuild} />
      ) : null}
    </div>
  );
}
