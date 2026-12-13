import type { Metadata } from "next";
import "./globals.css";
import { PlatformMark } from "@/components/PlatformMark";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import { Analytics } from "@vercel/analytics/next";
import { isVercel } from "@/lib/server/env";

export const metadata: Metadata = {
  title: "Abhyaas",
  description: "Voice practice for customer-facing staff of small businesses.",
};

// Vercel Web Analytics, page views only, on the live link only (spec 5.10, AC-52, architecture R2-14.1). Setup from
// https://vercel.com/docs/analytics/quickstart (checked 10 December 2026).
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}<PlatformMark /><ServiceWorkerRegister />{isVercel() && <Analytics />}</body>
    </html>
  );
}
