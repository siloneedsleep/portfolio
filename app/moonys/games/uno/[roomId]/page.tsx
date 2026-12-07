import { notFound } from "next/navigation";
import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { UnoArenaHub } from "@/src/components/moonys/games/UnoArenaHub";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import { normalizeRoomId } from "@/lib/moonys/uno-api";

export const dynamic = "force-dynamic";

export default async function MoonysUnoRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const roomId = normalizeRoomId((await params).roomId);
  if (!roomId) notFound();
  const ctx = await loadMoonysPageContext(await searchParams);
  if (ctx.kind === "activity_boot") {
    return <ActivityAutoGate />;
  }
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
      <UnoArenaHub roomId={roomId} viewerUserId={profile.userId} />
    </MoonysAppShell>
  );
}
