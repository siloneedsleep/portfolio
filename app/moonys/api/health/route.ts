import { NextResponse } from "next/server";
import { pingDatabase } from "@/lib/moonys/mongodb";

export async function GET() {
  try { return NextResponse.json(await pingDatabase()); }
  catch { return NextResponse.json({ ok: false }, { status: 503 }); }
}
