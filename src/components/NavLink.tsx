"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBizHref } from "@/lib/client/authApi";

// Back link with an arrow (design spec section 7) (design 1.2 "Peeche" style). `keepBiz` carries the demo business id of the current URL (AD-R2-7).
// `row`: a full-width bordered row with a chevron (spec OQ-57).
export function NavLink({
  href,
  keepBiz = true,
  className = "",
  row = false,
  back = false,
  children,
}: {
  href: string;
  keepBiz?: boolean;
  className?: string;
  row?: boolean;
  back?: boolean; // the "Peeche" link: draws the arrow
  children: ReactNode;
}) {
  const withBizHref = useBizHref(href);
  if (row) {
    return (
      <Link
        href={keepBiz ? withBizHref : href}
        className={`flex min-h-14 w-full items-center justify-between gap-3 border-b border-rule py-3 text-body font-semibold text-ink hover:bg-primary-tint/50 ${className}`}
      >
        <span>{children}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink-3" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </Link>
    );
  }
  return (
    <Link href={keepBiz ? withBizHref : href} className={`flex min-h-12 items-center gap-1 self-start text-body text-primary ${back ? "" : "underline"} ${className}`}>
      {back ? <BackArrow /> : null}
      {children}
    </Link>
  );
}

// The arrow of the back link (Android: arrow, iOS: chevron; one app uses the arrow).
export function BackArrow() {
  return (
    <>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="android-only h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.25">
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="ios-only h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </>
  );
}
