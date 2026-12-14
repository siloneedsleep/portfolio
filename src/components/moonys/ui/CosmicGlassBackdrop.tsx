"use client";

import React from "react";

/**
 * CosmicGlassBackdrop — Deep cosmic dark canvas (#030510) overlaid with
 * luminous 3D-shaded silk waves in electric cobalt (#1d4ed8), sapphire (#3b82f6),
 * and neon violet-magenta (#9333ea) engineered to refract cleanly through
 * frosted glass panels at 60fps (GPU-composited transform & opacity only).
 */
export function CosmicGlassBackdrop() {
  return (
    <div className="mapp-cosmic-backdrop" aria-hidden="true">
      <div className="mapp-cosmic-glow mapp-cosmic-glow--cobalt" />
      <div className="mapp-cosmic-glow mapp-cosmic-glow--violet" />
      <div className="mapp-cosmic-glow mapp-cosmic-glow--sapphire" />

      <svg
        className="mapp-cosmic-waves-svg"
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Deep 3D Cobalt-to-Violet Silk Ribbon A */}
          <linearGradient id="mny-wave-cobalt" x1="0%" y1="15%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.06" />
            <stop offset="26%" stopColor="#1d4ed8" stopOpacity="0.62" />
            <stop offset="54%" stopColor="#3b82f6" stopOpacity="0.78" />
            <stop offset="82%" stopColor="#9333ea" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#9333ea" stopOpacity="0.05" />
          </linearGradient>

          {/* Neon Violet-Magenta Undertow Silk Ribbon B */}
          <linearGradient id="mny-wave-violet" x1="100%" y1="0%" x2="0%" y2="95%">
            <stop offset="0%" stopColor="#9333ea" stopOpacity="0.08" />
            <stop offset="30%" stopColor="#9333ea" stopOpacity="0.64" />
            <stop offset="62%" stopColor="#6366f1" stopOpacity="0.56" />
            <stop offset="88%" stopColor="#1d4ed8" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#030510" stopOpacity="0" />
          </linearGradient>

          {/* Luminous Sapphire Specular Crest C */}
          <linearGradient id="mny-wave-sapphire" x1="5%" y1="60%" x2="95%" y2="25%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0" />
            <stop offset="28%" stopColor="#3b82f6" stopOpacity="0.52" />
            <stop offset="52%" stopColor="#93c5fd" stopOpacity="0.68" />
            <stop offset="76%" stopColor="#a855f7" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#9333ea" stopOpacity="0" />
          </linearGradient>

          {/* Specular Ridge Rim Highlight */}
          <linearGradient id="mny-wave-rim" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="24%" stopColor="#93c5fd" stopOpacity="0.55" />
            <stop offset="52%" stopColor="#f5d0fe" stopOpacity="0.72" />
            <stop offset="80%" stopColor="#60a5fa" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          {/* 3D Depth Shadow Mask */}
          <radialGradient id="mny-vignette" cx="50%" cy="48%" r="72%">
            <stop offset="0%" stopColor="#030510" stopOpacity="0" />
            <stop offset="74%" stopColor="#030510" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#030510" stopOpacity="0.78" />
          </radialGradient>
        </defs>

        {/* Sweeping Rear Violet-Cobalt Silk Fold */}
        <g className="mapp-cosmic-wave-layer mapp-cosmic-wave-layer--slow">
          <path
            d="M-180 740 C 140 520, 410 860, 760 610 C 1110 360, 1340 620, 1780 370 L 1780 1060 L -180 1060 Z"
            fill="url(#mny-wave-violet)"
            opacity="0.62"
          />
          <path
            d="M-160 220 C 180 40, 470 390, 860 210 C 1220 45, 1430 280, 1760 120 L 1760 -80 L -160 -80 Z"
            fill="url(#mny-wave-cobalt)"
            opacity="0.42"
          />
        </g>

        {/* Primary 3D Sculpted Cobalt-Sapphire-Violet Silk Ribbon (refracts behind Sidebar & Hero cards) */}
        <g className="mapp-cosmic-wave-layer mapp-cosmic-wave-layer--mid">
          <path
            d="M-200 560 C 90 310, 390 700, 750 455 C 1090 225, 1330 510, 1800 245 C 1540 430, 1210 355, 850 575 C 480 800, 160 475, -200 695 Z"
            fill="url(#mny-wave-cobalt)"
          />
          <path
            d="M-190 585 C 115 345, 410 725, 770 480 C 1105 250, 1345 520, 1790 265"
            stroke="url(#mny-wave-rim)"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.82"
          />
        </g>

        {/* Secondary Luminous Sapphire & Magenta Harmonic Silk Ribbon */}
        <g className="mapp-cosmic-wave-layer mapp-cosmic-wave-layer--fast">
          <path
            d="M-180 390 C 150 610, 480 230, 880 430 C 1230 605, 1450 310, 1790 470 C 1490 390, 1220 675, 850 505 C 460 325, 140 675, -180 475 Z"
            fill="url(#mny-wave-sapphire)"
            opacity="0.68"
          />
          <path
            d="M-180 395 C 150 615, 480 235, 880 435 C 1230 610, 1450 315, 1790 475"
            stroke="url(#mny-wave-rim)"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M-140 835 C 210 660, 560 930, 940 735 C 1260 570, 1490 770, 1780 635"
            stroke="url(#mny-wave-sapphire)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.55"
          />
        </g>

        <rect width="1600" height="1000" fill="url(#mny-vignette)" />
      </svg>

      <div className="mapp-cosmic-grain" />
    </div>
  );
}
