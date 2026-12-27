import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import {
  SILO_ADMIN_COOKIE_NAME,
  verifySiloAdminCookie,
} from "@/src/lib/silo-zone-crypto";
import {
  buildPublicStatusFromDocs,
  getPublicSiloZoneStatus,
} from "@/src/lib/silo-zone";
import { SiloZoneHub } from "@/src/components/moonys/silo-zone/SiloZoneHub";

export const dynamic = "force-dynamic";

const SILO_ZONE_ALLOWED_USER_ID = "914831312295165982";

export default async function SiloZonePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedParams = await searchParams;
  const ctx = await loadMoonysPageContext(resolvedParams);
  if (ctx.kind === "activity_boot") {
    return <ActivityAutoGate />;
  }

  if (ctx.profile.userId !== SILO_ZONE_ALLOWED_USER_ID) {
    notFound();
  }

  let initialStatus;
  try {
    initialStatus = await getPublicSiloZoneStatus();
  } catch {
    initialStatus = buildPublicStatusFromDocs(null, null);
  }

  const adminSecret = (process.env.SILO_ADMIN_SECRET ?? "").trim();
  const jar = await cookies();
  const cookieUnlocked = verifySiloAdminCookie(
    jar.get(SILO_ADMIN_COOKIE_NAME)?.value,
    adminSecret,
  );

  return (
    <MoonysAppShell
      active="silo-zone"
      userId={ctx.profile.userId}
      displayName={ctx.profile.displayName}
      avatarUrl={ctx.profile.avatarUrl}
      roleBadge={ctx.profile.roleBadge}
      isAdmin={ctx.isAdmin}
      botBan={ctx.profile.botBan}
      initialProfile={ctx.profile}
    >
      <SiloZoneHub
        initialStatus={initialStatus}
        initialUnlocked={cookieUnlocked || true}
      />
    </MoonysAppShell>
  );
}
