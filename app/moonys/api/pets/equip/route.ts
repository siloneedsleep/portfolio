import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  isResponse,
  limitedJson,
  requireAuthSession,
} from "@/lib/moonys/http";
import { ASTRAL_PET_BY_ID, isAstralPetId } from "@/src/lib/astral-pets-catalog";
import {
  readUserWalletQuick,
  resolveSessionUserId,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import {
  type AstralPetsUserDoc,
  buildAstralUserFilter,
  findAstralUserDoc,
  normalizeAstralPetsDoc,
} from "../_lib";

const schema = z.object({
  petId: z.string().trim().min(1).max(40).nullable(),
});

export async function POST(request: NextRequest) {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;
  if (!checkOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: "Nguồn yêu cầu không hợp lệ." },
      { status: 403 },
    );
  }

  try {
    const parsed = schema.safeParse(await limitedJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Yêu cầu trang bị không hợp lệ." },
        { status: 400 },
      );
    }

    const rawTarget = parsed.data.petId;
    if (rawTarget !== null && !isAstralPetId(rawTarget)) {
      return NextResponse.json(
        { ok: false, error: "Linh thú đã chọn không tồn tại." },
        { status: 400 },
      );
    }

    const userId = resolveSessionUserId(session);
    const walletInfo = await readUserWalletQuick({ userId });
    const { db, guildId } = walletInfo;

    const existingDoc = await findAstralUserDoc(db, guildId, userId);
    const stateBefore = normalizeAstralPetsDoc(existingDoc);

    if (rawTarget !== null && !stateBefore.pets[rawTarget]) {
      return NextResponse.json(
        {
          ok: false,
          error: `Bạn chưa mở khóa ${ASTRAL_PET_BY_ID[rawTarget].name} để đồng hành.`,
        },
        { status: 404 },
      );
    }

    const col = db.collection<AstralPetsUserDoc>("moonys_astral_pets");
    const nowIso = new Date().toISOString();

    if (!existingDoc) {
      return NextResponse.json(
        { ok: false, error: "Bạn chưa sở hữu Linh Thú nào." },
        { status: 404 },
      );
    }

    const filter: Record<string, unknown> = {
      ...buildAstralUserFilter(guildId, userId),
      ...(rawTarget !== null ? { [`pets.${rawTarget}`]: { $exists: true } } : {}),
    };

    const updated = await col.findOneAndUpdate(
      filter,
      {
        $set: {
          equipped_pet_id: rawTarget,
          updated_at: nowIso,
        },
      },
      { returnDocument: "after" },
    );

    const freshDoc = (await findAstralUserDoc(db, guildId, userId)) ?? updated;
    const nextState = normalizeAstralPetsDoc(freshDoc);

    return NextResponse.json({
      ok: true,
      equippedPetId: nextState.equippedPetId,
      state: nextState,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể cập nhật Linh Thú đồng hành lúc này." },
      { status: 503 },
    );
  }
}
