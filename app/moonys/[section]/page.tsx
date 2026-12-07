import { notFound, redirect } from "next/navigation";
import { Dashboard, type Section } from "@/components/moonys/dashboard";
import { currentUser } from "@/lib/moonys/dashboard-auth";
import { isAdminRole } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";

const LEGACY_ADMIN_SECTIONS = new Set([
  "security",
  "config",
  "economy",
  "community",
  "automation",
  "settings",
]);

export default async function SectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [{ section }, { tab }] = await Promise.all([params, searchParams]);
  if (!LEGACY_ADMIN_SECTIONS.has(section)) notFound();
  const user = await currentUser();
  if (!user) redirect("/moonys/login");
  if (!isAdminRole(user.role)) redirect("/moonys");

  const mappedRole: "owner" | "staff" =
    user.role === "OWNER_BOT" ||
    user.role === "OWNER_SERVER" ||
    user.role === "owner"
      ? "owner"
      : "staff";

  return (
    <Dashboard
      section={section as Section}
      username={user.displayName || user.username}
      role={mappedRole}
      initialConfigTab={typeof tab === "string" ? tab : undefined}
    />
  );
}
