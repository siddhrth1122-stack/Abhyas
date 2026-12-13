"use client";

import { useEffect, useState } from "react";
import { BigButton } from "@/components/BigButton";
import { TYPE_LABELS } from "@/lib/businessTypes";
import { t } from "@/lib/copy";
import type { BusinessType, Lang, Text3 } from "@/lib/types";

// Certificate PNG drawn in the browser on a canvas (architecture AD-R2-13, design.md C1, spec OQ-42): the browser
// shapes Devanagari. Text is in the UI language of whoever opens the screen; no language is stored.

export type CertificateInput = {
  staffName: string;
  businessName: string;
  type: BusinessType;
  customTypeName: string | null;
  dateEarned: string; // YYYY-MM-DD (IST)
  situations: { id: string; title: Text3 }[];
};

export type CertificateLine = { text: string; size: number; bold: boolean };

function formatDate(date: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

// The lines of the PNG, top to bottom (design.md C1).
export function certificateLines(c: CertificateInput, lang: Lang): CertificateLine[] {
  const type = c.type === "custom" && c.customTypeName ? c.customTypeName : TYPE_LABELS[c.type][lang];
  return [
    { text: t("app.name", lang), size: 48, bold: true },
    { text: t("cert.heading", lang), size: 40, bold: false },
    { text: c.staffName, size: 88, bold: true },
    { text: t("cert.business", lang, { business: c.businessName, type }), size: 40, bold: false },
    { text: t("cert.date", lang, { date: formatDate(c.dateEarned, lang) }), size: 36, bold: false },
    { text: t("cert.passed", lang), size: 36, bold: true },
    ...c.situations.map((s) => ({ text: s.title[lang], size: 34, bold: false })),
  ];
}

const WIDTH = 1600;
const FONT = "Newsreader, Georgia, 'Noto Serif Devanagari', 'Noto Sans Devanagari', 'Nirmala UI', 'Mangal', serif";
const INK = "#15191d";

// Draws on a 2D context: white, 8 px ink border, centred text.
export function drawCertificate(ctx: CanvasRenderingContext2D, c: CertificateInput, lang: Lang, height: number): void {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, WIDTH - 8, height - 8);
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let y = 90;
  for (const line of certificateLines(c, lang)) {
    const lineHeight = Math.round(line.size * 1.6);
    ctx.font = `${line.bold ? "bold " : ""}${line.size}px ${FONT}`;
    ctx.fillText(line.text, WIDTH / 2, y + lineHeight / 2, WIDTH - 160);
    y += lineHeight;
  }
}

export function certificateHeight(c: CertificateInput, lang: Lang): number {
  const body = certificateLines(c, lang).reduce((sum, l) => sum + Math.round(l.size * 1.6), 0);
  return Math.max(1000, body + 180);
}

// Share or download (AC-43). The share sheet is used only when `navigator.canShare({ files })` is true.
export type ShareNavigator = { canShare?: (data: { files?: File[] }) => boolean; share?: (data: { files?: File[]; title?: string }) => Promise<void> };

export function shareMode(nav: ShareNavigator | undefined, file: File): "share" | "download" {
  try {
    if (nav && typeof nav.share === "function" && typeof nav.canShare === "function" && nav.canShare({ files: [file] })) return "share";
  } catch {
    // canShare threw: treat as not shareable.
  }
  return "download";
}

export async function shareOrDownload(
  file: File,
  nav: ShareNavigator | undefined,
  download: (file: File) => void,
  title: string,
): Promise<"shared" | "downloaded" | "cancelled"> {
  if (shareMode(nav, file) === "share") {
    try {
      await nav!.share!({ files: [file], title });
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return "cancelled";
      // The share sheet failed for another reason: fall back to the download.
    }
  }
  download(file);
  return "downloaded";
}

function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type Made = { status: "making" } | { status: "error" } | { status: "ok"; file: File; url: string };

// C1 preview and the Share or Download button. `onError` lets the page show N4.
export function CertificateCanvas({ data, lang, onError }: { data: CertificateInput; lang: Lang; onError: () => void }) {
  const [made, setMade] = useState<Made>({ status: "making" });

  useEffect(() => {
    let live = true;
    let objectUrl: string | null = null;
    setMade({ status: "making" });
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = certificateHeight(data, lang);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setMade({ status: "error" });
      onError();
      return;
    }
    // Wait for fonts so Devanagari glyphs are ready before drawing.
    void (document.fonts ? document.fonts.ready : Promise.resolve())
      .then(() => {
        drawCertificate(ctx, data, lang, canvas.height);
        return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      })
      .then((blob) => {
        if (!live) return;
        if (!blob) throw new Error("no blob");
        const file = new File([blob], "abhyaas-certificate.png", { type: "image/png" });
        objectUrl = URL.createObjectURL(blob);
        setMade({ status: "ok", file, url: objectUrl });
      })
      .catch(() => {
        if (!live) return;
        setMade({ status: "error" });
        onError();
      });
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [data, lang, onError]);

  if (made.status === "making") return <p className="text-body">{t("common.loading", lang)}</p>;
  if (made.status === "error") return null;
  const mode = shareMode(typeof navigator === "undefined" ? undefined : (navigator as ShareNavigator), made.file);
  return (
    <>
      <div className="border-[3px] border-ink p-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={made.url} alt={t("cert.heading", lang)} className="w-full border border-ink" />
      </div>
      <BigButton
        label={t(mode === "share" ? "cert.share" : "cert.download", lang)}
        secondary={mode === "download"}
        onClick={() => void shareOrDownload(made.file, navigator as ShareNavigator, downloadFile, t("cert.heading", lang))}
      />
    </>
  );
}
