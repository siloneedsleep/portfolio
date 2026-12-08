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

export type ActivityAuthState = {
  isEmbedded: boolean;
  isPip: boolean;
  status: "idle" | "authenticating" | "authenticated" | "error";
  error: string | null;
  role: MoonysRole | null;
  profile: LiveUserProfile | null;
  channelId: string | null;
  guildId: string | null;
  instanceId: string | null;
  shareRoomInvite: (params: ShareInviteParams) => Promise<"invited" | "copied" | "failed">;
};

const noopShare = async (): Promise<"invited" | "copied" | "failed"> => "failed";

const DiscordActivityContext = createContext<ActivityAuthState>({
  isEmbedded: false,
  isPip: false,
  status: "idle",
  error: null,
  role: null,
  profile: null,
  channelId: null,
  guildId: null,
  instanceId: null,
  shareRoomInvite: noopShare,
});

export function useDiscordActivity(): ActivityAuthState {
  return useContext(DiscordActivityContext);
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
  const params = new URLSearchParams(window.location.search);
  const frameId = params.get("frame_id");
  const instanceId = params.get("instance_id");
  const rawChannel = params.get("channel_id");
  const rawGuild = params.get("guild_id");
  const validSnow = (v: string | null) => (v && /^[1-9]\d{16,19}$/.test(v) ? v : null);
  return {
    embedded: Boolean(frameId || instanceId),
    channelId: validSnow(rawChannel),
    guildId: validSnow(rawGuild),
    instanceId: instanceId || null,
  };
}

let urlMappingsPatched = false;

export function DiscordActivityProvider({
  clientId,
  children,
}: {
  clientId: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const startedRef = useRef(false);
  const sdkRef = useRef<DiscordSDK | null>(null);
  const [isPip, setIsPip] = useState(false);

  const [state, setState] = useState<Omit<ActivityAuthState, "isPip" | "shareRoomInvite">>({
    isEmbedded: false,
    status: "idle",
    error: null,
    role: null,
    profile: null,
    channelId: null,
    guildId: null,
    instanceId: null,
  });

  // Detect narrow / Discord Activity Picture-in-Picture viewport cleanly
  useEffect(() => {
    if (typeof window === "undefined") return;
    const updatePip = () => {
      setIsPip(window.innerWidth < 540 || window.innerHeight < 450);
    };
    updatePip();
    window.addEventListener("resize", updatePip, { passive: true });
    return () => window.removeEventListener("resize", updatePip);
  }, []);

  // Capture-phase Discord CDN image fallback inside Activity sandbox so avatars NEVER break
  useEffect(() => {
    const queryCtx = readIframeQueryContext();
    if (!queryCtx.embedded || typeof document === "undefined") return;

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

  useEffect(() => {
    const queryCtx = readIframeQueryContext();
    if (!queryCtx.embedded) return;

    if (startedRef.current) return;
    startedRef.current = true;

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
      ""
    ).trim();

    if (!resolvedClientId) {
      setState({
        isEmbedded: true,
        status: "error",
        error: "Thiếu cấu hình NEXT_PUBLIC_DISCORD_CLIENT_ID cho Discord Activity.",
        role: null,
        profile: null,
        channelId: queryCtx.channelId,
        guildId: queryCtx.guildId,
        instanceId: queryCtx.instanceId,
      });
      return;
    }

    setState({
      isEmbedded: true,
      status: "authenticating",
      error: null,
      role: null,
      profile: null,
      channelId: queryCtx.channelId,
      guildId: queryCtx.guildId,
      instanceId: queryCtx.instanceId,
    });

    void (async () => {
      try {
        const discordSdk = new DiscordSDK(resolvedClientId);
        sdkRef.current = discordSdk;
        await discordSdk.ready();

        const liveChannelId =
          (discordSdk.channelId && /^[1-9]\d{16,19}$/.test(discordSdk.channelId)
            ? discordSdk.channelId
            : null) ?? queryCtx.channelId;
        const liveGuildId =
          (discordSdk.guildId && /^[1-9]\d{16,19}$/.test(discordSdk.guildId)
            ? discordSdk.guildId
            : null) ?? queryCtx.guildId;
        const liveInstanceId = discordSdk.instanceId || queryCtx.instanceId;

        const { code } = await discordSdk.commands.authorize({
          client_id: resolvedClientId,
          response_type: "code",
          state: "",
          prompt: "none",
          scope: ["identify", "guilds", "guilds.members.read"],
        });

        const tokenRes = await fetch("/moonys/api/auth/activity-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ code }),
        });

        const payload = (await tokenRes.json()) as {
          access_token?: string;
          role?: MoonysRole;
          profile?: LiveUserProfile;
          error?: string;
        };

        if (!tokenRes.ok || !payload.access_token) {
          throw new Error(payload.error || "Không thể trao đổi mã phiên Discord Activity.");
        }

        await discordSdk.commands.authenticate({
          access_token: payload.access_token,
        });

        setState({
          isEmbedded: true,
          status: "authenticated",
          error: null,
          role: payload.role ?? "MEMBER",
          profile: payload.profile ?? null,
          channelId: liveChannelId,
          guildId: liveGuildId,
          instanceId: liveInstanceId,
        });

        router.refresh();
      } catch (err) {
        setState({
          isEmbedded: true,
          status: "error",
          error:
            err instanceof Error
              ? err.message
              : "Không thể tự động đăng nhập trong Discord Activity.",
          role: null,
          profile: null,
          channelId: queryCtx.channelId,
          guildId: queryCtx.guildId,
          instanceId: queryCtx.instanceId,
        });
      }
    })();
  }, [clientId, router]);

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
      shareRoomInvite,
    }),
    [state, isPip, shareRoomInvite],
  );

  return (
    <DiscordActivityContext.Provider value={memoState}>
      {children}
    </DiscordActivityContext.Provider>
  );
}
