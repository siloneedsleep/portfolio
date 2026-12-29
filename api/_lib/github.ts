import type { ProfileTarget } from "./auth.js";

export interface BioData {
  terminalTitle: string;
  welcomeText: string;
  displayName: string;
  handle: string;
  location: string;
  timezone: string;
  discordUserId: string;
  avatarUrl: string;
  backgroundMediaUrl: string;
  statusPhrases: string[];
  coupleLink: {
    label: string;
    href: string;
  };
  socials: Record<string, string>;
}

export interface TargetRepoMeta {
  target: ProfileTarget;
  label: string;
  owner: string;
  repo: string;
  branch: string;
  path: string;
  siteUrl: string;
}

export const TARGET_REPOS: Record<ProfileTarget, TargetRepoMeta> = {
  silo: {
    target: "silo",
    label: "silo.name.vn",
    owner: "siloneedsleep",
    repo: "profile",
    branch: "main",
    path: "src/config/bio.json",
    siteUrl: "https://www.silo.name.vn",
  },
  yui: {
    target: "yui",
    label: "yui.siloneedsleep.xyz",
    owner: "siloneedsleep",
    repo: "portfolio",
    branch: "yui",
    path: "src/config/bio.json",
    siteUrl: "https://yui.siloneedsleep.xyz",
  },
};

function getGitHubToken(): string {
  const token = (process.env.GITHUB_TOKEN ?? "").trim();
  if (!token) {
    throw new Error("Thiếu biến môi trường GITHUB_TOKEN trên Vercel.");
  }
  return token;
}

function cleanStr(val: unknown, maxLen: number, fallback = ""): string {
  if (typeof val !== "string") return fallback;
  return val.trim().slice(0, maxLen);
}

function cleanUrl(val: unknown, allowRelative = false): string {
  const s = cleanStr(val, 512);
  if (!s) return "";
  if (allowRelative && s.startsWith("/") && !s.startsWith("//")) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {}
  return "";
}

export function sanitizeBioInput(target: ProfileTarget, raw: unknown): BioData {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawPhrases = Array.isArray(obj.statusPhrases) ? obj.statusPhrases : [];
  const statusPhrases = rawPhrases
    .map((p) => cleanStr(p, 80))
    .filter(Boolean)
    .slice(0, 10);

  const rawCouple =
    obj.coupleLink && typeof obj.coupleLink === "object"
      ? (obj.coupleLink as Record<string, unknown>)
      : {};

  const rawSocials =
    obj.socials && typeof obj.socials === "object"
      ? (obj.socials as Record<string, unknown>)
      : {};

  const socials: Record<string, string> =
    target === "silo"
      ? {
          github: cleanUrl(rawSocials.github),
          discord: cleanUrl(rawSocials.discord),
          portfolio: cleanUrl(rawSocials.portfolio),
          bio: cleanUrl(rawSocials.bio),
          facebook: cleanUrl(rawSocials.facebook),
          email: cleanStr(rawSocials.email, 120),
        }
      : {
          discord: cleanUrl(rawSocials.discord),
          instagram: cleanUrl(rawSocials.instagram),
          facebook: cleanUrl(rawSocials.facebook),
          tiktok: cleanUrl(rawSocials.tiktok),
        };

  return {
    terminalTitle: cleanStr(obj.terminalTitle, 80, TARGET_REPOS[target].label),
    welcomeText: cleanStr(obj.welcomeText, 80, `hi, i'm ${target}.`),
    displayName: cleanStr(obj.displayName, 40, target),
    handle: cleanStr(obj.handle, 60),
    location: cleanStr(obj.location, 40, "vietnam"),
    timezone: cleanStr(obj.timezone, 60, "Asia/Ho_Chi_Minh"),
    discordUserId: cleanStr(obj.discordUserId, 24).replace(/\D/g, ""),
    avatarUrl: cleanUrl(obj.avatarUrl, true) || "/avatar.png",
    backgroundMediaUrl: cleanUrl(obj.backgroundMediaUrl, true),
    statusPhrases: statusPhrases.length > 0 ? statusPhrases : ["online"],
    coupleLink: {
      label: cleanStr(rawCouple.label, 40),
      href: cleanUrl(rawCouple.href),
    },
    socials,
  };
}

export async function readBioFromGitHub(target: ProfileTarget): Promise<{
  bio: BioData;
  sha: string;
  meta: TargetRepoMeta;
}> {
  const token = getGitHubToken();
  const meta = TARGET_REPOS[target];
  const apiUrl = `https://api.github.com/repos/${meta.owner}/${meta.repo}/contents/${meta.path}?ref=${encodeURIComponent(meta.branch)}`;

  const res = await fetch(apiUrl, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "silo-bio-admin",
    },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`GitHub GET failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { content?: string; sha?: string };
  if (!data.content || !data.sha) {
    throw new Error("Không đọc được nội dung src/config/bio.json từ GitHub.");
  }

  const decoded = Buffer.from(data.content.replace(/\n/g, ""), "base64").toString("utf8");
  const parsed = JSON.parse(decoded) as unknown;

  return {
    bio: sanitizeBioInput(target, parsed),
    sha: data.sha,
    meta,
  };
}

export async function writeBioToGitHub(
  target: ProfileTarget,
  bio: BioData,
  sha: string,
  actorName: string,
): Promise<{
  sha: string;
  commitSha: string;
  commitUrl: string;
}> {
  const token = getGitHubToken();
  const meta = TARGET_REPOS[target];
  const apiUrl = `https://api.github.com/repos/${meta.owner}/${meta.repo}/contents/${meta.path}`;
  const formatted = `${JSON.stringify(bio, null, 2)}\n`;

  const res = await fetch(apiUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "silo-bio-admin",
    },
    body: JSON.stringify({
      message: `chore(bio): update ${target} profile via admin dashboard (${actorName})`,
      content: Buffer.from(formatted, "utf8").toString("base64"),
      sha,
      branch: meta.branch,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`GitHub PUT failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const result = (await res.json()) as {
    content?: { sha?: string };
    commit?: { sha?: string; html_url?: string };
  };

  // Optional Vercel deploy hook for non-default branch (e.g. yui)
  if (target === "yui" && process.env.VERCEL_YUI_DEPLOY_HOOK) {
    fetch(process.env.VERCEL_YUI_DEPLOY_HOOK, { method: "POST" }).catch(() => {});
  }

  return {
    sha: result.content?.sha ?? sha,
    commitSha: result.commit?.sha ?? "",
    commitUrl: result.commit?.html_url ?? `https://github.com/${meta.owner}/${meta.repo}/commits/${meta.branch}`,
  };
}
