"use client";

import {
  AlertCircle,
  CalendarClock,
  Check,
  Clock,
  Coins,
  Crown,
  Eye,
  EyeOff,
  Gamepad2,
  Headphones,
  Info,
  KeyRound,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type {
  AdminSiloZoneConfig,
  PublicSiloZoneStatus,
  SiloPresenceEngineConfig,
} from "@/src/lib/silo-zone";
import type { SiloSubscriptionStatus } from "@/src/lib/silo-zone-subscription";
import { AutoPresenceStudio } from "./AutoPresenceStudio";
import { DiscordPresenceCard } from "./DiscordPresenceCard";

type SiloZoneHubProps = {
  initialStatus: PublicSiloZoneStatus;
  initialSubscription: SiloSubscriptionStatus;
  initialWallet: number;
  initialInfiniteBalance?: boolean;
};

type FormDraft = {
  channel_id: string;
  auto_stream: boolean;
  auto_stop_on_max_badge: boolean;
  voice_keeper_enabled: boolean;
  voice_keeper_channel_id: string;
  voice_keeper_self_mute: boolean;
  voice_keeper_self_deaf: boolean;
  voice_keeper_op20_enabled: boolean;
  voice_keeper_token: string;
  clear_voice_keeper_token: boolean;
  discord_token: string;
  cf_cookie: string;
  game_fingerprint: string;
  clear_discord_token: boolean;
  clear_cf_cookie: boolean;
  clear_game_fingerprint: boolean;
  total_stream_hours_override: string;
  total_game_hours_override: string;
  game_playtime_enabled: boolean;
  game_interval_minutes: number;
  game_batch_count: number;
  game_hours_per_game: number;
  game_claim_count: number;
  game_claim_hours: number;
  presence_engine: SiloPresenceEngineConfig;
};

const GLASS_SUBCARD =
  "rounded-2xl border border-white/[0.13] border-t-white/[0.24] bg-white/[0.045] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]";

const GLASS_INPUT =
  "h-10 w-full rounded-xl border border-white/[0.14] border-t-white/[0.22] bg-white/[0.05] px-3.5 text-sm text-[#EDEDEF] placeholder:text-[#8A8F98]/70 backdrop-blur-md outline-none transition-colors focus:border-white/[0.32] focus:bg-white/[0.08]";

const GLASS_BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.15] border-t-white/[0.26] bg-white/[0.06] text-[#EDEDEF] backdrop-blur-md transition-[background-color,border-color,transform] duration-150 hover:border-white/[0.26] hover:bg-white/[0.12] active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45";

const GLASS_BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-[#B8A9FF] font-medium text-[#08090D] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_28px_rgba(184,169,255,0.22)] transition-[background-color,transform] duration-150 hover:bg-[#C6B9FF] active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45";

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
    auto_stop_on_max_badge: cfg.auto_stop_on_max_badge !== false,
    voice_keeper_enabled: Boolean(cfg.voice_keeper_enabled),
    voice_keeper_channel_id: cfg.voice_keeper_channel_id || "",
    voice_keeper_self_mute: cfg.voice_keeper_self_mute !== false,
    voice_keeper_self_deaf: Boolean(cfg.voice_keeper_self_deaf),
    voice_keeper_op20_enabled: cfg.voice_keeper_op20_enabled !== false,
    voice_keeper_token: "",
    clear_voice_keeper_token: false,
    discord_token: "",
    cf_cookie: "",
    game_fingerprint: "",
    clear_discord_token: false,
    clear_cf_cookie: false,
    clear_game_fingerprint: false,
    total_stream_hours_override: "",
    total_game_hours_override: "",
    game_playtime_enabled: Boolean(cfg.game_playtime_enabled),
    game_interval_minutes: cfg.game_interval_minutes ?? 15,
    game_batch_count: cfg.game_batch_count ?? 1,
    game_hours_per_game: cfg.game_hours_per_game ?? 1,
    game_claim_count: cfg.game_claim_count ?? 5,
    game_claim_hours: cfg.game_claim_hours ?? 1,
    presence_engine: cfg.presence_engine,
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
      className={`${GLASS_SUBCARD} flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-white/[0.075]`}
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-[#EDEDEF]">{label}</div>
        {description ? (
          <div className="mt-0.5 text-xs text-[#A3A8B8]">{description}</div>
        ) : null}
      </div>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? "border-white/30 bg-[#B8A9FF]"
            : "border-white/[0.18] bg-white/[0.08]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
            checked ? "translate-x-[18px] bg-[#08090D]" : "translate-x-[2px] bg-[#C7CAD1]"
          }`}
        />
      </span>
    </button>
  );
}

export function SiloZoneHub({
  initialStatus,
  initialSubscription,
  initialWallet,
  initialInfiniteBalance = false,
}: SiloZoneHubProps) {
  const [subscription, setSubscription] = useState<SiloSubscriptionStatus>(initialSubscription);
  const brandName = subscription.is_owner ? "Silo Zone" : "Playground";
  const [wallet, setWallet] = useState<number>(initialWallet);
  const [infiniteBalance, setInfiniteBalance] = useState<boolean>(initialInfiniteBalance);
  const [selectedMonths, setSelectedMonths] = useState<number>(1);
  const [purchasing, setPurchasing] = useState<boolean>(false);

  const [status, setStatus] = useState<PublicSiloZoneStatus>(initialStatus);
  const [tickNowMs, setTickNowMs] = useState(() => Date.now());
  const [previewAnchorMs] = useState(() => Date.now());
  const [displaySessionSec, setDisplaySessionSec] = useState(
    initialStatus.counted_session_seconds,
  );
  const [refreshing, setRefreshing] = useState(false);

  const [config, setConfig] = useState<AdminSiloZoneConfig | null>(null);
  const [draft, setDraft] = useState<FormDraft | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [showMainToken, setShowMainToken] = useState(false);
  const [showVoiceKeeperToken, setShowVoiceKeeperToken] = useState(false);
  const [showCookie, setShowCookie] = useState(false);
  const [triggeringGameClaim, setTriggeringGameClaim] = useState(false);
  const [selectedRichId, setSelectedRichId] = useState<string>(
    initialStatus.presence_engine?.rich_static_id ||
      initialStatus.presence_engine?.rich_slots?.[0]?.id ||
      "",
  );
  const [selectedStatusId, setSelectedStatusId] = useState<string>(
    initialStatus.presence_engine?.status_static_id ||
      initialStatus.presence_engine?.status_slots?.[0]?.id ||
      "",
  );

  const fetchStatus = useCallback(async (manual = false) => {
    if (!subscription.has_access) return;
    if (manual) setRefreshing(true);
    try {
      const res = await fetch("/moonys/api/silo-zone/status", { cache: "no-store" });
      if (res.status === 402) {
        const body = (await res.json().catch(() => ({}))) as {
          subscription?: SiloSubscriptionStatus;
        };
        if (body.subscription) setSubscription(body.subscription);
        return;
      }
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
  }, [subscription.has_access]);

  const loadConfig = useCallback(async () => {
    if (!subscription.has_access) return;
    setLoadingConfig(true);
    setConfigError(null);
    try {
      const res = await fetch("/moonys/api/silo-zone/config", { cache: "no-store" });
      if (res.status === 402) {
        setConfig(null);
        setDraft(null);
        setSubscription((prev) => ({
          ...prev,
          has_access: false,
          is_active: false,
          remaining_seconds: 0,
          remaining_days: 0,
        }));
        return;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        const msg = err.error || `Không thể tải cấu hình ${brandName}.`;
        setConfigError(msg);
        toast.error(msg);
        return;
      }
      const data = (await res.json()) as AdminSiloZoneConfig;
      setConfig(data);
      setDraft(configToDraft(data));
      setSelectedRichId(
        data.presence_engine?.rich_static_id || data.presence_engine?.rich_slots?.[0]?.id || "",
      );
      setSelectedStatusId(
        data.presence_engine?.status_static_id ||
          data.presence_engine?.status_slots?.[0]?.id ||
          "",
      );
    } catch {
      const msg = "Lỗi mạng khi tải cấu hình.";
      setConfigError(msg);
      toast.error(msg);
    } finally {
      setLoadingConfig(false);
    }
  }, [brandName, subscription.has_access]);

  async function handlePurchase(monthsToBuy: number) {
    if (purchasing) return;
    const cost = monthsToBuy * subscription.price_per_month;
    if (!infiniteBalance && wallet < cost) {
      toast.error(
        `Không đủ MoonCoin. Cần ${cost.toLocaleString("vi-VN")} MC, hiện có ${Math.max(0, wallet).toLocaleString("vi-VN")} MC.`,
      );
      return;
    }
    setPurchasing(true);
    try {
      const res = await fetch("/moonys/api/silo-zone/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ months: monthsToBuy }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        months?: number;
        cost?: number;
        wallet_after?: number;
        infinite_balance?: boolean;
        subscription?: SiloSubscriptionStatus;
      };
      if (!res.ok || !data.ok || !data.subscription) {
        toast.error(data.error || `Không thể thanh toán gói ${brandName}.`);
        return;
      }
      setSubscription(data.subscription);
      if (typeof data.wallet_after === "number") setWallet(data.wallet_after);
      if (typeof data.infinite_balance === "boolean") setInfiniteBalance(data.infinite_balance);
      toast.success(
        `Đã kích hoạt thành công +${data.months ?? monthsToBuy} tháng ${brandName} Pass (cộng dồn tới ${data.subscription.expires_at ? new Date(data.subscription.expires_at).toLocaleDateString("vi-VN") : "vĩnh viễn"}).`,
      );
      window.setTimeout(() => {
        void fetchStatus(false);
      }, 0);
    } catch {
      toast.error(`Lỗi kết nối khi thanh toán gói ${brandName}.`);
    } finally {
      setPurchasing(false);
    }
  }

  useEffect(() => {
    if (!subscription.has_access) return;
    const poll = window.setInterval(() => {
      void fetchStatus(false);
    }, 10_000);
    return () => window.clearInterval(poll);
  }, [fetchStatus, subscription.has_access]);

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
    if (subscription.has_access && !config && !loadingConfig && !configError) {
      void loadConfig();
    }
  }, [subscription.has_access, config, loadingConfig, configError, loadConfig]);

  async function handleSave(triggerGameClaim = false) {
    if (!draft) return;
    if (triggerGameClaim) setTriggeringGameClaim(true);
    else setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        channel_id: draft.channel_id.trim(),
        auto_stream: draft.auto_stream,
        auto_stop_on_max_badge: draft.auto_stop_on_max_badge,
        voice_keeper_enabled: draft.voice_keeper_enabled,
        voice_keeper_channel_id: draft.voice_keeper_channel_id.trim(),
        voice_keeper_self_mute: draft.voice_keeper_self_mute,
        voice_keeper_self_deaf: draft.voice_keeper_self_deaf,
        voice_keeper_op20_enabled: draft.voice_keeper_op20_enabled,
        clear_voice_keeper_token: draft.clear_voice_keeper_token,
        clear_discord_token: draft.clear_discord_token,
        clear_cf_cookie: draft.clear_cf_cookie,
        clear_game_fingerprint: draft.clear_game_fingerprint,
        game_playtime_enabled: draft.game_playtime_enabled,
        game_interval_minutes: draft.game_interval_minutes,
        game_batch_count: draft.game_batch_count,
        game_hours_per_game: draft.game_hours_per_game,
        game_claim_count: draft.game_claim_count,
        game_claim_hours: draft.game_claim_hours,
        trigger_game_claim: triggerGameClaim,
        presence_engine: draft.presence_engine,
      };
      if (draft.discord_token.trim()) payload.discord_token = draft.discord_token.trim();
      if (draft.voice_keeper_token.trim()) {
        payload.voice_keeper_token = draft.voice_keeper_token.trim();
      }
      if (draft.cf_cookie.trim()) payload.cf_cookie = draft.cf_cookie.trim();
      if (draft.game_fingerprint.trim()) {
        payload.game_fingerprint = draft.game_fingerprint.trim();
      }
      if (draft.total_stream_hours_override.trim() !== "") {
        payload.total_stream_hours_override = Number(draft.total_stream_hours_override);
      }
      if (draft.total_game_hours_override.trim() !== "") {
        payload.total_game_hours_override = Number(draft.total_game_hours_override);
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
        if (res.status === 402) {
          setConfig(null);
          setDraft(null);
          setSubscription((prev) => ({
            ...prev,
            has_access: false,
            is_active: false,
            remaining_seconds: 0,
            remaining_days: 0,
          }));
        }
        toast.error(data.error || "Lưu cấu hình thất bại.");
        return;
      }
      setConfig(data);
      setDraft(configToDraft(data));
      if (triggerGameClaim) {
        toast.success(
          `Đã gửi lệnh cày ${data.game_claim_count} game × ${data.game_claim_hours}h! Host sẽ xử lý trong ~12 giây.`,
        );
      } else {
        toast.success(
          `Đã lưu v${data.config_version}. Host sẽ tự đồng bộ trong khoảng 10–15 giây.`,
        );
      }
      void fetchStatus(false);
    } catch {
      toast.error("Lỗi kết nối khi lưu cấu hình.");
    } finally {
      setSaving(false);
      setTriggeringGameClaim(false);
    }
  }

  const liveBadge = (() => {
    switch (status.live_state) {
      case "live":
        return {
          label: `Đang Live · ${status.viewers} người trong phòng`,
          dotColor: "#F23F43",
          cls: "border-[#F23F43]/40 bg-[#F23F43]/16 text-[#FECACA]",
        };
      case "paused":
        return {
          label: "Tạm dừng - Phòng trống (0 người)",
          dotColor: "#F0B232",
          cls: "border-[#F0B232]/40 bg-[#F0B232]/16 text-[#FDE68A]",
        };
      case "standby":
        return {
          label: "Trực tuyến · Chờ Go Live",
          dotColor: "#23A55A",
          cls: "border-[#23A55A]/40 bg-[#23A55A]/16 text-[#A7F3D0]",
        };
      default:
        return {
          label: "Offline",
          dotColor: "#80848E",
          cls: "border-white/[0.16] bg-white/[0.06] text-[#C7CAD1]",
        };
    }
  })();

  const draftEngine = draft?.presence_engine ?? null;
  const draftRichSlot = draftEngine
    ? draftEngine.rich_slots.find((s) => s.id === selectedRichId) ??
      draftEngine.rich_slots.find((s) => s.id === draftEngine.rich_static_id) ??
      draftEngine.rich_slots[0] ??
      null
    : null;
  const draftStatusSlot = draftEngine
    ? draftEngine.status_slots.find((s) => s.id === selectedStatusId) ??
      draftEngine.status_slots.find((s) => s.id === draftEngine.status_static_id) ??
      draftEngine.status_slots[0] ??
      null
    : null;

  const previewSource = draftEngine
    ? {
        presenceEnabled: draftEngine.rich_mode !== "off" && Boolean(draftRichSlot),
        status:
          draftEngine.status_mode !== "off" && draftStatusSlot
            ? draftStatusSlot.online_status
            : draftEngine.default_online_status,
        type: (draftRichSlot?.activity_type ?? 0) as 0 | 1 | 2 | 3 | 4 | 5,
        name: draftRichSlot?.name || "Moonys Hub",
        details: draftRichSlot?.details || "",
        state: draftRichSlot?.state || "",
        detailsUrl: draftRichSlot?.details_url || null,
        stateUrl: draftRichSlot?.state_url || null,
        largeImage: draftRichSlot?.large_image || "",
        smallImage: draftRichSlot?.small_image || "",
        largeText: draftRichSlot?.large_text || null,
        smallText: draftRichSlot?.small_text || null,
        applicationId: draftRichSlot?.application_id || "",
        streamUrl: draftRichSlot?.stream_url || "",
        buttons: draftRichSlot?.buttons || [],
        partySize: draftRichSlot?.party_size || null,
        partyMax: draftRichSlot?.party_max || null,
        platform:
          draftRichSlot?.platform ||
          (draftRichSlot?.listen_platform === "spotify"
            ? "Spotify"
            : draftRichSlot?.watch_platform && draftRichSlot.watch_platform !== "none"
              ? draftRichSlot.watch_platform
              : null),
        customStatusText:
          draftEngine.status_mode !== "off" && draftStatusSlot ? draftStatusSlot.text : null,
        customStatusEmoji:
          draftEngine.status_mode !== "off" && draftStatusSlot ? draftStatusSlot.emoji : null,
        activeRichMode: draftEngine.rich_mode,
        activeSlotLabel: draftRichSlot?.config_name || null,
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
        largeText: status.presence.large_text ?? null,
        smallText: status.presence.small_text ?? null,
        applicationId: status.presence.presence_application_id,
        streamUrl: status.presence.presence_stream_url,
        buttons: status.presence.presence_buttons,
        partySize: status.presence.party_size ?? null,
        partyMax: status.presence.party_max ?? null,
        platform: status.presence.platform ?? null,
        customStatusText: status.presence.active_status_text ?? null,
        customStatusEmoji: status.presence.active_status_emoji ?? null,
        activeRichMode: status.presence.active_rich_mode ?? null,
        activeSlotLabel: status.presence.active_rich_slot_name ?? null,
        isLivePreview: false,
      };

  const previewStartedAt = (() => {
    if (draftEngine && draftRichSlot) {
      if (draftRichSlot.timestamp_mode === "none") return null;
      return new Date(
        Math.max(1000, previewAnchorMs - (draftRichSlot.start_offset_seconds || 0) * 1000),
      ).toISOString();
    }
    return status.presence.started_at;
  })();

  const previewEndAt = (() => {
    if (draftEngine && draftRichSlot) {
      if (draftRichSlot.timestamp_mode === "countdown" && draftRichSlot.end_offset_seconds > 0) {
        return new Date(
          previewAnchorMs + draftRichSlot.end_offset_seconds * 1000,
        ).toISOString();
      }
      return null;
    }
    return status.presence.end_at ?? null;
  })();

  const tier = status.tier_progress;
  const gameTier = status.game_tier_progress;

  const totalCost = selectedMonths * subscription.price_per_month;
  const canAfford = infiniteBalance || wallet >= totalCost;
  const expiryText = subscription.expires_at
    ? new Date(subscription.expires_at).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  if (!subscription.has_access) {
    return (
      <div className="mx-auto w-full max-w-[960px] space-y-6 pb-10">
        <header className="mapp-v2-glass-panel p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#B8A9FF]/30 bg-[#B8A9FF]/[0.12] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-[#D8CFFF]">
            <Crown size={13} strokeWidth={1.5} />
            <span>{brandName} Pass · 20.000.000 MoonCoin / 30 ngày</span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#EDEDEF] sm:text-3xl">
            Mở khóa toàn bộ công cụ {brandName} 24/7
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#A3A8B8]">
            Sở hữu không gian riêng để chạy AutoBadge Go Live Stream, cày Huy hiệu Thời gian chơi Game và tùy chỉnh Discord Custom Presence (hỗ trợ ảnh GIF) 24/7 trên máy chủ đám mây. Thời hạn có thể cộng dồn nhiều tháng.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className={`${GLASS_SUBCARD} p-4`}>
              <div className="flex items-center gap-2 text-xs font-medium text-[#EDEDEF]">
                <Video size={15} strokeWidth={1.5} className="text-[#B8A9FF]" />
                <span>AutoBadge Go Live 24/7</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A3A8B8]">
                Tự động phát luồng vào kênh thoại, tự nhận diện người xem trong phòng và tích lũy tiến độ 10 cấp huy hiệu Stream.
              </p>
            </div>
            <div className={`${GLASS_SUBCARD} p-4`}>
              <div className="flex items-center gap-2 text-xs font-medium text-[#EDEDEF]">
                <Gamepad2 size={15} strokeWidth={1.5} className="text-[#34D399]" />
                <span>Huy hiệu Thời gian chơi</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A3A8B8]">
                Cày tự động định kỳ hoặc gửi lô nhanh 1-click, hỗ trợ xoay tua nhiều Executable Fingerprint không bị giới hạn IP.
              </p>
            </div>
            <div className={`${GLASS_SUBCARD} p-4`}>
              <div className="flex items-center gap-2 text-xs font-medium text-[#EDEDEF]">
                <Sparkles size={15} strokeWidth={1.5} className="text-[#F59E0B]" />
                <span>Custom Presence &amp; GIF</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A3A8B8]">
                Hiển thị trạng thái Discord tùy chỉnh kèm ảnh động GIF, nút liên kết và lưu nhiều bộ Preset chuyển đổi 1-click.
              </p>
            </div>
          </div>

          <div className={`${GLASS_SUBCARD} mt-6 p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.10] pb-4">
              <div className="flex items-center gap-2.5">
                <Coins size={18} strokeWidth={1.5} className="text-[#F59E0B]" />
                <div>
                  <div className="text-xs text-[#A3A8B8]">Số dư MoonCoin của bạn</div>
                  <div className="font-mono text-lg font-semibold text-[#EDEDEF]">
                    {infiniteBalance
                      ? "∞ MoonCoin"
                      : `${Math.max(0, wallet).toLocaleString("vi-VN")} MC`}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-[#A3A8B8]">Đơn giá gói</div>
                <div className="font-mono text-sm font-medium text-[#D8CFFF]">
                  20.000.000 MC / 30 ngày · Cộng dồn
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="text-xs font-medium text-[#C7CAD1]">
                Chọn thời hạn kích hoạt (tự động cộng dồn)
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[1, 3, 6, 12].map((m) => {
                  const active = selectedMonths === m;
                  const priceM = m * subscription.price_per_month;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMonths(m)}
                      className={`rounded-xl border p-3 text-left transition-all ${
                        active
                          ? "border-[#B8A9FF]/70 bg-[#B8A9FF]/[0.16] text-[#EDEDEF] shadow-[0_0_24px_rgba(184,169,255,0.18)]"
                          : "border-white/[0.12] bg-white/[0.04] text-[#C7CAD1] hover:border-white/[0.24] hover:bg-white/[0.08]"
                      }`}
                    >
                      <div className="text-sm font-semibold">{m} tháng</div>
                      <div className="mt-0.5 text-[11px] text-[#A3A8B8]">{m * 30} ngày</div>
                      <div className="mt-1.5 font-mono text-xs text-[#D8CFFF]">
                        {(priceM / 1_000_000).toLocaleString("vi-VN")}M MC
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-[#A3A8B8]">
                Tổng thanh toán:{" "}
                <span className="font-mono font-semibold text-[#EDEDEF]">
                  {totalCost.toLocaleString("vi-VN")} MoonCoin
                </span>{" "}
                ({selectedMonths * 30} ngày). Bot sẽ tự nhắn DM nhắc trước 3 ngày hết hạn.
              </div>
              <button
                type="button"
                disabled={purchasing || !canAfford}
                onClick={() => void handlePurchase(selectedMonths)}
                className={`${GLASS_BTN_PRIMARY} h-10 px-5 text-sm`}
              >
                <ShieldCheck size={16} strokeWidth={1.5} />
                <span>
                  {purchasing
                    ? "Đang xử lý..."
                    : canAfford
                      ? `Mua gói ${selectedMonths} tháng`
                      : "Không đủ MoonCoin"}
                </span>
              </button>
            </div>

            <p className="mt-3 text-[11px] text-[#8A8F98]">
              Mẹo: Bạn cũng có thể mua hoặc gia hạn trực tiếp trên Discord Bot bằng lệnh{" "}
              <code className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[#D8CFFF]">/playground</code>{" "}
              hoặc{" "}
              <code className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[#D8CFFF]">/buy playground</code>.
            </p>
          </div>
        </header>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] space-y-6 pb-10">
      {/* Subscription Status & Quick Renewal Bar */}
      <div
        className={`mapp-v2-glass-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
          subscription.expiring_soon ? "border-[#F59E0B]/45 bg-[#F59E0B]/[0.07]" : ""
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B8A9FF]/35 bg-[#B8A9FF]/[0.14] px-3 py-1 font-medium text-[#D8CFFF]">
            <Crown size={13} strokeWidth={1.5} />
            {subscription.is_owner
              ? "Owner · Miễn phí vĩnh viễn"
              : `${brandName} Pass · Còn ${subscription.remaining_days} ngày`}
          </span>
          {!subscription.is_owner && expiryText && (
            <span className="inline-flex items-center gap-1.5 text-[#C7CAD1]">
              <CalendarClock size={13.5} strokeWidth={1.5} className="text-[#A3A8B8]" />
              <span>Hết hạn: {expiryText}</span>
            </span>
          )}
          {subscription.expiring_soon && (
            <span className="inline-flex items-center gap-1 text-[#FCD34D]">
              <AlertCircle size={13.5} strokeWidth={1.5} />
              <span>Sắp hết hạn (≤ 3 ngày) — hãy gia hạn sớm để không bị ngắt luồng!</span>
            </span>
          )}
        </div>

        {!subscription.is_owner && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-[#A3A8B8]">
              Ví:{" "}
              <strong className="text-[#EDEDEF]">
                {infiniteBalance
                  ? "∞ MC"
                  : `${Math.max(0, wallet).toLocaleString("vi-VN")} MC`}
              </strong>
            </span>
            <button
              type="button"
              disabled={purchasing || (!infiniteBalance && wallet < subscription.price_per_month)}
              onClick={() => void handlePurchase(1)}
              className={`${GLASS_BTN_SECONDARY} h-8 px-3 text-xs`}
            >
              <Plus size={13} strokeWidth={1.5} />
              <span>Gia hạn +1 tháng (20M MC)</span>
            </button>
            <button
              type="button"
              disabled={
                purchasing || (!infiniteBalance && wallet < subscription.price_per_month * 3)
              }
              onClick={() => void handlePurchase(3)}
              className={`${GLASS_BTN_PRIMARY} h-8 px-3 text-xs`}
            >
              <Plus size={13} strokeWidth={1.5} />
              <span>+3 tháng (60M MC)</span>
            </button>
          </div>
        )}
      </div>

      {/* Liquid Glass Hero Header */}
      <header className="mapp-v2-glass-panel flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.16] bg-white/[0.06] px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D8D0F5] backdrop-blur-md">
            <Radio size={12.5} strokeWidth={1.5} className="text-[#B8A9FF]" />
            <span>{brandName} · AutoBadge &amp; Presence</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EDEDEF] sm:text-[28px]">
            Trung tâm điều phối {brandName}
          </h1>
          <p className="max-w-2xl text-sm text-[#A3A8B8]">
            Theo dõi phiên Go Live, tiến độ huy hiệu Stream và đồng bộ Custom Presence trực tiếp với host Pterodactyl 24/7.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md ${liveBadge.cls}`}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: liveBadge.dotColor }}
            />
            {liveBadge.label}
          </span>
          <button
            type="button"
            onClick={() => void fetchStatus(true)}
            disabled={refreshing}
            className={`${GLASS_BTN_SECONDARY} h-8 px-3.5 text-xs`}
          >
            <RefreshCw
              size={13.5}
              strokeWidth={1.5}
              className={refreshing ? "animate-spin" : undefined}
            />
            <span>Làm mới</span>
          </button>
        </div>
      </header>

      {/* Public View: Liquid Glass Telemetry + Discord Presence Preview */}
      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.95fr)]">
        <div className="space-y-5">
          {/* Live Telemetry Glass Card */}
          <div className="mapp-v2-glass-panel p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.10] pb-4">
              <div>
                <h2 className="text-base font-semibold text-[#EDEDEF]">
                  Trạng thái thời gian thực
                </h2>
                <p className="mt-0.5 text-xs text-[#A3A8B8]">
                  Cập nhật gần nhất:{" "}
                  <span className="font-mono text-[#EDEDEF]">
                    {formatRelativeTime(status.last_heartbeat_at, tickNowMs)}
                  </span>{" "}
                  · Quá 45s không heartbeat tự chuyển Offline
                </p>
              </div>
              <span className="rounded-full border border-white/[0.15] bg-white/[0.06] px-3 py-1 font-mono text-[11px] text-[#D5D8E2] backdrop-blur-md">
                v{status.config_version}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className={`${GLASS_SUBCARD} p-4`}>
                <div className="flex items-center gap-1.5 text-[11px] text-[#A3A8B8]">
                  <Users size={13.5} strokeWidth={1.5} />
                  <span>Người trong phòng thoại</span>
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#EDEDEF]">
                  {status.viewers}
                </div>
              </div>

              <div className={`${GLASS_SUBCARD} p-4`}>
                <div className="flex items-center gap-1.5 text-[11px] text-[#A3A8B8]">
                  <Clock size={13.5} strokeWidth={1.5} />
                  <span>Phiên hiện tại</span>
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#EDEDEF]">
                  {formatDurationHMS(displaySessionSec)}
                </div>
              </div>

              <div className={`${GLASS_SUBCARD} p-4`}>
                <div className="flex items-center gap-1.5 text-[11px] text-[#A3A8B8]">
                  <Video size={13.5} strokeWidth={1.5} />
                  <span>Tổng giờ tích lũy</span>
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#EDEDEF]">
                  {status.total_stream_hours.toFixed(2)}h
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs text-[#A3A8B8]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 backdrop-blur-md">
                <span>Kênh thoại:</span>
                <span className="font-mono text-[#EDEDEF]">
                  {status.channel_name
                    ? `#${status.channel_name}`
                    : status.channel_id
                      ? status.channel_id
                      : "Chưa cấu hình"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 backdrop-blur-md">
                <span>Auto Stream:</span>
                <span className="text-[#EDEDEF]">
                  {status.auto_stream ? "Đang bật" : "Đang tắt"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 backdrop-blur-md">
                <span>Tự tắt khi Full Badge:</span>
                <span className={status.auto_stop_on_max_badge ? "text-[#A7F3D0]" : "text-[#A3A8B8]"}>
                  {status.auto_stop_on_max_badge ? "Đang bật" : "Đang tắt"}
                </span>
              </span>
            </div>

            {/* Stream Viewer Requirement Notice */}
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-white/[0.16] border-t-white/[0.26] bg-white/[0.055] px-4 py-3 text-xs text-[#D5D8E2] backdrop-blur-md">
              <Info size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#B8A9FF]" />
              <div className="min-w-0 leading-relaxed">
                <strong className="font-medium text-[#EDEDEF]">Tự động nhận diện phòng thoại:</strong>{" "}
                Chỉ cần có ít nhất <strong>1 tài khoản khác</strong> ngồi chung phòng thoại (hoặc bật mục <strong>Giữ Voice 24/7</strong> bên dưới) là hệ thống tự nhận diện và tự tính giờ. Nếu phòng trống (0 người), bộ đếm sẽ tự tạm dừng.
              </div>
            </div>

            {status.voice_keeper_enabled || status.voice_keeper_online || status.voice_keeper_error ? (
              <div className={`${GLASS_SUBCARD} mt-3 flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs`}>
                <div className="flex items-center gap-2.5">
                  <Headphones
                    size={15}
                    strokeWidth={1.5}
                    className={status.voice_keeper_online ? "text-[#A7F3D0]" : "text-[#B8A9FF]"}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[#EDEDEF]">
                        Giữ Voice (1 acc)
                        {status.voice_keeper_user_tag ? ` · ${status.voice_keeper_user_tag}` : ""}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                          status.voice_keeper_online
                            ? "border-[#10B981]/35 bg-[#10B981]/15 text-[#A7F3D0]"
                            : "border-white/[0.14] bg-white/[0.06] text-[#C7CAD1]"
                        }`}
                      >
                        {status.voice_keeper_online ? "Đang giữ phòng" : "Đang chờ kết nối"}
                      </span>
                      {status.voice_keeper_op20_enabled ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                            status.voice_keeper_watching_stream
                              ? "border-[#B8A9FF]/40 bg-[#B8A9FF]/15 text-[#DDD6FE]"
                              : "border-white/[0.12] bg-white/[0.05] text-[#A3A8B8]"
                          }`}
                        >
                          {status.voice_keeper_watching_stream
                            ? "Op 20 đang mở"
                            : "Op 20 sẵn sàng"}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#A3A8B8]">
                      {status.voice_keeper_channel_name
                        ? `Kênh thoại: #${status.voice_keeper_channel_name}`
                        : status.voice_keeper_channel_id
                          ? `Channel ID: ${status.voice_keeper_channel_id}`
                          : "Dùng chung kênh thoại Go Live"}
                    </div>
                  </div>
                </div>
                {status.voice_keeper_error ? (
                  <div className="w-full break-words text-[11px] text-[#FDA4AF]">
                    Lỗi giữ voice: {status.voice_keeper_error}
                  </div>
                ) : null}
              </div>
            ) : null}

            {status.last_error ? (
              <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-[#F43F5E]/35 bg-[#F43F5E]/[0.10] px-4 py-3 text-xs text-[#FDA4AF] backdrop-blur-md">
                <AlertCircle size={15} strokeWidth={1.5} className="mt-0.5 shrink-0" />
                <div className="min-w-0 break-words">
                  <strong className="font-medium text-[#FECACA]">Cảnh báo gần nhất:</strong>{" "}
                  {status.last_error}
                </div>
              </div>
            ) : null}
          </div>

          {/* Stream Badge Tier Progress Glass Card */}
          <div className="mapp-v2-glass-panel p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#EDEDEF]">
                  Tiến độ huy hiệu Stream Discord
                </h2>
                <p className="mt-0.5 text-xs text-[#A3A8B8]">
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

            <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full border border-white/[0.12] bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-[#B8A9FF] transition-all duration-500"
                style={{ width: `${Math.max(0, Math.min(100, tier.progressPercent))}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {tier.tiers.map((item) => (
                <div
                  key={item.tier}
                  className={`rounded-xl border px-3 py-2.5 text-xs backdrop-blur-md transition-colors ${
                    item.unlocked
                      ? "border-white/[0.24] border-t-white/[0.34] bg-white/[0.10] text-[#EDEDEF]"
                      : "border-white/[0.10] bg-white/[0.03] text-[#A3A8B8]"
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
          </div>

          {/* Game Playtime Badge Progress Glass Card */}
          <div className="mapp-v2-glass-panel p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Gamepad2 size={16} strokeWidth={1.5} className="text-[#B8A9FF]" />
                  <h2 className="text-base font-semibold text-[#EDEDEF]">
                    Huy hiệu Thời gian chơi (Game Playtime)
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#A3A8B8]">
                  {gameTier.currentTier
                    ? `Đang ở Cấp ${gameTier.currentTier.tier} · ${gameTier.currentTier.name} (${status.total_game_hours.toLocaleString("vi-VN")} giờ · ${status.total_games_claimed.toLocaleString("vi-VN")} game)`
                    : `Đã tích lũy ${status.total_game_hours.toLocaleString("vi-VN")} giờ · Chưa mở khóa Cấp 1 (1 giờ)`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] backdrop-blur-md ${
                    status.game_active
                      ? "border-[#23A55A]/40 bg-[#23A55A]/15 text-[#A7F3D0]"
                      : "border-white/[0.14] bg-white/[0.05] text-[#A3A8B8]"
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: status.game_active ? "#23A55A" : "#80848E",
                    }}
                  />
                  {status.game_active ? "Đang cày tự động" : "Tắt tự động"}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#EDEDEF]">
                  {gameTier.nextTier
                    ? `Còn ${gameTier.hoursRemaining.toLocaleString("vi-VN")}h tới ${gameTier.nextTier.name}`
                    : "Đã đạt mốc tối đa"}
                </span>
              </div>
            </div>

            <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full border border-white/[0.12] bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-[#B8A9FF] transition-all duration-500"
                style={{
                  width: `${Math.max(0, Math.min(100, gameTier.progressPercent))}%`,
                }}
              />
            </div>

            {status.last_game_name || status.last_game_sync_at ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#A3A8B8]">
                {status.last_game_name ? (
                  <span className="rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 backdrop-blur-md">
                    Game gần nhất:{" "}
                    <strong className="font-medium text-[#EDEDEF]">
                      {status.last_game_name}
                    </strong>
                  </span>
                ) : null}
                {status.last_game_sync_at ? (
                  <span className="rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 font-mono text-[11px] backdrop-blur-md">
                    {formatRelativeTime(status.last_game_sync_at, tickNowMs)}
                  </span>
                ) : null}
              </div>
            ) : null}

            {status.last_game_error ? (
              <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-[#F43F5E]/35 bg-[#F43F5E]/[0.10] px-4 py-2.5 text-xs text-[#FDA4AF] backdrop-blur-md">
                <AlertCircle size={14} strokeWidth={1.5} className="mt-0.5 shrink-0" />
                <div className="min-w-0 break-words">{status.last_game_error}</div>
              </div>
            ) : null}

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {gameTier.tiers.map((item) => (
                <div
                  key={item.tier}
                  className={`rounded-xl border px-3 py-2.5 text-xs backdrop-blur-md transition-colors ${
                    item.unlocked
                      ? "border-white/[0.24] border-t-white/[0.34] bg-white/[0.10] text-[#EDEDEF]"
                      : "border-white/[0.10] bg-white/[0.03] text-[#A3A8B8]"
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
          </div>
          {/* Discord Profile Badges synced from the real account */}
          <div className="mapp-v2-glass-panel p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#EDEDEF]">
                  Huy hiệu trên hồ sơ Discord
                </h2>
                <p className="mt-0.5 text-xs text-[#A3A8B8]">
                  Đồng bộ trực tiếp từ tài khoản chính (làm mới mỗi ~30 phút)
                </p>
              </div>
              <span className="rounded-full border border-white/[0.14] bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10.5px] text-[#C7CAD1] backdrop-blur-md">
                {status.profile_badges.length} huy hiệu
              </span>
            </div>
            {status.profile_badges.length === 0 ? (
              <p className="mt-4 text-xs text-[#A3A8B8]">
                Chưa đồng bộ được huy hiệu nào. Host sẽ tự lấy sau khi kết nối Gateway thành công.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {status.profile_badges.map((badge) => (
                  <div
                    key={badge.id}
                    className={`${GLASS_SUBCARD} flex items-center gap-3 px-3.5 py-2.5`}
                  >
                    {badge.icon ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://cdn.discordapp.com/badge-icons/${badge.icon}.png`}
                        alt=""
                        width={28}
                        height={28}
                        className="h-7 w-7 shrink-0"
                      />
                    ) : (
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/[0.14] bg-white/[0.06]">
                        <Check size={13} strokeWidth={1.5} className="text-[#B8A9FF]" />
                      </span>
                    )}
                    <span className="min-w-0 truncate text-xs font-medium text-[#EDEDEF]">
                      {badge.description || badge.id}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Discord Presence Preview */}
        <aside className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-medium text-[#EDEDEF]">
              Discord Presence Preview
            </h2>
            <span className="rounded-full border border-white/[0.14] bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10.5px] text-[#C7CAD1] backdrop-blur-md">
              {draft ? "Đồng bộ bản nháp" : "Dữ liệu thực tế"}
            </span>
          </div>
          <DiscordPresenceCard
            {...previewSource}
            userTag={status.presence.user_tag}
            displayName={status.presence.display_name}
            avatarUrl={status.presence.avatar_url}
            startedAt={previewStartedAt}
            endAt={previewEndAt}
            isHostOnline={status.is_online}
            isStreamActive={status.live_state === "live"}
            brandName={brandName}
          />
        </aside>
      </section>

      {/* Configuration Panel (Liquid Glass) */}
      <section aria-label={`Bảng điều khiển ${brandName}`}>
        <div className="mapp-v2-glass-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.10] pb-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-base font-semibold text-[#EDEDEF]">
                <KeyRound size={16} strokeWidth={1.5} className="text-[#B8A9FF]" />
                <span>Bảng điều khiển {brandName}</span>
              </div>
              <p className="text-xs text-[#A3A8B8]">
                Phiên bản cấu hình:{" "}
                <span className="font-mono text-[#EDEDEF]">
                  v{config?.config_version ?? status.config_version}
                </span>{" "}
                · Thay đổi tự đồng bộ sang Pterodactyl sau ~10–15 giây (không cần restart).
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadConfig()}
              disabled={loadingConfig}
              className={`${GLASS_BTN_SECONDARY} h-8 px-3.5 text-xs`}
            >
              <RefreshCw
                size={13.5}
                strokeWidth={1.5}
                className={loadingConfig ? "animate-spin" : undefined}
              />
              <span>Tải lại cấu hình</span>
            </button>
          </div>

          {configError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <p className="text-sm text-[#FDA4AF]">{configError}</p>
              <button
                type="button"
                onClick={() => void loadConfig()}
                className={`${GLASS_BTN_SECONDARY} h-9 px-4 text-xs`}
              >
                <RefreshCw size={13.5} strokeWidth={1.5} />
                <span>Thử tải lại</span>
              </button>
            </div>
          ) : loadingConfig || !draft || !config ? (
            <div className="py-12 text-center text-sm text-[#A3A8B8]">
              Đang tải cấu hình từ MongoDB...
            </div>
          ) : (
              <div className="mt-6 space-y-8">
                {/* Group 1: AutoBadge & Encrypted Secrets */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="space-y-4">
                    <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C7CAD1]">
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
                        className={`${GLASS_INPUT} font-mono`}
                      />
                    </div>

                    <ToggleSwitch
                      checked={draft.auto_stream}
                      onChange={(next) => setDraft({ ...draft, auto_stream: next })}
                      label="Auto Stream (Tự động Go Live)"
                      description="Tự vào kênh thoại và phát Go Live ngay khi host khởi động."
                    />

                    <ToggleSwitch
                      checked={draft.auto_stop_on_max_badge}
                      onChange={(next) =>
                        setDraft({ ...draft, auto_stop_on_max_badge: next })
                      }
                      label="Tự tắt khi đạt Full Huy hiệu (Chống ăn gậy)"
                      description="Tự nhận diện khi huy hiệu Stream hoặc Game Playtime đạt Cấp 10 (5.000 giờ) và lập tức tắt tool tương ứng để bảo vệ tài khoản."
                    />

                    <div className={`${GLASS_SUBCARD} flex items-start gap-2.5 p-3.5 text-xs text-[#D5D8E2]`}>
                      <Info size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#B8A9FF]" />
                      <span className="leading-relaxed">
                        Để tránh Discord khóa phiên do IP VPS, hãy tự log acc phụ bằng app Discord / trình duyệt thật và vào ngồi chung phòng thoại để hệ thống tính giờ.
                      </span>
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
                        className={`${GLASS_INPUT} font-mono`}
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C7CAD1]">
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
                                : "text-[#A3A8B8]"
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
                          className={`${GLASS_INPUT} pr-10 font-mono`}
                        />
                        <button
                          type="button"
                          aria-label="Hiện hoặc ẩn token chính"
                          onClick={() => setShowMainToken((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A3A8B8] hover:text-[#EDEDEF]"
                        >
                          {showMainToken ? (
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
                                : "text-[#A3A8B8]"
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
                          className={`${GLASS_INPUT} pr-10 font-mono`}
                        />
                        <button
                          type="button"
                          aria-label="Hiện hoặc ẩn cookie"
                          onClick={() => setShowCookie((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A3A8B8] hover:text-[#EDEDEF]"
                        >
                          {showCookie ? (
                            <EyeOff size={15} strokeWidth={1.5} />
                          ) : (
                            <Eye size={15} strokeWidth={1.5} />
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="text-[11.5px] leading-relaxed text-[#A3A8B8]">
                      Mọi token/cookie được mã hóa phía máy chủ bằng <code>SILO_ENCRYPTION_KEY</code> trước khi ghi MongoDB và không bao giờ trả ngược về trình duyệt.
                    </p>
                  </div>
                </div>

                {/* Group 1.2: Voice Keeper 24/7 (1 Account · Opcode 20) */}
                <div className="space-y-4 border-t border-white/[0.10] pt-6">
                  <div>
                    <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C7CAD1]">
                      Giữ Voice 24/7 (1 Tài khoản · Opcode 20)
                    </h3>
                    <p className="mt-1 text-xs text-[#A3A8B8]">
                      Treo 1 tài khoản Discord trong kênh thoại 24/7 với bắt tay Voice RTC + tự động mở Opcode 20 (<code>STREAM_WATCH</code>) khi có Go Live trong phòng để Discord không đá tài khoản ra ngoài.
                    </p>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="space-y-3">
                      <ToggleSwitch
                        checked={draft.voice_keeper_enabled}
                        onChange={(next) =>
                          setDraft({ ...draft, voice_keeper_enabled: next })
                        }
                        label="Bật Giữ Voice 24/7 (1 acc)"
                        description="Tự vào kênh thoại, giữ kết nối Voice RTC và tự vào lại nếu bị ngắt."
                      />

                      <ToggleSwitch
                        checked={draft.voice_keeper_op20_enabled}
                        onChange={(next) =>
                          setDraft({ ...draft, voice_keeper_op20_enabled: next })
                        }
                        label="Tự động mở Opcode 20 (STREAM_WATCH)"
                        description="Tự gửi Opcode 20 + kết nối Stream RTC khi phát hiện Go Live trong kênh để chống Discord đá khỏi phòng."
                      />

                      <div className="grid gap-3 sm:grid-cols-2">
                        <ToggleSwitch
                          checked={draft.voice_keeper_self_mute}
                          onChange={(next) =>
                            setDraft({ ...draft, voice_keeper_self_mute: next })
                          }
                          label="Tắt Mic (self_mute)"
                        />
                        <ToggleSwitch
                          checked={draft.voice_keeper_self_deaf}
                          onChange={(next) =>
                            setDraft({ ...draft, voice_keeper_self_deaf: next })
                          }
                          label="Tắt Loa (self_deaf)"
                        />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[#EDEDEF]">
                          Channel ID giữ voice (tùy chọn)
                        </label>
                        <input
                          type="text"
                          value={draft.voice_keeper_channel_id}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              voice_keeper_channel_id: e.target.value,
                            })
                          }
                          placeholder="Để trống = dùng chung Channel ID Go Live phía trên"
                          className={`${GLASS_INPUT} font-mono`}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[#EDEDEF]">
                            Discord Token (Acc giữ Voice)
                          </span>
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono text-[10.5px] ${
                                config.has_voice_keeper_token && !draft.clear_voice_keeper_token
                                  ? "text-[#A7F3D0]"
                                  : "text-[#A3A8B8]"
                              }`}
                            >
                              {draft.clear_voice_keeper_token
                                ? "Sẽ xóa khi lưu"
                                : config.has_voice_keeper_token
                                  ? "Đã lưu mã hóa"
                                  : "Chưa cài"}
                            </span>
                            {config.has_voice_keeper_token ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft({
                                    ...draft,
                                    clear_voice_keeper_token: !draft.clear_voice_keeper_token,
                                    voice_keeper_token: "",
                                  })
                                }
                                className="text-[11px] text-[#FDA4AF] hover:underline"
                              >
                                {draft.clear_voice_keeper_token ? "Hoàn tác" : "Xóa"}
                              </button>
                            ) : null}
                          </div>
                        </div>
                        <div className="relative">
                          <input
                            type={showVoiceKeeperToken ? "text" : "password"}
                            value={draft.voice_keeper_token}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                voice_keeper_token: e.target.value,
                                clear_voice_keeper_token: false,
                              })
                            }
                            placeholder="Để trống = giữ nguyên token cũ"
                            autoComplete="new-password"
                            className={`${GLASS_INPUT} pr-10 font-mono`}
                          />
                          <button
                            type="button"
                            aria-label="Hiện hoặc ẩn token acc giữ voice"
                            onClick={() => setShowVoiceKeeperToken((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A3A8B8] hover:text-[#EDEDEF]"
                          >
                            {showVoiceKeeperToken ? (
                              <EyeOff size={15} strokeWidth={1.5} />
                            ) : (
                              <Eye size={15} strokeWidth={1.5} />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Group 1.5: Game Playtime Badge (/api/v9/science) */}
                <div className="space-y-4 border-t border-white/[0.10] pt-6">
                  <div>
                    <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C7CAD1]">
                      Cày Huy Hiệu Thời Gian Chơi (Game Playtime · /api/v9/science)
                    </h3>
                    <p className="mt-1 text-xs text-[#A3A8B8]">
                      Gửi telemetry giờ chơi cho danh mục game PC được Discord nhận diện — cần điền <code>Main Discord Token</code> và <code>cf_clearance Cookie</code> ở trên.
                    </p>
                  </div>

                  <ToggleSwitch
                    checked={draft.game_playtime_enabled}
                    onChange={(next) =>
                      setDraft({ ...draft, game_playtime_enabled: next })
                    }
                    label="Tự động cày giờ chơi 24/7"
                    description="Host tự động luân phiên gửi phiên chơi game theo chu kỳ để tích lũy huy hiệu Thời gian chơi."
                  />

                  <div className="grid gap-4 sm:grid-cols-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Chu kỳ gửi (phút)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={120}
                        value={draft.game_interval_minutes}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            game_interval_minutes: Math.max(5, Number(e.target.value) || 15),
                          })
                        }
                        className={`${GLASS_INPUT} font-mono`}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Số game / lượt
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={draft.game_batch_count}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            game_batch_count: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className={`${GLASS_INPUT} font-mono`}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Số giờ / game
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        min={0.25}
                        max={24}
                        value={draft.game_hours_per_game}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            game_hours_per_game: Math.max(0.25, Number(e.target.value) || 1),
                          })
                        }
                        className={`${GLASS_INPUT} font-mono`}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#EDEDEF]">
                        Đồng bộ mốc giờ chơi hiện có
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        value={draft.total_game_hours_override}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            total_game_hours_override: e.target.value,
                          })
                        }
                        placeholder={`Hiện tại: ${config.total_game_hours.toFixed(1)}h`}
                        className={`${GLASS_INPUT} font-mono`}
                      />
                    </div>
                  </div>

                  {/* Optional Executable Fingerprint + 1-Click Burst Claim */}
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#EDEDEF]">
                          Executable Fingerprints (mỗi dòng 1 chuỗi EF · tự xoay tua)
                        </span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-[10.5px] ${
                              config.has_fingerprint && !draft.clear_game_fingerprint
                                ? "text-[#A7F3D0]"
                                : "text-[#A3A8B8]"
                            }`}
                          >
                            {draft.clear_game_fingerprint
                              ? "Sẽ xóa khi lưu"
                              : config.has_fingerprint
                                ? `Đã lưu ${config.fingerprint_count} EF · xoay tua`
                                : "Không bắt buộc"}
                          </span>
                          {config.has_fingerprint ? (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  clear_game_fingerprint: !draft.clear_game_fingerprint,
                                  game_fingerprint: "",
                                })
                              }
                              className="text-[11px] text-[#FDA4AF] hover:underline"
                            >
                              {draft.clear_game_fingerprint ? "Hoàn tác" : "Xóa"}
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <textarea
                        rows={3}
                        value={draft.game_fingerprint}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            game_fingerprint: e.target.value,
                            clear_game_fingerprint: false,
                          })
                        }
                        placeholder={"Dán 1 hoặc nhiều chuỗi EF (mỗi dòng 1 chuỗi, tối đa 20).\nĐể trống = giữ nguyên danh sách EF đang lưu."}
                        className="w-full resize-y rounded-xl border border-white/[0.14] border-t-white/[0.22] bg-white/[0.05] px-3.5 py-2.5 font-mono text-xs text-[#EDEDEF] placeholder:text-[#8A8F98]/70 backdrop-blur-md outline-none transition-colors focus:border-white/[0.32] focus:bg-white/[0.08]"
                      />
                    </div>

                    <div className={`${GLASS_SUBCARD} flex flex-col justify-between gap-2.5 p-3.5`}>
                      <div className="text-xs font-medium text-[#EDEDEF]">
                        Gửi nhanh 1 lô giờ chơi ngay lập tức
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={draft.game_claim_count}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              game_claim_count: Math.max(1, Number(e.target.value) || 5),
                            })
                          }
                          aria-label="Số game gửi nhanh"
                          className="h-9 w-20 rounded-xl border border-white/[0.14] bg-white/[0.05] px-2.5 font-mono text-xs text-[#EDEDEF] outline-none"
                        />
                        <span className="text-xs text-[#A3A8B8]">game ×</span>
                        <input
                          type="number"
                          step="0.5"
                          min={0.25}
                          max={24}
                          value={draft.game_claim_hours}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              game_claim_hours: Math.max(0.25, Number(e.target.value) || 1),
                            })
                          }
                          aria-label="Số giờ mỗi game"
                          className="h-9 w-20 rounded-xl border border-white/[0.14] bg-white/[0.05] px-2.5 font-mono text-xs text-[#EDEDEF] outline-none"
                        />
                        <span className="text-xs text-[#A3A8B8]">giờ</span>
                        <button
                          type="button"
                          onClick={() => void handleSave(true)}
                          disabled={triggeringGameClaim || saving}
                          className={`${GLASS_BTN_SECONDARY} ml-auto h-9 px-3.5 text-xs`}
                        >
                          <Play size={13} strokeWidth={1.5} />
                          <span>
                            {triggeringGameClaim ? "Đang gửi..." : "Gửi lô ngay"}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Group 2: AutoPresence Studio (Multi-Slot, Custom Status, Rotation, Schedule) */}
                <AutoPresenceStudio
                  engine={draft.presence_engine}
                  onChange={(nextEngine) => setDraft({ ...draft, presence_engine: nextEngine })}
                  selectedRichId={selectedRichId}
                  onSelectRichId={setSelectedRichId}
                  selectedStatusId={selectedStatusId}
                  onSelectStatusId={setSelectedStatusId}
                  brandName={brandName}
                />

                {/* Single Primary Save CTA */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.10] pt-5">
                  <div className="text-xs text-[#A3A8B8]">
                    Bấm lưu sẽ tăng <code>config_version</code> lên{" "}
                    <span className="font-mono text-[#EDEDEF]">
                      v{config.config_version + 1}
                    </span>
                    . Host tự áp dụng trong vòng ~10–15s.
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving}
                    className={`${GLASS_BTN_PRIMARY} h-11 px-5 text-sm`}
                  >
                    <Save size={15} strokeWidth={1.5} />
                    <span>{saving ? "Đang lưu & đồng bộ..." : "Lưu & Đồng bộ"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
      </section>
    </div>
  );
}
