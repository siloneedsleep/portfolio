"use client";

import React from "react";

const NOEL_BACKGROUND_IMAGE_URL =
  "https://cdnv2.tgdd.vn/mwg-static/common/News/754930/anh-giang-sinh-dep-lung-linh%20%2817%29.jpg";

/**
 * CosmicGlassBackdrop — Full-viewport fixed Christmas background image for /moonys
 * with a subtle dark atmospheric veil so frosted glass cards and typography stay crisp.
 */
export function CosmicGlassBackdrop() {
  return (
    <div
      className="mapp-cosmic-backdrop"
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        pointerEvents: "none",
        overflow: "clip",
        backgroundColor: "#0B0616",
        backgroundImage: "none",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={NOEL_BACKGROUND_IMAGE_URL}
        alt=""
        decoding="async"
        fetchPriority="high"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "center",
          display: "block",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(20, 8, 40, 0.4) 0%, rgba(16, 7, 34, 0.48) 55%, rgba(11, 5, 24, 0.6) 100%)",
        }}
      />
    </div>
  );
}
