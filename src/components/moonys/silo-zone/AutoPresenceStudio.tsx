"use client";

import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Copy,
  Download,
  FileUp,
  Pin,
  Plus,
  Repeat,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  buildBuiltinRichTemplates,
  buildBuiltinStatusTemplates,
  COMMON_TIMEZONES,
  createEmptyRichSlot,
  createEmptyStatusSlot,
  extractSpotifyTrackId,
  sanitizePresenceEngine,
  WEEKDAY_KEYS,
  type SiloCustomStatusSlot,
  type SiloGamePlatform,
  type SiloListenPlatform,
  type SiloPresenceButton,
  type SiloPresenceEngineConfig,
  type SiloPresenceMode,
  type SiloPresenceSchedule,
  type SiloPresenceStatus,
  type SiloRichActivityType,
  type SiloRichPresenceSlot,
  type SiloStatusDisplayType,
  type SiloStreamPlatform,
  type SiloTimestampMode,
  type SiloWatchPlatform,
  type SiloWeekdayKey,
} from "@/src/lib/presence-engine";

const GLASS_SUBCARD =
  "rounded-2xl border border-white/[0.13] border-t-white/[0.24] bg-white/[0.045] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]";

const GLASS_INPUT =
  "h-10 w-full rounded-xl border border-white/[0.14] border-t-white/[0.22] bg-white/[0.05] px-3.5 text-sm text-[#EDEDEF] placeholder:text-[#8A8F98]/70 backdrop-blur-md outline-none transition-colors focus:border-white/[0.32] focus:bg-white/[0.08]";

const GLASS_BTN_SECONDARY =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.15] border-t-white/[0.26] bg-white/[0.06] text-[#EDEDEF] backdrop-blur-md transition-[background-color,border-color,transform] duration-150 hover:border-white/[0.26] hover:bg-white/[0.12] active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45";

const GLASS_BTN_DANGER =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/[0.10] text-[#FDA4AF] backdrop-blur-md transition-colors hover:border-[#F43F5E]/55 hover:bg-[#F43F5E]/22 hover:text-white";

const MODE_OPTIONS: Array<{
  value: SiloPresenceMode;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  { value: "off", label: "Tắt", desc: "Không gửi", icon: null },
  { value: "static", label: "Cố định", desc: "Ghim 1 slot", icon: <Pin size={12} /> },
  { value: "loop", label: "Xoay vòng", desc: "Lần lượt", icon: <Repeat size={12} /> },
  { value: "random", label: "Ngẫu nhiên", desc: "Đổi bất kỳ", icon: <Shuffle size={12} /> },
  {
    value: "schedule",
    label: "Lịch trình",
    desc: "Theo giờ",
    icon: <CalendarClock size={12} />,
  },
];

const ACTIVITY_TYPES: Array<{ value: SiloRichActivityType; label: string }> = [
  { value: 0, label: "Đang chơi (Playing · 0)" },
  { value: 1, label: "Đang phát trực tiếp (Streaming · 1)" },
  { value: 2, label: "Đang nghe (Listening · 2)" },
  { value: 3, label: "Đang xem (Watching · 3)" },
  { value: 5, label: "Đang thi đấu (Competing · 5)" },
];

const DISPLAY_TYPES: Array<{ value: SiloStatusDisplayType; label: string }> = [
  { value: 0, label: "Tên hoạt động (Name)" },
  { value: 1, label: "Trạng thái phụ (State)" },
  { value: 2, label: "Chi tiết dòng 1 (Details)" },
];

const ONLINE_STATUSES: Array<{ value: SiloPresenceStatus; label: string; color: string }> = [
  { value: "online", label: "Trực tuyến", color: "#23A55A" },
  { value: "idle", label: "Vắng mặt", color: "#F0B232" },
  { value: "dnd", label: "Không làm phiền", color: "#F23F43" },
  { value: "invisible", label: "Ẩn danh", color: "#80848E" },
];

const WEEKDAY_LABELS: Record<SiloWeekdayKey, string> = {
  "0": "CN",
  "1": "T2",
  "2": "T3",
  "3": "T4",
  "4": "T5",
  "5": "T6",
  "6": "T7",
};

type AutoPresenceStudioProps = {
  engine: SiloPresenceEngineConfig;
  onChange: (next: SiloPresenceEngineConfig) => void;
  selectedRichId: string;
  onSelectRichId: (id: string) => void;
  selectedStatusId: string;
  onSelectStatusId: (id: string) => void;
  brandName: string;
};

export function AutoPresenceStudio({
  engine,
  onChange,
  selectedRichId,
  onSelectRichId,
  selectedStatusId,
  onSelectStatusId,
  brandName,
}: AutoPresenceStudioProps) {
  const [activeTrack, setActiveTrack] = useState<"rich" | "status">("rich");
  const [showTemplates, setShowTemplates] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<"large" | "small" | null>(null);
  const [scheduleDay, setScheduleDay] = useState<SiloWeekdayKey>("1");

  const richTemplates = useMemo(() => buildBuiltinRichTemplates(brandName), [brandName]);
  const statusTemplates = useMemo(() => buildBuiltinStatusTemplates(), []);

  const currentRich =
    engine.rich_slots.find((s) => s.id === selectedRichId) ?? engine.rich_slots[0] ?? null;
  const currentStatus =
    engine.status_slots.find((s) => s.id === selectedStatusId) ?? engine.status_slots[0] ?? null;

  // --- Rich Slot Helpers ---
  function updateRichSlot(id: string, patch: Partial<SiloRichPresenceSlot>) {
    onChange({
      ...engine,
      rich_slots: engine.rich_slots.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  }

  function addRichSlot(seed?: Partial<SiloRichPresenceSlot>) {
    if (engine.rich_slots.length >= 16) {
      toast.error("Tối đa 16 slot Rich Presence.");
      return;
    }
    const created = createEmptyRichSlot(undefined, {
      config_name: `Presence #${engine.rich_slots.length + 1}`,
      ...seed,
    });
    const nextSlots = [...engine.rich_slots, created];
    onChange({
      ...engine,
      rich_slots: nextSlots,
      rich_static_id: engine.rich_static_id || created.id,
    });
    onSelectRichId(created.id);
    toast.success(`Đã thêm slot "${created.config_name}".`);
  }

  function deleteRichSlot(id: string) {
    const nextSlots = engine.rich_slots.filter((s) => s.id !== id);
    const nextStatic =
      engine.rich_static_id === id ? (nextSlots[0]?.id ?? "") : engine.rich_static_id;
    onChange({
      ...engine,
      rich_slots: nextSlots,
      rich_static_id: nextStatic,
    });
    if (selectedRichId === id) {
      onSelectRichId(nextSlots[0]?.id ?? "");
    }
  }

  function moveRichSlot(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= engine.rich_slots.length) return;
    const copy = [...engine.rich_slots];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange({ ...engine, rich_slots: copy });
  }

  // --- Custom Status Helpers ---
  function updateStatusSlot(id: string, patch: Partial<SiloCustomStatusSlot>) {
    onChange({
      ...engine,
      status_slots: engine.status_slots.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  }

  function addStatusSlot(seed?: Partial<SiloCustomStatusSlot>) {
    if (engine.status_slots.length >= 16) {
      toast.error("Tối đa 16 slot Custom Status.");
      return;
    }
    const created = createEmptyStatusSlot(undefined, {
      config_name: `Status #${engine.status_slots.length + 1}`,
      ...seed,
    });
    onChange({
      ...engine,
      status_slots: [...engine.status_slots, created],
      status_static_id: engine.status_static_id || created.id,
    });
    onSelectStatusId(created.id);
    toast.success(`Đã thêm Custom Status "${created.config_name}".`);
  }

  function deleteStatusSlot(id: string) {
    const nextSlots = engine.status_slots.filter((s) => s.id !== id);
    const nextStatic =
      engine.status_static_id === id ? (nextSlots[0]?.id ?? "") : engine.status_static_id;
    onChange({
      ...engine,
      status_slots: nextSlots,
      status_static_id: nextStatic,
    });
    if (selectedStatusId === id) {
      onSelectStatusId(nextSlots[0]?.id ?? "");
    }
  }

  // --- Schedule Helpers ---
  function updateSchedule(track: "rich" | "status", patch: Partial<SiloPresenceSchedule>) {
    if (track === "rich") {
      onChange({ ...engine, rich_schedule: { ...engine.rich_schedule, ...patch } });
    } else {
      onChange({ ...engine, status_schedule: { ...engine.status_schedule, ...patch } });
    }
  }

  function addScheduleSlot(track: "rich" | "status") {
    const sched = track === "rich" ? engine.rich_schedule : engine.status_schedule;
    const pool = track === "rich" ? engine.rich_slots : engine.status_slots;
    if (pool.length === 0) {
      toast.error("Hãy tạo ít nhất 1 slot cấu hình trước khi thêm khung giờ.");
      return;
    }
    const currentList =
      sched.repeat === "daily" ? sched.daily_slots : sched.weekly_slots[scheduleDay] ?? [];
    // Pick next unused hour
    const used = new Set(currentList.map((s) => s.time));
    let nextTime = "09:00";
    for (let h = 0; h < 24; h++) {
      const candidate = `${String(h).padStart(2, "0")}:00`;
      if (!used.has(candidate)) {
        nextTime = candidate;
        break;
      }
    }
    const item = {
      id: `sch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      time: nextTime,
      config_id: pool[0].id,
    };
    if (sched.repeat === "daily") {
      updateSchedule(track, { daily_slots: [...sched.daily_slots, item] });
    } else {
      updateSchedule(track, {
        weekly_slots: {
          ...sched.weekly_slots,
          [scheduleDay]: [...currentList, item],
        },
      });
    }
  }

  function updateScheduleItem(
    track: "rich" | "status",
    itemId: string,
    patch: { time?: string; config_id?: string },
  ) {
    const sched = track === "rich" ? engine.rich_schedule : engine.status_schedule;
    if (sched.repeat === "daily") {
      updateSchedule(track, {
        daily_slots: sched.daily_slots.map((s) => (s.id === itemId ? { ...s, ...patch } : s)),
      });
    } else {
      const list = sched.weekly_slots[scheduleDay] ?? [];
      updateSchedule(track, {
        weekly_slots: {
          ...sched.weekly_slots,
          [scheduleDay]: list.map((s) => (s.id === itemId ? { ...s, ...patch } : s)),
        },
      });
    }
  }

  function removeScheduleItem(track: "rich" | "status", itemId: string) {
    const sched = track === "rich" ? engine.rich_schedule : engine.status_schedule;
    if (sched.repeat === "daily") {
      updateSchedule(track, {
        daily_slots: sched.daily_slots.filter((s) => s.id !== itemId),
      });
    } else {
      const list = sched.weekly_slots[scheduleDay] ?? [];
      updateSchedule(track, {
        weekly_slots: {
          ...sched.weekly_slots,
          [scheduleDay]: list.filter((s) => s.id !== itemId),
        },
      });
    }
  }

  function copyDayScheduleToAll(track: "rich" | "status") {
    const sched = track === "rich" ? engine.rich_schedule : engine.status_schedule;
    const src = sched.weekly_slots[scheduleDay] ?? [];
    const nextWeekly = { ...sched.weekly_slots };
    for (const d of WEEKDAY_KEYS) {
      nextWeekly[d] = src.map((item, idx) => ({
        ...item,
        id: `sch-${d}-${idx}-${Date.now().toString(36)}`,
      }));
    }
    updateSchedule(track, { weekly_slots: nextWeekly });
    toast.success(`Đã sao chép lịch ${WEEKDAY_LABELS[scheduleDay]} sang tất cả các ngày.`);
  }

  // --- JSON Import / Export ---
  function handleExportJson() {
    const blob = new Blob([JSON.stringify(engine, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `moonys-autopresence-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Đã xuất cấu hình AutoPresence ra file JSON.");
  }

  async function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 512 * 1024) {
      toast.error("File JSON tối đa 512 KB.");
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const sanitized = sanitizePresenceEngine(parsed, engine);
      onChange(sanitized);
      if (sanitized.rich_slots[0]) onSelectRichId(sanitized.rich_slots[0].id);
      if (sanitized.status_slots[0]) onSelectStatusId(sanitized.status_slots[0].id);
      toast.success(
        `Đã nhập ${sanitized.rich_slots.length} Rich Presence & ${sanitized.status_slots.length} Custom Status. Bấm Lưu & Đồng bộ để áp dụng.`,
      );
    } catch {
      toast.error("File JSON không hợp lệ hoặc sai định dạng AutoPresence.");
    }
  }

  // --- Upload GIF / Image ---
  async function handleUploadImage(
    slot: "large" | "small",
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    if (!currentRich) return;
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 3.5 * 1024 * 1024) {
      toast.error("Ảnh / GIF tối đa 3.5 MB.");
      return;
    }
    setUploadingSlot(slot);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/moonys/api/silo-zone/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error || "Tải ảnh/GIF thất bại.");
        return;
      }
      updateRichSlot(
        currentRich.id,
        slot === "large" ? { large_image: data.url } : { small_image: data.url },
      );
      toast.success("Đã tải ảnh/GIF thành công.");
    } catch {
      toast.error("Lỗi kết nối khi tải ảnh/GIF.");
    } finally {
      setUploadingSlot(null);
    }
  }

  const activeMode = activeTrack === "rich" ? engine.rich_mode : engine.status_mode;
  const activeRotationSec =
    activeTrack === "rich" ? engine.rich_rotation_seconds : engine.status_rotation_seconds;
  const activeSchedule = activeTrack === "rich" ? engine.rich_schedule : engine.status_schedule;
  const activeScheduleItems =
    activeSchedule.repeat === "daily"
      ? activeSchedule.daily_slots
      : activeSchedule.weekly_slots[scheduleDay] ?? [];

  const duplicateScheduleTime = useMemo(() => {
    const seen = new Set<string>();
    for (const item of activeScheduleItems) {
      if (seen.has(item.time)) return true;
      seen.add(item.time);
    }
    return false;
  }, [activeScheduleItems]);

  return (
    <div className="space-y-5 border-t border-white/[0.10] pt-6">
      {/* Header + Track Tabs + Import/Export/Templates */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C7CAD1]">
            AutoPresence Studio · Multi-Slot &amp; Schedule (Opcode 3)
          </h3>
          <p className="mt-1 text-xs text-[#A3A8B8]">
            Chạy song song <strong>Rich Presence</strong> và <strong>Custom Status</strong>, hỗ trợ 5 chế độ (Tắt · Cố định · Xoay vòng · Ngẫu nhiên · Lịch trình theo giờ) trực tiếp trên worker 24/7.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            className={`${GLASS_BTN_SECONDARY} h-8 px-3 text-xs ${
              showTemplates ? "border-[#B8A9FF]/60 bg-[#B8A9FF]/20" : ""
            }`}
          >
            <Sparkles size={13} />
            <span>Kho Mẫu</span>
          </button>
          <label className={`${GLASS_BTN_SECONDARY} h-8 cursor-pointer px-3 text-xs`}>
            <FileUp size={13} />
            <span>Import JSON</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportJson(e)}
              className="sr-only"
            />
          </label>
          <button
            type="button"
            onClick={handleExportJson}
            className={`${GLASS_BTN_SECONDARY} h-8 px-3 text-xs`}
          >
            <Download size={13} />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Track Switcher + Default Online Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/[0.14] bg-white/[0.04] p-1">
          <button
            type="button"
            onClick={() => setActiveTrack("rich")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeTrack === "rich"
                ? "bg-[#B8A9FF] text-[#08090D]"
                : "text-[#C7CAD1] hover:text-white"
            }`}
          >
            Rich Presence ({engine.rich_slots.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTrack("status")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeTrack === "status"
                ? "bg-[#B8A9FF] text-[#08090D]"
                : "text-[#C7CAD1] hover:text-white"
            }`}
          >
            Custom Status ({engine.status_slots.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-[#A3A8B8]">Trạng thái mặc định:</span>
          {ONLINE_STATUSES.map((st) => {
            const active = engine.default_online_status === st.value;
            return (
              <button
                key={st.value}
                type="button"
                onClick={() => onChange({ ...engine, default_online_status: st.value })}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  active
                    ? "border-white/35 bg-white/[0.14] text-white"
                    : "border-white/[0.12] bg-white/[0.04] text-[#A3A8B8] hover:text-white"
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: st.color }} />
                <span>{st.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Templates Gallery Drawer */}
      {showTemplates ? (
        <div className={`${GLASS_SUBCARD} space-y-3 p-4`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#EDEDEF]">
              Mẫu có sẵn ({activeTrack === "rich" ? "Rich Presence" : "Custom Status"}) — bấm để thêm vào danh sách slot
            </span>
            <button
              type="button"
              onClick={() => setShowTemplates(false)}
              className="text-xs text-[#A3A8B8] hover:text-white"
            >
              Đóng
            </button>
          </div>
          {activeTrack === "rich" ? (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {richTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    const { id: _omit, ...rest } = tpl;
                    addRichSlot(rest);
                  }}
                  className="rounded-xl border border-white/[0.12] bg-white/[0.04] p-3 text-left transition-colors hover:border-[#B8A9FF]/50 hover:bg-white/[0.08]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[#EDEDEF]">
                      {tpl.config_name}
                    </span>
                    <Plus size={13} className="shrink-0 text-[#B8A9FF]" />
                  </div>
                  <div className="mt-1 truncate text-[11px] text-[#C7CAD1]">{tpl.name}</div>
                  <div className="truncate text-[11px] text-[#8A8F98]">
                    {tpl.details || tpl.state}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-3">
              {statusTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    const { id: _omit, ...rest } = tpl;
                    addStatusSlot(rest);
                  }}
                  className="rounded-xl border border-white/[0.12] bg-white/[0.04] p-3 text-left transition-colors hover:border-[#B8A9FF]/50 hover:bg-white/[0.08]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[#EDEDEF]">
                      {tpl.emoji} {tpl.config_name}
                    </span>
                    <Plus size={13} className="shrink-0 text-[#B8A9FF]" />
                  </div>
                  <div className="mt-1 truncate text-[11px] text-[#A3A8B8]">{tpl.text}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Mode Selector + Rotation Interval */}
      <div className={`${GLASS_SUBCARD} space-y-3 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#EDEDEF]">
            Chế độ vận hành ({activeTrack === "rich" ? "Rich Presence" : "Custom Status"})
          </span>
          {activeMode === "loop" || activeMode === "random" ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#A3A8B8]">Đổi mỗi:</span>
              <input
                type="number"
                min={15}
                max={86400}
                value={activeRotationSec}
                onChange={(e) => {
                  const sec = Math.max(15, Math.min(86400, Math.trunc(Number(e.target.value) || 60)));
                  onChange(
                    activeTrack === "rich"
                      ? { ...engine, rich_rotation_seconds: sec }
                      : { ...engine, status_rotation_seconds: sec },
                  );
                }}
                className="h-8 w-20 rounded-lg border border-white/[0.16] bg-white/[0.06] px-2 font-mono text-xs text-[#EDEDEF] outline-none"
              />
              <span className="text-[#A3A8B8]">giây (tối thiểu 15s)</span>
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {MODE_OPTIONS.map((opt) => {
            const selected = activeMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  onChange(
                    activeTrack === "rich"
                      ? { ...engine, rich_mode: opt.value }
                      : { ...engine, status_mode: opt.value },
                  )
                }
                className={`rounded-xl border px-3 py-2 text-left transition-all ${
                  selected
                    ? "border-[#B8A9FF]/70 bg-[#B8A9FF]/[0.18] text-[#EDEDEF]"
                    : "border-white/[0.12] bg-white/[0.03] text-[#A3A8B8] hover:border-white/[0.24] hover:text-white"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  {opt.icon}
                  <span>{opt.label}</span>
                </div>
                <div className="mt-0.5 text-[10.5px] opacity-80">{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Schedule Editor (visible when activeMode === "schedule") */}
      {activeMode === "schedule" ? (
        <div className={`${GLASS_SUBCARD} space-y-3.5 p-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#EDEDEF]">
                Lịch trình tự động ({activeTrack === "rich" ? "Rich Presence" : "Custom Status"})
              </div>
              <p className="mt-0.5 text-[11px] text-[#A3A8B8]">
                Tới mỗi mốc giờ, worker sẽ tự chuyển sang slot đã chọn và giữ nguyên cho đến mốc tiếp theo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-white/[0.14] bg-white/[0.04] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => updateSchedule(activeTrack, { repeat: "daily" })}
                  className={`rounded-md px-2.5 py-1 ${
                    activeSchedule.repeat === "daily"
                      ? "bg-[#B8A9FF] font-medium text-[#08090D]"
                      : "text-[#C7CAD1]"
                  }`}
                >
                  Hằng ngày
                </button>
                <button
                  type="button"
                  onClick={() => updateSchedule(activeTrack, { repeat: "weekly" })}
                  className={`rounded-md px-2.5 py-1 ${
                    activeSchedule.repeat === "weekly"
                      ? "bg-[#B8A9FF] font-medium text-[#08090D]"
                      : "text-[#C7CAD1]"
                  }`}
                >
                  Theo thứ
                </button>
              </div>
              <select
                value={activeSchedule.timezone}
                onChange={(e) => updateSchedule(activeTrack, { timezone: e.target.value })}
                className="h-8 rounded-lg border border-white/[0.14] bg-white/[0.05] px-2 font-mono text-[11px] text-[#EDEDEF] outline-none"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz} className="bg-[#160D2A]">
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeSchedule.repeat === "weekly" ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_KEYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setScheduleDay(d)}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-xs ${
                      scheduleDay === d
                        ? "border-[#B8A9FF]/70 bg-[#B8A9FF]/20 text-white"
                        : "border-white/[0.12] bg-white/[0.03] text-[#A3A8B8]"
                    }`}
                  >
                    {WEEKDAY_LABELS[d]} ({(activeSchedule.weekly_slots[d] ?? []).length})
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => copyDayScheduleToAll(activeTrack)}
                className={`${GLASS_BTN_SECONDARY} h-7 px-2.5 text-[11px]`}
              >
                <Copy size={11.5} />
                <span>Copy sang cả tuần</span>
              </button>
            </div>
          ) : null}

          <div className="space-y-2">
            {activeScheduleItems.length === 0 ? (
              <p className="text-xs text-[#A3A8B8]">
                Chưa có khung giờ nào. Bấm &quot;Thêm khung giờ&quot; để hẹn lịch.
              </p>
            ) : (
              activeScheduleItems.map((item) => {
                const pool = activeTrack === "rich" ? engine.rich_slots : engine.status_slots;
                return (
                  <div
                    key={item.id}
                    className="grid gap-2 sm:grid-cols-[120px_minmax(0,1fr)_auto]"
                  >
                    <input
                      type="time"
                      value={item.time}
                      onChange={(e) =>
                        updateScheduleItem(activeTrack, item.id, { time: e.target.value })
                      }
                      className={`${GLASS_INPUT} font-mono text-xs`}
                    />
                    <select
                      value={item.config_id}
                      onChange={(e) =>
                        updateScheduleItem(activeTrack, item.id, { config_id: e.target.value })
                      }
                      className={GLASS_INPUT}
                    >
                      {pool.map((s) => (
                        <option key={s.id} value={s.id} className="bg-[#160D2A]">
                          {s.config_name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeScheduleItem(activeTrack, item.id)}
                      className={`${GLASS_BTN_DANGER} h-10 px-3`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {duplicateScheduleTime ? (
              <span className="text-xs text-[#FDA4AF]">
                Cảnh báo: Có 2 khung giờ trùng nhau (mốc trùng sẽ tự bỏ qua khi lưu).
              </span>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => addScheduleSlot(activeTrack)}
              className={`${GLASS_BTN_SECONDARY} h-8 px-3 text-xs`}
            >
              <Plus size={13} />
              <span>Thêm khung giờ</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* TRACK 1: RICH PRESENCE SLOTS GRID + FULL EDITOR                   */}
      {/* ================================================================= */}
      {activeTrack === "rich" ? (
        <div className="space-y-4">
          {/* Slot Grid */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {engine.rich_slots.map((slot, idx) => {
              const isSelected = currentRich?.id === slot.id;
              const isStatic = engine.rich_static_id === slot.id;
              return (
                <div
                  key={slot.id}
                  onClick={() => onSelectRichId(slot.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") onSelectRichId(slot.id);
                  }}
                  className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-all ${
                    isSelected
                      ? "border-[#B8A9FF]/70 bg-[#B8A9FF]/[0.14] shadow-[0_0_24px_rgba(184,169,255,0.12)]"
                      : "border-white/[0.12] bg-white/[0.035] hover:border-white/[0.24] hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-[#EDEDEF]">
                          {slot.config_name || "Chưa đặt tên"}
                        </span>
                        {isStatic ? (
                          <span className="rounded bg-[#B8A9FF]/25 px-1.5 py-0.5 font-mono text-[9.5px] text-[#DDD6FE]">
                            GHIM
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[#C7CAD1]">
                        {slot.name}
                      </div>
                      <div className="truncate text-[10.5px] text-[#8A8F98]">
                        {slot.details || slot.state || "Không có mô tả phụ"}
                      </div>
                    </div>
                  </div>

                  <div
                    className="mt-3 flex flex-wrap items-center gap-1 border-t border-white/[0.08] pt-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...engine,
                          rich_static_id: slot.id,
                          rich_mode: engine.rich_mode === "off" ? "static" : engine.rich_mode,
                        })
                      }
                      title="Ghim làm Static RPC"
                      className={`rounded-lg border px-2 py-1 text-[10.5px] ${
                        isStatic
                          ? "border-[#B8A9FF]/60 bg-[#B8A9FF]/20 text-[#EDEDEF]"
                          : "border-white/[0.12] bg-white/[0.04] text-[#A3A8B8] hover:text-white"
                      }`}
                    >
                      <Pin size={11} className="inline mr-1" />
                      {isStatic ? "Đang ghim" : "Ghim"}
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRichSlot(idx, -1)}
                      disabled={idx === 0}
                      title="Chuyển trái"
                      className="rounded-lg border border-white/[0.12] bg-white/[0.04] p-1 text-[#A3A8B8] hover:text-white disabled:opacity-30"
                    >
                      <ArrowLeft size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRichSlot(idx, 1)}
                      disabled={idx === engine.rich_slots.length - 1}
                      title="Chuyển phải"
                      className="rounded-lg border border-white/[0.12] bg-white/[0.04] p-1 text-[#A3A8B8] hover:text-white disabled:opacity-30"
                    >
                      <ArrowRight size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const { id: _omit, ...copy } = slot;
                        addRichSlot({ ...copy, config_name: `${slot.config_name} (copy)` });
                      }}
                      title="Nhân bản"
                      className="rounded-lg border border-white/[0.12] bg-white/[0.04] p-1 text-[#A3A8B8] hover:text-white"
                    >
                      <Copy size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRichSlot(slot.id)}
                      title="Xóa slot"
                      className="ml-auto rounded-lg border border-[#F43F5E]/25 bg-[#F43F5E]/10 p-1 text-[#FDA4AF] hover:bg-[#F43F5E]/25"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => addRichSlot()}
              className="flex min-h-[112px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/[0.18] bg-white/[0.02] p-4 text-xs text-[#A3A8B8] transition-colors hover:border-[#B8A9FF]/50 hover:bg-white/[0.05] hover:text-[#EDEDEF]"
            >
              <Plus size={18} />
              <span>Thêm Slot Rich Presence</span>
            </button>
          </div>

          {/* Selected Rich Presence Full Editor */}
          {currentRich ? (
            <div className={`${GLASS_SUBCARD} space-y-4 p-4 sm:p-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.10] pb-3">
                <div className="text-sm font-semibold text-[#EDEDEF]">
                  Chỉnh sửa: {currentRich.config_name}
                </div>
                <span className="font-mono text-[10.5px] text-[#A3A8B8]">ID: {currentRich.id}</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">Tên Slot (Nội bộ)</label>
                  <input
                    type="text"
                    maxLength={48}
                    value={currentRich.config_name}
                    onChange={(e) =>
                      updateRichSlot(currentRich.id, { config_name: e.target.value })
                    }
                    className={GLASS_INPUT}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">Loại hoạt động</label>
                  <select
                    value={currentRich.activity_type}
                    onChange={(e) =>
                      updateRichSlot(currentRich.id, {
                        activity_type: Number(e.target.value) as SiloRichActivityType,
                      })
                    }
                    className={GLASS_INPUT}
                  >
                    {ACTIVITY_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-[#160D2A]">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">
                    Hiển thị ở danh sách thành viên (status_display_type)
                  </label>
                  <select
                    value={currentRich.status_display_type}
                    onChange={(e) =>
                      updateRichSlot(currentRich.id, {
                        status_display_type: Number(e.target.value) as SiloStatusDisplayType,
                      })
                    }
                    className={GLASS_INPUT}
                  >
                    {DISPLAY_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-[#160D2A]">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Activity Name + Conditional Platform Picker */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">Tên hoạt động (Name)</label>
                  <input
                    type="text"
                    maxLength={128}
                    value={currentRich.name}
                    onChange={(e) => updateRichSlot(currentRich.id, { name: e.target.value })}
                    placeholder="Ví dụ: Moonys Hub, Spotify, Minecraft..."
                    className={GLASS_INPUT}
                  />
                </div>

                {currentRich.activity_type === 1 ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#EDEDEF]">Nền tảng Stream</label>
                    <select
                      value={currentRich.stream_platform}
                      onChange={(e) =>
                        updateRichSlot(currentRich.id, {
                          stream_platform: e.target.value as SiloStreamPlatform,
                        })
                      }
                      className={GLASS_INPUT}
                    >
                      <option value="none" className="bg-[#160D2A]">Không chọn</option>
                      <option value="twitch" className="bg-[#160D2A]">Twitch</option>
                      <option value="youtube" className="bg-[#160D2A]">YouTube</option>
                    </select>
                  </div>
                ) : currentRich.activity_type === 2 ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#EDEDEF]">Nền tảng Nghe nhạc</label>
                    <select
                      value={currentRich.listen_platform}
                      onChange={(e) =>
                        updateRichSlot(currentRich.id, {
                          listen_platform: e.target.value as SiloListenPlatform,
                          name: e.target.value === "spotify" ? "Spotify" : currentRich.name,
                        })
                      }
                      className={GLASS_INPUT}
                    >
                      <option value="none" className="bg-[#160D2A]">Tùy chỉnh</option>
                      <option value="spotify" className="bg-[#160D2A]">Spotify Style</option>
                    </select>
                  </div>
                ) : currentRich.activity_type === 3 ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#EDEDEF]">Nền tảng Xem</label>
                    <select
                      value={currentRich.watch_platform}
                      onChange={(e) =>
                        updateRichSlot(currentRich.id, {
                          watch_platform: e.target.value as SiloWatchPlatform,
                        })
                      }
                      className={GLASS_INPUT}
                    >
                      <option value="none" className="bg-[#160D2A]">Tùy chỉnh</option>
                      <option value="crunchyroll" className="bg-[#160D2A]">Crunchyroll</option>
                      <option value="youtube" className="bg-[#160D2A]">YouTube</option>
                      <option value="meta_quest" className="bg-[#160D2A]">Meta Quest</option>
                    </select>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#EDEDEF]">
                      Thiết bị hiển thị (Platform)
                    </label>
                    <select
                      value={currentRich.platform}
                      onChange={(e) =>
                        updateRichSlot(currentRich.id, {
                          platform: e.target.value as SiloGamePlatform,
                        })
                      }
                      className={GLASS_INPUT}
                    >
                      <option value="" className="bg-[#160D2A]">Mặc định</option>
                      <option value="desktop" className="bg-[#160D2A]">Desktop (PC)</option>
                      <option value="ps5" className="bg-[#160D2A]">PlayStation 5</option>
                      <option value="xbox" className="bg-[#160D2A]">Xbox</option>
                      <option value="meta_quest" className="bg-[#160D2A]">Meta Quest (VR)</option>
                      <option value="ios" className="bg-[#160D2A]">iOS</option>
                      <option value="android" className="bg-[#160D2A]">Android</option>
                    </select>
                  </div>
                )}
              </div>

              {currentRich.activity_type === 1 ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">
                    Stream URL (bắt buộc Twitch/YouTube để hiện chấm tím Streaming)
                  </label>
                  <input
                    type="text"
                    maxLength={256}
                    value={currentRich.stream_url}
                    onChange={(e) => updateRichSlot(currentRich.id, { stream_url: e.target.value })}
                    placeholder="https://www.twitch.tv/siloneedsleep"
                    className={`${GLASS_INPUT} font-mono text-xs`}
                  />
                </div>
              ) : null}

              {currentRich.activity_type === 2 && currentRich.listen_platform === "spotify" ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">
                    Spotify Track URL (tùy chọn — tự động trích xuất Track ID)
                  </label>
                  <input
                    type="text"
                    maxLength={256}
                    value={currentRich.spotify_url}
                    onChange={(e) => {
                      const val = e.target.value;
                      const tid = extractSpotifyTrackId(val);
                      updateRichSlot(currentRich.id, {
                        spotify_url: val,
                        ...(tid && !currentRich.details_url
                          ? { details_url: `https://open.spotify.com/track/${tid}` }
                          : {}),
                      });
                    }}
                    placeholder="https://open.spotify.com/track/..."
                    className={`${GLASS_INPUT} font-mono text-xs`}
                  />
                </div>
              ) : null}

              {/* Details & State + Clickable URLs */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-[#EDEDEF]">Chi tiết (Dòng 1)</label>
                  <input
                    type="text"
                    maxLength={128}
                    value={currentRich.details}
                    onChange={(e) => updateRichSlot(currentRich.id, { details: e.target.value })}
                    placeholder="Dòng mô tả đầu tiên..."
                    className={GLASS_INPUT}
                  />
                  <input
                    type="text"
                    maxLength={512}
                    value={currentRich.details_url}
                    onChange={(e) =>
                      updateRichSlot(currentRich.id, { details_url: e.target.value })
                    }
                    placeholder="Link khi bấm vào Dòng 1 (tùy chọn https://...)"
                    className={`${GLASS_INPUT} h-9 font-mono text-xs`}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-[#EDEDEF]">Trạng thái phụ (Dòng 2)</label>
                  <input
                    type="text"
                    maxLength={128}
                    value={currentRich.state}
                    onChange={(e) => updateRichSlot(currentRich.id, { state: e.target.value })}
                    placeholder="Dòng mô tả thứ hai..."
                    className={GLASS_INPUT}
                  />
                  <input
                    type="text"
                    maxLength={512}
                    value={currentRich.state_url}
                    onChange={(e) => updateRichSlot(currentRich.id, { state_url: e.target.value })}
                    placeholder="Link khi bấm vào Dòng 2 (tùy chọn https://...)"
                    className={`${GLASS_INPUT} h-9 font-mono text-xs`}
                  />
                </div>
              </div>

              {/* Large & Small Images + Hover Text + Click Link + Upload GIF */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 rounded-xl border border-white/[0.10] bg-white/[0.025] p-3">
                  <label className="text-xs font-medium text-[#EDEDEF]">Ảnh lớn (Large Image · hỗ trợ GIF)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={512}
                      value={currentRich.large_image}
                      onChange={(e) =>
                        updateRichSlot(currentRich.id, { large_image: e.target.value })
                      }
                      placeholder="https://... hoặc tải GIF/PNG"
                      className={`${GLASS_INPUT} min-w-0 flex-1 font-mono text-xs`}
                    />
                    <label
                      className={`${GLASS_BTN_SECONDARY} h-10 shrink-0 cursor-pointer px-3 text-xs ${
                        uploadingSlot === "large" ? "pointer-events-none opacity-50" : ""
                      }`}
                    >
                      <Upload size={13} />
                      <span>{uploadingSlot === "large" ? "..." : "Up GIF"}</span>
                      <input
                        type="file"
                        accept="image/gif,image/png,image/jpeg,image/webp"
                        onChange={(e) => void handleUploadImage("large", e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    maxLength={128}
                    value={currentRich.large_text}
                    onChange={(e) => updateRichSlot(currentRich.id, { large_text: e.target.value })}
                    placeholder="Chữ hiện khi di chuột (Hover text)"
                    className={`${GLASS_INPUT} h-9 text-xs`}
                  />
                  <input
                    type="text"
                    maxLength={512}
                    value={currentRich.large_url}
                    onChange={(e) => updateRichSlot(currentRich.id, { large_url: e.target.value })}
                    placeholder="Link khi bấm ảnh lớn (https://...)"
                    className={`${GLASS_INPUT} h-9 font-mono text-xs`}
                  />
                </div>

                <div className="space-y-2 rounded-xl border border-white/[0.10] bg-white/[0.025] p-3">
                  <label className="text-xs font-medium text-[#EDEDEF]">Ảnh nhỏ (Small Image · hỗ trợ GIF)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={512}
                      value={currentRich.small_image}
                      onChange={(e) =>
                        updateRichSlot(currentRich.id, { small_image: e.target.value })
                      }
                      placeholder="https://... hoặc tải GIF/PNG"
                      className={`${GLASS_INPUT} min-w-0 flex-1 font-mono text-xs`}
                    />
                    <label
                      className={`${GLASS_BTN_SECONDARY} h-10 shrink-0 cursor-pointer px-3 text-xs ${
                        uploadingSlot === "small" ? "pointer-events-none opacity-50" : ""
                      }`}
                    >
                      <Upload size={13} />
                      <span>{uploadingSlot === "small" ? "..." : "Up GIF"}</span>
                      <input
                        type="file"
                        accept="image/gif,image/png,image/jpeg,image/webp"
                        onChange={(e) => void handleUploadImage("small", e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    maxLength={128}
                    value={currentRich.small_text}
                    onChange={(e) => updateRichSlot(currentRich.id, { small_text: e.target.value })}
                    placeholder="Chữ hiện khi di chuột ảnh nhỏ"
                    className={`${GLASS_INPUT} h-9 text-xs`}
                  />
                  <input
                    type="text"
                    maxLength={512}
                    value={currentRich.small_url}
                    onChange={(e) => updateRichSlot(currentRich.id, { small_url: e.target.value })}
                    placeholder="Link khi bấm ảnh nhỏ (https://...)"
                    className={`${GLASS_INPUT} h-9 font-mono text-xs`}
                  />
                </div>
              </div>

              {/* Timestamps + Party + Application ID */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">Chế độ Bộ đếm giờ</label>
                  <select
                    value={currentRich.timestamp_mode}
                    onChange={(e) =>
                      updateRichSlot(currentRich.id, {
                        timestamp_mode: e.target.value as SiloTimestampMode,
                      })
                    }
                    className={GLASS_INPUT}
                  >
                    <option value="elapsed" className="bg-[#160D2A]">Đếm tăng (Elapsed)</option>
                    <option value="countdown" className="bg-[#160D2A]">Đếm ngược / Thanh tiến độ</option>
                    <option value="none" className="bg-[#160D2A]">Ẩn bộ đếm giờ</option>
                  </select>
                </div>

                {currentRich.timestamp_mode === "elapsed" || currentRich.timestamp_mode === "custom" ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#EDEDEF]">
                      Mốc bắt đầu (giây, VD: 3600 = 1h)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={315360000}
                      value={currentRich.start_offset_seconds}
                      onChange={(e) =>
                        updateRichSlot(currentRich.id, {
                          start_offset_seconds: Math.max(0, Math.trunc(Number(e.target.value) || 0)),
                        })
                      }
                      className={`${GLASS_INPUT} font-mono`}
                    />
                  </div>
                ) : currentRich.timestamp_mode === "countdown" ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#EDEDEF]">
                      Thời lượng (giây, VD: 215 = 3:35)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={10}
                        max={864000}
                        value={currentRich.end_offset_seconds || 180}
                        onChange={(e) =>
                          updateRichSlot(currentRich.id, {
                            end_offset_seconds: Math.max(10, Math.trunc(Number(e.target.value) || 180)),
                          })
                        }
                        className={`${GLASS_INPUT} font-mono`}
                      />
                      <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-[#C7CAD1]">
                        <input
                          type="checkbox"
                          checked={currentRich.timestamp_repeat}
                          onChange={(e) =>
                            updateRichSlot(currentRich.id, { timestamp_repeat: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#B8A9FF]"
                        />
                        <span>Lặp</span>
                      </label>
                    </div>
                  </div>
                ) : (
                  <div />
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">
                    Application ID (tùy chọn)
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={currentRich.application_id}
                    onChange={(e) =>
                      updateRichSlot(currentRich.id, { application_id: e.target.value })
                    }
                    placeholder="Snowflake 17–20 số"
                    className={`${GLASS_INPUT} font-mono`}
                  />
                </div>
              </div>

              {/* Party Size / Max */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">
                    Party hiện tại (0 = ẩn, VD: 2)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={currentRich.party_size}
                    onChange={(e) =>
                      updateRichSlot(currentRich.id, {
                        party_size: Math.max(0, Math.trunc(Number(e.target.value) || 0)),
                      })
                    }
                    className={`${GLASS_INPUT} font-mono`}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">
                    Party tối đa (0 = ẩn, VD: 4 → hiện &quot;2 trên 4&quot;)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={currentRich.party_max}
                    onChange={(e) =>
                      updateRichSlot(currentRich.id, {
                        party_max: Math.max(0, Math.trunc(Number(e.target.value) || 0)),
                      })
                    }
                    className={`${GLASS_INPUT} font-mono`}
                  />
                </div>
              </div>

              {/* Buttons (max 2) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#EDEDEF]">
                    Nút bấm Discord (tối đa 2 nút)
                  </label>
                  {currentRich.buttons.length < 2 ? (
                    <button
                      type="button"
                      onClick={() =>
                        updateRichSlot(currentRich.id, {
                          buttons: [...currentRich.buttons, { label: "", url: "https://" }],
                        })
                      }
                      className={`${GLASS_BTN_SECONDARY} h-8 px-3 text-xs`}
                    >
                      <Plus size={13} />
                      <span>Thêm nút</span>
                    </button>
                  ) : null}
                </div>
                {currentRich.buttons.map((btn: SiloPresenceButton, idx: number) => (
                  <div
                    key={idx}
                    className="grid gap-2 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)_auto]"
                  >
                    <input
                      type="text"
                      maxLength={32}
                      value={btn.label}
                      onChange={(e) =>
                        updateRichSlot(currentRich.id, {
                          buttons: currentRich.buttons.map((b, i) =>
                            i === idx ? { ...b, label: e.target.value } : b,
                          ),
                        })
                      }
                      placeholder={`Nhãn nút ${idx + 1}`}
                      className={GLASS_INPUT}
                    />
                    <input
                      type="text"
                      maxLength={512}
                      value={btn.url}
                      onChange={(e) =>
                        updateRichSlot(currentRich.id, {
                          buttons: currentRich.buttons.map((b, i) =>
                            i === idx ? { ...b, url: e.target.value } : b,
                          ),
                        })
                      }
                      placeholder="https://siloneedsleep.xyz/moonys"
                      className={`${GLASS_INPUT} font-mono text-xs`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateRichSlot(currentRich.id, {
                          buttons: currentRich.buttons.filter((_, i) => i !== idx),
                        })
                      }
                      className={`${GLASS_BTN_DANGER} h-10 px-3`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        /* ================================================================= */
        /* TRACK 2: CUSTOM STATUS SLOTS GRID + EDITOR                        */
        /* ================================================================= */
        <div className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {engine.status_slots.map((slot) => {
              const isSelected = currentStatus?.id === slot.id;
              const isStatic = engine.status_static_id === slot.id;
              const dot =
                ONLINE_STATUSES.find((o) => o.value === slot.online_status)?.color ?? "#23A55A";
              return (
                <div
                  key={slot.id}
                  onClick={() => onSelectStatusId(slot.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") onSelectStatusId(slot.id);
                  }}
                  className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-all ${
                    isSelected
                      ? "border-[#B8A9FF]/70 bg-[#B8A9FF]/[0.14]"
                      : "border-white/[0.12] bg-white/[0.035] hover:border-white/[0.24]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 truncate text-xs font-semibold text-[#EDEDEF]">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: dot }} />
                      {slot.config_name}
                    </span>
                    {isStatic ? (
                      <span className="rounded bg-[#B8A9FF]/25 px-1.5 py-0.5 font-mono text-[9.5px] text-[#DDD6FE]">
                        GHIM
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 truncate text-xs text-[#C7CAD1]">
                    {slot.emoji ? `${slot.emoji} ` : ""}
                    {slot.text || "(Trống)"}
                  </div>
                  <div
                    className="mt-3 flex items-center gap-1.5 border-t border-white/[0.08] pt-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...engine,
                          status_static_id: slot.id,
                          status_mode: engine.status_mode === "off" ? "static" : engine.status_mode,
                        })
                      }
                      className={`rounded-lg border px-2 py-1 text-[10.5px] ${
                        isStatic
                          ? "border-[#B8A9FF]/60 bg-[#B8A9FF]/20 text-[#EDEDEF]"
                          : "border-white/[0.12] bg-white/[0.04] text-[#A3A8B8] hover:text-white"
                      }`}
                    >
                      <Pin size={11} className="inline mr-1" />
                      {isStatic ? "Đang ghim" : "Ghim"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteStatusSlot(slot.id)}
                      className="ml-auto rounded-lg border border-[#F43F5E]/25 bg-[#F43F5E]/10 p-1 text-[#FDA4AF] hover:bg-[#F43F5E]/25"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => addStatusSlot()}
              className="flex min-h-[100px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/[0.18] bg-white/[0.02] p-4 text-xs text-[#A3A8B8] transition-colors hover:border-[#B8A9FF]/50 hover:bg-white/[0.05] hover:text-[#EDEDEF]"
            >
              <Plus size={18} />
              <span>Thêm Slot Custom Status</span>
            </button>
          </div>

          {currentStatus ? (
            <div className={`${GLASS_SUBCARD} space-y-4 p-4 sm:p-5`}>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">Tên Slot</label>
                  <input
                    type="text"
                    maxLength={48}
                    value={currentStatus.config_name}
                    onChange={(e) =>
                      updateStatusSlot(currentStatus.id, { config_name: e.target.value })
                    }
                    className={GLASS_INPUT}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">
                    Emoji (Unicode hoặc &lt;:name:id&gt; / &lt;a:name:id&gt;)
                  </label>
                  <input
                    type="text"
                    maxLength={64}
                    value={currentStatus.emoji}
                    onChange={(e) => updateStatusSlot(currentStatus.id, { emoji: e.target.value })}
                    placeholder="🌙 hoặc <:moonys:123456789012345678>"
                    className={`${GLASS_INPUT} font-mono text-xs`}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#EDEDEF]">Trạng thái Online</label>
                  <select
                    value={currentStatus.online_status}
                    onChange={(e) =>
                      updateStatusSlot(currentStatus.id, {
                        online_status: e.target.value as SiloPresenceStatus,
                      })
                    }
                    className={GLASS_INPUT}
                  >
                    {ONLINE_STATUSES.map((o) => (
                      <option key={o.value} value={o.value} className="bg-[#160D2A]">
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#EDEDEF]">
                  Nội dung Custom Status (hiển thị song song với Rich Presence)
                </label>
                <input
                  type="text"
                  maxLength={128}
                  value={currentStatus.text}
                  onChange={(e) => updateStatusSlot(currentStatus.id, { text: e.target.value })}
                  placeholder="siloneedsleep.xyz/moonys"
                  className={GLASS_INPUT}
                />
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
