"use client";

import { DiscordSDK, patchUrlMappings } from "@discord/embedded-app-sdk";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { LiveUserProfile, MoonysRole } from "@/src/lib/moonys-db";

export type ShareInviteParams = {
  gameTitle: string;
  roomId: string;
  roomPath: string;
};

export type DiscordPresencePayload = {
  details: string;
  state: string;
  partySize?: [number, number] | null;
};

export type ActivityAuthState = {
  isEmbedded: boolean;
  isPip: boolean;
  status: "idle" | "authenticating" | "authenticated" | "error";
  stepLabel: string | null;
  error: string | null;
  role: MoonysRole | null;
  profile: LiveUserProfile | null;
  channelId: string | null;
  guildId: string | null;
  instanceId: string | null;
  retryHandshake: () => void;
  updateDiscordActivity: (payload: DiscordPresencePayload) => Promise<void>;
  shareRoomInvite: (params: ShareInviteParams) => Promise<"invited" | "copied" | "failed">;
};

const HANDSHAKE_TIMEOUT_MS = 8_000;
const STORAGE_IS_ACTIVITY = "moonys_is_activity";
const STORAGE_CTX = "moonys_activity_ctx";
const STORAGE_JWT = "moonys_activity_jwt";

const noopShare = async (): Promise<"invited" | "copied" | "failed"> => "failed";
const noopPresence = async (): Promise<void> => undefined;
const noopRetry = (): void => undefined;

const DiscordActivityContext = createContext<ActivityAuthState>({
  isEmbedded: false,
  isPip: false,
  status: "idle",
  stepLabel: null,
  error: null,
  role: null,
  profile: null,
  channelId: null,
  guildId: null,
  instanceId: null,
  retryHandshake: noopRetry,
  updateDiscordActivity: noopPresence,
  shareRoomInvite: noopShare,
});

export function useDiscordActivity(): ActivityAuthState {
  return useContext(DiscordActivityContext);
}

/**
 * Declarative hook for pages & game arenas to publish live Discord Rich Presence.
 */
export function useDiscordPresence(payload: DiscordPresencePayload | null): void {
  const { updateDiscordActivity } = useDiscordActivity();
  const details = payload?.details ?? "";
  const state = payload?.state ?? "";
  const partyCur = payload?.partySize ? payload.partySize[0] : 0;
  const partyMax = payload?.partySize ? payload.partySize[1] : 0;

  useEffect(() => {
    if (!details && !state) return;
    const partySize: [number, number] | null =
      partyCur > 0 && partyMax > 0 ? [partyCur, partyMax] : null;
    void updateDiscordActivity({ details, state, partySize });
  }, [details, state, partyCur, partyMax, updateDiscordActivity]);
}

function safeSessionGet(key: string): string | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): void {
  try {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}

function validSnow(v: string | null | undefined): string | null {
  return v && /^[1-9]\d{16,19}$/.test(v) ? v : null;
}

function extractClientIdFromHost(): string {
  if (typeof window === "undefined") return "";
  const m = /^(\d{17,20})\.discordsays\.com$/i.exec(window.location.hostname || "");
  return m ? m[1] : "";
}

function readIframeQueryContext(): {
  embedded: boolean;
  channelId: string | null;
  guildId: string | null;
  instanceId: string | null;
} {
  if (typeof window === "undefined") {
    return { embedded: false, channelId: null, guildId: null, instanceId: null };
  }
  const hostname = (window.location.hostname || "").toLowerCase();
  const isDiscordsaysHost =
    hostname === "discordsays.com" || hostname.endsWith(".discordsays.com");

  const params = new URLSearchParams(window.location.search);
  const frameId = params.get("frame_id");
  const instanceId = params.get("instance_id");
  const platform = params.get("platform");
  const rawChannel = validSnow(params.get("channel_id"));
  const rawGuild = validSnow(params.get("guild_id"));

  let storedCtx: {
    channelId?: string | null;
    guildId?: string | null;
    instanceId?: string | null;
  } = {};
  const rawStored = safeSessionGet(STORAGE_CTX);
  if (rawStored) {
    try {
      storedCtx = JSON.parse(rawStored) as typeof storedCtx;
    } catch {
      storedCtx = {};
    }
  }

  const embedded =
    isDiscordsaysHost ||
    Boolean(frameId || instanceId || platform) ||
    safeSessionGet(STORAGE_IS_ACTIVITY) === "1";

  const resolved = {
    embedded,
    channelId: rawChannel ?? validSnow(storedCtx.channelId) ?? null,
    guildId: rawGuild ?? validSnow(storedCtx.guildId) ?? null,
    instanceId: instanceId || storedCtx.instanceId || null,
  };

  if (embedded) {
    safeSessionSet(STORAGE_IS_ACTIVITY, "1");
    safeSessionSet(
      STORAGE_CTX,
      JSON.stringify({
        channelId: resolved.channelId,
        guildId: resolved.guildId,
        instanceId: resolved.instanceId,
      }),
    );
  }

  return resolved;
}

let urlMappingsPatched = false;
let fetchInterceptorInstalled = false;

function installActivityBearerFetchInterceptor(): void {
  if (fetchInterceptorInstalled || typeof window === "undefined") return;
  fetchInterceptorInstalled = true;
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const token = safeSessionGet(STORAGE_JWT);
    if (token) {
      const urlStr =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      const isLocalMoonysApi =
        urlStr.startsWith("/moonys/api/") ||
        urlStr.startsWith("/api/") ||
        (urlStr.includes("/moonys/api/") && urlStr.startsWith(window.location.origin));
      if (isLocalMoonysApi) {
        const headers = new Headers(
          init?.headers || (input instanceof Request ? input.headers : undefined),
        );
        if (!headers.has("Authorization") && headers.get("x-skip-activity-bearer") !== "1") {
          headers.set("Authorization", `Bearer ${token}`);
        }
        headers.delete("x-skip-activity-bearer");
        return origFetch(input, { ...init, headers });
      }
    }
    return origFetch(input, init);
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function DiscordActivityProvider({
  clientId,
  children,
}: {
  clientId: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const sdkRef = useRef<DiscordSDK | null>(null);
  const authenticatedRef = useRef(false);
  const sessionStartSecRef = useRef<number>(Math.floor(Date.now() / 1000));
  const lastPresenceKeyRef = useRef<string>("");
  const pendingPresenceRef = useRef<DiscordPresencePayload | null>(null);
  const [attemptSeq, setAttemptSeq] = useState(0);
  const [isPip, setIsPip] = useState(false);

  const [state, setState] = useState<
    Omit<
      ActivityAuthState,
      "isPip" | "retryHandshake" | "updateDiscordActivity" | "shareRoomInvite"
    >
  >(() => {
    const initialCtx = readIframeQueryContext();
    return {
      isEmbedded: initialCtx.embedded,
      status: initialCtx.embedded ? "authenticating" : "idle",
      stepLabel: initialCtx.embedded ? "Đang khởi tạo kết nối Discord Activity..." : null,
      error: null,
      role: null,
      profile: null,
      channelId: initialCtx.channelId,
      guildId: initialCtx.guildId,
      instanceId: initialCtx.instanceId,
    };
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const updatePip = () => {
      setIsPip(window.innerWidth < 540 || window.innerHeight < 450);
    };
    updatePip();
    window.addEventListener("resize", updatePip, { passive: true });
    return () => window.removeEventListener("resize", updatePip);
  }, []);

  useEffect(() => {
    const queryCtx = readIframeQueryContext();
    if (!queryCtx.embedded || typeof document === "undefined") return;
    installActivityBearerFetchInterceptor();

    const handleImgError = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) return;
      const src = target.currentSrc || target.src || "";
      if (!src || target.dataset.moonysProxied === "1") return;
      if (
        src.startsWith("https://cdn.discordapp.com/") ||
        src.startsWith("https://media.discordapp.net/")
      ) {
        target.dataset.moonysProxied = "1";
        target.src = `/moonys/api/avatar-proxy?url=${encodeURIComponent(src)}`;
      }
    };

    document.addEventListener("error", handleImgError, true);
    return () => document.removeEventListener("error", handleImgError, true);
  }, []);

  const applyRichPresence = useCallback(
    async (payload: DiscordPresencePayload) => {
      pendingPresenceRef.current = payload;
      const sdk = sdkRef.current;
      if (!sdk || !authenticatedRef.current) return;

      const partyCur = payload.partySize ? Math.max(1, Math.floor(payload.partySize[0])) : 0;
      const partyMax = payload.partySize ? Math.max(partyCur, Math.floor(payload.partySize[1])) : 0;
      const dedupeKey = `${payload.details}|${payload.state}|${partyCur}/${partyMax}`;
      if (lastPresenceKeyRef.current === dedupeKey) return;
      lastPresenceKeyRef.current = dedupeKey;

      const partyId = sdk.instanceId || state.instanceId || "moonys-party";
      const baseActivity = {
        type: 0,
        details: payload.details,
        state: payload.state,
        timestamps: { start: sessionStartSecRef.current },
        ...(partyCur > 0 && partyMax > 0
          ? { party: { id: partyId, size: [partyCur, partyMax] as [number, number] } }
          : {}),
      };

      try {
        await sdk.commands.setActivity({
          activity: {
            ...baseActivity,
            assets: {
              large_image: "moonys_logo",
              large_text: "Moonys Mini App",
            },
          },
        });
      } catch {
        try {
          await sdk.commands.setActivity({ activity: baseActivity });
        } catch {
          // Silently ignore if rpc.activities.write scope was declined
        }
      }
    },
    [state.instanceId],
  );

  const retryHandshake = useCallback(() => {
    authenticatedRef.current = false;
    lastPresenceKeyRef.current = "";
    setAttemptSeq((n) => n + 1);
  }, []);

  useEffect(() => {
    const queryCtx = readIframeQueryContext();
    if (!queryCtx.embedded) return;

    installActivityBearerFetchInterceptor();

    if (!urlMappingsPatched && process.env.NEXT_PUBLIC_DISCORD_PATCH_CDN === "1") {
      try {
        patchUrlMappings([
          { prefix: "/cdn", target: "cdn.discordapp.com" },
          { prefix: "/media", target: "media.discordapp.net" },
        ]);
        urlMappingsPatched = true;
      } catch {
        // Ignore if environment does not allow URL patching
      }
    }

    const resolvedClientId = (
      clientId ||
      process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID ||
      extractClientIdFromHost() ||
      ""
    ).trim();

    if (!resolvedClientId) {
      setState({
        isEmbedded: true,
        status: "error",
        stepLabel: null,
        error: "Thiếu cấu hình DISCORD_CLIENT_ID / NEXT_PUBLIC_DISCORD_CLIENT_ID cho Discord Activity.",
        role: null,
        profile: null,
        channelId: queryCtx.channelId,
        guildId: queryCtx.guildId,
        instanceId: queryCtx.instanceId,
      });
      return;
    }

    let cancelled = false;
    setState((prev) => ({
      ...prev,
      isEmbedded: true,
      status: "authenticating",
      stepLabel: "Đang kết nối Discord Embedded App SDK...",
      error: null,
    }));

    const handshake = async () => {
      let discordSdk = sdkRef.current;
      if (!discordSdk) {
        discordSdk = new DiscordSDK(resolvedClientId);
        sdkRef.current = discordSdk;
      }

      await discordSdk.ready();
      if (cancelled) return;

      const liveChannelId = validSnow(discordSdk.channelId) ?? queryCtx.channelId;
      const liveGuildId = validSnow(discordSdk.guildId) ?? queryCtx.guildId;
      const liveInstanceId = discordSdk.instanceId || queryCtx.instanceId;
      safeSessionSet(
        STORAGE_CTX,
        JSON.stringify({
          channelId: liveChannelId,
          guildId: liveGuildId,
          instanceId: liveInstanceId,
        }),
      );

      setState((prev) => ({
        ...prev,
        stepLabel: "Đang cấp quyền phiên Discord Activity...",
        channelId: liveChannelId,
        guildId: liveGuildId,
        instanceId: liveInstanceId,
      }));

      let authCode = "";
      try {
        const res = await discordSdk.commands.authorize({
          client_id: resolvedClientId,
          response_type: "code",
          state: "",
          prompt: "none",
          scope: ["identify", "guilds", "rpc.activities.write"],
        });
        authCode = res.code;
      } catch {
        const fallbackRes = await discordSdk.commands.authorize({
          client_id: resolvedClientId,
          response_type: "code",
          state: "",
          prompt: "none",
          scope: ["identify"],
        });
        authCode = fallbackRes.code;
      }
      if (cancelled) return;

      setState((prev) => ({
        ...prev,
        stepLabel: "Đang đồng bộ hồ sơ & ví MoonCoin từ Moonys BOT...",
      }));

      const tokenRes = await fetch("/moonys/api/auth/discord/activity", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-skip-activity-bearer": "1",
        },
        credentials: "include",
        body: JSON.stringify({ code: authCode }),
      });

      const payload = (await tokenRes.json().catch(() => ({}))) as {
        access_token?: string;
        session_token?: string;
        role?: MoonysRole;
        profile?: LiveUserProfile;
        error?: string;
      };

      if (!tokenRes.ok || !payload.access_token) {
        throw new Error(
          payload.error ||
            `Máy chủ từ chối xác thực Activity (HTTP ${tokenRes.status}).`,
        );
      }

      if (payload.session_token) {
        safeSessionSet(STORAGE_JWT, payload.session_token);
      }

      await discordSdk.commands.authenticate({
        access_token: payload.access_token,
      });
      if (cancelled) return;

      authenticatedRef.current = true;
      setState({
        isEmbedded: true,
        status: "authenticated",
        stepLabel: null,
        error: null,
        role: payload.role ?? "MEMBER",
        profile: payload.profile ?? null,
        channelId: liveChannelId,
        guildId: liveGuildId,
        instanceId: liveInstanceId,
      });

      if (pendingPresenceRef.current) {
        void applyRichPresence(pendingPresenceRef.current);
      } else {
        void applyRichPresence({
          details: "Đang dạo Sảnh Moonys Hub",
          state: "Chọn trò chơi & nhiệm vụ",
        });
      }

      // Check if browser accepted the Partitioned cookie; if blocked (e.g. strict iOS WebKit),
      // navigate cleanly with `_ms` session token so RSC renders authenticated content immediately.
      let cookieAccepted = true;
      try {
        const probe = await fetch("/moonys/api/auth/me", {
          cache: "no-store",
          credentials: "include",
          headers: { "x-skip-activity-bearer": "1" },
        });
        if (probe.status === 401) cookieAccepted = false;
      } catch {
        cookieAccepted = true;
      }

      if (typeof window !== "undefined") {
        const curUrl = new URL(window.location.href);
        const onLoginRoute = curUrl.pathname.endsWith("/login");
        if (!cookieAccepted && payload.session_token && !curUrl.searchParams.has("_ms")) {
          const target = new URL(
            onLoginRoute ? "/moonys" : curUrl.pathname,
            window.location.origin,
          );
          curUrl.searchParams.forEach((v, k) => target.searchParams.set(k, v));
          target.searchParams.set("_ms", payload.session_token);
          router.replace(`${target.pathname}${target.search}`);
          return;
        }
        if (onLoginRoute) {
          router.replace("/moonys");
          return;
        }
      }

      router.refresh();
    };

    void withTimeout(
      handshake(),
      HANDSHAKE_TIMEOUT_MS,
      "Quá thời gian kết nối Discord Activity SDK (8 giây). Vui lòng kiểm tra URL Mapping trong Discord Developer Portal hoặc bấm Thử Kết Nối Lại.",
    ).catch((err: unknown) => {
      if (cancelled) return;
      authenticatedRef.current = false;
      setState((prev) => ({
        ...prev,
        isEmbedded: true,
        status: "error",
        stepLabel: null,
        error:
          err instanceof Error
            ? err.message
            : "Không thể tự động đăng nhập trong Discord Activity.",
      }));
    });

    return () => {
      cancelled = true;
    };
  }, [attemptSeq, applyRichPresence, clientId, router]);

  const shareRoomInvite = useCallback(
    async ({ gameTitle, roomId, roomPath }: ShareInviteParams) => {
      const sdk = sdkRef.current;
      let openedDialog = false;
      if (state.isEmbedded && sdk) {
        try {
          await sdk.commands.openInviteDialog();
          openedDialog = true;
        } catch {
          openedDialog = false;
        }
      }

      try {
        const origin =
          typeof window !== "undefined" && !state.isEmbedded
            ? window.location.origin
            : "";
        const text = origin
          ? `🎮 Vào bàn ${gameTitle} Moonys cùng mình! Mã phòng: ${roomId} — ${origin}${roomPath}`
          : `🎮 Vào bàn ${gameTitle} Moonys cùng mình! Mã phòng: ${roomId}`;
        if (typeof navigator !== "undefined" && navigator.clipboard) {
          await navigator.clipboard.writeText(text);
          return openedDialog ? "invited" : "copied";
        }
      } catch {
        if (openedDialog) return "invited";
      }
      return openedDialog ? "invited" : "failed";
    },
    [state.isEmbedded],
  );

  const memoState = useMemo<ActivityAuthState>(
    () => ({
      ...state,
      isPip,
      retryHandshake,
      updateDiscordActivity: applyRichPresence,
      shareRoomInvite,
    }),
    [state, isPip, retryHandshake, applyRichPresence, shareRoomInvite],
  );

  return (
    <DiscordActivityContext.Provider value={memoState}>
      {children}
    </DiscordActivityContext.Provider>
  );
}
