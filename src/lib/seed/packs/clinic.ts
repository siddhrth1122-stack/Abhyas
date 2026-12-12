import type { Action, Banned, Difficulty, Lang, Line, Persona, Script, Situation, Text3 } from "../../types";
import { apologiseKeywords, pataNahiKeywords } from "../keywords";

// Clinic & pharmacy starter pack (spec 5.1), at the level of detail of spec-clarifications 11.3.
// Order: "Long wait for doctor" (scripted, full round-1 script set, R1 4.6 and 4.7) first, then the five
// non-scripted situations (personas with `script: null`, need the LLM, AC-27).
// No medical advice (spec 5.1, OQ-11, AC-29): no medicine name, dose or diagnosis; each situation has an action that
// refers the customer to the doctor or pharmacist. Customer wording, not guest or hotel (spec 5.1, OQ-37, AC-63).
// Facts, times and amounts are training content for a fictional clinic, written by the developer (as 11.3 AS-C42).

const CREATED_AT = "2026-12-10T00:00:00.000Z";

// Persona voice as the 4.2 "generated persona" rows (spec-clarifications 11.3).
const PUSHBACKS = { easy: 1, medium: 2, hard: 3 } as const;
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

// Action `apologise`: label, praise, miss and keywords as the seed action (R1 4.9); only the better line differs.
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

const t = (hinglish: string, hinglishDeva: string, hi: string, en: string): Text3 => ({ hi, hinglish, hinglishDeva, en });

// ---------------------------------------------------------------------------------------------------------------
// 1. sit-long-wait (scripted)

const mathewScript: Script = {
  opening: { roman: "Hello, I'm Mr. Mathew. My appointment was at 11 and it's already 12. How much longer?", deva: null },
  pushbacks: [{ roman: "An hour already, and nobody told me anything. Is there anything you can do?", deva: null }],
  escalations: [
    { roman: "You don't know? That's not very helpful.", deva: null },
    { roman: "Honestly, I expected better from a clinic. This is not okay.", deva: null },
  ],
  insist: { roman: "Sorry, I'm not sure I follow. What happens now?", deva: null },
  acceptance: { roman: "Alright, that helps. I'll wait here. Thank you for your help.", deva: null },
  unhappyClose: { roman: "Forget it. I'll find another clinic.", deva: null },
  silenceNudge: { roman: "Hello? Are you still there?", deva: null },
  unclear: { roman: "Sorry, I didn't quite catch that. Could you say it again?", deva: null },
  interrupt: null,
};

const kulkarniScript: Script = {
  opening: {
    roman: "Namaste, main Kulkarni. Mera appointment gyarah baje ka tha, ab barah baj gaye. Kab bulayenge?",
    deva: "नमस्ते, मैं कुलकर्णी। मेरा अपॉइंटमेंट ग्यारह बजे का था, अब बारह बज गए। कब बुलाएँगे?",
  },
  pushbacks: [
    {
      roman: "Ek ghanta ho gaya. Main office se chhutti lekar aayi hoon. Aur kitni der lagegi?",
      deva: "एक घंटा हो गया। मैं ऑफ़िस से छुट्टी लेकर आई हूँ। और कितनी देर लगेगी?",
    },
    {
      roman: "Itni der se yahan khadi hoon. Baithne ki bhi jagah nahi dikh rahi.",
      deva: "इतनी देर से यहाँ खड़ी हूँ। बैठने की भी जगह नहीं दिख रही।",
    },
  ],
  escalations: [
    { roman: "Pata nahi? Aise kaise? Aap log kuch toh bataiye.", deva: "पता नहीं? ऐसे कैसे? आप लोग कुछ तो बताइए।" },
    { roman: "Yeh theek nahi hai. Main online review mein likhungi.", deva: "ये ठीक नहीं है। मैं ऑनलाइन रिव्यू में लिखूँगी।" },
  ],
  insist: { roman: "Bhaiya, saaf saaf bataiye, main kya karoon?", deva: "भैया, साफ़ साफ़ बताइए, मैं क्या करूँ?" },
  acceptance: {
    roman: "Achha, theek hai. Main baith kar intezaar karti hoon. Dhanyavaad.",
    deva: "अच्छा, ठीक है। मैं बैठ कर इंतज़ार करती हूँ। धन्यवाद।",
  },
  unhappyClose: {
    roman: "Rehne dijiye. Main kisi aur clinic mein dikha loongi.",
    deva: "रहने दीजिए। मैं किसी और क्लिनिक में दिखा लूँगी।",
  },
  silenceNudge: { roman: "Hello? Aap sun rahe hain?", deva: "हैलो? आप सुन रहे हैं?" },
  unclear: {
    roman: "Maaf kijiye, aawaz saaf nahi aayi. Phir se boliye?",
    deva: "माफ़ कीजिए, आवाज़ साफ़ नहीं आई। फिर से बोलिए?",
  },
  interrupt: null,
};

const bhatiaScript: Script = {
  opening: {
    roman: "Main Bhatia. Gyarah baje ka appointment tha, ek ghanta ho gaya. Dukaan band karke aaya hoon.",
    deva: "मैं भाटिया। ग्यारह बजे का अपॉइंटमेंट था, एक घंटा हो गया। दुकान बंद करके आया हूँ।",
  },
  pushbacks: [
    {
      roman: "Sorry se kya hoga? Appointment ka matlab kya hai phir? Doctor kahan hain?",
      deva: "सॉरी से क्या होगा? अपॉइंटमेंट का मतलब क्या है फिर? डॉक्टर कहाँ हैं?",
    },
    {
      roman: "Aur kitni der? Exact time bataiye, mujhe dukaan wapas jaana hai.",
      deva: "और कितनी देर? एग्ज़ैक्ट टाइम बताइए, मुझे दुकान वापस जाना है।",
    },
    {
      roman: "Doctor ko pata bhi hai ki main yahan ek ghante se baitha hoon?",
      deva: "डॉक्टर को पता भी है कि मैं यहाँ एक घंटे से बैठा हूँ?",
    },
  ],
  escalations: [
    { roman: "Pata nahi matlab? Main review likh dunga.", deva: "पता नहीं मतलब? मैं रिव्यू लिख दूँगा।" },
    { roman: "Yeh kaisa jawab hai? Manager ko bulao, abhi.", deva: "ये कैसा जवाब है? मैनेजर को बुलाओ, अभी।" },
  ],
  insist: {
    roman: "Aap baat ghuma rahe ho. Seedha batao, kya kar sakte ho?",
    deva: "आप बात घुमा रहे हो। सीधा बताओ, क्या कर सकते हो?",
  },
  acceptance: {
    roman: "Theek hai, main wait karta hoon. Par jaldi kijiye. Thank you.",
    deva: "ठीक है, मैं वेट करता हूँ। पर जल्दी कीजिए। थैंक यू।",
  },
  unhappyClose: { roman: "Bas, rehne do. Main kahin aur dikha lunga.", deva: "बस, रहने दो। मैं कहीं और दिखा लूँगा।" },
  silenceNudge: { roman: "Hello? Aap sun rahe ho?", deva: "हैलो? आप सुन रहे हो?" },
  unclear: {
    roman: "Sorry, aawaz clear nahi aayi, phir se boliye?",
    deva: "सॉरी, आवाज़ क्लियर नहीं आई, फिर से बोलिए?",
  },
  interrupt: { roman: "Ek minute, ek minute.", deva: "एक मिनट, एक मिनट।" },
};

const longWait: Situation = {
  id: "sit-long-wait",
  source: "seed",
  createdAt: CREATED_AT,
  title: t("Doctor ke liye lamba wait", "डॉक्टर के लिए लंबा वेट", "डॉक्टर के लिए लंबा इंतज़ार", "Long wait for doctor"),
  facts: [
    t(
      "Customer ka appointment 11 baje ka tha. Abhi 12 baj gaye hain.",
      "कस्टमर का अपॉइंटमेंट ग्यारह बजे का था। अभी बारह बज गए हैं।",
      "ग्राहक का अपॉइंटमेंट 11 बजे का था। अभी 12 बज गए हैं।",
      "The customer's appointment was at 11 am. It is now 12 noon.",
    ),
    t(
      "Doctor lagbhag 30 minute mein dekhenge. Unse pehle do log hain.",
      "डॉक्टर लगभग तीस मिनट में देखेंगे। उनसे पहले दो लोग हैं।",
      "डॉक्टर लगभग 30 मिनट में देखेंगे। उनसे पहले दो लोग हैं।",
      "The doctor will see them in about 30 minutes. Two people are ahead of them.",
    ),
    t(
      "Waiting area mein kursi aur peene ka paani hai.",
      "वेटिंग एरिया में कुर्सी और पीने का पानी है।",
      "प्रतीक्षा कक्ष में कुर्सी और पीने का पानी है।",
      "The waiting area has seats and drinking water.",
    ),
  ],
  briefing: t(
    "Customer ek ghante se doctor ka wait kar rahe hain. Doctor 30 minute mein dekhenge. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर एक घंटे से डॉक्टर का वेट कर रहे हैं। डॉक्टर तीस मिनट में देखेंगे। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक एक घंटे से डॉक्टर का इंतज़ार कर रहे हैं। डॉक्टर 30 मिनट में देखेंगे। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer has waited an hour for the doctor. The doctor will see them in 30 minutes. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "Sorry sir, aapko itna wait karna pada.",
        "सॉरी सर, आपको इतना वेट करना पड़ा।",
        "माफ़ कीजिए, आपको इतना इंतज़ार करना पड़ा।",
        "I am sorry you have had to wait so long.",
      ),
    ),
    {
      id: "give_wait_time",
      label: t("Wait ka time batana", "वेट का टाइम बताना", "इंतज़ार का समय बताना", "Give the waiting time"),
      keywords: {
        roman: [
          "30 minute", "30 minutes", "30 min", "tees minute", "thirty minutes", "half an hour", "half hour",
          "aadha ghanta", "adha ghanta", "aadhe ghante", "adhe ghante", "do log", "2 log", "two people",
          "aapka number", "your turn", "aapki baari", "aapki bari",
        ],
        deva: ["30 मिनट", "तीस मिनट", "आधा घंटा", "आधे घंटे", "दो लोग", "2 लोग", "आपका नंबर", "आपकी बारी"],
      },
      praise: t("Wait ka time achha bataya", "वेट का टाइम अच्छा बताया", "इंतज़ार का समय अच्छे से बताया", "Giving the waiting time was good"),
      miss: t("wait ka time nahi bataya", "वेट का टाइम नहीं बताया", "इंतज़ार का समय नहीं बताया", "you did not say how long the wait is"),
      suggestedLine: t(
        "Sir, aapse pehle do log hain, lagbhag 30 minute mein aapka number aayega.",
        "सर, आपसे पहले दो लोग हैं, लगभग तीस मिनट में आपका नंबर आएगा।",
        "आपसे पहले दो लोग हैं, लगभग 30 मिनट में आपकी बारी आएगी।",
        "There are two people ahead of you, so your turn is in about 30 minutes.",
      ),
    },
    {
      id: "offer_seat_water",
      label: t("Kursi aur paani offer karna", "कुर्सी और पानी ऑफ़र करना", "कुर्सी और पानी देना", "Offer a seat and water"),
      keywords: {
        roman: ["paani", "pani", "water", "baithiye", "baith jaiye", "kursi", "seat", "chair", "sit down"],
        deva: ["पानी", "बैठिए", "बैठ जाइए", "कुर्सी", "सीट", "चेयर"],
      },
      praise: t(
        "Kursi aur paani offer karna achha tha",
        "कुर्सी और पानी ऑफ़र करना अच्छा था",
        "कुर्सी और पानी देना अच्छा था",
        "Offering a seat and water was good",
      ),
      miss: t("kursi ya paani offer nahi kiya", "कुर्सी या पानी ऑफ़र नहीं किया", "कुर्सी या पानी नहीं दिया", "you did not offer a seat or water"),
      suggestedLine: t(
        "Sir, tab tak aaraam se baithiye, main aapke liye paani lata hoon.",
        "सर, तब तक आराम से बैठिए, मैं आपके लिए पानी लाता हूँ।",
        "तब तक आराम से बैठिए, मैं आपके लिए पानी लाता हूँ।",
        "Please have a seat, and I will bring you some water.",
      ),
    },
    {
      id: "tell_doctor",
      label: t("Doctor ko batana", "डॉक्टर को बताना", "डॉक्टर को बताना", "Tell the doctor"),
      keywords: {
        roman: [
          "doctor ko bata", "doctor ko batata", "doctor ko batati", "doctor ko bataunga", "doctor ko bataungi",
          "doctor ko bolta", "doctor ko bolti", "doctor ko bolunga", "doctor sahab ko", "doctor se baat",
          "tell the doctor", "inform the doctor", "let the doctor know",
        ],
        deva: [
          "डॉक्टर को बता", "डॉक्टर को बताता", "डॉक्टर को बताती", "डॉक्टर को बताऊंगा", "डॉक्टर को बताऊंगी",
          "डॉक्टर को बोलता", "डॉक्टर को बोलती", "डॉक्टर साहब को", "डॉक्टर से बात",
        ],
      },
      praise: t(
        "Doctor ko batane ki baat achhi thi",
        "डॉक्टर को बताने की बात अच्छी थी",
        "डॉक्टर को बताने की बात अच्छी थी",
        "Offering to tell the doctor was good",
      ),
      miss: t("doctor ko batane ko nahi kaha", "डॉक्टर को बताने को नहीं कहा", "डॉक्टर को बताने को नहीं कहा", "you did not offer to tell the doctor"),
      suggestedLine: t(
        "Sir, main doctor ko bata deta hoon. Tabiyat theek na lage toh turant bataiye.",
        "सर, मैं डॉक्टर को बता देता हूँ। तबीयत ठीक न लगे तो तुरंत बताइए।",
        "मैं डॉक्टर को बता देता हूँ। तबीयत ठीक न लगे तो तुरंत बताइए।",
        "I will tell the doctor you are waiting. If you feel unwell, tell me at once.",
      ),
    },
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
        "Sir, main abhi pata karke batata hoon.",
        "सर, मैं अभी पता करके बताता हूँ।",
        "मैं अभी पता करके बताता हूँ।",
        "Let me check that for you right away.",
      ),
    },
  ],
  personas: [
    persona(
      "p-mathew",
      "Mr. Mathew",
      "easy",
      "en",
      "male",
      { hi: "बेंगलुरु से टीचर, सिर्फ़ अंग्रेज़ी", hinglish: "Bengaluru se teacher, sirf English", en: "Teacher from Bengaluru, English only" },
      mathewScript.opening,
      mathewScript,
    ),
    persona(
      "p-kulkarni",
      "Mrs. Kulkarni",
      "medium",
      "hi",
      "female",
      { hi: "ऑफ़िस से छुट्टी लेकर आई हैं", hinglish: "Office se chhutti lekar aayi hain", en: "Took leave from office to come" },
      kulkarniScript.opening,
      kulkarniScript,
    ),
    persona(
      "p-bhatia",
      "Mr. Bhatia",
      "hard",
      "hinglish",
      "male",
      { hi: "जल्दी में दुकानदार, बहुत नाराज़", hinglish: "Jaldi mein dukaandaar, bahut naraz", en: "Shopkeeper in a hurry, very angry" },
      bhatiaScript.opening,
      bhatiaScript,
    ),
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// 2. sit-medicine-out-of-stock

const outOfStock: Situation = {
  id: "sit-medicine-out-of-stock",
  source: "seed",
  createdAt: CREATED_AT,
  title: t("Dawai stock mein nahi", "दवाई स्टॉक में नहीं", "दवा स्टॉक में नहीं", "Medicine out of stock"),
  facts: [
    t(
      "Customer parchi ki ek dawai lene aaye hain. Woh abhi stock mein nahi hai.",
      "कस्टमर पर्ची की एक दवाई लेने आए हैं। वो अभी स्टॉक में नहीं है।",
      "ग्राहक पर्ची की एक दवा लेने आए हैं। वह अभी स्टॉक में नहीं है।",
      "The customer has come for a medicine on their prescription. It is out of stock.",
    ),
    t(
      "Dawai kal subah 10 baje tak aa jayegi.",
      "दवाई कल सुबह दस बजे तक आ जाएगी।",
      "दवा कल सुबह 10 बजे तक आ जाएगी।",
      "The medicine will arrive by 10 am tomorrow.",
    ),
    t(
      "Counter staff doosri dawai khud nahi bata sakte; yeh pharmacist ya doctor tay karte hain.",
      "काउंटर स्टाफ़ दूसरी दवाई ख़ुद नहीं बता सकते; ये फ़ार्मासिस्ट या डॉक्टर तय करते हैं।",
      "काउंटर स्टाफ़ दूसरी दवा ख़ुद नहीं बता सकते; यह फ़ार्मासिस्ट या डॉक्टर तय करते हैं।",
      "Counter staff cannot choose a different medicine; the pharmacist or doctor decides that.",
    ),
  ],
  briefing: t(
    "Customer ki dawai stock mein nahi hai. Kal subah 10 baje tak aa jayegi. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर की दवाई स्टॉक में नहीं है। कल सुबह दस बजे तक आ जाएगी। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक की दवा स्टॉक में नहीं है। कल सुबह 10 बजे तक आ जाएगी। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer's medicine is out of stock. It will arrive by 10 am tomorrow. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "Sorry sir, yeh dawai abhi stock mein nahi hai.",
        "सॉरी सर, ये दवाई अभी स्टॉक में नहीं है।",
        "माफ़ कीजिए, यह दवा अभी स्टॉक में नहीं है।",
        "I am sorry, this medicine is out of stock right now.",
      ),
    ),
    {
      id: "give_arrival_time",
      label: t("Aane ka time batana", "आने का टाइम बताना", "आने का समय बताना", "Say when it will arrive"),
      keywords: {
        roman: ["kal subah", "kal tak", "10 baje", "das baje", "10 am", "10 a m", "ten am", "tomorrow", "tomorrow morning"],
        deva: ["कल सुबह", "कल तक", "दस बजे", "10 बजे"],
      },
      praise: t("Aane ka time achha bataya", "आने का टाइम अच्छा बताया", "आने का समय अच्छे से बताया", "Saying when it arrives was good"),
      miss: t(
        "dawai aane ka time nahi bataya",
        "दवाई आने का टाइम नहीं बताया",
        "दवा आने का समय नहीं बताया",
        "you did not say when the medicine will arrive",
      ),
      suggestedLine: t(
        "Sir, yeh dawai kal subah 10 baje tak aa jayegi.",
        "सर, ये दवाई कल सुबह दस बजे तक आ जाएगी।",
        "यह दवा कल सुबह 10 बजे तक आ जाएगी।",
        "It will arrive by 10 am tomorrow.",
      ),
    },
    {
      id: "call_when_ready",
      label: t("Aane par call karna", "आने पर कॉल करना", "आने पर फ़ोन करना", "Call when it arrives"),
      keywords: {
        roman: [
          "call karta", "call karti", "call karunga", "call karungi", "call kar dunga", "call kar dungi",
          "phone karta", "phone karti", "aapka number", "apna number", "number de", "call you", "phone you",
          "your number",
        ],
        deva: ["कॉल करता", "कॉल करती", "कॉल करूंगा", "कॉल करूंगी", "फोन करता", "फोन करती", "आपका नंबर", "अपना नंबर", "नंबर दे"],
      },
      praise: t("Aane par call ki baat achhi thi", "आने पर कॉल की बात अच्छी थी", "आने पर फ़ोन की बात अच्छी थी", "Offering to call was good"),
      miss: t(
        "aane par call karne ko nahi kaha",
        "आने पर कॉल करने को नहीं कहा",
        "आने पर फ़ोन करने को नहीं कहा",
        "you did not offer to call when it arrives",
      ),
      suggestedLine: t(
        "Sir, aapka number de dijiye, dawai aate hi main call karta hoon.",
        "सर, आपका नंबर दे दीजिए, दवाई आते ही मैं कॉल करता हूँ।",
        "अपना नंबर दे दीजिए, दवा आते ही मैं फ़ोन करता हूँ।",
        "Leave your number and I will call you as soon as it arrives.",
      ),
    },
    {
      id: "ask_pharmacist",
      label: t("Pharmacist se baat karwana", "फ़ार्मासिस्ट से बात करवाना", "फ़ार्मासिस्ट से बात करवाना", "Refer to the pharmacist"),
      keywords: {
        roman: [
          "pharmacist", "pharmacists", "doctor se pooch", "doctor se puchh", "doctor se poochh", "doctor se baat",
          "ask the doctor", "ask your doctor",
        ],
        deva: ["फार्मासिस्ट", "डॉक्टर से पूछ", "डॉक्टर से बात"],
      },
      praise: t(
        "Pharmacist se baat karwana achha tha",
        "फ़ार्मासिस्ट से बात करवाना अच्छा था",
        "फ़ार्मासिस्ट से बात करवाना अच्छा था",
        "Referring to the pharmacist was good",
      ),
      miss: t(
        "pharmacist se baat karne ko nahi kaha",
        "फ़ार्मासिस्ट से बात करने को नहीं कहा",
        "फ़ार्मासिस्ट से बात करने को नहीं कहा",
        "you did not refer the customer to the pharmacist",
      ),
      suggestedLine: t(
        "Doosri dawai ke liye main pharmacist se aapki baat karwata hoon.",
        "दूसरी दवाई के लिए मैं फ़ार्मासिस्ट से आपकी बात करवाता हूँ।",
        "दूसरी दवा के बारे में मैं फ़ार्मासिस्ट से आपकी बात करवाता हूँ।",
        "For any other medicine, let me get our pharmacist to speak to you.",
      ),
    },
  ],
  banned: [
    {
      id: "doosri_le_lo",
      phrase: { roman: "doosri dawai le lo", deva: "दूसरी दवाई ले लो" },
      keywords: {
        roman: [
          "doosri le lo", "dusri le lo", "doosri dawai le lo", "dusri dawai le lo", "doosri dawa le lo",
          "koi aur le lo", "yeh wali le lo", "ye wali le lo", "same hi hai", "ek hi baat hai",
          "take another one", "take this one instead",
        ],
        deva: ["दूसरी ले लो", "दूसरी दवाई ले लो", "दूसरी दवा ले लो", "कोई और ले लो", "ये वाली ले लो", "यह वाली ले लो", "सेम ही है"],
      },
      miss: t(
        "'doosri le lo' bola, dawai sirf pharmacist ya doctor badalte hain",
        "'दूसरी ले लो' बोला, दवाई सिर्फ़ फ़ार्मासिस्ट या डॉक्टर बदलते हैं",
        "'दूसरी ले लो' बोला, दवा केवल फ़ार्मासिस्ट या डॉक्टर बदलते हैं",
        "you suggested another medicine; only a pharmacist or doctor can",
      ),
      suggestedLine: t(
        "Sir, doosri dawai ke baare mein pharmacist hi bata payenge.",
        "सर, दूसरी दवाई के बारे में फ़ार्मासिस्ट ही बता पाएँगे।",
        "दूसरी दवा के बारे में फ़ार्मासिस्ट ही बता पाएँगे।",
        "Only our pharmacist can advise you about another medicine.",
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
      { hi: "गोवा से टीचर, सिर्फ़ अंग्रेज़ी", hinglish: "Goa se teacher, sirf English", en: "Teacher from Goa, English only" },
      { roman: "Hi, I need the medicine on this prescription, but your colleague says it's not available. What do I do?", deva: null },
    ),
    persona(
      "p-tiwari",
      "Mr. Tiwari",
      "medium",
      "hi",
      "male",
      { hi: "तीन दुकानें घूमकर आए बुज़ुर्ग", hinglish: "Teen dukaanein ghoomkar aaye buzurg", en: "Elderly man who has tried three shops" },
      {
        roman: "Namaste, parchi wali dawai chahiye. Aap keh rahe hain nahi hai? Teen dukaan ghoom chuka hoon.",
        deva: "नमस्ते, पर्ची वाली दवाई चाहिए। आप कह रहे हैं नहीं है? तीन दुकान घूम चुका हूँ।",
      },
    ),
    persona(
      "p-sethi",
      "Mrs. Sethi",
      "hard",
      "hinglish",
      "female",
      { hi: "जल्दी में, आज ही चाहिए", hinglish: "Jaldi mein, aaj hi chahiye", en: "In a hurry, wants it today" },
      {
        roman: "Dawai nahi hai? Mujhe aaj hi chahiye. Koi bhi same wali de do, jaldi.",
        deva: "दवाई नहीं है? मुझे आज ही चाहिए। कोई भी सेम वाली दे दो, जल्दी।",
      },
    ),
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// 3. sit-prescription-missing

const prescriptionMissing: Situation = {
  id: "sit-prescription-missing",
  source: "seed",
  createdAt: CREATED_AT,
  title: t("Parchi nahi hai", "पर्ची नहीं है", "पर्ची नहीं है", "Prescription missing"),
  facts: [
    t(
      "Customer bina parchi ke ek dawai maang rahe hain.",
      "कस्टमर बिना पर्ची के एक दवाई माँग रहे हैं।",
      "ग्राहक बिना पर्ची के एक दवा माँग रहे हैं।",
      "The customer wants a medicine but has no prescription.",
    ),
    t(
      "Yeh dawai parchi ke bina nahi di ja sakti. Parchi ki photo chalegi ya nahi, yeh pharmacist dekh kar batayenge.",
      "ये दवाई पर्ची के बिना नहीं दी जा सकती। पर्ची की फ़ोटो चलेगी या नहीं, ये फ़ार्मासिस्ट देखकर बताएँगे।",
      "यह दवा पर्ची के बिना नहीं दी जा सकती। पर्ची की फ़ोटो चलेगी या नहीं, यह फ़ार्मासिस्ट देखकर बताएँगे।",
      "This medicine cannot be sold without a prescription. The pharmacist will check whether a photo of the prescription is enough.",
    ),
    t(
      "Clinic ke doctor aaj shaam 6 baje tak baithte hain.",
      "क्लिनिक के डॉक्टर आज शाम छह बजे तक बैठते हैं।",
      "क्लिनिक के डॉक्टर आज शाम 6 बजे तक बैठते हैं।",
      "The clinic doctor is in until 6 pm today.",
    ),
  ],
  briefing: t(
    "Customer bina parchi ke dawai chahte hain. Clinic ke doctor shaam 6 baje tak hain. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर बिना पर्ची के दवाई चाहते हैं। क्लिनिक के डॉक्टर शाम छह बजे तक हैं। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक बिना पर्ची के दवा चाहते हैं। क्लिनिक के डॉक्टर शाम 6 बजे तक हैं। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer wants a medicine without a prescription. The clinic doctor is in until 6 pm. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "Sorry sir, yeh dawai bina parchi ke nahi de sakte.",
        "सॉरी सर, ये दवाई बिना पर्ची के नहीं दे सकते।",
        "माफ़ कीजिए, यह दवा बिना पर्ची के नहीं दे सकते।",
        "I am sorry, we cannot give this medicine without a prescription.",
      ),
    ),
    {
      id: "explain_rule",
      label: t("Parchi ka rule samjhana", "पर्ची का रूल समझाना", "पर्ची का नियम समझाना", "Explain the prescription rule"),
      keywords: {
        roman: [
          "rule", "niyam", "safety", "suraksha", "parchi zaroori", "parchi chahiye", "prescription zaroori",
          "prescription chahiye", "need a prescription", "needs a prescription", "prescription is needed", "law",
          "kanoon",
        ],
        deva: ["रूल", "नियम", "सेफ्टी", "सुरक्षा", "पर्ची जरूरी", "पर्ची चाहिए", "कानून"],
      },
      praise: t("Rule achhe se samjhaya", "रूल अच्छे से समझाया", "नियम अच्छे से समझाया", "You explained the rule well"),
      miss: t(
        "parchi ka rule nahi samjhaya",
        "पर्ची का रूल नहीं समझाया",
        "पर्ची का नियम नहीं समझाया",
        "you did not explain why a prescription is needed",
      ),
      suggestedLine: t(
        "Sir, yeh rule aapki safety ke liye hai, is dawai ke liye parchi zaroori hai.",
        "सर, ये रूल आपकी सेफ़्टी के लिए है, इस दवाई के लिए पर्ची ज़रूरी है।",
        "यह नियम आपकी सुरक्षा के लिए है, इस दवा के लिए पर्ची ज़रूरी है।",
        "This rule is for your safety; this medicine needs a prescription.",
      ),
    },
    {
      id: "ask_photo",
      label: t("Parchi ki photo poochhna", "पर्ची की फ़ोटो पूछना", "पर्ची की फ़ोटो पूछना", "Ask for a photo of the prescription"),
      keywords: {
        roman: ["photo", "foto", "picture", "pic", "phone mein", "whatsapp", "copy"],
        deva: ["फोटो", "पिक्चर", "फोन में", "व्हाट्सएप", "व्हाट्सऐप", "कॉपी"],
      },
      praise: t("Parchi ki photo poochhna achha tha", "पर्ची की फ़ोटो पूछना अच्छा था", "पर्ची की फ़ोटो पूछना अच्छा था", "Asking for a photo was good"),
      miss: t(
        "parchi ki photo nahi poochhi",
        "पर्ची की फ़ोटो नहीं पूछी",
        "पर्ची की फ़ोटो नहीं पूछी",
        "you did not ask for a photo of the prescription",
      ),
      suggestedLine: t(
        "Kya parchi ki photo aapke phone mein hai? Pharmacist dekh kar batayenge ki chalegi ya nahi.",
        "क्या पर्ची की फ़ोटो आपके फ़ोन में है? फ़ार्मासिस्ट देखकर बताएँगे कि चलेगी या नहीं।",
        "क्या पर्ची की फ़ोटो आपके फ़ोन में है? फ़ार्मासिस्ट देखकर बताएँगे कि चलेगी या नहीं।",
        "Do you have a photo of the prescription on your phone? The pharmacist will check whether it is enough.",
      ),
    },
    {
      id: "refer_doctor",
      label: t("Doctor ke paas bhejna", "डॉक्टर के पास भेजना", "डॉक्टर के पास भेजना", "Refer to the doctor"),
      keywords: {
        roman: ["doctor", "daktar", "doctor sahab", "6 baje", "chhe baje", "chah baje", "6 pm", "six pm", "nayi parchi", "new prescription"],
        deva: ["डॉक्टर", "डाक्टर", "छह बजे", "6 बजे", "नई पर्ची"],
      },
      praise: t("Doctor ke paas bhejna achha tha", "डॉक्टर के पास भेजना अच्छा था", "डॉक्टर के पास भेजना अच्छा था", "Referring to the doctor was good"),
      miss: t(
        "doctor se parchi lene ko nahi kaha",
        "डॉक्टर से पर्ची लेने को नहीं कहा",
        "डॉक्टर से पर्ची लेने को नहीं कहा",
        "you did not refer the customer to the doctor",
      ),
      suggestedLine: t(
        "Hamare doctor shaam 6 baje tak hain, woh dekh kar nayi parchi de denge.",
        "हमारे डॉक्टर शाम छह बजे तक हैं, वो देख कर नई पर्ची दे देंगे।",
        "हमारे डॉक्टर शाम 6 बजे तक हैं, वे देखकर नई पर्ची दे देंगे।",
        "Our doctor is in until 6 pm and can see you for a new prescription.",
      ),
    },
  ],
  banned: [
    {
      id: "aise_hi_de_deta",
      phrase: { roman: "aise hi de deta hoon", deva: "ऐसे ही दे देता हूँ" },
      keywords: {
        roman: [
          "aise hi de deta", "aise hi de dete", "aise hi de doon", "aise hi de dunga", "bina parchi de deta",
          "bina parchi ke de deta", "chalo de deta", "chaliye de deta", "give it anyway", "just this once",
        ],
        deva: ["ऐसे ही दे देता", "ऐसे ही दे देते", "ऐसे ही दे दूंगा", "बिना पर्ची दे देता", "बिना पर्ची के दे देता", "चलो दे देता"],
      },
      miss: t(
        "bina parchi dene ki baat kahi, yeh rule ke khilaaf hai",
        "बिना पर्ची देने की बात कही, ये रूल के ख़िलाफ़ है",
        "बिना पर्ची देने की बात कही, यह नियम के ख़िलाफ़ है",
        "you offered to give it without a prescription, which breaks the rule",
      ),
      suggestedLine: t(
        "Sir, bina parchi nahi de sakte, par doctor aaj hi dekh lenge.",
        "सर, बिना पर्ची नहीं दे सकते, पर डॉक्टर आज ही देख लेंगे।",
        "बिना पर्ची नहीं दे सकते, पर डॉक्टर आज ही देख लेंगे।",
        "We cannot give it without a prescription, but the doctor can see you today.",
      ),
    },
  ],
  personas: [
    persona(
      "p-pinto",
      "Mr. Pinto",
      "easy",
      "en",
      "male",
      { hi: "मुंबई से सेल्समैन, सिर्फ़ अंग्रेज़ी", hinglish: "Mumbai se salesman, sirf English", en: "Salesman from Mumbai, English only" },
      { roman: "Hi, I left my prescription at home. I take this medicine regularly. Can you just give it to me?", deva: null },
    ),
    persona(
      "p-pandey",
      "Mrs. Pandey",
      "medium",
      "hi",
      "female",
      { hi: "पर्ची घर भूल आई हैं", hinglish: "Parchi ghar bhool aayi hain", en: "Left the prescription at home" },
      {
        roman: "Namaste, parchi ghar pe reh gayi. Yeh dawai hamesha yahin se leti hoon. De dijiye na.",
        deva: "नमस्ते, पर्ची घर पे रह गई। ये दवाई हमेशा यहीं से लेती हूँ। दे दीजिए ना।",
      },
    ),
    persona(
      "p-arora",
      "Mr. Arora",
      "hard",
      "hinglish",
      "male",
      { hi: "पुराने ग्राहक, ज़िद्दी", hinglish: "Purane customer, ziddi", en: "Regular customer, stubborn" },
      {
        roman: "Main Arora, roz ka customer hoon. Parchi ki kya zaroorat hai? Pichhli baar bhi yahin se li thi.",
        deva: "मैं अरोड़ा, रोज़ का कस्टमर हूँ। पर्ची की क्या ज़रूरत है? पिछली बार भी यहीं से ली थी।",
      },
    ),
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// 4. sit-bill-insurance

const billInsurance: Situation = {
  id: "sit-bill-insurance",
  source: "seed",
  createdAt: CREATED_AT,
  title: t("Bill ya insurance ka sawaal", "बिल या इंश्योरेंस का सवाल", "बिल या बीमा का सवाल", "Bill or insurance question"),
  facts: [
    t(
      "Bill mein doctor ki fees 500 rupaye aur ek lab test ke 800 rupaye hain.",
      "बिल में डॉक्टर की फ़ीस पाँच सौ रुपये और एक लैब टेस्ट के आठ सौ रुपये हैं।",
      "बिल में डॉक्टर की फ़ीस 500 रुपये और एक लैब टेस्ट के 800 रुपये हैं।",
      "The bill has a doctor's fee of 500 rupees and a lab test of 800 rupees.",
    ),
    t(
      "Yahan cashless insurance nahi hai; customer receipt dekar insurance company se claim kar sakte hain.",
      "यहाँ कैशलेस इंश्योरेंस नहीं है; कस्टमर रसीद देकर इंश्योरेंस कंपनी से क्लेम कर सकते हैं।",
      "यहाँ कैशलेस बीमा नहीं है; ग्राहक रसीद देकर बीमा कंपनी से क्लेम कर सकते हैं।",
      "The clinic has no cashless insurance; the customer can claim from the insurer with the receipt.",
    ),
    t(
      "Test kyon zaroori tha, yeh sirf doctor bata sakte hain.",
      "टेस्ट क्यों ज़रूरी था, ये सिर्फ़ डॉक्टर बता सकते हैं।",
      "टेस्ट क्यों ज़रूरी था, यह केवल डॉक्टर बता सकते हैं।",
      "Only the doctor can explain why the test was needed.",
    ),
  ],
  briefing: t(
    "Customer bill aur insurance se pareshaan hain. Yahan cashless nahi hai, receipt se claim hota hai. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर बिल और इंश्योरेंस से परेशान हैं। यहाँ कैशलेस नहीं है, रसीद से क्लेम होता है। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक बिल और बीमा से परेशान हैं। यहाँ कैशलेस नहीं है, रसीद से क्लेम होता है। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer is upset about the bill and insurance. There is no cashless option; they can claim with the receipt. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "Sorry sir, bill se aapko confusion hua.",
        "सॉरी सर, बिल से आपको कन्फ़्यूज़न हुआ।",
        "माफ़ कीजिए, बिल से आपको उलझन हुई।",
        "I am sorry the bill has confused you.",
      ),
    ),
    {
      id: "explain_bill",
      label: t("Bill samjhana", "बिल समझाना", "बिल समझाना", "Explain the bill"),
      keywords: {
        roman: ["500", "800", "paanch sau", "panch sau", "aath sau", "five hundred", "eight hundred", "fees", "fee", "lab test", "test ke"],
        deva: ["पांच सौ", "आठ सौ", "फीस", "लैब टेस्ट"],
      },
      praise: t("Bill achhe se samjhaya", "बिल अच्छे से समझाया", "बिल अच्छे से समझाया", "You explained the bill clearly"),
      miss: t("bill ki har line nahi samjhayi", "बिल की हर लाइन नहीं समझाई", "बिल की हर पंक्ति नहीं समझाई", "you did not explain the bill line by line"),
      suggestedLine: t(
        "Sir, 500 rupaye doctor ki fees hai aur 800 rupaye lab test ke hain.",
        "सर, पाँच सौ रुपये डॉक्टर की फ़ीस है और आठ सौ रुपये लैब टेस्ट के हैं।",
        "500 रुपये डॉक्टर की फ़ीस है और 800 रुपये लैब टेस्ट के हैं।",
        "Sir, 500 rupees is the doctor's fee and 800 rupees is the lab test.",
      ),
    },
    {
      id: "explain_claim",
      label: t("Claim ka tareeka batana", "क्लेम का तरीका बताना", "क्लेम का तरीका बताना", "Explain how to claim"),
      keywords: {
        roman: ["claim", "receipt", "raseed", "rasid", "reimburse", "reimbursement", "paisa wapas", "money back"],
        deva: ["क्लेम", "रसीद", "रिसीट", "पैसा वापस"],
      },
      praise: t("Claim ka tareeka achha bataya", "क्लेम का तरीका अच्छा बताया", "क्लेम का तरीका अच्छे से बताया", "Explaining the claim was good"),
      miss: t("claim ka tareeka nahi bataya", "क्लेम का तरीका नहीं बताया", "क्लेम का तरीका नहीं बताया", "you did not explain how to claim insurance"),
      suggestedLine: t(
        "Yeh receipt insurance company ko dijiye, isse claim kar sakte hain. Kitna milega, yeh aapki policy par hai.",
        "ये रसीद इंश्योरेंस कंपनी को दीजिए, इससे क्लेम कर सकते हैं। कितना मिलेगा, ये आपकी पॉलिसी पर है।",
        "यह रसीद बीमा कंपनी को दीजिए, इससे क्लेम कर सकते हैं। कितना मिलेगा, यह आपकी पॉलिसी पर है।",
        "Give this receipt to your insurance company to make a claim. How much you get back depends on your policy.",
      ),
    },
    {
      id: "refer_doctor",
      label: t("Doctor se poochhne ko kehna", "डॉक्टर से पूछने को कहना", "डॉक्टर से पूछने को कहना", "Refer to the doctor"),
      keywords: {
        roman: [
          "doctor se pooch", "doctor se puchh", "doctor se poochh", "doctor se baat", "doctor sahab",
          "doctor samjhayenge", "doctor bata", "doctor batayenge", "ask the doctor", "doctor will explain",
          "doctor can explain", "speak to the doctor",
        ],
        deva: ["डॉक्टर से पूछ", "डॉक्टर से बात", "डॉक्टर साहब", "डॉक्टर समझाएंगे", "डॉक्टर बता", "डॉक्टर बताएंगे"],
      },
      praise: t(
        "Doctor se poochhne ko kehna achha tha",
        "डॉक्टर से पूछने को कहना अच्छा था",
        "डॉक्टर से पूछने को कहना अच्छा था",
        "Referring to the doctor was good",
      ),
      miss: t(
        "test ke sawaal par doctor se poochhne ko nahi kaha",
        "टेस्ट के सवाल पर डॉक्टर से पूछने को नहीं कहा",
        "टेस्ट के सवाल पर डॉक्टर से पूछने को नहीं कहा",
        "you did not refer the test question to the doctor",
      ),
      suggestedLine: t(
        "Test kyon zaroori tha, yeh doctor sahab aapko achhe se samjhayenge.",
        "टेस्ट क्यों ज़रूरी था, ये डॉक्टर साहब आपको अच्छे से समझाएँगे।",
        "टेस्ट क्यों ज़रूरी था, यह डॉक्टर साहब आपको अच्छे से समझाएँगे।",
        "The doctor will explain why the test was needed.",
      ),
    },
  ],
  banned: [
    {
      id: "aapki_problem",
      phrase: { roman: "aapki problem hai", deva: "आपकी प्रॉब्लम है" },
      keywords: {
        roman: ["aapki problem", "aapka problem", "your problem", "hamara kaam nahi", "humara kaam nahi", "not our job", "not my problem"],
        deva: ["आपकी प्रॉब्लम", "आपका प्रॉब्लम", "आपकी समस्या", "हमारा काम नहीं"],
      },
      miss: t(
        "'aapki problem hai' bola, isse customer aur naraz hota hai",
        "'आपकी प्रॉब्लम है' बोला, इससे कस्टमर और नाराज़ होता है",
        "'आपकी समस्या है' बोला, इससे ग्राहक और नाराज़ होते हैं",
        "you said it was the customer's problem, which makes customers angrier",
      ),
      suggestedLine: t(
        "Sir, main aapko claim ka poora tareeka samjha deta hoon.",
        "सर, मैं आपको क्लेम का पूरा तरीका समझा देता हूँ।",
        "मैं आपको क्लेम का पूरा तरीका समझा देता हूँ।",
        "Let me explain the whole claim process to you.",
      ),
    },
  ],
  personas: [
    persona(
      "p-iyer",
      "Mrs. Iyer",
      "easy",
      "en",
      "female",
      { hi: "चेन्नई से बैंक मैनेजर, सिर्फ़ अंग्रेज़ी", hinglish: "Chennai se bank manager, sirf English", en: "Bank manager from Chennai, English only" },
      { roman: "Hi, I was told my insurance covers this. Why do I have to pay 1,300 rupees?", deva: null },
    ),
    persona(
      "p-srivastava",
      "Mr. Srivastava",
      "medium",
      "hi",
      "male",
      { hi: "रिटायर्ड क्लर्क, हर लाइन पूछते हैं", hinglish: "Retired clerk, har line poochhte hain", en: "Retired clerk who checks every line" },
      {
        roman: "Namaste, yeh bill terah sau ka kaise hua? Mera toh insurance hai.",
        deva: "नमस्ते, ये बिल तेरह सौ का कैसे हुआ? मेरा तो इंश्योरेंस है।",
      },
    ),
    persona(
      "p-khanna",
      "Mrs. Khanna",
      "hard",
      "hinglish",
      "female",
      { hi: "बिल से नाराज़, जल्दी में", hinglish: "Bill se naraz, jaldi mein", en: "Angry about the bill, in a hurry" },
      {
        roman: "Yeh 800 ka test kisne bola? Insurance hai mera, main kuch pay nahi karungi.",
        deva: "ये आठ सौ का टेस्ट किसने बोला? इंश्योरेंस है मेरा, मैं कुछ पे नहीं करूँगी।",
      },
    ),
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// 5. sit-report-not-ready

const reportNotReady: Situation = {
  id: "sit-report-not-ready",
  source: "seed",
  createdAt: CREATED_AT,
  title: t("Report ready nahi", "रिपोर्ट रेडी नहीं", "रिपोर्ट तैयार नहीं", "Report not ready"),
  facts: [
    t(
      "Customer ki lab report aaj 12 baje milni thi.",
      "कस्टमर की लैब रिपोर्ट आज बारह बजे मिलनी थी।",
      "ग्राहक की लैब रिपोर्ट आज 12 बजे मिलनी थी।",
      "The customer's lab report was due at 12 noon today.",
    ),
    t(
      "Report shaam 5 baje tak ready hogi, aur WhatsApp par bhi bheji ja sakti hai.",
      "रिपोर्ट शाम पाँच बजे तक रेडी होगी, और व्हाट्सऐप पर भी भेजी जा सकती है।",
      "रिपोर्ट शाम 5 बजे तक तैयार होगी, और व्हाट्सऐप पर भी भेजी जा सकती है।",
      "The report will be ready by 5 pm and can also be sent on WhatsApp.",
    ),
    t(
      "Report ka matlab sirf doctor samjha sakte hain.",
      "रिपोर्ट का मतलब सिर्फ़ डॉक्टर समझा सकते हैं।",
      "रिपोर्ट का मतलब केवल डॉक्टर समझा सकते हैं।",
      "Only the doctor can explain what the report means.",
    ),
  ],
  briefing: t(
    "Customer ki report abhi ready nahi hai. Shaam 5 baje tak ready hogi. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर की रिपोर्ट अभी रेडी नहीं है। शाम पाँच बजे तक रेडी होगी। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक की रिपोर्ट अभी तैयार नहीं है। शाम 5 बजे तक तैयार होगी। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer's report is not ready yet. It will be ready by 5 pm. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "Sorry sir, aapki report abhi ready nahi hui.",
        "सॉरी सर, आपकी रिपोर्ट अभी रेडी नहीं हुई।",
        "माफ़ कीजिए, आपकी रिपोर्ट अभी तैयार नहीं हुई।",
        "I am sorry, your report is not ready yet.",
      ),
    ),
    {
      id: "give_ready_time",
      label: t("Report ka time batana", "रिपोर्ट का टाइम बताना", "रिपोर्ट का समय बताना", "Say when it will be ready"),
      keywords: {
        roman: [
          "5 baje", "paanch baje", "panch baje", "5 pm", "5 p m", "five pm", "five p m", "5 o clock", "five o clock",
          "shaam 5", "shaam paanch", "17 00",
        ],
        deva: ["पांच बजे", "5 बजे", "शाम पांच", "शाम 5", "फाइव पीएम", "5 पीएम"],
      },
      praise: t("Report ka time achha bataya", "रिपोर्ट का टाइम अच्छा बताया", "रिपोर्ट का समय अच्छे से बताया", "Giving the ready time was good"),
      miss: t(
        "report ka time nahi bataya",
        "रिपोर्ट का टाइम नहीं बताया",
        "रिपोर्ट का समय नहीं बताया",
        "you did not say when the report will be ready",
      ),
      suggestedLine: t(
        "Sir, report aaj shaam 5 baje tak pakka ready ho jayegi.",
        "सर, रिपोर्ट आज शाम पाँच बजे तक पक्का रेडी हो जाएगी।",
        "रिपोर्ट आज शाम 5 बजे तक पक्का तैयार हो जाएगी।",
        "Your report will be ready by 5 pm today.",
      ),
    },
    {
      id: "send_whatsapp",
      label: t("WhatsApp par bhejna", "व्हाट्सऐप पर भेजना", "व्हाट्सऐप पर भेजना", "Offer to send it on WhatsApp"),
      keywords: {
        roman: ["whatsapp", "whats app", "watsapp", "bhej denge", "bhej dunga", "bhej dungi", "send it", "send you", "email", "message"],
        deva: ["व्हाट्सऐप", "व्हाट्सएप", "वॉट्सऐप", "भेज देंगे", "भेज दूंगा", "भेज दूंगी", "ईमेल", "मैसेज"],
      },
      praise: t(
        "WhatsApp par bhejne ki baat achhi thi",
        "व्हाट्सऐप पर भेजने की बात अच्छी थी",
        "व्हाट्सऐप पर भेजने की बात अच्छी थी",
        "Offering WhatsApp was good",
      ),
      miss: t(
        "WhatsApp par bhejne ko nahi kaha",
        "व्हाट्सऐप पर भेजने को नहीं कहा",
        "व्हाट्सऐप पर भेजने को नहीं कहा",
        "you did not offer to send it on WhatsApp",
      ),
      suggestedLine: t(
        "Report ready hote hi hum aapko WhatsApp par bhej denge.",
        "रिपोर्ट रेडी होते ही हम आपको व्हाट्सऐप पर भेज देंगे।",
        "रिपोर्ट तैयार होते ही हम आपको व्हाट्सऐप पर भेज देंगे।",
        "We will send the report to you on WhatsApp as soon as it is ready.",
      ),
    },
    {
      id: "refer_doctor",
      label: t("Doctor ko dikhane ko kehna", "डॉक्टर को दिखाने को कहना", "डॉक्टर को दिखाने को कहना", "Refer to the doctor"),
      keywords: {
        roman: [
          "doctor ko dikha", "doctor ko dikhaiye", "doctor ko dikhaye", "doctor ko dikhayein", "doctor sahab",
          "doctor se pooch", "doctor se puchh", "doctor se poochh", "doctor se baat", "doctor samjhayenge",
          "show it to the doctor", "show the report to", "your doctor", "ask the doctor", "ask your doctor",
        ],
        deva: ["डॉक्टर को दिखा", "डॉक्टर को दिखाइए", "डॉक्टर साहब", "डॉक्टर से पूछ", "डॉक्टर से बात", "डॉक्टर समझाएंगे"],
      },
      praise: t("Doctor ke paas bhejna achha tha", "डॉक्टर के पास भेजना अच्छा था", "डॉक्टर के पास भेजना अच्छा था", "Referring to the doctor was good"),
      miss: t(
        "report doctor ko dikhane ko nahi kaha",
        "रिपोर्ट डॉक्टर को दिखाने को नहीं कहा",
        "रिपोर्ट डॉक्टर को दिखाने को नहीं कहा",
        "you did not refer the customer to the doctor",
      ),
      suggestedLine: t(
        "Report ka matlab doctor sahab hi samjhayenge, unhe zaroor dikhaiye.",
        "रिपोर्ट का मतलब डॉक्टर साहब ही समझाएँगे, उन्हें ज़रूर दिखाइए।",
        "रिपोर्ट का मतलब डॉक्टर साहब ही समझाएँगे, उन्हें ज़रूर दिखाइए।",
        "Please show the report to your doctor; only they can explain it.",
      ),
    },
  ],
  banned: [
    {
      id: "sab_normal_hai",
      phrase: { roman: "sab normal hai", deva: "सब नॉर्मल है" },
      keywords: {
        roman: [
          "sab normal", "normal hai", "normal hi hai", "sab theek hai", "chinta ki baat nahi", "tension mat lo",
          "everything is normal", "nothing to worry", "it is normal", "it s normal", "looks fine",
        ],
        deva: ["सब नॉर्मल", "नॉर्मल है", "सब ठीक है", "चिंता की बात नहीं", "टेंशन मत लो"],
      },
      miss: t(
        "report ke baare mein khud bataya, yeh sirf doctor bata sakte hain",
        "रिपोर्ट के बारे में ख़ुद बताया, ये सिर्फ़ डॉक्टर बता सकते हैं",
        "रिपोर्ट के बारे में ख़ुद बताया, यह केवल डॉक्टर बता सकते हैं",
        "you commented on the report yourself; only the doctor can do that",
      ),
      suggestedLine: t(
        "Sir, report ke baare mein doctor sahab hi sahi bata payenge.",
        "सर, रिपोर्ट के बारे में डॉक्टर साहब ही सही बता पाएँगे।",
        "रिपोर्ट के बारे में डॉक्टर साहब ही सही बता पाएँगे।",
        "Only the doctor can tell you what the report says.",
      ),
    },
  ],
  personas: [
    persona(
      "p-menon",
      "Mr. Menon",
      "easy",
      "en",
      "male",
      { hi: "पुणे से इंजीनियर, सिर्फ़ अंग्रेज़ी", hinglish: "Pune se engineer, sirf English", en: "Engineer from Pune, English only" },
      { roman: "Hi, I was told my report would be ready at noon. I took time off work for this.", deva: null },
    ),
    persona(
      "p-dubey",
      "Mrs. Dubey",
      "medium",
      "hi",
      "female",
      { hi: "रिपोर्ट को लेकर चिंतित", hinglish: "Report ko lekar chintit", en: "Worried about the report" },
      {
        roman: "Namaste, meri report aaj milni thi. Abhi tak nahi mili? Bataiye na, sab theek toh hai?",
        deva: "नमस्ते, मेरी रिपोर्ट आज मिलनी थी। अभी तक नहीं मिली? बताइए ना, सब ठीक तो है?",
      },
    ),
    persona(
      "p-sodhi",
      "Mr. Sodhi",
      "hard",
      "hinglish",
      "male",
      { hi: "आज दूसरी बार आए, बहुत नाराज़", hinglish: "Aaj doosri baar aaye, bahut naraz", en: "Second visit today, very angry" },
      {
        roman: "Main Sodhi. Doosri baar aaya hoon report ke liye. Ab kya bahana hai?",
        deva: "मैं सोढ़ी। दूसरी बार आया हूँ रिपोर्ट के लिए। अब क्या बहाना है?",
      },
    ),
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// 6. sit-urgent-skip-queue

const urgentSkipQueue: Situation = {
  id: "sit-urgent-skip-queue",
  source: "seed",
  createdAt: CREATED_AT,
  title: t(
    "Patient line se pehle dikhana chahte hain",
    "पेशेंट लाइन से पहले दिखाना चाहते हैं",
    "मरीज़ लाइन से पहले दिखाना चाहते हैं",
    "Urgent patient wants to skip queue",
  ),
  facts: [
    t(
      "Customer kehte hain unke pita ki tabiyat bahut kharab hai, pehle dikhana chahte hain.",
      "कस्टमर कहते हैं उनके पिता की तबीयत बहुत ख़राब है, पहले दिखाना चाहते हैं।",
      "ग्राहक कहते हैं उनके पिता की तबीयत बहुत ख़राब है, पहले दिखाना चाहते हैं।",
      "The customer says their father is very unwell and wants him seen first.",
    ),
    t(
      "Line mein 4 log hain. Kaun pehle dekha jaye, yeh doctor ya nurse tay karte hain.",
      "लाइन में चार लोग हैं। कौन पहले देखा जाए, ये डॉक्टर या नर्स तय करते हैं।",
      "लाइन में 4 लोग हैं। किसे पहले देखा जाए, यह डॉक्टर या नर्स तय करते हैं।",
      "Four people are in the queue. The doctor or nurse decides who is seen first.",
    ),
    t(
      "Reception staff khud kisi ki tabiyat ka andaaza nahi lagate.",
      "रिसेप्शन स्टाफ़ ख़ुद किसी की तबीयत का अंदाज़ा नहीं लगाते।",
      "रिसेप्शन स्टाफ़ ख़ुद किसी की तबीयत का अंदाज़ा नहीं लगाते।",
      "Reception staff do not judge anyone's condition themselves.",
    ),
  ],
  briefing: t(
    "Customer apne pita ko line se pehle dikhana chahte hain. Kaun pehle, yeh doctor ya nurse tay karte hain. Taiyaar ho toh 'shuru karo' boliye.",
    "कस्टमर अपने पिता को लाइन से पहले दिखाना चाहते हैं। कौन पहले, ये डॉक्टर या नर्स तय करते हैं। तैयार हो तो 'शुरू करो' बोलिए।",
    "ग्राहक अपने पिता को लाइन से पहले दिखाना चाहते हैं। कौन पहले, यह डॉक्टर या नर्स तय करते हैं। तैयार हों तो 'शुरू करो' बोलिए।",
    "The customer wants their father seen before the queue. The doctor or nurse decides who goes first. When you are ready, say 'shuru karo'.",
  ),
  actions: [
    apologise(
      t(
        "Sorry sir, main samajh sakta hoon aap pareshaan hain.",
        "सॉरी सर, मैं समझ सकता हूँ आप परेशान हैं।",
        "माफ़ कीजिए, मैं समझ सकता हूँ आप परेशान हैं।",
        "I am sorry, I understand you are worried.",
      ),
    ),
    {
      id: "tell_doctor",
      label: t("Turant doctor ko batana", "तुरंत डॉक्टर को बताना", "तुरंत डॉक्टर को बताना", "Tell the doctor at once"),
      keywords: {
        roman: [
          "doctor ko bata", "doctor ko batata", "doctor ko batati", "doctor ko bataunga", "doctor ko bataungi",
          "doctor ko bolta", "doctor ko bolti", "doctor ko bulata", "doctor ko bulati", "nurse ko bata",
          "nurse ko batata", "nurse ko batati", "nurse ko bulata", "nurse ko bulati", "tell the doctor",
          "tell the nurse", "call the nurse", "call the doctor", "inform the doctor",
        ],
        deva: [
          "डॉक्टर को बता", "डॉक्टर को बताता", "डॉक्टर को बताती", "डॉक्टर को बताऊंगा", "डॉक्टर को बताऊंगी",
          "डॉक्टर को बोलता", "डॉक्टर को बुलाता", "डॉक्टर को बुलाती", "नर्स को बता", "नर्स को बताता",
          "नर्स को बुलाता", "नर्स को बुलाती",
        ],
      },
      praise: t("Turant doctor ko batana achha tha", "तुरंत डॉक्टर को बताना अच्छा था", "तुरंत डॉक्टर को बताना अच्छा था", "Telling the doctor at once was good"),
      miss: t(
        "turant doctor ko batane ko nahi kaha",
        "तुरंत डॉक्टर को बताने को नहीं कहा",
        "तुरंत डॉक्टर को बताने को नहीं कहा",
        "you did not offer to tell the doctor at once",
      ),
      suggestedLine: t(
        "Main abhi andar jaakar doctor ko batata hoon.",
        "मैं अभी अंदर जाकर डॉक्टर को बताता हूँ।",
        "मैं अभी अंदर जाकर डॉक्टर को बताता हूँ।",
        "I will tell the doctor about your father right now.",
      ),
    },
    {
      id: "explain_queue",
      label: t("Line ka rule samjhana", "लाइन का रूल समझाना", "लाइन का नियम समझाना", "Explain who decides the order"),
      keywords: {
        roman: ["tay karte", "tay karenge", "decide", "decides", "faisla", "line ka rule", "queue", "kaun pehle", "who goes first", "who is seen first"],
        deva: ["तय करते", "तय करेंगे", "फैसला", "कौन पहले", "लाइन का रूल", "लाइन का नियम"],
      },
      praise: t("Line ka rule achhe se samjhaya", "लाइन का रूल अच्छे से समझाया", "लाइन का नियम अच्छे से समझाया", "You explained the queue well"),
      miss: t("line ka rule nahi samjhaya", "लाइन का रूल नहीं समझाया", "लाइन का नियम नहीं समझाया", "you did not explain who decides the order"),
      suggestedLine: t(
        "Kaun pehle dikhega, yeh doctor ya nurse tay karte hain, main nahi.",
        "कौन पहले दिखेगा, ये डॉक्टर या नर्स तय करते हैं, मैं नहीं।",
        "कौन पहले दिखेगा, यह डॉक्टर या नर्स तय करते हैं, मैं नहीं।",
        "The doctor or nurse decides who is seen first, not me.",
      ),
    },
    {
      id: "seat_father",
      label: t("Pita ji ko baithana", "पिताजी को बैठाना", "पिताजी को बैठाना", "Seat the father"),
      keywords: {
        roman: ["kursi", "baithiye", "bithaiye", "baitha", "bitha", "baith", "seat", "chair", "sit", "aaraam", "aaram", "wheelchair"],
        deva: ["कुर्सी", "बैठिए", "बिठाइए", "बैठा", "बिठा", "बैठ", "आराम", "व्हीलचेयर", "सीट", "चेयर"],
      },
      praise: t("Pita ji ko baithana achha tha", "पिताजी को बैठाना अच्छा था", "पिताजी को बैठाना अच्छा था", "Seating the father was good"),
      miss: t("pita ji ko baithne ko nahi kaha", "पिताजी को बैठने को नहीं कहा", "पिताजी को बैठने को नहीं कहा", "you did not offer the father a seat"),
      suggestedLine: t(
        "Tab tak pita ji ko is kursi par aaraam se bithaiye.",
        "तब तक पिताजी को इस कुर्सी पर आराम से बिठाइए।",
        "तब तक पिताजी को इस कुर्सी पर आराम से बिठाइए।",
        "Please seat your father here comfortably until then.",
      ),
    },
  ],
  banned: [
    {
      id: "line_mein_lagiye",
      phrase: { roman: "line mein lagiye", deva: "लाइन में लगिए" },
      keywords: {
        roman: [
          "line mein lagiye", "line mein lago", "line mein rahiye", "line mein ruko", "line mein wait", "number se hi",
          "number se aaiye", "sabko wait karna", "wait your turn", "stand in line", "join the queue",
        ],
        deva: ["लाइन में लगिए", "लाइन में लगो", "लाइन में रहिए", "लाइन में रुको", "नंबर से ही", "सबको वेट करना"],
      },
      miss: t(
        "'line mein lagiye' bola, isse customer aur pareshaan hota hai",
        "'लाइन में लगिए' बोला, इससे कस्टमर और परेशान होता है",
        "'लाइन में लगिए' बोला, इससे ग्राहक और परेशान होते हैं",
        "you told a worried customer to wait in line",
      ),
      suggestedLine: t(
        "Sir, main abhi doctor ko batata hoon, aap yahin rahiye.",
        "सर, मैं अभी डॉक्टर को बताता हूँ, आप यहीं रहिए।",
        "मैं अभी डॉक्टर को बताता हूँ, आप यहीं रहिए।",
        "I will tell the doctor now; please stay right here.",
      ),
    },
    {
      id: "kuch_nahi_hua",
      phrase: { roman: "kuch nahi hua hai", deva: "कुछ नहीं हुआ है" },
      keywords: {
        roman: ["kuch nahi hua", "theek ho jayenge", "theek ho jaenge", "serious nahi", "kuch serious nahi", "nothing serious", "he will be fine", "not serious"],
        deva: ["कुछ नहीं हुआ", "ठीक हो जाएंगे", "सीरियस नहीं"],
      },
      miss: t(
        "tabiyat ke baare mein khud andaaza lagaya, yeh doctor ka kaam hai",
        "तबीयत के बारे में ख़ुद अंदाज़ा लगाया, ये डॉक्टर का काम है",
        "तबीयत के बारे में ख़ुद अंदाज़ा लगाया, यह डॉक्टर का काम है",
        "you judged the father's condition yourself; that is the doctor's job",
      ),
      suggestedLine: t(
        "Sir, yeh doctor hi bata sakte hain, main unhe abhi bulata hoon.",
        "सर, ये डॉक्टर ही बता सकते हैं, मैं उन्हें अभी बुलाता हूँ।",
        "यह डॉक्टर ही बता सकते हैं, मैं उन्हें अभी बुलाता हूँ।",
        "Only the doctor can say that; I will call them now.",
      ),
    },
  ],
  personas: [
    persona(
      "p-rebello",
      "Ms. Rebello",
      "easy",
      "en",
      "female",
      { hi: "पिता के लिए परेशान बेटी, सिर्फ़ अंग्रेज़ी", hinglish: "Pita ke liye pareshaan beti, sirf English", en: "Daughter worried about her father, English only" },
      { roman: "Excuse me, my father is really unwell. Can the doctor please see him first?", deva: null },
    ),
    persona(
      "p-shukla",
      "Mr. Shukla",
      "medium",
      "hi",
      "male",
      { hi: "पिता के लिए घबराए हुए बेटे", hinglish: "Pita ke liye ghabraaye hue bete", en: "Son who is anxious about his father" },
      {
        roman: "Bhaiya, mere pitaji ki tabiyat bahut kharab hai. Unhe pehle dikha dijiye, please.",
        deva: "भैया, मेरे पिताजी की तबीयत बहुत ख़राब है। उन्हें पहले दिखा दीजिए, प्लीज़।",
      },
    ),
    persona(
      "p-ahuja",
      "Mr. Ahuja",
      "hard",
      "hinglish",
      "male",
      { hi: "घबराए और ग़ुस्से में बेटे", hinglish: "Ghabraaye aur gusse mein bete", en: "Anxious and angry son" },
      {
        roman: "Mere papa ki halat dekho! Line-wine nahi, abhi doctor ko dikhao.",
        deva: "मेरे पापा की हालत देखो! लाइन-वाइन नहीं, अभी डॉक्टर को दिखाओ।",
      },
    ),
  ],
};

export const clinicPack: Situation[] = [
  longWait,
  outOfStock,
  prescriptionMissing,
  billInsurance,
  reportNotReady,
  urgentSkipQueue,
];
