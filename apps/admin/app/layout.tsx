import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { privateAlpha } from "../src/lib/private-alpha";
import { Providers } from "../src/lib/providers";
import { ServiceWorker } from "../src/lib/service-worker";
import "./globals.css";

const base = privateAlpha ? "/admin" : "";

export const metadata: Metadata = {
  title: "Console Teko",
  description: "Administration Teko — KYC, cartographie, finance, paramètres.",
  applicationName: "Console Teko",
  appleWebApp: { capable: true, title: "Teko Admin", statusBarStyle: "default" },
  icons: { icon: `${base}/icons/icon-192.png`, apple: `${base}/icons/apple-touch-icon.png` },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#3D0F5C",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
        <ServiceWorker />
      </body>
    </html>
  );
}
