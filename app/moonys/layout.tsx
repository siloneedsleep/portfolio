import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import { headers } from "next/headers";
import { Toaster } from "sonner";
import { DiscordActivityProvider } from "@/components/moonys/discord-activity-provider";
import { CosmicGlassBackdrop } from "@/src/components/moonys/ui/CosmicGlassBackdrop";
import { FilmGrainOverlay } from "@/src/components/moonys/ui/FilmGrainOverlay";
import { MoonysBroadcastOverlay } from "@/src/components/moonys/ui/MoonysBroadcastOverlay";
import { MoonysSmoothScroll } from "@/src/components/moonys/ui/MoonysSmoothScroll";
import { NoelFairyLights } from "@/src/components/moonys/ui/NoelFairyLights";
import { NoelSnowfallOverlay } from "@/src/components/moonys/ui/NoelSnowfallOverlay";
import { NoelThemeProvider } from "@/src/components/moonys/ui/NoelThemeProvider";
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
  metadataBase: new URL("https://siloneedsleep.xyz"),
  title: "Moonys Hub — Mini App & Game Center",
  description:
    "Moonys Mini App & Game Center — đồng bộ trực tiếp MoonCoin, Cờ Vua Elo, UNO, Caro 15×15, Nối 4, 2048, Thẻ Hôn Nhân, Giftcode & Bảng Xếp Hạng cùng máy chủ Discord Moonys.",
  icons: {
    icon: [
      { url: "/moonys/icon.png", sizes: "128x128", type: "image/png" },
      { url: "/moonys/moonys-avatar.jpg", sizes: "256x256", type: "image/jpeg" },
    ],
    shortcut: "/moonys/icon.png",
    apple: "/moonys/moonys-avatar.jpg",
  },
  openGraph: {
    title: "Moonys Hub — Mini App & Game Center",
    description:
      "Trung tâm trò chơi & kinh tế ánh trăng đồng bộ thời gian thực cùng Moonys BOT trên Discord.",
    url: "https://siloneedsleep.xyz/moonys",
    siteName: "Moonys Hub",
    type: "website",
    images: [
      {
        url: "/moonys/moonys-avatar.jpg",
        width: 256,
        height: 256,
        alt: "Moonys Hub Official Emblem",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Moonys Hub — Mini App & Game Center",
    description:
      "Đồng bộ trực tiếp ví MoonCoin, 5 tựa game chiến thuật & thẻ kết hôn cùng Moonys BOT.",
    images: ["/moonys/moonys-avatar.jpg"],
  },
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
      className={`${beVietnamPro.variable} ${jetBrainsMono.variable} dark moonys-html`}
      style={{ backgroundColor: "#0B0616", minHeight: "100vh" }}
    >
      <body
        className="moonys-body min-h-screen"
        style={{ backgroundColor: "#0B0616", minHeight: "100vh" }}
      >
        <NoelThemeProvider>
          <DiscordActivityProvider clientId={clientId}>
            <CosmicGlassBackdrop />
            <FilmGrainOverlay />
            <MoonysSmoothScroll />
            <NoelFairyLights />
            <NoelSnowfallOverlay />
            <MoonysBroadcastOverlay />
            <Toaster
              theme="dark"
              position="top-right"
              richColors={false}
              toastOptions={{
                style: {
                  background:
                    "linear-gradient(145deg, rgba(255, 255, 255, 0.11) 0%, rgba(30, 18, 58, 0.48) 100%)",
                  border: "1px solid rgba(255, 255, 255, 0.18)",
                  color: "#EDEDEF",
                  backdropFilter: "blur(22px) saturate(175%)",
                  WebkitBackdropFilter: "blur(22px) saturate(175%)",
                  borderRadius: "14px",
                  boxShadow:
                    "inset 0 1px 0 0 rgba(255, 255, 255, 0.24), 0 14px 36px rgba(0, 0, 0, 0.34)",
                },
              }}
            />
            <div className="mapp-root-layer">{children}</div>
          </DiscordActivityProvider>
        </NoelThemeProvider>
      </body>
    </html>
  );
}
