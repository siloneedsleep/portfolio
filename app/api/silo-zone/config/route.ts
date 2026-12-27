import { NextRequest } from "next/server";
import { handleGetSiloConfig, handlePutSiloConfig } from "@/lib/moonys/silo-zone-handlers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleGetSiloConfig(request);
}

export async function PUT(request: NextRequest) {
  return handlePutSiloConfig(request);
}
