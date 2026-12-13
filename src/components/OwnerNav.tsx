"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useBizHref } from "@/lib/client/authApi";
import { t } from "@/lib/copy";
import type { Lang } from "@/lib/types";

// Owner navigation (design spec sections 3 and 7): a tab bar on phones (Android: 72 dp bar with an active pill; iOS: 56 pt bar,
// label under the icon, see globals.css), a sidebar from 1280 px. Owner home, Staff, Staff report, Settings.
const ICONS: Record<string, string> = {
  "/owner": "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  "/owner/staff": "M16 20v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 20v-1a4 4 0 00-3-3.9M16 4.2a3.5 3.5 0 010 6.6",
  "/owner/dashboard": "M5 20V10M12 20V4M19 20v-7",
  "/owner/settings": "M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6",
};

function Tab({ href, label, active }: { href: string; label: string; active: boolean }) {
  const to = useBizHref(href);
  return (
    <Link href={to} aria-current={active ? "page" : undefined} className={`owner-tab ${active ? "owner-tab-active" : ""}`}>
      <span className="owner-tab-pill">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={ICONS[href]} />
        </svg>
      </span>
      <span className="owner-tab-label">{label}</span>
    </Link>
  );
}

export function OwnerNav({ lang, settings = true }: { lang: Lang; settings?: boolean }) {
  const path = usePathname();
  // The demo business (URL carries ?biz=) is a visit, not an account: no owner navigation there.
  const [demo, setDemo] = useState(true);
  useEffect(() => setDemo(new URLSearchParams(window.location.search).has("biz")), []);
  if (demo) return null;
  const items = [
    { href: "/owner", label: t("owner.title", lang) },
    { href: "/owner/staff", label: t("staffm.title", lang) },
    { href: "/owner/dashboard", label: t("owner.dashboard", lang) },
    ...(settings ? [{ href: "/owner/settings", label: t("owner.settings", lang) }] : []),
  ];
  return (
    <>
      <nav aria-label={t("owner.title", lang)} className="owner-tabs">
        {items.map((i) => (
          <Tab key={i.href} href={i.href} label={i.label} active={path === i.href} />
        ))}
      </nav>
      <nav aria-label={t("owner.title", lang)} className="owner-side">
        {items.map((i) => (
          <Tab key={i.href} href={i.href} label={i.label} active={path === i.href} />
        ))}
      </nav>
    </>
  );
}
