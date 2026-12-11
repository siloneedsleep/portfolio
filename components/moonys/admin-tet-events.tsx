"use client";

import { BarChart3, Bell, Clock, FlaskConical, Gift, Save, Sparkles, Trophy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import type { AdminTetEventData } from "@/src/lib/tet-events";
import type { TetEventKey, TetScheduleRow } from "@/src/lib/tet-schedule";

function toVnDatetimeInput(tsSec: number): string {
  const vnMs = (tsSec + 7 * 3600) * 1000;
  return new Date(vnMs).toISOString().slice(0, 16);
}

function fromVnDatetimeInput(raw: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return null;
  const ms = Date.parse(`${raw}:00+07:00`);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

type DraftRow = {
  datetimeVn: string;
  channelId: string;
  enabled: boolean;
};

export function AdminTetEventsTab({ guild }: { guild: string }) {
  const [data, setData] = useState<AdminTetEventData | null>(null);
  const [schedules, setSchedules] = useState<TetScheduleRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [canEditSchedule, setCanEditSchedule] = useState(false);
  const [schedBusyKey, setSchedBusyKey] = useState<string | null>(null);
  const [schedNotice, setSchedNotice] = useState<{ text: string; error?: boolean } | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  const [argActive, setArgActive] = useState(false);
  const [argWebClue, setArgWebClue] = useState("");
  const [argNpcKeyword, setArgNpcKeyword] = useState("");
  const [argNpcReplyClue, setArgNpcReplyClue] = useState("");
  const [seduyenFreeRing, setSeduyenFreeRing] = useState(false);

  function syncScheduleDrafts(rows: TetScheduleRow[]) {
    setSchedules(rows);
    const nextDrafts: Record<string, DraftRow> = {};
    for (const r of rows) {
      nextDrafts[r.eventKey] = {
        datetimeVn: toVnDatetimeInput(r.startAt),
        channelId: r.channelId ?? "",
        enabled: r.enabled,
      };
    }
    setDrafts(nextDrafts);
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [evRes, schedRes] = await Promise.all([
        fetch(`/moonys/api/admin/tet-events?guild=${encodeURIComponent(guild)}`, {
          cache: "no-store",
        }),
        fetch(`/moonys/api/admin/tet/schedule?guild=${encodeURIComponent(guild)}`, {
          cache: "no-store",
        }),
      ]);
      if (evRes.ok) {
        const json = (await evRes.json()) as AdminTetEventData;
        setData(json);
        setArgActive(json.argActive);
        setArgWebClue(json.argWebClue);
        setArgNpcKeyword(json.argNpcKeyword);
        setArgNpcReplyClue(json.argNpcReplyClue);
        setSeduyenFreeRing(json.seduyenFreeRingActive);
      }
      if (schedRes.ok) {
        const sJson = (await schedRes.json()) as { schedules?: TetScheduleRow[] };
        setCanEditSchedule(true);
        if (Array.isArray(sJson.schedules)) {
          syncScheduleDrafts(sJson.schedules);
        }
      } else {
        setCanEditSchedule(false);
      }
    } finally {
      setLoading(false);
    }
  }, [guild]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/moonys/api/admin/tet-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guild,
          argActive,
          argWebClue,
          argNpcKeyword,
          argNpcReplyClue,
          seduyenFreeRingActive: seduyenFreeRing,
        }),
      });
      const json = (await res.json()) as AdminTetEventData & { error?: string };
      if (!res.ok) {
        setNotice({ text: json.error || "Không thể lưu cấu hình sự kiện Tết.", error: true });
        return;
      }
      setData(json);
      setNotice({ text: "Đã cập nhật cấu hình Sự kiện Tết 2027." });
    } finally {
      setSaving(false);
    }
  }

  async function saveScheduleRow(eventKey: TetEventKey, testPlusMinutes?: number) {
    const draft = drafts[eventKey];
    if (!draft) return;
    const startAt = testPlusMinutes ? undefined : fromVnDatetimeInput(draft.datetimeVn);
    if (!testPlusMinutes && !startAt) {
      setSchedNotice({ text: "Định dạng ngày giờ không hợp lệ.", error: true });
      return;
    }
    setSchedBusyKey(eventKey);
    setSchedNotice(null);
    try {
      const res = await fetch("/moonys/api/admin/tet/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guild,
          eventKey,
          startAt,
          testPlusMinutes,
          channelId: draft.channelId.trim() || null,
          enabled: draft.enabled,
        }),
      });
      const json = (await res.json()) as { schedules?: TetScheduleRow[]; error?: string };
      if (!res.ok || !json.schedules) {
        setSchedNotice({ text: json.error || "Không thể cập nhật lịch trình.", error: true });
        return;
      }
      syncScheduleDrafts(json.schedules);
      setSchedNotice({
        text: testPlusMinutes
          ? `Đã đặt giờ test +${testPlusMinutes} phút cho "${eventKey}" (đã reset cờ nhắc DM 5 phút).`
          : `Đã lưu lịch trình "${eventKey}" theo giờ Việt Nam (UTC+7).`,
      });
    } finally {
      setSchedBusyKey(null);
    }
  }

  if (loading && !data) {
    return (
      <SpotlightGlassCard>
        <p className="muted">Đang tải cấu hình Sự Kiện Tết...</p>
      </SpotlightGlassCard>
    );
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      {canEditSchedule && schedules.length > 0 ? (
        <SpotlightGlassCard>
          <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Clock size={12} strokeWidth={1.5} aria-hidden="true" />
            <span>LỊCH TRÌNH &amp; NHẮC HẸN DM TẾT 2027 (UTC+7)</span>
          </span>
          <h2 style={{ fontSize: 19, margin: "6px 0 6px" }}>
            Bộ hẹn giờ tự động &amp; Test Watchdog 5 phút
          </h2>
          <p className="muted" style={{ margin: "0 0 14px", fontSize: 13 }}>
            Khi dời giờ về tương lai hoặc bấm Test +6 phút, hệ thống tự động đặt lại trạng thái nhắc hẹn để bot gửi DM cho toàn bộ người đăng ký đúng 5 phút trước giờ bắt đầu.
          </p>
          <div style={{ display: "grid", gap: 12 }}>
            {schedules.map((row) => {
              const draft = drafts[row.eventKey] ?? {
                datetimeVn: toVnDatetimeInput(row.startAt),
                channelId: row.channelId ?? "",
                enabled: row.enabled,
              };
              const isBusy = schedBusyKey === row.eventKey;
              return (
                <div
                  key={row.eventKey}
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    background: "rgba(255,255,255,0.025)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderTop: "1px solid rgba(255,255,255,0.16)",
                    display: "grid",
                    gap: 10,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14, color: "#EDEDEF" }}>{row.title}</div>
                      <div
                        className="muted"
                        style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
                      >
                        <span>
                          Mã: <code>{row.eventKey}</code>
                        </span>
                        <span>· {row.lunarLabel} ·</span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <Bell size={12} strokeWidth={1.5} aria-hidden="true" />
                          <span>{row.subscriberCount} người đăng ký DM</span>
                        </span>
                      </div>
                    </div>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                      <input
                        type="checkbox"
                        checked={draft.enabled}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [row.eventKey]: { ...draft, enabled: e.target.checked },
                          }))
                        }
                      />
                      <span>Bật sự kiện</span>
                    </label>
                  </div>

                  <div className="form-grid">
                    <label>
                      <span>Giờ bắt đầu (Giờ VN UTC+7)</span>
                      <input
                        type="datetime-local"
                        value={draft.datetimeVn}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [row.eventKey]: { ...draft, datetimeVn: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <label>
                      <span>Discord Channel ID thông báo (tuỳ chọn)</span>
                      <input
                        type="text"
                        className="mapp-mono"
                        placeholder="VD: 1516046884609720350"
                        value={draft.channelId}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [row.eventKey]: { ...draft, channelId: e.target.value },
                          }))
                        }
                      />
                    </label>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="mapp-btn mapp-btn-ghost"
                      disabled={isBusy}
                      onClick={() => void saveScheduleRow(row.eventKey)}
                    >
                      <Save size={14} strokeWidth={1.5} aria-hidden="true" />
                      <span>{isBusy ? "Đang lưu..." : "Lưu giờ sự kiện"}</span>
                    </button>
                    <button
                      type="button"
                      className="mapp-btn mapp-btn-ghost"
                      disabled={isBusy}
                      onClick={() => void saveScheduleRow(row.eventKey, 6)}
                    >
                      <FlaskConical size={14} strokeWidth={1.5} aria-hidden="true" />
                      <span>Đặt Test +6 phút</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {schedNotice ? (
            <p className={schedNotice.error ? "error" : "success"} style={{ marginTop: 12, marginBottom: 0 }}>
              {schedNotice.text}
            </p>
          ) : null}
        </SpotlightGlassCard>
      ) : null}

      <SpotlightGlassCard>
        <span className="eyebrow">ĐIỀU PHỐI SỰ KIỆN TẾT 2027</span>
        <h2 style={{ fontSize: 19, margin: "6px 0 12px" }}>
          ARG Web Clue, NPC AI &amp; Se Duyên Đầu Xuân
        </h2>
        <form onSubmit={handleSave} className="form-grid">
          <label>
            <span>Trạng thái ARG (Điệp vụ Giải cứu)</span>
            <select
              value={argActive ? "on" : "off"}
              onChange={(e) => setArgActive(e.target.value === "on")}
            >
              <option value="off">Tắt — Ẩn mảnh mật mã trên Web</option>
              <option value="on">Kích hoạt — Hiển thị mảnh mật mã trên /moonys/tet</option>
            </select>
          </label>
          <label>
            <span>Tài trợ Nhẫn Cưới Miễn Phí (Se Duyên)</span>
            <select
              value={seduyenFreeRing ? "on" : "off"}
              onChange={(e) => setSeduyenFreeRing(e.target.value === "on")}
            >
              <option value="off">Tắt</option>
              <option value="on">Đang bật — /marry miễn phí cho người chưa có nhẫn</option>
            </select>
          </label>
          <label className="full">
            <span>Mảnh Mật Mã Web (hiển thị tại /moonys/tet khi ARG bật)</span>
            <input
              type="text"
              value={argWebClue}
              onChange={(e) => setArgWebClue(e.target.value)}
              placeholder="VD: Mảnh 3 là -2027"
            />
          </label>
          <label>
            <span>Từ khóa /ask AI NPC</span>
            <input
              type="text"
              value={argNpcKeyword}
              onChange={(e) => setArgNpcKeyword(e.target.value)}
              placeholder="VD: thien co"
            />
          </label>
          <label>
            <span>Mảnh mật mã /ask AI NPC lồng ghép</span>
            <input
              type="text"
              value={argNpcReplyClue}
              onChange={(e) => setArgNpcReplyClue(e.target.value)}
              placeholder="VD: GIAOTHUA"
            />
          </label>
          <div className="full" style={{ display: "flex", justifyContent: "flex-end" }}>
            <button className="mapp-btn mapp-cta-btn" type="submit" disabled={saving}>
              <Save size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>{saving ? "Đang lưu..." : "Lưu cấu hình Sự kiện Tết"}</span>
            </button>
          </div>
        </form>
        {notice ? (
          <p className={notice.error ? "error" : "success"} style={{ marginTop: 12, marginBottom: 0 }}>
            {notice.text}
          </p>
        ) : null}
      </SpotlightGlassCard>

      <SpotlightGlassCard>
        <h3
          style={{
            fontSize: 16,
            margin: "0 0 12px",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <BarChart3 size={16} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
          <span>
            Thống kê trực tiếp (Túi mù: {data?.blindBoxes.length ?? 0} · Đội UNO 2v2:{" "}
            {data?.uno2v2Teams.length ?? 0})
          </span>
        </h3>
        <div className="muted" style={{ fontSize: 13, display: "grid", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Trophy size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>ARG Winners: {data?.argWinners.length ?? 0}/10</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Thần Tài Xông Đất: {data?.xongdatWinners.length ?? 0}/3</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Gift size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>
              Túi mù đã khui: {data?.blindBoxes.filter((b) => b.opened).length ?? 0}/
              {data?.blindBoxes.length ?? 0}
            </span>
          </div>
        </div>
      </SpotlightGlassCard>
    </div>
  );
}
