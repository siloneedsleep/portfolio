import { ArrowLeft, LogIn, Radio } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { currentUser } from "@/lib/moonys/dashboard-auth";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import { getOwnerBotId } from "@/src/lib/moonys-db";
import {
  SILO_ADMIN_COOKIE_NAME,
  verifySiloAdminCookie,
} from "@/src/lib/silo-zone-crypto";
import { getPublicSiloZoneStatus, buildPublicStatusFromDocs } from "@/src/lib/silo-zone";
import { SiloZoneHub } from "@/src/components/moonys/silo-zone/SiloZoneHub";

export const dynamic = "force-dynamic";

export default async function SiloZonePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedParams = await searchParams;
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

  let session = null;
  try {
    session = await currentUser();
  } catch {
    session = null;
  }

  const isOwnerSession = Boolean(
    session &&
      (session.role === "owner" ||
        session.role === "OWNER_BOT" ||
        (session.discordId && session.discordId === getOwnerBotId())),
  );
  const initialUnlocked = cookieUnlocked || isOwnerSession;

  if (session) {
    const ctx = await loadMoonysPageContext(resolvedParams);
    if (ctx.kind === "activity_boot") {
      return <ActivityAutoGate />;
    }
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
          initialUnlocked={initialUnlocked}
        />
      </MoonysAppShell>
    );
  }

  return (
    <div className="min-h-screen bg-transparent text-[#EDEDEF]">
      <header className="sticky top-0 z-20 border-b border-white/[0.14] bg-[#140B29]/55 backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/moonys"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#C7CAD1] transition-colors hover:text-[#EDEDEF]"
          >
            <ArrowLeft size={14} strokeWidth={1.5} />
            <span>Về Moonys Hub</span>
          </Link>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#EDEDEF]">
            <Radio size={13} strokeWidth={1.5} className="text-[#B8A9FF]" />
            <span>Silo Zone</span>
          </div>
          <Link
            href="/moonys/login"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/[0.16] border-t-white/[0.26] bg-white/[0.06] px-3.5 text-xs font-medium text-[#EDEDEF] backdrop-blur-md transition-colors hover:bg-white/[0.12]"
          >
            <LogIn size={13} strokeWidth={1.5} />
            <span>Đăng nhập</span>
          </Link>
        </div>
      </header>
      <main className="px-4 py-7 sm:px-6">
        <SiloZoneHub
          initialStatus={initialStatus}
          initialUnlocked={initialUnlocked}
        />
      </main>
    </div>
  );
}
