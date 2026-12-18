import { attachEquippedPetsToLeaderboard } from "@/app/moonys/api/pets/_lib";
import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { LeaderboardHub } from "@/components/moonys/leaderboard-hub";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import { getLeaderboards } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export default async function MoonysLeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [ctx, preloadedData] = await Promise.all([
    loadMoonysPageContext(await searchParams),
    getLeaderboards({ limit: 25 }),
  ]);
  if (ctx.kind === "activity_boot") {
    return <ActivityAutoGate />;
  }

  const baseData =
    preloadedData.guildId === ctx.profile.guildId
      ? preloadedData
      : await getLeaderboards({
          guildId: ctx.profile.guildId,
          limit: 25,
        });
  const initialData = await attachEquippedPetsToLeaderboard(baseData);

  return (
    <MoonysAppShell
      active="leaderboard"
      userId={ctx.profile.userId}
      displayName={ctx.profile.displayName}
      avatarUrl={ctx.profile.avatarUrl}
      roleBadge={ctx.profile.roleBadge}
      isAdmin={ctx.isAdmin}
      botBan={ctx.profile.botBan}
    >
      <LeaderboardHub initialData={initialData} />
    </MoonysAppShell>
  );
}
