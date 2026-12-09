import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { GamesHub } from "@/components/moonys/games-hub";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import { countActiveCaroRooms } from "@/src/lib/games/caro-store";
import { countActiveChessRooms } from "@/src/lib/games/chess-store";
import { countActiveConnect4Rooms } from "@/src/lib/games/connect4-store";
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
  const [unoActiveRooms, chessActiveRooms, caroActiveRooms, connect4ActiveRooms] =
    await Promise.all([
      countActiveUnoRooms().catch(() => 0),
      countActiveChessRooms().catch(() => 0),
      countActiveCaroRooms().catch(() => 0),
      countActiveConnect4Rooms().catch(() => 0),
    ]);

  return (
    <MoonysAppShell
      active="games"
      userId={profile.userId}
      displayName={profile.displayName}
      avatarUrl={profile.avatarUrl}
      roleBadge={profile.roleBadge}
      isAdmin={ctx.isAdmin}
      botBan={profile.botBan}
    >
      <GamesHub
        inDebt={profile.inDebt}
        economyBanned={profile.botBan?.scope === "economy"}
        formattedWallet={profile.formattedWallet}
        unoActiveRooms={unoActiveRooms}
        chessActiveRooms={chessActiveRooms}
        caroActiveRooms={caroActiveRooms}
        connect4ActiveRooms={connect4ActiveRooms}
        best2048={profile.gameHub.best2048}
        chessElo={profile.gameHub.chessElo}
      />
    </MoonysAppShell>
  );
}
