import type { NextRequest } from "next/server";
import {
  handleDeleteSiloQr,
  handleGetSiloQr,
  handlePostSiloQr,
} from "@/lib/moonys/silo-zone-handlers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handlePostSiloQr(request);
}

export async function GET(request: NextRequest) {
  return handleGetSiloQr(request);
}

export async function DELETE(request: NextRequest) {
  return handleDeleteSiloQr(request);
}
