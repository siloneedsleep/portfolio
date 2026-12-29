import { NextRequest, NextResponse } from "next/server";
import {
  processSepayWebhook,
  type SepayWebhookPayload,
  verifySepayApiKey,
} from "@/lib/moonys/sepay";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const expectedKey = process.env.SEPAY_WEBHOOK_API_KEY;
  if (!expectedKey || !expectedKey.trim()) {
    return NextResponse.json(
      { success: false, error: "SEPAY_WEBHOOK_API_KEY is not configured" },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization");
  if (!verifySepayApiKey(authHeader, expectedKey)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  let payload: SepayWebhookPayload;
  try {
    payload = (await request.json()) as SepayWebhookPayload;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  if (!payload || typeof payload !== "object") {
    return NextResponse.json(
      { success: false, error: "Empty payload" },
      { status: 400 }
    );
  }

  try {
    const result = await processSepayWebhook(payload);
    return NextResponse.json(
      {
        success: result.matched,
        matched: result.matched,
        duplicate: Boolean(result.duplicate),
        ignored: Boolean(result.ignored),
        code: result.code ?? null,
        message: result.message,
      },
      { status: result.status }
    );
  } catch (error) {
    console.error("[SePay Webhook] Processing error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
