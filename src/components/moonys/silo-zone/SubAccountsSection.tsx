"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  QrCode,
  RefreshCw,
  Trash2,
  UserPlus,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  PublicSiloZoneStatus,
  SiloSubAccountStatus,
} from "@/src/lib/silo-zone";
import { VoiceCampingPanel, type VoiceCampingPatch } from "./VoiceCampingPanel";

export type SubAccountPatch = VoiceCampingPatch & {
  slot: number;
  token?: string;
  clear_token?: boolean;
  follow_main_vc?: boolean;
};

type QrModalState = {
  slot: number;
  sessionId: string;
  status: "pending" | "ready" | "scanned" | "completed" | "failed" | "cancelled" | "expired";
  qrUrl: string | null;
  scannedUser: { id: string; username: string; avatar_url: string | null } | null;
  error: string | null;
  expiresAt: string | null;
};

type Props = {
  status: PublicSiloZoneStatus;
  busy: boolean;
  onPatchSubAccount: (patch: SubAccountPatch, toastLabel: string) => Promise<void>;
  onQrCompleted: () => Promise<void>;
};

export function SubAccountsSection({
  status,
  busy,
  onPatchSubAccount,
  onQrCompleted,
}: Props) {
  const [expandedSlots, setExpandedSlots] = useState<Record<number, boolean>>({ 0: true, 1: false });
  const [tokenInputSlot, setTokenInputSlot] = useState<number | null>(null);
  const [tokenDraft, setTokenDraft] = useState("");
  const [showToken, setShowToken] = useState(false);

  const [qrModal, setQrModal] = useState<QrModalState | null>(null);
  const [qrStartingSlot, setQrStartingSlot] = useState<number | null>(null);
  const [qrNowMs, setQrNowMs] = useState(() => Date.now());
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const subAccounts: SiloSubAccountStatus[] = [0, 1].map((slot) => {
    const found = status.sub_accounts?.find((s) => s.slot === slot);
    return (
      found ?? {
        slot,
        has_token: false,
        is_online: false,
        voice_connected: false,
        voice_joined_at: null,
        voice_guild_name: null,
        channel_id: "",
        channel_name: null,
        stream_active: false,
        watching_stream: false,
        watching_stream_key: null,
        viewers: 0,
        user_id: null,
        user_tag: null,
        display_name: null,
        avatar_url: null,
        last_error: null,
        available_voice_channels: [],
        voice_camping_enabled: true,
        follow_main_vc: true,
        auto_stream: false,
        voice_self_mute: true,
        voice_self_deaf: false,
        voice_self_video: false,
        auto_watch_stream: true,
      }
    );
  });

  async function startQrLogin(slot: number) {
    setQrStartingSlot(slot);
    try {
      const res = await fetch("/moonys/api/silo-zone/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        session_id?: string;
        status?: QrModalState["status"];
        expires_at?: string;
        error?: string;
      };
      if (!res.ok || !data.session_id) {
        toast.error(data.error || "Không thể khởi tạo phiên QR.");
        return;
      }
      setQrModal({
        slot,
        sessionId: data.session_id,
        status: data.status || "pending",
        qrUrl: null,
        scannedUser: null,
        error: null,
        expiresAt: data.expires_at || null,
      });
    } catch {
      toast.error("Lỗi mạng khi tạo mã QR.");
    } finally {
      setQrStartingSlot(null);
    }
  }

  async function cancelQrModal() {
    if (qrModal && ["pending", "ready", "scanned"].includes(qrModal.status)) {
      fetch(`/moonys/api/silo-zone/qr?session_id=${encodeURIComponent(qrModal.sessionId)}`, {
        method: "DELETE",
      }).catch(() => undefined);
    }
    setQrModal(null);
  }

  const activeQrSessionId = qrModal?.sessionId ?? null;
  const activeQrStatus = qrModal?.status ?? null;
  const activeQrSlot = qrModal?.slot ?? 0;
  const activeQrUrl = qrModal?.qrUrl ?? null;

  // Render QR code locally on <canvas> (0ms, no external image host, bypasses CSP img-src)
  useEffect(() => {
    if (activeQrStatus !== "ready" || !activeQrUrl || !qrCanvasRef.current) return;
    QRCode.toCanvas(qrCanvasRef.current, activeQrUrl, {
      width: 224,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#09090B",
        light: "#FFFFFF",
      },
    }).catch(() => undefined);
  }, [activeQrStatus, activeQrUrl]);

  // Poll QR session status every 1.5s while modal is open
  useEffect(() => {
    if (
      !activeQrSessionId ||
      !activeQrStatus ||
      !["pending", "ready", "scanned"].includes(activeQrStatus)
    ) {
      return;
    }
    let alive = true;
    const poll = async () => {
      try {
        const res = await fetch(
          `/moonys/api/silo-zone/qr?session_id=${encodeURIComponent(activeQrSessionId)}`,
          { cache: "no-store" },
        );
        if (!res.ok || !alive) return;
        const data = (await res.json().catch(() => ({}))) as {
          status?: QrModalState["status"];
          qr_url?: string | null;
          scanned_user?: QrModalState["scannedUser"];
          error?: string | null;
          expires_at?: string | null;
        };
        if (!alive) return;
        setQrModal((prev) =>
          prev && prev.sessionId === activeQrSessionId
            ? {
                ...prev,
                status: data.status || prev.status,
                qrUrl: data.qr_url ?? prev.qrUrl,
                scannedUser: data.scanned_user ?? prev.scannedUser,
                error: data.error ?? prev.error,
                expiresAt: data.expires_at ?? prev.expiresAt,
              }
            : prev,
        );
        if (data.status === "completed") {
          toast.success(`Đã đăng nhập Acc phụ #${activeQrSlot + 1} bằng mã QR thành công!`);
          setExpandedSlots((prev) => ({ ...prev, [activeQrSlot]: true }));
          await onQrCompleted();
          window.setTimeout(() => {
            if (alive) setQrModal(null);
          }, 1200);
        }
      } catch {
        // ignore transient poll error
      }
    };

    const pollId = window.setInterval(() => void poll(), 1500);
    const tickId = window.setInterval(() => setQrNowMs(Date.now()), 1000);
    void poll();
    return () => {
      alive = false;
      window.clearInterval(pollId);
      window.clearInterval(tickId);
    };
  }, [activeQrSessionId, activeQrStatus, activeQrSlot, onQrCompleted]);

  const qrRemainSec =
    qrModal?.expiresAt && !Number.isNaN(Date.parse(qrModal.expiresAt))
      ? Math.max(0, Math.floor((Date.parse(qrModal.expiresAt) - qrNowMs) / 1000))
      : 0;

  return (
    <div className="space-y-5 rounded-3xl border border-white/[0.13] border-t-white/[0.24] bg-white/[0.035] p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.10)] sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <UserPlus size={16} strokeWidth={1.6} className="text-[#A7F3D0]" />
            <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#EDEDEF]">
              Tài khoản phụ &amp; Bảng Voice Camping #2 / #3 (Tối đa 2 Acc)
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#A3A8B8]">
            Đăng nhập tối đa 2 tài khoản phụ bằng <strong>Mã QR Discord</strong> hoặc <strong>Token</strong>. Khi bật <strong>Theo chân Voice Camping #1</strong>, acc phụ tự động vào đúng phòng thoại của acc chính và tự mở xem Stream (Opcode 20).
          </p>
        </div>
      </div>

      {/* 2 Sub-Account Cards */}
      <div className="space-y-4">
        {subAccounts.map((sub) => {
          const panelNumber = sub.slot + 2; // #2 and #3
          const isExpanded = Boolean(expandedSlots[sub.slot]);
          const isTokenEditing = tokenInputSlot === sub.slot;

          // Build a compatible status object for reusing VoiceCampingPanel
          const syntheticStatus: PublicSiloZoneStatus = {
            ...status,
            is_online: sub.is_online,
            voice_connected: sub.voice_connected,
            voice_joined_at: sub.voice_joined_at,
            voice_guild_name: sub.voice_guild_name,
            channel_id: sub.channel_id,
            channel_name: sub.channel_name,
            stream_active: sub.stream_active,
            watching_stream: sub.watching_stream,
            watching_stream_key: sub.watching_stream_key,
            viewers: sub.viewers,
            available_voice_channels: sub.available_voice_channels,
            presence: {
              ...status.presence,
              user_id: sub.user_id,
              user_tag: sub.user_tag,
              display_name: sub.display_name || `Acc phụ #${sub.slot + 1}`,
              avatar_url: sub.avatar_url,
            },
          };

          return (
            <div
              key={sub.slot}
              className="rounded-2xl border border-white/[0.12] bg-[#0B0C10]/70 p-4 sm:p-5"
            >
              {/* Top Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  {sub.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={sub.avatar_url}
                      alt={sub.display_name || `Acc phụ #${sub.slot + 1}`}
                      className={`h-10 w-10 rounded-full object-cover ring-2 ${
                        sub.voice_connected
                          ? "ring-[#34D399]/70"
                          : sub.is_online
                            ? "ring-[#B8A9FF]/50"
                            : "ring-white/15"
                      }`}
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] font-mono text-xs text-[#C7CAD1]">
                      #{sub.slot + 1}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-[#EDEDEF]">
                        {sub.display_name || `Acc phụ #${sub.slot + 1}`}
                      </span>
                      {sub.user_tag ? (
                        <span className="font-mono text-[11px] text-[#8A8F98]">{sub.user_tag}</span>
                      ) : null}
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                          sub.voice_connected
                            ? "border-[#10B981]/40 bg-[#10B981]/15 text-[#A7F3D0]"
                            : sub.has_token
                              ? "border-[#B8A9FF]/35 bg-[#B8A9FF]/15 text-[#DDD6FE]"
                              : "border-white/[0.12] bg-white/[0.05] text-[#A3A8B8]"
                        }`}
                      >
                        {sub.voice_connected
                          ? "Đang trong Voice"
                          : sub.is_online
                            ? "Online"
                            : sub.has_token
                              ? "Đã lưu Token"
                              : "Chưa đăng nhập"}
                      </span>
                      {sub.watching_stream ? (
                        <span className="rounded-full border border-[#10B981]/45 bg-[#10B981]/15 px-2 py-0.5 font-mono text-[10px] text-[#A7F3D0]">
                          Đang xem Stream (Op 20)
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-xs text-[#A3A8B8]">
                      {sub.voice_connected
                        ? `Đang ở #${sub.channel_name || sub.channel_id}${sub.voice_guild_name ? ` · ${sub.voice_guild_name}` : ""}`
                        : sub.has_token
                          ? sub.follow_main_vc
                            ? "Sẵn sàng tự động vào phòng khi Voice Camping #1 kết nối"
                            : "Mở bảng Voice Camping để chọn kênh thoại"
                          : "Đăng nhập bằng Mã QR hoặc dán Token Discord để bắt đầu"}
                    </div>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || qrStartingSlot === sub.slot}
                    onClick={() => void startQrLogin(sub.slot)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#B8A9FF]/35 bg-[#B8A9FF]/15 px-3 text-xs font-medium text-[#DDD6FE] transition-colors hover:bg-[#B8A9FF]/25 disabled:opacity-50"
                  >
                    {qrStartingSlot === sub.slot ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <QrCode size={13} />
                    )}
                    <span>Đăng nhập QR</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (isTokenEditing) {
                        setTokenInputSlot(null);
                        setTokenDraft("");
                      } else {
                        setTokenInputSlot(sub.slot);
                        setTokenDraft("");
                      }
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/[0.14] bg-white/[0.06] px-3 text-xs text-[#EDEDEF] transition-colors hover:bg-white/[0.12] disabled:opacity-50"
                  >
                    <KeyRound size={13} />
                    <span>Dán Token</span>
                  </button>

                  {sub.has_token ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSlots((prev) => ({
                            ...prev,
                            [sub.slot]: !prev[sub.slot],
                          }))
                        }
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#10B981]/35 bg-[#10B981]/12 px-3 text-xs font-medium text-[#A7F3D0] transition-colors hover:bg-[#10B981]/22"
                      >
                        <Volume2 size={13} />
                        <span>Voice Camping #{panelNumber}</span>
                        {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void onPatchSubAccount(
                            { slot: sub.slot, clear_token: true, voice_camping_enabled: false },
                            `Đã đăng xuất Acc phụ #${sub.slot + 1}`,
                          )
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/12 text-[#FDA4AF] transition-colors hover:bg-[#F43F5E]/22 disabled:opacity-50"
                        title={`Xóa Acc phụ #${sub.slot + 1}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  ) : null}
                </div>
              </div>

              {/* Error banner if any */}
              {sub.last_error ? (
                <div className="mt-3 rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FDA4AF]">
                  Lỗi Acc phụ #{sub.slot + 1}: {sub.last_error}
                </div>
              ) : null}

              {/* Inline Token Input */}
              {isTokenEditing ? (
                <div className="mt-3 flex flex-col gap-2 rounded-xl border border-white/[0.10] bg-white/[0.03] p-3 sm:flex-row">
                  <div className="relative flex-1">
                    <input
                      type={showToken ? "text" : "password"}
                      value={tokenDraft}
                      onChange={(e) => setTokenDraft(e.target.value)}
                      placeholder={`Dán Discord Token cho Acc phụ #${sub.slot + 1}...`}
                      autoComplete="new-password"
                      className="h-9 w-full rounded-xl border border-white/[0.14] bg-black/40 pl-3 pr-9 font-mono text-xs text-[#EDEDEF] placeholder:text-[#8A8F98]/70 outline-none focus:border-white/[0.32]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A3A8B8] hover:text-[#EDEDEF]"
                    >
                      {showToken ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={busy || !tokenDraft.trim()}
                    onClick={async () => {
                      await onPatchSubAccount(
                        {
                          slot: sub.slot,
                          token: tokenDraft.trim(),
                          voice_camping_enabled: true,
                          follow_main_vc: true,
                          auto_watch_stream: true,
                        },
                        `Đã lưu Token Acc phụ #${sub.slot + 1}`,
                      );
                      setTokenInputSlot(null);
                      setTokenDraft("");
                      setExpandedSlots((prev) => ({ ...prev, [sub.slot]: true }));
                    }}
                    className="h-9 rounded-xl bg-[#B8A9FF] px-4 text-xs font-semibold text-[#08090D] transition-colors hover:bg-[#C6B9FF] disabled:opacity-45"
                  >
                    Lưu Token
                  </button>
                </div>
              ) : null}

              {/* Follow Voice Camping #1 Quick Toggle */}
              {sub.has_token ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs text-[#D5D8E2]">
                    <Link2 size={14} className={sub.follow_main_vc ? "text-[#A7F3D0]" : "text-[#8A8F98]"} />
                    <span>
                      <strong>Tự động theo chân Voice Camping #1:</strong> tự vào cùng phòng thoại &amp; tự mở xem Stream (Op 20)
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void onPatchSubAccount(
                        {
                          slot: sub.slot,
                          follow_main_vc: !sub.follow_main_vc,
                          auto_watch_stream: !sub.follow_main_vc ? true : sub.auto_watch_stream,
                        },
                        !sub.follow_main_vc
                          ? `Acc phụ #${sub.slot + 1}: Bật tự theo chân Voice #1`
                          : `Acc phụ #${sub.slot + 1}: Tắt theo chân Voice #1 (chế độ độc lập)`,
                      )
                    }
                    className={`rounded-full border px-3 py-1 font-mono text-[10.5px] transition-colors ${
                      sub.follow_main_vc
                        ? "border-[#10B981]/45 bg-[#10B981]/18 text-[#A7F3D0]"
                        : "border-white/15 bg-white/[0.05] text-[#A3A8B8]"
                    }`}
                  >
                    {sub.follow_main_vc ? "Đang bật" : "Đang tắt"}
                  </button>
                </div>
              ) : null}

              {/* Expandable Voice Camping Panel #2 / #3 */}
              {sub.has_token && isExpanded ? (
                <div className="mt-4">
                  <VoiceCampingPanel
                    status={syntheticStatus}
                    channelId={sub.channel_id}
                    voiceCampingEnabled={sub.voice_camping_enabled}
                    autoStream={sub.auto_stream}
                    selfMute={sub.voice_self_mute}
                    selfDeaf={sub.voice_self_deaf}
                    selfVideo={sub.voice_self_video}
                    autoWatchStream={sub.auto_watch_stream}
                    busy={busy}
                    onQuickPatch={async (patch, label) => {
                      const nextPatch: SubAccountPatch = {
                        slot: sub.slot,
                        ...patch,
                      };
                      // Nếu người dùng chủ động chọn kênh khác thủ công -> tắt follow_main_vc để không bị kéo ngược
                      if (patch.channel_id && patch.channel_id !== status.channel_id) {
                        nextPatch.follow_main_vc = false;
                      }
                      await onPatchSubAccount(
                        nextPatch,
                        `[Acc phụ #${sub.slot + 1}] ${label}`,
                      );
                    }}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* QR Login Modal */}
      {qrModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-white/[0.16] bg-[#0D0F14] p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode size={16} className="text-[#B8A9FF]" />
                <h4 className="text-sm font-semibold text-[#EDEDEF]">
                  Đăng nhập QR · Acc phụ #{qrModal.slot + 1}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => void cancelQrModal()}
                className="rounded-lg p-1 text-[#A3A8B8] hover:bg-white/[0.08] hover:text-[#EDEDEF]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-5 flex flex-col items-center text-center">
              {qrModal.status === "pending" ? (
                <div className="flex h-56 w-56 flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.12] bg-white/[0.03]">
                  <Loader2 size={28} className="animate-spin text-[#B8A9FF]" />
                  <span className="px-4 text-xs text-[#A3A8B8]">
                    Đang kết nối Discord Remote Auth qua host...
                  </span>
                </div>
              ) : qrModal.status === "ready" && qrModal.qrUrl ? (
                <>
                  <div className="overflow-hidden rounded-2xl border-4 border-white bg-white p-1.5 shadow-lg">
                    <canvas
                      ref={qrCanvasRef}
                      width={224}
                      height={224}
                      className="block h-56 w-56"
                    />
                  </div>
                  <p className="mt-3 text-xs text-[#D5D8E2]">
                    Mở app <strong>Discord trên điện thoại</strong> → Cài đặt → <strong>Quét mã QR</strong>
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    <span className="font-mono text-[11px] text-[#B8A9FF]">
                      Hết hạn sau {qrRemainSec}s
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const canvas = qrCanvasRef.current;
                        if (!canvas) return;
                        const a = document.createElement("a");
                        a.href = canvas.toDataURL("image/png");
                        a.download = `discord-qr-acc-${qrModal.slot + 1}.png`;
                        a.click();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] text-[#EDEDEF] hover:bg-white/[0.12]"
                    >
                      <Download size={12} />
                      Lưu ảnh QR
                    </button>
                  </div>
                </>
              ) : qrModal.status === "scanned" ? (
                <div className="flex h-56 w-56 flex-col items-center justify-center gap-3 rounded-2xl border border-[#10B981]/35 bg-[#10B981]/10 p-4">
                  {qrModal.scannedUser?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrModal.scannedUser.avatar_url}
                      alt={qrModal.scannedUser.username}
                      className="h-14 w-14 rounded-full ring-2 ring-[#34D399]"
                    />
                  ) : (
                    <Loader2 size={26} className="animate-spin text-[#34D399]" />
                  )}
                  <div className="text-sm font-semibold text-[#EDEDEF]">
                    {qrModal.scannedUser?.username || "Đã quét mã QR"}
                  </div>
                  <p className="text-xs text-[#A7F3D0]">
                    Bấm <strong>Đồng ý đăng nhập</strong> trên điện thoại để hoàn tất!
                  </p>
                </div>
              ) : qrModal.status === "completed" ? (
                <div className="flex h-56 w-56 flex-col items-center justify-center gap-3 rounded-2xl border border-[#10B981]/40 bg-[#10B981]/15 p-4">
                  <CheckCircle2 size={36} className="text-[#34D399]" />
                  <div className="text-sm font-semibold text-[#A7F3D0]">Đăng nhập thành công!</div>
                </div>
              ) : (
                <div className="flex h-56 w-56 flex-col items-center justify-center gap-3 rounded-2xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 p-4">
                  <div className="text-xs text-[#FDA4AF]">
                    {qrModal.error ||
                      (qrModal.status === "expired"
                        ? "Mã QR đã hết hạn."
                        : "Phiên đăng nhập QR đã bị hủy.")}
                  </div>
                  <button
                    type="button"
                    onClick={() => void startQrLogin(qrModal.slot)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#B8A9FF] px-3.5 py-2 text-xs font-semibold text-[#08090D]"
                  >
                    <RefreshCw size={13} />
                    Tạo mã QR mới
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
