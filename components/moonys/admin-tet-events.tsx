"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminTetEventData } from "@/src/lib/tet-events";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";

export function AdminTetEventsTab({ guild }: { guild: string }) {
  const [data, setData] = useState<AdminTetEventData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  const [argActive, setArgActive] = useState(false);
  const [argWebClue, setArgWebClue] = useState("");
  const [argNpcKeyword, setArgNpcKeyword] = useState("");
  const [argNpcReplyClue, setArgNpcReplyClue] = useState("");
  const [seduyenFreeRing, setSeduyenFreeRing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/moonys/api/admin/tet-events?guild=${encodeURIComponent(guild)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as AdminTetEventData;
      setData(json);
      setArgActive(json.argActive);
      setArgWebClue(json.argWebClue);
      setArgNpcKeyword(json.argNpcKeyword);
      setArgNpcReplyClue(json.argNpcReplyClue);
      setSeduyenFreeRing(json.seduyenFreeRingActive);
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
      setNotice({ text: "✅ Đã cập nhật cấu hình Sự Kiện Tết 2027 thành công!" });
    } finally {
      setSaving(false);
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
      <SpotlightGlassCard beam>
        <span className="eyebrow">🧧 ĐIỀU PHỐI SỰ KIỆN TẾT 2027</span>
        <h2 style={{ fontSize: 19, margin: "6px 0 12px" }}>
          ARG Web Clue, NPC AI &amp; Se Duyên Đầu Xuân
        </h2>
        <form onSubmit={handleSave} className="form-grid">
          <label>
            <span>Trạng thái ARG (Điệp Vụ Giải Cứu)</span>
            <select
              value={argActive ? "on" : "off"}
              onChange={(e) => setArgActive(e.target.value === "on")}
            >
              <option value="off">⚪ Tắt (Ẩn mảnh mật mã trên Web)</option>
              <option value="on">🔴 Kích hoạt (Hiển thị mảnh mật mã trên /moonys/tet)</option>
            </select>
          </label>
          <label>
            <span>Tài trợ Nhẫn Cưới Miễn Phí (Se Duyên)</span>
            <select
              value={seduyenFreeRing ? "on" : "off"}
              onChange={(e) => setSeduyenFreeRing(e.target.value === "on")}
            >
              <option value="off">⚪ Tắt</option>
              <option value="on">💍 Đang Bật (/marry miễn phí cho người chưa có nhẫn)</option>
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
          <div className="full">
            <button className="btn primary" type="submit" disabled={saving}>
              {saving ? "Đang lưu..." : "💾 Lưu Cấu Hình Sự Kiện Tết"}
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
        <h3 style={{ fontSize: 16, margin: "0 0 10px" }}>
          📊 Thống Kê Trực Tiếp (Túi Mù: {data?.blindBoxes.length ?? 0} • Đội UNO 2v2: {data?.uno2v2Teams.length ?? 0})
        </h3>
        <div className="muted" style={{ fontSize: 13, display: "grid", gap: 6 }}>
          <div>🏆 ARG Winners: {data?.argWinners.length ?? 0}/10</div>
          <div>✨ Thần Tài Xông Đất: {data?.xongdatWinners.length ?? 0}/3</div>
          <div>🎁 Túi Mù đã khui: {data?.blindBoxes.filter((b) => b.opened).length ?? 0}/{data?.blindBoxes.length ?? 0}</div>
        </div>
      </SpotlightGlassCard>
    </div>
  );
}
