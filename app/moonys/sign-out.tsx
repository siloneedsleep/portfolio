"use client";
import { useRouter } from "next/navigation";
export function Logout() {
  const router = useRouter();
  return <button className="outline" onClick={async () => { const response = await fetch("/moonys/api/auth/logout", { method: "POST" }); if (response.ok) { router.push("/moonys/login"); router.refresh(); } }}>Đăng xuất</button>;
}
