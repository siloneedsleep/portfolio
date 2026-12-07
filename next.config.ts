import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin("./i18n.ts");

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "cdn.discordapp.com" },
    ],
  },
  async redirects() {
    return [
      {
        source: "/secret/slides/:slug",
        destination: "/secret/slides/:slug/index.html",
        permanent: false,
      },
    ];
  },
  async headers() {
    const sharedSecurityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      {
        key: "Permissions-Policy",
        value:
          "camera=(), microphone=(), geolocation=(), focus-without-user-activation=()",
      },
    ];

    return [
      {
        source: "/((?!moonys(?:/|$)).*)",
        headers: [
          ...sharedSecurityHeaders,
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        ],
      },
      {
        source: "/moonys",
        headers: sharedSecurityHeaders,
      },
      {
        source: "/moonys/:path*",
        headers: sharedSecurityHeaders,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
