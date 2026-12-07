"use client";

export function AuroraBackdrop() {
  return (
    <div className="mapp-aurora-root" aria-hidden="true">
      <div className="mapp-aurora-orb mapp-aurora-orb-violet" />
      <div className="mapp-aurora-orb mapp-aurora-orb-cyan" />
      <div className="mapp-aurora-orb mapp-aurora-orb-indigo" />
      <div className="mapp-aurora-grid" />
      <svg
        className="mapp-aurora-crescent"
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="moonysCrescentGrad" x1="12" y1="10" x2="104" y2="108" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C8B6FF" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#818CF8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.38" />
          </linearGradient>
        </defs>
        <path
          d="M78.5 18.2C53.6 21.6 34.4 42.9 34.4 68.7C34.4 77.9 36.8 86.5 41.1 93.9C24.8 87.3 13.3 71.3 13.3 52.6C13.3 28 33.3 8 57.9 8C65.3 8 72.3 9.8 78.5 13V18.2Z"
          fill="url(#moonysCrescentGrad)"
        />
        <circle cx="88" cy="30" r="2.2" fill="#C8B6FF" fillOpacity="0.55" />
        <circle cx="101" cy="48" r="1.4" fill="#38BDF8" fillOpacity="0.6" />
        <circle cx="74" cy="44" r="1.2" fill="#E0E7FF" fillOpacity="0.45" />
      </svg>
    </div>
  );
}
