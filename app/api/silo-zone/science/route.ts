import { NextRequest } from "next/server";
import { handlePostSiloScience } from "@/lib/moonys/silo-zone-handlers";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handlePostSiloScience(request);
}
