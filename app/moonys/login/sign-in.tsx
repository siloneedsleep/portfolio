"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Gamepad2, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ActivityBootScreen } from "@/components/moonys/app-shell";
import { useDiscordActivity } from "@/components/moonys/discord-activity-provider";
import { EditorialHeadline } from "@/src/components/moonys/ui/EditorialHeadline";
import { MoonysShaderBackdrop } from "@/src/components/moonys/ui/MoonysShaderBackdrop";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  discord_unconfigured:
    "Máy chủ chưa cấu hình DISCORD_CLIENT_ID hoặc DISCORD_CLIENT_SECRET. Vui lòng dùng đăng nhập quản trị dự phòng hoặc bổ sung biến môi trường trên Vercel.",
  discord_cancelled: "Bạn đã hủy ủy quyền đăng nhập Discord.",
  discord_state_mismatch: "Phiên xác thực OAuth2 đã hết hạn. Vui lòng bấm đăng nhập lại.",
  discord_code_missing: "Thiếu mã ủy quyền từ Discord.",
  discord_exchange_failed: "Không thể xác thực tài khoản với máy chủ Discord. Vui lòng thử lại.",
  discord_state: "Chưa thể khởi tạo phiên bảo mật OAuth2.",
};

type LoginMode = "discord" | "admin";

/**
 * Multi-harmonic sine wave evaluator for the Liquid Curtain wipe transition
 * (matched to reference clip 1.mp4).
 */
function buildLiquidWavePath(
  progress: number,
  direction: 1 | -1,
  phase: number,
  width = 500,
  height = 560,
): string {
  const eased =
    progress < 0.5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 3) / 2;

  const bulgeEnvelope = Math.sin(progress * Math.PI);
  const baseX = direction === 1 ? width * (1.14 - eased * 1.28) : width * (-0.14 + eased * 1.28);
  const amp = 46 * bulgeEnvelope;

  const steps = 20;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const y = t * height;
    const w1 = Math.sin(t * Math.PI * 1.35 + phase) * 0.62;
    const w2 = Math.sin(t * Math.PI * 2.7 - phase * 1.3) * 0.25;
    const w3 = Math.cos(t * Math.PI * 4.1 + phase * 0.7) * 0.13;
    const waveOffset = (w1 + w2 + w3) * amp * (direction === 1 ? -1 : 1);
    pts.push([baseX + waveOffset, y]);
  }

  let d = direction === 1 ? `M ${width + 60} 0 L ${pts[0][0].toFixed(1)} 0` : `M -60 0 L ${pts[0][0].toFixed(1)} 0`;
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midY = ((prev[1] + curr[1]) / 2).toFixed(1);
    const midX = ((prev[0] + curr[0]) / 2).toFixed(1);
    d += ` Q ${prev[0].toFixed(1)} ${prev[1].toFixed(1)}, ${midX} ${midY}`;
  }
  const last = pts[pts.length - 1];
  d +=
    direction === 1
      ? ` L ${last[0].toFixed(1)} ${height} L ${width + 60} ${height} Z`
      : ` L ${last[0].toFixed(1)} ${height} L -60 ${height} Z`;
  return d;
}

export function SignIn() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activity = useDiscordActivity();
  const prefersReduced = useReducedMotion();

  const [mode, setMode] = useState<LoginMode>("discord");
  const [liquidWavePath, setLiquidWavePath] = useState<string | null>(null);
  const waveRafRef = useRef<number | null>(null);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const oauthErrorKey = searchParams?.get("error") ?? "";
  const oauthError = oauthErrorKey ? OAUTH_ERROR_MESSAGES[oauthErrorKey] || "" : "";

  useEffect(() => {
    if (activity.isEmbedded && activity.status === "authenticated") {
      router.replace("/moonys");
    }
  }, [activity.isEmbedded, activity.status, router]);

  useEffect(() => {
    return () => {
      if (waveRafRef.current !== null) {
        window.cancelAnimationFrame(waveRafRef.current);
      }
    };
  }, []);

  const switchModeWithLiquidWave = useCallback(
    (targetMode: LoginMode) => {
      if (targetMode === mode) return;
      if (prefersReduced) {
        setMode(targetMode);
        setError("");
        return;
      }

      if (waveRafRef.current !== null) {
        window.cancelAnimationFrame(waveRafRef.current);
      }

      const direction: 1 | -1 = targetMode === "admin" ? 1 : -1;
      const durationMs = 620;
      const startTime = performance.now();
      let swapped = false;

      const step = (now: number) => {
        const elapsed = now - startTime;
        const p = Math.min(1, Math.max(0, elapsed / durationMs));
        if (!swapped && p >= 0.48) {
          swapped = true;
          setMode(targetMode);
          setError("");
        }

        if (p < 1) {
          // Cover first half, uncover second half smoothly
          const sweepProgress = p < 0.5 ? p : p;
          setLiquidWavePath(buildLiquidWavePath(sweepProgress, direction, p * 4.2));
          waveRafRef.current = window.requestAnimationFrame(step);
        } else {
          setLiquidWavePath(null);
          waveRafRef.current = null;
        }
      };

      waveRafRef.current = window.requestAnimationFrame(step);
    },
    [mode, prefersReduced],
  );

  if (activity.isEmbedded) {
    return (
      <ActivityBootScreen
        error={activity.error}
        stepLabel={activity.stepLabel}
        onRetry={activity.retryHandshake}
      />
    );
  }

  async function handleLegacySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/moonys/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Tên đăng nhập hoặc mật khẩu không đúng.");
        return;
      }
      router.push("/moonys");
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-wrap relative overflow-hidden">
      <MoonysShaderBackdrop speed={0.13} opacity={0.68} />
      <SpotlightGlassCard
        beam
        beamDuration={10}
        variant="flagship"
        style={{
          position: "relative",
          zIndex: 10,
          width: "min(100%, 468px)",
          padding: "36px 32px",
          overflow: "hidden",
        }}
      >
        {/* SVG Liquid Wave Curtain Overlay (Reference 1.mp4) */}
        {liquidWavePath ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 500 560"
            preserveAspectRatio="none"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              zIndex: 25,
              pointerEvents: "none",
            }}
          >
            <defs>
              <linearGradient id="mny-liquid-curtain" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6d28d9" stopOpacity="0.92" />
                <stop offset="52%" stopColor="#3b82f6" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0.95" />
              </linearGradient>
            </defs>
            <path d={liquidWavePath} fill="url(#mny-liquid-curtain)" />
          </svg>
        ) : null}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 20,
          }}
        >
          <span className="mapp-sync-pill">
            <span className="mapp-sync-dot" aria-hidden="true" />
            <span>Đồng bộ trực tiếp Moonys BOT</span>
          </span>
          <span className="badge badge-neutral">
            <Sparkles size={12} strokeWidth={1.5} aria-hidden="true" />
            Web &amp; Discord Activity
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
          <span className="mapp-brand-avatar lg" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/moonys/moonys-avatar.jpg" alt="Moonys" width={56} height={56} />
          </span>
          <div>
            <EditorialHeadline
              eyebrow="MOONYS WEB & ACTIVITY"
              title={mode === "discord" ? "Đăng nhập vào Moonys" : "Quản trị dự phòng"}
              titleClassName="text-[22px] sm:text-[24px]"
            />
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {mode === "discord" ? (
            <motion.div
              key="discord-mode"
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="muted" style={{ marginTop: 0, marginBottom: 24, fontSize: 13.5 }}>
                Dùng tài khoản Discord để mở ví <strong>MoonCoin</strong>, vào phòng chơi{" "}
                <strong>UNO, Cờ Vua, Caro, Nối 4, 2048</strong>, đổi Giftcode và xem hồ sơ trên máy chủ Moonys.
              </p>

              {oauthError ? (
                <p className="error" role="alert" style={{ marginBottom: 16 }}>
                  {oauthError}
                </p>
              ) : null}
              {activity.error ? (
                <p className="error" role="alert" style={{ marginBottom: 16 }}>
                  {activity.error}
                </p>
              ) : null}

              <button
                type="button"
                className="mapp-discord-btn"
                onClick={() => window.location.assign("/moonys/api/auth/discord/login")}
              >
                <Gamepad2 size={18} strokeWidth={1.5} aria-hidden="true" />
                <span>Đăng nhập bằng Discord</span>
              </button>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  marginTop: 16,
                  padding: "11px 13px",
                  borderRadius: 12,
                  background: "rgba(12, 14, 24, 0.72)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  fontSize: 12,
                  color: "rgba(203, 213, 225, 0.78)",
                }}
              >
                <ShieldCheck
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  style={{ color: "#B8A9FF", flexShrink: 0 }}
                />
                <span>
                  Nhận diện tự động vai trò Thành viên, Tester, Quản lý Sự kiện, Admin và Owner trên server.
                </span>
              </div>

              <div style={{ marginTop: 18, display: "flex", justifyContent: "center" }}>
                <button
                  type="button"
                  onClick={() => switchModeWithLiquidWave("admin")}
                  className="mapp-btn mapp-btn-ghost"
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  <KeyRound size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>Đăng nhập quản trị dự phòng</span>
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="admin-mode"
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="muted" style={{ marginTop: 0, marginBottom: 16, fontSize: 13 }}>
                Dành riêng cho tài khoản khẩn cấp của quản trị viên hệ thống khi không kết nối qua Discord OAuth2.
              </p>

              <form className="form" style={{ marginTop: 8 }} onSubmit={handleLegacySubmit}>
                <div>
                  <label htmlFor="moonys-admin-username">Tài khoản quản trị</label>
                  <input
                    id="moonys-admin-username"
                    name="username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    spellCheck={false}
                    autoCapitalize="none"
                    autoCorrect="off"
                    enterKeyHint="next"
                    placeholder="Tên tài khoản"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="moonys-admin-password">Mật khẩu</label>
                  <div className="password">
                    <input
                      id="moonys-admin-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      enterKeyHint="done"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showPassword ? "Ẩn" : "Hiện"}
                    </button>
                  </div>
                </div>

                {error ? (
                  <p className="error" role="alert" style={{ margin: 0 }}>
                    {error}
                  </p>
                ) : null}

                <button className="mapp-discord-btn" type="submit" disabled={loading}>
                  <KeyRound size={16} strokeWidth={1.6} aria-hidden="true" />
                  <span>{loading ? "Đang xác thực..." : "Đăng nhập quản trị"}</span>
                </button>

                <button
                  type="button"
                  className="mapp-btn mapp-btn-ghost"
                  onClick={() => switchModeWithLiquidWave("discord")}
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
                  <span>Quay lại đăng nhập Discord</span>
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </SpotlightGlassCard>
    </main>
  );
}
