import type { Action, Banned, Difficulty, KeywordSet, Line, Persona, Script, Situation, Text3 } from "../../types";
import { apologiseKeywords } from "../keywords";

// Retail/shop starter pack (spec 5.1): "Price mismatch" is scripted (full round-1 script set, R1 4.6 and 4.7), the
// other five have LLM-driven personas (script null). Content written to the level of spec-clarifications 11.3, with
// "customer" wording (spec 5.1, OQ-37, AC-63). Ids follow architecture R2-5.2 (IRREVERSIBLE once stored).

const CREATED_AT = "2026-12-09T00:00:00.000Z";

// Column order as the 11.3 string tables: Hinglish, Hinglish Devanagari, Hindi, English.
function t(hinglish: string, hinglishDeva: string, hi: string, en: string): Text3 {
  return { hi, hinglish, hinglishDeva, en };
}

// Same id, label, praise, miss and keywords as the seed action `apologise` (11.3 rule); only the line differs.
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

// Persona rules of 11.3: pushbacks 1, 2, 3; interrupt only for hard (20 s); voice from the 4.2 generated rows;
// easy speaks English only, medium Hindi, hard Hinglish; description.hinglishDeva equals hi.
const LANG_BY_DIFFICULTY = { easy: "en", medium: "hi", hard: "hinglish" } as const;
const PUSHBACKS = { easy: 1, medium: 2, hard: 3 } as const;

function persona(
  id: string,
  name: string,
  difficulty: Difficulty,
  gender: "male" | "female",
  description: { hi: string; hinglish: string; en: string },
  opening: Line,
  script: Script | null = null,
): Persona {
  const englishOnly = difficulty === "easy";
  return {
    id,
    name,
    description: { hi: description.hi, hinglish: description.hinglish, hinglishDeva: description.hi, en: description.en },
    difficulty,
    language: LANG_BY_DIFFICULTY[difficulty],
    englishOnly,
    gender,
    pushbacks: PUSHBACKS[difficulty],
    interruptAfterSec: difficulty === "hard" ? 20 : null,
    voice: {
      pitch: gender === "male" ? 0.75 : 1.3,
      rate: gender === "male" ? 1.05 : 0.95,
      prefer: englishOnly ? "en-GB" : "hi-IN",
    },
    opening,
    script,
  };
}

function kw(roman: string[], deva: string[]): KeywordSet {
  return { roman, deva };
}

function banned(id: string, phrase: { roman: string; deva: string }, keywords: KeywordSet, miss: Text3, suggestedLine: Text3): Banned {
  return { id, phrase, keywords, miss, suggestedLine };
}

// ---------------------------------------------------------------------------------------------------------------
// 1. sit-price-mismatch (scripted)

const lauraScript: Script = {
  opening: { roman: "Hi, the tag on this shirt says 500 rupees, but the bill says 650. Could you check, please?", deva: null },
  pushbacks: [{ roman: "But the tag clearly says 500. Why should I pay more?", deva: null }],
  escalations: [
    { roman: "The system? That's not my problem. The tag says 500.", deva: null },
    { roman: "Honestly, this feels unfair. I might just leave the shirt.", deva: null },
  ],
  insist: { roman: "Sorry, I'm not sure I follow. Which price do I pay?", deva: null },
  acceptance: { roman: "Great, 500 it is. Thank you for sorting it out.", deva: null },
  unhappyClose: { roman: "Never mind. I'll leave the shirt here.", deva: null },
  silenceNudge: { roman: "Hello? Are you still there?", deva: null },
  unclear: { roman: "Sorry, I didn't quite catch that. Could you say it again?", deva: null },
  interrupt: null,
};

const pandeyScript: Script = {
  opening: {
    roman: "Namaste. Kameez ke tag par 500 likha hai, par bill mein 650 aa raha hai. Yeh kaise?",
    deva: "नमस्ते। कमीज़ के टैग पर पाँच सौ लिखा है, पर बिल में छह सौ पचास आ रहा है। यह कैसे?",
  },
  pushbacks: [
    {
      roman: "Galti aapki hai, toh zyada paise main kyon doon? Theek se dekhiye.",
      deva: "गलती आपकी है, तो ज़्यादा पैसे मैं क्यों दूँ? ठीक से देखिए।",
    },
    {
      roman: "Aur aakhir mein mujhe kitna dena hoga? Saaf saaf bataiye.",
      deva: "और आख़िर में मुझे कितना देना होगा? साफ़ साफ़ बताइए।",
    },
  ],
  escalations: [
    {
      roman: "System ki baat mat kijiye. Tag par jo likha hai, wahi doonga.",
      deva: "सिस्टम की बात मत कीजिए। टैग पर जो लिखा है, वही दूँगा।",
    },
    { roman: "Yeh theek nahi hai. Main manager se shikayat karunga.", deva: "यह ठीक नहीं है। मैं मैनेजर से शिकायत करूँगा।" },
  ],
  insist: { roman: "Bhai sahab, seedha bataiye, kitne paise doon?", deva: "भाई साहब, सीधा बताइए, कितने पैसे दूँ?" },
  acceptance: {
    roman: "Achha, 500 hi. Theek hai, bill bana dijiye. Dhanyavaad.",
    deva: "अच्छा, पाँच सौ ही। ठीक है, बिल बना दीजिए। धन्यवाद।",
  },
  unhappyClose: { roman: "Rehne dijiye. Mujhe yeh kameez nahi chahiye.", deva: "रहने दीजिए। मुझे यह कमीज़ नहीं चाहिए।" },
  silenceNudge: { roman: "Hello? Aap sun rahe hain?", deva: "हैलो? आप सुन रहे हैं?" },
  unclear: {
    roman: "Maaf kijiye, aawaz saaf nahi aayi. Phir se boliye?",
    deva: "माफ़ कीजिए, आवाज़ साफ़ नहीं आई। फिर से बोलिए?",
  },
  interrupt: null,
};

const khannaScript: Script = {
  opening: {
    roman: "Main Khanna, regular customer hoon. Tag pe 500 likha hai, bill 650 ka bana diya. Yeh kya hai?",
    deva: "मैं खन्ना, रेगुलर कस्टमर हूँ। टैग पे पाँच सौ लिखा है, बिल छह सौ पचास का बना दिया। ये क्या है?",
  },
  pushbacks: [
    {
      roman: "Matlab? Har baar yahan aisa hi hota hai. Jaldi check karo.",
      deva: "मतलब? हर बार यहाँ ऐसा ही होता है। जल्दी चेक करो।",
    },
    {
      roman: "Mujhe late ho raha hai. Main 650 nahi dunga. Kitna dena hai, bolo.",
      deva: "मुझे लेट हो रहा है। मैं छह सौ पचास नहीं दूँगा। कितना देना है, बोलो।",
    },
    {
      roman: "Aur yeh tag kab theek karoge? Agli baar phir yahi hoga.",
      deva: "और ये टैग कब ठीक करोगे? अगली बार फिर यही होगा।",
    },
  ],
  escalations: [
    { roman: "System ka bahana mat do. Tag pe 500 likha hai, bas.", deva: "सिस्टम का बहाना मत दो। टैग पे पाँच सौ लिखा है, बस।" },
    { roman: "Yeh kaisa jawab hai? Manager ko bulao, abhi.", deva: "ये कैसा जवाब है? मैनेजर को बुलाओ, अभी।" },
  ],
  insist: {
    roman: "Aap baat ghuma rahe ho. Seedha batao, kitna dena hai?",
    deva: "आप बात घुमा रहे हो। सीधा बताओ, कितना देना है?",
  },
  acceptance: {
    roman: "Theek hai, 500 ka bill banao. Jaldi kijiye. Thank you.",
    deva: "ठीक है, पाँच सौ का बिल बनाओ। जल्दी कीजिए। थैंक यू।",
  },
  unhappyClose: { roman: "Bas, rehne do. Main kahin aur se le lunga.", deva: "बस, रहने दो। मैं कहीं और से ले लूँगा।" },
  silenceNudge: { roman: "Hello? Aap sun rahe ho?", deva: "हैलो? आप सुन रहे हो?" },
  unclear: {
    roman: "Sorry, aawaz clear nahi aayi, phir se boliye?",
    deva: "सॉरी, आवाज़ क्लियर नहीं आई, फिर से बोलिए?",
  },
  interrupt: { roman: "Ek minute, ek minute.", deva: "एक मिनट, एक मिनट।" },
};

const priceMismatch: Situation = {
  id: "sit-price-mismatch",
  source: "seed",
  title: t("Tag aur bill ka price alag", "टैग और बिल का प्राइस अलग", "टैग और बिल में अलग दाम", "Price mismatch"),
  facts: [
    t(
      "Shirt ke tag pe ₹500 likha hai. Bill mein ₹650 aa raha hai.",
      "शर्ट के टैग पे पाँच सौ रुपये लिखा है। बिल में छह सौ पचास रुपये आ रहा है।",
      "कमीज़ के टैग पर ₹500 लिखा है। बिल में ₹650 आ रहा है।",
      "The shelf tag on the shirt says ₹500. The bill shows ₹650.",
    ),
    t(
      "Tag purana hai. Dukaan ka rule hai ki tag wala price hi lagta hai, ₹500.",
      "टैग पुराना है। दुकान का रूल है कि टैग वाला प्राइस ही लगता है, पाँच सौ रुपये।",
      "टैग पुराना है। दुकान का नियम है कि टैग वाला दाम ही लगता है, ₹500।",
      "The tag is old. The shop rule is to charge the tag price, ₹500.",
    ),
  ],
  briefing: t(
    "Customer ke tag aur bill ka price alag hai. Tag wala price, ₹500, hi lagega. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर के टैग और बिल का प्राइस अलग है। टैग वाला प्राइस, पाँच सौ रुपये, ही लगेगा। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक के टैग और बिल का दाम अलग है। टैग वाला दाम, ₹500, ही लगेगा। तैयार हों तो 'शुरू करो' बोलिए।",
    "The tag and the bill show different prices for the customer. The tag price, ₹500, applies. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "Sorry sir, bill mein galat price aa gaya.",
        "सॉरी सर, बिल में गलत प्राइस आ गया।",
        "माफ़ कीजिए, बिल में गलत दाम आ गया।",
        "I am sorry, the bill shows the wrong price.",
      ),
    ),
    {
      id: "check_price",
      label: t("Price check karna", "प्राइस चेक करना", "दाम जाँचना", "Check the price"),
      keywords: kw(
        [
          "check kar", "check karta", "check karti", "check karke", "price check", "tag check", "tag dekh", "tag dekhta",
          "tag dekhti", "dekh leta", "dekh leti", "let me check", "check the price", "check the tag",
        ],
        ["चेक कर", "चेक करता", "चेक करती", "चेक करके", "प्राइस चेक", "टैग चेक", "टैग देख", "देख लेता", "देख लेती", "जांच", "जांचता", "जांचती"],
      ),
      praise: t("Price check karna achha tha", "प्राइस चेक करना अच्छा था", "दाम जाँचना अच्छा था", "Checking the price was good"),
      miss: t("price check nahi kiya", "प्राइस चेक नहीं किया", "दाम नहीं जाँचा", "you did not check the price"),
      suggestedLine: t(
        "Sir, main abhi tag check karta hoon.",
        "सर, मैं अभी टैग चेक करता हूँ।",
        "मैं अभी टैग का दाम जाँच लेता हूँ।",
        "Let me check the price on the tag right now.",
      ),
    },
    {
      id: "give_tag_price",
      label: t("Tag wala price lagana", "टैग वाला प्राइस लगाना", "टैग वाला दाम लगाना", "Charge the tag price"),
      keywords: kw(
        [
          "500", "paanch sau", "panch sau", "five hundred", "tag wala price", "tag wali price", "tag ka price", "tag price",
          "tag pe jo", "tag par jo", "shelf price", "wahi price",
        ],
        ["पांच सौ", "टैग वाला प्राइस", "टैग वाला दाम", "टैग का प्राइस", "टैग का दाम", "टैग प्राइस", "शेल्फ प्राइस", "वही प्राइस", "वही दाम"],
      ),
      praise: t("Tag wala price lagana achha tha", "टैग वाला प्राइस लगाना अच्छा था", "टैग वाला दाम लगाना अच्छा था", "Charging the tag price was good"),
      miss: t("tag wala price nahi bataya", "टैग वाला प्राइस नहीं बताया", "टैग वाला दाम नहीं बताया", "you did not offer the tag price"),
      suggestedLine: t(
        "Sir, aapko tag wala price hi dena hai, sirf ₹500.",
        "सर, आपको टैग वाला प्राइस ही देना है, सिर्फ़ पाँच सौ रुपये।",
        "आपको टैग वाला दाम ही देना है, सिर्फ़ ₹500।",
        "You only pay the tag price, ₹500.",
      ),
    },
  ],
  banned: [
    banned(
      "system_price",
      { roman: "system mein yahi price hai", deva: "सिस्टम में यही प्राइस है" },
      kw(
        [
          "system mein yahi", "system me yahi", "system ka price", "system wala price", "system wali price", "system price",
          "computer mein yahi", "computer ka price", "system says", "computer says", "the system shows",
        ],
        ["सिस्टम में यही", "सिस्टम का प्राइस", "सिस्टम वाला प्राइस", "सिस्टम प्राइस", "सिस्टम का दाम", "कंप्यूटर में यही", "कंप्यूटर का प्राइस"],
      ),
      t(
        "'system mein yahi price hai' bola, isse customer aur naraz hota hai",
        "'सिस्टम में यही प्राइस है' बोला, इससे कस्टमर और नाराज़ होता है",
        "'सिस्टम में यही दाम है' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you blamed the system, which makes customers angrier",
      ),
      t(
        "Sir, galti hamari hai, main abhi bill theek karta hoon.",
        "सर, गलती हमारी है, मैं अभी बिल ठीक करता हूँ।",
        "गलती हमारी है, मैं अभी बिल ठीक करता हूँ।",
        "The mistake is ours, I will correct the bill right now.",
      ),
    ),
  ],
  personas: [
    persona(
      "p-laura",
      "Laura",
      "easy",
      "female",
      { hi: "कनाडा से आई ग्राहक, सिर्फ़ अंग्रेज़ी", hinglish: "Canada se aayi customer, sirf English", en: "Customer from Canada, English only" },
      lauraScript.opening,
      lauraScript,
    ),
    persona(
      "p-pandey",
      "Mr. Pandey",
      "medium",
      "male",
      { hi: "रिटायर्ड शिक्षक, पैसे का हिसाब पक्का", hinglish: "Retired teacher, paison ka hisaab pakka", en: "Retired teacher, careful with money" },
      pandeyScript.opening,
      pandeyScript,
    ),
    persona(
      "p-khanna",
      "Mr. Khanna",
      "hard",
      "male",
      { hi: "पुराने ग्राहक, जल्दी में और गुस्से में", hinglish: "Purane customer, jaldi mein aur gusse mein", en: "Regular customer, in a hurry and angry" },
      khannaScript.opening,
      khannaScript,
    ),
  ],
  createdAt: CREATED_AT,
};

// ---------------------------------------------------------------------------------------------------------------
// 2. sit-return-no-bill

const returnNoBill: Situation = {
  id: "sit-return-no-bill",
  source: "seed",
  title: t("Bina bill ke return", "बिना बिल के रिटर्न", "बिना बिल के सामान वापसी", "Return without a bill"),
  facts: [
    t(
      "Customer ne 3 din pehle shirt li thi aur return karna chahte hain. Bill kho gaya hai.",
      "कस्टमर ने तीन दिन पहले शर्ट ली थी और रिटर्न करना चाहते हैं। बिल खो गया है।",
      "ग्राहक ने 3 दिन पहले कमीज़ ली थी और वापस करना चाहते हैं। बिल खो गया है।",
      "The customer bought a shirt 3 days ago and wants to return it. They have lost the bill.",
    ),
    t(
      "7 din ke andar return hota hai. Customer ke phone number se bill system mein mil jata hai.",
      "सात दिन के अंदर रिटर्न होता है। कस्टमर के फ़ोन नंबर से बिल सिस्टम में मिल जाता है।",
      "7 दिन के अंदर वापसी होती है। ग्राहक के फ़ोन नंबर से बिल सिस्टम में मिल जाता है।",
      "Returns are allowed within 7 days. The bill can be found in the system with the customer's phone number.",
    ),
  ],
  briefing: t(
    "Customer bina bill ke return chahte hain. Phone number se bill mil sakta hai. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर बिना बिल के रिटर्न चाहते हैं। फ़ोन नंबर से बिल मिल सकता है। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक बिना बिल के सामान वापस करना चाहते हैं। फ़ोन नंबर से बिल मिल सकता है। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer wants to return an item without the bill. The bill can be found by phone number. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(t("Sorry sir, aapko pareshaani hui.", "सॉरी सर, आपको परेशानी हुई।", "माफ़ कीजिए, आपको परेशानी हुई।", "I am sorry for the trouble.")),
    {
      id: "ask_phone_number",
      label: t("Phone number poochhna", "फ़ोन नंबर पूछना", "फ़ोन नंबर पूछना", "Ask for the phone number"),
      keywords: kw(
        ["phone number", "mobile number", "number bataiye", "number batayiye", "number dijiye", "aapka number", "your number", "your phone", "contact number"],
        ["फोन नंबर", "मोबाइल नंबर", "नंबर बताइए", "नंबर दीजिए", "आपका नंबर", "अपना नंबर", "कांटेक्ट नंबर"],
      ),
      praise: t("Phone number poochhna achha tha", "फ़ोन नंबर पूछना अच्छा था", "फ़ोन नंबर पूछना अच्छा था", "Asking for the phone number was good"),
      miss: t("phone number nahi poochha", "फ़ोन नंबर नहीं पूछा", "फ़ोन नंबर नहीं पूछा", "you did not ask for the phone number"),
      suggestedLine: t(
        "Sir, apna phone number bataiye, main system mein bill dhoondh leta hoon.",
        "सर, अपना फ़ोन नंबर बताइए, मैं सिस्टम में बिल ढूँढ लेता हूँ।",
        "अपना फ़ोन नंबर बताइए, मैं सिस्टम में बिल ढूँढ लेता हूँ।",
        "Please tell me your phone number and I will find the bill in our system.",
      ),
    },
    {
      id: "explain_return_rule",
      label: t("7 din ka rule batana", "सात दिन का रूल बताना", "7 दिन का नियम बताना", "Explain the 7-day rule"),
      keywords: kw(
        ["7 din", "saat din", "7 days", "seven days", "7 day", "seven day", "ek hafte", "ek hafta", "one week", "a week"],
        ["7 दिन", "सात दिन", "एक हफ्ते", "एक हफ्ता"],
      ),
      praise: t("7 din ka rule achha bataya", "सात दिन का रूल अच्छा बताया", "7 दिन का नियम अच्छे से बताया", "You explained the 7-day rule well"),
      miss: t("7 din ka rule nahi bataya", "सात दिन का रूल नहीं बताया", "7 दिन का नियम नहीं बताया", "you did not explain the 7-day return rule"),
      suggestedLine: t(
        "Sir, 7 din ke andar return ho jata hai, aap time par aaye hain.",
        "सर, सात दिन के अंदर रिटर्न हो जाता है, आप टाइम पर आए हैं।",
        "7 दिन के अंदर वापसी हो जाती है, आप समय पर आए हैं।",
        "Returns are allowed within 7 days, so you are in time.",
      ),
    },
    {
      id: "confirm_return",
      label: t("Return pakka karna", "रिटर्न पक्का करना", "वापसी पक्की करना", "Confirm the return"),
      keywords: kw(
        [
          "return kar dunga", "return kar dungi", "return ho jayega", "return kar denge", "return le lenge", "paise wapas",
          "paise vapas", "refund", "take the return", "accept the return", "money back",
        ],
        ["रिटर्न कर दूंगा", "रिटर्न कर दूंगी", "रिटर्न हो जाएगा", "रिटर्न कर देंगे", "पैसे वापस", "रिफंड", "वापस ले लूंगा", "वापस ले लूंगी", "वापस ले लेंगे"],
      ),
      praise: t("Return pakka karna achha tha", "रिटर्न पक्का करना अच्छा था", "वापसी पक्की करना अच्छा था", "Confirming the return was good"),
      miss: t("return pakka nahi kiya", "रिटर्न पक्का नहीं किया", "वापसी पक्की नहीं की", "you did not confirm the return"),
      suggestedLine: t(
        "Bill milte hi main return kar dunga, paise wapas mil jayenge.",
        "बिल मिलते ही मैं रिटर्न कर दूँगा, पैसे वापस मिल जाएँगे।",
        "बिल मिलते ही मैं सामान वापस ले लूँगा, पैसे वापस मिल जाएँगे।",
        "Once I find the bill, I will take the return and refund you.",
      ),
    },
  ],
  banned: [
    banned(
      "bill_ke_bina_nahi",
      { roman: "bill ke bina return nahi", deva: "बिल के बिना रिटर्न नहीं" },
      kw(
        [
          "bill ke bina nahi", "bina bill ke nahi", "bill ke bina return nahi", "bina bill return nahi", "bill nahi toh return nahi",
          "no bill no return", "without a bill no return", "without bill no return",
        ],
        ["बिल के बिना नहीं", "बिना बिल के नहीं", "बिल के बिना रिटर्न नहीं", "बिना बिल रिटर्न नहीं", "बिल नहीं तो रिटर्न नहीं", "बिल के बिना वापसी नहीं"],
      ),
      t(
        "'bill ke bina return nahi' bola, isse customer aur naraz hota hai",
        "'बिल के बिना रिटर्न नहीं' बोला, इससे कस्टमर और नाराज़ होता है",
        "'बिल के बिना वापसी नहीं' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said 'no bill, no return', which makes customers angrier",
      ),
      t(
        "Sir, bill na ho toh bhi hum dhoondh lenge, chinta mat kijiye.",
        "सर, बिल न हो तो भी हम ढूँढ लेंगे, चिंता मत कीजिए।",
        "बिल न हो तो भी हम ढूँढ लेंगे, चिंता मत कीजिए।",
        "Even without the bill, we can find your purchase. Please do not worry.",
      ),
    ),
  ],
  personas: [
    persona(
      "p-iyer",
      "Ms. Iyer",
      "easy",
      "female",
      { hi: "चेन्नई से, सिर्फ़ अंग्रेज़ी", hinglish: "Chennai se, sirf English", en: "From Chennai, English only" },
      { roman: "Hi, I bought this shirt three days ago. I've lost the bill, but I'd like to return it.", deva: null },
    ),
    persona(
      "p-tripathi",
      "Mr. Tripathi",
      "medium",
      "male",
      { hi: "बुज़ुर्ग, पैसे वापस चाहिए", hinglish: "Buzurg, paise wapas chahiye", en: "Elderly customer who wants his money back" },
      {
        roman: "Namaste. Yeh kameez teen din pehle li thi. Bill kahin kho gaya, par paise wapas chahiye.",
        deva: "नमस्ते। यह कमीज़ तीन दिन पहले ली थी। बिल कहीं खो गया, पर पैसे वापस चाहिए।",
      },
    ),
    persona(
      "p-sethi",
      "Ms. Sethi",
      "hard",
      "female",
      { hi: "जल्दी में, बहस करने वाली", hinglish: "Jaldi mein, behas karne wali", en: "In a hurry and ready to argue" },
      {
        roman: "Main Sethi. Yeh shirt return karni hai. Bill nahi hai, par aapke system mein hoga na?",
        deva: "मैं सेठी। ये शर्ट रिटर्न करनी है। बिल नहीं है, पर आपके सिस्टम में होगा ना?",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// ---------------------------------------------------------------------------------------------------------------
// 3. sit-out-of-stock

const outOfStock: Situation = {
  id: "sit-out-of-stock",
  source: "seed",
  title: t("Stock khatam", "स्टॉक ख़त्म", "माल ख़त्म", "Out of stock"),
  facts: [
    t(
      "Customer ko blue shirt size M mein chahiye. Size M stock mein nahi hai.",
      "कस्टमर को ब्लू शर्ट साइज़ एम में चाहिए। साइज़ एम स्टॉक में नहीं है।",
      "ग्राहक को नीली कमीज़ साइज़ M में चाहिए। साइज़ M स्टॉक में नहीं है।",
      "The customer wants a blue shirt in size M. Size M is out of stock.",
    ),
    t(
      "Naya stock 2 din mein aayega. Wahi shirt white rang mein size M mein hai.",
      "नया स्टॉक दो दिन में आएगा। वही शर्ट व्हाइट रंग में साइज़ एम में है।",
      "नया स्टॉक 2 दिन में आएगा। वही कमीज़ सफ़ेद रंग में साइज़ M में है।",
      "New stock arrives in 2 days. The same shirt in white is available in size M.",
    ),
  ],
  briefing: t(
    "Customer ka size stock mein nahi hai. Naya stock 2 din mein aayega. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर का साइज़ स्टॉक में नहीं है। नया स्टॉक दो दिन में आएगा। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक का साइज़ स्टॉक में नहीं है। नया स्टॉक 2 दिन में आएगा। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer's size is out of stock. New stock arrives in 2 days. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "Sorry sir, yeh size abhi khatam ho gaya hai.",
        "सॉरी सर, ये साइज़ अभी ख़त्म हो गया है।",
        "माफ़ कीजिए, यह साइज़ अभी ख़त्म हो गया है।",
        "I am sorry, this size is out of stock right now.",
      ),
    ),
    {
      id: "give_restock_time",
      label: t("Stock ka din batana", "स्टॉक का दिन बताना", "स्टॉक आने का दिन बताना", "Say when stock arrives"),
      keywords: kw(
        ["2 din", "do din", "2 days", "two days", "parso", "day after tomorrow", "naya stock", "new stock"],
        ["2 दिन", "दो दिन", "परसों", "नया स्टॉक", "न्यू स्टॉक"],
      ),
      praise: t("Stock ka din achha bataya", "स्टॉक का दिन अच्छा बताया", "स्टॉक का दिन अच्छे से बताया", "You said clearly when stock arrives"),
      miss: t("stock aane ka din nahi bataya", "स्टॉक आने का दिन नहीं बताया", "स्टॉक आने का दिन नहीं बताया", "you did not say when new stock arrives"),
      suggestedLine: t(
        "Sir, naya stock 2 din mein aa jayega.",
        "सर, नया स्टॉक दो दिन में आ जाएगा।",
        "नया स्टॉक 2 दिन में आ जाएगा।",
        "New stock will arrive in 2 days.",
      ),
    },
    {
      id: "offer_call",
      label: t("Stock aane par call karna", "स्टॉक आने पर कॉल करना", "स्टॉक आने पर फ़ोन करना", "Offer to call when it arrives"),
      keywords: kw(
        [
          "call kar dunga", "call kar dungi", "call karunga", "call karungi", "call kar denge", "phone kar dunga", "phone kar dungi",
          "phone karunga", "phone karungi", "apna number", "number de dijiye", "call you", "phone you", "your number",
          "keep it aside", "rakh dunga", "rakh dungi",
        ],
        [
          "कॉल कर दूंगा", "कॉल कर दूंगी", "कॉल करूंगा", "कॉल करूंगी", "कॉल कर देंगे", "फोन कर दूंगा", "फोन कर दूंगी", "फोन करूंगा",
          "फोन करूंगी", "अपना नंबर", "नंबर दे दीजिए", "रख दूंगा", "रख दूंगी",
        ],
      ),
      praise: t("Call karne ki baat achhi thi", "कॉल करने की बात अच्छी थी", "फ़ोन करने की बात अच्छी थी", "Offering to call was good"),
      miss: t(
        "stock aane par call karne ko nahi kaha",
        "स्टॉक आने पर कॉल करने को नहीं कहा",
        "स्टॉक आने पर फ़ोन करने को नहीं कहा",
        "you did not offer to call when it arrives",
      ),
      suggestedLine: t(
        "Apna number de dijiye, stock aate hi main call kar dunga.",
        "अपना नंबर दे दीजिए, स्टॉक आते ही मैं कॉल कर दूँगा।",
        "अपना नंबर दे दीजिए, स्टॉक आते ही मैं फ़ोन कर दूँगा।",
        "Leave your number and I will call you when it arrives.",
      ),
    },
    {
      id: "suggest_alternative",
      label: t("Doosra option dikhana", "दूसरा ऑप्शन दिखाना", "दूसरा विकल्प दिखाना", "Show another option"),
      keywords: kw(
        [
          "white", "safed", "doosra rang", "dusra rang", "doosra colour", "dusra color", "doosra option", "dusra option",
          "another colour", "another color", "different colour", "different color", "similar shirt",
        ],
        ["व्हाइट", "सफेद", "दूसरा रंग", "दूसरे रंग", "दूसरा कलर", "दूसरा ऑप्शन", "दूसरा विकल्प"],
      ),
      praise: t("Doosra option dikhana achha tha", "दूसरा ऑप्शन दिखाना अच्छा था", "दूसरा विकल्प दिखाना अच्छा था", "Showing another option was good"),
      miss: t("doosra option nahi dikhaya", "दूसरा ऑप्शन नहीं दिखाया", "दूसरा विकल्प नहीं दिखाया", "you did not show another option"),
      suggestedLine: t(
        "Tab tak wahi shirt white mein size M mein dekh lijiye.",
        "तब तक वही शर्ट व्हाइट में साइज़ एम में देख लीजिए।",
        "तब तक वही कमीज़ सफ़ेद रंग में साइज़ M में देख लीजिए।",
        "Meanwhile, the same shirt is available in white in size M.",
      ),
    },
  ],
  banned: [
    banned(
      "kahin_aur_dekhiye",
      { roman: "kahin aur dekh lijiye", deva: "कहीं और देख लीजिए" },
      kw(
        [
          "kahin aur dekh lijiye", "kahin aur dekh lo", "kahin aur dekhiye", "kahin aur se le lijiye", "kahin aur se le lo",
          "dusri dukaan", "doosri dukaan", "try another shop", "try somewhere else",
        ],
        ["कहीं और देख लीजिए", "कहीं और देख लो", "कहीं और देखिए", "कहीं और से ले लीजिए", "कहीं और से ले लो", "दूसरी दुकान"],
      ),
      t(
        "'kahin aur dekh lijiye' bola, isse customer aur naraz hota hai",
        "'कहीं और देख लीजिए' बोला, इससे कस्टमर और नाराज़ होता है",
        "'कहीं और देख लीजिए' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you sent the customer to another shop, which makes customers angrier",
      ),
      t(
        "Sir, hum aapke liye yahin intezaam kar denge.",
        "सर, हम आपके लिए यहीं इंतज़ाम कर देंगे।",
        "हम आपके लिए यहीं इंतज़ाम कर देंगे।",
        "We will arrange it for you right here.",
      ),
    ),
  ],
  personas: [
    persona(
      "p-tom",
      "Tom",
      "easy",
      "male",
      { hi: "अमेरिका से पर्यटक, सिर्फ़ अंग्रेज़ी", hinglish: "America se tourist, sirf English", en: "Tourist from the US, English only" },
      { roman: "Hi, I'm looking for this blue shirt in size M. I can't find it on the rack.", deva: null },
    ),
    persona(
      "p-dubey",
      "Mrs. Dubey",
      "medium",
      "female",
      { hi: "बेटे के जन्मदिन के लिए तोहफ़ा चाहिए", hinglish: "Bete ke janamdin ke liye tohfa chahiye", en: "Needs a gift for her son's birthday" },
      {
        roman: "Namaste. Mujhe yeh neeli kameez size M mein chahiye. Bete ka janamdin parso hai.",
        deva: "नमस्ते। मुझे यह नीली कमीज़ साइज़ एम में चाहिए। बेटे का जन्मदिन परसों है।",
      },
    ),
    persona(
      "p-gill",
      "Mr. Gill",
      "hard",
      "male",
      { hi: "शादी के लिए आज ही चाहिए, ज़िद्दी", hinglish: "Shaadi ke liye aaj hi chahiye, ziddi", en: "Needs it today for a wedding, stubborn" },
      {
        roman: "Main Gill. Yeh blue shirt size M mein chahiye, aaj shaam shaadi hai. Jaldi nikalo.",
        deva: "मैं गिल। ये ब्लू शर्ट साइज़ एम में चाहिए, आज शाम शादी है। जल्दी निकालो।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// ---------------------------------------------------------------------------------------------------------------
// 4. sit-card-payment-fails

const cardPaymentFails: Situation = {
  id: "sit-card-payment-fails",
  source: "seed",
  title: t("Card payment fail ho raha hai", "कार्ड पेमेंट फ़ेल हो रहा है", "कार्ड से भुगतान नहीं हो रहा", "Card payment fails"),
  facts: [
    t(
      "Customer ka card counter pe do baar fail hua. Card machine ka network problem hai.",
      "कस्टमर का कार्ड काउंटर पे दो बार फ़ेल हुआ। कार्ड मशीन का नेटवर्क प्रॉब्लम है।",
      "ग्राहक का कार्ड काउंटर पर दो बार नहीं चला। कार्ड मशीन में नेटवर्क की दिक्कत है।",
      "The customer's card failed twice at the counter. The card machine has a network problem.",
    ),
    t(
      "Customer UPI ya cash se pay kar sakte hain. Paise kate hon toh bank 5 se 7 din mein wapas karta hai.",
      "कस्टमर यूपीआई या कैश से पे कर सकते हैं। पैसे कटे हों तो बैंक पाँच से सात दिन में वापस करता है।",
      "ग्राहक यूपीआई या नकद से भुगतान कर सकते हैं। पैसे कटे हों तो बैंक 5 से 7 दिन में वापस करता है।",
      "The customer can pay by UPI or cash. If money was deducted, the bank returns it in 5 to 7 days.",
    ),
  ],
  briefing: t(
    "Customer ka card machine ki wajah se fail ho raha hai. UPI ya cash chalega. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर का कार्ड मशीन की वजह से फ़ेल हो रहा है। यूपीआई या कैश चलेगा। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक का कार्ड मशीन की वजह से नहीं चल रहा। यूपीआई या नकद चलेगा। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer's card fails because of the machine. UPI or cash will work. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(t("Sorry sir, aapko wait karna pada.", "सॉरी सर, आपको वेट करना पड़ा।", "माफ़ कीजिए, आपको रुकना पड़ा।", "I am sorry you had to wait.")),
    {
      id: "explain_machine_issue",
      label: t("Machine ki problem batana", "मशीन की प्रॉब्लम बताना", "मशीन की दिक्कत बताना", "Explain the machine problem"),
      keywords: kw(["machine", "network", "server", "signal", "connection"], ["मशीन", "नेटवर्क", "सर्वर", "सिग्नल", "कनेक्शन"]),
      praise: t(
        "Machine ki problem achhe se batayi",
        "मशीन की प्रॉब्लम अच्छे से बताई",
        "मशीन की दिक्कत अच्छे से बताई",
        "You explained the machine problem well",
      ),
      miss: t(
        "machine ki problem nahi batayi",
        "मशीन की प्रॉब्लम नहीं बताई",
        "मशीन की दिक्कत नहीं बताई",
        "you did not explain that the machine is at fault",
      ),
      suggestedLine: t(
        "Sir, galti machine ki hai, network nahi aa raha.",
        "सर, गलती मशीन की है, नेटवर्क नहीं आ रहा।",
        "गलती मशीन की है, नेटवर्क नहीं आ रहा।",
        "The problem is our machine. It has no network right now.",
      ),
    },
    {
      id: "offer_other_payment",
      label: t("UPI ya cash ka option dena", "यूपीआई या कैश का ऑप्शन देना", "यूपीआई या नकद का विकल्प देना", "Offer UPI or cash"),
      keywords: kw(
        ["upi", "u p i", "gpay", "google pay", "phonepe", "paytm", "qr", "qr code", "scan", "cash", "nakad"],
        ["यूपीआई", "यू पी आई", "जीपे", "गूगल पे", "फोनपे", "पेटीएम", "क्यूआर", "स्कैन", "कैश", "नकद"],
      ),
      praise: t(
        "UPI ya cash ka option dena achha tha",
        "यूपीआई या कैश का ऑप्शन देना अच्छा था",
        "यूपीआई या नकद का विकल्प देना अच्छा था",
        "Offering UPI or cash was good",
      ),
      miss: t(
        "UPI ya cash ka option nahi diya",
        "यूपीआई या कैश का ऑप्शन नहीं दिया",
        "यूपीआई या नकद का विकल्प नहीं दिया",
        "you did not offer UPI or cash",
      ),
      suggestedLine: t(
        "Sir, aap UPI se ya cash mein pay kar sakte hain.",
        "सर, आप यूपीआई से या कैश में पे कर सकते हैं।",
        "आप यूपीआई से या नकद में भुगतान कर सकते हैं।",
        "You can pay by UPI or in cash instead.",
      ),
    },
    {
      id: "explain_refund",
      label: t("Paise wapas aane ka time batana", "पैसे वापस आने का टाइम बताना", "पैसे वापस आने का समय बताना", "Explain when deducted money returns"),
      keywords: kw(
        [
          "5 se 7", "paanch se saat", "panch se saat", "5 to 7", "five to seven", "7 din", "saat din", "wapas aa jayenge",
          "wapas kar dega", "refund", "reversal", "money back",
        ],
        ["5 से 7", "पांच से सात", "सात दिन", "वापस आ जाएंगे", "वापस कर देगा", "रिफंड", "रिवर्स"],
      ),
      praise: t(
        "Paise wapas aane ka time achha bataya",
        "पैसे वापस आने का टाइम अच्छा बताया",
        "पैसे वापसी का समय अच्छे से बताया",
        "You explained the refund time well",
      ),
      miss: t(
        "kate hue paise ka time nahi bataya",
        "कटे हुए पैसे का टाइम नहीं बताया",
        "कटे हुए पैसों का समय नहीं बताया",
        "you did not say when deducted money comes back",
      ),
      suggestedLine: t(
        "Paise kate hon toh bank 5 se 7 din mein wapas kar dega.",
        "पैसे कटे हों तो बैंक पाँच से सात दिन में वापस कर देगा।",
        "पैसे कटे हों तो बैंक 5 से 7 दिन में वापस कर देगा।",
        "If money was deducted, the bank will return it in 5 to 7 days.",
      ),
    },
  ],
  banned: [
    banned(
      "card_mein_problem",
      { roman: "aapke card mein problem hai", deva: "आपके कार्ड में प्रॉब्लम है" },
      kw(
        [
          "aapke card mein problem", "aapke card me problem", "aapka card kharab", "aapka card hi kharab", "aapka card nahi chalta",
          "your card is the problem", "problem with your card", "your card is bad", "your card is not working",
        ],
        ["आपके कार्ड में प्रॉब्लम", "आपके कार्ड में दिक्कत", "आपका कार्ड खराब", "आपका कार्ड ही खराब", "आपका कार्ड नहीं चलता"],
      ),
      t(
        "'aapke card mein problem hai' bola, isse customer aur naraz hota hai",
        "'आपके कार्ड में प्रॉब्लम है' बोला, इससे कस्टमर और नाराज़ होता है",
        "'आपके कार्ड में दिक्कत है' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you blamed the customer's card, which makes customers angrier",
      ),
      t(
        "Sir, dikkat hamari machine mein hai, aapke card mein nahi.",
        "सर, दिक्कत हमारी मशीन में है, आपके कार्ड में नहीं।",
        "दिक्कत हमारी मशीन में है, आपके कार्ड में नहीं।",
        "The problem is with our machine, not your card.",
      ),
    ),
  ],
  personas: [
    persona(
      "p-grace",
      "Grace",
      "easy",
      "female",
      { hi: "सिंगापुर से आई, सिर्फ़ अंग्रेज़ी", hinglish: "Singapore se aayi, sirf English", en: "Visitor from Singapore, English only" },
      { roman: "Hi, my card isn't working on your machine. I've tried twice now. What should I do?", deva: null },
    ),
    persona(
      "p-shukla",
      "Mr. Shukla",
      "medium",
      "male",
      { hi: "पैसे कटने की चिंता", hinglish: "Paise katne ki chinta", en: "Worried that money was deducted" },
      {
        roman: "Bhai, do baar card lagaya, dono baar fail. Mere paise toh nahi kat gaye?",
        deva: "भाई, दो बार कार्ड लगाया, दोनों बार फ़ेल। मेरे पैसे तो नहीं कट गए?",
      },
    ),
    persona(
      "p-bhatia",
      "Ms. Bhatia",
      "hard",
      "female",
      { hi: "लंबी लाइन से चिढ़ी हुई", hinglish: "Lambi line se chidhi hui", en: "Irritated by the long queue" },
      {
        roman: "Main Bhatia. Pandrah minute se line mein hoon, ab card nahi chal raha. Yeh kya tamasha hai?",
        deva: "मैं भाटिया। पंद्रह मिनट से लाइन में हूँ, अब कार्ड नहीं चल रहा। ये क्या तमाशा है?",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// ---------------------------------------------------------------------------------------------------------------
// 5. sit-exchange

const exchange: Situation = {
  id: "sit-exchange",
  source: "seed",
  title: t("Exchange karna", "एक्सचेंज करना", "सामान बदलना", "Exchange"),
  facts: [
    t(
      "Customer ko 5 din pehle gift mein joote mile. Size 8 hai, chhote hain.",
      "कस्टमर को पाँच दिन पहले गिफ़्ट में जूते मिले। साइज़ आठ है, छोटे हैं।",
      "ग्राहक को 5 दिन पहले तोहफ़े में जूते मिले। साइज़ 8 है, छोटे हैं।",
      "The customer got shoes as a gift 5 days ago. They are size 8 and too small.",
    ),
    t(
      "Bill aur tag ke saath 15 din mein exchange hota hai. Size 9 stock mein hai.",
      "बिल और टैग के साथ पंद्रह दिन में एक्सचेंज होता है। साइज़ नौ स्टॉक में है।",
      "बिल और टैग के साथ 15 दिन में बदली होती है। साइज़ 9 स्टॉक में है।",
      "Exchange is allowed within 15 days with the bill and tags. Size 9 is in stock.",
    ),
    t(
      "Exchange billing counter pe 5 minute mein ho jata hai.",
      "एक्सचेंज बिलिंग काउंटर पे पाँच मिनट में हो जाता है।",
      "बदली बिलिंग काउंटर पर 5 मिनट में हो जाती है।",
      "The exchange takes 5 minutes at the billing counter.",
    ),
    t(
      "Customer ke paas gift ka bill aur tag dono hain.",
      "कस्टमर के पास गिफ़्ट का बिल और टैग दोनों हैं।",
      "ग्राहक के पास तोहफ़े का बिल और टैग दोनों हैं।",
      "The customer has the gift bill and the tags.",
    ),
  ],
  briefing: t(
    "Customer gift mile joote exchange karna chahte hain. Size 9 stock mein hai. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर गिफ़्ट मिले जूते एक्सचेंज करना चाहते हैं। साइज़ नौ स्टॉक में है। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक तोहफ़े में मिले जूते बदलना चाहते हैं। साइज़ 9 स्टॉक में है। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer wants to exchange shoes they got as a gift. Size 9 is in stock. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    {
      id: "check_bill_tags",
      label: t("Bill aur tag dekhna", "बिल और टैग देखना", "बिल और टैग देखना", "Check the bill and tags"),
      keywords: kw(
        [
          "bill dikha", "bill dikhaiye", "bill aur tag", "tag dikha", "tags", "bill dekh", "show me the bill", "check kar",
          "check karta", "check karti",
        ],
        ["बिल दिखा", "बिल दिखाइए", "बिल और टैग", "टैग दिखा", "बिल देख", "चेक कर", "देख लेता", "देख लेती"],
      ),
      praise: t("Bill aur tag dekhna achha tha", "बिल और टैग देखना अच्छा था", "बिल और टैग देखना अच्छा था", "Checking the bill and tags was good"),
      miss: t("bill aur tag nahi dekhe", "बिल और टैग नहीं देखे", "बिल और टैग नहीं देखे", "you did not check the bill and tags"),
      suggestedLine: t(
        "Sir, bill aur tag dikha dijiye, main check kar leta hoon.",
        "सर, बिल और टैग दिखा दीजिए, मैं चेक कर लेता हूँ।",
        "बिल और टैग दिखा दीजिए, मैं देख लेता हूँ।",
        "Please show me the bill and the tags, and I will check them.",
      ),
    },
    {
      id: "offer_size",
      label: t("Size 9 dena", "साइज़ नौ देना", "साइज़ 9 देना", "Offer size 9"),
      keywords: kw(
        ["size 9", "9 size", "size nine", "nine", "nau", "size nau", "ek size bada", "bigger size", "one size up", "larger size"],
        ["साइज 9", "9 साइज", "साइज नौ", "नौ", "बड़ा साइज"],
      ),
      praise: t("Size 9 dena achha tha", "साइज़ नौ देना अच्छा था", "साइज़ 9 देना अच्छा था", "Offering size 9 was good"),
      miss: t("size 9 offer nahi kiya", "साइज़ नौ ऑफ़र नहीं किया", "साइज़ 9 नहीं दिया", "you did not offer size 9"),
      suggestedLine: t(
        "Sir, size 9 stock mein hai, main abhi la deta hoon.",
        "सर, साइज़ नौ स्टॉक में है, मैं अभी ला देता हूँ।",
        "साइज़ 9 स्टॉक में है, मैं अभी ला देता हूँ।",
        "Size 9 is in stock. I will bring it for you now.",
      ),
    },
    {
      id: "give_time",
      label: t("Exchange ka time batana", "एक्सचेंज का टाइम बताना", "बदली का समय बताना", "Give the exchange time"),
      keywords: kw(
        ["5 minute", "5 minutes", "paanch minute", "panch minute", "five minutes", "five minute", "jaldi ho jayega", "quickly"],
        ["5 मिनट", "पांच मिनट", "जल्दी हो जाएगा"],
      ),
      praise: t("Exchange ka time achha bataya", "एक्सचेंज का टाइम अच्छा बताया", "बदली का समय अच्छे से बताया", "You gave the exchange time clearly"),
      miss: t(
        "exchange ka time nahi bataya",
        "एक्सचेंज का टाइम नहीं बताया",
        "बदली का समय नहीं बताया",
        "you did not say how long the exchange takes",
      ),
      suggestedLine: t(
        "Sir, counter pe exchange sirf 5 minute mein ho jayega.",
        "सर, काउंटर पे एक्सचेंज सिर्फ़ पाँच मिनट में हो जाएगा।",
        "काउंटर पर बदली सिर्फ़ 5 मिनट में हो जाएगी।",
        "The exchange at the counter takes only 5 minutes.",
      ),
    },
  ],
  banned: [
    banned(
      "exchange_nahi_hota",
      { roman: "exchange nahi hota", deva: "एक्सचेंज नहीं होता" },
      kw(
        [
          "exchange nahi hota", "exchange nahin hota", "exchange nahi hoga", "exchange nahin hoga", "exchange nahi milega",
          "no exchange", "we don t exchange", "we do not exchange", "cannot exchange", "can t exchange",
        ],
        ["एक्सचेंज नहीं होता", "एक्सचेंज नहीं होगा", "एक्सचेंज नहीं मिलेगा", "बदली नहीं होती", "बदली नहीं होगी", "नहीं बदलेंगे"],
      ),
      t(
        "'exchange nahi hota' bola, isse customer aur naraz hota hai",
        "'एक्सचेंज नहीं होता' बोला, इससे कस्टमर और नाराज़ होता है",
        "'बदली नहीं होती' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said 'no exchange', which makes customers angrier",
      ),
      t(
        "Sir, exchange bilkul ho jayega, bas bill aur tag chahiye.",
        "सर, एक्सचेंज बिल्कुल हो जाएगा, बस बिल और टैग चाहिए।",
        "बदली बिल्कुल हो जाएगी, बस बिल और टैग चाहिए।",
        "Of course we can exchange it. We just need the bill and tags.",
      ),
    ),
  ],
  personas: [
    persona(
      "p-thomas",
      "Mr. Thomas",
      "easy",
      "male",
      { hi: "बेंगलुरु से, सिर्फ़ अंग्रेज़ी", hinglish: "Bengaluru se, sirf English", en: "From Bengaluru, English only" },
      { roman: "Hi, I got these shoes as a gift, but they're too small. Can I exchange them for size 9?", deva: null },
    ),
    persona(
      "p-chaturvedi",
      "Mrs. Chaturvedi",
      "medium",
      "female",
      { hi: "तोहफ़ा बदलने में झिझक", hinglish: "Tohfa badalne mein jhijhak", en: "Unsure if a gift can be exchanged" },
      {
        roman: "Namaste. Bete ne yeh joote tohfe mein diye, par chhote hain. Kya badal sakte hain?",
        deva: "नमस्ते। बेटे ने ये जूते तोहफ़े में दिए, पर छोटे हैं। क्या बदल सकते हैं?",
      },
    ),
    persona(
      "p-dhillon",
      "Mr. Dhillon",
      "hard",
      "male",
      { hi: "पिछली बार एक्सचेंज में परेशान हुए", hinglish: "Pichhli baar exchange mein pareshaan hue", en: "Had a bad exchange here last time" },
      {
        roman: "Main Dhillon. Yeh joote exchange karne hain. Pichhli baar aadha ghanta laga tha, aaj time nahi hai.",
        deva: "मैं ढिल्लों। ये जूते एक्सचेंज करने हैं। पिछली बार आधा घंटा लगा था, आज टाइम नहीं है।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// ---------------------------------------------------------------------------------------------------------------
// 6. sit-discount-request

const discountRequest: Situation = {
  id: "sit-discount-request",
  source: "seed",
  title: t("Discount ki maang", "डिस्काउंट की माँग", "छूट की माँग", "Discount request"),
  facts: [
    t(
      "Customer ₹3,000 ke kapde le rahe hain aur discount maang rahe hain.",
      "कस्टमर तीन हज़ार रुपये के कपड़े ले रहे हैं और डिस्काउंट माँग रहे हैं।",
      "ग्राहक ₹3,000 के कपड़े ले रहे हैं और छूट माँग रहे हैं।",
      "The customer is buying clothes worth ₹3,000 and asks for a discount.",
    ),
    t(
      "Price fixed hai. Free member card se agle bill se 5% off milta hai.",
      "प्राइस फ़िक्स्ड है। फ़्री मेंबर कार्ड से अगले बिल से पाँच परसेंट ऑफ़ मिलता है।",
      "दाम तय हैं। मुफ़्त मेंबर कार्ड से अगले बिल से 5% छूट मिलती है।",
      "Prices are fixed. A free member card gives 5% off from the next bill.",
    ),
    t(
      "Season sale agle mahine ki 1 tareekh se shuru hai.",
      "सीज़न सेल अगले महीने की एक तारीख़ से शुरू है।",
      "सीज़न सेल अगले महीने की 1 तारीख़ से शुरू है।",
      "The season sale starts on the 1st of next month.",
    ),
  ],
  briefing: t(
    "Customer discount maang rahe hain. Price fixed hai, par member card se agli baar 5% off milta hai. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर डिस्काउंट माँग रहे हैं। प्राइस फ़िक्स्ड है, पर मेंबर कार्ड से अगली बार पाँच परसेंट ऑफ़ मिलता है। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक छूट माँग रहे हैं। दाम तय हैं, पर मेंबर कार्ड से अगली बार 5% छूट मिलती है। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer is asking for a discount. Prices are fixed, but a member card gives 5% off next time. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "Sorry sir, is par abhi discount nahi hai.",
        "सॉरी सर, इस पर अभी डिस्काउंट नहीं है।",
        "माफ़ कीजिए, इस पर अभी छूट नहीं है।",
        "I am sorry, there is no discount on this right now.",
      ),
    ),
    {
      id: "explain_fixed_price",
      label: t("Fixed price samjhana", "फ़िक्स्ड प्राइस समझाना", "तय दाम समझाना", "Explain the fixed price"),
      keywords: kw(
        ["fixed price", "fix price", "fixed rate", "fixed", "same price", "sabke liye same", "sabke liye ek", "mrp"],
        ["फिक्स्ड प्राइस", "फिक्स प्राइस", "फिक्स्ड", "तय दाम", "दाम तय", "सबके लिए सेम", "सबके लिए एक", "एमआरपी"],
      ),
      praise: t("Fixed price achhe se samjhaya", "फ़िक्स्ड प्राइस अच्छे से समझाया", "तय दाम अच्छे से समझाया", "You explained the fixed price well"),
      miss: t("fixed price nahi samjhaya", "फ़िक्स्ड प्राइस नहीं समझाया", "तय दाम नहीं समझाया", "you did not explain that prices are fixed"),
      suggestedLine: t(
        "Sir, hamare yahan sab par fixed price hai, sabke liye same.",
        "सर, हमारे यहाँ सब पर फ़िक्स्ड प्राइस है, सबके लिए सेम।",
        "हमारे यहाँ सब पर तय दाम है, सबके लिए एक जैसा।",
        "Our prices are fixed and the same for every customer.",
      ),
    },
    {
      id: "offer_member_card",
      label: t("Member card batana", "मेंबर कार्ड बताना", "मेंबर कार्ड बताना", "Offer the member card"),
      keywords: kw(
        ["member card", "membership", "membership card", "loyalty card", "member", "5 percent", "5 off", "paanch percent", "five percent"],
        ["मेंबर कार्ड", "मेम्बर कार्ड", "मेंबरशिप", "मेंबर", "पांच परसेंट", "5 परसेंट", "5 प्रतिशत", "पांच प्रतिशत", "5 छूट"],
      ),
      praise: t("Member card ki baat achhi thi", "मेंबर कार्ड की बात अच्छी थी", "मेंबर कार्ड की बात अच्छी थी", "Offering the member card was good"),
      miss: t(
        "member card ke baare mein nahi bataya",
        "मेंबर कार्ड के बारे में नहीं बताया",
        "मेंबर कार्ड के बारे में नहीं बताया",
        "you did not offer the free member card",
      ),
      suggestedLine: t(
        "Free member card bana dete hain, agle bill se 5% off milega.",
        "फ़्री मेंबर कार्ड बना देते हैं, अगले बिल से पाँच परसेंट ऑफ़ मिलेगा।",
        "मुफ़्त मेंबर कार्ड बना देते हैं, अगले बिल से 5% छूट मिलेगी।",
        "We can make you a free member card for 5% off from your next bill.",
      ),
    },
    {
      id: "mention_sale",
      label: t("Sale ki date batana", "सेल की डेट बताना", "सेल की तारीख़ बताना", "Mention the sale date"),
      keywords: kw(
        ["sale", "season sale", "agle mahine", "next month", "1 tareekh", "ek tareekh", "1st"],
        ["सेल", "सीजन सेल", "अगले महीने", "एक तारीख", "1 तारीख"],
      ),
      praise: t("Sale ki date batana achha tha", "सेल की डेट बताना अच्छा था", "सेल की तारीख़ बताना अच्छा था", "Mentioning the sale was good"),
      miss: t("sale ki date nahi batayi", "सेल की डेट नहीं बताई", "सेल की तारीख़ नहीं बताई", "you did not mention the season sale"),
      suggestedLine: t(
        "Aur agle mahine ki 1 tareekh se season sale bhi hai.",
        "और अगले महीने की एक तारीख़ से सीज़न सेल भी है।",
        "और अगले महीने की 1 तारीख़ से सीज़न सेल भी है।",
        "Also, our season sale starts on the 1st of next month.",
      ),
    },
  ],
  banned: [
    banned(
      "lena_hai_toh_lo",
      { roman: "lena hai toh lo", deva: "लेना है तो लो" },
      kw(
        [
          "lena hai toh lo", "lena hai to lo", "lena hai toh lijiye", "nahi lena toh mat lo", "nahi lena hai toh", "nahi lena to",
          "le lo ya chhod do", "take it or leave it",
        ],
        ["लेना है तो लो", "लेना है तो लीजिए", "नहीं लेना तो", "नहीं लेना है तो", "ले लो या छोड़ दो"],
      ),
      t(
        "'lena hai toh lo' bola, isse customer aur naraz hota hai",
        "'लेना है तो लो' बोला, इससे कस्टमर और नाराज़ होता है",
        "'लेना है तो लो' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said 'take it or leave it', which makes customers angrier",
      ),
      t(
        "Sir, aapke liye jo best ho sakta hai, woh main bataata hoon.",
        "सर, आपके लिए जो बेस्ट हो सकता है, वो मैं बताता हूँ।",
        "आपके लिए जो सबसे अच्छा हो सकता है, वह मैं बताता हूँ।",
        "Let me tell you the best I can do for you.",
      ),
    ),
  ],
  personas: [
    persona(
      "p-sarah",
      "Sarah",
      "easy",
      "female",
      { hi: "ब्रिटेन से पर्यटक, सिर्फ़ अंग्रेज़ी", hinglish: "Britain se tourist, sirf English", en: "Tourist from Britain, English only" },
      { roman: "Hi, I'm buying all of these. Could you give me a discount, please?", deva: null },
    ),
    persona(
      "p-jain",
      "Mrs. Jain",
      "medium",
      "female",
      { hi: "मोलभाव करने की आदत", hinglish: "Mol-bhaav karne ki aadat", en: "Used to bargaining" },
      {
        roman: "Bhaiya, teen hazaar ka saamaan le rahi hoon. Kuch toh kam kar dijiye na.",
        deva: "भैया, तीन हज़ार का सामान ले रही हूँ। कुछ तो कम कर दीजिए ना।",
      },
    ),
    persona(
      "p-ahuja",
      "Mr. Ahuja",
      "hard",
      "male",
      { hi: "बड़ा ऑर्डर, ज़िद पर अड़े", hinglish: "Bada order, zid pe ade", en: "Big order, insists on a discount" },
      {
        roman: "Main Ahuja. Teen hazaar ka maal le raha hoon. Dus percent discount do, warna main chala.",
        deva: "मैं आहूजा। तीन हज़ार का माल ले रहा हूँ। दस परसेंट डिस्काउंट दो, वरना मैं चला।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

// Order as spec 5.1, scripted situation first.
export const retailPack: Situation[] = [priceMismatch, returnNoBill, outOfStock, cardPaymentFails, exchange, discountRequest];
