import "server-only";
import type { LlmProvider, SttProvider, TtsProvider, TtsRole } from "../types";
import { otpMode, signInOn, vapidKeys, type OtpMode } from "./env";
import { log } from "./log";
import { createAnthropicLlm } from "./providers/llm/anthropic";
import { createOpenAiLlm } from "./providers/llm/openai";
import { createElevenLabsStt, ELEVENLABS_STT_DEFAULT_MODEL } from "./providers/stt/elevenlabs";
import { createOpenAiStt, OPENAI_STT_DEFAULT_MODEL } from "./providers/stt/openai";
import { createSarvamStt, SARVAM_STT_DEFAULT_MODEL } from "./providers/stt/sarvam";
import { createWisprStt } from "./providers/stt/wispr";
import { createElevenLabsTts, ELEVENLABS_TTS_DEFAULT_MODEL } from "./providers/tts/elevenlabs";
import { parseRoleMap, SARVAM_DEFAULT_SPEAKERS } from "./providers/tts/roles";
import { createSarvamTts, SARVAM_TTS_DEFAULT_MODEL } from "./providers/tts/sarvam";

// Provider and storage resolution from env (spec 2.7, 2.8, 2.9; architecture AD-9, AA-6).
// This is the only module that reads key variables. Keys never leave this module.

type SttName = "wispr" | "sarvam" | "elevenlabs" | "openai";
type TtsName = "sarvam" | "elevenlabs";
type LlmName = "openai" | "anthropic";

export type ProviderStatus<P extends string, R extends string> = {
  provider: P;
  requested: R;
  active: boolean;
  reason: string | null;
};

export type AppConfig = {
  mode: "demo" | "keyed";
  stt: ProviderStatus<"browser" | SttName, "browser" | SttName>;
  tts: ProviderStatus<"browser" | TtsName, "browser" | TtsName>;
  llm: ProviderStatus<"none" | LlmName, "none" | LlmName> & { model: string | null };
  storage: "file" | "vercel-blob";
  auth: { otpMode: OtpMode; signIn: boolean }; // Round 2 (architecture R2-8.2)
  push: { enabled: boolean; publicKey: string | null };
  features: {
    ownerFlow: boolean;
    llmGuest: boolean;
    llmScoring: boolean;
    premiumStt: boolean;
    premiumTts: boolean;
    customerLanguages: boolean; // Sarvam STT, Sarvam TTS and the LLM all active (spec 5.9)
  };
};

const KEY_VAR: Record<SttName | TtsName | LlmName, string> = {
  wispr: "WISPR_API_KEY",
  sarvam: "SARVAM_API_KEY",
  elevenlabs: "ELEVENLABS_API_KEY",
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
};

const loggedInvalid = new Set<string>();

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

function hasKey(provider: SttName | TtsName | LlmName): boolean {
  return env(KEY_VAR[provider]) !== "";
}

// Unset or empty uses the default. An unknown value uses the default and is logged once.
function pick<T extends string>(variable: string, allowed: readonly T[], fallback: T): T {
  const value = env(variable);
  if (value === "") return fallback;
  if ((allowed as readonly string[]).includes(value)) return value as T;
  if (!loggedInvalid.has(variable)) {
    loggedInvalid.add(variable);
    log("warn", "config_invalid_value", { variable, value });
  }
  return fallback;
}

export function getConfig(): AppConfig {
  const sttRequested = pick("STT_PROVIDER", ["browser", "wispr", "sarvam", "elevenlabs", "openai"] as const, "browser");
  const ttsRequested = pick("TTS_PROVIDER", ["browser", "sarvam", "elevenlabs"] as const, "browser");
  const llmRequested = pick("LLM_PROVIDER", ["none", "openai", "anthropic"] as const, "none");
  const storage = pick("STORAGE", ["file", "vercel-blob"] as const, "file");

  const sttActive = sttRequested !== "browser" && hasKey(sttRequested);
  const stt: AppConfig["stt"] = {
    provider: sttActive ? sttRequested : "browser",
    requested: sttRequested,
    active: sttActive,
    reason: sttRequested !== "browser" && !sttActive ? "key not set" : null,
  };

  const ttsActive = ttsRequested !== "browser" && hasKey(ttsRequested);
  const tts: AppConfig["tts"] = {
    provider: ttsActive ? ttsRequested : "browser",
    requested: ttsRequested,
    active: ttsActive,
    reason: ttsRequested !== "browser" && !ttsActive ? "key not set" : null,
  };

  const model = env("LLM_MODEL");
  let llmReason: string | null = null;
  if (llmRequested === "none" || !hasKey(llmRequested)) llmReason = "key not set";
  else if (model === "") llmReason = "LLM_MODEL not set";
  const llmActive = llmReason === null;
  const llm: AppConfig["llm"] = {
    provider: llmActive ? llmRequested : "none",
    requested: llmRequested,
    model: llmActive ? model : null,
    active: llmActive,
    reason: llmReason,
  };

  const vapid = vapidKeys();

  return {
    mode: sttActive || ttsActive || llmActive ? "keyed" : "demo",
    stt,
    tts,
    llm,
    storage,
    auth: { otpMode: otpMode(), signIn: signInOn() },
    push: { enabled: vapid !== null, publicKey: vapid ? vapid.publicKey : null },
    features: {
      ownerFlow: llmActive,
      llmGuest: llmActive,
      llmScoring: llmActive,
      premiumStt: sttActive,
      premiumTts: ttsActive,
      customerLanguages: sttActive && stt.provider === "sarvam" && ttsActive && tts.provider === "sarvam" && llmActive,
    },
  };
}

// The active LLM adapter (spec 2.6, 2.7), or null when the LLM is inactive. The key is read here only.
export function getLlmProvider(): LlmProvider | null {
  const { llm } = getConfig();
  if (!llm.active || llm.model === null) return null;
  if (llm.provider === "openai") return createOpenAiLlm({ apiKey: env(KEY_VAR.openai), model: llm.model });
  if (llm.provider === "anthropic") return createAnthropicLlm({ apiKey: env(KEY_VAR.anthropic), model: llm.model });
  return null;
}

// The active STT adapter (spec 2.6, 2.7, 2.8), or null when premium STT is inactive. STT_MODEL overrides the
// adapter default. Wispr is a stand-in that fails at once (PM-19).
export function getSttProvider(): SttProvider | null {
  const { stt } = getConfig();
  if (!stt.active || stt.provider === "browser") return null;
  const model = env("STT_MODEL");
  if (stt.provider === "wispr") return createWisprStt();
  if (stt.provider === "sarvam") return createSarvamStt({ apiKey: env(KEY_VAR.sarvam), model: model || SARVAM_STT_DEFAULT_MODEL });
  if (stt.provider === "elevenlabs")
    return createElevenLabsStt({ apiKey: env(KEY_VAR.elevenlabs), model: model || ELEVENLABS_STT_DEFAULT_MODEL });
  return createOpenAiStt({ apiKey: env(KEY_VAR.openai), model: model || OPENAI_STT_DEFAULT_MODEL });
}

// The active TTS adapter (spec 2.6, 2.7, 2.8), or null when premium TTS is inactive. TTS_MODEL overrides the
// adapter default. SARVAM_TTS_SPEAKERS entries replace the default speaker of their role only.
export function getTtsProvider(): TtsProvider | null {
  const { tts } = getConfig();
  if (!tts.active || tts.provider === "browser") return null;
  const model = env("TTS_MODEL");
  if (tts.provider === "sarvam") {
    const speakers = { ...parseRoleMap(SARVAM_DEFAULT_SPEAKERS), ...parseRoleMap(env("SARVAM_TTS_SPEAKERS")) } as Record<TtsRole, string>;
    return createSarvamTts({ apiKey: env(KEY_VAR.sarvam), model: model || SARVAM_TTS_DEFAULT_MODEL, speakers });
  }
  return createElevenLabsTts({
    apiKey: env(KEY_VAR.elevenlabs),
    model: model || ELEVENLABS_TTS_DEFAULT_MODEL,
    voiceIds: parseRoleMap(env("ELEVENLABS_VOICE_IDS")),
  });
}
