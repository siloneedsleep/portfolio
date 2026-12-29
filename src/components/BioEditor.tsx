import { useState } from "react";
import {
  Check,
  ExternalLink,
  GitCommitHorizontal,
  Heart,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import type { BioData, ProfilePayload, ProfileTarget } from "../types";

interface BioEditorProps {
  target: ProfileTarget;
  payload: ProfilePayload;
  onSaved: (next: { bio: BioData; sha: string; commitUrl: string; commitSha: string }) => void;
  onReload: () => void;
  reloading: boolean;
}

const SOCIAL_FIELDS: Record<ProfileTarget, Array<{ key: string; label: string; placeholder: string }>> = {
  silo: [
    { key: "github", label: "GitHub", placeholder: "https://github.com/siloneedsleep" },
    { key: "discord", label: "Discord", placeholder: "https://discord.com/users/914831312295165982" },
    { key: "portfolio", label: "Website / Portfolio", placeholder: "https://www.siloneedsleep.xyz/" },
    { key: "bio", label: "Bio Link (zyo.lol)", placeholder: "https://zyo.lol/siloneedsleep" },
    { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/siloneedsleep" },
    { key: "email", label: "Contact Email", placeholder: "contact@siloneedsleep.xyz" },
  ],
  yui: [
    { key: "discord", label: "Discord", placeholder: "https://discord.com/users/1300024791075393596" },
    { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/..." },
    { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/..." },
    { key: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@..." },
  ],
};

export function BioEditor({
  target,
  payload,
  onSaved,
  onReload,
  reloading,
}: BioEditorProps) {
  const [form, setForm] = useState<BioData>(payload.bio);
  const [newPhrase, setNewPhrase] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastCommit, setLastCommit] = useState<{ sha: string; url: string } | null>(null);

  const isYui = target === "yui";
  const accentBtn = isYui
    ? "bg-[#d4a5a6] text-[#140a08] hover:bg-[#e3baba]"
    : "bg-[#B8A9FF] text-[#08090D] hover:brightness-105";

  const updateField = <K extends keyof BioData>(key: K, value: BioData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateSocial = (key: string, value: string) => {
    setForm((prev) => ({
      ...prev,
      socials: { ...prev.socials, [key]: value },
    }));
  };

  const addPhrase = () => {
    const trimmed = newPhrase.trim();
    if (!trimmed || form.statusPhrases.length >= 10) return;
    updateField("statusPhrases", [...form.statusPhrases, trimmed]);
    setNewPhrase("");
  };

  const removePhrase = (idx: number) => {
    const next = form.statusPhrases.filter((_, i) => i !== idx);
    updateField("statusPhrases", next.length > 0 ? next : ["online"]);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/profiles?target=${target}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio: form, sha: payload.sha }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        bio?: BioData;
        sha?: string;
        commitSha?: string;
        commitUrl?: string;
      };
      if (!res.ok || !data.ok || !data.bio || !data.sha) {
        setError(data.error || "Không thể đồng bộ lên GitHub.");
        return;
      }
      setForm(data.bio);
      setLastCommit({
        sha: data.commitSha?.slice(0, 7) || "synced",
        url: data.commitUrl || "",
      });
      onSaved({
        bio: data.bio,
        sha: data.sha,
        commitSha: data.commitSha || "",
        commitUrl: data.commitUrl || "",
      });
    } catch {
      setError("Lỗi kết nối khi lưu thay đổi.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "h-10 w-full rounded-xl border border-white/[0.08] bg-[#08090D]/80 px-3.5 text-sm text-[#EDEDEF] placeholder:text-[#8A8F98]/50 focus:border-white/[0.24] focus:outline-none";

  return (
    <div className="space-y-6">
      {/* Target status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] border-t-white/[0.16] bg-[#11131a]/80 px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${isYui ? "bg-[#9F7374]" : "bg-[#93C5FD]"}`}
            />
            <span className="font-mono text-sm font-medium text-[#EDEDEF]">
              {payload.meta.label}
            </span>
            <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10.5px] text-[#8A8F98]">
              {payload.meta.owner}/{payload.meta.repo}:{payload.meta.branch}
            </span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-[#8A8F98]">
            File: {payload.meta.path} · SHA {payload.sha.slice(0, 7)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReload}
            disabled={reloading}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.08] border-t-white/[0.14] bg-white/[0.04] px-3 text-xs text-[#EDEDEF] transition-colors hover:bg-white/[0.08] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${reloading ? "animate-spin" : ""}`} strokeWidth={1.5} />
            Tải lại
          </button>
          <a
            href={payload.meta.siteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] border-t-white/[0.14] bg-white/[0.04] px-3 text-xs text-[#EDEDEF] transition-colors hover:bg-white/[0.08]"
          >
            <span>Mở web</span>
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
          </a>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      ) : null}

      {lastCommit ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-400" strokeWidth={1.75} />
            <span>Đã đồng bộ lên GitHub thành công — Vercel sẽ tự deploy trong vài giây.</span>
          </div>
          {lastCommit.url ? (
            <a
              href={lastCommit.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-300 underline-offset-2 hover:underline"
            >
              <GitCommitHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
              {lastCommit.sha}
            </a>
          ) : null}
        </div>
      ) : null}

      {/* Section 1: Identity */}
      <section className="rounded-2xl border border-white/[0.08] border-t-white/[0.16] bg-[#11131a]/80 p-5">
        <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#8A8F98]">
          <User className="h-3.5 w-3.5" strokeWidth={1.5} />
          Thông tin cơ bản &amp; Màn hình vào
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="block text-xs text-[#8A8F98]">Tên hiển thị</span>
            <input
              type="text"
              value={form.displayName}
              onChange={(e) => updateField("displayName", e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs text-[#8A8F98]">Handle</span>
            <input
              type="text"
              value={form.handle}
              onChange={(e) => updateField("handle", e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs text-[#8A8F98]">Lời chào màn hình vào</span>
            <input
              type="text"
              value={form.welcomeText}
              onChange={(e) => updateField("welcomeText", e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs text-[#8A8F98]">Tiêu đề terminal</span>
            <input
              type="text"
              value={form.terminalTitle}
              onChange={(e) => updateField("terminalTitle", e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs text-[#8A8F98]">Địa điểm</span>
            <input
              type="text"
              value={form.location}
              onChange={(e) => updateField("location", e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs text-[#8A8F98]">Discord User ID (Lanyard)</span>
            <input
              type="text"
              value={form.discordUserId}
              onChange={(e) => updateField("discordUserId", e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs text-[#8A8F98]">Avatar URL (hoặc /avatar.png)</span>
            <input
              type="text"
              value={form.avatarUrl}
              onChange={(e) => updateField("avatarUrl", e.target.value)}
              className={`${inputClass} font-mono text-xs`}
            />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs text-[#8A8F98]">Ảnh / Video nền (tuỳ chọn)</span>
            <input
              type="text"
              value={form.backgroundMediaUrl}
              onChange={(e) => updateField("backgroundMediaUrl", e.target.value)}
              placeholder="Để trống để dùng nền mặc định"
              className={`${inputClass} font-mono text-xs`}
            />
          </label>
        </div>
      </section>

      {/* Section 2: Cycling status phrases */}
      <section className="rounded-2xl border border-white/[0.08] border-t-white/[0.16] bg-[#11131a]/80 p-5">
        <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#8A8F98]">
          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
          Dòng Status Xoay Vòng (Scramble)
        </div>

        <div className="flex flex-wrap gap-2">
          {form.statusPhrases.map((phrase, idx) => (
            <span
              key={`${phrase}-${idx}`}
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 font-mono text-xs text-[#EDEDEF]"
            >
              <span>{phrase}</span>
              <button
                type="button"
                onClick={() => removePhrase(idx)}
                aria-label={`Xoá ${phrase}`}
                className="cursor-pointer text-[#8A8F98] transition-colors hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" strokeWidth={1.5} />
              </button>
            </span>
          ))}
        </div>

        <div className="mt-3.5 flex gap-2">
          <input
            type="text"
            value={newPhrase}
            onChange={(e) => setNewPhrase(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addPhrase();
              }
            }}
            placeholder="Thêm dòng status mới..."
            className={inputClass}
          />
          <button
            type="button"
            onClick={addPhrase}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 text-xs font-medium text-[#EDEDEF] transition-colors hover:bg-white/[0.1]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            Thêm
          </button>
        </div>
      </section>

      {/* Section 3: Couple link + Socials */}
      <section className="rounded-2xl border border-white/[0.08] border-t-white/[0.16] bg-[#11131a]/80 p-5">
        <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#8A8F98]">
          <Heart className="h-3.5 w-3.5 text-[#9F7374]" strokeWidth={1.5} />
          Link Couple Chéo
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="block text-xs text-[#8A8F98]">Nhãn hiển thị</span>
            <input
              type="text"
              value={form.coupleLink.label}
              onChange={(e) =>
                updateField("coupleLink", { ...form.coupleLink, label: e.target.value })
              }
              className={`${inputClass} font-mono`}
            />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs text-[#8A8F98]">URL đích</span>
            <input
              type="text"
              value={form.coupleLink.href}
              onChange={(e) =>
                updateField("coupleLink", { ...form.coupleLink, href: e.target.value })
              }
              className={`${inputClass} font-mono text-xs`}
            />
          </label>
        </div>

        <div className="mb-4 mt-6 flex items-center gap-2 border-t border-white/[0.07] pt-5 text-xs font-medium uppercase tracking-wider text-[#8A8F98]">
          <Link2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          Liên kết Mạng xã hội
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIAL_FIELDS[target].map((field) => (
            <label key={field.key} className="space-y-1.5">
              <span className="block text-xs text-[#8A8F98]">{field.label}</span>
              <input
                type="text"
                value={form.socials[field.key] ?? ""}
                onChange={(e) => updateSocial(field.key, e.target.value)}
                placeholder={field.placeholder}
                className={`${inputClass} font-mono text-xs`}
              />
            </label>
          ))}
        </div>
      </section>

      {/* Primary Save Action */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-5 text-sm font-medium transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${accentBtn}`}
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
          ) : (
            <Save className="h-4 w-4" strokeWidth={1.75} />
          )}
          <span>{saving ? "Đang đồng bộ GitHub..." : "Lưu & Đồng bộ GitHub"}</span>
        </button>
      </div>
    </div>
  );
}
