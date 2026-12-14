import { headers } from "next/headers";
import { ActivityAutoGate } from "@/components/moonys/activity-gate";
import { MoonysAppShell } from "@/components/moonys/app-shell";
import { loadMoonysPageContext } from "@/lib/moonys/page-context";
import { MoonysHomeView } from "@/src/components/moonys/ui/MoonysHomeView";

export const dynamic = "force-dynamic";

export default async function MoonysHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedParams = await searchParams;
  const ctx = await loadMoonysPageContext(resolvedParams);
  if (ctx.kind === "activity_boot") {
    return <ActivityAutoGate />;
  }
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const referer = hdrs.get("referer") || "";
  const initialEmbedded =
    hdrs.get("x-moonys-activity") === "1" ||
    /\.discordsays\.com$/i.test(host) ||
    /discordsays\.com/i.test(referer) ||
    Boolean(
      resolvedParams?.frame_id ||
        resolvedParams?.instance_id ||
        resolvedParams?.activity === "1",
    );
  const adminDenied = resolvedParams?.denied === "admin";

  return (
    <MoonysAppShell
      active="home"
      userId={ctx.profile.userId}
      displayName={ctx.profile.displayName}
      avatarUrl={ctx.profile.avatarUrl}
      roleBadge={ctx.profile.roleBadge}
      isAdmin={ctx.isAdmin}
      botBan={ctx.profile.botBan}
      initialProfile={ctx.profile}
      initialEmbedded={initialEmbedded}
    >
      <MoonysHomeView
        initialProfile={ctx.profile}
        adminDenied={adminDenied}
        initialEmbedded={initialEmbedded}
      />
    </MoonysAppShell>
  );
}
