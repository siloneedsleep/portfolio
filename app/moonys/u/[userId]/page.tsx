import Link from "next/link";
import { PublicProfileShowcase } from "@/components/moonys/public-profile-showcase";
import {
  CONSTELLATION_CATALOG,
  isConstellationId,
  type UserConstellationPublicBadge,
} from "@/src/components/moonys/ui/constellation-catalog";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import {
  getLiveUserProfile,
  isValidSnowflake,
  moonysDb,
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
        <SpotlightGlassCard style={{ maxWidth: 460, textAlign: "center" }}>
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
        <SpotlightGlassCard style={{ maxWidth: 460, textAlign: "center" }}>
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

  let constellationPrestige: UserConstellationPublicBadge | null = null;
  try {
    const db = await moonysDb();
    const cDoc = await db
      .collection<{
        _id: string;
        completed_constellations?: string[];
        equipped_badge?: string | null;
        progress?: Record<string, unknown>;
        total_spent?: number;
      }>("moonys_constellations")
      .findOne({ _id: `${profile.guildId}:${userId}` });
    if (cDoc) {
      const completed = Array.isArray(cDoc.completed_constellations)
        ? cDoc.completed_constellations.filter(isConstellationId)
        : [];
      const equipped =
        cDoc.equipped_badge &&
        isConstellationId(cDoc.equipped_badge) &&
        completed.includes(cDoc.equipped_badge)
          ? cDoc.equipped_badge
          : completed[0] ?? null;
      let totalStarsLit = 0;
      if (cDoc.progress && typeof cDoc.progress === "object") {
        const prog = cDoc.progress as Record<string, unknown>;
        for (const def of CONSTELLATION_CATALOG) {
          totalStarsLit += Math.max(
            0,
            Math.min(def.stars.length, Math.trunc(Number(prog[def.id] ?? 0))),
          );
        }
      }
      if (totalStarsLit > 0 || completed.length > 0) {
        constellationPrestige = {
          equippedBadge: equipped,
          completedConstellations: completed,
          totalStarsLit,
          totalSpent: Math.max(0, Math.trunc(Number(cDoc.total_spent ?? 0))),
        };
      }
    }
  } catch {
    constellationPrestige = null;
  }

  return (
    <PublicProfileShowcase
      profile={profile}
      constellationPrestige={constellationPrestige}
    />
  );
}
