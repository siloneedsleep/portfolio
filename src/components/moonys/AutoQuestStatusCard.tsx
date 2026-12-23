"use client";

import {
  Clock,
  Infinity as InfinityIcon,
  KeyRound,
  Laptop,
  Loader2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type AutoQuestStatusPayload = {
  ok?: boolean;
  hasAccess: boolean;
  status: "active" | "expired" | "revoked" | "none";
  permanent: boolean;
  expiresAt: string | null;
  remainingDays: number | null;
  keyPrefix: string | null;
  deviceBound: boolean;
  totalMonthsBought: number;
  resetCooldownEndsAt: string | null;
  resetCooldownRemainingMs: number;
};

function formatMaskedKeyPrefix(prefix: string | null): string {
  if (!prefix) return "Chưa cấp mã";
  const parts = prefix
    .trim()
    .toUpperCase()
    .split("-")
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}-${parts[1]}-••••`;
  }
  return `${prefix.trim().toUpperCase()}-••••`;
}

function formatExpiryDateVi(iso: string | null): string {
  if (!iso) return "—";
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(ms));
}

function formatCooldownShortVi(remainingMs: number): string {
  const totalMinutes = Math.max(1, Math.ceil(remainingMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours}g ${minutes}p`;
  if (hours > 0) return `${hours} giờ`;
  return `${minutes} phút`;
}

export function AutoQuestStatusCard() {
  const [data, setData] = useState<AutoQuestStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const response = await fetch("/moonys/api/autoquest/me", {
        cache: "no-store",
      });
      if (!response.ok) {
        setLoadError(true);
        return;
      }
      const json = (await response.json()) as AutoQuestStatusPayload;
      setData(json);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function handleResetDevice() {
    if (!data || resetting) return;
    setResetting(true);
    try {
      const response = await fetch("/moonys/api/autoquest/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_device" }),
      });
      const json = (await response.json()) as AutoQuestStatusPayload & {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!response.ok || !json.ok) {
        toast.error(json.error || "Không thể gỡ thiết bị lúc này.");
        if (typeof json.resetCooldownRemainingMs === "number") {
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  resetCooldownRemainingMs: json.resetCooldownRemainingMs,
                  resetCooldownEndsAt: json.resetCooldownEndsAt ?? prev.resetCooldownEndsAt,
                }
              : prev,
          );
        }
        return;
      }

      setData(json);
      toast.success(json.message || "Đã gỡ thiết bị cũ thành công.");
    } catch {
      toast.error("Kết nối tạm gián đoạn. Vui lòng thử lại sau.");
    } finally {
      setResetting(false);
    }
  }

  const onCooldown = Boolean(data && data.resetCooldownRemainingMs > 0);
  const canShowResetButton = Boolean(
    data && data.status === "active" && data.deviceBound,
  );

  return (
      <section
        aria-label="Trạng thái bản quyền Silo AutoQuest"
        className="rounded-[20px] border border-white/[0.08] border-t-white/[0.16] bg-[#0B0D14]/85 px-5 py-4 text-[#EDEDEF] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_18px_42px_rgba(4,4,10,0.48)] backdrop-blur-xl"
      >
        {loading ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="mapp-v2-skeleton h-9 w-9 rounded-xl" />
              <div className="space-y-2">
                <div className="mapp-v2-skeleton h-3.5 w-36 rounded-md" />
                <div className="mapp-v2-skeleton h-3 w-52 rounded-md" />
              </div>
            </div>
            <div className="mapp-v2-skeleton h-8 w-32 rounded-lg" />
          </div>
        ) : loadError || !data ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-[#8A8F98]">
              <ShieldAlert size={16} strokeWidth={1.5} className="shrink-0 text-amber-300/80" />
              <span>Chưa tải được trạng thái Silo AutoQuest.</span>
            </div>
            <button
              type="button"
              onClick={() => void loadStatus()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.1] border-t-white/[0.18] bg-white/[0.04] px-3 text-xs font-medium text-[#EDEDEF] transition hover:bg-white/[0.09]"
            >
              <RotateCcw size={13} strokeWidth={1.5} aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Identity & Status Pill */}
            <div className="flex min-w-0 items-start gap-3">
              <span
                className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${
                  data.status === "active"
                    ? "border-emerald-400/25 bg-emerald-500/[0.08] text-emerald-300"
                    : data.status === "revoked"
                      ? "border-rose-400/25 bg-rose-500/[0.08] text-rose-300"
                      : "border-white/[0.1] bg-white/[0.04] text-[#8A8F98]"
                }`}
              >
                {data.status === "active" ? (
                  <ShieldCheck size={17} strokeWidth={1.5} aria-hidden="true" />
                ) : data.status === "revoked" || data.status === "expired" ? (
                  <ShieldAlert size={17} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <KeyRound size={17} strokeWidth={1.5} aria-hidden="true" />
                )}
              </span>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="m-0 text-sm font-semibold tracking-tight text-[#EDEDEF]">
                    Silo AutoQuest
                  </h2>

                  {data.status === "active" && data.permanent ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/[0.1] px-2 py-0.5 text-[11px] font-medium text-emerald-200">
                      <InfinityIcon size={11} strokeWidth={1.6} aria-hidden="true" />
                      <span>Vĩnh viễn</span>
                    </span>
                  ) : data.status === "active" ? (
                    <span className="mapp-mono tabular-nums inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/[0.1] px-2 py-0.5 text-[11px] font-medium text-emerald-200">
                      <span>Đang kích hoạt · Còn {data.remainingDays ?? 0} ngày</span>
                    </span>
                  ) : data.status === "expired" ? (
                    <span className="inline-flex items-center rounded-full border border-amber-400/25 bg-amber-500/[0.1] px-2 py-0.5 text-[11px] font-medium text-amber-200">
                      Đã hết hạn
                    </span>
                  ) : data.status === "revoked" ? (
                    <span className="inline-flex items-center rounded-full border border-rose-400/25 bg-rose-500/[0.1] px-2 py-0.5 text-[11px] font-medium text-rose-200">
                      Đã thu hồi
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#8A8F98]">
                      Chưa mở khóa
                    </span>
                  )}
                </div>

                {data.status === "none" ? (
                  <p className="mt-1 mb-0 flex flex-wrap items-center gap-1.5 text-xs text-[#8A8F98]">
                    <Terminal size={12} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                    <span>
                      Gõ <code>/buyauto</code> trên Discord Moonys (10.000.000 MC / 30 ngày) để nhận
                      License Key.
                    </span>
                  </p>
                ) : data.status === "expired" ? (
                  <p className="mt-1 mb-0 text-xs text-[#8A8F98]">
                    Gói đã hết hạn ngày{" "}
                    <span className="mapp-mono tabular-nums text-[#EDEDEF]">
                      {formatExpiryDateVi(data.expiresAt)}
                    </span>
                    . Gõ <code>/buyauto</code> trên Discord Moonys để gia hạn 30 ngày.
                  </p>
                ) : data.status === "revoked" ? (
                  <p className="mt-1 mb-0 text-xs text-[#8A8F98]">
                    Quyền truy cập AutoQuest đã bị thu hồi bởi quản trị viên.
                  </p>
                ) : (
                  <p className="mt-1 mb-0 text-xs text-[#8A8F98]">
                    Xác thực trực tiếp cho cả bản Full và Ban Less trên Chrome.
                  </p>
                )}
              </div>
            </div>

            {/* Metadata Columns & Device Reset */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 lg:justify-end">
              {data.status !== "none" ? (
                <>
                  <div className="flex items-center gap-2 text-xs">
                    <Clock size={13.5} strokeWidth={1.5} className="shrink-0 text-[#8A8F98]" aria-hidden="true" />
                    <div className="grid leading-tight">
                      <span className="text-[10.5px] uppercase tracking-wider text-[#8A8F98]">
                        Thời hạn
                      </span>
                      <span className="mapp-mono tabular-nums text-[12px] font-medium text-[#EDEDEF]">
                        {data.permanent && data.status === "active"
                          ? "Vĩnh viễn"
                          : data.status === "active"
                            ? `Còn ${data.remainingDays ?? 0} ngày · ${formatExpiryDateVi(data.expiresAt)}`
                            : data.expiresAt
                              ? `0 ngày · ${formatExpiryDateVi(data.expiresAt)}`
                              : "0 ngày"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <KeyRound size={13.5} strokeWidth={1.5} className="shrink-0 text-[#8A8F98]" aria-hidden="true" />
                    <div className="grid leading-tight">
                      <span className="text-[10.5px] uppercase tracking-wider text-[#8A8F98]">
                        Mã khóa
                      </span>
                      <span className="mapp-mono tabular-nums text-[12px] font-medium text-[#EDEDEF]">
                        {formatMaskedKeyPrefix(data.keyPrefix)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <Laptop size={13.5} strokeWidth={1.5} className="shrink-0 text-[#8A8F98]" aria-hidden="true" />
                    <div className="grid leading-tight">
                      <span className="text-[10.5px] uppercase tracking-wider text-[#8A8F98]">
                        Thiết bị
                      </span>
                      <span className="mapp-mono tabular-nums text-[12px] font-medium text-[#EDEDEF]">
                        {data.deviceBound ? "Đã gắn 1 thiết bị" : "Chưa gắn thiết bị"}
                        {data.totalMonthsBought > 0 ? ` · ${data.totalMonthsBought} tháng` : ""}
                      </span>
                    </div>
                  </div>
                </>
              ) : null}

              {canShowResetButton ? (
                <button
                  type="button"
                  disabled={resetting || onCooldown}
                  onClick={() => void handleResetDevice()}
                  title={
                    onCooldown
                      ? `Đang chờ hồi lượt gỡ thiết bị (${formatCooldownShortVi(data.resetCooldownRemainingMs)})`
                      : "Gỡ liên kết thiết bị hiện tại để đăng nhập trên máy khác (hồi 12 giờ)"
                  }
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-rose-400/20 bg-rose-500/[0.08] px-3 text-xs font-medium text-rose-200/90 transition hover:border-rose-400/45 hover:bg-rose-500/20 hover:text-rose-100 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {resetting ? (
                    <Loader2 size={13} strokeWidth={1.5} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw size={13} strokeWidth={1.5} aria-hidden="true" />
                  )}
                  <span className="mapp-mono tabular-nums">
                    {resetting
                      ? "Đang gỡ..."
                      : onCooldown
                        ? `Chờ ${formatCooldownShortVi(data.resetCooldownRemainingMs)}`
                        : "Gỡ thiết bị cũ"}
                  </span>
                </button>
              ) : null}
            </div>
          </div>
        )}
      </section>
  );
}
