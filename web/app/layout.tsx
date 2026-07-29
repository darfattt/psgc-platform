import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { TopNav } from "@/components/ui/TopNav";
import { Toast } from "@/components/ui/Toast";
import { WorldClock } from "@/components/WorldClock";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PSGC Platform",
  description:
    "PSGC Platform — matchday data capture, tactical board, reports and CV modelling. Prototype with simulated data.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1, // tablet app feel: no pinch-zoom of the chrome
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <TopNav />
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6">{children}</main>
        <Toast />
        <WorldClock />
      </body>
    </html>
  );
}
