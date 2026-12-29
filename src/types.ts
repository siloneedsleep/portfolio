export type ProfileTarget = "silo" | "yui";

export interface AuthUser {
  id: string;
  username: string;
  globalName: string;
  avatarUrl: string;
  role: "owner" | "partner";
  allowedTargets: ProfileTarget[];
}

export interface AuthResponse {
  authenticated: boolean;
  user: AuthUser | null;
  configStatus: {
    discordConfigured: boolean;
    githubConfigured: boolean;
  };
}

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

export interface ProfilePayload {
  bio: BioData;
  sha: string;
  meta: {
    target: ProfileTarget;
    label: string;
    owner: string;
    repo: string;
    branch: string;
    path: string;
    siteUrl: string;
  };
}
