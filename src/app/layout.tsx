import type { Metadata } from "next";
import "./globals.css";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";

export const metadata: Metadata = {
  title: "Abhyaas",
  description: "Voice practice for hotel front-desk staff.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="lg:bg-slate-100!">{children}<ServiceWorkerRegister /></body>
    </html>
  );
}
