import { redirect } from "next/navigation";
import { Dashboard } from "@/components/moonys/dashboard";
import { currentUser } from "@/lib/moonys/dashboard-auth";

export const dynamic = "force-dynamic";
export default async function Home() {
  const user = await currentUser();
  if (!user) redirect("/moonys/login");
  return <Dashboard section="overview" username={user.username} role={user.role} />;
}
