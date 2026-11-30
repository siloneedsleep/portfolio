import type { Metadata } from "next";
import { DM_Sans, Manrope } from "next/font/google";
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

export const metadata: Metadata = { title: "Moonys • Quản trị", description: "Bảng điều khiển Moonys" };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${dmSans.variable} ${manrope.variable} dark`}>
      <body className="moonys-body">{children}</body>
    </html>
  );
}
