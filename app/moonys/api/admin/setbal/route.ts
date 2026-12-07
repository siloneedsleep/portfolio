import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  failure,
  isResponse,
  limitedJson,
  requireAdminSession,
} from "@/lib/moonys/http";
import { adminSetBalanceAtomic, MAX_ADMIN_AMOUNT } from "@/src/lib/moonys-db";

const schema = z.object({
  guild: z.string().optional(),
  userId: z.string().trim(),
  mode: z.enum(["set", "add", "remove", "infinite"]),
  amount: z.number().int().min(-MAX_ADMIN_AMOUNT).max(MAX_ADMIN_AMOUNT).optional(),
  reason: z.string().trim().min(2).max(200).default("Điều chỉnh từ Moonys Mini App Admin"),
});

export async function POST(request: NextRequest) {
  const session = await requireAdminSession();
  if (isResponse(session)) return session;
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }

  try {
    const parsed = schema.safeParse(await limitedJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Thông tin điều chỉnh số dư không hợp lệ." },
        { status: 400 },
      );
    }

    const result = await adminSetBalanceAtomic({
      guildId: parsed.data.guild,
      targetUserId: parsed.data.userId,
      mode: parsed.data.mode,
      amount: parsed.data.amount ?? 0,
      reason: parsed.data.reason,
      actorName: session.displayName || session.username,
    });

    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return failure(error, 400);
  }
}
