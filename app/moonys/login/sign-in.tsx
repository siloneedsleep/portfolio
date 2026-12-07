"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Gamepad2, KeyRound, ShieldCheck } from "lucide-react";
import { useDiscordActivity } from "@/components/moonys/discord-activity-provider";
import { ActivityBootScreen } from "@/components/moonys/app-shell";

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

  if (activity.isEmbedded && activity.status !== "error") {
    return <ActivityBootScreen error={null} />;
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
      <section className="mapp-glass-card login" style={{ width: "min(100%, 456px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}>
          <div className="brandmark" aria-hidden="true">
            ✦
          </div>
          <div>
            <span className="eyebrow">MOONYS ECOSYSTEM</span>
            <h1 style={{ fontSize: 27, margin: "4px 0 0" }}>Moonys Mini App</h1>
          </div>
        </div>

        <p className="muted" style={{ marginTop: 0, marginBottom: 22 }}>
          Đồng bộ trực tiếp ví <strong>MoonCoin</strong>, <strong>Hôn Nhân</strong>,{" "}
          <strong>Giftcode</strong>, <strong>Bảng Xếp Hạng</strong> và <strong>Sảnh Game</strong>{" "}
          cùng Moonys BOT.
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
          <Gamepad2 size={20} aria-hidden="true" />
          <span>🎮 Đăng nhập bằng Discord</span>
        </button>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginTop: 14,
            fontSize: 12,
            color: "#9d99b8",
          }}
        >
          <ShieldCheck size={15} aria-hidden="true" style={{ color: "#C8B6FF", flexShrink: 0 }} />
          <span>Tự động nhận diện quyền Thành Viên, Admin, Owner Server & Owner BOT.</span>
        </div>

        <details className="mapp-disclosure">
          <summary>
            <KeyRound size={14} aria-hidden="true" style={{ color: "#C8B6FF" }} />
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

            <button className="primary" type="submit" disabled={loading}>
              {loading ? "Đang xác thực..." : "Đăng nhập quản trị"}
            </button>
          </form>
        </details>
      </section>
    </main>
  );
}
