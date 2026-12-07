import type { Metadata } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import { headers } from "next/headers";
import { DiscordActivityProvider } from "@/components/moonys/discord-activity-provider";
import "./style.css";

const dmSans = DM_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-moonys-sans",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-moonys-display",
  display: "swap",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Moonys • Mini App & Trung Tâm Cộng Đồng",
  description:
    "Moonys Mini App & Web Hub — đồng bộ trực tiếp MoonCoin, Hôn Nhân, Giftcode, Bảng Xếp Hạng & Discord Activity.",
};

export default async function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await headers();
  const clientId = (
    process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID ||
    process.env.DISCORD_CLIENT_ID ||
    ""
  ).trim();

  return (
    <html lang="vi" className={`${dmSans.variable} ${manrope.variable} dark`}>
      <body className="moonys-body">
        <DiscordActivityProvider clientId={clientId}>
          {children}
        </DiscordActivityProvider>
      </body>
    </html>
  );
}
