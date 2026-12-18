import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import {
  ConstellationObservatoryTabs,
  type ObservatoryTabId,
} from "@/src/components/moonys/pets/ConstellationObservatoryTabs";

export const dynamic = "force-dynamic";

export default async function MoonysConstellationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedParams = await searchParams;
  const ctx = await loadMoonysPageContext(resolvedParams);
  if (ctx.kind === "activity_boot") {
    return <ActivityAutoGate />;
  }

  const rawTab = Array.isArray(resolvedParams.tab)
    ? resolvedParams.tab[0]
    : resolvedParams.tab;
  const initialTab: ObservatoryTabId =
    rawTab === "pets" ? "pets" : "constellation";

  return (
    <MoonysAppShell
      active="constellation"
      userId={ctx.profile.userId}
      displayName={ctx.profile.displayName}
      avatarUrl={ctx.profile.avatarUrl}
      roleBadge={ctx.profile.roleBadge}
      isAdmin={ctx.isAdmin}
      botBan={ctx.profile.botBan}
      initialProfile={ctx.profile}
    >
      <ConstellationObservatoryTabs
        initialProfile={ctx.profile}
        initialTab={initialTab}
      />
    </MoonysAppShell>
  );
}
