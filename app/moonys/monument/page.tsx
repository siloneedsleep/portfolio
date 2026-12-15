import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import { CrystalMonumentHub } from "@/src/components/moonys/ui/CrystalMonumentHub";

export const dynamic = "force-dynamic";

export default async function MoonysMonumentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await loadMoonysPageContext(await searchParams);
  if (ctx.kind === "activity_boot") {
    return <ActivityAutoGate />;
  }

  return (
    <MoonysAppShell
      active="monument"
      userId={ctx.profile.userId}
      displayName={ctx.profile.displayName}
      avatarUrl={ctx.profile.avatarUrl}
      roleBadge={ctx.profile.roleBadge}
      isAdmin={ctx.isAdmin}
      botBan={ctx.profile.botBan}
      initialProfile={ctx.profile}
    >
      <CrystalMonumentHub initialProfile={ctx.profile} />
    </MoonysAppShell>
  );
}
