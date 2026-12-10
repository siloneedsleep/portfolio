import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser } from "./dashboard-auth";
import {
  getLiveUserProfile,
  getOwnerBotId,
  isAdminRole,
  normalizeRoleTier,
  type LiveUserProfile,
} from "@/src/lib/moonys-db";
import { buildRbacPermissions, type RbacPermissions } from "@/src/lib/rbac";
import type { Session } from "./auth";

export type MoonysPageContext =
  | {
      kind: "activity_boot";
    }
  | {
      kind: "authenticated";
      session: Session;
      profile: LiveUserProfile;
      rbac: RbacPermissions;
      isAdmin: boolean;
    };

export async function loadMoonysPageContext(
  searchParams?: Record<string, string | string[] | undefined>,
  options?: { requireAdmin?: boolean },
): Promise<MoonysPageContext> {
  const session = await currentUser();
  if (!session) {
    const hdrs = await headers();
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
    const referer = hdrs.get("referer") || "";
    const isActivityHeader =
      hdrs.get("x-moonys-activity") === "1" ||
      /\.discordsays\.com$/i.test(host) ||
      /discordsays\.com/i.test(referer);
    const hasActivityFrame =
      isActivityHeader ||
      Boolean(
        searchParams?.frame_id ||
          searchParams?.instance_id ||
          searchParams?.activity === "1",
      );
    if (hasActivityFrame) {
      return { kind: "activity_boot" };
    }
    redirect("/moonys/login");
  }

  const effectiveUserId =
    session.discordId ||
    (session.uid.startsWith("discord:")
      ? session.uid.slice("discord:".length)
      : getOwnerBotId());

  const profile = await getLiveUserProfile({
    userId: effectiveUserId,
    sessionRole: normalizeRoleTier(session.role),
    fallbackName: session.displayName || session.username,
  });

  const rbac = buildRbacPermissions(profile.role);
  const isAdmin = rbac.canAccessAdminArea || isAdminRole(profile.role);

  if (options?.requireAdmin && !rbac.canAccessAdminArea) {
    redirect("/moonys?denied=admin");
  }

  return {
    kind: "authenticated",
    session: { ...session, role: profile.role },
    profile,
    rbac,
    isAdmin,
  };
}
