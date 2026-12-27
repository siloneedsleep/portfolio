import { NextRequest } from "next/server";
import { handlePostSiloUpload } from "@/lib/moonys/silo-zone-handlers";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handlePostSiloUpload(request);
}
