"use client";

import { useEffect } from "react";

// Marks <html data-platform="ios"> on iPhone and iPad so globals.css can apply the iOS column of the design spec (section 7):
// 12 px buttons, chevron back, 56 pt tab bar, 44 pt targets, no "Install Android app" link, mic help without steps.
export function PlatformMark() {
  useEffect(() => {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    document.documentElement.dataset.platform = ios ? "ios" : "android";
  }, []);
  return null;
}
