import type { ReactNode } from "react";

// Banner (spec 3.1): amber-100 background, amber-900 text.
export function Banner({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex flex-col gap-3 rounded-2xl bg-amber-100 px-4 py-3 text-base text-amber-900">
      {children}
    </div>
  );
}
