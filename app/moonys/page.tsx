import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { HomeHub } from "@/components/moonys/home-hub";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";

export const dynamic = "force-dynamic";

export default async function MoonysHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedParams = await searchParams;
  const ctx = await loadMoonysPageContext(resolvedParams);
  if (ctx.kind === "activity_boot") {
    return <ActivityAutoGate />;
  }
  const adminDenied = resolvedParams?.denied === "admin";

  return (
    <MoonysAppShell
      active="home"
      userId={ctx.profile.userId}
      displayName={ctx.profile.displayName}
      avatarUrl={ctx.profile.avatarUrl}
      roleBadge={ctx.profile.roleBadge}
      isAdmin={ctx.isAdmin}
      botBan={ctx.profile.botBan}
      initialProfile={ctx.profile}
    >
      <HomeHub initialProfile={ctx.profile} adminDenied={adminDenied} />
    </MoonysAppShell>
  );
}
