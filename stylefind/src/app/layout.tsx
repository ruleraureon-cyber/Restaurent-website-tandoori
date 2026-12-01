import type { Metadata, Viewport } from "next";
import { Geist, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { env } from "@/lib/env";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(env.appUrl),
  title: { default: "STYLEFIND — find clothes from shops near you and online", template: "%s · STYLEFIND" },
  description: "Search clothing across independent shops and fashion brands in the UK and USA. Compare products, prices and delivery, then buy on the retailer's own website.",
  applicationName: "STYLEFIND",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "STYLEFIND", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
  openGraph: { type: "website", siteName: "STYLEFIND" },
};

export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f7f4ef" }, { media: "(prefers-color-scheme: dark)", color: "#0f0e10" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${serif.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
