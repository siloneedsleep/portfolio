import { notFound } from "next/navigation";
import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { CaroArenaHub } from "@/src/components/moonys/games/CaroArenaHub";
import { normalizeRoomId } from "@/lib/moonys/game-api";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";

export const dynamic = "force-dynamic";

export default async function MoonysCaroRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const roomId = normalizeRoomId((await params).roomId);
  if (!roomId) notFound();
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
      <CaroArenaHub roomId={roomId} viewerUserId={profile.userId} />
    </MoonysAppShell>
  );
}
