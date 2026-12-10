"use client";

import { ActivityBootScreen } from "./app-shell";
import { useDiscordActivity } from "./discord-activity-provider";

export function ActivityAutoGate() {
  const activity = useDiscordActivity();
  return (
    <ActivityBootScreen
      error={activity.error}
      stepLabel={activity.stepLabel}
      onRetry={activity.retryHandshake}
    />
  );
}
