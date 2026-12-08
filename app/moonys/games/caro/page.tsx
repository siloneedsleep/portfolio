import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { CaroLobbyHub } from "@/src/components/moonys/games/CaroLobbyHub";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";

export const dynamic = "force-dynamic";

export default async function MoonysCaroLobbyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await loadMoonysPageContext(await searchParams);
  if (ctx.kind === "activity_boot") return <ActivityAutoGate />;
  const { profile } = ctx;

  return (
    <MoonysAppShell
      active="games"
      userId={profile.userId}
      displayName={profile.displayName}
      avatarUrl={profile.avatarUrl}
      roleBadge={profile.roleBadge}
      isAdmin={ctx.isAdmin}
    >
      <CaroLobbyHub inDebt={profile.inDebt} formattedWallet={profile.formattedWallet} />
    </MoonysAppShell>
  );
}
