import { NextRequest } from "next/server";
import { handleGetSiloStatus } from "@/lib/moonys/silo-zone-handlers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleGetSiloStatus(request);
}
