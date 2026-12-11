"use client";

import { Check, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

let lastAnnouncedCopyMsg = "";

function legacyCopyFallback(text: string): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement("textarea"), { value: text });
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

export function CopyProfileButton({
  userId,
  label = "Sao chép hồ sơ công khai",
}: {
  userId: string;
  label?: string;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [announcement, setAnnouncement] = useState("");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://siloneedsleep.xyz";
    const url = `${origin}/moonys/u/${userId}`;

    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      ok = legacyCopyFallback(url);
    }

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    let msg = ok ? "Đã sao chép liên kết!" : "Không thể sao chép";
    if (msg === lastAnnouncedCopyMsg) {
      msg += "\u00A0";
    }
    lastAnnouncedCopyMsg = msg;

    setStatus(ok ? "copied" : "failed");
    setAnnouncement(msg);

    timerRef.current = window.setTimeout(() => {
      setStatus("idle");
      setAnnouncement("");
      timerRef.current = null;
    }, 2200);
  }

  return (
    <span className="mapp-copy-wrap">
      <button
        type="button"
        className="mapp-copy-btn"
        onClick={handleCopy}
        {...(status === "copied" ? { "data-copied": "" } : {})}
        {...(status === "failed" ? { "data-failed": "" } : {})}
      >
        {status === "copied" ? (
          <Check size={14} strokeWidth={1.5} aria-hidden="true" />
        ) : (
          <Share2 size={14} strokeWidth={1.5} aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>
      <span
        className="mapp-copy-tip"
        role="status"
        data-visible={announcement ? "true" : "false"}
      >
        {announcement}
      </span>
    </span>
  );
}
