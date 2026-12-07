import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { AdminHub } from "@/components/moonys/admin-hub";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";

export const dynamic = "force-dynamic";

export default async function MoonysAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await loadMoonysPageContext(await searchParams, {
    requireAdmin: true,
  });
  if (ctx.kind === "activity_boot") {
    return <ActivityAutoGate />;
  }

  const isOwnerEquivalent =
    ctx.session.role === "OWNER_BOT" ||
    ctx.session.role === "OWNER_SERVER" ||
    ctx.session.role === "owner";

  return (
    <MoonysAppShell
      active="admin"
      userId={ctx.profile.userId}
      displayName={ctx.profile.displayName}
      avatarUrl={ctx.profile.avatarUrl}
      roleBadge={ctx.profile.roleBadge}
      isAdmin={ctx.isAdmin}
    >
      <AdminHub
        initialGuildId={ctx.profile.guildId}
        isOwnerEquivalent={isOwnerEquivalent}
      />
    </MoonysAppShell>
  );
}
