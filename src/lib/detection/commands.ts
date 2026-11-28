import { matchesAny, tokens } from "./normalize";

// Voice commands from spec 4.10, matched with the normalisation and matching of 4.8.

export type Command =
  | "start"
  | "end"
  | "retry"
  | "next"
  | "yes"
  | "keepAll"
  | "pickEasy"
  | "pickMedium"
  | "pickHard";

// Checked in this order, so retry wins over next when both match on S7.
export const COMMAND_KEYWORDS: { command: Command; roman: string[]; deva: string[] }[] = [
  {
    command: "start",
    roman: ["shuru karo", "shuru", "start", "start karo", "chalo shuru"],
    deva: ["शुरू करो", "शुरू", "स्टार्ट", "स्टार्ट करो"],
  },
  {
    command: "end",
    roman: ["call khatam", "call khatm", "call khatam karo", "khatam karo", "end call", "end the call"],
    deva: ["कॉल खत्म", "कॉल ख़त्म", "कॉल खत्म करो", "खत्म करो", "ख़त्म करो", "एंड कॉल"],
  },
  {
    command: "retry",
    roman: ["phir se", "fir se", "dobara", "retry", "again", "try again"],
    deva: ["फिर से", "दोबारा", "रिट्राई", "अगेन"],
  },
  {
    command: "next",
    roman: ["agla", "agli", "next", "aage"],
    deva: ["अगला", "अगली", "नेक्स्ट", "आगे"],
  },
  {
    command: "yes",
    roman: ["haan", "haa", "ha", "han", "yes", "ji haan", "sahi hai", "theek hai"],
    deva: ["हाँ", "हां", "हा", "जी हाँ", "सही है", "ठीक है", "यस"],
  },
  {
    command: "keepAll",
    roman: ["teeno rakho", "teeno", "sab rakho", "all three", "keep all"],
    deva: ["तीनों रखो", "तीनो रखो", "तीनों", "सब रखो", "ऑल थ्री"],
  },
  { command: "pickEasy", roman: ["easy", "aasaan", "asaan"], deva: ["ईज़ी", "आसान"] },
  { command: "pickMedium", roman: ["medium", "madhyam"], deva: ["मीडियम", "मध्यम"] },
  { command: "pickHard", roman: ["hard", "mushkil", "kathin"], deva: ["हार्ड", "मुश्किल", "कठिन"] },
];

// "yes" counts only for an utterance of 3 words or fewer (D-12); a longer one is a correction.
const YES_MAX_WORDS = 3;

export function matchCommand(text: string, allowed: Command[]): Command | null {
  const t = tokens(text);
  for (const c of COMMAND_KEYWORDS) {
    if (!allowed.includes(c.command)) continue;
    if (c.command === "yes" && t.length > YES_MAX_WORDS) continue;
    if (matchesAny(t, c.roman) || matchesAny(t, c.deva)) return c.command;
  }
  return null;
}
