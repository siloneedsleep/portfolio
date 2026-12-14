"use client";

import React, { useEffect, useState } from "react";
import { useDiscordActivity } from "@/components/moonys/discord-activity-provider";
import { HomeHub } from "@/components/moonys/home-hub";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { DiscordActivityArcadeLobby } from "./DiscordActivityArcadeLobby";

export function MoonysHomeView({
  initialProfile,
  adminDenied,
  initialEmbedded = false,
}: {
  initialProfile: LiveUserProfile;
  adminDenied: boolean;
  initialEmbedded?: boolean;
}) {
  const activity = useDiscordActivity();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isActivityMode = initialEmbedded || (mounted && activity.isEmbedded);

  if (isActivityMode) {
    return <DiscordActivityArcadeLobby profile={activity.profile ?? initialProfile} />;
  }

  return <HomeHub initialProfile={initialProfile} adminDenied={adminDenied} />;
}
