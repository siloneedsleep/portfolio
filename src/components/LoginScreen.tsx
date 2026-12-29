import { AlertTriangle, Lock, ShieldCheck } from "lucide-react";
import { siDiscord } from "simple-icons";

interface LoginScreenProps {
  errorCode: string | null;
  discordConfigured: boolean;
}

const ERROR_MESSAGES: Record<string, string> = {
  forbidden: "Tài khoản Discord này không nằm trong danh sách được phép truy cập (chỉ Silo & Yui).",
  invalid_state: "Phiên xác thực OAuth đã hết hạn hoặc không hợp lệ. Vui lòng thử lại.",
  missing_oauth_config: "Thiếu biến môi trường DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET trên Vercel.",
  token_exchange_failed: "Không thể đổi mã xác thực từ Discord. Kiểm tra lại Redirect URI.",
  user_fetch_failed: "Không thể lấy thông tin tài khoản từ Discord.",
  oauth_error: "Có lỗi xảy ra trong quá trình đăng nhập Discord.",
};

export function LoginScreen({ errorCode, discordConfigured }: LoginScreenProps) {
  const errText = errorCode ? ERROR_MESSAGES[errorCode] ?? "Đăng nhập thất bại." : null;

  return (
    <div className="flex min-h-[100svh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.08] border-t-white/[0.16] bg-[#11131a]/85 p-7 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-[#B8A9FF]">
            <Lock className="h-4 w-4" strokeWidth={1.5} />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#EDEDEF]">
              Bio Dashboard
            </h1>
            <p className="font-mono text-xs text-[#8A8F98]">admin.siloneedsleep.xyz</p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[#8A8F98]">
          Quản lý nội dung hồ sơ <span className="font-mono text-[#EDEDEF]">silo.name.vn</span> và{" "}
          <span className="font-mono text-[#EDEDEF]">yui.siloneedsleep.xyz</span>, đồng bộ trực tiếp
          về GitHub &amp; Vercel.
        </p>

        {errText ? (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-3 text-xs text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" strokeWidth={1.5} />
            <span>{errText}</span>
          </div>
        ) : null}

        {!discordConfigured ? (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" strokeWidth={1.5} />
            <span>
              Chưa cấu hình <code className="font-mono">DISCORD_CLIENT_ID</code> /{" "}
              <code className="font-mono">DISCORD_CLIENT_SECRET</code> trên Vercel.
            </span>
          </div>
        ) : null}

        <a
          href="/api/auth/login"
          className="mt-6 flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-[#B8A9FF] px-4 text-sm font-medium text-[#08090D] transition-all hover:brightness-105 active:scale-[0.99]"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
            <path d={siDiscord.path} />
          </svg>
          <span>Đăng nhập bằng Discord</span>
        </a>

        <div className="mt-5 flex items-center justify-center gap-1.5 font-mono text-[11px] text-[#8A8F98]/80">
          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Chỉ mở quyền cho Silo &amp; Yui</span>
        </div>
      </div>
    </div>
  );
}
