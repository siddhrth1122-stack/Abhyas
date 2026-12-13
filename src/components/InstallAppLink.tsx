import { APK_AVAILABLE } from "@/lib/apk";

// "Install Android app" (spec OQ-26, AC-40): a fixed English label, shown only when the APK is committed.
export function InstallAppLink() {
  if (!APK_AVAILABLE) return null;
  return (
    <a href="/abhyaas.apk" download className="android-only flex min-h-12 items-center self-start text-body text-primary underline underline-offset-4">
      Install Android app
    </a>
  );
}
