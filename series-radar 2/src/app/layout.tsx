import type { Metadata, Viewport } from "next";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Series Radar", template: "%s — Series Radar" },
  description: "Stop searching. Start watching. Ton radar personnel de séries TV.",
  applicationName: "Series Radar",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png?v=2", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png?v=2" },
  appleWebApp: { capable: true, title: "Radar", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#141519",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" style={{ ["--badge-space" as string]: process.env.NEXT_PUBLIC_BADGE_SPACE || "0px" } as React.CSSProperties}>
      <body className="min-h-dvh bg-ink text-fg">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
