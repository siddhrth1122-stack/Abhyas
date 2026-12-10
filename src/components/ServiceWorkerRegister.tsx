"use client";

import { useEffect } from "react";

// Registers /sw.js on every page with scope "/" (arch R2-13.1).
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
  }, []);
  return null;
}
