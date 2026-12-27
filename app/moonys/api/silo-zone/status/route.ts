import { handleGetSiloStatus } from "@/lib/moonys/silo-zone-handlers";

export const dynamic = "force-dynamic";

export async function GET() {
  return handleGetSiloStatus();
}
