import { useEffect, useRef, useState } from "react";

export type DiscordStatus = "online" | "idle" | "dnd" | "offline";

export interface LanyardActivity {
  id?: string;
  name: string;
  type: number;
  state?: string;
  details?: string;
  application_id?: string;
  timestamps?: {
    start?: number;
    end?: number;
  };
  assets?: {
    large_image?: string;
    large_text?: string;
    small_image?: string;
    small_text?: string;
  };
}

export interface LanyardSpotify {
  track_id: string | null;
  timestamps: {
    start: number;
    end: number;
  };
  album: string;
  album_art_url: string;
  artist: string;
  song: string;
}

export interface LanyardData {
  discord_user?: {
    id: string;
    username: string;
    avatar: string | null;
    global_name?: string | null;
  };
  discord_status: DiscordStatus;
  activities: LanyardActivity[];
  listening_to_spotify: boolean;
  spotify: LanyardSpotify | null;
}

export interface UseLanyardResult {
  data: LanyardData | null;
  status: DiscordStatus;
  monitored: boolean;
  loading: boolean;
}

const CACHE_KEY = "yui_lanyard_cache";
const VALID_STATUSES = new Set<DiscordStatus>(["online", "idle", "dnd", "offline"]);

function isValidPresence(raw: unknown): raw is LanyardData {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.discord_status === "string" &&
    VALID_STATUSES.has(obj.discord_status as DiscordStatus) &&
    Array.isArray(obj.activities)
  );
}

function readCache(): LanyardData | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isValidPresence(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeCache(data: LanyardData): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export function useLanyard(userId: string): UseLanyardResult {
  const [data, setData] = useState<LanyardData | null>(() => readCache());
  const [monitored, setMonitored] = useState<boolean>(() => readCache() !== null);
  const [loading, setLoading] = useState<boolean>(() => readCache() === null);
  const unmountedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    const controller = new AbortController();
    let ws: WebSocket | null = null;
    let heartbeatTimer: number | null = null;
    let reconnectTimer: number | null = null;
    let reconnectDelay = 5000;
    let stopReconnecting = false;

    const clearTimers = () => {
      if (heartbeatTimer !== null) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const applyPresence = (payload: unknown) => {
      if (unmountedRef.current) return;
      if (!isValidPresence(payload)) {
        setMonitored(false);
        setLoading(false);
        return;
      }
      setData(payload);
      setMonitored(true);
      setLoading(false);
      writeCache(payload);
    };

    const connectWebSocket = () => {
      if (unmountedRef.current || stopReconnecting || typeof window.WebSocket !== "function") {
        return;
      }
      try {
        ws = new WebSocket("wss://api.lanyard.rest/socket");
      } catch {
        return;
      }

      ws.addEventListener("message", (event) => {
        let msg: { op?: number; t?: string; d?: Record<string, unknown> };
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }

        if (msg.op === 1 && msg.d && typeof msg.d.heartbeat_interval === "number") {
          ws?.send(JSON.stringify({ op: 2, d: { subscribe_to_id: userId } }));
          if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
          heartbeatTimer = window.setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ op: 3 }));
            }
          }, msg.d.heartbeat_interval);
          reconnectDelay = 5000;
        } else if (
          msg.op === 0 &&
          (msg.t === "INIT_STATE" || msg.t === "PRESENCE_UPDATE")
        ) {
          applyPresence(msg.d);
        }
      });

      ws.addEventListener("close", () => {
        if (heartbeatTimer !== null) {
          window.clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        if (!unmountedRef.current && !stopReconnecting) {
          reconnectTimer = window.setTimeout(connectWebSocket, reconnectDelay);
          reconnectDelay = Math.min(reconnectDelay * 1.5, 30000);
        }
      });

      ws.addEventListener("error", () => {});
    };

    const fetchInitial = async () => {
      try {
        const res = await fetch(
          `https://api.lanyard.rest/v1/users/${encodeURIComponent(userId)}`,
          { signal: controller.signal, headers: { Accept: "application/json" } },
        );
        if (unmountedRef.current) return;
        if (res.status === 404) {
          setMonitored(false);
          setLoading(false);
          stopReconnecting = true;
          return;
        }
        if (res.ok) {
          const json = (await res.json()) as { success?: boolean; data?: unknown };
          if (json.success && isValidPresence(json.data)) {
            applyPresence(json.data);
          } else {
            setLoading(false);
          }
          connectWebSocket();
        } else {
          setLoading(false);
        }
      } catch {
        if (!unmountedRef.current) setLoading(false);
      }
    };

    void fetchInitial();

    return () => {
      unmountedRef.current = true;
      stopReconnecting = true;
      controller.abort();
      clearTimers();
      if (ws) {
        try {
          ws.close();
        } catch {}
      }
    };
  }, [userId]);

  return {
    data,
    status: data?.discord_status ?? "offline",
    monitored,
    loading,
  };
}
