import { NextRequest, NextResponse } from "next/server";
import { validateDiscordAvatarUrl } from "@/src/lib/discord-profiles";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url");
  const target = validateDiscordAvatarUrl(rawUrl);
  if (!target) {
    return NextResponse.json(
      { error: "URL ảnh đại diện Discord không hợp lệ." },
      { status: 400 },
    );
  }

  try {
    const upstream = await fetch(target.toString(), {
      signal: AbortSignal.timeout(4000),
      headers: {
        Accept: "image/avif,image/webp,image/png,image/gif,image/jpeg,image/*;q=0.8",
      },
    });
    if (!upstream.ok) {
      return NextResponse.redirect(new URL("/moonys/moonys-avatar.jpg", request.url), 302);
    }
    const contentType = upstream.headers.get("content-type") || "image/png";
    if (!contentType.toLowerCase().startsWith("image/")) {
      return NextResponse.json({ error: "Định dạng ảnh không hợp lệ." }, { status: 415 });
    }
    const bytes = await upstream.arrayBuffer();
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
        "Cross-Origin-Resource-Policy": "cross-origin",
      },
    });
  } catch {
    return NextResponse.redirect(new URL("/moonys/moonys-avatar.jpg", request.url), 302);
  }
}
