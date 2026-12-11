"use client";

import { Gamepad2, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ActivityBootScreen } from "@/components/moonys/app-shell";
import { useDiscordActivity } from "@/components/moonys/discord-activity-provider";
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

export function SignIn() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activity = useDiscordActivity();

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
    <main className="login-wrap">
      <SpotlightGlassCard
        beam
        beamDuration={10}
        variant="flagship"
        style={{ width: "min(100%, 468px)", padding: "36px 32px" }}
      >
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
            <span className="eyebrow">MOONYS WEB &amp; ACTIVITY</span>
            <h1 style={{ fontSize: 24, margin: "4px 0 0", lineHeight: 1.25 }}>
              Đăng nhập vào Moonys
            </h1>
          </div>
        </div>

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
            borderRadius: 10,
            background: "#0C0E14",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            fontSize: 12,
            color: "#8A8F98",
          }}
        >
          <ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" style={{ color: "#B8A9FF", flexShrink: 0 }} />
          <span>
            Nhận diện tự động vai trò Thành viên, Quản lý Sự kiện, Admin và Owner trên server.
          </span>
        </div>

        <details className="mapp-disclosure">
          <summary>
            <KeyRound size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
            <span>Đăng nhập quản trị dự phòng</span>
          </summary>

          <form className="form" style={{ marginTop: 16 }} onSubmit={handleLegacySubmit}>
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
                placeholder="Admin"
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

            <button className="mapp-btn mapp-btn-ghost" type="submit" disabled={loading}>
              {loading ? "Đang xác thực..." : "Đăng nhập quản trị"}
            </button>
          </form>
        </details>
      </SpotlightGlassCard>
    </main>
  );
}
