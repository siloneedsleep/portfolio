import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { GamesHub } from "@/components/moonys/games-hub";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import { countActiveUnoRooms } from "@/src/lib/games/uno-store";

export const dynamic = "force-dynamic";

export default async function MoonysGamesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await loadMoonysPageContext(await searchParams);
  if (ctx.kind === "activity_boot") {
    return <ActivityAutoGate />;
  }

  const { profile } = ctx;
  const unoActiveRooms = await countActiveUnoRooms().catch(() => 0);

  return (
    <MoonysAppShell
      active="games"
      userId={profile.userId}
      displayName={profile.displayName}
      avatarUrl={profile.avatarUrl}
      roleBadge={profile.roleBadge}
      isAdmin={ctx.isAdmin}
    >
      <GamesHub
        inDebt={profile.inDebt}
        formattedWallet={profile.formattedWallet}
        unoActiveRooms={unoActiveRooms}
      />
    </MoonysAppShell>
  );
}
