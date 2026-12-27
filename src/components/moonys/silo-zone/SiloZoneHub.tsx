"use client";

import {
  AlertCircle,
  Bookmark,
  Check,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  Radio,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  Users,
  Video,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { TactileButton, TactileCard } from "@/components/nocturne";
import type {
  AdminSiloZoneConfig,
  PublicSiloZoneStatus,
  SiloPresenceButton,
  SiloPresencePreset,
  SiloPresenceStatus,
  SiloPresenceType,
} from "@/src/lib/silo-zone";
import { DiscordPresenceCard } from "./DiscordPresenceCard";

type SiloZoneHubProps = {
  initialStatus: PublicSiloZoneStatus;
  initialUnlocked?: boolean;
};

type FormDraft = {
  channel_id: string;
  auto_stream: boolean;
  alt_viewer_enabled: boolean;
  discord_token: string;
  alt_token: string;
  cf_cookie: string;
  clear_discord_token: boolean;
  clear_alt_token: boolean;
  clear_cf_cookie: boolean;
  total_stream_hours_override: string;
  presence_enabled: boolean;
  presence_status: SiloPresenceStatus;
  presence_type: SiloPresenceType;
  presence_name: string;
  presence_details: string;
  presence_state: string;
  presence_large_image: string;
  presence_small_image: string;
  presence_application_id: string;
  presence_stream_url: string;
  presence_buttons: SiloPresenceButton[];
  presets: SiloPresencePreset[];
};

const STATUS_OPTIONS: Array<{ value: SiloPresenceStatus; label: string; color: string }> = [
  { value: "online", label: "Trực tuyến", color: "#23A55A" },
  { value: "idle", label: "Vắng mặt", color: "#F0B232" },
  { value: "dnd", label: "Không làm phiền", color: "#F23F43" },
  { value: "invisible", label: "Ẩn danh", color: "#80848E" },
];

const TYPE_OPTIONS: Array<{ value: SiloPresenceType; label: string }> = [
  { value: 0, label: "Đang chơi (0)" },
  { value: 1, label: "Đang phát trực tiếp (1)" },
  { value: 2, label: "Đang nghe (2)" },
  { value: 3, label: "Đang xem (3)" },
  { value: 4, label: "Trạng thái tùy chỉnh (4)" },
  { value: 5, label: "Đang thi đấu (5)" },
];

function formatDurationHMS(secondsRaw: number): string {
  const sec = Math.max(0, Math.floor(secondsRaw));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function formatRelativeTime(iso: string | null, nowMs: number): string {
  if (!iso) return "Chưa có tín hiệu";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "Không xác định";
  const diff = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diff < 5) return "Vừa xong";
  if (diff < 60) return `${diff} giây trước`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  return `${hrs} giờ trước`;
}

function configToDraft(cfg: AdminSiloZoneConfig): FormDraft {
  return {
    channel_id: cfg.channel_id || "",
    auto_stream: Boolean(cfg.auto_stream),
    alt_viewer_enabled: Boolean(cfg.alt_viewer_enabled),
    discord_token: "",
    alt_token: "",
    cf_cookie: "",
    clear_discord_token: false,
    clear_alt_token: false,
    clear_cf_cookie: false,
    total_stream_hours_override: "",
    presence_enabled: Boolean(cfg.presence_enabled),
    presence_status: cfg.presence_status,
    presence_type: cfg.presence_type,
    presence_name: cfg.presence_name || "",
    presence_details: cfg.presence_details || "",
    presence_state: cfg.presence_state || "",
    presence_large_image: cfg.presence_large_image || "",
    presence_small_image: cfg.presence_small_image || "",
    presence_application_id: cfg.presence_application_id || "",
    presence_stream_url: cfg.presence_stream_url || "",
    presence_buttons: Array.isArray(cfg.presence_buttons)
      ? cfg.presence_buttons.slice(0, 2).map((b) => ({ label: b.label, url: b.url }))
      : [],
    presets: Array.isArray(cfg.presets) ? cfg.presets : [],
  };
}

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-lg border border-white/[0.08] bg-[#0B0D12] px-3.5 py-2.5 text-left transition-colors hover:border-white/[0.14]"
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-[#EDEDEF]">{label}</div>
        {description ? (
          <div className="mt-0.5 text-xs text-[#8A8F98]">{description}</div>
        ) : null}
      </div>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? "border-white/20 bg-[#B8A9FF]"
            : "border-white/[0.12] bg-white/[0.06]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
            checked ? "translate-x-[18px] bg-[#08090D]" : "translate-x-[2px] bg-[#8A8F98]"
          }`}
        />
      </span>
    </button>
  );
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-white/[0.08] bg-[#0B0D12] px-3 text-sm text-[#EDEDEF] placeholder:text-[#5E636E] outline-none transition-colors focus:border-white/[0.24]";

export function SiloZoneHub({
  initialStatus,
  initialUnlocked = false,
}: SiloZoneHubProps) {
  const [status, setStatus] = useState<PublicSiloZoneStatus>(initialStatus);
  const [tickNowMs, setTickNowMs] = useState(() => Date.now());
  const [displaySessionSec, setDisplaySessionSec] = useState(
    initialStatus.counted_session_seconds,
  );
  const [refreshing, setRefreshing] = useState(false);

  const [unlocked, setUnlocked] = useState(initialUnlocked);
  const [pinInput, setPinInput] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [config, setConfig] = useState<AdminSiloZoneConfig | null>(null);
  const [draft, setDraft] = useState<FormDraft | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [saving, setSaving] = useState(false);

  const [showMainToken, setShowMainToken] = useState(false);
  const [showAltToken, setShowAltToken] = useState(false);
  const [showCookie, setShowCookie] = useState(false);
  const [newPresetLabel, setNewPresetLabel] = useState("");
  const [uploadingSlot, setUploadingSlot] = useState<"large" | "small" | null>(null);

  const fetchStatus = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await fetch("/moonys/api/silo-zone/status", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as PublicSiloZoneStatus;
      setStatus(data);
      setDisplaySessionSec(data.counted_session_seconds);
      setTickNowMs(Date.now());
    } catch {
      // Keep last known snapshot on transient poll errors
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true);
    try {
      const res = await fetch("/moonys/api/silo-zone/config", { cache: "no-store" });
      if (res.status === 401) {
        setUnlocked(false);
        setConfig(null);
        setDraft(null);
        return;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error || "Không thể tải cấu hình Silo Zone.");
        return;
      }
      const data = (await res.json()) as AdminSiloZoneConfig;
      setUnlocked(true);
      setConfig(data);
      setDraft(configToDraft(data));
    } catch {
      toast.error("Lỗi mạng khi tải cấu hình.");
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  useEffect(() => {
    const poll = window.setInterval(() => {
      void fetchStatus(false);
    }, 10_000);
    return () => window.clearInterval(poll);
  }, [fetchStatus]);

  useEffect(() => {
    const tick = window.setInterval(() => {
      setTickNowMs(Date.now());
      setDisplaySessionSec((prev) =>
        status.live_state === "live" ? prev + 1 : status.counted_session_seconds,
      );
    }, 1000);
    return () => window.clearInterval(tick);
  }, [status.live_state, status.counted_session_seconds]);

  useEffect(() => {
    if (unlocked && !config) {
      void loadConfig();
    }
  }, [unlocked, config, loadConfig]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    const secret = pinInput.trim();
    if (!secret) {
      setAuthError("Vui lòng nhập mã PIN hoặc mật khẩu quản trị.");
      return;
    }
    setUnlocking(true);
    setAuthError(null);
    try {
      const res = await fetch("/moonys/api/silo-zone/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setAuthError(payload.error || "Không thể mở khóa quản trị.");
        return;
      }
      setPinInput("");
      setUnlocked(true);
      toast.success("Đã mở khóa bảng điều khiển Silo Zone.");
      await loadConfig();
    } catch {
      setAuthError("Lỗi kết nối khi xác thực.");
    } finally {
      setUnlocking(false);
    }
  }

  async function handleLock() {
    try {
      await fetch("/moonys/api/silo-zone/auth", { method: "DELETE" });
    } finally {
      setUnlocked(false);
      setConfig(null);
      setDraft(null);
      toast.success("Đã khóa bảng điều khiển Silo Zone.");
    }
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        channel_id: draft.channel_id.trim(),
        auto_stream: draft.auto_stream,
        alt_viewer_enabled: draft.alt_viewer_enabled,
        clear_discord_token: draft.clear_discord_token,
        clear_alt_token: draft.clear_alt_token,
        clear_cf_cookie: draft.clear_cf_cookie,
        presence_enabled: draft.presence_enabled,
        presence_status: draft.presence_status,
        presence_type: draft.presence_type,
        presence_name: draft.presence_name,
        presence_details: draft.presence_details,
        presence_state: draft.presence_state,
        presence_large_image: draft.presence_large_image,
        presence_small_image: draft.presence_small_image,
        presence_application_id: draft.presence_application_id,
        presence_stream_url: draft.presence_stream_url,
        presence_buttons: draft.presence_buttons.filter(
          (b) => b.label.trim() || b.url.trim(),
        ),
        presets: draft.presets,
      };
      if (draft.discord_token.trim()) payload.discord_token = draft.discord_token.trim();
      if (draft.alt_token.trim()) payload.alt_token = draft.alt_token.trim();
      if (draft.cf_cookie.trim()) payload.cf_cookie = draft.cf_cookie.trim();
      if (draft.total_stream_hours_override.trim() !== "") {
        payload.total_stream_hours_override = Number(draft.total_stream_hours_override);
      }

      const res = await fetch("/moonys/api/silo-zone/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as AdminSiloZoneConfig & {
        error?: string;
      };
      if (!res.ok) {
        if (res.status === 401) {
          setUnlocked(false);
          setConfig(null);
          setDraft(null);
        }
        toast.error(data.error || "Lưu cấu hình thất bại.");
        return;
      }
      setConfig(data);
      setDraft(configToDraft(data));
      toast.success(
        `Đã lưu v${data.config_version}. Host sẽ tự đồng bộ trong khoảng 10–15 giây.`,
      );
      void fetchStatus(false);
    } catch {
      toast.error("Lỗi kết nối khi lưu cấu hình.");
    } finally {
      setSaving(false);
    }
  }

  function applyPreset(preset: SiloPresencePreset) {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            presence_enabled: preset.presence_enabled,
            presence_status: preset.presence_status,
            presence_type: preset.presence_type,
            presence_name: preset.presence_name,
            presence_details: preset.presence_details,
            presence_state: preset.presence_state,
            presence_large_image: preset.presence_large_image,
            presence_small_image: preset.presence_small_image,
            presence_application_id:
              preset.presence_application_id || prev.presence_application_id,
            presence_stream_url: preset.presence_stream_url,
            presence_buttons: preset.presence_buttons
              .slice(0, 2)
              .map((b) => ({ label: b.label, url: b.url })),
          }
        : prev,
    );
    toast.success(`Đã áp dụng mẫu "${preset.label}". Bấm Lưu & Đồng bộ để gửi xuống host.`);
  }

  function saveCurrentAsPreset() {
    if (!draft) return;
    const label = newPresetLabel.trim();
    if (!label) {
      toast.error("Nhập tên mẫu trước khi lưu Preset.");
      return;
    }
    const id = `custom-${Date.now().toString(36)}`;
    const nextPreset: SiloPresencePreset = {
      id,
      label: label.slice(0, 48),
      presence_enabled: draft.presence_enabled,
      presence_status: draft.presence_status,
      presence_type: draft.presence_type,
      presence_name: draft.presence_name,
      presence_details: draft.presence_details,
      presence_state: draft.presence_state,
      presence_large_image: draft.presence_large_image,
      presence_small_image: draft.presence_small_image,
      presence_application_id: draft.presence_application_id,
      presence_stream_url: draft.presence_stream_url,
      presence_buttons: draft.presence_buttons.slice(0, 2).map((b) => ({ ...b })),
    };
    setDraft({
      ...draft,
      presets: [...draft.presets.slice(0, 15), nextPreset],
    });
    setNewPresetLabel("");
    toast.success(`Đã thêm mẫu "${nextPreset.label}". Bấm Lưu & Đồng bộ để ghi vào DB.`);
  }

  function removePreset(id: string) {
    setDraft((prev) =>
      prev ? { ...prev, presets: prev.presets.filter((p) => p.id !== id) } : prev,
    );
  }

  function updateButton(index: number, patch: Partial<SiloPresenceButton>) {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = prev.presence_buttons.map((b, i) =>
        i === index ? { ...b, ...patch } : b,
      );
      return { ...prev, presence_buttons: next };
    });
  }

  function addButton() {
    setDraft((prev) => {
      if (!prev || prev.presence_buttons.length >= 2) return prev;
      return {
        ...prev,
        presence_buttons: [...prev.presence_buttons, { label: "", url: "https://" }],
      };
    });
  }

  function removeButton(index: number) {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        presence_buttons: prev.presence_buttons.filter((_, i) => i !== index),
      };
    });
  }

  async function handleUploadImage(
    slot: "large" | "small",
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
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
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        toast.error(data.error || "Tải ảnh/GIF thất bại.");
        return;
      }
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              ...(slot === "large"
                ? { presence_large_image: data.url! }
                : { presence_small_image: data.url! }),
            }
          : prev,
      );
      toast.success("Đã tải ảnh/GIF lên thành công. Bấm Lưu & Đồng bộ để áp dụng.");
    } catch {
      toast.error("Lỗi kết nối khi tải ảnh/GIF.");
    } finally {
      setUploadingSlot(null);
    }
  }

  const liveBadge = (() => {
    switch (status.live_state) {
      case "live":
        return {
          label: `Đang Live · ${status.viewers} người xem`,
          dotColor: "#F23F43",
          cls: "border-[#F23F43]/35 bg-[#F23F43]/12 text-[#FECACA]",
        };
      case "paused":
        return {
          label: "Tạm dừng - 0 người xem",
          dotColor: "#F0B232",
          cls: "border-[#F0B232]/35 bg-[#F0B232]/12 text-[#FDE68A]",
        };
      case "standby":
        return {
          label: "Trực tuyến · Chờ Go Live",
          dotColor: "#23A55A",
          cls: "border-[#23A55A]/35 bg-[#23A55A]/12 text-[#A7F3D0]",
        };
      default:
        return {
          label: "Offline",
          dotColor: "#80848E",
          cls: "border-white/[0.10] bg-white/[0.04] text-[#8A8F98]",
        };
    }
  })();

  const previewSource = draft
    ? {
        presenceEnabled: draft.presence_enabled,
        status: draft.presence_status,
        type: draft.presence_type,
        name: draft.presence_name,
        details: draft.presence_details,
        state: draft.presence_state,
        largeImage: draft.presence_large_image,
        smallImage: draft.presence_small_image,
        applicationId: draft.presence_application_id,
        streamUrl: draft.presence_stream_url,
        buttons: draft.presence_buttons,
        isLivePreview: true,
      }
    : {
        presenceEnabled: status.presence.presence_enabled,
        status: status.presence.presence_status,
        type: status.presence.presence_type,
        name: status.presence.presence_name,
        details: status.presence.presence_details,
        state: status.presence.presence_state,
        largeImage: status.presence.presence_large_image,
        smallImage: status.presence.presence_small_image,
        applicationId: status.presence.presence_application_id,
        streamUrl: status.presence.presence_stream_url,
        buttons: status.presence.presence_buttons,
        isLivePreview: false,
      };

  const tier = status.tier_progress;

  return (
    <div className="mx-auto w-full max-w-[1180px] space-y-6 pb-8">
      {/* Page Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#8A8F98]">
            <Radio size={13} strokeWidth={1.5} />
            <span>Silo Zone · AutoBadge &amp; Presence</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EDEDEF] sm:text-[28px]">
            Trung tâm điều phối Silo Zone
          </h1>
          <p className="max-w-2xl text-sm text-[#8A8F98]">
            Theo dõi phiên Go Live, tiến độ huy hiệu Stream và đồng bộ Custom Presence trực tiếp tới host Pterodactyl 24/7.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${liveBadge.cls}`}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: liveBadge.dotColor }}
            />
            {liveBadge.label}
          </span>
          <TactileButton
            variant="secondary"
            size="sm"
            onClick={() => void fetchStatus(true)}
            disabled={refreshing}
          >
            <RefreshCw
              size={13.5}
              strokeWidth={1.5}
              className={refreshing ? "animate-spin" : undefined}
            />
            <span>Làm mới</span>
          </TactileButton>
        </div>
      </header>

      {/* Public View: Status + Discord Presence Preview */}
      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.95fr)]">
        <div className="space-y-5">
          {/* Live Telemetry Card */}
          <TactileCard className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
              <div>
                <h2 className="text-base font-semibold text-[#EDEDEF]">
                  Trạng thái thời gian thực
                </h2>
                <p className="mt-0.5 text-xs text-[#8A8F98]">
                  Cập nhật gần nhất:{" "}
                  <span className="font-mono text-[#EDEDEF]">
                    {formatRelativeTime(status.last_heartbeat_at, tickNowMs)}
                  </span>{" "}
                  · Quá 45s không heartbeat tự chuyển Offline
                </p>
              </div>
              <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-[#8A8F98]">
                v{status.config_version}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-white/[0.06] bg-[#0B0D12] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-[#8A8F98]">
                  <Users size={13} strokeWidth={1.5} />
                  <span>Người xem VC</span>
                </div>
                <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-[#EDEDEF]">
                  {status.viewers}
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.06] bg-[#0B0D12] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-[#8A8F98]">
                  <Clock size={13} strokeWidth={1.5} />
                  <span>Phiên hiện tại</span>
                </div>
                <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-[#EDEDEF]">
                  {formatDurationHMS(displaySessionSec)}
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.06] bg-[#0B0D12] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-[#8A8F98]">
                  <Video size={13} strokeWidth={1.5} />
                  <span>Tổng giờ tích lũy</span>
                </div>
                <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-[#EDEDEF]">
                  {status.total_stream_hours.toFixed(2)}h
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.06] bg-[#0B0D12] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-[#8A8F98]">
                  <ShieldCheck size={13} strokeWidth={1.5} />
                  <span>Acc phụ</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-sm font-medium text-[#EDEDEF]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: status.alt_viewer_online ? "#23A55A" : "#80848E",
                    }}
                  />
                  <span>{status.alt_viewer_online ? "Đang xem" : "Ngoại tuyến"}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#8A8F98]">
              <span>
                Kênh thoại:{" "}
                <span className="font-mono text-[#EDEDEF]">
                  {status.channel_name
                    ? `#${status.channel_name}`
                    : status.channel_id
                      ? status.channel_id
                      : "Chưa cấu hình"}
                </span>
              </span>
              <span>
                Auto Stream:{" "}
                <span className="text-[#EDEDEF]">
                  {status.auto_stream ? "Bật" : "Tắt"}
                </span>
              </span>
              <span>
                Alt Viewer (Op 20):{" "}
                <span className="text-[#EDEDEF]">
                  {status.alt_viewer_enabled ? "Bật" : "Tắt"}
                </span>
              </span>
            </div>

            {status.last_error ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#F43F5E]/25 bg-[#F43F5E]/[0.06] px-3.5 py-2.5 text-xs text-[#FDA4AF]">
                <AlertCircle size={15} strokeWidth={1.5} className="mt-0.5 shrink-0" />
                <div className="min-w-0 break-words">
                  <strong className="font-medium text-[#FECACA]">Cảnh báo gần nhất:</strong>{" "}
                  {status.last_error}
                </div>
              </div>
            ) : null}
          </TactileCard>

          {/* Stream Badge Tier Progress */}
          <TactileCard className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#EDEDEF]">
                  Tiến độ huy hiệu Stream Discord
                </h2>
                <p className="mt-0.5 text-xs text-[#8A8F98]">
                  {tier.currentTier
                    ? `Đang ở Cấp ${tier.currentTier.tier} · ${tier.currentTier.name} (${tier.currentTier.hours.toLocaleString("vi-VN")} giờ)`
                    : "Chưa mở khóa Cấp 1 (Newcomer · 1 giờ)"}
                </p>
              </div>
              <div className="text-right font-mono text-xs tabular-nums">
                {tier.nextTier ? (
                  <span className="text-[#EDEDEF]">
                    Còn {tier.hoursRemaining.toLocaleString("vi-VN")}h tới{" "}
                    {tier.nextTier.name}
                  </span>
                ) : (
                  <span className="text-[#A7F3D0]">Đã đạt mốc tối đa</span>
                )}
              </div>
            </div>

            <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-[#B8A9FF] transition-all duration-500"
                style={{ width: `${Math.max(0, Math.min(100, tier.progressPercent))}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {tier.tiers.map((item) => (
                <div
                  key={item.tier}
                  className={`rounded-lg border px-2.5 py-2 text-xs ${
                    item.unlocked
                      ? "border-white/[0.16] bg-white/[0.05] text-[#EDEDEF]"
                      : "border-white/[0.06] bg-[#0B0D12] text-[#8A8F98]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 font-mono text-[10.5px]">
                    <span>Cấp {item.tier}</span>
                    {item.unlocked ? (
                      <Check size={12} strokeWidth={1.75} className="text-[#B8A9FF]" />
                    ) : null}
                  </div>
                  <div className="mt-0.5 truncate font-medium">{item.name}</div>
                  <div className="font-mono text-[10.5px] opacity-75">
                    {item.hours.toLocaleString("vi-VN")}h
                  </div>
                </div>
              ))}
            </div>
          </TactileCard>
        </div>

        {/* Right Column: Discord Presence Preview */}
        <aside className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-sm font-medium text-[#EDEDEF]">
              Discord Presence Preview
            </h2>
            <span className="font-mono text-[11px] text-[#8A8F98]">
              {draft ? "Đồng bộ bản nháp" : "Dữ liệu thực tế"}
            </span>
          </div>
          <DiscordPresenceCard
            {...previewSource}
            userTag={status.presence.user_tag}
            displayName={status.presence.display_name}
            avatarUrl={status.presence.avatar_url}
            startedAt={status.presence.started_at}
            isHostOnline={status.is_online}
            isStreamActive={status.live_state === "live"}
          />
        </aside>
      </section>

      {/* Admin Panel */}
      <section aria-label="Bảng điều khiển quản trị Silo Zone">
        {!unlocked ? (
          <TactileCard className="p-5 sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#EDEDEF]">
                  <Lock size={15} strokeWidth={1.5} className="text-[#8A8F98]" />
                  <span>Khu vực quản trị cấu hình</span>
                </div>
                <p className="text-xs text-[#8A8F98]">
                  Nhập mã PIN hoặc mật khẩu quản trị (<code>SILO_ADMIN_SECRET</code>) để chỉnh Channel ID, token mã hóa AES-256-GCM và Custom Presence.
                </p>
              </div>

              <form onSubmit={(e) => void handleUnlock(e)} className="flex w-full max-w-md flex-col gap-2 sm:flex-row">
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Nhập mã PIN / mật khẩu admin..."
                  autoComplete="current-password"
                  className={INPUT_CLASS}
                />
                <TactileButton
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={unlocking}
                  className="shrink-0"
                >
                  <Unlock size={14} strokeWidth={1.5} />
                  <span>{unlocking ? "Đang mở..." : "Mở khóa"}</span>
                </TactileButton>
              </form>
            </div>
            {authError ? (
              <p className="mt-3 text-xs text-[#FDA4AF]">{authError}</p>
            ) : null}
          </TactileCard>
        ) : (
          <TactileCard className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-base font-semibold text-[#EDEDEF]">
                  <KeyRound size={16} strokeWidth={1.5} className="text-[#B8A9FF]" />
                  <span>Bảng điều khiển Silo Zone</span>
                </div>
                <p className="text-xs text-[#8A8F98]">
                  Phiên bản cấu hình:{" "}
                  <span className="font-mono text-[#EDEDEF]">
                    v{config?.config_version ?? status.config_version}
                  </span>{" "}
                  · Thay đổi tự đồng bộ sang Pterodactyl sau ~10–15 giây (không cần restart).
                </p>
              </div>
              <TactileButton
                variant="secondary"
                size="sm"
                onClick={() => void handleLock()}
              >
                <Lock size={13.5} strokeWidth={1.5} />
                <span>Khóa lại</span>
              </TactileButton>
            </div>

            {loadingConfig || !draft || !config ? (
              <div className="py-12 text-center text-sm text-[#8A8F98]">
                Đang tải cấu hình từ MongoDB...
              </div>
            ) : (
              <div className="mt-6 space-y-8">
                {/* Group 1: AutoBadge & Encrypted Secrets */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="space-y-4">
                    <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8A8F98]">
                      AutoBadge Go Live
                    </h3>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Channel ID (hoặc dán link kênh thoại Discord)
                      </label>
                      <input
                        type="text"
                        value={draft.channel_id}
                        onChange={(e) =>
                          setDraft({ ...draft, channel_id: e.target.value })
                        }
                        placeholder="Ví dụ: 123456789012345678"
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>

                    <div className="grid gap-2.5">
                      <ToggleSwitch
                        checked={draft.auto_stream}
                        onChange={(next) => setDraft({ ...draft, auto_stream: next })}
                        label="Auto Stream (Tự động Go Live)"
                        description="Tự vào kênh thoại và phát Go Live ngay khi host khởi động."
                      />
                      <ToggleSwitch
                        checked={draft.alt_viewer_enabled}
                        onChange={(next) =>
                          setDraft({ ...draft, alt_viewer_enabled: next })
                        }
                        label="Alt Viewer (Acc phụ tự xem Opcode 20)"
                        description="Dùng token acc phụ vào chung kênh thoại để stream luôn được tính giờ."
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Đồng bộ mốc tổng giờ (tùy chọn)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={draft.total_stream_hours_override}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            total_stream_hours_override: e.target.value,
                          })
                        }
                        placeholder={`Hiện tại: ${config.total_stream_hours.toFixed(2)} giờ (để trống = giữ nguyên)`}
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8A8F98]">
                      Xác thực mã hóa AES-256-GCM
                    </h3>

                    {/* Main Token */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#EDEDEF]">Main Discord Token</span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-[10.5px] ${
                              config.has_token && !draft.clear_discord_token
                                ? "text-[#A7F3D0]"
                                : "text-[#8A8F98]"
                            }`}
                          >
                            {draft.clear_discord_token
                              ? "Sẽ xóa khi lưu"
                              : config.has_token
                                ? "Đã lưu mã hóa"
                                : "Chưa cài"}
                          </span>
                          {config.has_token ? (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  clear_discord_token: !draft.clear_discord_token,
                                  discord_token: "",
                                })
                              }
                              className="text-[11px] text-[#FDA4AF] hover:underline"
                            >
                              {draft.clear_discord_token ? "Hoàn tác" : "Xóa"}
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <div className="relative">
                        <input
                          type={showMainToken ? "text" : "password"}
                          value={draft.discord_token}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              discord_token: e.target.value,
                              clear_discord_token: false,
                            })
                          }
                          placeholder="Để trống = giữ nguyên token cũ"
                          autoComplete="new-password"
                          className={`${INPUT_CLASS} pr-10 font-mono`}
                        />
                        <button
                          type="button"
                          aria-label="Hiện hoặc ẩn token chính"
                          onClick={() => setShowMainToken((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A8F98] hover:text-[#EDEDEF]"
                        >
                          {showMainToken ? (
                            <EyeOff size={15} strokeWidth={1.5} />
                          ) : (
                            <Eye size={15} strokeWidth={1.5} />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Alt Token */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#EDEDEF]">Alt Viewer Token</span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-[10.5px] ${
                              config.has_alt_token && !draft.clear_alt_token
                                ? "text-[#A7F3D0]"
                                : "text-[#8A8F98]"
                            }`}
                          >
                            {draft.clear_alt_token
                              ? "Sẽ xóa khi lưu"
                              : config.has_alt_token
                                ? "Đã lưu mã hóa"
                                : "Chưa cài"}
                          </span>
                          {config.has_alt_token ? (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  clear_alt_token: !draft.clear_alt_token,
                                  alt_token: "",
                                })
                              }
                              className="text-[11px] text-[#FDA4AF] hover:underline"
                            >
                              {draft.clear_alt_token ? "Hoàn tác" : "Xóa"}
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <div className="relative">
                        <input
                          type={showAltToken ? "text" : "password"}
                          value={draft.alt_token}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              alt_token: e.target.value,
                              clear_alt_token: false,
                            })
                          }
                          placeholder="Để trống = giữ nguyên token acc phụ"
                          autoComplete="new-password"
                          className={`${INPUT_CLASS} pr-10 font-mono`}
                        />
                        <button
                          type="button"
                          aria-label="Hiện hoặc ẩn token acc phụ"
                          onClick={() => setShowAltToken((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A8F98] hover:text-[#EDEDEF]"
                        >
                          {showAltToken ? (
                            <EyeOff size={15} strokeWidth={1.5} />
                          ) : (
                            <Eye size={15} strokeWidth={1.5} />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* CF Cookie */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#EDEDEF]">
                          cf_clearance Cookie
                        </span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-[10.5px] ${
                              config.has_cookie && !draft.clear_cf_cookie
                                ? "text-[#A7F3D0]"
                                : "text-[#8A8F98]"
                            }`}
                          >
                            {draft.clear_cf_cookie
                              ? "Sẽ xóa khi lưu"
                              : config.has_cookie
                                ? "Đã lưu mã hóa"
                                : "Tùy chọn"}
                          </span>
                          {config.has_cookie ? (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  clear_cf_cookie: !draft.clear_cf_cookie,
                                  cf_cookie: "",
                                })
                              }
                              className="text-[11px] text-[#FDA4AF] hover:underline"
                            >
                              {draft.clear_cf_cookie ? "Hoàn tác" : "Xóa"}
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <div className="relative">
                        <input
                          type={showCookie ? "text" : "password"}
                          value={draft.cf_cookie}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              cf_cookie: e.target.value,
                              clear_cf_cookie: false,
                            })
                          }
                          placeholder="Để trống = giữ nguyên cookie cũ"
                          autoComplete="new-password"
                          className={`${INPUT_CLASS} pr-10 font-mono`}
                        />
                        <button
                          type="button"
                          aria-label="Hiện hoặc ẩn cookie"
                          onClick={() => setShowCookie((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A8F98] hover:text-[#EDEDEF]"
                        >
                          {showCookie ? (
                            <EyeOff size={15} strokeWidth={1.5} />
                          ) : (
                            <Eye size={15} strokeWidth={1.5} />
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="text-[11.5px] text-[#8A8F98]">
                      Mọi token/cookie được mã hóa phía máy chủ bằng <code>SILO_ENCRYPTION_KEY</code> trước khi ghi DB và không bao giờ trả ngược về trình duyệt.
                    </p>
                  </div>
                </div>

                {/* Group 2: Custom Presence Editor + Presets */}
                <div className="space-y-5 border-t border-white/[0.08] pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8A8F98]">
                        Custom Presence Editor (Opcode 3)
                      </h3>
                      <p className="mt-1 text-xs text-[#8A8F98]">
                        Áp dụng thẳng trên kết nối Gateway của streamer — đổi trạng thái ngay mà không ngắt Go Live.
                      </p>
                    </div>
                  </div>

                  {/* Presets Bar */}
                  <div className="space-y-2.5 rounded-lg border border-white/[0.06] bg-[#0B0D12] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#EDEDEF]">
                      <Bookmark size={13.5} strokeWidth={1.5} className="text-[#8A8F98]" />
                      <span>Presets 1-Click</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {draft.presets.map((preset) => (
                        <div
                          key={preset.id}
                          className="inline-flex items-center overflow-hidden rounded-lg border border-white/[0.08] bg-[#11131A]"
                        >
                          <button
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className="px-3 py-1.5 text-xs font-medium text-[#EDEDEF] transition-colors hover:bg-white/[0.06]"
                          >
                            {preset.label}
                          </button>
                          <button
                            type="button"
                            aria-label={`Xóa mẫu ${preset.label}`}
                            onClick={() => removePreset(preset.id)}
                            className="border-l border-white/[0.06] px-2 py-1.5 text-[#8A8F98] transition-colors hover:bg-[#F43F5E]/15 hover:text-[#FDA4AF]"
                          >
                            <Trash2 size={12} strokeWidth={1.5} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                      <input
                        type="text"
                        value={newPresetLabel}
                        onChange={(e) => setNewPresetLabel(e.target.value)}
                        placeholder="Tên mẫu mới (ví dụ: Treo Đêm)..."
                        className="h-9 flex-1 rounded-lg border border-white/[0.08] bg-[#11131A] px-3 text-xs text-[#EDEDEF] placeholder:text-[#5E636E] outline-none focus:border-white/[0.22]"
                      />
                      <TactileButton
                        variant="secondary"
                        size="sm"
                        onClick={saveCurrentAsPreset}
                        className="h-9 shrink-0"
                      >
                        <Plus size={13.5} strokeWidth={1.5} />
                        <span>Lưu thành mẫu</span>
                      </TactileButton>
                    </div>
                  </div>

                  <ToggleSwitch
                    checked={draft.presence_enabled}
                    onChange={(next) => setDraft({ ...draft, presence_enabled: next })}
                    label="Bật Custom Presence"
                    description="Gửi Activity tùy chỉnh kèm trạng thái trực tuyến lên tài khoản chính."
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Trạng thái hiển thị
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {STATUS_OPTIONS.map((opt) => {
                          const active = draft.presence_status === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                setDraft({ ...draft, presence_status: opt.value })
                              }
                              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                                active
                                  ? "border-white/[0.24] bg-white/[0.08] text-[#EDEDEF]"
                                  : "border-white/[0.08] bg-[#0B0D12] text-[#8A8F98] hover:border-white/[0.14]"
                              }`}
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: opt.color }}
                              />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Loại hoạt động
                      </label>
                      <select
                        value={draft.presence_type}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            presence_type: Number(e.target.value) as SiloPresenceType,
                          })
                        }
                        className={INPUT_CLASS}
                      >
                        {TYPE_OPTIONS.map((opt) => (
                          <option
                            key={opt.value}
                            value={opt.value}
                            className="bg-[#11131A] text-[#EDEDEF]"
                          >
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Tên hoạt động (Name)
                      </label>
                      <input
                        type="text"
                        maxLength={128}
                        value={draft.presence_name}
                        onChange={(e) =>
                          setDraft({ ...draft, presence_name: e.target.value })
                        }
                        placeholder="Moonys Hub"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Chi tiết (Details)
                      </label>
                      <input
                        type="text"
                        maxLength={128}
                        value={draft.presence_details}
                        onChange={(e) =>
                          setDraft({ ...draft, presence_details: e.target.value })
                        }
                        placeholder="Silo Zone · AutoBadge 24/7"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Trạng thái phụ (State)
                      </label>
                      <input
                        type="text"
                        maxLength={128}
                        value={draft.presence_state}
                        onChange={(e) =>
                          setDraft({ ...draft, presence_state: e.target.value })
                        }
                        placeholder="siloneedsleep.xyz/moonys"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Ảnh lớn (URL https://, mã mp:... hoặc tải ảnh/GIF)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={512}
                          value={draft.presence_large_image}
                          onChange={(e) =>
                            setDraft({ ...draft, presence_large_image: e.target.value })
                          }
                          placeholder="https://... hoặc tải file .gif / .png"
                          className={`${INPUT_CLASS} min-w-0 flex-1 font-mono text-xs`}
                        />
                        <label
                          className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.08] border-t-white/[0.16] bg-[#11131A] px-3 text-xs font-medium text-[#EDEDEF] transition-colors hover:border-white/[0.16] hover:bg-[#171A24] ${
                            uploadingSlot === "large" ? "pointer-events-none opacity-50" : ""
                          }`}
                        >
                          <Upload size={13.5} strokeWidth={1.5} />
                          <span>{uploadingSlot === "large" ? "Đang tải..." : "Up GIF"}</span>
                          <input
                            type="file"
                            accept="image/gif,image/png,image/jpeg,image/webp"
                            onChange={(e) => void handleUploadImage("large", e)}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Ảnh nhỏ (góc dưới phải · hỗ trợ GIF)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={512}
                          value={draft.presence_small_image}
                          onChange={(e) =>
                            setDraft({ ...draft, presence_small_image: e.target.value })
                          }
                          placeholder="https://... hoặc tải file .gif / .png"
                          className={`${INPUT_CLASS} min-w-0 flex-1 font-mono text-xs`}
                        />
                        <label
                          className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.08] border-t-white/[0.16] bg-[#11131A] px-3 text-xs font-medium text-[#EDEDEF] transition-colors hover:border-white/[0.16] hover:bg-[#171A24] ${
                            uploadingSlot === "small" ? "pointer-events-none opacity-50" : ""
                          }`}
                        >
                          <Upload size={13.5} strokeWidth={1.5} />
                          <span>{uploadingSlot === "small" ? "Đang tải..." : "Up GIF"}</span>
                          <input
                            type="file"
                            accept="image/gif,image/png,image/jpeg,image/webp"
                            onChange={(e) => void handleUploadImage("small", e)}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Application ID (khuyến nghị khi dùng ảnh ngoài / nút bấm)
                      </label>
                      <input
                        type="text"
                        maxLength={32}
                        value={draft.presence_application_id}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            presence_application_id: e.target.value,
                          })
                        }
                        placeholder="Snowflake 17–20 chữ số"
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Stream URL (chỉ dùng cho loại Streaming = 1)
                      </label>
                      <input
                        type="text"
                        maxLength={256}
                        value={draft.presence_stream_url}
                        onChange={(e) =>
                          setDraft({ ...draft, presence_stream_url: e.target.value })
                        }
                        placeholder="https://www.twitch.tv/..."
                        className={`${INPUT_CLASS} font-mono text-xs`}
                      />
                    </div>
                  </div>

                  {/* Presence Buttons */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Nút bấm Discord (tối đa 2 nút)
                      </label>
                      {draft.presence_buttons.length < 2 ? (
                        <TactileButton
                          variant="secondary"
                          size="sm"
                          onClick={addButton}
                        >
                          <Plus size={13} strokeWidth={1.5} />
                          <span>Thêm nút</span>
                        </TactileButton>
                      ) : null}
                    </div>
                    {draft.presence_buttons.length === 0 ? (
                      <p className="text-xs text-[#8A8F98]">
                        Chưa có nút bấm nào. Bạn có thể thêm tối đa 2 nút liên kết.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {draft.presence_buttons.map((btn, idx) => (
                          <div
                            key={idx}
                            className="grid gap-2 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)_auto]"
                          >
                            <input
                              type="text"
                              maxLength={32}
                              value={btn.label}
                              onChange={(e) =>
                                updateButton(idx, { label: e.target.value })
                              }
                              placeholder={`Nhãn nút ${idx + 1}`}
                              className={INPUT_CLASS}
                            />
                            <input
                              type="text"
                              maxLength={512}
                              value={btn.url}
                              onChange={(e) => updateButton(idx, { url: e.target.value })}
                              placeholder="https://siloneedsleep.xyz/moonys"
                              className={`${INPUT_CLASS} font-mono text-xs`}
                            />
                            <TactileButton
                              variant="danger"
                              size="md"
                              onClick={() => removeButton(idx)}
                              aria-label={`Xóa nút ${idx + 1}`}
                            >
                              <Trash2 size={14} strokeWidth={1.5} />
                            </TactileButton>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Single Primary Save CTA */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
                  <div className="text-xs text-[#8A8F98]">
                    Bấm lưu sẽ tăng <code>config_version</code> lên{" "}
                    <span className="font-mono text-[#EDEDEF]">
                      v{config.config_version + 1}
                    </span>
                    . Host tự áp dụng trong vòng ~10–15s.
                  </div>
                  <TactileButton
                    variant="primary"
                    size="lg"
                    onClick={() => void handleSave()}
                    disabled={saving}
                  >
                    <Save size={15} strokeWidth={1.5} />
                    <span>{saving ? "Đang lưu & đồng bộ..." : "Lưu & Đồng bộ"}</span>
                  </TactileButton>
                </div>
              </div>
            )}
          </TactileCard>
        )}
      </section>
    </div>
  );
}
