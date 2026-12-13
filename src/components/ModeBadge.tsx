"use client";

import { useCallback, useEffect, useState } from "react";
import { t } from "../lib/copy"; // relative so tests can import this file
import { setRecorderFallback } from "../lib/voice/support";

// The fields of GET /api/config (spec 2.9) that the screens use.
export type ClientConfig = {
  mode: "demo" | "keyed";
  stt: { provider: string; active: boolean };
  tts: { provider: string; active: boolean };
  llm: { provider: string; active: boolean };
  features: { ownerFlow: boolean; llmGuest: boolean; llmScoring: boolean; premiumStt: boolean; premiumTts: boolean; customerLanguages?: boolean };
  auth?: { trial?: boolean }; // spec OQ-56
};

export type ConfigState = { status: "loading" | "error"; config: null } | { status: "ok"; config: ClientConfig };

// Loads GET /api/config once; `retry` loads it again.
export function useConfig(): ConfigState & { retry: () => void } {
  const [state, setState] = useState<ConfigState>({ status: "loading", config: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    fetch("/api/config")
      .then((res) => (res.ok ? (res.json() as Promise<ClientConfig>) : Promise.reject(new Error("config"))))
      .then((config) => {
        setRecorderFallback(config.features?.premiumStt === true); // spec OQ-67: browser recognition is optional with Sarvam STT
        if (live) setState({ status: "ok", config });
      })
      .catch(() => live && setState({ status: "error", config: null }));
    return () => {
      live = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: "loading", config: null });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry };
}

const SHOW_BADGE = false; // OQ-74

// Badge lines (spec 3.1, D-23). English in every language (D-5).
export function modeBadgeLines(config: ClientConfig): string[] {
  if (config.mode === "demo") return [t("badge.demo", "en")];
  return [
    t("badge.keyed", "en"),
    `LLM: ${config.llm.provider}, STT: ${config.stt.provider}, TTS: ${config.tts.provider}`,
  ];
}

// OQ-74 (user request): the badge is no longer shown in any build. The component stays so every screen keeps its place.
// No badge until /api/config returns, and none if it fails (PM-6).
export function ModeBadge({ config }: { config: ClientConfig | null }) {
  if (!config || !SHOW_BADGE) return null;
  const lines = modeBadgeLines(config);
  return (
    <div data-testid="mode-badge" className="text-right text-caption text-ink-3">
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}
