import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentUser } from "@/lib/moonys/dashboard-auth";
import { SignIn } from "./sign-in";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await currentUser()) {
    redirect("/moonys");
  }
  return (
    <Suspense fallback={null}>
      <SignIn />
    </Suspense>
  );
}
