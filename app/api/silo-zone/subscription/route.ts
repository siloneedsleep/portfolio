import { NextRequest } from "next/server";
import {
  handleGetSiloSubscription,
  handlePostSiloSubscription,
} from "@/lib/moonys/silo-zone-handlers";

export const dynamic = "force-dynamic";

export async function GET() {
  return handleGetSiloSubscription();
}

export async function POST(request: NextRequest) {
  return handlePostSiloSubscription(request);
}
