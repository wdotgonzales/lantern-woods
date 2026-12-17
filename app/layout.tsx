import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Fraunces, DM_Sans } from "next/font/google";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const sans = DM_Sans({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Lantern Woods · Focus timer & nature sounds",
  description: "A Pomodoro timer wrapped in a mixable forest soundscape.",
};
export const viewport: Viewport = { themeColor: "#111613" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="min-h-screen bg-moss font-sans text-parchment antialiased">{children}</body>
    </html>
  );
}
