import type { Action, Difficulty, KeywordSet, Lang, Line, Persona, Script, Situation, Text3 } from "../../types";
import { apologiseKeywords } from "../keywords";

// Salon & spa starter pack (spec 5.1), written to the detail of spec-clarifications 11.3 (hotel model).
// Order as spec 5.1, scripted one first. "Customer" wording for a non-Hotel type (spec OQ-37, AC-63).
// The scripted situation has the full round-1 script set (R1 4.6, 4.7); the other five have script null (LLM).

const CREATED_AT = "2026-12-10T00:00:00.000Z";

// Text3 in the order hi, hinglish, hinglishDeva, en.
function t(hi: string, hinglish: string, hinglishDeva: string, en: string): Text3 {
  return { hi, hinglish, hinglishDeva, en };
}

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

export const salonOtherStylistKeywords: KeywordSet = {
  roman: [
    "anjali", "doosri stylist", "dusri stylist", "another stylist", "other stylist", "different stylist", "15 minute",
    "15 minutes", "15 min", "pandrah minute", "fifteen minutes",
  ],
  deva: ["अंजलि", "अंजली", "दूसरी स्टाइलिस्ट", "15 मिनट", "पंद्रह मिनट", "पन्द्रह मिनट"],
};

export const salonNextSlotKeywords: KeywordSet = {
  roman: [
    "5 30", "saadhe paanch", "sadhe paanch", "sadhe panch", "saade paanch", "saadhe 5", "sadhe 5", "half past five",
    "five thirty", "next slot", "agla slot", "agle slot", "baad ka slot",
  ],
  deva: ["साढ़े पांच", "साढ़े 5", "अगला स्लॉट", "अगले स्लॉट", "बाद का स्लॉट"],
};

export const salonOfferDrinkKeywords: KeywordSet = {
  roman: [
    "chai", "chaay", "tea", "coffee", "paani", "pani", "water", "kuch peeyenge", "kuch lenge", "a drink",
    "something to drink",
  ],
  deva: ["चाय", "कॉफी", "कॉफ़ी", "पानी", "कुछ पिएंगे", "कुछ पीएंगे", "कुछ लेंगे"],
};

export const salonAapkiGaltiKeywords: KeywordSet = {
  roman: [
    "aapki galti", "apki galti", "aap ki galti", "aapki hi galti", "your fault", "your mistake", "aap late aaye",
    "aap hi late", "you were late", "you came late",
  ],
  deva: ["आपकी गलती", "आप की गलती", "आपकी ही गलती", "आप लेट आए", "आप लेट आये", "आप ही लेट"],
};

export const salonAskWhatWrongKeywords: KeywordSet = {
  roman: [
    "kya pasand nahi", "kya galat", "kaunsa hissa", "kaun sa hissa", "kaisa chahiye", "kaisa chahte", "which part",
    "what went wrong", "what would you like", "what is wrong", "show me",
  ],
  deva: ["क्या पसंद नहीं", "क्या गलत", "कौनसा हिस्सा", "कौन सा हिस्सा", "कैसा चाहिए", "कैसा चाहते"],
};

export const salonFreeFixKeywords: KeywordSet = {
  roman: [
    "free mein", "free me", "free of charge", "for free", "free correction", "free fix", "muft", "muft mein",
    "no charge", "koi charge nahi", "charge nahi", "paisa nahi", "paise nahi",
  ],
  deva: ["फ्री में", "फ्री करेक्शन", "मुफ्त", "कोई चार्ज नहीं", "चार्ज नहीं", "पैसा नहीं", "पैसे नहीं"],
};

export const salonSeniorStylistKeywords: KeywordSet = {
  roman: ["reena", "rina", "senior", "senior stylist", "experienced stylist", "best stylist"],
  deva: ["रीना", "सीनियर", "सीनियर स्टाइलिस्ट"],
};

export const salonBaalBadhJayengeKeywords: KeywordSet = {
  roman: [
    "baal badh jayenge", "bal badh jayenge", "baal badh jaenge", "baal badh jaayenge", "badh jayenge", "grow back",
    "grows back", "will grow back",
  ],
  deva: ["बाल बढ़ जाएंगे", "बढ़ जाएंगे", "बढ़ जायेंगे"],
};

export const salonExplainChargeKeywords: KeywordSet = {
  roman: [
    "lambe baal", "lambe baalon", "lambe balon", "long hair", "300", "teen sau", "three hundred", "extra charge",
    "extra lagta",
  ],
  deva: ["लंबे बाल", "लंबे बालों", "300", "तीन सौ", "एक्स्ट्रा चार्ज", "एक्स्ट्रा लगता"],
};

export const salonHonourQuoteKeywords: KeywordSet = {
  roman: ["1200", "1 200", "barah sau", "baarah sau", "twelve hundred", "quoted price", "price you were quoted", "jo bataya"],
  deva: ["1200", "बारह सौ", "जो बताया"],
};

export const salonRateYahiHaiKeywords: KeywordSet = {
  roman: [
    "rate yahi hai", "yahi rate hai", "price yahi hai", "yahi price hai", "rate toh yahi", "rate fixed hai",
    "that is the price", "that is our price", "price is fixed",
  ],
  deva: ["रेट यही है", "यही रेट है", "दाम यही है", "यही दाम है", "रेट फिक्स है"],
};

export const salonNewTimeKeywords: KeywordSet = {
  roman: ["12 baje", "barah baje", "baarah baje", "12 bje", "12 pm", "12 noon", "twelve", "noon", "kiran"],
  deva: ["12 बजे", "बारह बजे", "12 पीएम", "किरण"],
};

export const salonDiscountKeywords: KeywordSet = {
  roman: ["discount", "10 percent", "das percent", "ten percent", "10 off", "percent off", "chhoot", "chhut"],
  deva: ["डिस्काउंट", "छूट", "10 प्रतिशत", "दस प्रतिशत", "10 परसेंट", "दस परसेंट"],
};

export const salonAnotherDayKeywords: KeywordSet = {
  roman: ["kal", "tomorrow", "doosre din", "dusre din", "another day", "any other day", "reschedule", "kisi aur din"],
  deva: ["कल", "दूसरे दिन", "किसी और दिन", "रीशेड्यूल"],
};

export const salonSystemKiGaltiKeywords: KeywordSet = {
  roman: [
    "system ki galti", "system ka problem", "system ki problem", "computer ki galti", "software ki galti",
    "system error", "system mistake",
  ],
  deva: ["सिस्टम की गलती", "सिस्टम का प्रॉब्लम", "सिस्टम की प्रॉब्लम", "कंप्यूटर की गलती"],
};

export const salonPatchTestKeywords: KeywordSet = {
  roman: ["patch test", "patch", "skin test", "test karte", "test kar", "test karenge", "48 ghante", "48 hours"],
  deva: ["पैच टेस्ट", "पैच", "स्किन टेस्ट", "टेस्ट करते", "टेस्ट कर", "टेस्ट करेंगे", "48 घंटे", "अड़तालीस घंटे"],
};

export const salonIngredientsKeywords: KeywordSet = {
  roman: ["ingredients", "ingredient", "pack dikha", "pack par", "pack pe", "box par", "label", "listed"],
  deva: ["इंग्रीडिएंट्स", "इंग्रीडिएंट", "सामग्री", "पैक पर", "पैक पे", "पैक दिखा", "लेबल"],
};

export const salonGentleColourKeywords: KeywordSet = {
  roman: ["ammonia", "ammonia free", "bina ammonia", "without ammonia", "gentle", "mild", "halka colour", "herbal"],
  deva: ["अमोनिया", "अमोनिया फ्री", "बिना अमोनिया", "हल्का कलर", "हर्बल"],
};

export const salonStopAnytimeKeywords: KeywordSet = {
  roman: ["rok denge", "rok dete", "turant rok", "band kar denge", "stop", "we will stop", "jalan ho", "khujli ho"],
  deva: ["रोक देंगे", "रोक देते", "तुरंत रोक", "बंद कर देंगे", "स्टॉप", "जलन हो", "खुजली हो"],
};

export const salonSkipPatchTestKeywords: KeywordSet = {
  roman: [
    "patch test ki zaroorat nahi", "patch test ki koi zaroorat nahi", "patch test nahi chahiye", "patch test nahi karna",
    "patch test rehne do", "bina patch test", "skip the patch test", "no need for a patch test", "no need for patch test",
  ],
  deva: ["पैच टेस्ट की ज़रूरत नहीं", "पैच टेस्ट की जरूरत नहीं", "पैच टेस्ट नहीं चाहिए", "पैच टेस्ट नहीं करना", "पैच टेस्ट रहने दो", "बिना पैच टेस्ट"],
};

export const salonKuchNahiHogaKeywords: KeywordSet = {
  roman: ["kuch nahi hoga", "kuchh nahi hoga", "kuch nahi hota", "nothing will happen"],
  deva: ["कुछ नहीं होगा", "कुछ नहीं होता"],
};

export const salonWaitingListKeywords: KeywordSet = {
  roman: [
    "waiting list", "waitlist", "wait list", "naam likh", "number le", "number de dijiye", "call karenge",
    "phone karenge", "call you", "slot khulte", "cancellation",
  ],
  deva: ["वेटिंग लिस्ट", "प्रतीक्षा सूची", "नाम लिख", "नंबर ले", "नंबर दे दीजिए", "कॉल करेंगे", "फोन करेंगे", "स्लॉट खुलते", "जगह खुलते", "कैंसलेशन"],
};

export const salonTomorrowSlotKeywords: KeywordSet = {
  roman: ["kal", "kal subah", "tomorrow", "10 baje", "das baje", "10 am", "ten am", "subah"],
  deva: ["कल", "कल सुबह", "10 बजे", "दस बजे", "सुबह"],
};

export const salonKuchNahiHoSaktaKeywords: KeywordSet = {
  roman: [
    "kuch nahi ho sakta", "kuchh nahi ho sakta", "kuch nahi kar sakte", "nothing we can do", "nothing i can do",
    "not possible", "booking ke bina nahi",
  ],
  deva: ["कुछ नहीं हो सकता", "कुछ नहीं कर सकते", "बुकिंग के बिना नहीं"],
};

// --- Scripts of the scripted situation (R1 4.6, 4.7 shape). Hindi and Hinglish lines: Roman caption plus Devanagari. ---

export const pereiraScript: Script = {
  opening: { roman: "Hi, I'm Ms. Pereira. I had a 4 o'clock haircut. Sorry, the traffic was terrible. Can I still get it done?", deva: null },
  pushbacks: [{ roman: "Oh no, my slot is gone? I really need this haircut today. What can you do?", deva: null }],
  escalations: [
    { roman: "My fault? I did say sorry. That is not a nice way to talk.", deva: null },
    { roman: "Honestly, I expected better. I might not come back here.", deva: null },
  ],
  insist: { roman: "Sorry, I'm not sure I follow. What are my options today?", deva: null },
  acceptance: { roman: "Lovely, that works for me. Thank you for sorting it out.", deva: null },
  unhappyClose: { roman: "Never mind. I'll find another salon.", deva: null },
  silenceNudge: { roman: "Hello? Are you still there?", deva: null },
  unclear: { roman: "Sorry, I didn't quite catch that. Could you say it again?", deva: null },
  interrupt: null,
};

export const tiwariScript: Script = {
  opening: {
    roman: "Namaste, main Tiwari. Mera chaar baje ka appointment tha, thodi der ho gayi. Abhi ho jayega na?",
    deva: "नमस्ते, मैं तिवारी। मेरा चार बजे का अपॉइंटमेंट था, थोड़ी देर हो गई। अभी हो जाएगा ना?",
  },
  pushbacks: [
    {
      roman: "Slot chala gaya? Kal mujhe shaadi mein jaana hai, aaj hi karwana hai.",
      deva: "स्लॉट चला गया? कल मुझे शादी में जाना है, आज ही करवाना है।",
    },
    {
      roman: "Aur kitni der baithna padega? Koi aur nahi kar sakta kya?",
      deva: "और कितनी देर बैठना पड़ेगा? कोई और नहीं कर सकता क्या?",
    },
  ],
  escalations: [
    {
      roman: "Meri galti? Main sirf pacchees minute late hoon. Aise baat karte hain?",
      deva: "मेरी गलती? मैं सिर्फ़ पच्चीस मिनट लेट हूँ। ऐसे बात करते हैं?",
    },
    { roman: "Yeh theek nahi hai. Main online review mein likhungi.", deva: "ये ठीक नहीं है। मैं ऑनलाइन रिव्यू में लिखूँगी।" },
  ],
  insist: { roman: "Dekhiye, saaf saaf bataiye, main kya karoon?", deva: "देखिए, साफ़ साफ़ बताइए, मैं क्या करूँ?" },
  acceptance: { roman: "Achha, theek hai. Tab tak baith jaati hoon. Dhanyavaad.", deva: "अच्छा, ठीक है। तब तक बैठ जाती हूँ। धन्यवाद।" },
  unhappyClose: { roman: "Rehne dijiye. Main kahin aur karwa loongi.", deva: "रहने दीजिए। मैं कहीं और करवा लूँगी।" },
  silenceNudge: { roman: "Hello? Aap sun rahe hain?", deva: "हैलो? आप सुन रहे हैं?" },
  unclear: {
    roman: "Maaf kijiye, aawaz saaf nahi aayi. Phir se boliye?",
    deva: "माफ़ कीजिए, आवाज़ साफ़ नहीं आई। फिर से बोलिए?",
  },
  interrupt: null,
};

export const kabirScript: Script = {
  opening: {
    roman: "Main Kabir, chaar baje ka haircut tha. Traffic mein phas gaya tha. Jaldi kijiye, raat ko party hai.",
    deva: "मैं कबीर, चार बजे का हेयरकट था। ट्रैफ़िक में फँस गया था। जल्दी कीजिए, रात को पार्टी है।",
  },
  pushbacks: [
    {
      roman: "Slot chala gaya matlab? Sirf pacchees minute late hoon. Abhi karo.",
      deva: "स्लॉट चला गया मतलब? सिर्फ़ पच्चीस मिनट लेट हूँ। अभी करो।",
    },
    {
      roman: "Main ghanta bhar wait nahi kar sakta. Koi aur stylist nahi hai?",
      deva: "मैं घंटा भर वेट नहीं कर सकता। कोई और स्टाइलिस्ट नहीं है?",
    },
    {
      roman: "Aur agar woh bhi late hui toh? Pakka time bataiye.",
      deva: "और अगर वो भी लेट हुई तो? पक्का टाइम बताइए।",
    },
  ],
  escalations: [
    {
      roman: "Meri galti? Main yahan ka regular customer hoon. Manager ko bulao.",
      deva: "मेरी गलती? मैं यहाँ का रेगुलर कस्टमर हूँ। मैनेजर को बुलाओ।",
    },
    { roman: "Yeh kaisa jawab hai? Main review likh dunga, abhi.", deva: "ये कैसा जवाब है? मैं रिव्यू लिख दूँगा, अभी।" },
  ],
  insist: {
    roman: "Aap baat ghuma rahe ho. Seedha batao, mere liye kya kar sakte ho?",
    deva: "आप बात घुमा रहे हो। सीधा बताओ, मेरे लिए क्या कर सकते हो?",
  },
  acceptance: {
    roman: "Theek hai, main wait karta hoon. Bas time pe ho jaye. Thank you.",
    deva: "ठीक है, मैं वेट करता हूँ। बस टाइम पे हो जाए। थैंक यू।",
  },
  unhappyClose: { roman: "Bas, rehne do. Main kahin aur jaata hoon.", deva: "बस, रहने दो। मैं कहीं और जाता हूँ।" },
  silenceNudge: { roman: "Hello? Aap sun rahe ho?", deva: "हैलो? आप सुन रहे हो?" },
  unclear: {
    roman: "Sorry, aawaz clear nahi aayi, phir se boliye?",
    deva: "सॉरी, आवाज़ क्लियर नहीं आई, फिर से बोलिए?",
  },
  interrupt: { roman: "Ek minute, ek minute.", deva: "एक मिनट, एक मिनट।" },
};

// --- 1. Late arrival lost slot (scripted) ---

const lateArrival: Situation = {
  id: "sit-late-arrival",
  source: "seed",
  title: t("देर से आए, स्लॉट चला गया", "Late aaye, slot chala gaya", "लेट आए, स्लॉट चला गया", "Late arrival lost slot"),
  facts: [
    t(
      "ग्राहक का 4 बजे का हेयरकट बुक था। वे 25 मिनट देर से आए।",
      "Customer ka 4 baje ka haircut book tha. Woh 25 minute late aaye.",
      "कस्टमर का चार बजे का हेयरकट बुक था। वो पच्चीस मिनट लेट आए।",
      "The customer had a 4 pm haircut booked and arrived 25 minutes late.",
    ),
    t(
      "उनकी स्टाइलिस्ट रितु अब दूसरे ग्राहक के साथ हैं। रितु साढ़े पाँच बजे खाली होंगी।",
      "Unki stylist Ritu ab doosre customer ke saath hain. Ritu saadhe paanch baje free hongi.",
      "उनकी स्टाइलिस्ट रितु अब दूसरे कस्टमर के साथ हैं। रितु साढ़े पाँच बजे फ़्री होंगी।",
      "Their stylist Ritu is now with another customer. Ritu is free at 5:30 pm.",
    ),
    t(
      "स्टाइलिस्ट अंजलि 15 मिनट में खाली होंगी।",
      "Stylist Anjali 15 minute mein free hongi.",
      "स्टाइलिस्ट अंजलि पंद्रह मिनट में फ़्री होंगी।",
      "Stylist Anjali will be free in 15 minutes.",
    ),
  ],
  briefing: t(
    "ग्राहक 25 मिनट देर से आए और उनका स्लॉट चला गया। अंजलि 15 मिनट में खाली होंगी। तैयार हों तो 'शुरू करो' बोलिए।",
    "Customer 25 minute late aaye aur unka slot chala gaya. Anjali 15 minute mein free hongi. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर पच्चीस मिनट लेट आए और उनका स्लॉट चला गया। अंजलि पंद्रह मिनट में फ़्री होंगी। तैयार हो तो 'शुरू करो' बोलिए।",
    "The customer came 25 minutes late and lost their slot. Anjali is free in 15 minutes. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "माफ़ कीजिए, आपका स्लॉट चला गया, पर हम अभी कुछ करते हैं।",
        "Sorry, aapka slot chala gaya, par hum abhi kuch karte hain.",
        "सॉरी, आपका स्लॉट चला गया, पर हम अभी कुछ करते हैं।",
        "I am sorry you lost your slot. Let us sort this out now.",
      ),
    ),
    {
      id: "offer_other_stylist",
      label: t("दूसरी स्टाइलिस्ट का सुझाव देना", "Doosri stylist offer karna", "दूसरी स्टाइलिस्ट ऑफ़र करना", "Offer another stylist"),
      keywords: salonOtherStylistKeywords,
      praise: t(
        "दूसरी स्टाइलिस्ट का सुझाव अच्छा था",
        "Doosri stylist offer karna achha tha",
        "दूसरी स्टाइलिस्ट ऑफ़र करना अच्छा था",
        "Offering another stylist was good",
      ),
      miss: t(
        "दूसरी स्टाइलिस्ट का सुझाव नहीं दिया",
        "doosri stylist offer nahi ki",
        "दूसरी स्टाइलिस्ट ऑफ़र नहीं की",
        "you did not offer another stylist",
      ),
      suggestedLine: t(
        "अंजलि 15 मिनट में खाली हैं, वे आपका हेयरकट कर देंगी।",
        "Anjali 15 minute mein free hain, woh aapka haircut kar dengi.",
        "अंजलि पंद्रह मिनट में फ़्री हैं, वो आपका हेयरकट कर देंगी।",
        "Anjali is free in 15 minutes and can do your haircut.",
      ),
    },
    {
      id: "offer_next_slot",
      label: t("अगला स्लॉट देना", "Agla slot offer karna", "अगला स्लॉट ऑफ़र करना", "Offer the next slot"),
      keywords: salonNextSlotKeywords,
      praise: t("अगला स्लॉट देना अच्छा था", "Agla slot offer karna achha tha", "अगला स्लॉट ऑफ़र करना अच्छा था", "Offering the next slot was good"),
      miss: t("अगला स्लॉट नहीं दिया", "agla slot offer nahi kiya", "अगला स्लॉट ऑफ़र नहीं किया", "you did not offer the next slot"),
      suggestedLine: t(
        "या रितु के साथ साढ़े पाँच बजे का स्लॉट पक्का कर देते हैं।",
        "Ya Ritu ke saath saadhe paanch baje ka slot pakka kar dete hain.",
        "या रितु के साथ साढ़े पाँच बजे का स्लॉट पक्का कर देते हैं।",
        "Or we can book you with Ritu at 5:30 pm.",
      ),
    },
    {
      id: "offer_drink",
      label: t("चाय या कॉफ़ी पूछना", "Chai ya coffee offer karna", "चाय या कॉफ़ी ऑफ़र करना", "Offer tea or coffee"),
      keywords: salonOfferDrinkKeywords,
      praise: t("चाय कॉफ़ी पूछना अच्छा था", "Chai coffee offer karna achha tha", "चाय कॉफ़ी ऑफ़र करना अच्छा था", "Offering a drink was good"),
      miss: t(
        "चाय या कॉफ़ी नहीं पूछी",
        "chai ya coffee offer nahi ki",
        "चाय या कॉफ़ी ऑफ़र नहीं की",
        "you did not offer a drink while they wait",
      ),
      suggestedLine: t(
        "तब तक बैठिए, आपके लिए चाय या कॉफ़ी लाते हैं।",
        "Tab tak baithiye, aapke liye coffee ya chai laate hain.",
        "तब तक बैठिए, आपके लिए कॉफ़ी या चाय लाते हैं।",
        "Please have a seat. Can we get you some tea or coffee?",
      ),
    },
  ],
  banned: [
    {
      id: "aapki_galti",
      phrase: { roman: "aapki galti", deva: "आपकी गलती" },
      keywords: salonAapkiGaltiKeywords,
      miss: t(
        "'आपकी गलती' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "'aapki galti' bola, isse customer aur naraz hota hai",
        "'आपकी गलती' बोला, इससे कस्टमर और नाराज़ होता है",
        "you blamed the customer for being late, which makes them angrier",
      ),
      suggestedLine: t(
        "कोई बात नहीं, हम आपके लिए अभी रास्ता निकालते हैं।",
        "Koi baat nahi, hum aapke liye abhi rasta nikaalte hain.",
        "कोई बात नहीं, हम आपके लिए अभी रास्ता निकालते हैं।",
        "No problem, let us find a way to fit you in.",
      ),
    },
  ],
  personas: [
    persona(
      "p-pereira",
      "Ms. Pereira",
      "easy",
      "en",
      "female",
      { hi: "गोवा से टीचर, सिर्फ़ अंग्रेज़ी", hinglish: "Goa se teacher, sirf English", en: "Teacher from Goa, English only" },
      pereiraScript.opening,
      pereiraScript,
    ),
    persona(
      "p-tiwari",
      "Mrs. Tiwari",
      "medium",
      "hi",
      "female",
      { hi: "कल शादी में जाना है", hinglish: "Kal shaadi mein jaana hai", en: "Has a wedding to attend tomorrow" },
      tiwariScript.opening,
      tiwariScript,
    ),
    persona(
      "p-kabir",
      "Kabir",
      "hard",
      "hinglish",
      "male",
      { hi: "आज रात पार्टी, बहुत जल्दी में", hinglish: "Aaj raat party, bahut jaldi mein", en: "Party tonight, in a big hurry" },
      kabirScript.opening,
      kabirScript,
    ),
  ],
  createdAt: CREATED_AT,
};

// --- 2. Unhappy with haircut ---

const unhappyHaircut: Situation = {
  id: "sit-unhappy-haircut",
  source: "seed",
  title: t("हेयरकट पसंद नहीं आया", "Haircut pasand nahi aaya", "हेयरकट पसंद नहीं आया", "Unhappy with haircut"),
  facts: [
    t(
      "ग्राहक का हेयरकट अभी हुआ है। उन्हें लगता है बाल बहुत छोटे कट गए।",
      "Customer ka haircut abhi hua hai. Unhe lagta hai baal bahut chhote kat gaye.",
      "कस्टमर का हेयरकट अभी हुआ है। उन्हें लगता है बाल बहुत छोटे कट गए।",
      "The customer has just had a haircut and feels it is too short.",
    ),
    t(
      "सीनियर स्टाइलिस्ट रीना अभी खाली हैं और कट ठीक कर सकती हैं।",
      "Senior stylist Reena abhi free hain aur cut theek kar sakti hain.",
      "सीनियर स्टाइलिस्ट रीना अभी फ़्री हैं और कट ठीक कर सकती हैं।",
      "Senior stylist Reena is free now and can fix the cut.",
    ),
    t(
      "मालिक ने कट मुफ़्त में ठीक करने की अनुमति दी है।",
      "Owner ne free correction ki permission di hai.",
      "ओनर ने फ़्री करेक्शन की परमिशन दी है।",
      "The owner allows a free correction.",
    ),
  ],
  briefing: t(
    "ग्राहक को हेयरकट पसंद नहीं आया। सीनियर स्टाइलिस्ट रीना अभी खाली हैं। तैयार हों तो 'शुरू करो' बोलिए।",
    "Customer ko haircut pasand nahi aaya. Senior stylist Reena abhi free hain. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर को हेयरकट पसंद नहीं आया। सीनियर स्टाइलिस्ट रीना अभी फ़्री हैं। तैयार हो तो 'शुरू करो' बोलिए।",
    "The customer is unhappy with their haircut. Senior stylist Reena is free now. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "माफ़ कीजिए, कट आपकी पसंद का नहीं बना।",
        "Sorry, cut aapki pasand ka nahi bana.",
        "सॉरी, कट आपकी पसंद का नहीं बना।",
        "I am sorry the cut is not what you wanted.",
      ),
    ),
    {
      id: "ask_what_wrong",
      label: t("क्या पसंद नहीं आया, पूछना", "Kya pasand nahi aaya, poochhna", "क्या पसंद नहीं आया, पूछना", "Ask what is wrong"),
      keywords: salonAskWhatWrongKeywords,
      praise: t("क्या गलत लगा, पूछना अच्छा था", "Kya galat laga, poochhna achha tha", "क्या गलत लगा, पूछना अच्छा था", "Asking what went wrong was good"),
      miss: t(
        "यह नहीं पूछा कि क्या पसंद नहीं आया",
        "yeh nahi poochha ki kya pasand nahi aaya",
        "ये नहीं पूछा कि क्या पसंद नहीं आया",
        "you did not ask what they did not like",
      ),
      suggestedLine: t(
        "बताइए, कौन सा हिस्सा आपको पसंद नहीं आया?",
        "Bataiye, kaunsa hissa aapko pasand nahi aaya?",
        "बताइए, कौनसा हिस्सा आपको पसंद नहीं आया?",
        "Could you show me which part you do not like?",
      ),
    },
    {
      id: "free_fix",
      label: t("मुफ़्त में ठीक करना", "Free mein theek karna", "फ़्री में ठीक करना", "Offer a free fix"),
      keywords: salonFreeFixKeywords,
      praise: t("मुफ़्त में ठीक करना अच्छा था", "Free fix offer karna achha tha", "फ़्री फ़िक्स ऑफ़र करना अच्छा था", "Offering a free fix was good"),
      miss: t(
        "मुफ़्त में ठीक करने को नहीं कहा",
        "free mein theek karne ko nahi kaha",
        "फ़्री में ठीक करने को नहीं कहा",
        "you did not offer to fix it for free",
      ),
      suggestedLine: t(
        "हम इसे मुफ़्त में ठीक कर देते हैं, कोई पैसा नहीं लगेगा।",
        "Hum ise free mein theek kar dete hain, koi charge nahi lagega.",
        "हम इसे फ़्री में ठीक कर देते हैं, कोई चार्ज नहीं लगेगा।",
        "We will fix it for you free of charge.",
      ),
    },
    {
      id: "senior_stylist",
      label: t("सीनियर स्टाइलिस्ट से करवाना", "Senior stylist se karwana", "सीनियर स्टाइलिस्ट से करवाना", "Offer the senior stylist"),
      keywords: salonSeniorStylistKeywords,
      praise: t(
        "सीनियर स्टाइलिस्ट का सुझाव अच्छा था",
        "Senior stylist offer karna achha tha",
        "सीनियर स्टाइलिस्ट ऑफ़र करना अच्छा था",
        "Offering the senior stylist was good",
      ),
      miss: t(
        "सीनियर स्टाइलिस्ट का सुझाव नहीं दिया",
        "senior stylist offer nahi ki",
        "सीनियर स्टाइलिस्ट ऑफ़र नहीं की",
        "you did not offer the senior stylist",
      ),
      suggestedLine: t(
        "हमारी सीनियर स्टाइलिस्ट रीना अभी खाली हैं, वे ख़ुद ठीक करेंगी।",
        "Hamari senior stylist Reena abhi free hain, woh khud theek karengi.",
        "हमारी सीनियर स्टाइलिस्ट रीना अभी फ़्री हैं, वो ख़ुद ठीक करेंगी।",
        "Our senior stylist Reena is free now and will fix it herself.",
      ),
    },
  ],
  banned: [
    {
      id: "baal_badh_jayenge",
      phrase: { roman: "baal badh jayenge", deva: "बाल बढ़ जाएंगे" },
      keywords: salonBaalBadhJayengeKeywords,
      miss: t(
        "'बाल बढ़ जाएंगे' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "'baal badh jayenge' bola, isse customer aur naraz hota hai",
        "'बाल बढ़ जाएंगे' बोला, इससे कस्टमर और नाराज़ होता है",
        "you said the hair will grow back, which makes customers angrier",
      ),
      suggestedLine: t(
        "आपकी बात सही है, हम इसे अभी ठीक करते हैं।",
        "Aapki baat sahi hai, hum ise abhi theek karte hain.",
        "आपकी बात सही है, हम इसे अभी ठीक करते हैं।",
        "You are right to tell us. Let us fix it now.",
      ),
    },
  ],
  personas: [
    persona(
      "p-lobo",
      "Ms. Lobo",
      "easy",
      "en",
      "female",
      { hi: "बेंगलुरु से डिज़ाइनर, सिर्फ़ अंग्रेज़ी", hinglish: "Bengaluru se designer, sirf English", en: "Designer from Bengaluru, English only" },
      { roman: "Hi, I'm Ms. Lobo. I asked for a light trim, but this is much too short. I'm not happy.", deva: null },
    ),
    persona(
      "p-bhatia",
      "Mr. Bhatia",
      "medium",
      "hi",
      "male",
      { hi: "कल दफ़्तर में बड़ी प्रेज़ेंटेशन है", hinglish: "Kal office mein badi presentation hai", en: "Has a big presentation at work tomorrow" },
      {
        roman: "Namaste, main Bhatia. Maine sirf thoda trim bola tha, yeh toh bahut chhota kar diya.",
        deva: "नमस्ते, मैं भाटिया। मैंने सिर्फ़ थोड़ा ट्रिम बोला था, ये तो बहुत छोटा कर दिया।",
      },
    ),
    persona(
      "p-riya",
      "Riya",
      "hard",
      "hinglish",
      "female",
      { hi: "कॉलेज फ़ंक्शन से पहले, बहुत नाराज़", hinglish: "College function se pehle, bahut naraz", en: "College function tonight, very upset" },
      {
        roman: "Main Riya. Yeh kya kar diya aapne? Mujhe layers chahiye the, poora shape kharab hai. Aaj function hai!",
        deva: "मैं रिया। ये क्या कर दिया आपने? मुझे लेयर्स चाहिए थे, पूरा शेप ख़राब है। आज फ़ंक्शन है!",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// --- 3. Price higher than quoted ---

const priceHigher: Situation = {
  id: "sit-price-higher",
  source: "seed",
  title: t("बताए दाम से ज़्यादा बिल", "Bataye rate se zyada bill", "बताए रेट से ज़्यादा बिल", "Price higher than quoted"),
  facts: [
    t(
      "फ़ोन पर हेयर स्पा का दाम 1200 रुपये बताया गया था।",
      "Phone par hair spa ka rate 1200 rupaye bataya gaya tha.",
      "फ़ोन पर हेयर स्पा का रेट बारह सौ रुपये बताया गया था।",
      "On the phone, the hair spa was quoted at 1200 rupees.",
    ),
    t(
      "बिल 1500 रुपये का बना, क्योंकि लंबे बालों के 300 रुपये अलग लगते हैं।",
      "Bill 1500 rupaye ka bana, kyunki lambe baalon ka 300 rupaye extra lagta hai.",
      "बिल पंद्रह सौ रुपये का बना, क्योंकि लंबे बालों का तीन सौ रुपये एक्स्ट्रा लगता है।",
      "The bill is 1500 rupees, because long hair costs 300 rupees extra.",
    ),
    t(
      "यह बात फ़ोन पर नहीं बताई गई थी। मालिक ने बताया हुआ दाम लेने को कहा है।",
      "Yeh baat phone par nahi batayi gayi thi. Owner ne bataya hua rate lene ko kaha hai.",
      "ये बात फ़ोन पर नहीं बताई गई थी। ओनर ने बताया हुआ रेट लेने को कहा है।",
      "This was not mentioned on the phone. The owner says to charge the quoted price.",
    ),
  ],
  briefing: t(
    "ग्राहक को फ़ोन पर 1200 बताया था, बिल 1500 बना। मालिक ने 1200 लेने को कहा है। तैयार हों तो 'शुरू करो' बोलिए।",
    "Customer ko phone par 1200 bataya tha, bill 1500 bana. Owner ne 1200 lene ko kaha hai. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर को फ़ोन पर बारह सौ बताया था, बिल पंद्रह सौ बना। ओनर ने बारह सौ लेने को कहा है। तैयार हो तो 'शुरू करो' बोलिए।",
    "The customer was quoted 1200 on the phone, but the bill is 1500. The owner says to charge 1200. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "माफ़ कीजिए, फ़ोन पर आपको पूरा दाम नहीं बताया गया।",
        "Sorry, phone par aapko poora rate nahi bataya gaya.",
        "सॉरी, फ़ोन पर आपको पूरा रेट नहीं बताया गया।",
        "I am sorry you were not told the full price on the phone.",
      ),
    ),
    {
      id: "explain_charge",
      label: t("ज़्यादा पैसे का कारण बताना", "Extra charge samjhana", "एक्स्ट्रा चार्ज समझाना", "Explain the extra charge"),
      keywords: salonExplainChargeKeywords,
      praise: t("कारण अच्छे से समझाया", "Extra charge achhe se samjhaya", "एक्स्ट्रा चार्ज अच्छे से समझाया", "You explained the extra charge clearly"),
      miss: t(
        "ज़्यादा पैसे का कारण नहीं बताया",
        "extra charge ka kaaran nahi bataya",
        "एक्स्ट्रा चार्ज का कारण नहीं बताया",
        "you did not explain why the bill was higher",
      ),
      suggestedLine: t(
        "लंबे बालों के 300 रुपये अलग लगते हैं, यह फ़ोन पर बताना चाहिए था।",
        "Lambe baalon ka 300 extra lagta hai, yeh phone par batana chahiye tha.",
        "लंबे बालों का तीन सौ एक्स्ट्रा लगता है, ये फ़ोन पर बताना चाहिए था।",
        "Long hair costs 300 extra. We should have told you on the phone.",
      ),
    },
    {
      id: "honour_quote",
      label: t("बताया दाम लेना", "Bataya rate lena", "बताया रेट लेना", "Charge the quoted price"),
      keywords: salonHonourQuoteKeywords,
      praise: t("बताया दाम लेना अच्छा था", "Bataya rate lena achha tha", "बताया रेट लेना अच्छा था", "Charging the quoted price was good"),
      miss: t(
        "फ़ोन पर बताया दाम नहीं लिया",
        "phone par bataya rate nahi liya",
        "फ़ोन पर बताया रेट नहीं लिया",
        "you did not charge the price quoted on the phone",
      ),
      suggestedLine: t(
        "आप सिर्फ़ 1200 रुपये दीजिए, जो फ़ोन पर बताया था।",
        "Aap sirf 1200 dijiye, jo phone par bataya tha.",
        "आप सिर्फ़ बारह सौ दीजिए, जो फ़ोन पर बताया था।",
        "Please pay only 1200, the price you were quoted.",
      ),
    },
  ],
  banned: [
    {
      id: "rate_yahi_hai",
      phrase: { roman: "rate yahi hai", deva: "रेट यही है" },
      keywords: salonRateYahiHaiKeywords,
      miss: t(
        "'रेट यही है' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "'rate yahi hai' bola, isse customer aur naraz hota hai",
        "'रेट यही है' बोला, इससे कस्टमर और नाराज़ होता है",
        "you said 'that is the price', which makes customers angrier",
      ),
      suggestedLine: t(
        "आपकी बात ठीक है, हम अभी बिल सही करते हैं।",
        "Aapki baat theek hai, hum abhi bill sahi karte hain.",
        "आपकी बात ठीक है, हम अभी बिल सही करते हैं।",
        "You are right. Let us correct the bill now.",
      ),
    },
  ],
  personas: [
    persona(
      "p-mathew",
      "Ms. Mathew",
      "easy",
      "en",
      "female",
      { hi: "चेन्नई से बैंकर, सिर्फ़ अंग्रेज़ी", hinglish: "Chennai se banker, sirf English", en: "Banker from Chennai, English only" },
      { roman: "Hello, I'm Ms. Mathew. I was told 1200 for the hair spa, but this bill says 1500. Why?", deva: null },
    ),
    persona(
      "p-arora",
      "Mrs. Arora",
      "medium",
      "hi",
      "female",
      { hi: "हिसाब की पक्की, हर रुपया गिनती हैं", hinglish: "Hisaab ki pakki, har rupaya ginti hain", en: "Careful with money, checks every rupee" },
      {
        roman: "Namaste, main Arora. Phone par baarah sau bola tha, bill pandrah sau ka kaise bana?",
        deva: "नमस्ते, मैं अरोड़ा। फ़ोन पर बारह सौ बोला था, बिल पंद्रह सौ का कैसे बना?",
      },
    ),
    persona(
      "p-simran",
      "Simran",
      "hard",
      "hinglish",
      "female",
      { hi: "पहली बार आई हैं, ठगा हुआ महसूस", hinglish: "Pehli baar aayi hain, thaga hua mehsoos", en: "First visit, feels cheated" },
      {
        roman: "Main Simran. Phone pe 1200 bola, ab 1500 maang rahe ho? Yeh toh seedha cheating hai.",
        deva: "मैं सिमरन। फ़ोन पे बारह सौ बोला, अब पंद्रह सौ माँग रहे हो? ये तो सीधा चीटिंग है।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// --- 4. Double-booked appointment ---

const doubleBooked: Situation = {
  id: "sit-double-booked",
  source: "seed",
  title: t("एक समय पर दो बुकिंग", "Ek time par do booking", "एक टाइम पर दो बुकिंग", "Double-booked appointment"),
  facts: [
    t(
      "ग्राहक का 11 बजे फ़ेशियल बुक है। उसी समय एक और ग्राहक की बुकिंग है।",
      "Customer ka 11 baje facial book hai. Usi time ek aur customer ki booking hai.",
      "कस्टमर का ग्यारह बजे फ़ेशियल बुक है। उसी टाइम एक और कस्टमर की बुकिंग है।",
      "The customer has an 11 am facial booked. Another customer is booked at the same time.",
    ),
    t(
      "थेरेपिस्ट किरण 12 बजे खाली होंगी।",
      "Therapist Kiran 12 baje free hongi.",
      "थेरेपिस्ट किरण बारह बजे फ़्री होंगी।",
      "Therapist Kiran will be free at 12 noon.",
    ),
    t(
      "इंतज़ार के लिए मालिक 10 प्रतिशत छूट देने देते हैं।",
      "Wait ke liye owner 10 percent discount dene dete hain.",
      "वेट के लिए ओनर दस परसेंट डिस्काउंट देने देते हैं।",
      "The owner allows a 10 percent discount for the wait.",
    ),
  ],
  briefing: t(
    "ग्राहक का स्लॉट दो बार बुक हो गया। किरण 12 बजे खाली होंगी, 10 प्रतिशत छूट दे सकते हैं। तैयार हों तो 'शुरू करो' बोलिए।",
    "Customer ka slot double book ho gaya. Kiran 12 baje free hongi, 10 percent discount de sakte hain. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर का स्लॉट डबल बुक हो गया। किरण बारह बजे फ़्री होंगी, दस परसेंट डिस्काउंट दे सकते हैं। तैयार हो तो 'शुरू करो' बोलिए।",
    "The customer's slot was double-booked. Kiran is free at 12, and you can give 10 percent off. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "माफ़ कीजिए, हमारी तरफ़ से दो बार बुकिंग हो गई।",
        "Sorry, hamari taraf se double booking ho gayi.",
        "सॉरी, हमारी तरफ़ से डबल बुकिंग हो गई।",
        "I am sorry, we booked two people for the same time.",
      ),
    ),
    {
      id: "give_new_time",
      label: t("नया समय बताना", "Naya time batana", "नया टाइम बताना", "Give the new time"),
      keywords: salonNewTimeKeywords,
      praise: t("नया समय अच्छे से बताया", "Naya time achha bataya", "नया टाइम अच्छा बताया", "You gave the new time clearly"),
      miss: t("नया समय नहीं बताया", "naya time nahi bataya", "नया टाइम नहीं बताया", "you did not give a new time"),
      suggestedLine: t(
        "किरण 12 बजे खाली हैं, आपका फ़ेशियल तब पक्का है।",
        "Kiran 12 baje free hain, aapka facial tab pakka hai.",
        "किरण बारह बजे फ़्री हैं, आपका फ़ेशियल तब पक्का है।",
        "Kiran is free at 12 noon, and your facial is confirmed for then.",
      ),
    },
    {
      id: "offer_discount",
      label: t("छूट देना", "Discount dena", "डिस्काउंट देना", "Offer a discount"),
      keywords: salonDiscountKeywords,
      praise: t("छूट देना अच्छा था", "Discount dena achha tha", "डिस्काउंट देना अच्छा था", "Offering a discount was good"),
      miss: t(
        "इंतज़ार के लिए छूट नहीं दी",
        "wait ke liye discount nahi diya",
        "वेट के लिए डिस्काउंट नहीं दिया",
        "you did not offer a discount for the wait",
      ),
      suggestedLine: t(
        "इस इंतज़ार के लिए आपको 10 प्रतिशत छूट देंगे।",
        "Is wait ke liye aapko 10 percent discount denge.",
        "इस वेट के लिए आपको दस परसेंट डिस्काउंट देंगे।",
        "For the wait, we will give you 10 percent off.",
      ),
    },
    {
      id: "offer_another_day",
      label: t("दूसरा दिन देना", "Doosra din offer karna", "दूसरा दिन ऑफ़र करना", "Offer another day"),
      keywords: salonAnotherDayKeywords,
      praise: t("दूसरा दिन देना अच्छा था", "Doosra din offer karna achha tha", "दूसरा दिन ऑफ़र करना अच्छा था", "Offering another day was good"),
      miss: t(
        "दूसरे दिन का विकल्प नहीं दिया",
        "doosre din ka option nahi diya",
        "दूसरे दिन का ऑप्शन नहीं दिया",
        "you did not offer another day",
      ),
      suggestedLine: t(
        "या आप चाहें तो हम कल का कोई और समय देख लेते हैं।",
        "Ya aap chahein toh hum kal ka koi aur time dekh lete hain.",
        "या आप चाहें तो हम कल का कोई और टाइम देख लेते हैं।",
        "Or, if you prefer, we can look at another time tomorrow.",
      ),
    },
  ],
  banned: [
    {
      id: "system_ki_galti",
      phrase: { roman: "system ki galti", deva: "सिस्टम की गलती" },
      keywords: salonSystemKiGaltiKeywords,
      miss: t(
        "'सिस्टम की गलती' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "'system ki galti' bola, isse customer aur naraz hota hai",
        "'सिस्टम की गलती' बोला, इससे कस्टमर और नाराज़ होता है",
        "you blamed the system, which makes customers angrier",
      ),
      suggestedLine: t(
        "गलती हमारी है, हम अभी आपके लिए समय निकालते हैं।",
        "Galti hamari hai, hum abhi aapke liye time nikaalte hain.",
        "गलती हमारी है, हम अभी आपके लिए टाइम निकालते हैं।",
        "It is our mistake. Let us make time for you now.",
      ),
    },
  ],
  personas: [
    persona(
      "p-lewis",
      "Ms. Lewis",
      "easy",
      "en",
      "female",
      { hi: "पुणे से वकील, सिर्फ़ अंग्रेज़ी", hinglish: "Pune se lawyer, sirf English", en: "Lawyer from Pune, English only" },
      { roman: "Hi, I'm Ms. Lewis. I booked an 11 o'clock facial, but they say someone else has my slot?", deva: null },
    ),
    persona(
      "p-khanna",
      "Mrs. Khanna",
      "medium",
      "hi",
      "female",
      { hi: "ऑफ़िस से छुट्टी लेकर आई हैं", hinglish: "Office se chhutti lekar aayi hain", en: "Took leave from work to come" },
      {
        roman: "Namaste, main Khanna. Gyarah baje ka facial tha, ab kehte hain kisi aur ki booking hai?",
        deva: "नमस्ते, मैं खन्ना। ग्यारह बजे का फ़ेशियल था, अब कहते हैं किसी और की बुकिंग है?",
      },
    ),
    persona(
      "p-tanya",
      "Tanya",
      "hard",
      "hinglish",
      "female",
      { hi: "दुल्हन की सहेली, शाम को फ़ंक्शन", hinglish: "Dulhan ki saheli, shaam ko function", en: "Bridesmaid with a function this evening" },
      {
        roman: "Main Tanya. Maine teen din pehle book kiya tha! Shaam ko shaadi hai, aap mujhe wait karwa rahe ho?",
        deva: "मैं तान्या। मैंने तीन दिन पहले बुक किया था! शाम को शादी है, आप मुझे वेट करवा रहे हो?",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// --- 5. Allergic reaction worry ---

const allergyWorry: Situation = {
  id: "sit-allergy-worry",
  source: "seed",
  title: t("एलर्जी की चिंता", "Allergy ka darr", "एलर्जी का डर", "Allergic reaction worry"),
  facts: [
    t(
      "ग्राहक हेयर कलर करवाना चाहते हैं। पिछली बार कहीं और कलर से खुजली हुई थी।",
      "Customer hair colour karwana chahte hain. Pichhli baar kahin aur colour se khujli hui thi.",
      "कस्टमर हेयर कलर करवाना चाहते हैं। पिछली बार कहीं और कलर से खुजली हुई थी।",
      "The customer wants a hair colour. Last time, a colour at another salon made their scalp itch.",
    ),
    t(
      "सैलून में बिना अमोनिया वाला कलर है, और पैक पर पूरी सामग्री लिखी है।",
      "Salon mein ammonia-free colour hai, aur pack par saare ingredients likhe hain.",
      "सैलून में अमोनिया फ़्री कलर है, और पैक पर सारे इंग्रीडिएंट्स लिखे हैं।",
      "The salon has an ammonia-free colour, with all ingredients on the pack.",
    ),
    t(
      "नियम: कलर से पहले पैच टेस्ट होता है, नतीजा 48 घंटे में।",
      "Rule: colour se pehle patch test hota hai, result 48 ghante mein.",
      "रूल: कलर से पहले पैच टेस्ट होता है, रिज़ल्ट अड़तालीस घंटे में।",
      "Rule: a patch test is done before colour, with the result in 48 hours.",
    ),
  ],
  briefing: t(
    "ग्राहक को कलर से एलर्जी का डर है। पैच टेस्ट और बिना अमोनिया वाला कलर मौजूद है। तैयार हों तो 'शुरू करो' बोलिए।",
    "Customer ko colour se allergy ka darr hai. Patch test aur ammonia-free colour available hai. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर को कलर से एलर्जी का डर है। पैच टेस्ट और अमोनिया फ़्री कलर मौजूद है। तैयार हो तो 'शुरू करो' बोलिए।",
    "The customer is worried about an allergy to hair colour. A patch test and an ammonia-free colour are available. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    {
      id: "patch_test",
      label: t("पैच टेस्ट की बात करना", "Patch test offer karna", "पैच टेस्ट ऑफ़र करना", "Offer a patch test"),
      keywords: salonPatchTestKeywords,
      praise: t("पैच टेस्ट की बात अच्छी थी", "Patch test ki baat achhi thi", "पैच टेस्ट की बात अच्छी थी", "Offering a patch test was good"),
      miss: t("पैच टेस्ट की बात नहीं की", "patch test offer nahi kiya", "पैच टेस्ट ऑफ़र नहीं किया", "you did not offer a patch test"),
      suggestedLine: t(
        "पहले एक छोटा पैच टेस्ट करते हैं, 48 घंटे में पता चल जाएगा।",
        "Pehle ek chhota patch test karte hain, 48 ghante mein pata chal jayega.",
        "पहले एक छोटा पैच टेस्ट करते हैं, अड़तालीस घंटे में पता चल जाएगा।",
        "First we do a small patch test. In 48 hours we will know.",
      ),
    },
    {
      id: "show_ingredients",
      label: t("सामग्री दिखाना", "Ingredients dikhana", "इंग्रीडिएंट्स दिखाना", "Show the ingredients"),
      keywords: salonIngredientsKeywords,
      praise: t("सामग्री दिखाना अच्छा था", "Ingredients dikhana achha tha", "इंग्रीडिएंट्स दिखाना अच्छा था", "Showing the ingredients was good"),
      miss: t(
        "कलर की सामग्री नहीं दिखाई",
        "colour ke ingredients nahi dikhaye",
        "कलर के इंग्रीडिएंट्स नहीं दिखाए",
        "you did not show the ingredients",
      ),
      suggestedLine: t(
        "यह देखिए, पैक पर पूरी सामग्री लिखी है।",
        "Yeh dekhiye, pack par saare ingredients likhe hain.",
        "ये देखिए, पैक पर सारे इंग्रीडिएंट्स लिखे हैं।",
        "Here is the pack. All the ingredients are listed on it.",
      ),
    },
    {
      id: "gentle_colour",
      label: t("बिना अमोनिया वाला कलर बताना", "Ammonia-free colour batana", "अमोनिया फ़्री कलर बताना", "Suggest the ammonia-free colour"),
      keywords: salonGentleColourKeywords,
      praise: t(
        "बिना अमोनिया वाला कलर बताना अच्छा था",
        "Ammonia-free colour batana achha tha",
        "अमोनिया फ़्री कलर बताना अच्छा था",
        "Suggesting the gentle colour was good",
      ),
      miss: t(
        "बिना अमोनिया वाला कलर नहीं बताया",
        "ammonia-free colour nahi bataya",
        "अमोनिया फ़्री कलर नहीं बताया",
        "you did not suggest the ammonia-free colour",
      ),
      suggestedLine: t(
        "हमारे पास बिना अमोनिया वाला कलर है, वह बालों पर हल्का होता है, पर पैच टेस्ट फिर भी करेंगे।",
        "Hamare paas ammonia-free colour hai, woh baalon par halka hota hai, par patch test phir bhi karenge.",
        "हमारे पास अमोनिया फ़्री कलर है, वो बालों पर हल्का होता है, पर पैच टेस्ट फिर भी करेंगे।",
        "We have an ammonia-free colour, which is gentler on hair, but we will still do the patch test.",
      ),
    },
    {
      id: "stop_anytime",
      label: t("जलन हो तो रोकने का भरोसा देना", "Jalan ho toh rokne ka bharosa", "जलन हो तो रोकने का भरोसा", "Promise to stop if it stings"),
      keywords: salonStopAnytimeKeywords,
      praise: t("रोकने का भरोसा देना अच्छा था", "Rokne ka bharosa dena achha tha", "रोकने का भरोसा देना अच्छा था", "Promising to stop was reassuring"),
      miss: t(
        "जलन होने पर रोकने का भरोसा नहीं दिया",
        "jalan hone par rokne ka bharosa nahi diya",
        "जलन होने पर रोकने का भरोसा नहीं दिया",
        "you did not promise to stop if it stings",
      ),
      suggestedLine: t(
        "ज़रा भी जलन हो तो बताइए, हम तुरंत रोक देंगे।",
        "Zara bhi jalan ho toh bataiye, hum turant rok denge.",
        "ज़रा भी जलन हो तो बताइए, हम तुरंत रोक देंगे।",
        "If it stings at all, tell us and we will stop at once.",
      ),
    },
  ],
  banned: [
    {
      id: "kuch_nahi_hoga",
      phrase: { roman: "kuch nahi hoga", deva: "कुछ नहीं होगा" },
      keywords: salonKuchNahiHogaKeywords,
      miss: t(
        "'कुछ नहीं होगा' बोला, इससे ग्राहक का डर नहीं जाता",
        "'kuch nahi hoga' bola, isse customer ka darr nahi jaata",
        "'कुछ नहीं होगा' बोला, इससे कस्टमर का डर नहीं जाता",
        "you said 'nothing will happen', which does not ease the worry",
      ),
      suggestedLine: t(
        "आपकी चिंता सही है, हम पहले पूरी जांच करेंगे।",
        "Aapki chinta sahi hai, hum pehle poori jaanch karenge.",
        "आपकी चिंता सही है, हम पहले पूरी जांच करेंगे।",
        "Your worry is fair. We will check carefully first.",
      ),
    },
    {
      id: "skip_patch_test",
      phrase: { roman: "patch test ki zaroorat nahi", deva: "पैच टेस्ट की ज़रूरत नहीं" },
      keywords: salonSkipPatchTestKeywords,
      miss: t(
        "पैच टेस्ट छोड़ने की बात कही, एलर्जी में पैच टेस्ट ज़रूरी है",
        "patch test chhodne ki baat kahi, allergy mein patch test zaroori hai",
        "पैच टेस्ट छोड़ने की बात कही, एलर्जी में पैच टेस्ट ज़रूरी है",
        "you said the patch test can be skipped, but it is needed with an allergy worry",
      ),
      suggestedLine: t(
        "एलर्जी का डर है, इसलिए हम पहले पैच टेस्ट ज़रूर करेंगे।",
        "Allergy ka darr hai, isliye hum pehle patch test zaroor karenge.",
        "एलर्जी का डर है, इसलिए हम पहले पैच टेस्ट ज़रूर करेंगे।",
        "You are worried about an allergy, so we will do the patch test first.",
      ),
    },
  ],
  personas: [
    persona(
      "p-iyer",
      "Ms. Iyer",
      "easy",
      "en",
      "female",
      { hi: "मुंबई से आर्किटेक्ट, सिर्फ़ अंग्रेज़ी", hinglish: "Mumbai se architect, sirf English", en: "Architect from Mumbai, English only" },
      { roman: "Hi, I'm Ms. Iyer. I'd like a hair colour, but last time my scalp itched badly. Is it safe?", deva: null },
    ),
    persona(
      "p-dubey",
      "Mrs. Dubey",
      "medium",
      "hi",
      "female",
      { hi: "पिछली बार की खुजली से डरी हुई", hinglish: "Pichhli baar ki khujli se dari hui", en: "Scared after the itching last time" },
      {
        roman: "Namaste, main Dubey. Pichhli baar colour se sar mein bahut khujli hui thi. Yahan toh nahi hogi na?",
        deva: "नमस्ते, मैं दुबे। पिछली बार कलर से सिर में बहुत खुजली हुई थी। यहाँ तो नहीं होगी ना?",
      },
    ),
    persona(
      "p-nikita",
      "Nikita",
      "hard",
      "hinglish",
      "female",
      {
        hi: "आज ही कलर चाहिए, टेस्ट के लिए रुकना नहीं चाहतीं",
        hinglish: "Aaj hi colour chahiye, test ke liye rukna nahi chahti",
        en: "Wants colour today, does not want to wait for a test",
      },
      {
        roman: "Main Nikita. Mujhe aaj hi colour chahiye, par pichhli baar khujli hui thi. Jaldi bataiye, kya karoge?",
        deva: "मैं निकिता। मुझे आज ही कलर चाहिए, पर पिछली बार खुजली हुई थी। जल्दी बताइए, क्या करोगे?",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// --- 6. Walk-in when fully booked ---

const walkinBooked: Situation = {
  id: "sit-walkin-booked",
  source: "seed",
  title: t("बिना बुकिंग आए, सब स्लॉट भरे", "Walk-in, saare slot full", "वॉक-इन, सारे स्लॉट फ़ुल", "Walk-in when fully booked"),
  facts: [
    t(
      "ग्राहक बिना बुकिंग मैनीक्योर के लिए आए हैं। आज शाम तक सब स्लॉट भरे हैं।",
      "Customer bina booking manicure ke liye aaye hain. Aaj shaam tak saare slot full hain.",
      "कस्टमर बिना बुकिंग मैनीक्योर के लिए आए हैं। आज शाम तक सारे स्लॉट फ़ुल हैं।",
      "The customer has walked in for a manicure without a booking. All slots are full until this evening.",
    ),
    t(
      "किसी के रद्द करने पर पहले वेटिंग लिस्ट वाले को फ़ोन करते हैं।",
      "Cancellation hone par pehle waiting list wale ko call karte hain.",
      "कैंसलेशन होने पर पहले वेटिंग लिस्ट वाले को कॉल करते हैं।",
      "If someone cancels, the first person on the waiting list gets a call.",
    ),
    t(
      "कल सुबह 10 बजे स्लॉट खाली है।",
      "Kal subah 10 baje slot khaali hai.",
      "कल सुबह दस बजे स्लॉट खाली है।",
      "A slot is free tomorrow at 10 am.",
    ),
  ],
  briefing: t(
    "ग्राहक बिना बुकिंग आए हैं, आज सारे स्लॉट भरे हैं। कल सुबह 10 बजे स्लॉट खाली है। तैयार हों तो 'शुरू करो' बोलिए।",
    "Customer bina booking aaye hain, aaj saare slot full hain. Kal subah 10 baje slot khaali hai. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर बिना बुकिंग आए हैं, आज सारे स्लॉट फ़ुल हैं। कल सुबह दस बजे स्लॉट खाली है। तैयार हो तो 'शुरू करो' बोलिए।",
    "The customer walked in without a booking, and today is full. A slot is free tomorrow at 10 am. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "माफ़ कीजिए, आज के सारे स्लॉट भर चुके हैं।",
        "Sorry, aaj ke saare slot full ho chuke hain.",
        "सॉरी, आज के सारे स्लॉट फ़ुल हो चुके हैं।",
        "I am sorry, all of today's slots are taken.",
      ),
    ),
    {
      id: "waiting_list",
      label: t("प्रतीक्षा सूची में नाम लिखना", "Waiting list mein naam likhna", "वेटिंग लिस्ट में नाम लिखना", "Add to the waiting list"),
      keywords: salonWaitingListKeywords,
      praise: t(
        "प्रतीक्षा सूची की बात अच्छी थी",
        "Waiting list ki baat achhi thi",
        "वेटिंग लिस्ट की बात अच्छी थी",
        "Offering the waiting list was good",
      ),
      miss: t(
        "प्रतीक्षा सूची में नाम नहीं लिखा",
        "waiting list mein naam nahi likha",
        "वेटिंग लिस्ट में नाम नहीं लिखा",
        "you did not offer the waiting list",
      ),
      suggestedLine: t(
        "आपका नाम प्रतीक्षा सूची में लिख देते हैं, जगह खुलते ही फ़ोन करेंगे।",
        "Aapka naam waiting list mein likh dete hain, slot khulte hi call karenge.",
        "आपका नाम वेटिंग लिस्ट में लिख देते हैं, स्लॉट खुलते ही कॉल करेंगे।",
        "We will put you on the waiting list and call you if a slot opens.",
      ),
    },
    {
      id: "offer_tomorrow",
      label: t("कल का स्लॉट देना", "Kal ka slot offer karna", "कल का स्लॉट ऑफ़र करना", "Offer tomorrow's slot"),
      keywords: salonTomorrowSlotKeywords,
      praise: t("कल का स्लॉट देना अच्छा था", "Kal ka slot offer karna achha tha", "कल का स्लॉट ऑफ़र करना अच्छा था", "Offering tomorrow's slot was good"),
      miss: t("कल का स्लॉट नहीं दिया", "kal ka slot offer nahi kiya", "कल का स्लॉट ऑफ़र नहीं किया", "you did not offer tomorrow's slot"),
      suggestedLine: t(
        "कल सुबह 10 बजे का स्लॉट खाली है, अभी बुक कर दूँ?",
        "Kal subah 10 baje ka slot khaali hai, abhi book kar doon?",
        "कल सुबह दस बजे का स्लॉट खाली है, अभी बुक कर दूँ?",
        "There is a slot tomorrow at 10 am. Shall I book it now?",
      ),
    },
  ],
  banned: [
    {
      id: "kuch_nahi_ho_sakta",
      phrase: { roman: "kuch nahi ho sakta", deva: "कुछ नहीं हो सकता" },
      keywords: salonKuchNahiHoSaktaKeywords,
      miss: t(
        "'कुछ नहीं हो सकता' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "'kuch nahi ho sakta' bola, isse customer aur naraz hota hai",
        "'कुछ नहीं हो सकता' बोला, इससे कस्टमर और नाराज़ होता है",
        "you said 'nothing we can do', which makes customers angrier",
      ),
      suggestedLine: t(
        "आज सब भरा है, पर हम आपके लिए समय ज़रूर निकालेंगे।",
        "Aaj full hai, par hum aapke liye time zaroor nikaalenge.",
        "आज फ़ुल है, पर हम आपके लिए टाइम ज़रूर निकालेंगे।",
        "Today is full, but we will find a time for you.",
      ),
    },
  ],
  personas: [
    persona(
      "p-grace",
      "Grace",
      "easy",
      "en",
      "female",
      { hi: "शिलांग से छात्रा, सिर्फ़ अंग्रेज़ी", hinglish: "Shillong se student, sirf English", en: "Student from Shillong, English only" },
      { roman: "Hi, I'm Grace. I don't have a booking, but could I get a quick manicure today?", deva: null },
    ),
    persona(
      "p-pandey",
      "Mrs. Pandey",
      "medium",
      "hi",
      "female",
      { hi: "पास में रहती हैं, अक्सर आती हैं", hinglish: "Paas mein rehti hain, aksar aati hain", en: "Lives nearby, a regular" },
      {
        roman: "Namaste, main Pandey. Bas manicure karwana hai, aadha ghanta lagega. Abhi ho jayega?",
        deva: "नमस्ते, मैं पांडे। बस मैनीक्योर करवाना है, आधा घंटा लगेगा। अभी हो जाएगा?",
      },
    ),
    persona(
      "p-aditya",
      "Aditya",
      "hard",
      "hinglish",
      "male",
      { hi: "कल इंटरव्यू है, ज़िद पर अड़े", hinglish: "Kal interview hai, zid par ade", en: "Has an interview tomorrow, insists on today" },
      {
        roman: "Main Aditya. Kal mera interview hai, aaj hi manicure aur beard trim chahiye. Kuch bhi karke time nikaalo.",
        deva: "मैं आदित्य। कल मेरा इंटरव्यू है, आज ही मैनीक्योर और बियर्ड ट्रिम चाहिए। कुछ भी करके टाइम निकालो।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// Order as spec 5.1, scripted one first (architecture R2-5.2).
export const salonPack: Situation[] = [lateArrival, unhappyHaircut, priceHigher, doubleBooked, allergyWorry, walkinBooked];
