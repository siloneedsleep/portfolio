"use client";

export function FilmGrainOverlay({ id = "nocturne-grain" }: { id?: string }) {
  const filterId = `${id}-noise`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden select-none"
    >
      <div
        className="absolute inset-x-0 top-0 h-[420px]"
        style={{
          background:
            "radial-gradient(64% 50% at 50% 0%, rgba(184, 169, 255, 0.05), rgba(8, 9, 13, 0) 100%)",
        }}
      />
      <svg className="h-full w-full opacity-[0.025]" xmlns="http://www.w3.org/2000/svg">
        <filter id={filterId}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.8"
            numOctaves={3}
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${filterId})`} />
      </svg>
    </div>
  );
}
