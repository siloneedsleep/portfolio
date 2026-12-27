import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import {
  buildPublicStatusFromDocs,
  getPublicSiloZoneStatus,
} from "@/src/lib/silo-zone";
import {
  getSiloSubscriptionStatus,
  getUserWalletSnapshot,
} from "@/src/lib/silo-zone-subscription";
import { SiloZoneHub } from "@/src/components/moonys/silo-zone/SiloZoneHub";

export const dynamic = "force-dynamic";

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

  const userId = ctx.profile.userId;
  const [subscription, walletSnap] = await Promise.all([
    getSiloSubscriptionStatus(userId),
    getUserWalletSnapshot(userId),
  ]);

  let initialStatus = buildPublicStatusFromDocs(null, null);
  if (subscription.has_access) {
    try {
      initialStatus = await getPublicSiloZoneStatus(undefined, userId);
    } catch {
      initialStatus = buildPublicStatusFromDocs(null, null);
    }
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
        initialUnlocked={subscription.has_access}
        initialSubscription={subscription}
        initialWallet={walletSnap.wallet}
        initialInfiniteBalance={walletSnap.infinite_balance}
      />
    </MoonysAppShell>
  );
}
