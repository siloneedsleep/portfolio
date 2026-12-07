"use client";

import {
  AlertCircle,
  Coins,
  Gift,
  Headphones,
  MessageSquareText,
  Plus,
  Shield,
  Trash2,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Automation } from "./automation";
import { Community } from "./community";
import { ConfigEditor } from "./config-editor";
import { Economy } from "./economy";
import { PulseSnapshot } from "./pulse";
import { SettingsPanel } from "./settings";
import { Badge, Empty, formatNumber, formatTime, label, Loading, Notice, obj, rows, useData } from "./ui";
import type { RedeemCodeView } from "@/src/lib/moonys-db";

type AdminTab =
  | "overview"
  | "setbal"
  | "giftcodes"
  | "config"
  | "community"
  | "automation"
  | "settings";

export function AdminHub({
  initialGuildId,
  isOwnerEquivalent,
}: {
  initialGuildId: string;
  isOwnerEquivalent: boolean;
}) {
  const guildsReq = useData("guilds");
  const guilds = Array.isArray(guildsReq.data.guilds)
    ? guildsReq.data.guilds.map(String)
    : initialGuildId
      ? [initialGuildId]
      : [];
  const [guild, setGuild] = useState(initialGuildId);
  const activeGuild = guilds.includes(guild) ? guild : guilds[0] || initialGuildId;

  const [tab, setTab] = useState<AdminTab>("overview");
  const [configGroup, setConfigGroup] = useState("server");

  // Live Admin Overview KPIs
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  const pulse = useData(activeGuild ? `pulse?guild=${encodeURIComponent(activeGuild)}` : null);

  const loadOverview = useCallback(async () => {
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
  }, [activeGuild]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // Set Balance Form State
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
        setBalNotice({ text: "Vui lòng nhập số nguyên MoonCoin hợp lệ (cho phép số âm để ghi nợ).", error: true });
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
        text: `✅ Đã cập nhật ví ${targetUserId.trim()} → ${payload.result.formattedAfter}${payload.result.debt_cleared ? " (🎉 Đã xóa nợ!)" : ""}`,
      });
      void loadOverview();
    } catch {
      setBalNotice({ text: "Lỗi kết nối khi cập nhật số dư.", error: true });
    } finally {
      setBalBusy(false);
    }
  }

  // Giftcode Manager State
  const [codes, setCodes] = useState<RedeemCodeView[]>([]);
  const [codesLoading, setCodesLoading] = useState(false);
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
          maxUses: Number(newMaxUses || 1),
          expiresInHours: newExpiryHours.trim() ? Number(newExpiryHours) : undefined,
          note: newNote.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; code?: RedeemCodeView };
      if (!res.ok || !data.ok || !data.code) {
        setCodeNotice({ text: data.error || "Không thể tạo giftcode.", error: true });
        return;
      }
      setCodeNotice({
        text: `🎟️ Đã tạo mã ${data.code.code} (${data.code.maxUses} lượt) — đồng bộ tức thì với /redeem!`,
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
      setCodeNotice({ text: `🗑️ Đã vô hiệu hóa mã ${codeToDelete}.` });
      await loadCodes();
      void loadOverview();
    } finally {
      setCodeBusy(false);
    }
  }

  const tabs: Array<{ key: AdminTab; label: string }> = [
    { key: "overview", label: "📊 Tổng Quan KPI" },
    { key: "setbal", label: "💰 Setbal (Vô Cực / Âm Nợ)" },
    { key: "giftcodes", label: "🎟️ Quản Lý Giftcode" },
    { key: "config", label: "⚙️ Cấu Hình Server" },
    { key: "community", label: "🎫 Ticket & Confession" },
    { key: "automation", label: "🤖 AutoResponder & Role" },
    { key: "settings", label: "🔐 Tài Khoản & Sao Lưu" },
  ];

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
    <div>
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <div>
          <span className="eyebrow">MOONYS CONTROL CENTER</span>
          <h1 style={{ fontSize: 28, margin: "6px 0 6px" }}>🛡️ Trang Quản Trị</h1>
          <p className="muted" style={{ margin: 0 }}>
            Quản lý kinh tế, nợ/vô cực, giftcode, cấu hình máy chủ, ticket và confession.
          </p>
        </div>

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
      </header>

      <div className="tabs" role="tablist" aria-label="Phân hệ quản trị">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={tab === item.key ? "tab active" : "tab"}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "overview" ? (
        overviewLoading ? (
          <Loading />
        ) : overviewError ? (
          <Notice message={overviewError} error />
        ) : (
          <div>
            <section className="metrics">
              <article className="mapp-glass-card metric-card">
                <div className="metric-head">
                  <span>Thành viên & Lưu thông</span>
                  <span className="metric-icon">
                    <WalletCards size={17} aria-hidden="true" />
                  </span>
                </div>
                <p className="metric">{formatNumber(overview?.wallets)}</p>
                <p className="metric-detail">
                  Ví: {formatNumber(overview?.walletTotal)} MC · Bank:{" "}
                  {formatNumber(overview?.bankTotal)} MC
                </p>
              </article>

              <article className="mapp-glass-card metric-card">
                <div className="metric-head">
                  <span>Tài khoản đang nợ</span>
                  <span className="metric-icon" style={{ color: "#ff8f85" }}>
                    <AlertCircle size={17} aria-hidden="true" />
                  </span>
                </div>
                <p className="metric" style={{ color: "#ff9b9b" }}>
                  {formatNumber(overview?.indebtedUsers)}
                </p>
                <p className="metric-detail">
                  Tổng dư nợ: {formatNumber(overview?.totalDebt)} MC ·{" "}
                  {formatNumber(overview?.activeGiftcodes)} Giftcode mở
                </p>
              </article>

              <article className="mapp-glass-card metric-card">
                <div className="metric-head">
                  <span>Cặp đôi & Ticket</span>
                  <span className="metric-icon">
                    <UsersRound size={17} aria-hidden="true" />
                  </span>
                </div>
                <p className="metric">{formatNumber(overview?.couples)}</p>
                <p className="metric-detail">
                  <Headphones size={12} style={{ verticalAlign: -2 }} />{" "}
                  {formatNumber(overview?.openTickets)} ticket đang mở /{" "}
                  {formatNumber(overview?.tickets)} tổng
                </p>
              </article>

              <article className="mapp-glass-card metric-card">
                <div className="metric-head">
                  <span>Confession</span>
                  <span className="metric-icon">
                    <MessageSquareText size={17} aria-hidden="true" />
                  </span>
                </div>
                <p className="metric">{formatNumber(overview?.pendingConfessions)}</p>
                <p className="metric-detail">
                  Chờ duyệt · {formatNumber(overview?.approvedConfessions)} bài đã đăng
                </p>
              </article>
            </section>

            <PulseSnapshot guild={activeGuild} {...pulse} />

            <div className="two-column">
              <section className="mapp-glass-card">
                <div className="section-head">
                  <div>
                    <p className="eyebrow">LÁ CHẮN BẢO MẬT</p>
                    <h2>Trạng thái BotGuard</h2>
                  </div>
                  <Shield size={18} aria-hidden="true" style={{ color: "#C8B6FF" }} />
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
              </section>

              <section className="mapp-glass-card">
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
                          {entry.target ? <> → <code>{label(entry.target)}</code></> : null}
                          <small>{formatTime(entry.created_at)}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty>Chưa có bản ghi nhật ký quản trị.</Empty>
                )}
              </section>
            </div>
          </div>
        )
      ) : null}

      {tab === "setbal" ? (
        <div style={{ display: "grid", gap: 18 }}>
          <section className="mapp-glass-card">
            <span className="eyebrow">CÔNG CỤ SETBAL NÂNG CAO</span>
            <h2 style={{ fontSize: 19, margin: "6px 0 6px" }}>
              Điều chỉnh Ví MoonCoin (Hỗ trợ Số dư hữu hạn, ∞ Vô Cực & Ghi nợ âm)
            </h2>
            <p className="muted" style={{ margin: "0 0 18px", fontSize: 13 }}>
              Đồng bộ trực tiếp với lệnh <code>/setbal</code> trên Discord. Đặt số âm (ví dụ{" "}
              <code>-5000</code>) sẽ kích hoạt chế độ Khóa Nợ tự động cho đến khi thành viên cày đủ{" "}
              <code>&ge; 0</code>.
            </p>

            <form className="form-grid" onSubmit={submitSetBal}>
              <label>
                <span>Discord User ID thành viên</span>
                <input
                  type="text"
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  placeholder="Ví dụ: 914831312295165982"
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
                  <option value="infinite">∞ Đặt Vô Cực (infinite_balance)</option>
                </select>
              </label>

              {balMode !== "infinite" ? (
                <label>
                  <span>Số lượng MoonCoin</span>
                  <input
                    type="number"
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
                <button type="submit" className="mapp-btn mapp-btn-lav" disabled={balBusy}>
                  <Coins size={16} aria-hidden="true" />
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
          </section>

          {activeGuild ? <Economy guild={activeGuild} /> : null}
        </div>
      ) : null}

      {tab === "giftcodes" ? (
        <div style={{ display: "grid", gap: 18 }}>
          <section className="mapp-glass-card">
            <span className="eyebrow">TẠO MÃ THƯỞNG MỚI</span>
            <h2 style={{ fontSize: 19, margin: "6px 0 6px" }}>
              Trình Quản Lý Giftcode (Đồng bộ <code>/admin addcode</code>)
            </h2>
            <p className="muted" style={{ margin: "0 0 18px", fontSize: 13 }}>
              Mã tạo tại đây dùng được ngay trên cả trang <code>/moonys/redeem</code> lẫn lệnh{" "}
              <code>/redeem</code> trong Discord.
            </p>

            <form className="form-grid" onSubmit={handleCreateCode}>
              <label>
                <span>Mã Giftcode (3–32 ký tự)</span>
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="MOONYS2027"
                  maxLength={32}
                  required
                />
              </label>

              <label>
                <span>Tổng lượt nhập tối đa</span>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={newMaxUses}
                  onChange={(e) => setNewMaxUses(e.target.value)}
                  required
                />
              </label>

              <label>
                <span>Thưởng MoonCoin (&ge; 0)</span>
                <input
                  type="number"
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
                  min={0}
                  value={newXp}
                  onChange={(e) => setNewXp(e.target.value)}
                  required
                />
              </label>

              <label>
                <span>Thưởng Bông Tuyết ❄️ (&ge; 0)</span>
                <input
                  type="number"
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
                  placeholder="Quà mừng ra mắt Moonys Mini App"
                  maxLength={200}
                />
              </label>

              <div className="wide" style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="submit" className="mapp-btn mapp-btn-lav" disabled={codeBusy}>
                  <Plus size={16} aria-hidden="true" />
                  <span>{codeBusy ? "Đang tạo..." : "Phát hành Giftcode"}</span>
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
          </section>

          <section className="mapp-glass-card">
            <div className="section-head">
              <div>
                <p className="eyebrow">DANH SÁCH ĐANG HOẠT ĐỘNG</p>
                <h2>Giftcode trên máy chủ ({codes.length})</h2>
              </div>
              <Gift size={18} aria-hidden="true" style={{ color: "#C8B6FF" }} />
            </div>

            {codesLoading ? (
              <Loading />
            ) : codes.length === 0 ? (
              <Empty>Hiện chưa có mã giftcode nào đang mở.</Empty>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Mã Code</th>
                      <th>Phần thưởng</th>
                      <th>Lượt dùng</th>
                      <th>Hạn dùng</th>
                      <th>Ghi chú</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {codes.map((item) => (
                      <tr key={item.code}>
                        <td>
                          <code>{item.code}</code>
                        </td>
                        <td>
                          {[
                            item.mooncoin > 0
                              ? `🪙 ${item.mooncoin.toLocaleString("vi-VN")} MC`
                              : null,
                            item.xp > 0 ? `✨ ${item.xp.toLocaleString("vi-VN")} EXP` : null,
                            item.snowflakes > 0
                              ? `❄️ ${item.snowflakes.toLocaleString("vi-VN")}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </td>
                        <td>
                          {item.usedCount.toLocaleString("vi-VN")} /{" "}
                          {item.maxUses.toLocaleString("vi-VN")} (còn{" "}
                          {item.remainingUses.toLocaleString("vi-VN")})
                        </td>
                        <td>
                          {item.expiresAt
                            ? new Date(item.expiresAt * 1000).toLocaleString("vi-VN")
                            : "Vĩnh viễn"}
                        </td>
                        <td className="preview-cell">{item.note || "—"}</td>
                        <td>
                          <button
                            type="button"
                            className="text-button danger-text"
                            disabled={codeBusy}
                            onClick={() => handleDeactivateCode(item.code)}
                            style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                          >
                            <Trash2 size={13} aria-hidden="true" />
                            <span>Vô hiệu hóa</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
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

      {tab === "automation" ? (
        <Automation guild={activeGuild} owner={isOwnerEquivalent} />
      ) : null}

      {tab === "settings" ? (
        <SettingsPanel guild={activeGuild} owner={isOwnerEquivalent} />
      ) : null}
    </div>
  );
}
