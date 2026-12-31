import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-gift-sans",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-gift-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#09090c",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  title: "tulips for yui — @siloneedsleep",
  description: "fifteen tulips grown from a few seconds of rain, just for yui.",
  robots: { index: false, follow: false },
};

export default async function GiftForYuiLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await headers();
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${jetBrainsMono.variable} dark`}
    >
      <body className="min-h-screen bg-[#09090c] font-[family-name:var(--font-gift-mono)] text-[#e4e4e7] antialiased selection:bg-[#d8b4fe]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
