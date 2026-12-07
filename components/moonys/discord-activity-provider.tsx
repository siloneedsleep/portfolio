"use client";

import { DiscordSDK } from "@discord/embedded-app-sdk";
import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { LiveUserProfile, MoonysRole } from "@/src/lib/moonys-db";

type ActivityAuthState = {
  isEmbedded: boolean;
  status: "idle" | "authenticating" | "authenticated" | "error";
  error: string | null;
  role: MoonysRole | null;
  profile: LiveUserProfile | null;
};

const DiscordActivityContext = createContext<ActivityAuthState>({
  isEmbedded: false,
  status: "idle",
  error: null,
  role: null,
  profile: null,
});

export function useDiscordActivity(): ActivityAuthState {
  return useContext(DiscordActivityContext);
}

function detectEmbeddedIframe(): boolean {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return Boolean(params.get("frame_id") || params.get("instance_id"));
}

export function DiscordActivityProvider({
  clientId,
  children,
}: {
  clientId: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const startedRef = useRef(false);
  const [state, setState] = useState<ActivityAuthState>({
    isEmbedded: false,
    status: "idle",
    error: null,
    role: null,
    profile: null,
  });

  useEffect(() => {
    const embedded = detectEmbeddedIframe();
    if (!embedded) return;

    if (startedRef.current) return;
    startedRef.current = true;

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
      });
      return;
    }

    setState({
      isEmbedded: true,
      status: "authenticating",
      error: null,
      role: null,
      profile: null,
    });

    void (async () => {
      try {
        const discordSdk = new DiscordSDK(resolvedClientId);
        await discordSdk.ready();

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
        });
      }
    })();
  }, [clientId, router]);

  const memoState = useMemo(() => state, [state]);

  return (
    <DiscordActivityContext.Provider value={memoState}>
      {children}
    </DiscordActivityContext.Provider>
  );
}
