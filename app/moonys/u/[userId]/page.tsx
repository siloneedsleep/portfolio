import Link from "next/link";
import { loadPublicEquippedPetForUser } from "@/app/moonys/api/pets/_lib";
import { PublicProfileShowcase } from "@/components/moonys/public-profile-showcase";
import type { PublicEquippedPetBadge } from "@/src/lib/astral-pets-catalog";
import {
  CONSTELLATION_CATALOG,
  isConstellationId,
  type UserConstellationPublicBadge,
} from "@/src/components/moonys/ui/constellation-catalog";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import {
  ALBUM_CARD_BY_ID,
  ALBUM_CARDS,
  type AlbumCardDefinition,
} from "@/src/lib/album-catalog";
import {
  getLiveUserProfile,
  isValidSnowflake,
  moonysDb,
  type LiveUserProfile,
} from "@/src/lib/moonys-db";
import { getActiveSeason } from "@/src/lib/season-pass-catalog";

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
  let pinnedAlbumCards: Array<{
    card: AlbumCardDefinition;
    quantity: number;
  }> = [];
  let albumUniqueCount = 0;
  let seasonPassShowcase: {
    seasonTitle: string;
    isVip: boolean;
    currentTier: number;
    hasWinterTitle: boolean;
    hasSeason1Badge: boolean;
  } | null = null;
  let equippedPet: PublicEquippedPetBadge | null = null;

  try {
    const db = await moonysDb();
    const activeSeason = getActiveSeason();
    const [cDoc, albumDoc, passDoc, petBadge] = await Promise.all([
      db
        .collection<{
          _id: string;
          completed_constellations?: string[];
          equipped_badge?: string | null;
          progress?: Record<string, unknown>;
          total_spent?: number;
        }>("moonys_constellations")
        .findOne({ _id: `${profile.guildId}:${userId}` }),
      db
        .collection<{
          _id: string;
          cards?: Record<string, number>;
          pinned_card_ids?: string[];
        }>("moonys_album_cards")
        .findOne({ _id: `${profile.guildId}:${userId}` }),
      db
        .collection<{
          _id: string;
          is_vip?: boolean;
          current_tier?: number;
          unlocked_cosmetics?: string[];
        }>("moonys_season_pass_progress")
        .findOne({
          _id: `${profile.guildId}:${activeSeason.seasonId}:${userId}`,
        }),
      loadPublicEquippedPetForUser({
        db,
        guildId: profile.guildId,
        userId,
      }),
    ]);
    equippedPet = petBadge;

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

    if (albumDoc?.cards && typeof albumDoc.cards === "object") {
      const owned = albumDoc.cards;
      for (const def of ALBUM_CARDS) {
        if (Math.trunc(Number(owned[def.id] ?? 0)) > 0) {
          albumUniqueCount += 1;
        }
      }
      if (Array.isArray(albumDoc.pinned_card_ids)) {
        const seen = new Set<string>();
        for (const cid of albumDoc.pinned_card_ids) {
          if (seen.has(cid) || pinnedAlbumCards.length >= 3) continue;
          const def = ALBUM_CARD_BY_ID[cid];
          const qty = Math.max(0, Math.trunc(Number(owned[cid] ?? 0)));
          if (def && qty > 0) {
            seen.add(cid);
            pinnedAlbumCards.push({ card: def, quantity: qty });
          }
        }
      }
    }

    if (passDoc) {
      const unlocked = Array.isArray(passDoc.unlocked_cosmetics)
        ? passDoc.unlocked_cosmetics
        : [];
      const tierNum = Math.max(0, Math.trunc(Number(passDoc.current_tier ?? 0)));
      const isVip = Boolean(passDoc.is_vip);
      if (isVip || unlocked.length > 0) {
        seasonPassShowcase = {
          seasonTitle: activeSeason.title,
          isVip,
          currentTier: tierNum,
          hasWinterTitle: unlocked.includes("ke_gac_dem_thang_12"),
          hasSeason1Badge: unlocked.includes("huy_hieu_mua_1_noel"),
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
      pinnedAlbumCards={pinnedAlbumCards}
      albumUniqueCount={albumUniqueCount}
      seasonPassShowcase={seasonPassShowcase}
      equippedPet={equippedPet}
    />
  );
}
