// Feedback templates from spec 4.12. Keys: hinglish (Roman, shown), hinglishDeva (Hinglish TTS), hi, en.

import type { Wording } from "../businessTypes";

export type FeedbackForm = "hinglish" | "hinglishDeva" | "hi" | "en";

type Forms = Record<FeedbackForm, string>;

export const genericPraise: Forms = {
  hinglish: "Aapne call ki koshish ki",
  hinglishDeva: "आपने कॉल की कोशिश की",
  hi: "आपने कॉल की कोशिश की",
  en: "You took the call",
};

// Template A: a miss exists.
export const templateA: Forms = {
  hinglish:
    "{praise}, par {miss}. Aise boliye: '{line}' Aapka score {score} hai. {pass} Dobara karne ke liye 'Phir se' boliye, agle guest ke liye 'Agla'.",
  hinglishDeva:
    "{praise}, पर {miss}। ऐसे बोलिए: '{line}' आपका स्कोर {score} है। {pass} दोबारा करने के लिए 'फिर से' बोलिए, अगले गेस्ट के लिए 'अगला'।",
  hi: "{praise}, पर {miss}। ऐसे बोलिए: '{line}' आपका स्कोर {score} है। {pass} दोबारा करने के लिए 'फिर से' बोलिए, अगले मेहमान के लिए 'अगला'।",
  en: "{praise}, but {miss}. Try saying: '{line}' Your score is {score}. {pass} Say 'Phir se' to try again, or 'Agla' for the next guest.",
};

export const passSentence: Forms = {
  hinglish: "Aap pass ho gaye.",
  hinglishDeva: "आप पास हो गए।",
  hi: "आप पास हो गए।",
  en: "You passed.",
};

export const failSentence: Forms = {
  hinglish: "Pass ke liye 60 chahiye.",
  hinglishDeva: "पास के लिए 60 चाहिए।",
  hi: "पास के लिए 60 चाहिए।",
  en: "You need 60 to pass.",
};

// OQ-65: the miss (with the staff line quoted in {quote}) and the better line when a line was rude, dismissive or off the point.
export const attitudeMiss: Forms = {
  hinglish: "aapne '{quote}' bola, jo rude ya mudde se door lagta hai",
  hinglishDeva: "आपने '{quote}' बोला, जो रूड या मुद्दे से दूर लगता है",
  hi: "आपने '{quote}' कहा, जो रूखा या मुद्दे से हटकर लगता है",
  en: "you said '{quote}', which sounds rude, dismissive or off the point",
};
export const attitudeLine: Forms = {
  hinglish: "Maaf kijiye, main abhi aapki madad karta hoon.",
  hinglishDeva: "माफ़ कीजिए, मैं अभी आपकी मदद करता हूँ।",
  hi: "माफ़ कीजिए, मैं अभी आपकी मदद करता हूँ।",
  en: "I am sorry. Let me help you with this right now.",
};
// The first 10 words of a staff line, for quoting.
export function quoteOf(line: string): string {
  const w = line.trim().split(/\s+/);
  return w.length > 10 ? `${w.slice(0, 10).join(" ")}...` : w.join(" ");
}

// OQ-63: the miss and the line when every action was done but the guest's problem was not solved.
export const unresolvedMiss: Forms = {
  hinglish: "guest ki problem ka hal nahi nikla",
  hinglishDeva: "गेस्ट की प्रॉब्लम का हल नहीं निकला",
  hi: "मेहमान की समस्या का हल नहीं निकला",
  en: "the guest's problem was not solved",
};
export const unresolvedLine: Forms = {
  hinglish: "Aap bataiye, main ise theek karne ke liye kya kar sakta hoon?",
  hinglishDeva: "आप बताइए, मैं इसे ठीक करने के लिए क्या कर सकता हूँ?",
  hi: "आप बताइए, मैं इसे ठीक करने के लिए क्या कर सकता हूँ?",
  en: "Tell me what would make this right, and I will do it.",
};

// Template B: all actions done, no banned.
export const templateB: Forms = {
  hinglish:
    "Bahut badhiya! Aapne sab kuch kiya: {labels}. Aapka score {score} hai. Aap pass ho gaye. Dobara karne ke liye 'Phir se' boliye, agle guest ke liye 'Agla'.",
  hinglishDeva:
    "बहुत बढ़िया! आपने सब कुछ किया: {labels}। आपका स्कोर {score} है। आप पास हो गए। दोबारा करने के लिए 'फिर से' बोलिए, अगले गेस्ट के लिए 'अगला'।",
  hi: "बहुत बढ़िया! आपने सब कुछ किया: {labels}। आपका स्कोर {score} है। आप पास हो गए। दोबारा करने के लिए 'फिर से' बोलिए, अगले मेहमान के लिए 'अगला'।",
  en: "Very good! You did everything: {labels}. Your score is {score}. You passed. Say 'Phir se' to try again, or 'Agla' for the next guest.",
};

// WP-W (spec 5.1, OQ-37, AC-63): customer variants of templates A and B for every business type except Hotel.
export const customerTemplateA: Forms = {
  hinglish: templateA.hinglish.replace("agle guest ke liye", "agle customer ke liye"),
  hinglishDeva: templateA.hinglishDeva.replace("अगले गेस्ट के लिए", "अगले कस्टमर के लिए"),
  hi: templateA.hi.replace("अगले मेहमान के लिए", "अगले ग्राहक के लिए"),
  en: templateA.en.replace("for the next guest", "for the next customer"),
};

export const customerTemplateB: Forms = {
  hinglish: templateB.hinglish.replace("agle guest ke liye", "agle customer ke liye"),
  hinglishDeva: templateB.hinglishDeva.replace("अगले गेस्ट के लिए", "अगले कस्टमर के लिए"),
  hi: templateB.hi.replace("अगले मेहमान के लिए", "अगले ग्राहक के लिए"),
  en: templateB.en.replace("for the next guest", "for the next customer"),
};

// Template A or B for the wording of the business ("hotel" is the round-1 text).
export function templateAFor(wording: Wording): Forms {
  return wording === "customer" ? customerTemplateA : templateA;
}
export function templateBFor(wording: Wording): Forms {
  return wording === "customer" ? customerTemplateB : templateB;
}

// Template C: no counted staff turns.
export const templateC: Forms = {
  hinglish: "Is call mein aapki baat sunai nahi di. Phone mooh ke paas rakhiye aur 'Phir se' boliye.",
  hinglishDeva: "इस कॉल में आपकी बात सुनाई नहीं दी। फ़ोन मुँह के पास रखिए और 'फिर से' बोलिए।",
  hi: "इस कॉल में आपकी बात सुनाई नहीं दी। फ़ोन मुँह के पास रखिए और 'फिर से' बोलिए।",
  en: "We could not hear you in this call. Hold the phone closer and say 'Phir se' to try again.",
};

export const MAX_FEEDBACK_WORDS = 75;

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
