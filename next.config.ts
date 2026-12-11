import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin("./i18n.ts");

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "cdn.discordapp.com" },
      { protocol: "https", hostname: "media.discordapp.net" },
    ],
  },
  async rewrites() {
    return {
      beforeFiles: [
        // When Discord Activity maps `/` -> `siloneedsleep.xyz/moonys`, browser requests to
        // `/_next/...` and `/moonys/...` arrive at the origin prefixed with `/moonys`.
        {
          source: "/moonys/_next/:path*",
          destination: "/_next/:path*",
        },
        {
          source: "/moonys/cards/:path*",
          destination: "/cards/:path*",
        },
        {
          source: "/moonys/moonys",
          destination: "/moonys",
        },
        {
          source: "/moonys/moonys/:path*",
          destination: "/moonys/:path*",
        },
      ],
    };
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
        source: "/:path*",
        headers: sharedSecurityHeaders,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
