"use client";

import { Check, Link2 } from "lucide-react";
import { useState } from "react";
import { useDiscordActivity } from "@/components/moonys/discord-activity-provider";

export function ShareRoomInviteButton({
  gameTitle,
  roomId,
  roomPath,
}: {
  gameTitle: string;
  roomId: string;
  roomPath: string;
}) {
  const activity = useDiscordActivity();
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleShare() {
    const res = await activity.shareRoomInvite({
      gameTitle,
      roomId,
      roomPath,
    });
    if (res === "invited") {
      setFeedback("Đã mở lời mời Discord!");
    } else if (res === "copied") {
      setFeedback("Đã chép lời mời!");
    } else {
      setFeedback(`Mã phòng: ${roomId}`);
    }
    window.setTimeout(() => setFeedback(null), 2200);
  }

  return (
    <button
      type="button"
      className="mapp-btn mapp-btn-ghost"
      onClick={() => void handleShare()}
      style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
    >
      {feedback ? (
        <Check size={14} strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Link2 size={14} strokeWidth={1.5} aria-hidden="true" />
      )}
      <span>{feedback || "Mời bạn bè"}</span>
    </button>
  );
}
