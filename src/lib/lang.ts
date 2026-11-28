// UI language helpers (D-5). The language is stored in localStorage key `abhyaas.lang`, default Hinglish.
import { useSyncExternalStore } from "react";
import type { Lang } from "./types";

export const LANG_KEY = "abhyaas.lang";
export const DEFAULT_LANG: Lang = "hinglish";
export const LANGS: Lang[] = ["hi", "hinglish", "en"];

// Display language names are the same in every UI language (D-5).
export const LANG_NAMES: Record<Lang, string> = { hi: "हिन्दी", hinglish: "Hinglish", en: "English" };

const CHANGE_EVENT = "abhyaas-lang-change";

export function isLang(value: unknown): value is Lang {
  return value === "hi" || value === "hinglish" || value === "en";
}

function readStored(): Lang | null {
  try {
    const stored = window.localStorage.getItem(LANG_KEY);
    return isLang(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function getLang(): Lang {
  // `current` keeps a choice made while localStorage is blocked.
  return readStored() ?? current ?? DEFAULT_LANG;
}

export function setLang(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Storage blocked: the choice still applies to this page view.
  }
  current = lang;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

let current: Lang | null = null;

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// The stored UI language; Hinglish on the server and before hydration.
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => DEFAULT_LANG);
}
