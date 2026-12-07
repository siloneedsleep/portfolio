import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import { headers } from "next/headers";
import { DiscordActivityProvider } from "@/components/moonys/discord-activity-provider";
import { AuroraBackdrop } from "@/src/components/moonys/ui/aurora-backdrop";
import "./style.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-moonys-sans",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
  variable: "--font-moonys-mono",
  display: "swap",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Moonys Hub • Trung Tâm Tím – Xanh Ánh Trăng",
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
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${jetBrainsMono.variable} dark`}
    >
      <body className="moonys-body">
        <AuroraBackdrop />
        <div className="mapp-root-layer">
          <DiscordActivityProvider clientId={clientId}>
            {children}
          </DiscordActivityProvider>
        </div>
      </body>
    </html>
  );
}
