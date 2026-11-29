import type { Db, Persona, Situation } from "../types";
import {
  apologiseKeywords,
  exactTimeKeywords,
  keepLuggageKeywords,
  offerTeaKeywords,
  pataNahiKeywords,
} from "./keywords";
import { emmaScript, guptaScript, sharmaScript } from "./scripts";
import { extraSituations } from "./extraSituations";

// Seed database, exactly as in spec 2.5, 3.5 (briefing), 4.7 and 4.9.
// Persona descriptions: hinglishDeva equals hi (spec 2.5). Persona opening equals script opening.

const personas: Persona[] = [
  {
    id: "p-emma",
    name: "Emma",
    description: {
      hi: "यूके से पर्यटक, सिर्फ़ अंग्रेज़ी",
      hinglish: "UK se tourist, sirf English",
      hinglishDeva: "यूके से पर्यटक, सिर्फ़ अंग्रेज़ी",
      en: "Tourist from the UK, English only",
    },
    difficulty: "easy",
    language: "en",
    englishOnly: true,
    gender: "female",
    pushbacks: 1,
    interruptAfterSec: null,
    voice: { pitch: 1.1, rate: 1.0, prefer: "en-GB" },
    opening: emmaScript.opening,
    script: emmaScript,
  },
  {
    id: "p-gupta",
    name: "Mrs. Gupta",
    description: {
      hi: "थके हुए बच्चों के साथ",
      hinglish: "Thake hue bachchon ke saath",
      hinglishDeva: "थके हुए बच्चों के साथ",
      en: "Travelling with tired kids",
    },
    difficulty: "medium",
    language: "hi",
    englishOnly: false,
    gender: "female",
    pushbacks: 2,
    interruptAfterSec: null,
    voice: { pitch: 1.3, rate: 0.95, prefer: "hi-IN" },
    opening: guptaScript.opening,
    script: guptaScript,
  },
  {
    id: "p-sharma",
    name: "Mr. Sharma",
    description: {
      hi: "जल्दी में बिज़नेस यात्री",
      hinglish: "Jaldi mein business traveller",
      hinglishDeva: "जल्दी में बिज़नेस यात्री",
      en: "Impatient business traveller",
    },
    difficulty: "hard",
    language: "hinglish",
    englishOnly: false,
    gender: "male",
    pushbacks: 3,
    interruptAfterSec: 20,
    voice: { pitch: 0.7, rate: 1.1, prefer: "hi-IN" },
    opening: sharmaScript.opening,
    script: sharmaScript,
  },
];

const earlyCheckin: Situation = {
  id: "sit-early-checkin",
  source: "seed",
  title: {
    hi: "जल्दी चेक-इन, कमरा तैयार नहीं",
    hinglish: "Early check-in, room ready nahi",
    hinglishDeva: "अर्ली चेक-इन, रूम रेडी नहीं",
    en: "Early check-in, room not ready",
  },
  facts: [
    {
      hi: "कमरा दोपहर 2 बजे तैयार होगा।",
      hinglish: "Room dopahar 2 baje ready hoga.",
      hinglishDeva: "रूम दोपहर दो बजे रेडी होगा।",
      en: "The room will be ready at 2 pm.",
    },
    {
      hi: "मेहमान अभी पहुँचे हैं और कमरा अभी चाहते हैं।",
      hinglish: "Guest abhi pahunche hain aur abhi room chahte hain.",
      hinglishDeva: "गेस्ट अभी पहुँचे हैं और अभी रूम चाहते हैं।",
      en: "The guest has just arrived and wants the room now.",
    },
  ],
  briefing: {
    hi: "मेहमान जल्दी चेक-इन चाहते हैं। कमरा दो बजे तैयार होगा। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Guest early check-in chahte hain. Room 2 baje ready hoga. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "गेस्ट अर्ली चेक-इन चाहते हैं। रूम दो बजे रेडी होगा। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The guest wants an early check-in. The room will be ready at 2 pm. When you are ready, say 'shuru karo'.",
  },
  actions: [
    {
      id: "apologise",
      label: { hi: "माफ़ी माँगना", hinglish: "Sorry bolna", hinglishDeva: "सॉरी बोलना", en: "Apologise" },
      keywords: apologiseKeywords,
      praise: { hi: "माफ़ी अच्छे से माँगी", hinglish: "Sorry achha bola", hinglishDeva: "सॉरी अच्छा बोला", en: "You apologised well" },
      miss: { hi: "माफ़ी नहीं माँगी", hinglish: "sorry nahi bola", hinglishDeva: "सॉरी नहीं बोला", en: "you did not apologise" },
      suggestedLine: {
        hi: "माफ़ कीजिए, कमरा अभी तैयार नहीं है।",
        hinglish: "Sorry sir, room abhi ready nahi hai.",
        hinglishDeva: "सॉरी सर, रूम अभी रेडी नहीं है।",
        en: "I am sorry, your room is not ready yet.",
      },
    },
    {
      id: "offer_tea",
      label: { hi: "चाय पूछना", hinglish: "Chai offer karna", hinglishDeva: "चाय ऑफ़र करना", en: "Offer tea" },
      keywords: offerTeaKeywords,
      praise: {
        hi: "चाय पूछना अच्छा था",
        hinglish: "Chai offer karna achha tha",
        hinglishDeva: "चाय ऑफ़र करना अच्छा था",
        en: "Offering tea was good",
      },
      miss: { hi: "चाय नहीं पूछी", hinglish: "chai offer nahi ki", hinglishDeva: "चाय ऑफ़र नहीं की", en: "you did not offer tea" },
      suggestedLine: {
        hi: "तब तक आप लॉबी में चाय लीजिए।",
        hinglish: "Sir, tab tak lobby mein chai lijiye.",
        hinglishDeva: "सर, तब तक लॉबी में चाय लीजिए।",
        en: "Please have some tea in the lobby while you wait.",
      },
    },
    {
      id: "keep_luggage",
      label: { hi: "सामान रखना", hinglish: "Saamaan rakhna", hinglishDeva: "सामान रखना", en: "Keep the luggage" },
      keywords: keepLuggageKeywords,
      praise: {
        hi: "सामान रखने की बात अच्छी थी",
        hinglish: "Saamaan rakhne ki baat achhi thi",
        hinglishDeva: "सामान रखने की बात अच्छी थी",
        en: "Offering to keep the luggage was good",
      },
      miss: {
        hi: "सामान रखने को नहीं कहा",
        hinglish: "saamaan rakhne ko nahi kaha",
        hinglishDeva: "सामान रखने को नहीं कहा",
        en: "you did not offer to keep the luggage",
      },
      suggestedLine: {
        hi: "आपका सामान हम यहाँ रख लेते हैं।",
        hinglish: "Sir, aapka saamaan hum yahan rakh lete hain.",
        hinglishDeva: "सर, आपका सामान हम यहाँ रख लेते हैं।",
        en: "We can keep your luggage here for you.",
      },
    },
    {
      id: "exact_time",
      label: { hi: "सही समय बताना", hinglish: "Exact time batana", hinglishDeva: "एग्ज़ैक्ट टाइम बताना", en: "Give the exact time" },
      keywords: exactTimeKeywords,
      praise: {
        hi: "सही समय अच्छे से बताया",
        hinglish: "Exact time achha bataya",
        hinglishDeva: "एग्ज़ैक्ट टाइम अच्छा बताया",
        en: "You gave the exact time clearly",
      },
      miss: { hi: "समय नहीं बताया", hinglish: "time nahi bataya", hinglishDeva: "टाइम नहीं बताया", en: "you did not give the exact time" },
      suggestedLine: {
        hi: "कमरा दो बजे तक तैयार हो जाएगा, तब तक चाय लीजिए।",
        hinglish: "Sir, room 2 baje tak ready ho jayega, tab tak chai lijiye.",
        hinglishDeva: "सर, रूम दो बजे तक रेडी हो जाएगा, तब तक चाय लीजिए।",
        en: "Your room will be ready by 2 pm. Please have some tea until then.",
      },
    },
  ],
  banned: [
    {
      id: "pata_nahi",
      phrase: { roman: "pata nahi", deva: "पता नहीं" },
      keywords: pataNahiKeywords,
      miss: {
        hi: "'पता नहीं' बोला, इससे मेहमान और नाराज़ होते हैं",
        hinglish: "'pata nahi' bola, isse guest aur naraz hota hai",
        hinglishDeva: "'पता नहीं' बोला, इससे गेस्ट और नाराज़ होता है",
        en: "you said 'pata nahi' or 'I don't know', which makes guests angrier",
      },
      suggestedLine: {
        hi: "मैं अभी पता करके बताता हूँ।",
        hinglish: "Sir, main abhi pata karke batata hoon.",
        hinglishDeva: "सर, मैं अभी पता करके बताता हूँ।",
        en: "Let me check that for you right away.",
      },
    },
  ],
  personas,
  createdAt: "2026-11-28T00:00:00.000Z",
};

export const seedDb: Db = {
  version: 1,
  hotel: { id: "hotel-kesar", name: "Hotel Kesar", city: "Jaipur" },
  staff: [
    { id: "staff-ravi", name: "Ravi" },
    { id: "staff-pooja", name: "Pooja" },
  ],
  situations: [earlyCheckin, ...extraSituations],
  attempts: [],
};

// A fresh deep copy, so callers never change the module constant.
export function createSeedDb(): Db {
  return structuredClone(seedDb);
}
