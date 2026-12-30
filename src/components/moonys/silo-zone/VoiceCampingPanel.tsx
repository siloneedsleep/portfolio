"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Eye,
  EyeOff,
  HeadphoneOff,
  Headphones,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Search,
  Server,
  Users,
  Video,
  VideoOff,
  Volume2,
} from "lucide-react";
import type { PublicSiloZoneStatus, SiloVoiceChannelOption } from "@/src/lib/silo-zone";

export type VoiceCampingPatch = {
  channel_id?: string;
  voice_camping_enabled?: boolean;
  auto_stream?: boolean;
  voice_self_mute?: boolean;
  voice_self_deaf?: boolean;
  voice_self_video?: boolean;
  auto_watch_stream?: boolean;
};

type RecentChannel = {
  channel_id: string;
  channel_name: string;
  guild_name: string;
};

const RECENT_STORAGE_KEY = "moonys_voice_camping_recent_v1";

function formatElapsed(secondsRaw: number): string {
  const s = Math.max(0, Math.floor(secondsRaw));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

function loadRecentChannels(): RecentChannel[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is RecentChannel => Boolean(x && typeof x.channel_id === "string"))
      .slice(0, 6);
  } catch {
    return [];
  }
}

function saveRecentChannel(item: RecentChannel): RecentChannel[] {
  if (typeof window === "undefined" || !item.channel_id) return [];
  const next = [item, ...loadRecentChannels().filter((x) => x.channel_id !== item.channel_id)].slice(
    0,
    6,
  );
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

type Props = {
  status: PublicSiloZoneStatus;
  channelId: string;
  voiceCampingEnabled: boolean;
  autoStream: boolean;
  selfMute: boolean;
  selfDeaf: boolean;
  selfVideo: boolean;
  autoWatchStream: boolean;
  busy: boolean;
  onQuickPatch: (patch: VoiceCampingPatch, toastLabel: string) => Promise<void>;
};

export function VoiceCampingPanel({
  status,
  channelId,
  voiceCampingEnabled,
  autoStream,
  selfMute,
  selfDeaf,
  selfVideo,
  autoWatchStream,
  busy,
  onQuickPatch,
}: Props) {
  const [search, setSearch] = useState("");
  const [manualMode, setManualMode] = useState(false);
  const [manualInput, setManualInput] = useState(channelId);
  const [selectedGuildId, setSelectedGuildId] = useState<string>("all");
  const [recent, setRecent] = useState<RecentChannel[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setRecent(loadRecentChannels());
  }, []);

  useEffect(() => {
    setManualInput(channelId);
  }, [channelId]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const inVoice = Boolean(status.is_online && status.voice_connected);
  const joinedElapsedSec = useMemo(() => {
    if (!inVoice) return 0;
    if (status.voice_joined_at) {
      const ts = Date.parse(status.voice_joined_at);
      if (!Number.isNaN(ts)) return Math.max(0, Math.floor((nowMs - ts) / 1000));
    }
    return status.counted_session_seconds;
  }, [inVoice, status.voice_joined_at, status.counted_session_seconds, nowMs]);

  const channels = useMemo(
    () => status.available_voice_channels ?? [],
    [status.available_voice_channels],
  );

  const guilds = useMemo(() => {
    const map = new Map<string, { guild_id: string; guild_name: string; count: number }>();
    for (const ch of channels) {
      const prev = map.get(ch.guild_id);
      if (prev) prev.count += 1;
      else map.set(ch.guild_id, { guild_id: ch.guild_id, guild_name: ch.guild_name, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => a.guild_name.localeCompare(b.guild_name));
  }, [channels]);

  const filteredChannels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return channels.filter((ch) => {
      if (selectedGuildId !== "all" && ch.guild_id !== selectedGuildId) return false;
      if (!q) return true;
      return (
        ch.channel_name.toLowerCase().includes(q) ||
        ch.guild_name.toLowerCase().includes(q) ||
        ch.channel_id.includes(q) ||
        ch.guild_id.includes(q)
      );
    });
  }, [channels, search, selectedGuildId]);

  async function connectToChannel(ch: {
    channel_id: string;
    channel_name?: string;
    guild_name?: string;
  }) {
    const cleaned = ch.channel_id.trim();
    if (!cleaned) return;
    setRecent(
      saveRecentChannel({
        channel_id: cleaned,
        channel_name: ch.channel_name || cleaned,
        guild_name: ch.guild_name || "Discord Server",
      }),
    );
    await onQuickPatch(
      {
        channel_id: cleaned,
        voice_camping_enabled: true,
      },
      `Đang kết nối vào #${ch.channel_name || cleaned}...`,
    );
  }

  return (
    <div className="space-y-5 rounded-3xl border border-white/[0.13] border-t-white/[0.24] bg-white/[0.04] p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Volume2 size={16} strokeWidth={1.6} className="text-[#B8A9FF]" />
            <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#EDEDEF]">
              Treo Voice 24/7 (Voice Camping)
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
                inVoice
                  ? "border-[#10B981]/40 bg-[#10B981]/15 text-[#A7F3D0]"
                  : "border-white/[0.14] bg-white/[0.05] text-[#A3A8B8]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  inVoice ? "animate-pulse bg-[#34D399]" : "bg-[#71717A]"
                }`}
              />
              {inVoice ? "Đang trong Voice" : "Đang chờ"}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#A3A8B8]">
            Treo tài khoản trong kênh thoại 24/7 — bật/tắt Mic, Loa, Camera, Go Live và Tự động xem Stream ngay không cần rời phòng.
          </p>
        </div>

        {inVoice ? (
          <div className="rounded-xl border border-white/[0.14] bg-black/35 px-3 py-1.5 font-mono text-xs text-[#EDEDEF]">
            {formatElapsed(joinedElapsedSec)}
          </div>
        ) : null}
      </div>

      {/* Discord-style Voice Preview Card + Circular Action Bar */}
      <div className="rounded-2xl border border-white/[0.12] bg-[#0B0C10]/85 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {status.presence.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={status.presence.avatar_url}
                alt={status.presence.display_name || "Avatar"}
                className={`h-11 w-11 rounded-full object-cover ring-2 ${
                  inVoice ? "ring-[#34D399]/70" : "ring-white/15"
                }`}
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.08] text-xs font-semibold text-[#EDEDEF]">
                VC
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-medium text-[#EDEDEF]">
                  {status.presence.display_name || "Tài khoản Discord"}
                </span>
                {status.stream_active ? (
                  <span className="rounded-md bg-[#EF4444] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                    LIVE
                  </span>
                ) : null}
                {inVoice && selfVideo ? (
                  <span className="rounded-md border border-[#B8A9FF]/40 bg-[#B8A9FF]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#DDD6FE]">
                    CAM
                  </span>
                ) : null}
                {status.watching_stream ? (
                  <span className="rounded-md border border-[#10B981]/40 bg-[#10B981]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#A7F3D0]">
                    ĐANG XEM STREAM
                  </span>
                ) : null}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#A3A8B8]">
                {inVoice ? (
                  <>
                    <span className="truncate text-[#D5D8E2]">
                      #{status.channel_name || status.channel_id || "voice"}
                    </span>
                    {status.voice_guild_name ? (
                      <>
                        <span>·</span>
                        <span className="truncate">{status.voice_guild_name}</span>
                      </>
                    ) : null}
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[#A7F3D0]">
                      <Users size={12} />
                      {status.viewers} người khác
                    </span>
                  </>
                ) : (
                  <span>Kết nối một kênh thoại bên dưới để bắt đầu treo Voice</span>
                )}
              </div>
            </div>
          </div>

          {busy ? (
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#B8A9FF]">
              <Loader2 size={13} className="animate-spin" />
              Đang đồng bộ...
            </span>
          ) : null}
        </div>

        {/* Circular Action Controls Bar (Afterlife Voice Camping style) */}
        <div className="mt-5 flex flex-wrap items-start justify-center gap-3 border-t border-white/[0.08] pt-4 sm:justify-start">
          {/* Mute */}
          <div className="flex w-16 flex-col items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onQuickPatch(
                  { voice_self_mute: !selfMute },
                  !selfMute ? "Đã bật Tắt Mic (Mute)" : "Đã mở Mic",
                )
              }
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-all active:scale-95 disabled:opacity-50 ${
                selfMute
                  ? "border-[#F43F5E]/50 bg-[#F43F5E]/20 text-[#FDA4AF]"
                  : "border-white/15 bg-white/[0.05] text-[#EDEDEF] hover:bg-white/[0.12]"
              }`}
              title="Tắt / Mở Mic"
            >
              {selfMute ? <MicOff size={18} strokeWidth={1.7} /> : <Mic size={18} strokeWidth={1.7} />}
            </button>
            <span className="text-center text-[11px] text-[#A3A8B8]">
              {selfMute ? "Đang Mute" : "Mic"}
            </span>
          </div>

          {/* Deafen */}
          <div className="flex w-16 flex-col items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onQuickPatch(
                  { voice_self_deaf: !selfDeaf },
                  !selfDeaf ? "Đã bật Tắt Loa (Deafen)" : "Đã mở Loa",
                )
              }
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-all active:scale-95 disabled:opacity-50 ${
                selfDeaf
                  ? "border-[#F43F5E]/50 bg-[#F43F5E]/20 text-[#FDA4AF]"
                  : "border-white/15 bg-white/[0.05] text-[#EDEDEF] hover:bg-white/[0.12]"
              }`}
              title="Tắt / Mở Loa"
            >
              {selfDeaf ? (
                <HeadphoneOff size={18} strokeWidth={1.7} />
              ) : (
                <Headphones size={18} strokeWidth={1.7} />
              )}
            </button>
            <span className="text-center text-[11px] text-[#A3A8B8]">
              {selfDeaf ? "Tắt Loa" : "Loa"}
            </span>
          </div>

          {/* Camera */}
          <div className="flex w-16 flex-col items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onQuickPatch(
                  { voice_self_video: !selfVideo },
                  !selfVideo ? "Đã bật Camera" : "Đã tắt Camera",
                )
              }
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-all active:scale-95 disabled:opacity-50 ${
                selfVideo
                  ? "border-[#B8A9FF]/60 bg-[#B8A9FF]/20 text-[#DDD6FE]"
                  : "border-white/15 bg-white/[0.05] text-[#EDEDEF] hover:bg-white/[0.12]"
              }`}
              title="Bật / Tắt Camera"
            >
              {selfVideo ? (
                <Video size={18} strokeWidth={1.7} />
              ) : (
                <VideoOff size={18} strokeWidth={1.7} />
              )}
            </button>
            <span className="text-center text-[11px] text-[#A3A8B8]">Camera</span>
          </div>

          {/* Go Live */}
          <div className="flex w-16 flex-col items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onQuickPatch(
                  {
                    auto_stream: !autoStream,
                    voice_camping_enabled: !autoStream ? true : voiceCampingEnabled,
                  },
                  !autoStream ? "Đã bật Go Live Stream" : "Đã tắt Go Live Stream",
                )
              }
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-all active:scale-95 disabled:opacity-50 ${
                autoStream
                  ? "border-[#EF4444]/60 bg-[#EF4444]/20 text-[#FCA5A5]"
                  : "border-white/15 bg-white/[0.05] text-[#EDEDEF] hover:bg-white/[0.12]"
              }`}
              title="Bật / Tắt Go Live Stream"
            >
              <Radio size={18} strokeWidth={1.7} />
            </button>
            <span className="text-center text-[11px] text-[#A3A8B8]">
              {autoStream ? "Đang Live" : "Go Live"}
            </span>
          </div>

          {/* Auto Watch Stream (Opcode 20) */}
          <div className="flex w-20 flex-col items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onQuickPatch(
                  { auto_watch_stream: !autoWatchStream },
                  !autoWatchStream
                    ? "Đã bật Tự động xem Stream (Op 20)"
                    : "Đã tắt Tự động xem Stream",
                )
              }
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-all active:scale-95 disabled:opacity-50 ${
                autoWatchStream
                  ? "border-[#10B981]/55 bg-[#10B981]/20 text-[#A7F3D0]"
                  : "border-white/15 bg-white/[0.05] text-[#EDEDEF] hover:bg-white/[0.12]"
              }`}
              title="Tự động gửi Opcode 20 xem stream của người khác trong cùng phòng thoại"
            >
              {autoWatchStream ? (
                <Eye size={18} strokeWidth={1.7} />
              ) : (
                <EyeOff size={18} strokeWidth={1.7} />
              )}
            </button>
            <span className="text-center text-[11px] leading-tight text-[#A3A8B8]">
              {autoWatchStream ? "Tự xem: Bật" : "Tự xem"}
            </span>
          </div>

          {/* Divider */}
          <div className="mx-1 mt-2 hidden h-8 w-px bg-white/10 sm:block" />

          {/* Disconnect */}
          <div className="flex w-16 flex-col items-center gap-1.5">
            <button
              type="button"
              disabled={busy || (!voiceCampingEnabled && !autoStream && !inVoice)}
              onClick={() =>
                onQuickPatch(
                  { voice_camping_enabled: false, auto_stream: false },
                  "Đã ngắt kết nối khỏi kênh thoại",
                )
              }
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#FDA4AF] transition-all hover:bg-[#F43F5E]/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              title="Rời kênh thoại"
            >
              <PhoneOff size={18} strokeWidth={1.7} />
            </button>
            <span className="text-center text-[11px] text-[#FDA4AF]">Rời phòng</span>
          </div>
        </div>
      </div>

      {/* Server & Channel Picker (Afterlife style) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#C7CAD1]">
            Chọn kênh thoại ({channels.length} kênh khả dụng)
          </span>
          <button
            type="button"
            onClick={() => setManualMode((v) => !v)}
            className="text-xs text-[#B8A9FF] hover:underline"
          >
            {manualMode ? "← Chọn từ danh sách Server" : "Nhập Channel ID thủ công"}
          </button>
        </div>

        {/* Recently Joined Chips */}
        {recent.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] text-[#8A8F98]">Gần đây:</span>
            {recent.map((r) => (
              <button
                key={r.channel_id}
                type="button"
                disabled={busy}
                onClick={() => connectToChannel(r)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  channelId === r.channel_id && voiceCampingEnabled
                    ? "border-[#10B981]/45 bg-[#10B981]/15 text-[#A7F3D0]"
                    : "border-white/[0.12] bg-white/[0.04] text-[#D5D8E2] hover:bg-white/[0.10]"
                }`}
              >
                <Volume2 size={11} />
                <span className="max-w-[130px] truncate">{r.channel_name}</span>
              </button>
            ))}
          </div>
        ) : null}

        {manualMode || channels.length === 0 ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Dán Discord Voice Channel ID (17–20 số) hoặc link kênh..."
              className="h-10 flex-1 rounded-xl border border-white/[0.14] bg-white/[0.05] px-3.5 font-mono text-sm text-[#EDEDEF] placeholder:text-[#8A8F98]/70 outline-none focus:border-white/[0.32]"
            />
            <button
              type="button"
              disabled={busy || !manualInput.trim()}
              onClick={() => connectToChannel({ channel_id: manualInput.trim() })}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/25 bg-[#B8A9FF] px-5 text-xs font-semibold text-[#08090D] transition-colors hover:bg-[#C6B9FF] disabled:opacity-45"
            >
              Kết nối
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8F98]"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo tên server, tên kênh hoặc ID..."
                  className="h-9 w-full rounded-xl border border-white/[0.12] bg-white/[0.04] pl-9 pr-3 text-xs text-[#EDEDEF] placeholder:text-[#8A8F98]/70 outline-none focus:border-white/[0.28]"
                />
              </div>
              <select
                value={selectedGuildId}
                onChange={(e) => setSelectedGuildId(e.target.value)}
                className="h-9 rounded-xl border border-white/[0.12] bg-[#111318] px-3 text-xs text-[#EDEDEF] outline-none focus:border-white/[0.28]"
              >
                <option value="all">Tất cả Server ({guilds.length})</option>
                {guilds.map((g) => (
                  <option key={g.guild_id} value={g.guild_id}>
                    {g.guild_name} ({g.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-52 space-y-1 overflow-y-auto rounded-2xl border border-white/[0.10] bg-black/25 p-2">
              {filteredChannels.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#8A8F98]">
                  Không tìm thấy kênh thoại nào khớp bộ lọc.
                </div>
              ) : (
                filteredChannels.map((ch: SiloVoiceChannelOption) => {
                  const isActive = channelId === ch.channel_id && (voiceCampingEnabled || autoStream);
                  return (
                    <button
                      key={ch.channel_id}
                      type="button"
                      disabled={busy}
                      onClick={() => connectToChannel(ch)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                        isActive
                          ? "border border-[#10B981]/35 bg-[#10B981]/12 text-[#A7F3D0]"
                          : "border border-transparent text-[#D5D8E2] hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Volume2 size={14} className="shrink-0 opacity-75" />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{ch.channel_name}</div>
                          <div className="flex items-center gap-1 truncate text-[10.5px] text-[#8A8F98]">
                            <Server size={10} />
                            <span className="truncate">{ch.guild_name}</span>
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 font-mono text-[10px]">
                        {isActive ? "Đang chọn" : "Kết nối"}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
