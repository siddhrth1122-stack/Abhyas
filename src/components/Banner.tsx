import type { ReactNode } from "react";

// Banner (spec 3.1, design spec section 5): warning text on the warning tint, 12 px radius, no shadow.
export function Banner({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex flex-col gap-3 rounded-xl bg-warn-bg px-4 py-3 text-small font-medium text-warn">
      {children}
    </div>
  );
}
