import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { Game2048Hub } from "@/src/components/moonys/games/Game2048Hub";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import { asNonNegInt, moonysDb } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";

export default async function Moonys2048Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await loadMoonysPageContext(await searchParams);
  if (ctx.kind === "activity_boot") return <ActivityAutoGate />;
  const { profile } = ctx;

  const db = await moonysDb();
  const statDoc = await db
    .collection<{ _id: string; best_2048?: number; best_2048_tile?: number }>("user_game_stats")
    .findOne({ _id: `${profile.guildId}:${profile.userId}` })
    .catch(() => null);

  return (
    <MoonysAppShell
      active="games"
      userId={profile.userId}
      displayName={profile.displayName}
      avatarUrl={profile.avatarUrl}
      roleBadge={profile.roleBadge}
      isAdmin={ctx.isAdmin}
    >
      <Game2048Hub
        initialBestScore={asNonNegInt(statDoc?.best_2048, 0)}
        initialBestTile={asNonNegInt(statDoc?.best_2048_tile, 0)}
      />
    </MoonysAppShell>
  );
}
