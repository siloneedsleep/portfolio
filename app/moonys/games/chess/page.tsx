import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { ChessLobbyHub } from "@/src/components/moonys/games/ChessLobbyHub";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import { STARTING_CHESS_ELO } from "@/src/lib/games/chess-engine";
import { asSignedInt, moonysDb } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";

export default async function MoonysChessLobbyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await loadMoonysPageContext(await searchParams);
  if (ctx.kind === "activity_boot") return <ActivityAutoGate />;
  const { profile } = ctx;

  const db = await moonysDb();
  const statDoc = await db
    .collection<{ _id: string; chess_elo?: number }>("user_game_stats")
    .findOne({ _id: `${profile.guildId}:${profile.userId}` })
    .catch(() => null);
  const myElo = asSignedInt(statDoc?.chess_elo, 0) || STARTING_CHESS_ELO;

  return (
    <MoonysAppShell
      active="games"
      userId={profile.userId}
      displayName={profile.displayName}
      avatarUrl={profile.avatarUrl}
      roleBadge={profile.roleBadge}
      isAdmin={ctx.isAdmin}
    >
      <ChessLobbyHub
        inDebt={profile.inDebt}
        formattedWallet={profile.formattedWallet}
        myElo={myElo}
      />
    </MoonysAppShell>
  );
}
