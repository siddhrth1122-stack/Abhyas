import type { Action, Difficulty, KeywordSet, Lang, Line, Persona, Script, Situation, Text3 } from "../../types";
import { apologiseKeywords } from "../keywords";

// Gym & fitness starter pack (spec 5.1), written to the detail of spec-clarifications 11.3 (hotel model).
// Order as spec 5.1, scripted one first. "Customer" wording for a non-Hotel type (spec OQ-37, AC-63).
// The scripted situation has the full round-1 script set (R1 4.6, 4.7); the other five have script null (LLM).

const CREATED_AT = "2026-12-09T00:00:00.000Z";

// Seed action `apologise` (R1 4.9), as in 11.3: only suggestedLine differs per situation.
function apologise(suggestedLine: Text3): Action {
  return {
    id: "apologise",
    label: { hi: "माफ़ी माँगना", hinglish: "Sorry bolna", hinglishDeva: "सॉरी बोलना", en: "Apologise" },
    keywords: apologiseKeywords,
    praise: { hi: "माफ़ी अच्छे से माँगी", hinglish: "Sorry achha bola", hinglishDeva: "सॉरी अच्छा बोला", en: "You apologised well" },
    miss: { hi: "माफ़ी नहीं माँगी", hinglish: "sorry nahi bola", hinglishDeva: "सॉरी नहीं बोला", en: "you did not apologise" },
    suggestedLine,
  };
}

// Persona rules of 11.3: pushbacks and interruptAfterSec by difficulty, voice from the R1 4.2 "generated persona" rows,
// description hinglishDeva equals hi. A scripted persona's opening equals its script opening.
function persona(
  id: string,
  name: string,
  difficulty: Difficulty,
  language: Lang,
  gender: "male" | "female",
  description: { hi: string; hinglish: string; en: string },
  opening: Line,
  script: Script | null = null,
): Persona {
  const englishOnly = language === "en";
  return {
    id,
    name,
    description: { hi: description.hi, hinglish: description.hinglish, hinglishDeva: description.hi, en: description.en },
    difficulty,
    language,
    englishOnly,
    gender,
    pushbacks: difficulty === "easy" ? 1 : difficulty === "medium" ? 2 : 3,
    interruptAfterSec: difficulty === "hard" ? 20 : null,
    voice:
      gender === "male"
        ? { pitch: 0.75, rate: 1.05, prefer: englishOnly ? "en-GB" : "hi-IN" }
        : { pitch: 1.3, rate: 0.95, prefer: englishOnly ? "en-GB" : "hi-IN" },
    opening: script ? script.opening : opening,
    script,
  };
}

// --- Keyword lists (R1 4.8, 4.9 rules: lower case, whole normalised tokens, nukta variants listed once) ---

export const gymRefundAmountKeywords: KeywordSet = {
  roman: [
    "9000", "9 000", "9 hazaar", "9 hazar", "nau hazaar", "nau hazar", "nine thousand", "bache hue mahine",
    "baaki mahine", "baki mahine", "unused months", "remaining months",
  ],
  deva: ["9 हजार", "नौ हजार", "बचे हुए महीने", "बचे हुए महीनों", "बाकी महीने", "बाकी महीनों"],
};

export const gymCancelFormKeywords: KeywordSet = {
  roman: ["form", "cancellation form", "application", "likh kar", "likhkar", "written request"],
  deva: ["फॉर्म", "फार्म", "एप्लीकेशन", "एप्लिकेशन", "लिखकर", "लिख कर"],
};

export const gymRefundDaysKeywords: KeywordSet = {
  roman: [
    "7 din", "saat din", "7 days", "seven days", "7 working", "seven working", "working days", "working din",
    "ek hafte", "ek hafta", "one week", "a week",
  ],
  deva: ["7 दिन", "7 दिनों", "सात दिन", "सात दिनों", "वर्किंग दिन", "वर्किंग डेज", "कामकाजी दिन", "कामकाजी दिनों", "एक हफ्ते", "एक हफ्ता"],
};

export const gymRefundNahiKeywords: KeywordSet = {
  roman: [
    "refund nahi milega", "refund nahin milega", "refund nahi milta", "refund nahi hoga", "refund nahi hota",
    "paise wapas nahi", "paise vapas nahi", "paisa wapas nahi", "paisa vapas nahi", "no refunds", "cannot refund",
    "can t refund", "not refundable", "refund is not possible",
  ],
  deva: ["रिफंड नहीं मिलेगा", "रिफंड नहीं मिलता", "रिफंड नहीं होगा", "रिफंड नहीं होता", "पैसे वापस नहीं", "पैसा वापस नहीं"],
};

export const gymRepairTimeKeywords: KeywordSet = {
  roman: [
    "kal", "kal subah", "tomorrow", "11 baje", "gyarah baje", "11 am", "11 a m", "eleven am", "repair", "mechanic",
    "technician",
  ],
  deva: ["कल", "टुमारो", "11 बजे", "ग्यारह बजे", "रिपेयर", "मैकेनिक", "टेक्नीशियन"],
};

export const gymOtherMachineKeywords: KeywordSet = {
  roman: [
    "treadmill 1", "treadmill 2", "treadmill number 1", "treadmill number 2", "doosra treadmill", "dusra treadmill",
    "doosri machine", "dusri machine", "cycle", "cycling", "another treadmill", "other treadmill", "another machine",
    "other machine", "bike",
  ],
  deva: ["दूसरा ट्रेडमिल", "दूसरी मशीन", "साइकिल", "सायकल", "ट्रेडमिल 1", "ट्रेडमिल 2", "ट्रेडमिल एक", "बाइक"],
};

export const gymTrainerHelpKeywords: KeywordSet = {
  roman: [
    "trainer", "workout badal", "plan badal", "workout change", "plan change", "exercise badal", "change your workout",
    "different exercise",
  ],
  deva: ["ट्रेनर", "वर्कआउट बदल", "प्लान बदल", "एक्सरसाइज बदल", "कसरत बदल"],
};

export const gymHotaRehtaHaiKeywords: KeywordSet = {
  roman: [
    "hota rehta hai", "hota rahta hai", "hoti rehti hai", "hoti rahti hai", "kharab hoti rehti", "kharab hota rehta",
    "it happens", "these things happen",
  ],
  deva: ["होता रहता है", "होती रहती है", "खराब होती रहती", "खराब होता रहता"],
};

export const gymBookSlotKeywords: KeywordSet = {
  roman: ["slot", "book", "booking", "saadhe saat", "sadhe saat", "7 30", "seven thirty", "half past seven"],
  deva: ["स्लॉट", "बुक", "बुकिंग", "साढे सात", "7 30"],
};

export const gymQuietHoursKeywords: KeywordSet = {
  roman: [
    "2 se 5", "do se paanch", "do se panch", "dopahar", "afternoon", "9 baje ke baad", "nau baje ke baad", "after 9",
    "after nine", "2 to 5", "two to five", "kam bheed", "less crowded", "quiet",
  ],
  deva: ["2 से 5", "दो से पांच", "दोपहर", "9 बजे के बाद", "नौ बजे के बाद", "कम भीड"],
};

export const gymSabkoWaitKeywords: KeywordSet = {
  roman: [
    "sabko wait karna", "sab ko wait karna", "sab wait karte", "sabko intezaar", "sabko intezar", "everyone has to wait",
    "everybody has to wait", "everyone waits",
  ],
  deva: ["सबको वेट करना", "सब वेट करते", "सबको इंतजार"],
};

export const gymFreezeLimitKeywords: KeywordSet = {
  roman: ["2 mahine", "do mahine", "2 months", "two months", "60 din", "60 days", "sixty days"],
  deva: ["2 महीने", "दो महीने", "60 दिन", "साठ दिन"],
};

export const gymFreezeFormKeywords: KeywordSet = {
  roman: ["form", "freeze form", "application", "likh kar", "likhkar", "written request"],
  deva: ["फॉर्म", "फार्म", "एप्लीकेशन", "एप्लिकेशन", "लिखकर", "लिख कर"],
};

export const gymExtendDateKeywords: KeywordSet = {
  roman: [
    "aage badh", "aage badha", "aage badhegi", "aage badhega", "extend", "extended", "end date", "expiry", "validity",
    "badh jayegi", "badh jayega", "jud jayenge", "jod denge", "jod dete",
  ],
  deva: ["आगे बढ", "आगे बढेगी", "आगे बढेगा", "एक्सटेंड", "एंड डेट", "वैलिडिटी", "बढ जाएगी", "बढ जाएगा", "जुड जाएंगे", "जोड देंगे", "जोड देते"],
};

export const gymRuleTohRuleKeywords: KeywordSet = {
  roman: [
    "rule toh rule hai", "rule to rule hai", "rule is rule", "rules are rules", "niyam toh niyam hai", "niyam to niyam hai",
  ],
  deva: ["रूल तो रूल है", "नियम तो नियम है"],
};

export const gymOtherTrainerKeywords: KeywordSet = {
  roman: [
    "sunil", "doosra trainer", "dusra trainer", "doosre trainer", "dusre trainer", "another trainer", "other trainer",
    "different trainer",
  ],
  deva: ["सुनील", "दूसरा ट्रेनर", "दूसरे ट्रेनर"],
};

export const gymSessionBackKeywords: KeywordSet = {
  roman: [
    "session add", "session jod", "session wapas", "session vapas", "extra session", "free session", "add the session",
    "session back", "add kar", "jod denge", "jod dete",
  ],
  deva: ["सेशन ऐड", "सेशन जोड", "सेशन वापस", "एक्स्ट्रा सेशन", "फ्री सेशन", "ऐड कर", "जोड देंगे", "जोड देते"],
};

export const gymTrainerKiGaltiKeywords: KeywordSet = {
  roman: ["trainer ki galti", "unki galti", "uski galti", "trainer s fault", "his fault", "her fault"],
  deva: ["ट्रेनर की गलती", "उनकी गलती", "उसकी गलती"],
};

export const gymNoPressureKeywords: KeywordSet = {
  roman: [
    "zabardasti nahi", "koi zabardasti", "no pressure", "zaroori nahi", "zaruri nahi", "jaruri nahi", "not compulsory",
    "not necessary", "your choice", "aapki marzi", "aapki marji", "aapki choice", "mana kar sakte", "say no",
  ],
  deva: ["जबरदस्ती नहीं", "कोई जबरदस्ती", "जरूरी नहीं", "आपकी मर्जी", "आपकी चॉइस", "मना कर सकते", "मना कर सकती"],
};

export const gymTellManagerKeywords: KeywordSet = {
  roman: ["manager", "owner", "head trainer", "senior trainer"],
  deva: ["मैनेजर", "ओनर", "हेड ट्रेनर", "सीनियर ट्रेनर", "प्रबंधक"],
};

export const gymUnkaKaamHaiKeywords: KeywordSet = {
  roman: [
    "unka kaam hai", "unka kam hai", "unki job hai", "it s their job", "that s their job", "sales karni padti",
    "target hota hai",
  ],
  deva: ["उनका काम है", "उनकी जॉब है", "सेल्स करनी पडती", "टारगेट होता है"],
};

// --- Scripts for the scripted situation (R1 4.6, 4.7 shape; every line under 25 words) ---

export const thomasScript: Script = {
  opening: { roman: "Hi, I'm Anita Thomas. I'm moving to Pune next week, so I'd like to cancel my membership, please.", deva: null },
  pushbacks: [{ roman: "Oh, okay. I paid for the whole year, though. How much will I get back?", deva: null }],
  escalations: [
    { roman: "No refund? Hmm, that doesn't sound fair at all.", deva: null },
    { roman: "Honestly, I expected better. I might mention this in my review.", deva: null },
  ],
  insist: { roman: "Sorry, I'm not sure I follow. What happens to my money?", deva: null },
  acceptance: { roman: "Lovely, that works for me. Thank you so much for your help.", deva: null },
  unhappyClose: { roman: "Never mind. I'll sort this out with the owner myself.", deva: null },
  silenceNudge: { roman: "Hello? Are you still there?", deva: null },
  unclear: { roman: "Sorry, I didn't quite catch that. Could you say it again?", deva: null },
  interrupt: null,
};

export const pandeyScript: Script = {
  opening: {
    roman: "Namaste, main Pandey. Hum bete ke paas Delhi ja rahe hain. Membership band karke paise wapas mil jayenge?",
    deva: "नमस्ते, मैं पांडे। हम बेटे के पास दिल्ली जा रहे हैं। मेंबरशिप बंद करके पैसे वापस मिल जाएँगे?",
  },
  pushbacks: [
    {
      roman: "Kitne paise wapas milenge? Humne poore saal ke baarah hazaar diye the.",
      deva: "कितने पैसे वापस मिलेंगे? हमने पूरे साल के बारह हज़ार दिए थे।",
    },
    {
      roman: "Achha, aur iske liye karna kya hoga? Paise kitne din mein aayenge?",
      deva: "अच्छा, और इसके लिए करना क्या होगा? पैसे कितने दिन में आएँगे?",
    },
  ],
  escalations: [
    {
      roman: "Refund nahi milega? Aise kaise? Humne poore paise pehle diye the.",
      deva: "रिफ़ंड नहीं मिलेगा? ऐसे कैसे? हमने पूरे पैसे पहले दिए थे।",
    },
    {
      roman: "Yeh theek nahi hai. Main sabko bataungi ki yahan paise doob jaate hain.",
      deva: "ये ठीक नहीं है। मैं सबको बताऊँगी कि यहाँ पैसे डूब जाते हैं।",
    },
  ],
  insist: { roman: "Bhaiya, saaf saaf bataiye, hamare paison ka kya hoga?", deva: "भैया, साफ़ साफ़ बताइए, हमारे पैसों का क्या होगा?" },
  acceptance: {
    roman: "Achha, theek hai. Form de dijiye, main abhi bhar deti hoon. Dhanyavaad.",
    deva: "अच्छा, ठीक है। फ़ॉर्म दे दीजिए, मैं अभी भर देती हूँ। धन्यवाद।",
  },
  unhappyClose: { roman: "Rehne dijiye. Main apne bete se baat karke aaungi.", deva: "रहने दीजिए। मैं अपने बेटे से बात करके आऊँगी।" },
  silenceNudge: { roman: "Hello? Aap sun rahe hain?", deva: "हैलो? आप सुन रहे हैं?" },
  unclear: {
    roman: "Maaf kijiye, aawaz saaf nahi aayi. Phir se boliye?",
    deva: "माफ़ कीजिए, आवाज़ साफ़ नहीं आई। फिर से बोलिए?",
  },
  interrupt: null,
};

export const sinhaScript: Script = {
  opening: {
    roman: "Main Sinha. Mera transfer doosre shehar ho gaya hai. Membership cancel karo, mujhe poore paise wapas chahiye.",
    deva: "मैं सिन्हा। मेरा ट्रांसफ़र दूसरे शहर हो गया है। मेंबरशिप कैंसल करो, मुझे पूरे पैसे वापस चाहिए।",
  },
  pushbacks: [
    {
      roman: "Itna hi? Maine baarah hazaar diye the, sirf do mahine aaya hoon. Exact kitna milega?",
      deva: "इतना ही? मैंने बारह हज़ार दिए थे, सिर्फ़ दो महीने आया हूँ। एग्ज़ैक्ट कितना मिलेगा?",
    },
    {
      roman: "Theek hai, par process kya hai? Main baar baar chakkar nahi lagaunga.",
      deva: "ठीक है, पर प्रोसेस क्या है? मैं बार बार चक्कर नहीं लगाऊँगा।",
    },
    {
      roman: "Aur paise kab tak aayenge? Mujhe date chahiye, bahana nahi.",
      deva: "और पैसे कब तक आएँगे? मुझे डेट चाहिए, बहाना नहीं।",
    },
  ],
  escalations: [
    {
      roman: "Refund nahi milega matlab? Yeh loot hai, main review likh dunga.",
      deva: "रिफ़ंड नहीं मिलेगा मतलब? ये लूट है, मैं रिव्यू लिख दूँगा।",
    },
    { roman: "Yeh kaisa jawab hai? Manager ko bulao, abhi.", deva: "ये कैसा जवाब है? मैनेजर को बुलाओ, अभी।" },
  ],
  insist: {
    roman: "Aap baat ghuma rahe ho. Seedha batao, mere paison ka kya hoga?",
    deva: "आप बात घुमा रहे हो। सीधा बताओ, मेरे पैसों का क्या होगा?",
  },
  acceptance: {
    roman: "Theek hai, form do, main abhi bhar deta hoon. Jaldi kijiye. Thank you.",
    deva: "ठीक है, फ़ॉर्म दो, मैं अभी भर देता हूँ। जल्दी कीजिए। थैंक यू।",
  },
  unhappyClose: {
    roman: "Bas, rehne do. Main consumer forum mein complaint karunga.",
    deva: "बस, रहने दो। मैं कंज़्यूमर फ़ोरम में कंप्लेंट करूँगा।",
  },
  silenceNudge: { roman: "Hello? Aap sun rahe ho?", deva: "हैलो? आप सुन रहे हो?" },
  unclear: {
    roman: "Sorry, aawaz clear nahi aayi, phir se boliye?",
    deva: "सॉरी, आवाज़ क्लियर नहीं आई, फिर से बोलिए?",
  },
  interrupt: { roman: "Ek minute, ek minute.", deva: "एक मिनट, एक मिनट।" },
};

// --- 1. Membership cancellation or refund (scripted) ---

const membershipRefund: Situation = {
  id: "sit-membership-refund",
  source: "seed",
  title: {
    hi: "सदस्यता रद्द और पैसे वापसी",
    hinglish: "Membership cancel aur refund",
    hinglishDeva: "मेंबरशिप कैंसल और रिफ़ंड",
    en: "Membership cancellation or refund",
  },
  facts: [
    {
      hi: "ग्राहक ने 2 महीने पहले ₹12,000 में 12 महीने की सदस्यता ली थी, अब रद्द करना चाहते हैं।",
      hinglish: "Customer ne 2 mahine pehle ₹12,000 ka 12 mahine ka plan liya tha, ab cancel karna chahte hain.",
      hinglishDeva: "कस्टमर ने दो महीने पहले बारह हज़ार का बारह महीने का प्लान लिया था, अब कैंसल करना चाहते हैं।",
      en: "The customer joined 2 months ago on a 12-month plan for ₹12,000 and now wants to cancel.",
    },
    {
      hi: "नियम: बचे हुए 10 महीनों का पैसा ₹1,000 शुल्क काटकर वापस मिलता है, यानी ₹9,000।",
      hinglish: "Rule: bache hue 10 mahine ka paisa ₹1,000 fee kaatkar wapas milta hai, yaani ₹9,000.",
      hinglishDeva: "रूल: बचे हुए दस महीने का पैसा एक हज़ार फ़ीस काटकर वापस मिलता है, यानी नौ हज़ार।",
      en: "Rule: the unused 10 months are refunded minus a ₹1,000 fee, so ₹9,000.",
    },
    {
      hi: "ग्राहक डेस्क पर रद्द करने का फ़ॉर्म भरते हैं। पैसा 7 कामकाजी दिनों में बैंक में आता है।",
      hinglish: "Customer desk par cancellation form bharte hain. Paisa 7 working din mein bank mein aata hai.",
      hinglishDeva: "कस्टमर डेस्क पर कैंसलेशन फ़ॉर्म भरते हैं। पैसा सात वर्किंग दिन में बैंक में आता है।",
      en: "The customer fills in a cancellation form at the desk. The money reaches their bank in 7 working days.",
    },
  ],
  briefing: {
    hi: "ग्राहक सदस्यता रद्द करके पैसे वापस चाहते हैं। ₹9,000 वापस मिलेंगे, फ़ॉर्म भरना होगा। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Customer membership cancel karke refund chahte hain. ₹9,000 wapas milenge, form bharna hoga. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "कस्टमर मेंबरशिप कैंसल करके रिफ़ंड चाहते हैं। नौ हज़ार वापस मिलेंगे, फ़ॉर्म भरना होगा। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The customer wants to cancel their membership and get a refund. ₹9,000 comes back after a form. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, आपको सदस्यता बंद करनी पड़ रही है।",
      hinglish: "Sorry sir, aapko membership band karni pad rahi hai.",
      hinglishDeva: "सॉरी सर, आपको मेंबरशिप बंद करनी पड़ रही है।",
      en: "I am sorry you have to stop your membership.",
    }),
    {
      id: "refund_amount",
      label: { hi: "वापसी की रकम बताना", hinglish: "Refund ki rakam batana", hinglishDeva: "रिफ़ंड की रकम बताना", en: "Give the refund amount" },
      keywords: gymRefundAmountKeywords,
      praise: {
        hi: "वापसी की रकम अच्छे से बताई",
        hinglish: "Refund ki rakam achhe se batayi",
        hinglishDeva: "रिफ़ंड की रकम अच्छे से बताई",
        en: "You gave the refund amount clearly",
      },
      miss: {
        hi: "वापसी की रकम नहीं बताई",
        hinglish: "refund ki rakam nahi batayi",
        hinglishDeva: "रिफ़ंड की रकम नहीं बताई",
        en: "you did not say how much money comes back",
      },
      suggestedLine: {
        hi: "आपको ₹9,000 वापस मिलेंगे, सिर्फ़ ₹1,000 शुल्क कटेगा।",
        hinglish: "Sir, aapko ₹9,000 wapas milenge, sirf ₹1,000 fee kategi.",
        hinglishDeva: "सर, आपको नौ हज़ार वापस मिलेंगे, सिर्फ़ एक हज़ार फ़ीस कटेगी।",
        en: "You will get ₹9,000 back. Only a ₹1,000 fee is kept.",
      },
    },
    {
      id: "cancel_form",
      label: {
        hi: "रद्द करने का फ़ॉर्म भरवाना",
        hinglish: "Cancellation form bharwana",
        hinglishDeva: "कैंसलेशन फ़ॉर्म भरवाना",
        en: "Get the cancellation form filled",
      },
      keywords: gymCancelFormKeywords,
      praise: {
        hi: "फ़ॉर्म की बात अच्छे से बताई",
        hinglish: "Form ki baat achhe se batayi",
        hinglishDeva: "फ़ॉर्म की बात अच्छे से बताई",
        en: "Explaining the form was good",
      },
      miss: {
        hi: "फ़ॉर्म भरने को नहीं कहा",
        hinglish: "form bharne ko nahi kaha",
        hinglishDeva: "फ़ॉर्म भरने को नहीं कहा",
        en: "you did not ask for the cancellation form",
      },
      suggestedLine: {
        hi: "बस यह छोटा सा फ़ॉर्म भर दीजिए।",
        hinglish: "Sir, bas yeh chhota sa cancellation form bhar dijiye.",
        hinglishDeva: "सर, बस ये छोटा सा कैंसलेशन फ़ॉर्म भर दीजिए।",
        en: "Please fill in this short cancellation form.",
      },
    },
    {
      id: "refund_days",
      label: { hi: "पैसे आने के दिन बताना", hinglish: "Refund ke din batana", hinglishDeva: "रिफ़ंड के दिन बताना", en: "Say when the money arrives" },
      keywords: gymRefundDaysKeywords,
      praise: {
        hi: "पैसे आने के दिन अच्छे से बताए",
        hinglish: "Refund ke din achhe se bataye",
        hinglishDeva: "रिफ़ंड के दिन अच्छे से बताए",
        en: "You said clearly when the money arrives",
      },
      miss: {
        hi: "पैसे कब आएँगे, यह नहीं बताया",
        hinglish: "refund kab aayega, yeh nahi bataya",
        hinglishDeva: "रिफ़ंड कब आएगा, ये नहीं बताया",
        en: "you did not say when the money arrives",
      },
      suggestedLine: {
        hi: "पैसा 7 कामकाजी दिनों में आपके बैंक में आ जाएगा।",
        hinglish: "Sir, paisa 7 working din mein aapke bank mein aa jayega.",
        hinglishDeva: "सर, पैसा सात वर्किंग दिन में आपके बैंक में आ जाएगा।",
        en: "The money will reach your bank in 7 working days.",
      },
    },
  ],
  banned: [
    {
      id: "refund_nahi",
      phrase: { roman: "refund nahi milega", deva: "रिफ़ंड नहीं मिलेगा" },
      keywords: gymRefundNahiKeywords,
      miss: {
        hi: "'रिफ़ंड नहीं मिलेगा' बोला, इससे ग्राहक और नाराज़ होते हैं",
        hinglish: "'refund nahi milega' bola, isse customer aur naraz hota hai",
        hinglishDeva: "'रिफ़ंड नहीं मिलेगा' बोला, इससे कस्टमर और नाराज़ होता है",
        en: "you said 'no refund', which makes customers angrier",
      },
      suggestedLine: {
        hi: "आपके पैसे वापस बनते हैं, मैं अभी तरीका बताता हूँ।",
        hinglish: "Sir, aapka refund banta hai, main abhi process batata hoon.",
        hinglishDeva: "सर, आपका रिफ़ंड बनता है, मैं अभी प्रोसेस बताता हूँ।",
        en: "You are due a refund. Let me explain the steps now.",
      },
    },
  ],
  personas: [
    persona(
      "p-thomas",
      "Ms. Thomas",
      "easy",
      "en",
      "female",
      {
        hi: "नई नौकरी के लिए पुणे जा रही हैं, सिर्फ़ अंग्रेज़ी",
        hinglish: "Nayi job ke liye Pune ja rahi hain, sirf English",
        en: "Moving to Pune for a new job, English only",
      },
      thomasScript.opening,
      thomasScript,
    ),
    persona(
      "p-pandey",
      "Mrs. Pandey",
      "medium",
      "hi",
      "female",
      {
        hi: "बेटे के पास दूसरे शहर जा रही हैं",
        hinglish: "Bete ke paas doosre shehar ja rahi hain",
        en: "Moving to live with her son in another city",
      },
      pandeyScript.opening,
      pandeyScript,
    ),
    persona(
      "p-sinha",
      "Mr. Sinha",
      "hard",
      "hinglish",
      "male",
      {
        hi: "नौकरी में तबादला हुआ, पूरा पैसा वापस चाहते हैं",
        hinglish: "Job transfer hua hai, poora paisa wapas chahte hain",
        en: "Transferred for work, wants every rupee back",
      },
      sinhaScript.opening,
      sinhaScript,
    ),
  ],
  createdAt: CREATED_AT,
};

// --- 2. Equipment broken ---

const equipmentBroken: Situation = {
  id: "sit-equipment-broken",
  source: "seed",
  title: {
    hi: "मशीन ख़राब है",
    hinglish: "Machine kharab hai",
    hinglishDeva: "मशीन ख़राब है",
    en: "Equipment broken",
  },
  facts: [
    {
      hi: "ट्रेडमिल नंबर 3 एक हफ़्ते से ख़राब है।",
      hinglish: "Treadmill number 3 ek hafte se kharab hai.",
      hinglishDeva: "ट्रेडमिल नंबर तीन एक हफ़्ते से ख़राब है।",
      en: "Treadmill number 3 has been broken for a week.",
    },
    {
      hi: "मिस्त्री कल सुबह 11 बजे आकर उसे ठीक करेगा।",
      hinglish: "Mechanic kal subah 11 baje aakar use theek karega.",
      hinglishDeva: "मैकेनिक कल सुबह ग्यारह बजे आकर उसे ठीक करेगा।",
      en: "The mechanic will come tomorrow at 11 am to fix it.",
    },
    {
      hi: "ट्रेडमिल 1 और 2 और सभी साइकिल ठीक चल रही हैं।",
      hinglish: "Treadmill 1 aur 2 aur saari cycle theek chal rahi hain.",
      hinglishDeva: "ट्रेडमिल एक और दो और सारी साइकिल ठीक चल रही हैं।",
      en: "Treadmills 1 and 2 and all the cycles work.",
    },
  ],
  briefing: {
    hi: "ग्राहक ख़राब ट्रेडमिल से नाराज़ हैं। वह कल 11 बजे ठीक होगी। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Customer kharab treadmill se naraz hain. Woh kal 11 baje theek hogi. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "कस्टमर ख़राब ट्रेडमिल से नाराज़ हैं। वो कल ग्यारह बजे ठीक होगी। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The customer is upset about a broken treadmill. It will be fixed tomorrow at 11 am. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, मशीन ख़राब होने से आपको परेशानी हुई।",
      hinglish: "Sorry sir, machine kharab hone se aapko pareshaani hui.",
      hinglishDeva: "सॉरी सर, मशीन ख़राब होने से आपको परेशानी हुई।",
      en: "I am sorry the broken machine has caused you trouble.",
    }),
    {
      id: "give_repair_time",
      label: { hi: "ठीक होने का समय बताना", hinglish: "Repair ka time batana", hinglishDeva: "रिपेयर का टाइम बताना", en: "Give the repair time" },
      keywords: gymRepairTimeKeywords,
      praise: {
        hi: "ठीक होने का समय अच्छे से बताया",
        hinglish: "Repair ka time achha bataya",
        hinglishDeva: "रिपेयर का टाइम अच्छा बताया",
        en: "You gave the repair time clearly",
      },
      miss: {
        hi: "मशीन कब ठीक होगी, यह नहीं बताया",
        hinglish: "machine kab theek hogi, yeh nahi bataya",
        hinglishDeva: "मशीन कब ठीक होगी, ये नहीं बताया",
        en: "you did not say when the machine will be fixed",
      },
      suggestedLine: {
        hi: "मिस्त्री कल 11 बजे आकर इसे ठीक कर देगा।",
        hinglish: "Sir, mechanic kal 11 baje aakar ise theek kar dega.",
        hinglishDeva: "सर, मैकेनिक कल ग्यारह बजे आकर इसे ठीक कर देगा।",
        en: "The mechanic will fix it tomorrow at 11 am.",
      },
    },
    {
      id: "suggest_other_machine",
      label: { hi: "दूसरी मशीन बताना", hinglish: "Doosri machine batana", hinglishDeva: "दूसरी मशीन बताना", en: "Suggest another machine" },
      keywords: gymOtherMachineKeywords,
      praise: {
        hi: "दूसरी मशीन बताना अच्छा था",
        hinglish: "Doosri machine batana achha tha",
        hinglishDeva: "दूसरी मशीन बताना अच्छा था",
        en: "Suggesting another machine was good",
      },
      miss: {
        hi: "दूसरी मशीन नहीं बताई",
        hinglish: "doosri machine nahi batayi",
        hinglishDeva: "दूसरी मशीन नहीं बताई",
        en: "you did not suggest another machine",
      },
      suggestedLine: {
        hi: "तब तक आप ट्रेडमिल 1 या साइकिल ले लीजिए।",
        hinglish: "Sir, tab tak aap treadmill 1 ya cycle le lijiye.",
        hinglishDeva: "सर, तब तक आप ट्रेडमिल एक या साइकिल ले लीजिए।",
        en: "Until then, please use treadmill 1 or a cycle.",
      },
    },
    {
      id: "offer_trainer_help",
      label: { hi: "ट्रेनर की मदद देना", hinglish: "Trainer ki madad dena", hinglishDeva: "ट्रेनर की मदद देना", en: "Offer a trainer's help" },
      keywords: gymTrainerHelpKeywords,
      praise: {
        hi: "ट्रेनर की मदद देना अच्छा था",
        hinglish: "Trainer ki madad dena achha tha",
        hinglishDeva: "ट्रेनर की मदद देना अच्छा था",
        en: "Offering a trainer's help was good",
      },
      miss: {
        hi: "ट्रेनर की मदद नहीं दी",
        hinglish: "trainer ki madad offer nahi ki",
        hinglishDeva: "ट्रेनर की मदद ऑफ़र नहीं की",
        en: "you did not offer a trainer's help",
      },
      suggestedLine: {
        hi: "ट्रेनर आज आपके लिए कसरत बदल देंगे।",
        hinglish: "Sir, trainer aaj aapka workout badal denge.",
        hinglishDeva: "सर, ट्रेनर आज आपका वर्कआउट बदल देंगे।",
        en: "A trainer will change your workout for today.",
      },
    },
  ],
  banned: [
    {
      id: "hota_rehta_hai",
      phrase: { roman: "yeh toh hota rehta hai", deva: "ये तो होता रहता है" },
      keywords: gymHotaRehtaHaiKeywords,
      miss: {
        hi: "'यह तो होता रहता है' बोला, इससे ग्राहक और नाराज़ होते हैं",
        hinglish: "'yeh toh hota rehta hai' bola, isse customer aur naraz hota hai",
        hinglishDeva: "'ये तो होता रहता है' बोला, इससे कस्टमर और नाराज़ होता है",
        en: "you said 'it happens', which makes customers angrier",
      },
      suggestedLine: {
        hi: "आपकी बात सही है, मैं इसे जल्दी ठीक करवाता हूँ।",
        hinglish: "Sir, aap sahi keh rahe hain, main ise jaldi theek karwata hoon.",
        hinglishDeva: "सर, आप सही कह रहे हैं, मैं इसे जल्दी ठीक करवाता हूँ।",
        en: "You are right. I will get it fixed quickly.",
      },
    },
  ],
  personas: [
    persona(
      "p-menon",
      "Mr. Menon",
      "easy",
      "en",
      "male",
      { hi: "चेन्नई से बैंक अफ़सर, सिर्फ़ अंग्रेज़ी", hinglish: "Chennai se bank officer, sirf English", en: "Bank officer from Chennai, English only" },
      { roman: "Hi, I'm Menon. Treadmill three is still broken. It has been a week now. When will it be fixed?", deva: null },
    ),
    persona(
      "p-chaudhary",
      "Mrs. Chaudhary",
      "medium",
      "hi",
      "female",
      { hi: "रोज़ सुबह ट्रेडमिल पर चलती हैं", hinglish: "Roz subah treadmill par chalti hain", en: "Walks on the treadmill every morning" },
      {
        roman: "Namaste, main Chaudhary. Ek hafte se treadmill kharab hai. Main roz subah chalti hoon, ab kya karoon?",
        deva: "नमस्ते, मैं चौधरी। एक हफ़्ते से ट्रेडमिल ख़राब है। मैं रोज़ सुबह चलती हूँ, अब क्या करूँ?",
      },
    ),
    persona(
      "p-aman",
      "Aman",
      "hard",
      "hinglish",
      "male",
      { hi: "मैराथन की तैयारी, बहुत गुस्से में", hinglish: "Marathon ki taiyaari, bahut gusse mein", en: "Training for a marathon, very angry" },
      {
        roman: "Main Aman. Teen number treadmill abhi bhi band hai. Marathon ki training hai, main paise kis baat ke de raha hoon?",
        deva: "मैं अमन। तीन नंबर ट्रेडमिल अभी भी बंद है। मैराथन की ट्रेनिंग है, मैं पैसे किस बात के दे रहा हूँ?",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// --- 3. Crowded at peak time ---

const peakCrowd: Situation = {
  id: "sit-peak-crowd",
  source: "seed",
  title: {
    hi: "शाम को बहुत भीड़",
    hinglish: "Peak time pe bheed",
    hinglishDeva: "पीक टाइम पे भीड़",
    en: "Crowded at peak time",
  },
  facts: [
    {
      hi: "शाम के 7 बजे हैं, दिन का सबसे भीड़ वाला समय। सारे स्क्वाट रैक भरे हैं।",
      hinglish: "Shaam ke 7 baje hain, sabse zyada bheed ka time. Saare squat rack bhare hain.",
      hinglishDeva: "शाम के सात बजे हैं, सबसे ज़्यादा भीड़ का टाइम। सारे स्क्वाट रैक भरे हैं।",
      en: "It is 7 pm, the busiest time of the day. All squat racks are in use.",
    },
    {
      hi: "डेस्क पर 30 मिनट का रैक स्लॉट बुक होता है। अगला स्लॉट साढ़े 7 बजे है।",
      hinglish: "Desk par 30 minute ka rack slot book hota hai. Agla slot saadhe 7 baje hai.",
      hinglishDeva: "डेस्क पर तीस मिनट का रैक स्लॉट बुक होता है। अगला स्लॉट साढ़े सात बजे है।",
      en: "The desk books 30-minute rack slots. The next slot is at 7:30 pm.",
    },
    {
      hi: "दोपहर 2 से 5 बजे और रात 9 बजे के बाद जिम लगभग खाली रहता है।",
      hinglish: "Dopahar 2 se 5 baje aur raat 9 baje ke baad gym lagbhag khaali rehta hai.",
      hinglishDeva: "दोपहर दो से पाँच बजे और रात नौ बजे के बाद जिम लगभग खाली रहता है।",
      en: "The gym is almost empty from 2 pm to 5 pm and after 9 pm.",
    },
  ],
  briefing: {
    hi: "ग्राहक भीड़ से परेशान हैं। अगला रैक स्लॉट साढ़े 7 बजे है। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Customer bheed se pareshaan hain. Agla rack slot saadhe 7 baje hai. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "कस्टमर भीड़ से परेशान हैं। अगला रैक स्लॉट साढ़े सात बजे है। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The customer is upset about the crowd. The next rack slot is at 7:30 pm. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, आपको इंतज़ार करना पड़ा।",
      hinglish: "Sorry sir, aapko wait karna pada.",
      hinglishDeva: "सॉरी सर, आपको वेट करना पड़ा।",
      en: "I am sorry you had to wait.",
    }),
    {
      id: "book_slot",
      label: { hi: "अगला स्लॉट बुक करना", hinglish: "Agla slot book karna", hinglishDeva: "अगला स्लॉट बुक करना", en: "Book the next slot" },
      keywords: gymBookSlotKeywords,
      praise: {
        hi: "स्लॉट बुक करना अच्छा था",
        hinglish: "Slot book karna achha tha",
        hinglishDeva: "स्लॉट बुक करना अच्छा था",
        en: "Booking the next slot was good",
      },
      miss: {
        hi: "अगला स्लॉट बुक नहीं किया",
        hinglish: "agla slot book nahi kiya",
        hinglishDeva: "अगला स्लॉट बुक नहीं किया",
        en: "you did not book the next slot",
      },
      suggestedLine: {
        hi: "मैं आपके लिए साढ़े 7 बजे का रैक स्लॉट बुक कर देता हूँ।",
        hinglish: "Sir, main aapke liye saadhe 7 baje ka rack slot book kar deta hoon.",
        hinglishDeva: "सर, मैं आपके लिए साढ़े सात बजे का रैक स्लॉट बुक कर देता हूँ।",
        en: "Let me book the 7:30 pm rack slot for you.",
      },
    },
    {
      id: "suggest_quiet_hours",
      label: { hi: "कम भीड़ का समय बताना", hinglish: "Kam bheed ka time batana", hinglishDeva: "कम भीड़ का टाइम बताना", en: "Suggest quiet hours" },
      keywords: gymQuietHoursKeywords,
      praise: {
        hi: "कम भीड़ का समय बताना अच्छा था",
        hinglish: "Kam bheed ka time batana achha tha",
        hinglishDeva: "कम भीड़ का टाइम बताना अच्छा था",
        en: "Suggesting quiet hours was good",
      },
      miss: {
        hi: "कम भीड़ का समय नहीं बताया",
        hinglish: "kam bheed ka time nahi bataya",
        hinglishDeva: "कम भीड़ का टाइम नहीं बताया",
        en: "you did not suggest the quiet hours",
      },
      suggestedLine: {
        hi: "दोपहर 2 से 5 बजे या रात 9 बजे के बाद कम भीड़ रहती है।",
        hinglish: "Sir, dopahar 2 se 5 ya raat 9 baje ke baad kam bheed rehti hai.",
        hinglishDeva: "सर, दोपहर दो से पाँच या रात नौ बजे के बाद कम भीड़ रहती है।",
        en: "It is quiet from 2 to 5 in the afternoon and after 9 pm.",
      },
    },
  ],
  banned: [
    {
      id: "sabko_wait",
      phrase: { roman: "sabko wait karna padta hai", deva: "सबको वेट करना पड़ता है" },
      keywords: gymSabkoWaitKeywords,
      miss: {
        hi: "'सबको इंतज़ार करना पड़ता है' बोला, इससे ग्राहक और नाराज़ होते हैं",
        hinglish: "'sabko wait karna padta hai' bola, isse customer aur naraz hota hai",
        hinglishDeva: "'सबको वेट करना पड़ता है' बोला, इससे कस्टमर और नाराज़ होता है",
        en: "you said 'everyone has to wait', which makes customers angrier",
      },
      suggestedLine: {
        hi: "मैं समझता हूँ, मैं अभी आपके लिए कुछ करता हूँ।",
        hinglish: "Sir, main samajhta hoon, main abhi aapke liye kuch karta hoon.",
        hinglishDeva: "सर, मैं समझता हूँ, मैं अभी आपके लिए कुछ करता हूँ।",
        en: "I understand. Let me do something for you right now.",
      },
    },
  ],
  personas: [
    persona(
      "p-pinto",
      "Ms. Pinto",
      "easy",
      "en",
      "female",
      { hi: "ऑफ़िस के बाद आती हैं, सिर्फ़ अंग्रेज़ी", hinglish: "Office ke baad aati hain, sirf English", en: "Comes after office, English only" },
      { roman: "Hi, I'm Ria Pinto. Every evening all the squat racks are taken. I've waited twenty minutes already.", deva: null },
    ),
    persona(
      "p-mehta",
      "Mr. Mehta",
      "medium",
      "hi",
      "male",
      { hi: "दुकानदार, सिर्फ़ शाम को समय मिलता है", hinglish: "Dukaandaar, sirf shaam ko time milta hai", en: "Shop owner, free only in the evening" },
      {
        roman: "Namaste, main Mehta. Shaam ko itni bheed hoti hai, ek machine nahi milti. Main paise kis baat ke doon?",
        deva: "नमस्ते, मैं मेहता। शाम को इतनी भीड़ होती है, एक मशीन नहीं मिलती। मैं पैसे किस बात के दूँ?",
      },
    ),
    persona(
      "p-kavya",
      "Kavya",
      "hard",
      "hinglish",
      "female",
      { hi: "कॉलेज की छात्रा, जल्दी में, चिढ़ी हुई", hinglish: "College student, jaldi mein, chidhi hui", en: "College student in a hurry, irritated" },
      {
        roman: "Main Kavya. Aadhe ghante se rack ka wait kar rahi hoon. Har shaam yahi haal hai. Kuch karo abhi.",
        deva: "मैं काव्या। आधे घंटे से रैक का वेट कर रही हूँ। हर शाम यही हाल है। कुछ करो अभी।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// --- 4. Freeze membership request ---

const freezeMembership: Situation = {
  id: "sit-freeze-membership",
  source: "seed",
  title: {
    hi: "सदस्यता रोकने की माँग",
    hinglish: "Membership freeze karni hai",
    hinglishDeva: "मेंबरशिप फ़्रीज़ करनी है",
    en: "Freeze membership request",
  },
  facts: [
    {
      hi: "ग्राहक 3 महीने बाहर रहेंगे और सदस्यता रोकना चाहते हैं।",
      hinglish: "Customer 3 mahine bahar rahenge aur membership freeze karna chahte hain.",
      hinglishDeva: "कस्टमर तीन महीने बाहर रहेंगे और मेंबरशिप फ़्रीज़ करना चाहते हैं।",
      en: "The customer will be away for 3 months and wants to freeze the membership.",
    },
    {
      hi: "नियम: साल में एक बार ज़्यादा से ज़्यादा 2 महीने के लिए सदस्यता मुफ़्त रुकती है।",
      hinglish: "Rule: saal mein ek baar zyada se zyada 2 mahine ke liye free freeze hota hai.",
      hinglishDeva: "रूल: साल में एक बार ज़्यादा से ज़्यादा दो महीने के लिए फ़्री फ़्रीज़ होता है।",
      en: "Rule: a membership can be frozen free once a year, for up to 2 months.",
    },
    {
      hi: "डेस्क पर फ़ॉर्म भरने पर सदस्यता की आख़िरी तारीख़ उतने दिन आगे बढ़ जाती है।",
      hinglish: "Desk par form bharne par membership ki end date utne din aage badh jaati hai.",
      hinglishDeva: "डेस्क पर फ़ॉर्म भरने पर मेंबरशिप की एंड डेट उतने दिन आगे बढ़ जाती है।",
      en: "After a form at the desk, the membership end date moves forward by the same days.",
    },
  ],
  briefing: {
    hi: "ग्राहक 3 महीने के लिए सदस्यता रोकना चाहते हैं, पर 2 महीने तक ही होता है। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Customer 3 mahine ka freeze chahte hain, par 2 mahine tak hi hota hai. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "कस्टमर तीन महीने का फ़्रीज़ चाहते हैं, पर दो महीने तक ही होता है। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The customer wants a 3-month freeze, but the limit is 2 months. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, तीन महीने का नियम नहीं है।",
      hinglish: "Sorry sir, teen mahine ka freeze nahi ho payega.",
      hinglishDeva: "सॉरी सर, तीन महीने का फ़्रीज़ नहीं हो पाएगा।",
      en: "I am sorry, a three-month freeze is not possible.",
    }),
    {
      id: "explain_limit",
      label: { hi: "2 महीने की सीमा बताना", hinglish: "2 mahine ki limit batana", hinglishDeva: "दो महीने की लिमिट बताना", en: "Explain the 2-month limit" },
      keywords: gymFreezeLimitKeywords,
      praise: {
        hi: "सीमा अच्छे से समझाई",
        hinglish: "Limit achhe se samjhayi",
        hinglishDeva: "लिमिट अच्छे से समझाई",
        en: "You explained the limit clearly",
      },
      miss: {
        hi: "2 महीने की सीमा नहीं बताई",
        hinglish: "2 mahine ki limit nahi batayi",
        hinglishDeva: "दो महीने की लिमिट नहीं बताई",
        en: "you did not explain the 2-month limit",
      },
      suggestedLine: {
        hi: "सदस्यता 2 महीने तक मुफ़्त रुक सकती है।",
        hinglish: "Sir, membership 2 mahine tak free freeze ho sakti hai.",
        hinglishDeva: "सर, मेंबरशिप दो महीने तक फ़्री फ़्रीज़ हो सकती है।",
        en: "Your membership can be frozen free for up to 2 months.",
      },
    },
    {
      id: "freeze_form",
      label: { hi: "फ़ॉर्म भरवाना", hinglish: "Freeze form bharwana", hinglishDeva: "फ़्रीज़ फ़ॉर्म भरवाना", en: "Get the freeze form filled" },
      keywords: gymFreezeFormKeywords,
      praise: {
        hi: "फ़ॉर्म की बात अच्छे से बताई",
        hinglish: "Form ki baat achhe se batayi",
        hinglishDeva: "फ़ॉर्म की बात अच्छे से बताई",
        en: "Explaining the form was good",
      },
      miss: {
        hi: "फ़ॉर्म भरने को नहीं कहा",
        hinglish: "form bharne ko nahi kaha",
        hinglishDeva: "फ़ॉर्म भरने को नहीं कहा",
        en: "you did not ask for the freeze form",
      },
      suggestedLine: {
        hi: "बस यह छोटा सा फ़ॉर्म भर दीजिए, आज से रुक जाएगी।",
        hinglish: "Sir, bas yeh freeze form bhar dijiye, aaj se ho jayega.",
        hinglishDeva: "सर, बस ये फ़्रीज़ फ़ॉर्म भर दीजिए, आज से हो जाएगा।",
        en: "Please fill in this freeze form and it starts today.",
      },
    },
    {
      id: "extend_end_date",
      label: { hi: "आख़िरी तारीख़ आगे बढ़ना बताना", hinglish: "End date aage badhna batana", hinglishDeva: "एंड डेट आगे बढ़ना बताना", en: "Say the end date moves forward" },
      keywords: gymExtendDateKeywords,
      praise: {
        hi: "तारीख़ आगे बढ़ने की बात अच्छी थी",
        hinglish: "End date ki baat achhi thi",
        hinglishDeva: "एंड डेट की बात अच्छी थी",
        en: "Explaining the new end date was good",
      },
      miss: {
        hi: "यह नहीं बताया कि आख़िरी तारीख़ आगे बढ़ेगी",
        hinglish: "end date aage badhne ki baat nahi batayi",
        hinglishDeva: "एंड डेट आगे बढ़ने की बात नहीं बताई",
        en: "you did not say the end date moves forward",
      },
      suggestedLine: {
        hi: "आपकी सदस्यता की आख़िरी तारीख़ 2 महीने आगे बढ़ जाएगी।",
        hinglish: "Sir, aapki end date 2 mahine aage badh jayegi.",
        hinglishDeva: "सर, आपकी एंड डेट दो महीने आगे बढ़ जाएगी।",
        en: "Your end date will be extended by 2 months.",
      },
    },
  ],
  banned: [
    {
      id: "rule_toh_rule",
      phrase: { roman: "rule toh rule hai", deva: "रूल तो रूल है" },
      keywords: gymRuleTohRuleKeywords,
      miss: {
        hi: "'नियम तो नियम है' बोला, इससे ग्राहक और नाराज़ होते हैं",
        hinglish: "'rule toh rule hai' bola, isse customer aur naraz hota hai",
        hinglishDeva: "'रूल तो रूल है' बोला, इससे कस्टमर और नाराज़ होता है",
        en: "you said 'rules are rules', which makes customers angrier",
      },
      suggestedLine: {
        hi: "मैं समझता हूँ, देखिए आपके लिए सबसे अच्छा क्या हो सकता है।",
        hinglish: "Sir, main samajhta hoon, dekhiye aapke liye best kya ho sakta hai.",
        hinglishDeva: "सर, मैं समझता हूँ, देखिए आपके लिए बेस्ट क्या हो सकता है।",
        en: "I understand. Let me show you the best option for you.",
      },
    },
  ],
  personas: [
    persona(
      "p-kurian",
      "Mr. Kurian",
      "easy",
      "en",
      "male",
      { hi: "सेल्स मैनेजर, बहुत यात्रा करते हैं, सिर्फ़ अंग्रेज़ी", hinglish: "Sales manager, bahut travel karte hain, sirf English", en: "Sales manager who travels a lot, English only" },
      { roman: "Hi, I'm Kurian. I'm travelling for work for three months. Can you pause my membership until I'm back?", deva: null },
    ),
    persona(
      "p-bhatt",
      "Mrs. Bhatt",
      "medium",
      "hi",
      "female",
      { hi: "बेटी की शादी की तैयारी में व्यस्त", hinglish: "Beti ki shaadi ki taiyaari mein busy", en: "Busy preparing for her daughter's wedding" },
      {
        roman: "Namaste, main Bhatt. Beti ki shaadi hai, teen mahine nahi aa paungi. Membership rok dijiye na.",
        deva: "नमस्ते, मैं भट्ट। बेटी की शादी है, तीन महीने नहीं आ पाऊँगी। मेंबरशिप रोक दीजिए ना।",
      },
    ),
    persona(
      "p-sameer",
      "Sameer",
      "hard",
      "hinglish",
      "male",
      { hi: "तीन महीने का प्रोजेक्ट, पैसा बर्बाद नहीं करना चाहते", hinglish: "Teen mahine ka project, paisa barbaad nahi karna chahte", en: "Away on a three-month project, will not waste money" },
      {
        roman: "Main Sameer. Teen mahine bahar hoon. Membership freeze karo, ek rupaya bhi barbaad nahi hona chahiye.",
        deva: "मैं समीर। तीन महीने बाहर हूँ। मेंबरशिप फ़्रीज़ करो, एक रुपया भी बर्बाद नहीं होना चाहिए।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// --- 5. Trainer no-show ---

const trainerNoShow: Situation = {
  id: "sit-trainer-no-show",
  source: "seed",
  title: {
    hi: "ट्रेनर नहीं आए",
    hinglish: "Trainer nahi aaye",
    hinglishDeva: "ट्रेनर नहीं आए",
    en: "Trainer no-show",
  },
  facts: [
    {
      hi: "ग्राहक का सुबह 7 बजे ट्रेनर दीपक के साथ पर्सनल ट्रेनिंग सेशन था, पर दीपक नहीं आए।",
      hinglish: "Customer ka subah 7 baje trainer Deepak ke saath personal training session tha, par Deepak nahi aaye.",
      hinglishDeva: "कस्टमर का सुबह सात बजे ट्रेनर दीपक के साथ पर्सनल ट्रेनिंग सेशन था, पर दीपक नहीं आए।",
      en: "The customer had a 7 am personal training session with trainer Deepak, but Deepak did not come.",
    },
    {
      hi: "दीपक आज बीमार हैं। ट्रेनर सुनील अभी खाली हैं।",
      hinglish: "Deepak aaj beemar hain. Trainer Sunil abhi free hain.",
      hinglishDeva: "दीपक आज बीमार हैं। ट्रेनर सुनील अभी फ़्री हैं।",
      en: "Deepak is ill today. Trainer Sunil is free right now.",
    },
    {
      hi: "छूटा हुआ सेशन ग्राहक के पैकेज में मुफ़्त वापस जुड़ जाता है।",
      hinglish: "Chhoota hua session customer ke package mein free wapas jud jaata hai.",
      hinglishDeva: "छूटा हुआ सेशन कस्टमर के पैकेज में फ़्री वापस जुड़ जाता है।",
      en: "A missed session is added back to the customer's package free of charge.",
    },
  ],
  briefing: {
    hi: "ग्राहक के ट्रेनर नहीं आए। ट्रेनर सुनील अभी खाली हैं। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Customer ke trainer nahi aaye. Trainer Sunil abhi free hain. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "कस्टमर के ट्रेनर नहीं आए। ट्रेनर सुनील अभी फ़्री हैं। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The customer's trainer did not come. Trainer Sunil is free now. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, आपका समय बर्बाद हुआ।",
      hinglish: "Sorry sir, aapka time barbaad hua.",
      hinglishDeva: "सॉरी सर, आपका टाइम बर्बाद हुआ।",
      en: "I am sorry your time was wasted.",
    }),
    {
      id: "offer_other_trainer",
      label: { hi: "दूसरे ट्रेनर देना", hinglish: "Doosra trainer dena", hinglishDeva: "दूसरा ट्रेनर देना", en: "Offer another trainer" },
      keywords: gymOtherTrainerKeywords,
      praise: {
        hi: "दूसरे ट्रेनर देना अच्छा था",
        hinglish: "Doosra trainer dena achha tha",
        hinglishDeva: "दूसरा ट्रेनर देना अच्छा था",
        en: "Offering another trainer was good",
      },
      miss: {
        hi: "दूसरे ट्रेनर नहीं दिए",
        hinglish: "doosra trainer offer nahi kiya",
        hinglishDeva: "दूसरा ट्रेनर ऑफ़र नहीं किया",
        en: "you did not offer another trainer",
      },
      suggestedLine: {
        hi: "ट्रेनर सुनील अभी आपके साथ सेशन कर सकते हैं।",
        hinglish: "Sir, trainer Sunil abhi aapka session le sakte hain.",
        hinglishDeva: "सर, ट्रेनर सुनील अभी आपका सेशन ले सकते हैं।",
        en: "Trainer Sunil can take your session right now.",
      },
    },
    {
      id: "add_session_back",
      label: { hi: "सेशन वापस जोड़ना", hinglish: "Session wapas jodna", hinglishDeva: "सेशन वापस जोड़ना", en: "Add the session back" },
      keywords: gymSessionBackKeywords,
      praise: {
        hi: "सेशन वापस जोड़ना अच्छा था",
        hinglish: "Session wapas jodna achha tha",
        hinglishDeva: "सेशन वापस जोड़ना अच्छा था",
        en: "Adding the session back was good",
      },
      miss: {
        hi: "छूटा सेशन वापस जोड़ने को नहीं कहा",
        hinglish: "chhoota session wapas jodne ko nahi kaha",
        hinglishDeva: "छूटा सेशन वापस जोड़ने को नहीं कहा",
        en: "you did not offer to add the missed session back",
      },
      suggestedLine: {
        hi: "आज का सेशन आपके पैकेज में मुफ़्त वापस जोड़ देंगे।",
        hinglish: "Sir, aaj ka session aapke package mein free wapas jod denge.",
        hinglishDeva: "सर, आज का सेशन आपके पैकेज में फ़्री वापस जोड़ देंगे।",
        en: "We will add today's session back to your package for free.",
      },
    },
  ],
  banned: [
    {
      id: "trainer_ki_galti",
      phrase: { roman: "trainer ki galti hai", deva: "ट्रेनर की गलती है" },
      keywords: gymTrainerKiGaltiKeywords,
      miss: {
        hi: "'ट्रेनर की गलती है' बोला, इससे ग्राहक और नाराज़ होते हैं",
        hinglish: "'trainer ki galti hai' bola, isse customer aur naraz hota hai",
        hinglishDeva: "'ट्रेनर की गलती है' बोला, इससे कस्टमर और नाराज़ होता है",
        en: "you blamed the trainer, which makes customers angrier",
      },
      suggestedLine: {
        hi: "यह हमारी ज़िम्मेदारी है, मैं अभी इसे ठीक करता हूँ।",
        hinglish: "Sir, yeh hamari zimmedaari hai, main abhi theek karta hoon.",
        hinglishDeva: "सर, ये हमारी ज़िम्मेदारी है, मैं अभी ठीक करता हूँ।",
        en: "This is our responsibility, and I will put it right now.",
      },
    },
  ],
  personas: [
    persona(
      "p-kaur",
      "Ms. Kaur",
      "easy",
      "en",
      "female",
      { hi: "कनाडा से आई हैं, सिर्फ़ अंग्रेज़ी", hinglish: "Canada se aayi hain, sirf English", en: "Visiting from Canada, English only" },
      { roman: "Hi, I'm Simran Kaur. I booked a 7 am session with Deepak. It's twenty past seven and he hasn't come.", deva: null },
    ),
    persona(
      "p-dubey",
      "Mr. Dubey",
      "medium",
      "hi",
      "male",
      { hi: "दफ़्तर से पहले आते हैं, समय कम है", hinglish: "Daftar se pehle aate hain, time kam hai", en: "Comes before office, short on time" },
      {
        roman: "Namaste, main Dubey. Saat baje ka session tha, trainer aaye hi nahi. Mera aadha ghanta barbaad ho gaya.",
        deva: "नमस्ते, मैं दुबे। सात बजे का सेशन था, ट्रेनर आए ही नहीं। मेरा आधा घंटा बर्बाद हो गया।",
      },
    ),
    persona(
      "p-ritika",
      "Ritika",
      "hard",
      "hinglish",
      "female",
      { hi: "पर्सनल ट्रेनिंग के अलग पैसे दिए, बहुत नाराज़", hinglish: "Personal training ke alag paise diye, bahut naraz", en: "Paid extra for personal training, very upset" },
      {
        roman: "Main Ritika. Trainer phir se nahi aaya. Personal training ke alag paise diye hain maine. Yeh kya mazaak hai?",
        deva: "मैं रितिका। ट्रेनर फिर से नहीं आया। पर्सनल ट्रेनिंग के अलग पैसे दिए हैं मैंने। ये क्या मज़ाक है?",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// --- 6. Pushy upsell complaint ---

const pushyUpsell: Situation = {
  id: "sit-pushy-upsell",
  source: "seed",
  title: {
    hi: "ज़बरदस्ती बेचने की शिकायत",
    hinglish: "Zabardasti bechne ki complaint",
    hinglishDeva: "ज़बरदस्ती बेचने की कंप्लेंट",
    en: "Pushy upsell complaint",
  },
  facts: [
    {
      hi: "ग्राहक कहते हैं कि एक ट्रेनर बार बार प्रोटीन पाउडर और पर्सनल ट्रेनिंग पैकेज खरीदने को कहते हैं।",
      hinglish: "Customer kehte hain ki ek trainer baar baar protein powder aur personal training package lene ko kehte hain.",
      hinglishDeva: "कस्टमर कहते हैं कि एक ट्रेनर बार बार प्रोटीन पाउडर और पर्सनल ट्रेनिंग पैकेज लेने को कहते हैं।",
      en: "The customer says a trainer keeps asking them to buy protein powder and a personal training package.",
    },
    {
      hi: "नियम: ट्रेनर किसी पर खरीदने का दबाव नहीं डाल सकते। ग्राहक मना कर सकते हैं।",
      hinglish: "Rule: trainer kisi par kuch khareedne ka pressure nahi daal sakte. Customer mana kar sakte hain.",
      hinglishDeva: "रूल: ट्रेनर किसी पर कुछ खरीदने का प्रेशर नहीं डाल सकते। कस्टमर मना कर सकते हैं।",
      en: "Rule: trainers must not pressure anyone to buy. Customers can say no.",
    },
    {
      hi: "मैनेजर आज ही उस ट्रेनर से बात कर सकते हैं।",
      hinglish: "Manager aaj hi us trainer se baat kar sakte hain.",
      hinglishDeva: "मैनेजर आज ही उस ट्रेनर से बात कर सकते हैं।",
      en: "The manager can speak to that trainer today.",
    },
  ],
  briefing: {
    hi: "ग्राहक ट्रेनर के बार बार बेचने से परेशान हैं। मैनेजर आज बात कर सकते हैं। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Customer trainer ke baar baar bechne se pareshaan hain. Manager aaj baat kar sakte hain. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "कस्टमर ट्रेनर के बार बार बेचने से परेशान हैं। मैनेजर आज बात कर सकते हैं। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The customer is upset that a trainer keeps pushing sales. The manager can speak to them today. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, आपको यह परेशानी हुई।",
      hinglish: "Sorry sir, aapko yeh pareshaani hui.",
      hinglishDeva: "सॉरी सर, आपको ये परेशानी हुई।",
      en: "I am sorry you had this trouble.",
    }),
    {
      id: "no_pressure",
      label: { hi: "बताना कि कुछ खरीदना ज़रूरी नहीं", hinglish: "Batana ki khareedna zaroori nahi", hinglishDeva: "बताना कि खरीदना ज़रूरी नहीं", en: "Say there is no need to buy" },
      keywords: gymNoPressureKeywords,
      praise: {
        hi: "दबाव न होने की बात अच्छी थी",
        hinglish: "Koi pressure nahi, yeh achha bataya",
        hinglishDeva: "कोई प्रेशर नहीं, ये अच्छा बताया",
        en: "Saying there is no pressure was good",
      },
      miss: {
        hi: "यह नहीं बताया कि खरीदना ज़रूरी नहीं",
        hinglish: "yeh nahi bataya ki khareedna zaroori nahi",
        hinglishDeva: "ये नहीं बताया कि खरीदना ज़रूरी नहीं",
        en: "you did not say there is no need to buy",
      },
      suggestedLine: {
        hi: "कुछ भी खरीदना ज़रूरी नहीं है, आप मना कर सकते हैं।",
        hinglish: "Sir, kuch bhi khareedna zaroori nahi hai, aap mana kar sakte hain.",
        hinglishDeva: "सर, कुछ भी खरीदना ज़रूरी नहीं है, आप मना कर सकते हैं।",
        en: "You do not need to buy anything. It is your choice.",
      },
    },
    {
      id: "tell_manager",
      label: { hi: "मैनेजर को बताना", hinglish: "Manager ko batana", hinglishDeva: "मैनेजर को बताना", en: "Tell the manager" },
      keywords: gymTellManagerKeywords,
      praise: {
        hi: "मैनेजर को बताने की बात अच्छी थी",
        hinglish: "Manager ko batana achha tha",
        hinglishDeva: "मैनेजर को बताना अच्छा था",
        en: "Taking it to the manager was good",
      },
      miss: {
        hi: "मैनेजर को बताने को नहीं कहा",
        hinglish: "manager ko batane ko nahi kaha",
        hinglishDeva: "मैनेजर को बताने को नहीं कहा",
        en: "you did not offer to tell the manager",
      },
      suggestedLine: {
        hi: "मैं आज ही मैनेजर को बताता हूँ, वे ट्रेनर से बात करेंगे।",
        hinglish: "Sir, main aaj hi manager ko bataunga, woh trainer se baat karenge.",
        hinglishDeva: "सर, मैं आज ही मैनेजर को बताऊँगा, वो ट्रेनर से बात करेंगे।",
        en: "I will tell the manager today, and they will speak to the trainer.",
      },
    },
  ],
  banned: [
    {
      id: "unka_kaam_hai",
      phrase: { roman: "unka kaam hai", deva: "उनका काम है" },
      keywords: gymUnkaKaamHaiKeywords,
      miss: {
        hi: "'उनका काम है' बोला, इससे ग्राहक और नाराज़ होते हैं",
        hinglish: "'unka kaam hai' bola, isse customer aur naraz hota hai",
        hinglishDeva: "'उनका काम है' बोला, इससे कस्टमर और नाराज़ होता है",
        en: "you said 'it is their job', which makes customers angrier",
      },
      suggestedLine: {
        hi: "ऐसा नहीं होना चाहिए, मैं इसे रुकवाता हूँ।",
        hinglish: "Sir, aisa nahi hona chahiye, main ise rukwata hoon.",
        hinglishDeva: "सर, ऐसा नहीं होना चाहिए, मैं इसे रुकवाता हूँ।",
        en: "That should not happen. I will make sure it stops.",
      },
    },
  ],
  personas: [
    persona(
      "p-joseph",
      "Mr. Joseph",
      "easy",
      "en",
      "male",
      { hi: "रिटायर्ड शिक्षक, सिर्फ़ अंग्रेज़ी", hinglish: "Retired teacher, sirf English", en: "Retired teacher, English only" },
      { roman: "Hi, I'm Joseph. Every time I come in, a trainer asks me to buy supplements. I just want to work out.", deva: null },
    ),
    persona(
      "p-rawat",
      "Mrs. Rawat",
      "medium",
      "hi",
      "female",
      { hi: "नई सदस्य, मना करने में झिझकती हैं", hinglish: "Nayi member, mana karne mein jhijhakti hain", en: "New member, finds it hard to say no" },
      {
        roman: "Namaste, main Rawat. Trainer roz personal training lene ko kehte hain. Mujhe achha nahi lagta, kya karoon?",
        deva: "नमस्ते, मैं रावत। ट्रेनर रोज़ पर्सनल ट्रेनिंग लेने को कहते हैं। मुझे अच्छा नहीं लगता, क्या करूँ?",
      },
    ),
    persona(
      "p-varun",
      "Varun",
      "hard",
      "hinglish",
      "male",
      { hi: "बहुत नाराज़, सदस्यता छोड़ने की धमकी", hinglish: "Bahut naraz, membership chhodne ki dhamki", en: "Very angry, threatens to quit" },
      {
        roman: "Main Varun. Aapka trainer har din protein aur package bechta hai. Main gym karne aata hoon, shopping nahi.",
        deva: "मैं वरुण। आपका ट्रेनर हर दिन प्रोटीन और पैकेज बेचता है। मैं जिम करने आता हूँ, शॉपिंग नहीं।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// Order as spec 5.1, scripted one first.
export const gymPack: Situation[] = [
  membershipRefund,
  equipmentBroken,
  peakCrowd,
  freezeMembership,
  trainerNoShow,
  pushyUpsell,
];

