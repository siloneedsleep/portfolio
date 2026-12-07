import Link from "next/link";
import { PublicProfileShowcase } from "@/components/moonys/public-profile-showcase";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import {
  getLiveUserProfile,
  isValidSnowflake,
  type LiveUserProfile,
} from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;

  if (!isValidSnowflake(userId)) {
    return (
      <main className="login-wrap">
        <SpotlightGlassCard beam style={{ maxWidth: 460, textAlign: "center" }}>
          <span className="eyebrow">HỒ SƠ MOONYS</span>
          <h1 style={{ fontSize: 23, marginTop: 8 }}>Không tìm thấy hồ sơ thành viên</h1>
          <p className="muted" style={{ marginTop: 10 }}>
            Discord ID <code>{userId}</code> không đúng định dạng Snowflake 64-bit.
          </p>
          <Link href="/moonys" className="mapp-btn mapp-cta-btn" style={{ marginTop: 16 }}>
            Mở Moonys Hub
          </Link>
        </SpotlightGlassCard>
      </main>
    );
  }

  let profile: LiveUserProfile | null = null;
  try {
    profile = await getLiveUserProfile({ userId });
  } catch {
    profile = null;
  }

  if (!profile) {
    return (
      <main className="login-wrap">
        <SpotlightGlassCard beam style={{ maxWidth: 460, textAlign: "center" }}>
          <span className="eyebrow">HỒ SƠ MOONYS</span>
          <h1 style={{ fontSize: 23, marginTop: 8 }}>Tạm thời chưa thể tải hồ sơ</h1>
          <p className="muted" style={{ marginTop: 10 }}>
            Máy chủ dữ liệu đang bận. Vui lòng thử tải lại sau giây lát.
          </p>
          <Link href="/moonys" className="mapp-btn mapp-cta-btn" style={{ marginTop: 16 }}>
            Về Moonys Hub
          </Link>
        </SpotlightGlassCard>
      </main>
    );
  }

  return <PublicProfileShowcase profile={profile} />;
}
