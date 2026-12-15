import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import { AlbumCollectorHub } from "@/src/components/moonys/ui/AlbumCollectorHub";

export const dynamic = "force-dynamic";

export default async function MoonysAlbumPage({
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
      active="album"
      userId={ctx.profile.userId}
      displayName={ctx.profile.displayName}
      avatarUrl={ctx.profile.avatarUrl}
      roleBadge={ctx.profile.roleBadge}
      isAdmin={ctx.isAdmin}
      botBan={ctx.profile.botBan}
      initialProfile={ctx.profile}
    >
      <AlbumCollectorHub initialProfile={ctx.profile} />
    </MoonysAppShell>
  );
}
