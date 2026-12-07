import { redirect } from "next/navigation";
import { currentUser } from "./dashboard-auth";
import {
  getLiveUserProfile,
  getOwnerBotId,
  isAdminRole,
  normalizeRoleTier,
  type LiveUserProfile,
} from "@/src/lib/moonys-db";
import type { Session } from "./auth";

export type MoonysPageContext =
  | {
      kind: "activity_boot";
    }
  | {
      kind: "authenticated";
      session: Session;
      profile: LiveUserProfile;
      isAdmin: boolean;
    };

export async function loadMoonysPageContext(
  searchParams?: Record<string, string | string[] | undefined>,
  options?: { requireAdmin?: boolean },
): Promise<MoonysPageContext> {
  const session = await currentUser();
  if (!session) {
    const hasActivityFrame = Boolean(
      searchParams?.frame_id || searchParams?.instance_id,
    );
    if (hasActivityFrame) {
      return { kind: "activity_boot" };
    }
    redirect("/moonys/login");
  }

  const isAdmin = isAdminRole(session.role);
  if (options?.requireAdmin && !isAdmin) {
    redirect("/moonys");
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

  return {
    kind: "authenticated",
    session,
    profile,
    isAdmin,
  };
}
