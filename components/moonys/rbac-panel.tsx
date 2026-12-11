"use client";

import { Crown, Gift, Plus, Search, Shield, Trash2, UserCheck } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { RoleTierIcon } from "@/components/nocturne";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";

type RbacUserItem = {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
};

type RbacRoleItem = {
  roleId: string;
  name: string;
  colorHex: string;
  position: number;
};

type RbacPayload = {
  guildId: string;
  ownerBot: RbacUserItem;
  ownerServer: RbacUserItem | null;
  botAdmins: RbacUserItem[];
  staffRoles: RbacRoleItem[];
  eventManagerUsers: RbacUserItem[];
  eventManagerRoles: RbacRoleItem[];
  availableRoles: RbacRoleItem[];
  recentMembers: RbacUserItem[];
};

export function RbacPanel({ guild }: { guild: string }) {
  const [data, setData] = useState<RbacPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const [targetGroup, setTargetGroup] = useState<
    "bot_admin" | "event_manager_user" | "event_manager_role"
  >("bot_admin");
  const [targetInput, setTargetInput] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState("");

  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState<RbacUserItem[]>([]);
  const [searching, setSearching] = useState(false);

  const loadRbac = useCallback(async () => {
    if (!guild) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/moonys/api/admin/rbac?guild=${encodeURIComponent(guild)}`,
        { cache: "no-store" },
      );
      const body = (await res.json()) as RbacPayload & { error?: string };
      if (!res.ok) {
        setError(body.error || "Không thể tải danh sách phân quyền RBAC.");
        return;
      }
      setData(body);
      if (body.availableRoles.length > 0 && !selectedRoleId) {
        setSelectedRoleId(body.availableRoles[0].roleId);
      }
    } catch {
      setError("Lỗi kết nối khi tải danh sách phân quyền.");
    } finally {
      setLoading(false);
    }
  }, [guild, selectedRoleId]);

  useEffect(() => {
    void loadRbac();
  }, [loadRbac]);

  async function handleSearchMembers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = memberQuery.trim();
    if (!q) {
      setMemberResults(data?.recentMembers ?? []);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(
        `/moonys/api/admin/rbac?guild=${encodeURIComponent(guild)}&q=${encodeURIComponent(q)}`,
        { cache: "no-store" },
      );
      const body = (await res.json()) as { members?: RbacUserItem[] };
      if (res.ok && Array.isArray(body.members)) {
        setMemberResults(body.members);
      }
    } finally {
      setSearching(false);
    }
  }

  async function mutate(
    action: "add" | "remove",
    group: "bot_admin" | "event_manager_user" | "event_manager_role",
    targetId: string,
  ) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/moonys/api/admin/rbac", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guild,
          action,
          group,
          targetId: targetId.trim(),
        }),
      });
      const body = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !body.ok) {
        setNotice({ text: body.error || "Không thể cập nhật phân quyền.", error: true });
        return;
      }
      setNotice({
        text:
          action === "add"
            ? "Đã cấp quyền thành công — đồng bộ tức thì với Moonys BOT và Web Hub."
            : "Đã thu hồi quyền thành công.",
      });
      setTargetInput("");
      await loadRbac();
    } catch {
      setNotice({ text: "Lỗi kết nối khi cập nhật phân quyền.", error: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const resolvedId =
      targetGroup === "event_manager_role"
        ? (targetInput.trim() || selectedRoleId)
        : targetInput.trim();
    if (!resolvedId) return;
    await mutate("add", targetGroup, resolvedId);
  }

  if (loading && !data) {
    return (
      <SpotlightGlassCard>
        <div className="mapp-skeleton-line" style={{ width: "45%", height: 22 }} />
        <div className="mapp-skeleton-line" style={{ width: "80%", height: 14, marginTop: 12 }} />
        <div className="mapp-skeleton-block" style={{ height: 140, marginTop: 18 }} />
      </SpotlightGlassCard>
    );
  }

  if (error) {
    return (
      <SpotlightGlassCard>
        <p className="error" role="alert">
          {error}
        </p>
      </SpotlightGlassCard>
    );
  }

  const shownCandidates =
    memberResults.length > 0 ? memberResults : (data?.recentMembers ?? []);

  return (
    <div style={{ display: "grid", gap: 18 }}>
      {/* Tier 1: Supreme Owners */}
      <SpotlightGlassCard>
        <div className="section-head">
          <div>
            <span className="eyebrow">TẦNG 1 · QUYỀN TỐI CAO (SUPREME OWNERS)</span>
            <h2 style={{ fontSize: 19, margin: "6px 0 4px" }}>
              Owner BOT &amp; Owner Server
            </h2>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Sở hữu toàn quyền cấu hình máy chủ, cấp số dư Vô Cực (∞) và bổ nhiệm Admin hoặc Quản lý Sự kiện.
            </p>
          </div>
          <Crown size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: "#D4AF37" }} />
        </div>

        <div className="mapp-grid-2" style={{ marginTop: 14 }}>
          {data?.ownerBot ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "12px 14px",
                borderRadius: 12,
                background: "#0E1017",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderTop: "1px solid rgba(212, 175, 55, 0.35)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.ownerBot.avatarUrl}
                alt=""
                width={42}
                height={42}
                style={{ borderRadius: "50%", border: "1.5px solid rgba(212, 175, 55, 0.65)" }}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong style={{ display: "block", color: "#EDEDEF" }}>
                  {data.ownerBot.displayName}
                </strong>
                <span className="muted mapp-mono" style={{ fontSize: 11.5 }}>
                  @{data.ownerBot.username} · {data.ownerBot.userId}
                </span>
              </div>
              <span className="mapp-role-pill" data-tone="gold">
                <RoleTierIcon tier="OWNER_BOT" size={13} />
                <span>Owner BOT</span>
              </span>
            </div>
          ) : null}

          {data?.ownerServer ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "12px 14px",
                borderRadius: 12,
                background: "#0E1017",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderTop: "1px solid rgba(212, 175, 55, 0.3)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.ownerServer.avatarUrl}
                alt=""
                width={42}
                height={42}
                style={{ borderRadius: "50%", border: "1.5px solid rgba(212, 175, 55, 0.5)" }}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong style={{ display: "block", color: "#EDEDEF" }}>
                  {data.ownerServer.displayName}
                </strong>
                <span className="muted mapp-mono" style={{ fontSize: 11.5 }}>
                  @{data.ownerServer.username} · {data.ownerServer.userId}
                </span>
              </div>
              <span className="mapp-role-pill" data-tone="gold">
                <RoleTierIcon tier="OWNER_SERVER" size={13} />
                <span>Owner Server</span>
              </span>
            </div>
          ) : null}
        </div>
      </SpotlightGlassCard>

      {/* Grant Permission Form + Fast Member Search */}
      <SpotlightGlassCard>
        <span className="eyebrow">CẤP QUYỀN TRỰC TIẾP (LIVE MONGODB SYNC)</span>
        <h2 style={{ fontSize: 19, margin: "6px 0 6px" }}>
          Bổ nhiệm Admin BOT hoặc Quản lý Sự kiện
        </h2>
        <p className="muted" style={{ margin: "0 0 16px", fontSize: 13 }}>
          Thay đổi có hiệu lực tức thì trên Web Hub và các lệnh Discord trong{" "}
          <code>moonys-bot</code>.
        </p>

        <form className="form-grid" onSubmit={handleAddSubmit}>
          <label>
            <span>Nhóm quyền cần cấp</span>
            <select
              value={targetGroup}
              onChange={(e) =>
                setTargetGroup(
                  e.target.value as
                    | "bot_admin"
                    | "event_manager_user"
                    | "event_manager_role",
                )
              }
            >
              <option value="bot_admin">Admin BOT (Ví hữu hạn, Nợ, Giftcode, Cộng đồng)</option>
              <option value="event_manager_user">
                Quản lý Sự kiện — Theo Thành viên (Chỉ quản lý Giftcode)
              </option>
              <option value="event_manager_role">
                Quản lý Sự kiện — Theo Vai trò Discord (Role)
              </option>
            </select>
          </label>

          {targetGroup === "event_manager_role" && (data?.availableRoles.length ?? 0) > 0 ? (
            <label>
              <span>Chọn Vai Trò từ máy chủ Discord</span>
              <select
                value={selectedRoleId}
                onChange={(e) => {
                  setSelectedRoleId(e.target.value);
                  setTargetInput(e.target.value);
                }}
              >
                {data?.availableRoles.map((r) => (
                  <option key={r.roleId} value={r.roleId}>
                    @{r.name} ({r.roleId})
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className={targetGroup !== "event_manager_role" ? "wide" : undefined}>
            <span>
              {targetGroup === "event_manager_role"
                ? "Hoặc nhập trực tiếp Role ID"
                : "Discord User ID thành viên"}
            </span>
            <input
              type="text"
              className="mapp-mono"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder={
                targetGroup === "event_manager_role"
                  ? "Nhập Discord Role ID..."
                  : "Nhập Discord User ID hoặc chọn từ khung tìm kiếm bên dưới..."
              }
              required={
                targetGroup !== "event_manager_role" ||
                (data?.availableRoles.length ?? 0) === 0
              }
            />
          </label>

          <div className="wide" style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="submit" className="mapp-btn mapp-cta-btn" disabled={busy}>
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>{busy ? "Đang lưu..." : "Cấp quyền ngay"}</span>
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

        {targetGroup !== "event_manager_role" ? (
          <div
            style={{
              marginTop: 18,
              paddingTop: 16,
              borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <form
              onSubmit={handleSearchMembers}
              style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 }}
            >
              <input
                type="text"
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="Tìm nhanh thành viên theo tên hiển thị, @username hoặc ID..."
                aria-label="Tìm nhanh thành viên trong server"
                style={{ flex: "1 1 260px" }}
              />
              <button type="submit" className="mapp-btn mapp-btn-ghost" disabled={searching}>
                <Search size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>{searching ? "Đang tìm..." : "Tìm thành viên"}</span>
              </button>
            </form>

            {shownCandidates.length > 0 ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
                  gap: 8,
                }}
              >
                {shownCandidates.map((m) => (
                  <button
                    key={m.userId}
                    type="button"
                    onClick={() => setTargetInput(m.userId)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "8px 10px",
                      borderRadius: 12,
                      background:
                        targetInput === m.userId
                          ? "rgba(184, 169, 255, 0.14)"
                          : "#0E1017",
                      border:
                        targetInput === m.userId
                          ? "1px solid rgba(184, 169, 255, 0.55)"
                          : "1px solid rgba(255, 255, 255, 0.08)",
                      color: "#EDEDEF",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.avatarUrl}
                      alt=""
                      width={30}
                      height={30}
                      style={{ borderRadius: "50%", flexShrink: 0 }}
                    />
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <strong
                        style={{
                          display: "block",
                          fontSize: 12.5,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {m.displayName}
                      </strong>
                      <small className="muted mapp-mono" style={{ fontSize: 11 }}>
                        @{m.username}
                      </small>
                    </span>
                    <UserCheck size={14} strokeWidth={1.5} style={{ color: "#B8A9FF", flexShrink: 0 }} />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </SpotlightGlassCard>

      {/* Tier 2 & Tier 3 Lists */}
      <div className="two-column">
        <SpotlightGlassCard>
          <div className="section-head">
            <div>
              <p className="eyebrow">TẦNG 2 · ADMIN BOT ({data?.botAdmins.length ?? 0})</p>
              <h2>Danh sách Admin BOT</h2>
            </div>
            <Shield size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: "#B8A9FF" }} />
          </div>
          <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>
            Được phép xem Tổng quan, điều chỉnh số dư hữu hạn và nợ âm, quản lý Giftcode, Ticket, Confession và AutoResponder. Không được đặt <code>∞</code> hoặc can thiệp Owner.
          </p>

          {(data?.botAdmins.length ?? 0) === 0 ? (
            <p className="muted" style={{ fontSize: 13 }}>
              Chưa có Admin BOT nào được bổ nhiệm thêm.
            </p>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {data?.botAdmins.map((u) => (
                <div
                  key={u.userId}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: 12,
                    background: "#0E1017",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                    borderTop: "1px solid rgba(255, 255, 255, 0.14)",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={u.avatarUrl}
                    alt=""
                    width={34}
                    height={34}
                    style={{ borderRadius: "50%" }}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <strong style={{ display: "block", fontSize: 13.5 }}>{u.displayName}</strong>
                    <span className="muted mapp-mono" style={{ fontSize: 11.5 }}>
                      @{u.username} · {u.userId}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="mapp-btn mapp-btn-crimson"
                    disabled={busy}
                    onClick={() => void mutate("remove", "bot_admin", u.userId)}
                    style={{ minBlockSize: 30, padding: "4px 10px", fontSize: 12 }}
                  >
                    <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                    <span>Gỡ</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </SpotlightGlassCard>

        <SpotlightGlassCard>
          <div className="section-head">
            <div>
              <p className="eyebrow">
                TẦNG 3 · QUẢN LÝ SỰ KIỆN (
                {(data?.eventManagerUsers.length ?? 0) +
                  (data?.eventManagerRoles.length ?? 0)}
                )
              </p>
              <h2>Quản lý Sự kiện &amp; Giftcode</h2>
            </div>
            <Gift size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
          </div>
          <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>
            Chỉ được phép truy cập phân hệ <strong>Giftcode &amp; Sự kiện</strong>. Mọi API chỉnh ví, cấu hình hoặc kiểm duyệt khác đều bị khóa <code>403</code>.
          </p>

          <div style={{ display: "grid", gap: 8 }}>
            {data?.eventManagerRoles.map((r) => (
              <div
                key={`role-${r.roleId}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "#0E1017",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  borderTop: "1px solid rgba(255, 255, 255, 0.14)",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    background: r.colorHex,
                    flexShrink: 0,
                  }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ display: "block", fontSize: 13.5 }}>
                    Role: @{r.name}
                  </strong>
                  <span className="muted mapp-mono" style={{ fontSize: 11.5 }}>
                    Role ID {r.roleId}
                  </span>
                </div>
                <button
                  type="button"
                  className="mapp-btn mapp-btn-crimson"
                  disabled={busy}
                  onClick={() => void mutate("remove", "event_manager_role", r.roleId)}
                  style={{ minBlockSize: 30, padding: "4px 10px", fontSize: 12 }}
                >
                  <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Gỡ</span>
                </button>
              </div>
            ))}

            {data?.eventManagerUsers.map((u) => (
              <div
                key={`user-${u.userId}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "#0E1017",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  borderTop: "1px solid rgba(255, 255, 255, 0.14)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={u.avatarUrl}
                  alt=""
                  width={34}
                  height={34}
                  style={{ borderRadius: "50%" }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ display: "block", fontSize: 13.5 }}>{u.displayName}</strong>
                  <span className="muted mapp-mono" style={{ fontSize: 11.5 }}>
                    @{u.username} · {u.userId}
                  </span>
                </div>
                <button
                  type="button"
                  className="mapp-btn mapp-btn-crimson"
                  disabled={busy}
                  onClick={() => void mutate("remove", "event_manager_user", u.userId)}
                  style={{ minBlockSize: 30, padding: "4px 10px", fontSize: 12 }}
                >
                  <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Gỡ</span>
                </button>
              </div>
            ))}

            {(data?.eventManagerRoles.length ?? 0) === 0 &&
            (data?.eventManagerUsers.length ?? 0) === 0 ? (
              <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                Chưa có thành viên hoặc vai trò Quản Lý Sự Kiện nào.
              </p>
            ) : null}
          </div>
        </SpotlightGlassCard>
      </div>
    </div>
  );
}
