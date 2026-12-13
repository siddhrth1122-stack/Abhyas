import type { Action, Difficulty, KeywordSet, Lang, Line, Persona, Script, Situation, Text3 } from "../../types";
import { apologiseKeywords, pataNahiKeywords } from "../keywords";

// Restaurant/cafe starter pack (spec 5.1), written to the detail of spec-clarifications 11.3.
// "Long wait" is scripted (R1 4.6, 4.7); the other five are LLM-driven (script null).
// Wording: "customer", never the round-1 guest or hotel words (spec OQ-37, AC-63).

// Overwritten with the insert time when the pack is copied into a business (db/seed.ts).
const CREATED_AT = "2026-12-10T00:00:00.000Z";

// Seed action `apologise` (R1 4.9, as in 11.3): only suggestedLine differs per situation.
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

function t(hinglish: string, hinglishDeva: string, hi: string, en: string): Text3 {
  return { hi, hinglish, hinglishDeva, en };
}

function action(id: string, keywords: KeywordSet, label: Text3, praise: Text3, miss: Text3, suggestedLine: Text3): Action {
  return { id, label, keywords, praise, miss, suggestedLine };
}

// Persona rules of 11.3: pushbacks and interruptAfterSec by difficulty, voice from the R1 4.2 "generated persona" rows.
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
    opening,
    script,
  };
}

const en = (roman: string): Line => ({ roman, deva: null });
const hd = (roman: string, deva: string): Line => ({ roman, deva });

// Shared action texts.
const giveWaitTimeTexts = {
  label: t("Kitna time lagega batana", "कितना टाइम लगेगा बताना", "कितना समय लगेगा बताना", "Say how long it will take"),
  praise: t("Time achha bataya", "टाइम अच्छा बताया", "समय अच्छे से बताया", "You gave the time clearly"),
  miss: t("kitna time lagega nahi bataya", "कितना टाइम लगेगा नहीं बताया", "कितना समय लगेगा नहीं बताया", "you did not say how long it would take"),
};

// ---------------------------------------------------------------------------
// 1. sit-long-wait (scripted)

const longCheckKitchenKeywords: KeywordSet = {
  roman: [
    "kitchen", "rasoi", "check karta", "check karti", "check karke", "dekhta hoon", "dekhti hoon", "dekh ke aata",
    "dekhkar aata", "dekh kar aata", "chef se", "check on your order", "check with the kitchen",
  ],
  deva: ["किचन", "रसोई", "चेक करता", "चेक करती", "चेक करके", "देखता हूँ", "देखती हूँ", "देखकर आता", "देखकर आती", "शेफ से"],
};

const longGiveWaitTimeKeywords: KeywordSet = {
  roman: [
    "10 minute", "10 minutes", "10 min", "das minute", "dus minute", "ten minutes", "ten minute", "5 minute",
    "5 minutes", "paanch minute", "five minutes", "aa jayega", "bas aa raha", "abhi aa raha",
  ],
  deva: ["10 मिनट", "दस मिनट", "5 मिनट", "पांच मिनट", "आ जाएगा", "बस आ रहा", "अभी आ रहा"],
};

const longOfferSnackKeywords: KeywordSet = {
  roman: [
    "soup", "drink", "cold drink", "lassi", "chaas", "papad", "starter", "free", "complimentary", "on the house",
    "kuch peeyenge", "kuch lenge",
  ],
  deva: ["सूप", "ड्रिंक", "कोल्ड ड्रिंक", "लस्सी", "छाछ", "पापड़", "स्टार्टर", "फ्री", "मुफ्त", "कुछ पिएंगे", "कुछ लेंगे"],
};

const annaScript: Script = {
  opening: en("Hi, excuse me. We ordered about 35 minutes ago at table 7. Is our food coming soon?"),
  pushbacks: [en("Oh, I see. We have a train to catch later. How much longer will it be?")],
  escalations: [
    en("You don't know? Hmm, that's not very reassuring."),
    en("Honestly, I expected better. I might mention this in my review."),
  ],
  insist: en("Sorry, I'm not sure I follow. When will the food come?"),
  acceptance: en("Lovely, that works for us. Thank you so much for checking."),
  unhappyClose: en("Never mind. We'll just pay for the drinks and go."),
  silenceNudge: en("Hello? Are you still there?"),
  unclear: en("Sorry, I didn't quite catch that. Could you say it again?"),
  interrupt: null,
};

const srivastavaScript: Script = {
  opening: hd(
    "Suniye, hum table 7 par 35 minute se baithe hain. Bachche bhookhe hain. Khaana kab aayega?",
    "सुनिए, हम टेबल सात पर पैंतीस मिनट से बैठे हैं। बच्चे भूखे हैं। खाना कब आएगा?",
  ),
  pushbacks: [
    hd(
      "Itni der kyon? Baad mein aaye logon ko khaana mil gaya. Hamara order kahan hai?",
      "इतनी देर क्यों? बाद में आए लोगों को खाना मिल गया। हमारा ऑर्डर कहाँ है?",
    ),
    hd("Aur bachche tab tak kya karein? Kitni der aur lagegi, saaf bataiye.", "और बच्चे तब तक क्या करें? कितनी देर और लगेगी, साफ़ बताइए।"),
  ],
  escalations: [
    hd("Pata nahi? Aise kaise? Aap hi toh order lekar gaye the.", "पता नहीं? ऐसे कैसे? आप ही तो ऑर्डर लेकर गए थे।"),
    hd("Yeh theek nahi hai. Main online review mein likhungi.", "ये ठीक नहीं है। मैं ऑनलाइन रिव्यू में लिखूँगी।"),
  ],
  insist: hd("Bhaiya, saaf saaf bataiye, hum kya karein?", "भैया, साफ़ साफ़ बताइए, हम क्या करें?"),
  acceptance: hd("Achha, theek hai. Thoda aur ruk jaate hain. Dhanyavaad, bhaiya.", "अच्छा, ठीक है। थोड़ा और रुक जाते हैं। धन्यवाद, भैया।"),
  unhappyClose: hd("Rehne dijiye. Hum kahin aur kha lenge.", "रहने दीजिए। हम कहीं और खा लेंगे।"),
  silenceNudge: hd("Hello? Aap sun rahe hain?", "हैलो? आप सुन रहे हैं?"),
  unclear: hd("Maaf kijiye, aawaz saaf nahi aayi. Phir se boliye?", "माफ़ कीजिए, आवाज़ साफ़ नहीं आई। फिर से बोलिए?"),
  interrupt: null,
};

const kabirScript: Script = {
  opening: hd(
    "Bhai, table 7. Pichhle 35 minute se baithe hain, abhi tak khaana nahi aaya. Lunch break khatam ho raha hai.",
    "भाई, टेबल सात। पिछले पैंतीस मिनट से बैठे हैं, अभी तक खाना नहीं आया। लंच ब्रेक ख़त्म हो रहा है।",
  ),
  pushbacks: [
    hd(
      "Sorry se kya hoga? Mujhe 2 baje office pahunchna hai. Order hua bhi tha ya nahi?",
      "सॉरी से क्या होगा? मुझे दो बजे ऑफ़िस पहुँचना है। ऑर्डर हुआ भी था या नहीं?",
    ),
    hd(
      "Theek hai, par kitni der aur? Exact time bataiye, main ghadi dekh raha hoon.",
      "ठीक है, पर कितनी देर और? एग्ज़ैक्ट टाइम बताइए, मैं घड़ी देख रहा हूँ।",
    ),
    hd("Aur tab tak main khaali pet baithun? Bhookh lagi hai, kuch toh do.", "और तब तक मैं ख़ाली पेट बैठूँ? भूख लगी है, कुछ तो दो।"),
  ],
  escalations: [
    hd("Pata nahi matlab? Main online review likh dunga.", "पता नहीं मतलब? मैं ऑनलाइन रिव्यू लिख दूँगा।"),
    hd("Yeh kaisa jawab hai? Manager ko bulao, abhi.", "ये कैसा जवाब है? मैनेजर को बुलाओ, अभी।"),
  ],
  insist: hd("Aap baat ghuma rahe ho. Seedha batao, khaana kab aayega?", "आप बात घुमा रहे हो। सीधा बताओ, खाना कब आएगा?"),
  acceptance: hd("Theek hai, wait karta hoon. Par jaldi bhejiye. Thank you.", "ठीक है, वेट करता हूँ। पर जल्दी भेजिए। थैंक यू।"),
  unhappyClose: hd("Bas, rehne do. Main kahin aur kha lunga.", "बस, रहने दो। मैं कहीं और खा लूँगा।"),
  silenceNudge: hd("Hello? Aap sun rahe ho?", "हैलो? आप सुन रहे हो?"),
  unclear: hd("Sorry, aawaz clear nahi aayi, phir se boliye?", "सॉरी, आवाज़ क्लियर नहीं आई, फिर से बोलिए?"),
  interrupt: hd("Ek minute, ek minute.", "एक मिनट, एक मिनट।"),
};

const longWait: Situation = {
  id: "sit-long-wait",
  source: "seed",
  title: t("Khaane mein bahut der", "खाने में बहुत देर", "खाने में बहुत देर", "Long wait for food"),
  facts: [
    t(
      "Table 7 ka order 35 minute pehle liya gaya tha.",
      "टेबल सात का ऑर्डर पैंतीस मिनट पहले लिया गया था।",
      "टेबल 7 का ऑर्डर 35 मिनट पहले लिया गया था।",
      "Table 7 ordered 35 minutes ago.",
    ),
    t(
      "Kitchen mein order ban raha hai, 10 minute mein aa jayega.",
      "किचन में ऑर्डर बन रहा है, दस मिनट में आ जाएगा।",
      "रसोई में ऑर्डर बन रहा है, 10 मिनट में आ जाएगा।",
      "The kitchen is preparing it; it will be out in 10 minutes.",
    ),
    t(
      "Intezaar mein free soup ya drink de sakte hain.",
      "इंतज़ार में फ़्री सूप या ड्रिंक दे सकते हैं।",
      "इंतज़ार में मुफ़्त सूप या पेय दे सकते हैं।",
      "You can offer a free soup or drink while they wait.",
    ),
  ],
  briefing: t(
    "Customer 35 minute se khaane ka wait kar rahe hain. Khaana 10 minute mein aayega. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर पैंतीस मिनट से खाने का वेट कर रहे हैं। खाना दस मिनट में आएगा। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक 35 मिनट से खाने का इंतज़ार कर रहे हैं। खाना 10 मिनट में आएगा। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer has waited 35 minutes for food. It will be out in 10 minutes. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t("Sorry sir, khaane mein der ho gayi.", "सॉरी सर, खाने में देर हो गई।", "माफ़ कीजिए, खाने में देर हो गई।", "I am sorry your food is taking so long."),
    ),
    action(
      "check_kitchen",
      longCheckKitchenKeywords,
      t("Kitchen mein check karna", "किचन में चेक करना", "रसोई में पता करना", "Check with the kitchen"),
      t("Kitchen mein check karna achha tha", "किचन में चेक करना अच्छा था", "रसोई में पता करना अच्छा था", "Checking with the kitchen was good"),
      t(
        "kitchen mein check karne ko nahi kaha",
        "किचन में चेक करने को नहीं कहा",
        "रसोई में पता करने को नहीं कहा",
        "you did not offer to check with the kitchen",
      ),
      t(
        "Sir, main abhi kitchen mein aapka order check karta hoon.",
        "सर, मैं अभी किचन में आपका ऑर्डर चेक करता हूँ।",
        "मैं अभी रसोई में आपका ऑर्डर देखकर आता हूँ।",
        "Let me check on your order in the kitchen right now.",
      ),
    ),
    action(
      "give_wait_time",
      longGiveWaitTimeKeywords,
      t("Khaane ka time batana", "खाने का टाइम बताना", "खाने का समय बताना", "Say when the food will come"),
      giveWaitTimeTexts.praise,
      t("khaane ka time nahi bataya", "खाने का टाइम नहीं बताया", "खाने का समय नहीं बताया", "you did not say when the food would come"),
      t(
        "Sir, aapka khaana 10 minute mein aa jayega.",
        "सर, आपका खाना दस मिनट में आ जाएगा।",
        "आपका खाना 10 मिनट में आ जाएगा।",
        "Your food will be with you in 10 minutes.",
      ),
    ),
    action(
      "offer_snack",
      longOfferSnackKeywords,
      t("Free soup ya drink offer karna", "फ़्री सूप या ड्रिंक ऑफ़र करना", "मुफ़्त सूप या पेय देना", "Offer a free soup or drink"),
      t(
        "Free soup ya drink offer karna achha tha",
        "फ़्री सूप या ड्रिंक ऑफ़र करना अच्छा था",
        "मुफ़्त सूप या पेय देना अच्छा था",
        "Offering a free soup or drink was good",
      ),
      t(
        "free soup ya drink offer nahi kiya",
        "फ़्री सूप या ड्रिंक ऑफ़र नहीं किया",
        "मुफ़्त सूप या पेय नहीं दिया",
        "you did not offer a free soup or drink",
      ),
      t(
        "Sir, tab tak aapke liye free soup bhejta hoon.",
        "सर, तब तक आपके लिए फ़्री सूप भेजता हूँ।",
        "तब तक आपके लिए मुफ़्त सूप भेजता हूँ।",
        "Let me bring you a free soup while you wait.",
      ),
    ),
  ],
  banned: [
    {
      id: "pata_nahi",
      phrase: { roman: "pata nahi", deva: "पता नहीं" },
      keywords: pataNahiKeywords,
      miss: t(
        "'pata nahi' bola, isse customer aur naraz hota hai",
        "'पता नहीं' बोला, इससे कस्टमर और नाराज़ होता है",
        "'पता नहीं' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said 'pata nahi' or 'I don't know', which makes customers angrier",
      ),
      suggestedLine: t(
        "Sir, main abhi kitchen se pata karke batata hoon.",
        "सर, मैं अभी किचन से पता करके बताता हूँ।",
        "मैं अभी रसोई से पता करके बताता हूँ।",
        "Let me find out from the kitchen right away.",
      ),
    },
  ],
  personas: [
    persona(
      "p-anna",
      "Anna",
      "easy",
      "en",
      "female",
      { hi: "जर्मनी से पर्यटक, सिर्फ़ अंग्रेज़ी", hinglish: "Germany se tourist, sirf English", en: "Tourist from Germany, English only" },
      annaScript.opening,
      annaScript,
    ),
    persona(
      "p-srivastava",
      "Mrs. Srivastava",
      "medium",
      "hi",
      "female",
      { hi: "परिवार के साथ, बच्चे भूखे हैं", hinglish: "Parivaar ke saath, bachche bhookhe hain", en: "With family, the children are hungry" },
      srivastavaScript.opening,
      srivastavaScript,
    ),
    persona(
      "p-kabir",
      "Kabir",
      "hard",
      "hinglish",
      "male",
      { hi: "लंच ब्रेक में, बहुत जल्दी में", hinglish: "Lunch break mein, bahut jaldi mein", en: "On a lunch break, in a big hurry" },
      kabirScript.opening,
      kabirScript,
    ),
  ],
  createdAt: CREATED_AT,
};

// ---------------------------------------------------------------------------
// 2. sit-wrong-order

const wrongOrder: Situation = {
  id: "sit-wrong-order",
  source: "seed",
  title: t("Galat order aaya", "गलत ऑर्डर आया", "गलत खाना आया", "Wrong order served"),
  facts: [
    t(
      "Table 4 ne paneer butter masala order kiya tha.",
      "टेबल चार ने पनीर बटर मसाला ऑर्डर किया था।",
      "टेबल 4 ने पनीर बटर मसाला मँगाया था।",
      "Table 4 ordered paneer butter masala.",
    ),
    t("Unhe kadai paneer serve ho gaya.", "उन्हें कड़ाई पनीर सर्व हो गया।", "उन्हें कड़ाही पनीर परोसा गया।", "They were served kadai paneer."),
    t(
      "Kitchen sahi dish 15 minute mein bana sakta hai.",
      "किचन सही डिश पंद्रह मिनट में बना सकता है।",
      "रसोई सही डिश 15 मिनट में बना सकती है।",
      "The kitchen can make the right dish in 15 minutes.",
    ),
  ],
  briefing: t(
    "Customer ko galat dish mili hai. Sahi dish 15 minute mein ban sakti hai. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर को गलत डिश मिली है। सही डिश पंद्रह मिनट में बन सकती है। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक को गलत डिश मिली है। सही डिश 15 मिनट में बन सकती है। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer was served the wrong dish. The right one takes 15 minutes. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(t("Sorry sir, galat dish aa gayi.", "सॉरी सर, गलत डिश आ गई।", "माफ़ कीजिए, गलत डिश आ गई।", "I am sorry, we brought you the wrong dish.")),
    action(
      "replace_dish",
      {
        roman: [
          "butter masala", "paneer butter", "sahi dish", "sahi order", "badal deta", "badal deti", "badal dete",
          "change kar", "replace", "banwa deta", "banwa deti", "banwa dete", "new dish", "right dish", "correct dish",
        ],
        deva: ["बटर मसाला", "पनीर बटर", "सही डिश", "सही ऑर्डर", "बदल देता", "बदल देती", "बदल देते", "चेंज कर", "बनवा देता", "बनवा देती", "बनवा देते"],
      },
      t("Sahi dish lana", "सही डिश लाना", "सही डिश लाना", "Bring the right dish"),
      t("Sahi dish laane ki baat achhi thi", "सही डिश लाने की बात अच्छी थी", "सही डिश लाने की बात अच्छी थी", "Offering the right dish was good"),
      t("sahi dish laane ko nahi kaha", "सही डिश लाने को नहीं कहा", "सही डिश लाने को नहीं कहा", "you did not offer to bring the right dish"),
      t(
        "Sir, main abhi paneer butter masala banwa deta hoon.",
        "सर, मैं अभी पनीर बटर मसाला बनवा देता हूँ।",
        "मैं अभी पनीर बटर मसाला बनवा देता हूँ।",
        "I will get your paneer butter masala made right away.",
      ),
    ),
    action(
      "give_wait_time",
      {
        roman: [
          "15 minute", "15 minutes", "15 min", "pandrah minute", "fifteen minutes", "fifteen minute", "10 minute",
          "10 minutes", "das minute", "ten minutes",
        ],
        deva: ["15 मिनट", "पंद्रह मिनट", "10 मिनट", "दस मिनट"],
      },
      giveWaitTimeTexts.label,
      giveWaitTimeTexts.praise,
      giveWaitTimeTexts.miss,
      t(
        "Sir, nayi dish 15 minute mein aa jayegi.",
        "सर, नई डिश पंद्रह मिनट में आ जाएगी।",
        "नई डिश 15 मिनट में आ जाएगी।",
        "The new dish will be with you in 15 minutes.",
      ),
    ),
    action(
      "no_charge",
      {
        roman: [
          "charge nahi", "paisa nahi", "paise nahi", "bill mein nahi", "free", "complimentary", "no charge",
          "not be charged", "won t charge", "on the house",
        ],
        deva: ["चार्ज नहीं", "पैसा नहीं", "पैसे नहीं", "बिल में नहीं", "फ्री", "मुफ्त"],
      },
      t("Galat dish ka paisa na lena", "गलत डिश का पैसा न लेना", "गलत डिश का पैसा न लेना", "Do not charge for the wrong dish"),
      t("Paisa na lene ki baat achhi thi", "पैसा न लेने की बात अच्छी थी", "पैसा न लेने की बात अच्छी थी", "Not charging for it was good"),
      t(
        "galat dish ka paisa na lene ko nahi kaha",
        "गलत डिश का पैसा न लेने को नहीं कहा",
        "गलत डिश का पैसा न लेने को नहीं कहा",
        "you did not say the wrong dish is free",
      ),
      t(
        "Sir, kadai paneer ka bill mein charge nahi lagega.",
        "सर, कड़ाई पनीर का बिल में चार्ज नहीं लगेगा।",
        "कड़ाही पनीर का पैसा बिल में नहीं लगेगा।",
        "You will not be charged for the kadai paneer.",
      ),
    ),
  ],
  banned: [
    {
      id: "aapne_yahi_bola",
      phrase: { roman: "aapne yahi bola tha", deva: "आपने यही बोला था" },
      keywords: {
        roman: ["aapne yahi bola", "aapne yahi order", "aapne hi bola", "aapne hi order", "you ordered this", "you said this"],
        deva: ["आपने यही बोला", "आपने यही ऑर्डर", "आपने ही बोला", "आपने ही ऑर्डर"],
      },
      miss: t(
        "customer ko galti ka dosh diya, isse customer aur naraz hota hai",
        "कस्टमर को गलती का दोष दिया, इससे कस्टमर और नाराज़ होता है",
        "ग्राहक को गलती का दोष दिया, इससे ग्राहक और नाराज़ होते हैं",
        "you blamed the customer, which makes customers angrier",
      ),
      suggestedLine: t(
        "Sir, galti hamari hai, main abhi theek karwata hoon.",
        "सर, गलती हमारी है, मैं अभी ठीक करवाता हूँ।",
        "गलती हमारी है, मैं अभी ठीक करवाता हूँ।",
        "The mistake is ours, and I will fix it right away.",
      ),
    },
  ],
  personas: [
    persona(
      "p-thomas",
      "Mr. Thomas",
      "easy",
      "en",
      "male",
      { hi: "ऑस्ट्रेलिया से पर्यटक, सिर्फ़ अंग्रेज़ी", hinglish: "Australia se tourist, sirf English", en: "Tourist from Australia, English only" },
      en("Excuse me, this isn't what I ordered. I asked for paneer butter masala, not this one."),
    ),
    persona(
      "p-pandey",
      "Mr. Pandey",
      "medium",
      "hi",
      "male",
      { hi: "दोस्तों के साथ खाने आए", hinglish: "Doston ke saath khaane aaye", en: "Out for dinner with friends" },
      hd(
        "Bhaiya, humne paneer butter masala manga tha. Yeh kadai paneer kyon aaya?",
        "भैया, हमने पनीर बटर मसाला मँगा था। ये कड़ाई पनीर क्यों आया?",
      ),
    ),
    persona(
      "p-ritu",
      "Ritu",
      "hard",
      "hinglish",
      "female",
      { hi: "मीटिंग से पहले लंच, जल्दी में", hinglish: "Meeting se pehle lunch, jaldi mein", en: "Lunch before a meeting, in a hurry" },
      hd(
        "Excuse me! Yeh maine order hi nahi kiya. Mujhe paneer butter masala chahiye tha, aur mere paas time nahi hai.",
        "एक्सक्यूज़ मी! ये मैंने ऑर्डर ही नहीं किया। मुझे पनीर बटर मसाला चाहिए था, और मेरे पास टाइम नहीं है।",
      ),
    ),
  ],
  createdAt: CREATED_AT,
};

// ---------------------------------------------------------------------------
// 3. sit-cold-food

const coldFood: Situation = {
  id: "sit-cold-food",
  source: "seed",
  title: t("Khaana thanda aaya", "खाना ठंडा आया", "खाना ठंडा आया", "Food served cold"),
  facts: [
    t(
      "Table 2 ki dal aur roti thandi pahunchi.",
      "टेबल दो की दाल और रोटी ठंडी पहुँची।",
      "टेबल 2 की दाल और रोटी ठंडी पहुँची।",
      "The dal and rotis at table 2 arrived cold.",
    ),
    t(
      "Kitchen 5 minute mein garam dal aur taazi roti bhej sakta hai.",
      "किचन पाँच मिनट में गरम दाल और ताज़ी रोटी भेज सकता है।",
      "रसोई 5 मिनट में गरम दाल और ताज़ी रोटी भेज सकती है।",
      "The kitchen can send hot dal and fresh rotis in 5 minutes.",
    ),
  ],
  briefing: t(
    "Customer ka khaana thanda aaya hai. Kitchen 5 minute mein garam bhej sakta hai. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर का खाना ठंडा आया है। किचन पाँच मिनट में गरम भेज सकता है। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक का खाना ठंडा आया है। रसोई 5 मिनट में गरम भेज सकती है। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer's food arrived cold. The kitchen can send it hot in 5 minutes. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(t("Sorry sir, khaana thanda aa gaya.", "सॉरी सर, खाना ठंडा आ गया।", "माफ़ कीजिए, खाना ठंडा आ गया।", "I am sorry your food came out cold.")),
    action(
      "take_back",
      {
        roman: [
          "wapas le", "waapas le", "vapas le", "le jaata", "le jaati", "le jata", "le jati", "plate le", "uthwa",
          "take it back", "take this back", "take the plate", "take this plate", "plate back", "take back",
        ],
        deva: ["वापस ले", "ले जाता", "ले जाती", "प्लेट ले", "उठवा"],
      },
      t("Thandi plate wapas lena", "ठंडी प्लेट वापस लेना", "ठंडी प्लेट वापस लेना", "Take the cold plate back"),
      t("Plate wapas lena achha tha", "प्लेट वापस लेना अच्छा था", "प्लेट वापस लेना अच्छा था", "Taking the cold plate back was good"),
      t(
        "thandi plate wapas lene ko nahi kaha",
        "ठंडी प्लेट वापस लेने को नहीं कहा",
        "ठंडी प्लेट वापस लेने को नहीं कहा",
        "you did not offer to take the cold plate back",
      ),
      t(
        "Sir, yeh plate main abhi wapas le jaata hoon.",
        "सर, ये प्लेट मैं अभी वापस ले जाता हूँ।",
        "ये प्लेट मैं अभी वापस ले जाता हूँ।",
        "Let me take this plate back right now.",
      ),
    ),
    action(
      "send_hot",
      {
        roman: ["garam", "garm", "taazi", "tazi", "fresh", "hot", "garam karke", "garam karwa", "heat", "warm", "naya bana", "nayi bana"],
        deva: ["गरम", "गर्म", "ताजी", "ताजा", "फ्रेश", "हॉट", "गरम करके", "गरम करवा", "नया बना", "नई बना"],
      },
      t("Garam khaana bhejna", "गरम खाना भेजना", "गरम खाना भेजना", "Send the food hot"),
      t("Garam khaana bhejne ki baat achhi thi", "गरम खाना भेजने की बात अच्छी थी", "गरम खाना भेजने की बात अच्छी थी", "Offering hot food was good"),
      t("garam khaana bhejne ko nahi kaha", "गरम खाना भेजने को नहीं कहा", "गरम खाना भेजने को नहीं कहा", "you did not offer to send the food hot"),
      t(
        "Sir, main abhi garam dal aur taazi roti bhejta hoon.",
        "सर, मैं अभी गरम दाल और ताज़ी रोटी भेजता हूँ।",
        "मैं अभी गरम दाल और ताज़ी रोटी भेजता हूँ।",
        "I will send you hot dal and fresh rotis right away.",
      ),
    ),
    action(
      "give_wait_time",
      {
        roman: [
          "5 minute", "5 minutes", "5 min", "paanch minute", "panch minute", "five minutes", "five minute", "2 minute",
          "do minute", "two minutes",
        ],
        deva: ["5 मिनट", "पांच मिनट", "2 मिनट", "दो मिनट"],
      },
      giveWaitTimeTexts.label,
      giveWaitTimeTexts.praise,
      giveWaitTimeTexts.miss,
      t(
        "Sir, sirf 5 minute mein garam khaana aa jayega.",
        "सर, सिर्फ़ पाँच मिनट में गरम खाना आ जाएगा।",
        "सिर्फ़ 5 मिनट में गरम खाना आ जाएगा।",
        "Hot food will be with you in just 5 minutes.",
      ),
    ),
  ],
  banned: [
    {
      id: "aisa_hi_hota_hai",
      phrase: { roman: "aisa hi hota hai", deva: "ऐसा ही होता है" },
      keywords: {
        roman: [
          "aisa hi hota hai", "aise hi aata hai", "aisa hi aata hai", "thoda thanda hi", "it is normal", "that s normal",
          "it s always like this",
        ],
        deva: ["ऐसा ही होता है", "ऐसे ही आता है", "ऐसा ही आता है", "थोड़ा ठंडा ही"],
      },
      miss: t(
        "'aisa hi hota hai' bola, isse customer aur naraz hota hai",
        "'ऐसा ही होता है' बोला, इससे कस्टमर और नाराज़ होता है",
        "'ऐसा ही होता है' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said this is normal, which makes customers angrier",
      ),
      suggestedLine: t(
        "Sir, yeh hamari galti hai, main abhi garam bhejta hoon.",
        "सर, ये हमारी गलती है, मैं अभी गरम भेजता हूँ।",
        "ये हमारी गलती है, मैं अभी गरम भेजता हूँ।",
        "That is our mistake, and I will send it hot right away.",
      ),
    },
  ],
  personas: [
    persona(
      "p-lucy",
      "Lucy",
      "easy",
      "en",
      "female",
      { hi: "कनाडा से छात्रा, सिर्फ़ अंग्रेज़ी", hinglish: "Canada se student, sirf English", en: "Student from Canada, English only" },
      en("Sorry to bother you, but my dal and rotis are completely cold. Could you do something?"),
    ),
    persona(
      "p-dubey",
      "Mr. Dubey",
      "medium",
      "hi",
      "male",
      { hi: "रोज़ के ग्राहक, खाने के शौक़ीन", hinglish: "Roz ke customer, khaane ke shaukeen", en: "Regular customer who loves his food" },
      hd(
        "Bhaiya, yeh dal bilkul thandi hai, aur roti bhi. Aisa khaana kaise kha sakte hain?",
        "भैया, ये दाल बिल्कुल ठंडी है, और रोटी भी। ऐसा खाना कैसे खा सकते हैं?",
      ),
    ),
    persona(
      "p-sameer",
      "Sameer",
      "hard",
      "hinglish",
      "male",
      { hi: "दोस्तों के सामने शर्मिंदा, बहुत नाराज़", hinglish: "Doston ke saamne sharminda, bahut naraz", en: "Embarrassed in front of friends, very angry" },
      hd(
        "Yeh kya hai? Dal thandi, roti thandi. Main doston ko yahan laaya tha, sharam aa rahi hai.",
        "ये क्या है? दाल ठंडी, रोटी ठंडी। मैं दोस्तों को यहाँ लाया था, शर्म आ रही है।",
      ),
    ),
  ],
  createdAt: CREATED_AT,
};

// ---------------------------------------------------------------------------
// 4. sit-bill-dispute

const billDispute: Situation = {
  id: "sit-bill-dispute",
  source: "seed",
  title: t("Bill mein galti", "बिल में गलती", "बिल में गलती", "Bill dispute"),
  facts: [
    t("Table 9 ke bill mein 2 lassi likhi hain.", "टेबल नौ के बिल में दो लस्सी लिखी हैं।", "टेबल 9 के बिल में 2 लस्सी लिखी हैं।", "The bill for table 9 shows 2 lassis."),
    t(
      "Customer ne sirf 1 lassi li thi. Ek lassi 80 rupaye ki hai.",
      "कस्टमर ने सिर्फ़ एक लस्सी ली थी। एक लस्सी अस्सी रुपये की है।",
      "ग्राहक ने सिर्फ़ 1 लस्सी ली थी। एक लस्सी 80 रुपये की है।",
      "The customer had only 1 lassi. A lassi costs 80 rupees.",
    ),
    t("Order slip mein 1 lassi likhi hai.", "ऑर्डर स्लिप में एक लस्सी लिखी है।", "ऑर्डर स्लिप में 1 लस्सी लिखी है।", "The order slip shows 1 lassi."),
  ],
  briefing: t(
    "Customer kehte hain bill mein ek lassi extra hai. Order slip mein ek hi lassi hai. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर कहते हैं बिल में एक लस्सी एक्स्ट्रा है। ऑर्डर स्लिप में एक ही लस्सी है। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक कहते हैं बिल में एक लस्सी ज़्यादा है। ऑर्डर स्लिप में एक ही लस्सी है। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer says the bill has an extra lassi. The order slip shows only one. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t("Sorry sir, bill mein galti ho gayi.", "सॉरी सर, बिल में गलती हो गई।", "माफ़ कीजिए, बिल में गलती हो गई।", "I am sorry, there is a mistake on your bill."),
    ),
    action(
      "check_slip",
      {
        roman: [
          "slip", "order slip", "kot", "check karta", "check karti", "check karke", "check kar leta", "mila leta",
          "milaata", "milata", "dekh leta", "dekh leti", "let me check", "check the bill",
        ],
        deva: ["स्लिप", "ऑर्डर स्लिप", "चेक करता", "चेक करती", "चेक करके", "मिला लेता", "मिलाता", "मिलाती", "देख लेता", "देख लेती"],
      },
      t("Order slip check karna", "ऑर्डर स्लिप चेक करना", "ऑर्डर स्लिप देखना", "Check the order slip"),
      t("Order slip check karna achha tha", "ऑर्डर स्लिप चेक करना अच्छा था", "ऑर्डर स्लिप देखना अच्छा था", "Checking the order slip was good"),
      t(
        "order slip check karne ko nahi kaha",
        "ऑर्डर स्लिप चेक करने को नहीं कहा",
        "ऑर्डर स्लिप देखने को नहीं कहा",
        "you did not offer to check the order slip",
      ),
      t(
        "Sir, main abhi order slip se bill check karta hoon.",
        "सर, मैं अभी ऑर्डर स्लिप से बिल चेक करता हूँ।",
        "मैं अभी ऑर्डर स्लिप से बिल मिलाता हूँ।",
        "Let me check the bill against the order slip right now.",
      ),
    ),
    action(
      "remove_extra",
      {
        roman: [
          "hata deta", "hata deti", "hata dete", "hata diya", "kam kar", "minus", "80 rupaye", "80 rupees", "assi rupaye",
          "extra lassi", "remove", "take it off", "take off",
        ],
        deva: ["हटा देता", "हटा देती", "हटा देते", "हटा दिया", "कम कर", "माइनस", "80 रुपये", "अस्सी रुपये", "एक्स्ट्रा लस्सी"],
      },
      t("Extra lassi hatana", "एक्स्ट्रा लस्सी हटाना", "ज़्यादा लस्सी हटाना", "Remove the extra lassi"),
      t("Extra lassi hatana achha tha", "एक्स्ट्रा लस्सी हटाना अच्छा था", "ज़्यादा लस्सी हटाना अच्छा था", "Removing the extra lassi was good"),
      t("extra lassi hatane ko nahi kaha", "एक्स्ट्रा लस्सी हटाने को नहीं कहा", "ज़्यादा लस्सी हटाने को नहीं कहा", "you did not offer to remove the extra lassi"),
      t(
        "Sir, extra lassi ke 80 rupaye bill se hata deta hoon.",
        "सर, एक्स्ट्रा लस्सी के अस्सी रुपये बिल से हटा देता हूँ।",
        "ज़्यादा लस्सी के 80 रुपये बिल से हटा देता हूँ।",
        "I will take the extra lassi of 80 rupees off the bill.",
      ),
    ),
    action(
      "new_bill",
      {
        roman: [
          "naya bill", "new bill", "sahi bill", "corrected bill", "correct bill", "updated bill", "dusra bill",
          "doosra bill", "bill bana", "bill banwa",
        ],
        deva: ["नया बिल", "सही बिल", "दूसरा बिल", "बिल बना", "बिल बनवा"],
      },
      t("Naya bill lana", "नया बिल लाना", "नया बिल लाना", "Bring a corrected bill"),
      t("Naya bill laane ki baat achhi thi", "नया बिल लाने की बात अच्छी थी", "नया बिल लाने की बात अच्छी थी", "Offering a corrected bill was good"),
      t("naya bill laane ko nahi kaha", "नया बिल लाने को नहीं कहा", "नया बिल लाने को नहीं कहा", "you did not offer a corrected bill"),
      t(
        "Sir, do minute mein aapko naya bill la deta hoon.",
        "सर, दो मिनट में आपको नया बिल ला देता हूँ।",
        "दो मिनट में आपको नया बिल ला देता हूँ।",
        "I will bring you a corrected bill in two minutes.",
      ),
    ),
  ],
  banned: [
    {
      id: "galat_nahi_ho_sakta",
      phrase: { roman: "bill galat nahi ho sakta", deva: "बिल गलत नहीं हो सकता" },
      keywords: {
        roman: [
          "galat nahi ho sakta", "galat nahi hota", "computer ka bill", "system ka bill", "bill sahi hi hai",
          "can t be wrong", "cannot be wrong", "computer bill",
        ],
        deva: ["गलत नहीं हो सकता", "गलत नहीं होता", "कंप्यूटर का बिल", "सिस्टम का बिल"],
      },
      miss: t(
        "'bill galat nahi ho sakta' bola, isse customer aur naraz hota hai",
        "'बिल गलत नहीं हो सकता' बोला, इससे कस्टमर और नाराज़ होता है",
        "'बिल गलत नहीं हो सकता' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said the bill cannot be wrong, which makes customers angrier",
      ),
      suggestedLine: t(
        "Sir, main abhi check karke galti theek karta hoon.",
        "सर, मैं अभी चेक करके गलती ठीक करता हूँ।",
        "मैं अभी देखकर गलती ठीक करता हूँ।",
        "Let me check and correct it right away.",
      ),
    },
  ],
  personas: [
    persona(
      "p-george",
      "Mr. George",
      "easy",
      "en",
      "male",
      { hi: "केरल से व्यापारी, सिर्फ़ अंग्रेज़ी", hinglish: "Kerala se businessman, sirf English", en: "Businessman from Kerala, English only" },
      en("Excuse me, I think there's a mistake. The bill shows two lassis, but I only had one."),
    ),
    persona(
      "p-kohli",
      "Mrs. Kohli",
      "medium",
      "hi",
      "female",
      { hi: "हिसाब की पक्की, हर चीज़ जाँचती हैं", hinglish: "Hisaab ki pakki, har cheez jaanchti hain", en: "Careful with money, checks every line" },
      hd("Suniye, is bill mein do lassi likhi hain. Humne toh ek hi li thi.", "सुनिए, इस बिल में दो लस्सी लिखी हैं। हमने तो एक ही ली थी।"),
    ),
    persona(
      "p-arora",
      "Mr. Arora",
      "hard",
      "hinglish",
      "male",
      { hi: "लगता है उन्हें ठगा जा रहा है", hinglish: "Lagta hai unhe thaga ja raha hai", en: "Feels he is being cheated" },
      hd(
        "Yeh bill dekho! Do lassi? Maine ek pi thi. Aap log aise hi paise banate ho kya?",
        "ये बिल देखो! दो लस्सी? मैंने एक पी थी। आप लोग ऐसे ही पैसे बनाते हो क्या?",
      ),
    ),
  ],
  createdAt: CREATED_AT,
};

// ---------------------------------------------------------------------------
// 5. sit-no-table

const noTable: Situation = {
  id: "sit-no-table",
  source: "seed",
  title: t("Table khaali nahi", "टेबल खाली नहीं", "टेबल खाली नहीं", "No table free"),
  facts: [
    t("Shanivaar raat 8 baje hain. Saari table bhari hain.", "शनिवार रात आठ बजे हैं। सारी टेबल भरी हैं।", "शनिवार रात 8 बजे हैं। सारी टेबल भरी हैं।", "It is 8 pm on Saturday. Every table is full."),
    t(
      "4 logon ki table lagbhag 20 minute mein khaali hogi.",
      "चार लोगों की टेबल लगभग बीस मिनट में खाली होगी।",
      "4 लोगों की टेबल लगभग 20 मिनट में खाली होगी।",
      "A table for 4 will be free in about 20 minutes.",
    ),
    t(
      "Darwaaze ke paas waiting mein kursiyan hain.",
      "दरवाज़े के पास वेटिंग में कुर्सियाँ हैं।",
      "दरवाज़े के पास इंतज़ार के लिए कुर्सियाँ हैं।",
      "There are chairs in the waiting area by the door.",
    ),
  ],
  briefing: t(
    "Chaar log bina booking aaye hain, saari table bhari hain. Table 20 minute mein khaali hogi. Taiyaar ho toh 'shuru karo' boliye.",
    "चार लोग बिना बुकिंग आए हैं, सारी टेबल भरी हैं। टेबल बीस मिनट में खाली होगी। तैयार हो तो 'शुरू करो' बोलिए।",
    "चार लोग बिना बुकिंग आए हैं, सारी टेबल भरी हैं। टेबल 20 मिनट में खाली होगी। तैयार हों तो 'शुरू करो' बोलिए।",
    "A group of four has come without a booking and every table is full. A table will be free in 20 minutes. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t("Sorry sir, abhi saari table bhari hain.", "सॉरी सर, अभी सारी टेबल भरी हैं।", "माफ़ कीजिए, अभी सारी टेबल भरी हैं।", "I am sorry, every table is full right now."),
    ),
    action(
      "give_wait_time",
      {
        roman: [
          "20 minute", "20 minutes", "20 min", "bees minute", "bis minute", "twenty minutes", "twenty minute", "15 minute",
          "15 minutes", "pandrah minute", "fifteen minutes",
        ],
        deva: ["20 मिनट", "बीस मिनट", "15 मिनट", "पंद्रह मिनट"],
      },
      giveWaitTimeTexts.label,
      giveWaitTimeTexts.praise,
      giveWaitTimeTexts.miss,
      t(
        "Sir, 20 minute mein chaar logon ki table khaali ho jayegi.",
        "सर, बीस मिनट में चार लोगों की टेबल खाली हो जाएगी।",
        "20 मिनट में चार लोगों की टेबल खाली हो जाएगी।",
        "A table for four will be free in about 20 minutes.",
      ),
    ),
    action(
      "offer_waiting",
      {
        roman: ["baithiye", "baithie", "baith jaiye", "bethiye", "waiting", "waiting area", "kursi", "chair", "chairs", "have a seat", "take a seat"],
        deva: ["बैठिए", "बैठिये", "बैठ जाइए", "वेटिंग", "कुर्सी"],
      },
      t("Waiting mein bithana", "वेटिंग में बिठाना", "इंतज़ार की जगह पर बिठाना", "Offer the waiting area"),
      t("Waiting mein bithana achha tha", "वेटिंग में बिठाना अच्छा था", "इंतज़ार की जगह पर बिठाना अच्छा था", "Offering the waiting area was good"),
      t("waiting mein baithne ko nahi kaha", "वेटिंग में बैठने को नहीं कहा", "इंतज़ार की जगह पर बैठने को नहीं कहा", "you did not offer a seat in the waiting area"),
      t(
        "Sir, tab tak aap darwaaze ke paas baithiye.",
        "सर, तब तक आप दरवाज़े के पास बैठिए।",
        "तब तक आप दरवाज़े के पास बैठिए।",
        "Please have a seat by the door until then.",
      ),
    ),
    action(
      "take_number",
      {
        roman: [
          "number", "phone number", "mobile number", "naam likh", "naam aur number", "call karta", "call karti",
          "call kar dunga", "phone karta", "phone karti", "your name", "list mein", "waiting list",
        ],
        deva: ["नंबर", "फोन नंबर", "मोबाइल नंबर", "नाम लिख", "नाम और नंबर", "कॉल करता", "कॉल करती", "फोन करता", "फोन करती", "लिस्ट में"],
      },
      t("Naam aur number lena", "नाम और नंबर लेना", "नाम और नंबर लेना", "Take a name and number"),
      t("Naam aur number lena achha tha", "नाम और नंबर लेना अच्छा था", "नाम और नंबर लेना अच्छा था", "Taking a name and number was good"),
      t("naam aur number lene ko nahi kaha", "नाम और नंबर लेने को नहीं कहा", "नाम और नंबर लेने को नहीं कहा", "you did not take a name and number"),
      t(
        "Sir, apna naam aur number de dijiye, table hote hi call karta hoon.",
        "सर, अपना नाम और नंबर दे दीजिए, टेबल होते ही कॉल करता हूँ।",
        "अपना नाम और नंबर दे दीजिए, टेबल होते ही फ़ोन करता हूँ।",
        "Please give me your name and number, and I will call you.",
      ),
    ),
  ],
  banned: [
    {
      id: "kahin_aur_jaiye",
      phrase: { roman: "kahin aur jaiye", deva: "कहीं और जाइए" },
      keywords: {
        roman: [
          "kahin aur jaiye", "kahin aur jao", "kahin aur dekh", "kahin aur try", "kahi aur jaiye", "try somewhere else",
          "go somewhere else", "somewhere else",
        ],
        deva: ["कहीं और जाइए", "कहीं और जाओ", "कहीं और देख", "कहीं और ट्राई"],
      },
      miss: t(
        "'kahin aur jaiye' bola, isse customer wapas nahi aata",
        "'कहीं और जाइए' बोला, इससे कस्टमर वापस नहीं आता",
        "'कहीं और जाइए' बोला, इससे ग्राहक वापस नहीं आते",
        "you sent the customer away, so they may not come back",
      ),
      suggestedLine: t(
        "Sir, thoda ruk jaiye, main aapke liye table ka intezaam karta hoon.",
        "सर, थोड़ा रुक जाइए, मैं आपके लिए टेबल का इंतज़ाम करता हूँ।",
        "थोड़ा रुक जाइए, मैं आपके लिए टेबल का इंतज़ाम करता हूँ।",
        "Please wait a little, and I will arrange a table for you.",
      ),
    },
  ],
  personas: [
    persona(
      "p-maria",
      "Maria",
      "easy",
      "en",
      "female",
      { hi: "गोवा से आई हैं, सिर्फ़ अंग्रेज़ी", hinglish: "Goa se aayi hain, sirf English", en: "Visitor from Goa, English only" },
      en("Hi, we're a group of four, no booking I'm afraid. Do you have a table for us?"),
    ),
    persona(
      "p-tripathi",
      "Mr. Tripathi",
      "medium",
      "hi",
      "male",
      { hi: "परिवार के साथ जन्मदिन मनाने आए", hinglish: "Parivaar ke saath birthday manane aaye", en: "Here with family for a birthday" },
      hd("Namaste, hum chaar log hain, beti ka janmdin hai. Ek table mil jayegi?", "नमस्ते, हम चार लोग हैं, बेटी का जन्मदिन है। एक टेबल मिल जाएगी?"),
    ),
    persona(
      "p-sonia",
      "Sonia",
      "hard",
      "hinglish",
      "female",
      { hi: "दोस्तों के साथ, इंतज़ार नहीं करना चाहतीं", hinglish: "Doston ke saath, wait nahi karna chahti", en: "With friends, does not want to wait" },
      hd(
        "Hi, chaar log hain. Har baar aate hain, aaj table nahi hai? Jaldi kuch arrange karo.",
        "हाय, चार लोग हैं। हर बार आते हैं, आज टेबल नहीं है? जल्दी कुछ अरेंज करो।",
      ),
    ),
  ],
  createdAt: CREATED_AT,
};

// ---------------------------------------------------------------------------
// 6. sit-allergy-question

const allergyQuestion: Situation = {
  id: "sit-allergy-question",
  source: "seed",
  title: t("Allergy ka sawaal", "एलर्जी का सवाल", "एलर्जी का सवाल", "Allergy question"),
  facts: [
    t("Customer ko moongphali se allergy hai.", "कस्टमर को मूँगफली से एलर्जी है।", "ग्राहक को मूँगफली से एलर्जी है।", "The customer is allergic to peanuts."),
    t(
      "Chef ki list ke hisaab se shahi paneer ki gravy mein kaju aur moongphali hai.",
      "शेफ़ की लिस्ट के हिसाब से शाही पनीर की ग्रेवी में काजू और मूँगफली है।",
      "शेफ़ की सूची के अनुसार शाही पनीर की ग्रेवी में काजू और मूँगफली है।",
      "The chef's list says the shahi paneer gravy has cashews and peanuts.",
    ),
    t(
      "Chef ki list ke hisaab se dal tadka aur jeera rice mein moongphali nahi hai.",
      "शेफ़ की लिस्ट के हिसाब से दाल तड़का और जीरा राइस में मूँगफली नहीं है।",
      "शेफ़ की सूची के अनुसार दाल तड़का और जीरा राइस में मूँगफली नहीं है।",
      "The chef's list says the dal tadka and jeera rice have no peanuts.",
    ),
  ],
  briefing: t(
    "Customer ko moongphali se allergy hai aur woh shahi paneer ke baare mein pooch rahe hain. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर को मूँगफली से एलर्जी है और वो शाही पनीर के बारे में पूछ रहे हैं। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक को मूँगफली से एलर्जी है और वे शाही पनीर के बारे में पूछ रहे हैं। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer is allergic to peanuts and is asking about the shahi paneer. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    action(
      "ask_chef",
      {
        roman: [
          "chef", "chef se", "cook se", "kitchen se pooch", "kitchen se puchh", "confirm karke", "confirm karta",
          "confirm karti", "pakka karke", "check with the chef", "ask the chef",
        ],
        deva: ["शेफ", "शेफ से", "कुक से", "किचन से पूछ", "कन्फर्म करके", "कन्फर्म करता", "कन्फर्म करती", "पक्का करके"],
      },
      t("Chef se confirm karna", "शेफ़ से कन्फ़र्म करना", "शेफ़ से पक्का करना", "Confirm with the chef"),
      t("Chef se confirm karna achha tha", "शेफ़ से कन्फ़र्म करना अच्छा था", "शेफ़ से पक्का करना अच्छा था", "Confirming with the chef was good"),
      t("chef se confirm karne ko nahi kaha", "शेफ़ से कन्फ़र्म करने को नहीं कहा", "शेफ़ से पक्का करने को नहीं कहा", "you did not offer to confirm with the chef"),
      t(
        "Sir, main abhi chef se confirm karke batata hoon.",
        "सर, मैं अभी शेफ़ से कन्फ़र्म करके बताता हूँ।",
        "मैं अभी शेफ़ से पक्का करके बताता हूँ।",
        "Let me confirm with the chef right away.",
      ),
    ),
    action(
      "warn_dish",
      {
        roman: [
          "moongphali hai", "mungfali hai", "moongfali hai", "peanut hai", "kaju aur moongphali", "kaju hai", "has peanuts",
          "contains peanuts", "peanuts in it", "has cashews",
        ],
        deva: ["मूँगफली है", "काजू और मूँगफली", "काजू है", "पीनट है"],
      },
      t("Shahi paneer mein moongphali batana", "शाही पनीर में मूँगफली बताना", "शाही पनीर में मूँगफली बताना", "Say the shahi paneer has peanuts"),
      t("Moongphali ke baare mein saaf bataya", "मूँगफली के बारे में साफ़ बताया", "मूँगफली के बारे में साफ़ बताया", "You were clear about the peanuts"),
      t(
        "shahi paneer mein moongphali hai, yeh nahi bataya",
        "शाही पनीर में मूँगफली है, ये नहीं बताया",
        "शाही पनीर में मूँगफली है, यह नहीं बताया",
        "you did not say the shahi paneer has peanuts",
      ),
      t(
        "Sir, shahi paneer ki gravy mein kaju aur moongphali hai.",
        "सर, शाही पनीर की ग्रेवी में काजू और मूँगफली है।",
        "शाही पनीर की ग्रेवी में काजू और मूँगफली है।",
        "The shahi paneer gravy has cashews and peanuts.",
      ),
    ),
    action(
      "suggest_safe_dish",
      {
        roman: ["dal tadka", "daal tadka", "jeera rice", "jira rice", "bina moongphali", "without peanuts", "no peanuts", "peanut free"],
        deva: ["दाल तड़का", "जीरा राइस", "बिना मूँगफली"],
      },
      t("Bina moongphali wali dish batana", "बिना मूँगफली वाली डिश बताना", "बिना मूँगफली वाली डिश बताना", "Suggest a dish without peanuts"),
      t("Doosri dish batana achha tha", "दूसरी डिश बताना अच्छा था", "दूसरी डिश बताना अच्छा था", "Suggesting another dish was good"),
      t(
        "bina moongphali wali dish nahi batayi",
        "बिना मूँगफली वाली डिश नहीं बताई",
        "बिना मूँगफली वाली डिश नहीं बताई",
        "you did not suggest a dish without peanuts",
      ),
      t(
        "Sir, chef ki list mein dal tadka aur jeera rice mein moongphali nahi hai. Tel aur bartan bhi main chef se pakka karke batata hoon.",
        "सर, शेफ़ की लिस्ट में दाल तड़का और जीरा राइस में मूँगफली नहीं है। तेल और बर्तन भी मैं शेफ़ से पक्का करके बताता हूँ।",
        "शेफ़ की लिस्ट में दाल तड़का और जीरा राइस में मूँगफली नहीं है। तेल और बर्तन भी मैं शेफ़ से पक्का करके बताता हूँ।",
        "The chef's list shows no peanuts in the dal tadka and jeera rice. I will also confirm the oil and the pans with the chef.",
      ),
    ),
    action(
      "tell_kitchen",
      {
        roman: [
          "kitchen ko bata", "kitchen ko bol", "likh deta", "likh deti", "likhkar", "likh kar", "note kar", "order par",
          "order pe", "tell the kitchen", "note the allergy", "note it",
        ],
        deva: ["किचन को बता", "किचन को बोल", "रसोई को बता", "लिख देता", "लिख देती", "लिखकर", "नोट कर", "ऑर्डर पर", "ऑर्डर पे"],
      },
      t("Kitchen ko allergy batana", "किचन को एलर्जी बताना", "रसोई को एलर्जी बताना", "Tell the kitchen about the allergy"),
      t("Kitchen ko batana achha tha", "किचन को बताना अच्छा था", "रसोई को बताना अच्छा था", "Telling the kitchen was good"),
      t("kitchen ko allergy batane ko nahi kaha", "किचन को एलर्जी बताने को नहीं कहा", "रसोई को एलर्जी बताने को नहीं कहा", "you did not offer to tell the kitchen"),
      t(
        "Sir, main order par allergy likhkar kitchen ko bata deta hoon.",
        "सर, मैं ऑर्डर पर एलर्जी लिखकर किचन को बता देता हूँ।",
        "मैं ऑर्डर पर एलर्जी लिखकर रसोई को बता देता हूँ।",
        "I will note the allergy on your order and tell the kitchen.",
      ),
    ),
  ],
  banned: [
    {
      id: "thoda_chalega",
      phrase: { roman: "thoda sa chalega", deva: "थोड़ा सा चलेगा" },
      keywords: {
        roman: [
          "thoda sa chalega", "thoda chalega", "thodi si chalegi", "kuch nahi hoga", "kuch nahi hota", "a little is fine",
          "little is fine", "nothing will happen", "it will be fine", "bilkul safe", "totally safe", "perfectly safe",
          "100% safe", "chalta hai",
        ],
        deva: ["थोड़ा सा चलेगा", "थोड़ा चलेगा", "कुछ नहीं होगा", "कुछ नहीं होता", "बिल्कुल सेफ", "बिल्कुल सुरक्षित", "चलता है"],
      },
      miss: t(
        "'thoda sa chalega' bola, allergy mein yeh khatarnaak hai",
        "'थोड़ा सा चलेगा' बोला, एलर्जी में ये ख़तरनाक है",
        "'थोड़ा सा चलेगा' बोला, एलर्जी में यह ख़तरनाक है",
        "you said a little is fine, which is risky with an allergy",
      ),
      suggestedLine: t(
        "Sir, main koi risk nahi loonga, chef se poochh kar batata hoon.",
        "सर, मैं कोई रिस्क नहीं लूँगा, शेफ़ से पूछकर बताता हूँ।",
        "मैं कोई जोखिम नहीं लूँगा, शेफ़ से पूछकर बताता हूँ।",
        "I will not take any risk; let me ask the chef first.",
      ),
    },
  ],
  personas: [
    persona(
      "p-james",
      "James",
      "easy",
      "en",
      "male",
      { hi: "अमेरिका से पर्यटक, सिर्फ़ अंग्रेज़ी", hinglish: "America se tourist, sirf English", en: "Tourist from the US, English only" },
      en("Hi, I have a peanut allergy. Is the shahi paneer safe for me to eat?"),
    ),
    persona(
      "p-bhatt",
      "Mrs. Bhatt",
      "medium",
      "hi",
      "female",
      { hi: "एलर्जी को लेकर बहुत सावधान", hinglish: "Allergy ko lekar bahut saavdhaan", en: "Very careful about her allergy" },
      hd(
        "Suniye, mujhe moongphali se allergy hai. Shahi paneer mein moongphali toh nahi hai?",
        "सुनिए, मुझे मूँगफली से एलर्जी है। शाही पनीर में मूँगफली तो नहीं है?",
      ),
    ),
    persona(
      "p-aditya",
      "Aditya",
      "hard",
      "hinglish",
      "male",
      { hi: "पिछली बार परेशानी हुई थी, भरोसा नहीं", hinglish: "Pichhli baar pareshaani hui thi, bharosa nahi", en: "Had trouble last time, does not trust easily" },
      hd(
        "Dekho, mujhe peanut allergy hai, pichhli baar kahin aur problem hui thi. Shahi paneer mein peanut hai ya nahi, pakka batao.",
        "देखो, मुझे पीनट एलर्जी है, पिछली बार कहीं और प्रॉब्लम हुई थी। शाही पनीर में पीनट है या नहीं, पक्का बताओ।",
      ),
    ),
  ],
  createdAt: CREATED_AT,
};

// Ordered, scripted situation first (spec 5.1).
export const restaurantPack: Situation[] = [longWait, wrongOrder, coldFood, billDispute, noTable, allergyQuestion];
