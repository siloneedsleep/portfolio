"use client";
import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const OAUTH_ERRORS: Record<string, string> = {
  discord_unconfigured: "Đăng nhập Discord chưa được bật (thiếu DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET).",
  oauth_state: "Phiên xác thực Discord đã hết hạn. Vui lòng thử lại.",
  oauth_exchange: "Không thể xác thực mã ủy quyền Discord.",
  oauth_profile: "Không thể lấy hồ sơ tài khoản Discord.",
  forbidden: "Tài khoản Discord này không có quyền quản trị Moonys.",
  oauth_failed: "Đăng nhập Discord tạm thời gián đoạn. Vui lòng thử lại.",
};

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthErrKey = searchParams.get("error") || "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/moonys/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: form.get("username"),
          password: form.get("password"),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Không thể đăng nhập.");
        return;
      }
      router.push("/moonys");
      router.refresh();
    } catch {
      setError("Không thể kết nối. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  const activeError = error || OAUTH_ERRORS[oauthErrKey] || "";

  return (
    <form onSubmit={submit} className="form">
      <button
        type="button"
        className="primary"
        onClick={() => window.location.assign("/moonys/api/auth/discord")}
      >
        Đăng nhập bằng Discord
      </button>
      <label>
        Tên đăng nhập
        <input name="username" autoComplete="username" required maxLength={64} />
      </label>
      <label>
        Mật khẩu
        <div className="password">
          <input
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          >
            {show ? "Ẩn" : "Hiện"}
          </button>
        </div>
      </label>
      {activeError && (
        <p className="error" role="alert">
          {activeError}
        </p>
      )}
      <button className="primary" disabled={busy}>
        {busy ? "Đang đăng nhập…" : "Đăng nhập bằng mật khẩu"}
      </button>
    </form>
  );
}
