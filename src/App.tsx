import { useCallback, useEffect, useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { BioEditor } from "./components/BioEditor";
import { LoginScreen } from "./components/LoginScreen";
import type { AuthResponse, ProfilePayload, ProfileTarget } from "./types";

export default function App() {
  const [auth, setAuth] = useState<AuthResponse | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<ProfileTarget>("yui");
  const [profilePayload, setProfilePayload] = useState<ProfilePayload | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const errorCode = new URLSearchParams(window.location.search).get("error");

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((res) => res.json() as Promise<AuthResponse>)
      .then((data) => {
        setAuth(data);
        if (data.authenticated && data.user && data.user.allowedTargets.length > 0) {
          setSelectedTarget(data.user.allowedTargets[0]);
        }
      })
      .catch(() => {
        setAuth({
          authenticated: false,
          user: null,
          configStatus: { discordConfigured: false, githubConfigured: false },
        });
      });
  }, []);

  const fetchProfile = useCallback(async (target: ProfileTarget) => {
    setLoadingProfile(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/profiles?target=${target}`, {
        credentials: "same-origin",
      });
      const data = (await res.json()) as ProfilePayload & { error?: string };
      if (!res.ok) {
        setLoadError(data.error || "Không thể tải dữ liệu từ GitHub.");
        setProfilePayload(null);
        return;
      }
      setProfilePayload(data);
    } catch {
      setLoadError("Lỗi mạng khi tải hồ sơ.");
      setProfilePayload(null);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    if (!auth?.authenticated) return;
    void fetchProfile(selectedTarget);
  }, [auth?.authenticated, selectedTarget, fetchProfile]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    window.location.href = "/";
  };

  if (!auth) {
    return (
      <div className="grid min-h-[100svh] place-items-center bg-[#08090D] text-[#8A8F98]">
        <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.5} />
      </div>
    );
  }

  if (!auth.authenticated || !auth.user) {
    return (
      <>
        <div className="film-grain pointer-events-none fixed inset-0 opacity-[0.025]" aria-hidden="true" />
        <LoginScreen
          errorCode={errorCode}
          discordConfigured={auth.configStatus.discordConfigured}
        />
      </>
    );
  }

  const { user } = auth;

  return (
    <div className="min-h-[100svh] bg-[#08090D] text-[#EDEDEF]">
      <div className="film-grain pointer-events-none fixed inset-0 opacity-[0.025]" aria-hidden="true" />

      <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#08090D]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src={user.avatarUrl}
              alt={user.globalName}
              className="h-8 w-8 rounded-full border border-white/[0.14] object-cover"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-medium text-[#EDEDEF]">
                  {user.globalName}
                </span>
                <span className="rounded-md border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#8A8F98]">
                  {user.role === "owner" ? "Silo · Admin" : "Yui"}
                </span>
              </div>
              <p className="truncate font-mono text-[11px] text-[#8A8F98]">@{user.username}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-xs text-[#8A8F98] transition-colors hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-7 sm:px-6">
        {/* Profile switcher tabs */}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {user.allowedTargets.map((t) => {
            const active = selectedTarget === t;
            const isYui = t === "yui";
            return (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedTarget(t)}
                className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-4 font-mono text-xs transition-all ${
                  active
                    ? isYui
                      ? "border-[#9F7374]/50 bg-[#21120F]/90 text-[#f5e6e6]"
                      : "border-[#B8A9FF]/45 bg-[#11131a] text-[#EDEDEF]"
                    : "border-white/[0.08] bg-white/[0.02] text-[#8A8F98] hover:bg-white/[0.05] hover:text-[#EDEDEF]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${isYui ? "bg-[#9F7374]" : "bg-[#93C5FD]"}`}
                />
                <span>{isYui ? "yui.siloneedsleep.xyz" : "silo.name.vn"}</span>
              </button>
            );
          })}
        </div>

        {loadingProfile && !profilePayload ? (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#11131a]/60 text-xs text-[#8A8F98]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" strokeWidth={1.5} />
            Đang tải dữ liệu từ GitHub...
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/10 p-5 text-sm text-red-200">
            <p className="font-medium">Không thể tải hồ sơ từ GitHub</p>
            <p className="mt-1 font-mono text-xs text-red-200/80">{loadError}</p>
          </div>
        ) : profilePayload ? (
          <BioEditor
            key={`${selectedTarget}-${profilePayload.sha}`}
            target={selectedTarget}
            payload={profilePayload}
            reloading={loadingProfile}
            onReload={() => void fetchProfile(selectedTarget)}
            onSaved={({ bio, sha }) => {
              setProfilePayload((prev) => (prev ? { ...prev, bio, sha } : prev));
            }}
          />
        ) : null}
      </main>
    </div>
  );
}
