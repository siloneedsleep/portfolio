import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { TetHub } from "@/components/moonys/tet-hub";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";

export const dynamic = "force-dynamic";

export default async function MoonysTetPage({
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
      active="tet"
      userId={ctx.profile.userId}
      displayName={ctx.profile.displayName}
      avatarUrl={ctx.profile.avatarUrl}
      roleBadge={ctx.profile.roleBadge}
      isAdmin={ctx.isAdmin}
      botBan={ctx.profile.botBan}
    >
      <TetHub />
    </MoonysAppShell>
  );
}
