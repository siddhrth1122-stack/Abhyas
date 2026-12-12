"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBizHref } from "@/lib/client/authApi";

// Underlined text link (design 1.2 "Peeche" style). `keepBiz` carries the demo business id of the current URL (AD-R2-7).
// `row`: a full-width bordered row with a chevron (spec OQ-57).
export function NavLink({
  href,
  keepBiz = true,
  className = "",
  row = false,
  children,
}: {
  href: string;
  keepBiz?: boolean;
  className?: string;
  row?: boolean;
  children: ReactNode;
}) {
  const withBizHref = useBizHref(href);
  if (row) {
    return (
      <Link
        href={keepBiz ? withBizHref : href}
        className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-900 shadow-sm hover:border-teal-700 ${className}`}
      >
        <span>{children}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </Link>
    );
  }
  return (
    <Link href={keepBiz ? withBizHref : href} className={`flex min-h-12 items-center self-start text-base text-teal-800 underline ${className}`}>
      {children}
    </Link>
  );
}
