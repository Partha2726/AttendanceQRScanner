import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin"], weight: ["700"] });

export const metadata: Metadata = {
  title: { default: "Nexus Attendance", template: "%s | Nexus Attendance" },
  description: "Event passes and check-in for Nexus.",
  robots: { index: false },
  icons: { icon: "/nexus-logo.svg", apple: "/icon-180.png" },
  appleWebApp: { capable: true, title: "Nexus Pass", statusBarStyle: "black" },
};
export const viewport: Viewport = { themeColor: "#05080d", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${mono.variable} ${display.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
