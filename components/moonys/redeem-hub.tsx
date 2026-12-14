"use client";

import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { GiftcodeVault } from "@/src/components/moonys/ui/GiftcodeVault";

export function RedeemHub({ initialProfile }: { initialProfile: LiveUserProfile }) {
  return <GiftcodeVault initialProfile={initialProfile} />;
}
