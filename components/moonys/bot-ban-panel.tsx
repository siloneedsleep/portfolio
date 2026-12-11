"use client";

import {
  Ban,
  Clock,
  Coins,
  Gavel,
  Search,
  ShieldAlert,
  Unlock,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { BotBanScope, HydratedBotBanEntry } from "@/src/lib/bot-ban";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import { formatBanCountdownVi } from "./bot-ban-banner";

type CachedMemberOption = {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
};

const DURATION_PRESETS: ReadonlyArray<{ label: string; value: string }> = [
  { label: "1 Giờ", value: "1h" },
  { label: "6 Giờ", value: "6h" },
  { label: "24 Giờ", value: "24h" },
  { label: "3 Ngày", value: "3d" },
  { label: "7 Ngày", value: "7d" },
  { label: "30 Ngày", value: "30d" },
  { label: "Vĩnh viễn", value: "perm" },
];

export function BotBanPanel({ guild }: { guild: string }) {
  const [bans, setBans] = useState<HydratedBotBanEntry[]>([]);
  const [recentMembers, setRecentMembers] = useState<CachedMemberOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const [targetUserId, setTargetUserId] = useState("");
  const [selectedMember, setSelectedMember] = useState<CachedMemberOption | null>(null);
  const [scope, setScope] = useState<BotBanScope>("full");
  const [durationPreset, setDurationPreset] = useState<string>("24h");
  const [customDuration, setCustomDuration] = useState<string>("");
  const [reason, setReason] = useState<string>("Vi phạm quy định sử dụng Moonys BOT");

  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState<CachedMemberOption[]>([]);
  const [searching, setSearching] = useState(false);

  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadBans = useCallback(async () => {
    if (!guild) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/moonys/api/admin/bans?guild=${encodeURIComponent(guild)}`,
        { cache: "no-store" },
      );
      const data = (await res.json()) as {
        bans?: HydratedBotBanEntry[];
        recentMembers?: CachedMemberOption[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Không thể tải danh sách tài khoản bị cấm bot.");
        return;
      }
      setBans(Array.isArray(data.bans) ? data.bans : []);
      setRecentMembers(Array.isArray(data.recentMembers) ? data.recentMembers : []);
    } catch {
      setError("Mất kết nối máy chủ khi tải danh sách cấm bot.");
    } finally {
      setLoading(false);
    }
  }, [guild]);

  useEffect(() => {
    void loadBans();
  }, [loadBans]);

  useEffect(() => {
    const q = memberQuery.trim();
    if (!q) {
      setMemberResults([]);
      return;
    }
    let cancelled = false;
    const handle = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/moonys/api/admin/bans?guild=${encodeURIComponent(guild)}&q=${encodeURIComponent(q)}`,
          { cache: "no-store" },
        );
        const body = (await res.json()) as { members?: CachedMemberOption[] };
        if (!cancelled && res.ok && Array.isArray(body.members)) {
          setMemberResults(body.members);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [guild, memberQuery]);

  async function handleBanSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedTarget = targetUserId.trim();
    if (!cleanedTarget) {
      setNotice({ text: "Vui lòng nhập hoặc chọn Discord User ID cần cấm.", error: true });
      return;
    }
    const effectiveDuration =
      customDuration.trim() !== "" ? customDuration.trim() : durationPreset;

    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/moonys/api/admin/bans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guild,
          userId: cleanedTarget,
          scope,
          duration: effectiveDuration,
          reason: reason.trim() || "Vi phạm quy định sử dụng Moonys BOT",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        ban?: HydratedBotBanEntry;
      };
      if (!res.ok || !data.ok || !data.ban) {
        setNotice({ text: data.error || "Không thể áp dụng lệnh cấm bot.", error: true });
        return;
      }

      const scopeText =
        data.ban.scope === "economy" ? "Chỉ Ban Economy" : "Ban Full Bot & Web";
      setNotice({
        text: `Đã áp dụng ${scopeText} đối với ${data.ban.displayName} (${data.ban.userId}) — đồng bộ tức thì với /banbot.`,
      });
      setTargetUserId("");
      setSelectedMember(null);
      setMemberQuery("");
      await loadBans();
    } catch {
      setNotice({ text: "Lỗi kết nối khi thực hiện lệnh cấm bot.", error: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleUnban(entry: HydratedBotBanEntry) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(
        `/moonys/api/admin/bans/${encodeURIComponent(entry.userId)}?guild=${encodeURIComponent(guild)}`,
        { method: "DELETE" },
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ text: data.error || "Không thể gỡ lệnh cấm bot.", error: true });
        return;
      }
      setNotice({
        text: `Đã gỡ lệnh cấm cho ${entry.displayName} (${entry.userId}) — mở khóa tức thì trên Discord và Web.`,
      });
      await loadBans();
    } catch {
      setNotice({ text: "Lỗi kết nối khi gỡ lệnh cấm bot.", error: true });
    } finally {
      setBusy(false);
    }
  }

  const candidateList = memberQuery.trim() ? memberResults : recentMembers;

  return (
    <div style={{ display: "grid", gap: 18 }}>
      {/* Ban User Form Card */}
      <SpotlightGlassCard>
        <div className="section-head">
          <div>
            <span className="eyebrow">MOONYS GUARD · ĐỒNG BỘ /BANBOT &amp; /UNBANBOT</span>
            <h2 style={{ fontSize: 19, margin: "6px 0 4px" }}>
              Quản lý lệnh cấm Bot &amp; Mini App
            </h2>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Áp dụng lệnh khóa <strong>Chỉ Economy</strong> hoặc{" "}
              <strong>Ban Full Bot &amp; Web</strong> có thời hạn, tự động gỡ khóa trên cả Discord và Web.
            </p>
          </div>
          <Gavel size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: "#E58B94" }} />
        </div>

        {/* Quick Autocomplete Member Search */}
        <div
          style={{
            marginTop: 14,
            marginBottom: 16,
            padding: 14,
            borderRadius: 12,
            background: "rgba(255, 255, 255, 0.025)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderTop: "1px solid rgba(255, 255, 255, 0.16)",
          }}
        >
          <label style={{ display: "block" }}>
            <span style={{ fontSize: 12, color: "#8A8F98", fontWeight: 600 }}>
              <Search size={13} strokeWidth={1.5} style={{ verticalAlign: -2, marginRight: 5 }} />
              Tìm nhanh thành viên trong máy chủ (tên hiển thị, username hoặc Discord ID)
            </span>
            <input
              type="text"
              value={memberQuery}
              onChange={(e) => setMemberQuery(e.target.value)}
              placeholder="Gõ tên thành viên để chọn nhanh..."
              style={{ marginTop: 6 }}
            />
          </label>

          {searching ? (
            <p className="muted" style={{ fontSize: 12, margin: "8px 0 0" }}>
              Đang tìm kiếm trong bộ nhớ thành viên Discord...
            </p>
          ) : candidateList.length > 0 ? (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginTop: 10,
              }}
            >
              {candidateList.slice(0, 8).map((m) => {
                const isPicked = targetUserId.trim() === m.userId;
                return (
                  <button
                    key={m.userId}
                    type="button"
                    onClick={() => {
                      setTargetUserId(m.userId);
                      setSelectedMember(m);
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "6px 10px",
                      borderRadius: 999,
                      cursor: "pointer",
                      background: isPicked
                        ? "rgba(229, 83, 75, 0.18)"
                        : "rgba(255, 255, 255, 0.03)",
                      border: isPicked
                        ? "1px solid rgba(229, 83, 75, 0.55)"
                        : "1px solid rgba(255, 255, 255, 0.08)",
                      color: "#EDEDEF",
                      fontSize: 12,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.avatarUrl}
                      alt=""
                      width={20}
                      height={20}
                      style={{ borderRadius: "50%" }}
                    />
                    <span style={{ fontWeight: 600 }}>{m.displayName}</span>
                    <span className="mapp-mono" style={{ color: "#8A8F98", fontSize: 11 }}>
                      #{m.userId.slice(-4)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <form className="form-grid" onSubmit={handleBanSubmit}>
          <label className="wide">
            <span>Discord User ID đối tượng cần cấm</span>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <input
                type="text"
                className="mapp-mono"
                value={targetUserId}
                onChange={(e) => {
                  setTargetUserId(e.target.value);
                  if (selectedMember && e.target.value.trim() !== selectedMember.userId) {
                    setSelectedMember(null);
                  }
                }}
                placeholder="Nhập Discord User ID (17–19 chữ số)"
                required
                style={{ flex: 1, minWidth: 220 }}
              />
              {selectedMember ? (
                <span className="badge badge-aurora" style={{ padding: "8px 12px" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selectedMember.avatarUrl}
                    alt=""
                    width={18}
                    height={18}
                    style={{ borderRadius: "50%" }}
                  />
                  <span>
                    {selectedMember.displayName} (@{selectedMember.username})
                  </span>
                </span>
              ) : null}
            </div>
          </label>

          {/* Scope Selector Pills */}
          <div className="wide">
            <span
              style={{
                display: "block",
                fontSize: 12.5,
                fontWeight: 600,
                color: "#8A8F98",
                marginBottom: 8,
              }}
            >
              Phạm vi lệnh cấm (Scope)
            </span>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 10 }}>
              <button
                type="button"
                onClick={() => setScope("economy")}
                style={{
                  textAlign: "left",
                  padding: "12px 14px",
                  borderRadius: 12,
                  cursor: "pointer",
                  background:
                    scope === "economy"
                      ? "rgba(245, 158, 11, 0.1)"
                      : "#0E1017",
                  border:
                    scope === "economy"
                      ? "1px solid rgba(245, 158, 11, 0.48)"
                      : "1px solid rgba(255, 255, 255, 0.08)",
                  borderTop:
                    scope === "economy"
                      ? "1px solid rgba(251, 191, 36, 0.65)"
                      : "1px solid rgba(255, 255, 255, 0.16)",
                  color: "#EDEDEF",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 14 }}>
                  <Coins size={16} strokeWidth={1.5} style={{ color: "#EAB308" }} />
                  <span>Chỉ Ban Economy</span>
                </div>
                <div style={{ fontSize: 12, color: "#8A8F98", marginTop: 4 }}>
                  Khóa toàn bộ Economy, Cờ bạc, Kết hôn, Vay nợ, Giftcode và Cược MoonCoin. Vẫn mở tiện ích và Giao hữu 0đ.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScope("full")}
                style={{
                  textAlign: "left",
                  padding: "12px 14px",
                  borderRadius: 12,
                  cursor: "pointer",
                  background:
                    scope === "full"
                      ? "rgba(229, 83, 75, 0.14)"
                      : "#0E1017",
                  border:
                    scope === "full"
                      ? "1px solid rgba(229, 83, 75, 0.55)"
                      : "1px solid rgba(255, 255, 255, 0.08)",
                  borderTop:
                    scope === "full"
                      ? "1px solid rgba(229, 139, 148, 0.72)"
                      : "1px solid rgba(255, 255, 255, 0.16)",
                  color: "#EDEDEF",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 14 }}>
                  <Ban size={16} strokeWidth={1.5} style={{ color: "#E58B94" }} />
                  <span>Ban Full Bot &amp; Web</span>
                </div>
                <div style={{ fontSize: 12, color: "#8A8F98", marginTop: 4 }}>
                  Chặn toàn bộ lệnh Moonys BOT trên Discord và khóa khu vực Mini App lẫn Sảnh Game.
                </div>
              </button>
            </div>
          </div>

          {/* Timeout Preset Pills + Custom Duration */}
          <div className="wide">
            <span
              style={{
                display: "block",
                fontSize: 12.5,
                fontWeight: 600,
                color: "#8A8F98",
                marginBottom: 8,
              }}
            >
              Thời hạn cấm (tự động mở khóa ngay khi hết hạn)
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
              {DURATION_PRESETS.map((preset) => {
                const active = customDuration.trim() === "" && durationPreset === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => {
                      setDurationPreset(preset.value);
                      setCustomDuration("");
                    }}
                    style={{
                      padding: "7px 13px",
                      borderRadius: 999,
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: 12.5,
                      background: active
                        ? "rgba(229, 83, 75, 0.2)"
                        : "rgba(255, 255, 255, 0.03)",
                      border: active
                        ? "1px solid rgba(229, 83, 75, 0.55)"
                        : "1px solid rgba(255, 255, 255, 0.08)",
                      color: active ? "#EDEDEF" : "#8A8F98",
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              className="mapp-mono"
              value={customDuration}
              onChange={(e) => setCustomDuration(e.target.value)}
              placeholder="Hoặc nhập thời hạn tùy chỉnh (vd: 30m, 12h, 14d, perm)..."
            />
          </div>

          <label className="wide">
            <span>Lý do cấm (hiển thị cho thành viên trên Discord &amp; Web)</span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Vi phạm quy định sử dụng Moonys BOT"
              maxLength={300}
              required
            />
          </label>

          <div className="wide" style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="submit"
              className="mapp-btn mapp-btn-crimson"
              disabled={busy}
            >
              <Gavel size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>{busy ? "Đang xử lý..." : "Xác nhận Ban Bot"}</span>
            </button>
          </div>
        </form>

        {notice ? (
          <p
            className={notice.error ? "error" : "success"}
            role="status"
            style={{ marginTop: 14, marginBottom: 0 }}
          >
            {notice.text}
          </p>
        ) : null}
      </SpotlightGlassCard>

      {/* Active Banned Users Table */}
      <SpotlightGlassCard>
        <div className="section-head">
          <div>
            <span className="eyebrow">DANH SÁCH ĐANG BỊ HẠN CHẾ</span>
            <h2 style={{ fontSize: 19, margin: "6px 0 0" }}>
              Tài khoản đang bị Ban Bot ({bans.length})
            </h2>
          </div>
          <ShieldAlert size={19} strokeWidth={1.5} aria-hidden="true" style={{ color: "#E58B94" }} />
        </div>

        {loading ? (
          <div style={{ padding: "18px 0" }}>
            <div className="mapp-skeleton-line" style={{ width: "55%", height: 18 }} />
            <div className="mapp-skeleton-block" style={{ height: 96, marginTop: 12 }} />
          </div>
        ) : error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : bans.length === 0 ? (
          <p className="muted" style={{ margin: "12px 0 4px", fontSize: 13.5 }}>
            Hiện không có tài khoản nào bị cấm sử dụng Moonys BOT trong máy chủ.
          </p>
        ) : (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table>
              <thead>
                <tr>
                  <th>Thành viên</th>
                  <th>Phạm vi</th>
                  <th>Lý do</th>
                  <th>Người cấm</th>
                  <th>Thời hạn còn lại</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {bans.map((entry) => (
                  <tr key={entry.userId}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={entry.avatarUrl}
                          alt=""
                          width={32}
                          height={32}
                          style={{
                            borderRadius: "50%",
                            border: "1px solid rgba(255, 255, 255, 0.16)",
                            flexShrink: 0,
                          }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: "block", fontSize: 13.5 }}>
                            {entry.displayName}
                          </strong>
                          <code style={{ fontSize: 11, color: "#8A8F98" }}>{entry.userId}</code>
                        </div>
                      </div>
                    </td>
                    <td>
                      {entry.scope === "full" ? (
                        <span className="badge badge-bad" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                          <Ban size={12} strokeWidth={1.5} aria-hidden="true" />
                          <span>Ban Full</span>
                        </span>
                      ) : (
                        <span
                          className="badge badge-warn"
                          style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                        >
                          <Coins size={12} strokeWidth={1.5} aria-hidden="true" />
                          <span>Ban Economy</span>
                        </span>
                      )}
                    </td>
                    <td className="preview-cell">{entry.reason}</td>
                    <td>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={entry.bannedByAvatarUrl}
                          alt=""
                          width={22}
                          height={22}
                          style={{ borderRadius: "50%" }}
                        />
                        <span style={{ fontSize: 12.5 }}>{entry.bannedByName}</span>
                      </div>
                    </td>
                    <td>
                      <div className="mapp-mono" style={{ fontSize: 12.5, color: "#E58B94" }}>
                        <Clock size={12} strokeWidth={1.5} style={{ verticalAlign: -1, marginRight: 5 }} />
                        {formatBanCountdownVi(entry.expiresAt, nowSec)}
                      </div>
                      {entry.expiresAt ? (
                        <div style={{ fontSize: 11, color: "#8A8F98", marginTop: 2 }}>
                          {new Date(entry.expiresAt * 1000).toLocaleString("vi-VN")}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="mapp-btn mapp-btn-ghost"
                        disabled={busy}
                        onClick={() => handleUnban(entry)}
                        style={{ minBlockSize: 32, padding: "5px 10px", fontSize: 12 }}
                      >
                        <Unlock size={13} strokeWidth={1.5} aria-hidden="true" />
                        <span>Gỡ ban</span>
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
  );
}
