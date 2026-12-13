import type { Turn } from "../types";
import { matchesAny, tokens } from "./normalize";

// Spec OQ-65: rude, dismissive or refusing lines, checked on every counted staff turn for every business type
// (Roman and Devanagari). This is the keyword stand-in for the LLM attitude check. Off-topic chat is judged by the
// LLM only: keywords cannot tell it from a normal line.

const RUDE_ROMAN = [
  "mera kaam nahi hai", "mera kaam nahi", "yeh mera kaam nahi", "ye mera kaam nahi", "mera kya lena", "mujhe kya", "mere ko kya",
  "mujhe nahi pata", "mere se nahi hoga", "main kuch nahi kar sakta", "main kuch nahi kar sakti", "kuch nahi ho sakta",
  "chup raho", "chup kar", "chup ho jao", "bakwas", "dimag mat khao", "pareshan mat karo", "tang mat karo", "pareshaan mat karo",
  "jao yahan se", "bahar niklo", "apna kaam karo", "calm down", "shut up", "go away", "not my job", "not my problem",
  "i do not care", "i dont care", "i don t care", "whatever", "stop shouting", "stop complaining", "deal with it",
];
const RUDE_DEVA = [
  "मेरा काम नहीं है", "मेरा काम नहीं", "यह मेरा काम नहीं", "ये मेरा काम नहीं", "मेरा क्या लेना", "मुझे क्या", "मेरे को क्या",
  "मुझे नहीं पता", "मेरे से नहीं होगा", "मैं कुछ नहीं कर सकता", "मैं कुछ नहीं कर सकती", "कुछ नहीं हो सकता",
  "चुप रहो", "चुप कर", "चुप हो जाओ", "बकवास", "दिमाग मत खाओ", "परेशान मत करो", "तंग मत करो",
  "जाओ यहाँ से", "बाहर निकलो", "अपना काम करो", "शट अप", "कैल्म डाउन",
];
// "wait karo" is rude when curt; "please wait karo" and the like are polite.
const CURT_ROMAN = ["wait karo", "intezaar karo", "intezar karo"];
const CURT_DEVA = ["वेट करो", "इंतज़ार करो", "इंतजार करो"];
const POLITE = ["please", "plz", "kripya", "kripaya", "meherbani", "krupya", "कृपया", "प्लीज़", "प्लीज", "मेहरबानी"];

export function isRude(text: string): boolean {
  const t = tokens(text);
  if (matchesAny(t, RUDE_ROMAN) || matchesAny(t, RUDE_DEVA)) return true;
  if (matchesAny(t, CURT_ROMAN) || matchesAny(t, CURT_DEVA)) return !matchesAny(t, POLITE);
  return false;
}

// The counted staff turns whose text is rude, in call order.
export function detectRude(counted: Turn[]): { turnId: string; line: string; reason: string }[] {
  return counted.filter((t) => isRude(t.text)).map((t) => ({ turnId: t.id, line: t.text, reason: "rude" }));
}
