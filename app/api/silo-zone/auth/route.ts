import { NextRequest } from "next/server";
import {
  handleDeleteSiloAuth,
  handleGetSiloAuth,
  handlePostSiloAuth,
} from "@/lib/moonys/silo-zone-handlers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleGetSiloAuth(request);
}

export async function POST(request: NextRequest) {
  return handlePostSiloAuth(request);
}

export async function DELETE() {
  return handleDeleteSiloAuth();
}
