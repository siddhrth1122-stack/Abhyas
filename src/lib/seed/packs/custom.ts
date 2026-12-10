import type { Action, Banned, KeywordSet, Line, Persona, Script, Situation, Text3 } from "../../types";
import { apologiseKeywords } from "../keywords";
import * as k from "./custom.keywords";
import { anitaScript, sethiScript, tiwariScript } from "./custom.scripts";

// Custom starter pack (spec 5.1): generic situations for any trade, "customer" wording (OQ-37).
// Detail as spec-clarifications 11.3. Scripted situation first.

const CREATED_AT = "2026-12-09T00:00:00.000Z"; // replaced by the insert time when a business copies the pack

type T = [hinglish: string, hinglishDeva: string, hi: string, en: string];
const t = ([hinglish, hinglishDeva, hi, en]: T): Text3 => ({ hi, hinglish, hinglishDeva, en });

// Same label, praise, miss and keywords as the seed action `apologise` (R1 4.9, spec-clarifications 11.3).
function apologise(suggestedLine: T): Action {
  return {
    id: "apologise",
    label: { hi: "माफ़ी माँगना", hinglish: "Sorry bolna", hinglishDeva: "सॉरी बोलना", en: "Apologise" },
    keywords: apologiseKeywords,
    praise: { hi: "माफ़ी अच्छे से माँगी", hinglish: "Sorry achha bola", hinglishDeva: "सॉरी अच्छा बोला", en: "You apologised well" },
    miss: { hi: "माफ़ी नहीं माँगी", hinglish: "sorry nahi bola", hinglishDeva: "सॉरी नहीं बोला", en: "you did not apologise" },
    suggestedLine: t(suggestedLine),
  };
}

function action(id: string, keywords: KeywordSet, x: { label: T; praise: T; miss: T; suggestedLine: T }): Action {
  return { id, label: t(x.label), keywords, suggestedLine: t(x.suggestedLine), praise: t(x.praise), miss: t(x.miss) };
}

function banned(id: string, phrase: { roman: string; deva: string }, keywords: KeywordSet, miss: T, suggestedLine: T): Banned {
  return { id, phrase, keywords, suggestedLine: t(suggestedLine), miss: t(miss) };
}

// description: [hi (= hinglishDeva), hinglish, en]. Voice as the generated persona rows of R1 4.2.
function persona(
  id: string,
  name: string,
  difficulty: Persona["difficulty"],
  gender: Persona["gender"],
  description: [hi: string, hinglish: string, en: string],
  opening: Line,
  script: Script | null = null,
): Persona {
  const language = difficulty === "easy" ? "en" : difficulty === "medium" ? "hi" : "hinglish";
  const englishOnly = language === "en";
  return {
    id,
    name,
    description: { hi: description[0], hinglish: description[1], hinglishDeva: description[0], en: description[2] },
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
    opening,
    script,
  };
}

const READY = ["Taiyaar ho toh 'shuru karo' boliye.", "तैयार हो तो 'शुरू करो' बोलिए।", "तैयार हों तो 'शुरू करो' बोलिए।", "When you are ready, say 'shuru karo'."];
const briefing = (b: T): Text3 => t([`${b[0]} ${READY[0]}`, `${b[1]} ${READY[1]}`, `${b[2]} ${READY[2]}`, `${b[3]} ${READY[3]}`]);

const angryCustomer: Situation = {
  id: "sit-angry-customer",
  source: "seed",
  title: t(["Naraz customer", "नाराज़ कस्टमर", "नाराज़ ग्राहक", "Angry customer"]),
  facts: [
    t([
      "Customer ko bola tha ki unka order aaj ready hoga. Woh ready nahi hai.",
      "कस्टमर को बोला था कि उनका ऑर्डर आज रेडी होगा। वो रेडी नहीं है।",
      "ग्राहक से कहा गया था कि उनका ऑर्डर आज तैयार होगा। वह तैयार नहीं है।",
      "The customer was told their order would be ready today. It is not ready.",
    ]),
    t([
      "Order kal subah 11 baje ready hoga.",
      "ऑर्डर कल सुबह ग्यारह बजे रेडी होगा।",
      "ऑर्डर कल सुबह 11 बजे तैयार होगा।",
      "The order will be ready tomorrow at 11 am.",
    ]),
    t([
      "Ready hote hi hum customer ko phone kar sakte hain.",
      "रेडी होते ही हम कस्टमर को फ़ोन कर सकते हैं।",
      "तैयार होते ही हम ग्राहक को फ़ोन कर सकते हैं।",
      "We can call the customer as soon as it is ready.",
    ]),
  ],
  briefing: briefing([
    "Customer naraz hain, unka order aaj ready nahi hua. Order kal subah 11 baje ready hoga.",
    "कस्टमर नाराज़ हैं, उनका ऑर्डर आज रेडी नहीं हुआ। ऑर्डर कल सुबह ग्यारह बजे रेडी होगा।",
    "ग्राहक नाराज़ हैं, उनका ऑर्डर आज तैयार नहीं हुआ। ऑर्डर कल सुबह 11 बजे तैयार होगा।",
    "The customer is angry because their order is not ready today. It will be ready tomorrow at 11 am.",
  ]),
  actions: [
    apologise([
      "Sorry sir, aapka order time pe ready nahi hua.",
      "सॉरी सर, आपका ऑर्डर टाइम पे रेडी नहीं हुआ।",
      "माफ़ कीजिए, आपका ऑर्डर समय पर तैयार नहीं हुआ।",
      "I am sorry your order was not ready on time.",
    ]),
    action("give_time", k.angryGiveTimeKeywords, {
      label: ["Ready hone ka time batana", "रेडी होने का टाइम बताना", "तैयार होने का समय बताना", "Give the ready time"],
      praise: ["Ready ka time achha bataya", "रेडी का टाइम अच्छा बताया", "तैयार होने का समय अच्छे से बताया", "You gave the ready time clearly"],
      miss: ["ready hone ka time nahi bataya", "रेडी होने का टाइम नहीं बताया", "तैयार होने का समय नहीं बताया", "you did not say when it will be ready"],
      suggestedLine: [
        "Sir, aapka order kal subah 11 baje tak pakka ready hoga.",
        "सर, आपका ऑर्डर कल सुबह ग्यारह बजे तक पक्का रेडी होगा।",
        "आपका ऑर्डर कल सुबह 11 बजे तक पक्का तैयार होगा।",
        "Your order will be ready by 11 am tomorrow, for sure.",
      ],
    }),
    action("call_when_ready", k.angryCallWhenReadyKeywords, {
      label: ["Ready hone par call karna", "रेडी होने पर कॉल करना", "तैयार होने पर फ़ोन करना", "Offer to call when ready"],
      praise: ["Call karne ki baat achhi thi", "कॉल करने की बात अच्छी थी", "फ़ोन करने की बात अच्छी थी", "Offering to call was good"],
      miss: [
        "ready hone par call karne ko nahi kaha",
        "रेडी होने पर कॉल करने को नहीं कहा",
        "तैयार होने पर फ़ोन करने को नहीं कहा",
        "you did not offer to call when it is ready",
      ],
      suggestedLine: [
        "Sir, ready hote hi main aapko call karke bata dunga.",
        "सर, रेडी होते ही मैं आपको कॉल करके बता दूँगा।",
        "तैयार होते ही मैं आपको फ़ोन करके बता दूँगा।",
        "I will call you as soon as it is ready.",
      ],
    }),
  ],
  banned: [
    banned(
      "shaant_ho_jaiye",
      { roman: "shaant ho jaiye", deva: "शांत हो जाइए" },
      k.angryShaantKeywords,
      [
        "'shaant ho jaiye' bola, isse customer aur naraz hota hai",
        "'शांत हो जाइए' बोला, इससे कस्टमर और नाराज़ होता है",
        "'शांत हो जाइए' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you told the customer to 'calm down', which makes customers angrier",
      ],
      [
        "Sir, aapka gussa bilkul sahi hai, main abhi theek karta hoon.",
        "सर, आपका गुस्सा बिल्कुल सही है, मैं अभी ठीक करता हूँ।",
        "आपका गुस्सा बिल्कुल सही है, मैं अभी ठीक करता हूँ।",
        "You are right to be upset. Let me put this right now.",
      ],
    ),
  ],
  personas: [
    persona("p-anita", "Anita", "easy", "female", ["व्यस्त प्रोफ़ेशनल, सिर्फ़ अंग्रेज़ी", "Busy professional, sirf English", "Busy professional, English only"], anitaScript.opening, anitaScript),
    persona("p-tiwari", "Mr. Tiwari", "medium", "male", ["वादा टूटने से नाराज़", "Vaada tootne se naraz", "Upset that a promise was broken"], tiwariScript.opening, tiwariScript),
    persona("p-sethi", "Mrs. Sethi", "hard", "female", ["छुट्टी लेकर आईं, बहुत गुस्से में", "Chhutti lekar aayi, bahut gusse mein", "Took leave to come, very angry"], sethiScript.opening, sethiScript),
  ],
  createdAt: CREATED_AT,
};

const refund: Situation = {
  id: "sit-refund",
  source: "seed",
  title: t(["Refund chahiye", "रिफ़ंड चाहिए", "पैसे वापसी की माँग", "Refund request"]),
  facts: [
    t([
      "Customer ne kal UPI se 1500 rupaye diye the aur ab paise wapas chahte hain.",
      "कस्टमर ने कल यूपीआई से पंद्रह सौ रुपये दिए थे और अब पैसे वापस चाहते हैं।",
      "ग्राहक ने कल UPI से 1500 रुपये दिए थे और अब पैसे वापस चाहते हैं।",
      "The customer paid 1,500 rupees by UPI yesterday and wants the money back.",
    ]),
    t([
      "Bill ke saath 7 din ke andar refund hota hai. Customer ke paas bill hai.",
      "बिल के साथ सात दिन के अंदर रिफ़ंड होता है। कस्टमर के पास बिल है।",
      "बिल के साथ 7 दिन के अंदर पैसे वापस होते हैं। ग्राहक के पास बिल है।",
      "Refunds are given within 7 days with the bill. The customer has the bill.",
    ]),
    t([
      "UPI refund 3 working din mein account mein aata hai.",
      "यूपीआई रिफ़ंड तीन वर्किंग दिन में अकाउंट में आता है।",
      "UPI का रिफ़ंड 3 कामकाजी दिनों में खाते में आता है।",
      "A UPI refund reaches the account in 3 working days.",
    ]),
  ],
  briefing: briefing([
    "Customer apne paise wapas chahte hain. Refund 3 working din mein account mein aayega.",
    "कस्टमर अपने पैसे वापस चाहते हैं। रिफ़ंड तीन वर्किंग दिन में अकाउंट में आएगा।",
    "ग्राहक अपने पैसे वापस चाहते हैं। रिफ़ंड 3 कामकाजी दिनों में खाते में आएगा।",
    "The customer wants their money back. The refund will reach their account in 3 working days.",
  ]),
  actions: [
    apologise([
      "Sorry sir, aapko is wajah se pareshaani hui.",
      "सॉरी सर, आपको इस वजह से परेशानी हुई।",
      "माफ़ कीजिए, आपको इस वजह से परेशानी हुई।",
      "I am sorry for the trouble this has caused you.",
    ]),
    action("check_bill", k.refundCheckBillKeywords, {
      label: ["Bill check karna", "बिल चेक करना", "बिल देखना", "Check the bill"],
      praise: ["Bill check karna achha tha", "बिल चेक करना अच्छा था", "बिल देखना अच्छा था", "Checking the bill was good"],
      miss: ["bill check nahi kiya", "बिल चेक नहीं किया", "बिल नहीं देखा", "you did not check the bill"],
      suggestedLine: [
        "Sir, apna bill dikhaiye, main abhi check kar leta hoon.",
        "सर, अपना बिल दिखाइए, मैं अभी चेक कर लेता हूँ।",
        "अपना बिल दिखाइए, मैं अभी देख लेता हूँ।",
        "Could you show me the bill? I will check it right away.",
      ],
    }),
    action("refund_timeline", k.refundTimelineKeywords, {
      label: ["Refund ka time batana", "रिफ़ंड का टाइम बताना", "रिफ़ंड का समय बताना", "Give the refund time"],
      praise: ["Refund ka time achha bataya", "रिफ़ंड का टाइम अच्छा बताया", "रिफ़ंड का समय अच्छे से बताया", "You gave the refund time clearly"],
      miss: ["refund ka time nahi bataya", "रिफ़ंड का टाइम नहीं बताया", "रिफ़ंड का समय नहीं बताया", "you did not say when the refund will arrive"],
      suggestedLine: [
        "Sir, refund 3 working din mein aapke account mein aa jayega.",
        "सर, रिफ़ंड तीन वर्किंग दिन में आपके अकाउंट में आ जाएगा।",
        "रिफ़ंड 3 कामकाजी दिनों में आपके खाते में आ जाएगा।",
        "The refund will reach your account in 3 working days.",
      ],
    }),
  ],
  banned: [
    banned(
      "refund_nahi_hota",
      { roman: "refund nahi hota", deva: "रिफ़ंड नहीं होता" },
      k.refundNahiKeywords,
      [
        "'refund nahi hota' bola, isse customer aur naraz hota hai",
        "'रिफ़ंड नहीं होता' बोला, इससे कस्टमर और नाराज़ होता है",
        "'रिफ़ंड नहीं होता' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said 'no refund', which makes customers angrier",
      ],
      [
        "Sir, aapka refund pakka hoga, main abhi process karta hoon.",
        "सर, आपका रिफ़ंड पक्का होगा, मैं अभी प्रोसेस करता हूँ।",
        "आपका रिफ़ंड पक्का होगा, मैं अभी शुरू करता हूँ।",
        "Your refund will be done. I am starting it right now.",
      ],
    ),
  ],
  personas: [
    persona("p-meera", "Meera", "easy", "female", ["स्कूल टीचर, सिर्फ़ अंग्रेज़ी", "School teacher, sirf English", "School teacher, English only"], {
      roman: "Hi, I'm Meera. I paid 1,500 rupees here yesterday, but I'd like a refund, please.",
      deva: null,
    }),
    persona("p-pandey", "Mr. Pandey", "medium", "male", ["रिटायर्ड, पैसे को लेकर सावधान", "Retired, paise ko lekar saavdhaan", "Retired, careful with money"], {
      roman: "Namaste, main Pandey. Kal yahan 1500 rupaye diye the. Mujhe mere paise wapas chahiye.",
      deva: "नमस्ते, मैं पांडे। कल यहाँ पंद्रह सौ रुपये दिए थे। मुझे मेरे पैसे वापस चाहिए।",
    }),
    persona("p-khanna", "Mrs. Khanna", "hard", "female", ["पैसे आज ही चाहिए, बहुत ज़िद्दी", "Paise aaj hi chahiye, bahut ziddi", "Wants the money today, very insistent"], {
      roman: "Main Khanna. Kal 1500 ka payment kiya tha, mujhe refund chahiye, aaj ke aaj.",
      deva: "मैं खन्ना। कल पंद्रह सौ का पेमेंट किया था, मुझे रिफ़ंड चाहिए, आज के आज।",
    }),
  ],
  createdAt: CREATED_AT,
};

const longWait: Situation = {
  id: "sit-long-wait",
  source: "seed",
  title: t(["Lamba wait", "लंबा वेट", "लंबा इंतज़ार", "Long wait"]),
  facts: [
    t([
      "Customer 40 minute se wait kar rahe hain.",
      "कस्टमर चालीस मिनट से वेट कर रहे हैं।",
      "ग्राहक 40 मिनट से इंतज़ार कर रहे हैं।",
      "The customer has been waiting for 40 minutes.",
    ]),
    t([
      "Unka number 10 minute mein aayega.",
      "उनका नंबर दस मिनट में आएगा।",
      "उनका नंबर 10 मिनट में आएगा।",
      "Their turn will come in 10 minutes.",
    ]),
    t([
      "Baithne ki jagah aur peene ka paani hai.",
      "बैठने की जगह और पीने का पानी है।",
      "बैठने की जगह और पीने का पानी है।",
      "There is seating and drinking water.",
    ]),
  ],
  briefing: briefing([
    "Customer 40 minute se wait kar rahe hain. Unka number 10 minute mein aayega.",
    "कस्टमर चालीस मिनट से वेट कर रहे हैं। उनका नंबर दस मिनट में आएगा।",
    "ग्राहक 40 मिनट से इंतज़ार कर रहे हैं। उनका नंबर 10 मिनट में आएगा।",
    "The customer has been waiting for 40 minutes. Their turn will come in 10 minutes.",
  ]),
  actions: [
    apologise([
      "Sorry sir, aapko itna wait karna pada.",
      "सॉरी सर, आपको इतना वेट करना पड़ा।",
      "माफ़ कीजिए, आपको इतना इंतज़ार करना पड़ा।",
      "I am sorry you have had to wait so long.",
    ]),
    action("give_wait_time", k.waitTimeKeywords, {
      label: ["Wait ka time batana", "वेट का टाइम बताना", "इंतज़ार का समय बताना", "Give the waiting time"],
      praise: ["Wait ka time achha bataya", "वेट का टाइम अच्छा बताया", "इंतज़ार का समय अच्छे से बताया", "You gave the waiting time clearly"],
      miss: ["wait ka time nahi bataya", "वेट का टाइम नहीं बताया", "इंतज़ार का समय नहीं बताया", "you did not say how long the wait is"],
      suggestedLine: [
        "Sir, aapka number bas 10 minute mein aa jayega.",
        "सर, आपका नंबर बस दस मिनट में आ जाएगा।",
        "आपका नंबर बस 10 मिनट में आ जाएगा।",
        "Your turn will come in just 10 minutes.",
      ],
    }),
    action("offer_seat_water", k.waitSeatWaterKeywords, {
      label: ["Baithne aur paani ko kehna", "बैठने और पानी को कहना", "बैठने और पानी को कहना", "Offer a seat and water"],
      praise: ["Baithne aur paani ki baat achhi thi", "बैठने और पानी की बात अच्छी थी", "बैठने और पानी की बात अच्छी थी", "Offering a seat and water was good"],
      miss: ["baithne ya paani ko nahi kaha", "बैठने या पानी को नहीं कहा", "बैठने या पानी को नहीं कहा", "you did not offer a seat or water"],
      suggestedLine: [
        "Sir, tab tak yahan baithiye, main aapke liye paani laata hoon.",
        "सर, तब तक यहाँ बैठिए, मैं आपके लिए पानी लाता हूँ।",
        "तब तक यहाँ बैठिए, मैं आपके लिए पानी लाता हूँ।",
        "Please have a seat here. I will get you some water.",
      ],
    }),
  ],
  banned: [
    banned(
      "thoda_wait",
      { roman: "thoda wait kariye", deva: "थोड़ा वेट करिए" },
      k.waitThodaKeywords,
      [
        "'thoda wait kariye' bola, isse customer aur naraz hota hai",
        "'थोड़ा वेट करिए' बोला, इससे कस्टमर और नाराज़ होता है",
        "'थोड़ा वेट करिए' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said 'wait a bit' without a time, which makes customers angrier",
      ],
      [
        "Sir, main abhi pata karke exact time batata hoon.",
        "सर, मैं अभी पता करके एग्ज़ैक्ट टाइम बताता हूँ।",
        "मैं अभी पता करके सही समय बताता हूँ।",
        "Let me check and tell you the exact time.",
      ],
    ),
  ],
  personas: [
    persona("p-iyer", "Mr. Iyer", "easy", "male", ["लंच ब्रेक पर, सिर्फ़ अंग्रेज़ी", "Lunch break par, sirf English", "On a lunch break, English only"], {
      roman: "Hi, I'm Mr. Iyer. I've been waiting for 40 minutes. I'm on my lunch break. How much longer?",
      deva: null,
    }),
    persona("p-singh", "Mrs. Singh", "medium", "female", ["बुज़ुर्ग माँ के साथ", "Buzurg maa ke saath", "With her elderly mother"], {
      roman: "Namaste, main Singh. Hum 40 minute se baithe hain, saath mein meri maa bhi hain. Aur kitni der?",
      deva: "नमस्ते, मैं सिंह। हम चालीस मिनट से बैठे हैं, साथ में मेरी माँ भी हैं। और कितनी देर?",
    }),
    persona("p-ahuja", "Mr. Ahuja", "hard", "male", ["जल्दी मीटिंग है, बहुत बेसब्र", "Jaldi meeting hai, bahut besabr", "Has a meeting soon, very impatient"], {
      roman: "Main Ahuja. 40 minute ho gaye, koi dekh hi nahi raha. Meri meeting hai, jaldi karo.",
      deva: "मैं आहूजा। चालीस मिनट हो गए, कोई देख ही नहीं रहा। मेरी मीटिंग है, जल्दी करो।",
    }),
  ],
  createdAt: CREATED_AT,
};

const wrongItem: Situation = {
  id: "sit-wrong-item",
  source: "seed",
  title: t(["Galat item mila", "गलत आइटम मिला", "गलत सामान मिला", "Wrong item given"]),
  facts: [
    t([
      "Customer ko galat item de diya gaya.",
      "कस्टमर को गलत आइटम दे दिया गया।",
      "ग्राहक को गलत सामान दे दिया गया।",
      "The customer was given the wrong item.",
    ]),
    t([
      "Sahi item stock mein hai aur 15 minute mein mil jayega.",
      "सही आइटम स्टॉक में है और पंद्रह मिनट में मिल जाएगा।",
      "सही सामान स्टॉक में है और 15 मिनट में मिल जाएगा।",
      "The right item is in stock and can be ready in 15 minutes.",
    ]),
    t([
      "Badalne ka koi charge nahi hai.",
      "बदलने का कोई चार्ज नहीं है।",
      "बदलने का कोई पैसा नहीं लगता।",
      "There is no charge for the exchange.",
    ]),
  ],
  briefing: briefing([
    "Customer ko galat item mila. Sahi item 15 minute mein mil jayega.",
    "कस्टमर को गलत आइटम मिला। सही आइटम पंद्रह मिनट में मिल जाएगा।",
    "ग्राहक को गलत सामान मिला। सही सामान 15 मिनट में मिल जाएगा।",
    "The customer was given the wrong item. The right one will be ready in 15 minutes.",
  ]),
  actions: [
    apologise([
      "Sorry sir, aapko galat item de diya gaya.",
      "सॉरी सर, आपको गलत आइटम दे दिया गया।",
      "माफ़ कीजिए, आपको गलत सामान दे दिया गया।",
      "I am sorry, you were given the wrong item.",
    ]),
    action("check_order", k.wrongCheckOrderKeywords, {
      label: ["Order check karna", "ऑर्डर चेक करना", "ऑर्डर जाँचना", "Check the order"],
      praise: ["Order check karna achha tha", "ऑर्डर चेक करना अच्छा था", "ऑर्डर जाँचना अच्छा था", "Checking the order was good"],
      miss: ["order check nahi kiya", "ऑर्डर चेक नहीं किया", "ऑर्डर नहीं जाँचा", "you did not check the order"],
      suggestedLine: [
        "Sir, main abhi aapka order check kar leta hoon.",
        "सर, मैं अभी आपका ऑर्डर चेक कर लेता हूँ।",
        "मैं अभी आपका ऑर्डर देख लेता हूँ।",
        "Let me check your order right now.",
      ],
    }),
    action("give_right_item", k.wrongRightItemKeywords, {
      label: ["Sahi item dena", "सही आइटम देना", "सही सामान देना", "Give the right item"],
      praise: ["Sahi item dena achha tha", "सही आइटम देना अच्छा था", "सही सामान देना अच्छा था", "Offering the right item was good"],
      miss: ["sahi item dene ko nahi kaha", "सही आइटम देने को नहीं कहा", "सही सामान देने को नहीं कहा", "you did not offer the right item"],
      suggestedLine: [
        "Sir, hum aapko sahi item de dete hain, koi charge nahi.",
        "सर, हम आपको सही आइटम दे देते हैं, कोई चार्ज नहीं।",
        "हम आपको सही सामान दे देते हैं, कोई पैसा नहीं लगेगा।",
        "We will give you the right item, at no extra charge.",
      ],
    }),
    action("give_time", k.wrongTimeKeywords, {
      label: ["Kitni der, yeh batana", "कितनी देर, ये बताना", "कितनी देर लगेगी, यह बताना", "Say how long it takes"],
      praise: ["Time achha bataya", "टाइम अच्छा बताया", "समय अच्छे से बताया", "You gave the time clearly"],
      miss: ["kitni der lagegi, yeh nahi bataya", "कितनी देर लगेगी, ये नहीं बताया", "कितनी देर लगेगी, यह नहीं बताया", "you did not say how long it will take"],
      suggestedLine: [
        "Sir, sahi item 15 minute mein aapke haath mein hoga.",
        "सर, सही आइटम पंद्रह मिनट में आपके हाथ में होगा।",
        "सही सामान 15 मिनट में आपके हाथ में होगा।",
        "You will have the right item in 15 minutes.",
      ],
    }),
  ],
  banned: [
    banned(
      "aapne_galat_bola",
      { roman: "aapne hi galat bola tha", deva: "आपने ही गलत बोला था" },
      k.wrongBlameKeywords,
      [
        "'aapne hi galat bola tha' bola, isse customer aur naraz hota hai",
        "'आपने ही गलत बोला था' बोला, इससे कस्टमर और नाराज़ होता है",
        "'आपने ही गलत बोला था' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you blamed the customer, which makes customers angrier",
      ],
      [
        "Sir, jo bhi hua, main abhi theek karta hoon.",
        "सर, जो भी हुआ, मैं अभी ठीक करता हूँ।",
        "जो भी हुआ, मैं अभी ठीक करता हूँ।",
        "Whatever happened, I will put it right now.",
      ],
    ),
  ],
  personas: [
    persona("p-thomas", "Mr. Thomas", "easy", "male", ["चेन्नई से आए, सिर्फ़ अंग्रेज़ी", "Chennai se aaye, sirf English", "Visiting from Chennai, English only"], {
      roman: "Hello, I'm Thomas. I was given the wrong item. This isn't what I asked for.",
      deva: null,
    }),
    persona("p-chaudhary", "Mrs. Chaudhary", "medium", "female", ["तोहफ़े के लिए लिया, परेशान", "Tohfe ke liye liya, pareshaan", "Bought it as a gift, worried"], {
      roman: "Namaste, main Chaudhary. Yeh galat saamaan diya hai aapne. Shaam ko tohfa dena hai, ab kya karoon?",
      deva: "नमस्ते, मैं चौधरी। ये गलत सामान दिया है आपने। शाम को तोहफ़ा देना है, अब क्या करूँ?",
    }),
    persona("p-arora", "Mr. Arora", "hard", "male", ["आज दूसरी बार आए, बहुत चिढ़े हुए", "Aaj doosri baar aaye, bahut chidhe hue", "Second trip today, very annoyed"], {
      roman: "Main Arora. Galat item de diya aapne, aur main aaj doosri baar aaya hoon. Yeh kya tareeka hai?",
      deva: "मैं अरोड़ा। गलत आइटम दे दिया आपने, और मैं आज दूसरी बार आया हूँ। ये क्या तरीका है?",
    }),
  ],
  createdAt: CREATED_AT,
};

const priceQuestion: Situation = {
  id: "sit-price-question",
  source: "seed",
  title: t(["Price par sawaal", "प्राइस पर सवाल", "दाम पर सवाल", "Question about the price"]),
  facts: [
    t([
      "Customer kehte hain ki pichhli baar price 400 rupaye tha. Ab 450 rupaye hai.",
      "कस्टमर कहते हैं कि पिछली बार प्राइस चार सौ रुपये था। अब चार सौ पचास रुपये है।",
      "ग्राहक कहते हैं कि पिछली बार दाम 400 रुपये था। अब 450 रुपये है।",
      "The customer says the price was 400 rupees last time. It is now 450 rupees.",
    ]),
    t([
      "Price 1 December se badha hai. Nayi rate list counter par lagi hai.",
      "प्राइस एक दिसंबर से बढ़ा है। नई रेट लिस्ट काउंटर पर लगी है।",
      "दाम 1 दिसंबर से बढ़ा है। नई रेट लिस्ट काउंटर पर लगी है।",
      "The price went up on 1 December. The new rate list is on the counter.",
    ]),
    t([
      "350 rupaye ka ek sasta option bhi hai.",
      "तीन सौ पचास रुपये का एक सस्ता ऑप्शन भी है।",
      "350 रुपये का एक सस्ता विकल्प भी है।",
      "There is also a cheaper option for 350 rupees.",
    ]),
  ],
  briefing: briefing([
    "Customer naye price par sawaal kar rahe hain. Price 1 December se 450 hai, 350 ka sasta option bhi hai.",
    "कस्टमर नए प्राइस पर सवाल कर रहे हैं। प्राइस एक दिसंबर से चार सौ पचास है, तीन सौ पचास का सस्ता ऑप्शन भी है।",
    "ग्राहक नए दाम पर सवाल कर रहे हैं। दाम 1 दिसंबर से 450 रुपये है, 350 रुपये का सस्ता विकल्प भी है।",
    "The customer is asking about the new price. It is 450 rupees since 1 December, and a 350 rupee option exists.",
  ]),
  actions: [
    apologise([
      "Sorry sir, price badalne ki baat pehle nahi batayi gayi.",
      "सॉरी सर, प्राइस बदलने की बात पहले नहीं बताई गई।",
      "माफ़ कीजिए, दाम बदलने की बात पहले नहीं बताई गई।",
      "I am sorry nobody told you about the price change.",
    ]),
    action("explain_price", k.priceExplainKeywords, {
      label: ["Naya price samjhana", "नया प्राइस समझाना", "नया दाम समझाना", "Explain the new price"],
      praise: ["Naya price achha samjhaya", "नया प्राइस अच्छा समझाया", "नया दाम अच्छे से समझाया", "You explained the new price well"],
      miss: ["naya price nahi samjhaya", "नया प्राइस नहीं समझाया", "नया दाम नहीं समझाया", "you did not explain the new price"],
      suggestedLine: [
        "Sir, 1 December se rate badha hai, ab yeh 450 ka hai.",
        "सर, एक दिसंबर से रेट बढ़ा है, अब ये चार सौ पचास का है।",
        "1 दिसंबर से दाम बढ़ा है, अब यह 450 रुपये का है।",
        "Prices went up on 1 December, so it is now 450 rupees.",
      ],
    }),
    action("show_rate_list", k.priceRateListKeywords, {
      label: ["Rate list dikhana", "रेट लिस्ट दिखाना", "रेट लिस्ट दिखाना", "Show the rate list"],
      praise: ["Rate list dikhana achha tha", "रेट लिस्ट दिखाना अच्छा था", "रेट लिस्ट दिखाना अच्छा था", "Showing the rate list was good"],
      miss: ["rate list nahi dikhayi", "रेट लिस्ट नहीं दिखाई", "रेट लिस्ट नहीं दिखाई", "you did not show the rate list"],
      suggestedLine: [
        "Sir, yeh dekhiye, nayi rate list counter par lagi hai.",
        "सर, ये देखिए, नई रेट लिस्ट काउंटर पर लगी है।",
        "यह देखिए, नई रेट लिस्ट काउंटर पर लगी है।",
        "Here is the new rate list, on the counter.",
      ],
    }),
    action("offer_cheaper", k.priceCheaperKeywords, {
      label: ["Sasta option batana", "सस्ता ऑप्शन बताना", "सस्ता विकल्प बताना", "Offer a cheaper option"],
      praise: ["Sasta option batana achha tha", "सस्ता ऑप्शन बताना अच्छा था", "सस्ता विकल्प बताना अच्छा था", "Offering a cheaper option was good"],
      miss: ["sasta option nahi bataya", "सस्ता ऑप्शन नहीं बताया", "सस्ता विकल्प नहीं बताया", "you did not offer the cheaper option"],
      suggestedLine: [
        "Sir, chahein toh 350 wala option bhi hai, woh sasta hai.",
        "सर, चाहें तो तीन सौ पचास वाला ऑप्शन भी है, वो सस्ता है।",
        "चाहें तो 350 रुपये वाला विकल्प भी है, वह सस्ता है।",
        "If you like, there is also a cheaper option for 350 rupees.",
      ],
    }),
  ],
  banned: [
    banned(
      "lena_hai_toh_lo",
      { roman: "lena hai toh lo", deva: "लेना है तो लो" },
      k.priceLenaHaiKeywords,
      [
        "'lena hai toh lo' bola, isse customer aur naraz hota hai",
        "'लेना है तो लो' बोला, इससे कस्टमर और नाराज़ होता है",
        "'लेना है तो लो' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said 'take it or leave it', which makes customers angrier",
      ],
      [
        "Sir, main aapko poori baat samjhata hoon.",
        "सर, मैं आपको पूरी बात समझाता हूँ।",
        "मैं आपको पूरी बात समझाता हूँ।",
        "Let me explain the price to you properly.",
      ],
    ),
  ],
  personas: [
    persona("p-lakshmi", "Lakshmi", "easy", "female", ["पुरानी कस्टमर, सिर्फ़ अंग्रेज़ी", "Purani customer, sirf English", "Regular customer, English only"], {
      roman: "Hi, I'm Lakshmi. Last time this was 400 rupees, now it says 450. Why the change?",
      deva: null,
    }),
    persona("p-dubey", "Mr. Dubey", "medium", "male", ["एक एक रुपया गिनते हैं", "Ek ek rupaya ginte hain", "Counts every rupee"], {
      roman: "Namaste, main Dubey. Pichhli baar 400 rupaye diye the, aaj 450 kaise ho gaye?",
      deva: "नमस्ते, मैं दुबे। पिछली बार चार सौ रुपये दिए थे, आज चार सौ पचास कैसे हो गए?",
    }),
    persona("p-bhatia", "Mrs. Bhatia", "hard", "female", ["सोचती हैं कि ठगी हो रही है", "Sochti hain ki thagi ho rahi hai", "Thinks she is being cheated"], {
      roman: "Main Bhatia. Pichhli baar 400 tha, aaj 450? Aap log mujhe bevakoof samajhte ho kya?",
      deva: "मैं भाटिया। पिछली बार चार सौ था, आज चार सौ पचास? आप लोग मुझे बेवकूफ़ समझते हो क्या?",
    }),
  ],
  createdAt: CREATED_AT,
};

const complaint: Situation = {
  id: "sit-complaint",
  source: "seed",
  title: t(["Staff ke behaviour ki shikayat", "स्टाफ़ के बिहेवियर की शिकायत", "स्टाफ़ के व्यवहार की शिकायत", "Complaint about staff behaviour"]),
  facts: [
    t([
      "Customer kehte hain ki kal ek staff ne unse badtameezi se baat ki.",
      "कस्टमर कहते हैं कि कल एक स्टाफ़ ने उनसे बदतमीज़ी से बात की।",
      "ग्राहक कहते हैं कि कल एक स्टाफ़ ने उनसे बदतमीज़ी से बात की।",
      "The customer says a staff member was rude to them yesterday.",
    ]),
    t([
      "Shikayat register mein likhi jaati hai aur owner tak jaati hai.",
      "शिकायत रजिस्टर में लिखी जाती है और ओनर तक जाती है।",
      "शिकायत रजिस्टर में लिखी जाती है और मालिक तक जाती है।",
      "Complaints are written in the register and go to the owner.",
    ]),
    t([
      "Owner kal shaam tak customer ko phone karte hain.",
      "ओनर कल शाम तक कस्टमर को फ़ोन करते हैं।",
      "मालिक कल शाम तक ग्राहक को फ़ोन करते हैं।",
      "The owner calls the customer back by tomorrow evening.",
    ]),
  ],
  briefing: briefing([
    "Customer staff ke behaviour se naraz hain. Shikayat likhiye, owner kal shaam tak call karenge.",
    "कस्टमर स्टाफ़ के बिहेवियर से नाराज़ हैं। शिकायत लिखिए, ओनर कल शाम तक कॉल करेंगे।",
    "ग्राहक स्टाफ़ के व्यवहार से नाराज़ हैं। शिकायत लिखिए, मालिक कल शाम तक फ़ोन करेंगे।",
    "The customer is upset about a staff member's behaviour. Write down the complaint; the owner will call by tomorrow evening.",
  ]),
  actions: [
    apologise([
      "Sorry sir, aapke saath aisa vyavhaar nahi hona chahiye tha.",
      "सॉरी सर, आपके साथ ऐसा व्यवहार नहीं होना चाहिए था।",
      "माफ़ कीजिए, आपके साथ ऐसा व्यवहार नहीं होना चाहिए था।",
      "I am sorry. You should never have been treated that way.",
    ]),
    action("note_complaint", k.complaintNoteKeywords, {
      label: ["Shikayat likhna", "शिकायत लिखना", "शिकायत लिखना", "Write down the complaint"],
      praise: ["Shikayat likhna achha tha", "शिकायत लिखना अच्छा था", "शिकायत लिखना अच्छा था", "Writing down the complaint was good"],
      miss: ["shikayat nahi likhi", "शिकायत नहीं लिखी", "शिकायत नहीं लिखी", "you did not write down the complaint"],
      suggestedLine: [
        "Sir, main aapki shikayat abhi register mein likh leta hoon.",
        "सर, मैं आपकी शिकायत अभी रजिस्टर में लिख लेता हूँ।",
        "मैं आपकी शिकायत अभी रजिस्टर में लिख लेता हूँ।",
        "Let me write your complaint down in the register now.",
      ],
    }),
    action("tell_owner", k.complaintTellOwnerKeywords, {
      label: ["Owner ko batana", "ओनर को बताना", "मालिक को बताना", "Tell the owner"],
      praise: ["Owner ko batane ki baat achhi thi", "ओनर को बताने की बात अच्छी थी", "मालिक को बताने की बात अच्छी थी", "Promising to tell the owner was good"],
      miss: ["owner ko batane ko nahi kaha", "ओनर को बताने को नहीं कहा", "मालिक को बताने को नहीं कहा", "you did not say you would tell the owner"],
      suggestedLine: [
        "Sir, main yeh baat aaj hi owner ko bataunga.",
        "सर, मैं ये बात आज ही ओनर को बताऊँगा।",
        "मैं यह बात आज ही मालिक को बताऊँगा।",
        "I will tell the owner about this today.",
      ],
    }),
    action("call_back", k.complaintCallBackKeywords, {
      label: ["Call back ka time batana", "कॉल बैक का टाइम बताना", "वापस फ़ोन का समय बताना", "Give a call-back time"],
      praise: ["Call back ka time achha bataya", "कॉल बैक का टाइम अच्छा बताया", "वापस फ़ोन का समय अच्छे से बताया", "Giving a call-back time was good"],
      miss: ["call back ka time nahi bataya", "कॉल बैक का टाइम नहीं बताया", "वापस फ़ोन का समय नहीं बताया", "you did not say when the owner would call"],
      suggestedLine: [
        "Sir, owner kal shaam tak aapko khud call karenge.",
        "सर, ओनर कल शाम तक आपको खुद कॉल करेंगे।",
        "मालिक कल शाम तक आपको खुद फ़ोन करेंगे।",
        "The owner will call you by tomorrow evening.",
      ],
    }),
  ],
  banned: [
    banned(
      "aisa_nahi_ho_sakta",
      { roman: "aisa ho hi nahi sakta", deva: "ऐसा हो ही नहीं सकता" },
      k.complaintDenyKeywords,
      [
        "'aisa ho hi nahi sakta' bola, isse customer aur naraz hota hai",
        "'ऐसा हो ही नहीं सकता' बोला, इससे कस्टमर और नाराज़ होता है",
        "'ऐसा हो ही नहीं सकता' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said 'that cannot be true', which makes customers angrier",
      ],
      [
        "Sir, main aapki baat poori sunta hoon aur dekhta hoon.",
        "सर, मैं आपकी बात पूरी सुनता हूँ और देखता हूँ।",
        "मैं आपकी बात पूरी सुनता हूँ और देखता हूँ।",
        "I hear you, and I will look into it fully.",
      ],
    ),
  ],
  personas: [
    persona("p-dsouza", "Ms. D'Souza", "easy", "female", ["पुरानी कस्टमर, सिर्फ़ अंग्रेज़ी", "Purani customer, sirf English", "Regular customer, English only"], {
      roman: "Hi, I'm Ms. D'Souza. One of your staff was very rude to me yesterday. I want to complain.",
      deva: null,
    }),
    persona("p-mehta", "Mr. Mehta", "medium", "male", ["बुज़ुर्ग, अपमानित महसूस", "Buzurg, apmaanit mehsoos", "Elderly, feels insulted"], {
      roman: "Namaste, main Mehta. Kal aapke ek ladke ne mujhse bahut badtameezi se baat ki. Yeh theek nahi hai.",
      deva: "नमस्ते, मैं मेहता। कल आपके एक लड़के ने मुझसे बहुत बदतमीज़ी से बात की। ये ठीक नहीं है।",
    }),
    persona("p-grewal", "Mrs. Grewal", "hard", "female", ["सख़्त कार्रवाई चाहती हैं, बहुत गुस्से में", "Sakht action chahti hain, bahut gusse mein", "Wants strict action, very angry"], {
      roman: "Main Grewal. Kal aapke staff ne mujhse bahut rudely baat ki. Mujhe owner se baat karni hai, abhi.",
      deva: "मैं ग्रेवाल। कल आपके स्टाफ़ ने मुझसे बहुत रूडली बात की। मुझे ओनर से बात करनी है, अभी।",
    }),
  ],
  createdAt: CREATED_AT,
};

export const customPack: Situation[] = [angryCustomer, refund, longWait, wrongItem, priceQuestion, complaint];
