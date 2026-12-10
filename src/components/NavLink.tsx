"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBizHref } from "@/lib/client/authApi";

// Underlined text link (design 1.2 "Peeche" style). `keepBiz` carries the demo business id of the current URL (AD-R2-7).
export function NavLink({ href, keepBiz = true, className = "", children }: { href: string; keepBiz?: boolean; className?: string; children: ReactNode }) {
  const withBizHref = useBizHref(href);
  return (
    <Link href={keepBiz ? withBizHref : href} className={`flex min-h-12 items-center self-start text-base text-slate-900 underline ${className}`}>
      {children}
    </Link>
  );
}
