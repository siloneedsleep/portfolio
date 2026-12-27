"use client";
import { useRouter } from "next/navigation";

export function Logout() {
  const router = useRouter();
  return (
    <button
      className="outline"
      onClick={async () => {
        const response = await fetch("/moonys/api/auth/logout", {
          method: "POST",
          credentials: "include",
        });
        if (response.ok) {
          if (typeof window !== "undefined") {
            window.location.assign("/moonys/login");
          } else {
            router.push("/moonys/login");
            router.refresh();
          }
        }
      }}
    >
      Đăng xuất
    </button>
  );
}
