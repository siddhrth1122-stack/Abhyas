import type { Action, Difficulty, Lang, Line, Persona, Situation, Text3 } from "../types";
import {
  adjustKarLijiyeKeywords,
  apologiseKeywords,
  bankSePoochiyeKeywords,
  billCheckRegisterKeywords,
  billRemoveChargeKeywords,
  denaPadegaKeywords,
  galtiNahiKeywords,
  kahinAurKeywords,
  kuchNahiKarSakteKeywords,
  lateAskBookingIdKeywords,
  lateAskIdKeywords,
  lateOfferRoomTonightKeywords,
  noiseCallBackKeywords,
  noiseOfferRoomChangeKeywords,
  noiseTalkToRoomKeywords,
  refundShareReferenceKeywords,
  refundTimelineKeywords,
  roomCheckBookingKeywords,
  roomGiveWaitTimeKeywords,
  roomOfferBookedRoomKeywords,
  walkinCallAheadKeywords,
  walkinOfferTomorrowKeywords,
  walkinSuggestNearbyKeywords,
} from "./keywords";

// The six additional seed situations, exactly as in spec-clarifications 11.3 (PM-66).
// Personas are LLM-driven with script null (11.4, PM-67).

const CREATED_AT = "2026-11-29T00:00:00.000Z";

// Seed action `apologise` (4.9): only suggestedLine differs per situation (11.3).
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

// Persona rules of 11.3: pushbacks and interruptAfterSec by difficulty (2.5), voice from the 4.2 "generated persona" rows.
function persona(
  id: string,
  name: string,
  difficulty: Difficulty,
  language: Lang,
  gender: "male" | "female",
  description: { hi: string; hinglish: string; en: string },
  opening: Line,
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
    voice: {
      pitch: gender === "male" ? 0.75 : 1.3,
      rate: gender === "male" ? 1.05 : 0.95,
      prefer: englishOnly ? "en-GB" : "hi-IN",
    },
    opening,
    script: null,
  };
}

const noiseComplaint: Situation = {
  id: "sit-noise-complaint",
  source: "seed",
  title: {
    hi: "रात में शोर की शिकायत",
    hinglish: "Raat mein noise complaint",
    hinglishDeva: "रात में नॉइज़ कंप्लेंट",
    en: "Noise complaint at night",
  },
  facts: [
    {
      hi: "रात के 11 बजे हैं। कमरा 204 में पार्टी का शोर है।",
      hinglish: "Raat ke 11 baje hain. Room 204 mein party ka shor hai.",
      hinglishDeva: "रात के ग्यारह बजे हैं। रूम दो सौ चार में पार्टी का शोर है।",
      en: "It is 11 pm. There is a loud party in room 204.",
    },
    {
      hi: "मेहमान कमरा 203 में हैं और सोना चाहते हैं।",
      hinglish: "Guest room 203 mein hain aur sona chahte hain.",
      hinglishDeva: "गेस्ट रूम दो सौ तीन में हैं और सोना चाहते हैं।",
      en: "The guest is in room 203 and wants to sleep.",
    },
    {
      hi: "कमरा 108 खाली है और शांत है।",
      hinglish: "Room 108 khaali hai aur shaant hai.",
      hinglishDeva: "रूम एक सौ आठ खाली है और शांत है।",
      en: "Room 108 is free and quiet.",
    },
  ],
  briefing: {
    hi: "मेहमान बगल के कमरे के शोर से परेशान हैं। कमरा 108 खाली है। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Guest bagal ke room ke shor se pareshaan hain. Room 108 khaali hai. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "गेस्ट बगल के रूम के शोर से परेशान हैं। रूम एक सौ आठ खाली है। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The guest is upset about noise from the next room. Room 108 is free. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, शोर से आपको परेशानी हुई।",
      hinglish: "Sorry sir, shor se aapko pareshaani hui.",
      hinglishDeva: "सॉरी सर, शोर से आपको परेशानी हुई।",
      en: "I am sorry the noise has disturbed you.",
    }),
    {
      id: "talk_to_room",
      label: { hi: "शोर वाले कमरे से बात करना", hinglish: "Shor wale room se baat karna", hinglishDeva: "शोर वाले रूम से बात करना", en: "Speak to the noisy room" },
      keywords: noiseTalkToRoomKeywords,
      praise: {
        hi: "शोर वाले कमरे से बात करना अच्छा था",
        hinglish: "Shor wale room se baat karna achha tha",
        hinglishDeva: "शोर वाले रूम से बात करना अच्छा था",
        en: "Speaking to the noisy room was good",
      },
      miss: {
        hi: "शोर वाले कमरे से बात करने को नहीं कहा",
        hinglish: "shor wale room se baat karne ko nahi kaha",
        hinglishDeva: "शोर वाले रूम से बात करने को नहीं कहा",
        en: "you did not offer to speak to the noisy room",
      },
      suggestedLine: {
        hi: "मैं अभी कमरा 204 में जाकर शोर बंद करवाता हूँ।",
        hinglish: "Sir, main abhi room 204 mein jaakar shor band karwata hoon.",
        hinglishDeva: "सर, मैं अभी रूम दो सौ चार में जाकर शोर बंद करवाता हूँ।",
        en: "I will go to room 204 right now and ask them to keep it down.",
      },
    },
    {
      id: "offer_room_change",
      label: { hi: "दूसरा कमरा देना", hinglish: "Doosra room offer karna", hinglishDeva: "दूसरा रूम ऑफ़र करना", en: "Offer another room" },
      keywords: noiseOfferRoomChangeKeywords,
      praise: {
        hi: "दूसरा कमरा देना अच्छा था",
        hinglish: "Doosra room offer karna achha tha",
        hinglishDeva: "दूसरा रूम ऑफ़र करना अच्छा था",
        en: "Offering another room was good",
      },
      miss: { hi: "दूसरा कमरा नहीं दिया", hinglish: "doosra room offer nahi kiya", hinglishDeva: "दूसरा रूम ऑफ़र नहीं किया", en: "you did not offer another room" },
      suggestedLine: {
        hi: "चाहें तो आपको कमरा 108 में भेज देते हैं, वहाँ शांति है।",
        hinglish: "Sir, chahein toh aapko room 108 mein shift kar dete hain, wahan shaanti hai.",
        hinglishDeva: "सर, चाहें तो आपको रूम एक सौ आठ में शिफ़्ट कर देते हैं, वहाँ शांति है।",
        en: "If you like, we can move you to room 108, which is quiet.",
      },
    },
    {
      id: "call_back",
      label: { hi: "वापस फ़ोन का समय बताना", hinglish: "Call back ka time batana", hinglishDeva: "कॉल बैक का टाइम बताना", en: "Give a call-back time" },
      keywords: noiseCallBackKeywords,
      praise: {
        hi: "वापस फ़ोन का समय अच्छे से बताया",
        hinglish: "Call back ka time achha bataya",
        hinglishDeva: "कॉल बैक का टाइम अच्छा बताया",
        en: "Giving a call-back time was good",
      },
      miss: {
        hi: "वापस फ़ोन का समय नहीं बताया",
        hinglish: "call back ka time nahi bataya",
        hinglishDeva: "कॉल बैक का टाइम नहीं बताया",
        en: "you did not say when you would call back",
      },
      suggestedLine: {
        hi: "मैं 10 मिनट में आपको फ़ोन करके बताता हूँ।",
        hinglish: "Sir, main 10 minute mein aapko call karke batata hoon.",
        hinglishDeva: "सर, मैं दस मिनट में आपको कॉल करके बताता हूँ।",
        en: "I will call you back in 10 minutes.",
      },
    },
  ],
  banned: [
    {
      id: "adjust_kar_lijiye",
      phrase: { roman: "adjust kar lijiye", deva: "एडजस्ट कर लीजिए" },
      keywords: adjustKarLijiyeKeywords,
      miss: {
        hi: "'एडजस्ट कर लीजिए' बोला, इससे मेहमान और नाराज़ होते हैं",
        hinglish: "'adjust kar lijiye' bola, isse guest aur naraz hota hai",
        hinglishDeva: "'एडजस्ट कर लीजिए' बोला, इससे गेस्ट और नाराज़ होता है",
        en: "you asked the guest to 'adjust', which makes guests angrier",
      },
      suggestedLine: {
        hi: "आप परेशान न हों, मैं अभी कुछ करता हूँ।",
        hinglish: "Sir, aap pareshaan na hon, main abhi kuch karta hoon.",
        hinglishDeva: "सर, आप परेशान न हों, मैं अभी कुछ करता हूँ।",
        en: "Please do not worry, I will sort this out right now.",
      },
    },
  ],
  personas: [
    persona(
      "p-nair", "Ms. Nair", "easy", "en", "female",
      { hi: "कोच्चि से इंजीनियर, सिर्फ़ अंग्रेज़ी", hinglish: "Kochi se engineer, sirf English", en: "Engineer from Kochi, English only" },
      { roman: "Hi, this is room 203. There is a loud party next door and I can't sleep. Please do something.", deva: null },
    ),
    persona(
      "p-verma", "Mr. Verma", "medium", "hi", "male",
      { hi: "नींद के लिए परेशान बुज़ुर्ग", hinglish: "Neend ke liye pareshaan buzurg", en: "Elderly guest who cannot sleep" },
      {
        roman: "Hello, main kamra 203 se Verma bol raha hoon. Bagal mein bahut shor hai, neend nahi aa rahi.",
        deva: "हैलो, मैं कमरा दो सौ तीन से वर्मा बोल रहा हूँ। बगल में बहुत शोर है, नींद नहीं आ रही।",
      },
    ),
    persona(
      "p-rohit", "Rohit", "hard", "hinglish", "male",
      { hi: "सुबह की फ़्लाइट, बहुत चिढ़े हुए", hinglish: "Subah ki flight, bahut chidhe hue", en: "Early flight tomorrow, very irritated" },
      {
        roman: "Room 203 se Rohit. Bagal mein party chal rahi hai, subah 6 baje ki flight hai. Abhi band karwao.",
        deva: "रूम दो सौ तीन से रोहित। बगल में पार्टी चल रही है, सुबह छह बजे की फ़्लाइट है। अभी बंद करवाओ।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

const roomNotAsBooked: Situation = {
  id: "sit-room-not-as-booked",
  source: "seed",
  title: {
    hi: "बुक किया कमरा नहीं मिला",
    hinglish: "Booking wala room nahi mila",
    hinglishDeva: "बुकिंग वाला रूम नहीं मिला",
    en: "Room not as booked",
  },
  facts: [
    {
      hi: "मेहमान ने एसी डीलक्स कमरा बुक किया था, पर उन्हें नॉन-एसी कमरा मिला।",
      hinglish: "Guest ne AC deluxe room book kiya tha, par non-AC room mila.",
      hinglishDeva: "गेस्ट ने एसी डीलक्स रूम बुक किया था, पर नॉन एसी रूम मिला।",
      en: "The guest booked an AC deluxe room but was given a non-AC room.",
    },
    {
      hi: "एसी डीलक्स कमरा 305 आधे घंटे में तैयार होगा।",
      hinglish: "AC deluxe room 305 aadhe ghante mein ready hoga.",
      hinglishDeva: "एसी डीलक्स रूम तीन सौ पाँच आधे घंटे में रेडी होगा।",
      en: "AC deluxe room 305 will be ready in 30 minutes.",
    },
  ],
  briefing: {
    hi: "मेहमान को बुक किया एसी कमरा नहीं मिला। कमरा 305 आधे घंटे में तैयार होगा। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Guest ko booking wala AC room nahi mila. Room 305 aadhe ghante mein ready hoga. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "गेस्ट को बुकिंग वाला एसी रूम नहीं मिला। रूम तीन सौ पाँच आधे घंटे में रेडी होगा। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The guest did not get the AC room they booked. Room 305 will be ready in 30 minutes. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, आपको गलत कमरा दे दिया गया।",
      hinglish: "Sorry sir, aapko galat room de diya gaya.",
      hinglishDeva: "सॉरी सर, आपको गलत रूम दे दिया गया।",
      en: "I am sorry, you were given the wrong room.",
    }),
    {
      id: "check_booking",
      label: { hi: "बुकिंग जाँचना", hinglish: "Booking check karna", hinglishDeva: "बुकिंग चेक करना", en: "Check the booking" },
      keywords: roomCheckBookingKeywords,
      praise: {
        hi: "बुकिंग जाँचना अच्छा था",
        hinglish: "Booking check karna achha tha",
        hinglishDeva: "बुकिंग चेक करना अच्छा था",
        en: "Checking the booking was good",
      },
      miss: { hi: "बुकिंग नहीं जाँची", hinglish: "booking check nahi ki", hinglishDeva: "बुकिंग चेक नहीं की", en: "you did not check the booking" },
      suggestedLine: {
        hi: "मैं अभी आपकी बुकिंग जाँच लेता हूँ।",
        hinglish: "Sir, main abhi aapki booking check kar leta hoon.",
        hinglishDeva: "सर, मैं अभी आपकी बुकिंग चेक कर लेता हूँ।",
        en: "Let me check your booking right now.",
      },
    },
    {
      id: "offer_booked_room",
      label: { hi: "बुक किया कमरा देना", hinglish: "Booking wala room dena", hinglishDeva: "बुकिंग वाला रूम देना", en: "Give the booked room" },
      keywords: roomOfferBookedRoomKeywords,
      praise: {
        hi: "बुक किया कमरा देना अच्छा था",
        hinglish: "Booking wala room dena achha tha",
        hinglishDeva: "बुकिंग वाला रूम देना अच्छा था",
        en: "Offering the booked room was good",
      },
      miss: {
        hi: "बुक किया कमरा नहीं दिया",
        hinglish: "booking wala room offer nahi kiya",
        hinglishDeva: "बुकिंग वाला रूम ऑफ़र नहीं किया",
        en: "you did not offer the room that was booked",
      },
      suggestedLine: {
        hi: "आपका एसी डीलक्स कमरा 305 तैयार किया जा रहा है।",
        hinglish: "Sir, aapka AC deluxe room 305 ready kiya ja raha hai.",
        hinglishDeva: "सर, आपका एसी डीलक्स रूम तीन सौ पाँच रेडी किया जा रहा है।",
        en: "Your AC deluxe room, 305, is being made ready for you.",
      },
    },
    {
      id: "give_wait_time",
      label: { hi: "इंतज़ार का समय बताना", hinglish: "Wait ka time batana", hinglishDeva: "वेट का टाइम बताना", en: "Give the waiting time" },
      keywords: roomGiveWaitTimeKeywords,
      praise: {
        hi: "इंतज़ार का समय अच्छे से बताया",
        hinglish: "Wait ka time achha bataya",
        hinglishDeva: "वेट का टाइम अच्छा बताया",
        en: "You gave the waiting time clearly",
      },
      miss: {
        hi: "इंतज़ार का समय नहीं बताया",
        hinglish: "wait ka time nahi bataya",
        hinglishDeva: "वेट का टाइम नहीं बताया",
        en: "you did not say how long the wait is",
      },
      suggestedLine: {
        hi: "कमरा आधे घंटे में तैयार हो जाएगा।",
        hinglish: "Sir, room aadhe ghante mein ready ho jayega.",
        hinglishDeva: "सर, रूम आधे घंटे में रेडी हो जाएगा।",
        en: "The room will be ready in 30 minutes.",
      },
    },
  ],
  banned: [
    {
      id: "galti_nahi",
      phrase: { roman: "hamari galti nahi", deva: "हमारी गलती नहीं" },
      keywords: galtiNahiKeywords,
      miss: {
        hi: "'हमारी गलती नहीं' बोला, इससे मेहमान और नाराज़ होते हैं",
        hinglish: "'hamari galti nahi' bola, isse guest aur naraz hota hai",
        hinglishDeva: "'हमारी गलती नहीं' बोला, इससे गेस्ट और नाराज़ होता है",
        en: "you said 'not our fault', which makes guests angrier",
      },
      suggestedLine: {
        hi: "जो भी हुआ, मैं अभी ठीक करता हूँ।",
        hinglish: "Sir, jo bhi hua, main abhi theek karta hoon.",
        hinglishDeva: "सर, जो भी हुआ, मैं अभी ठीक करता हूँ।",
        en: "Whatever happened, I will put it right now.",
      },
    },
  ],
  personas: [
    persona(
      "p-david", "David", "easy", "en", "male",
      { hi: "ऑस्ट्रेलिया से पर्यटक, सिर्फ़ अंग्रेज़ी", hinglish: "Australia se tourist, sirf English", en: "Tourist from Australia, English only" },
      { roman: "Hi, I'm David. I booked an AC deluxe room, but this room has no AC. Can you help?", deva: null },
    ),
    persona(
      "p-joshi", "Mrs. Joshi", "medium", "hi", "female",
      { hi: "पूरे पैसे दिए, ठगा हुआ महसूस", hinglish: "Poore paise diye, thaga hua mehsoos", en: "Paid in full, feels cheated" },
      {
        roman: "Namaste, main Joshi. Humne AC deluxe kamra book kiya tha, yeh toh non-AC hai. Yeh kya hai?",
        deva: "नमस्ते, मैं जोशी। हमने एसी डीलक्स कमरा बुक किया था, ये तो नॉन एसी है। ये क्या है?",
      },
    ),
    persona(
      "p-malhotra", "Mr. Malhotra", "hard", "hinglish", "male",
      {
        hi: "ऑनलाइन बुकिंग, गुस्से में, रिव्यू की धमकी",
        hinglish: "Online booking, gusse mein, review ki dhamki",
        en: "Booked online, angry, threatens a bad review",
      },
      {
        roman: "Main Malhotra. Online AC deluxe book kiya tha, aapne non-AC room de diya. Yeh dhokha hai.",
        deva: "मैं मल्होत्रा। ऑनलाइन एसी डीलक्स बुक किया था, आपने नॉन एसी रूम दे दिया। ये धोखा है।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

const billingDispute: Situation = {
  id: "sit-billing-dispute",
  source: "seed",
  title: {
    hi: "बिल में ज़्यादा चार्ज",
    hinglish: "Bill mein extra charge",
    hinglishDeva: "बिल में एक्स्ट्रा चार्ज",
    en: "Extra charges on the bill",
  },
  facts: [
    {
      hi: "चेकआउट के बिल में 2 नाश्ते के 400 रुपये जुड़े हैं।",
      hinglish: "Checkout bill mein 2 breakfast ke 400 rupaye jude hain.",
      hinglishDeva: "चेकआउट बिल में दो ब्रेकफ़ास्ट के चार सौ रुपये जुड़े हैं।",
      en: "The checkout bill has 400 rupees for 2 breakfasts.",
    },
    {
      hi: "मेहमान कहते हैं कि उन्होंने नाश्ता नहीं किया।",
      hinglish: "Guest kehte hain ki unhone breakfast nahi kiya.",
      hinglishDeva: "गेस्ट कहते हैं कि उन्होंने ब्रेकफ़ास्ट नहीं किया।",
      en: "The guest says they did not have breakfast.",
    },
    {
      hi: "रेस्टोरेंट के रजिस्टर से जाँच हो सकती है।",
      hinglish: "Restaurant register se check ho sakta hai.",
      hinglishDeva: "रेस्टोरेंट रजिस्टर से चेक हो सकता है।",
      en: "The restaurant register can be checked.",
    },
  ],
  briefing: {
    hi: "मेहमान बिल में नाश्ते के 400 रुपये से नाराज़ हैं। रेस्टोरेंट के रजिस्टर से जाँच हो सकती है। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Guest bill mein breakfast ke 400 rupaye se naraz hain. Restaurant register se check ho sakta hai. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "गेस्ट बिल में ब्रेकफ़ास्ट के चार सौ रुपये से नाराज़ हैं। रेस्टोरेंट रजिस्टर से चेक हो सकता है। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The guest is unhappy about 400 rupees for breakfast on the bill. The restaurant register can be checked. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, आपको परेशानी हुई।",
      hinglish: "Sorry sir, aapko pareshaani hui.",
      hinglishDeva: "सॉरी सर, आपको परेशानी हुई।",
      en: "I am sorry for the trouble.",
    }),
    {
      id: "check_register",
      label: { hi: "रजिस्टर जाँचना", hinglish: "Register check karna", hinglishDeva: "रजिस्टर चेक करना", en: "Check the register" },
      keywords: billCheckRegisterKeywords,
      praise: {
        hi: "रजिस्टर जाँचना अच्छा था",
        hinglish: "Register check karna achha tha",
        hinglishDeva: "रजिस्टर चेक करना अच्छा था",
        en: "Checking the register was good",
      },
      miss: { hi: "रजिस्टर नहीं जाँचा", hinglish: "register check nahi kiya", hinglishDeva: "रजिस्टर चेक नहीं किया", en: "you did not offer to check the register" },
      suggestedLine: {
        hi: "मैं अभी रेस्टोरेंट का रजिस्टर देख लेता हूँ।",
        hinglish: "Sir, main abhi restaurant register check karta hoon.",
        hinglishDeva: "सर, मैं अभी रेस्टोरेंट रजिस्टर चेक करता हूँ।",
        en: "Let me check the restaurant register right now.",
      },
    },
    {
      id: "remove_charge",
      label: { hi: "गलत चार्ज हटाना", hinglish: "Galat charge hatana", hinglishDeva: "गलत चार्ज हटाना", en: "Remove a wrong charge" },
      keywords: billRemoveChargeKeywords,
      praise: {
        hi: "गलत चार्ज हटाने की बात अच्छी थी",
        hinglish: "Galat charge hatane ki baat achhi thi",
        hinglishDeva: "गलत चार्ज हटाने की बात अच्छी थी",
        en: "Offering to remove a wrong charge was good",
      },
      miss: {
        hi: "गलत चार्ज हटाने को नहीं कहा",
        hinglish: "galat charge hatane ko nahi kaha",
        hinglishDeva: "गलत चार्ज हटाने को नहीं कहा",
        en: "you did not offer to remove a wrong charge",
      },
      suggestedLine: {
        hi: "अगर नाश्ता नहीं हुआ, तो 400 रुपये बिल से हटा दूँगा।",
        hinglish: "Sir, agar breakfast nahi hua, toh 400 rupaye bill se hata dunga.",
        hinglishDeva: "सर, अगर ब्रेकफ़ास्ट नहीं हुआ, तो चार सौ रुपये बिल से हटा दूँगा।",
        en: "If you did not have breakfast, I will remove the 400 rupees from the bill.",
      },
    },
  ],
  banned: [
    {
      id: "dena_padega",
      phrase: { roman: "dena padega", deva: "देना पड़ेगा" },
      keywords: denaPadegaKeywords,
      miss: {
        hi: "'देना पड़ेगा' बोला, इससे मेहमान और नाराज़ होते हैं",
        hinglish: "'dena padega' bola, isse guest aur naraz hota hai",
        hinglishDeva: "'देना पड़ेगा' बोला, इससे गेस्ट और नाराज़ होता है",
        en: "you said 'you have to pay', which makes guests angrier",
      },
      suggestedLine: {
        hi: "पहले मैं जाँच लेता हूँ, फिर बिल ठीक करते हैं।",
        hinglish: "Sir, pehle main check kar leta hoon, phir bill theek karte hain.",
        hinglishDeva: "सर, पहले मैं चेक कर लेता हूँ, फिर बिल ठीक करते हैं।",
        en: "Let me check first, then we will correct the bill.",
      },
    },
  ],
  personas: [
    persona(
      "p-rao", "Mr. Rao", "easy", "en", "male",
      {
        hi: "हैदराबाद से बिज़नेस मेहमान, सिर्फ़ अंग्रेज़ी",
        hinglish: "Hyderabad se business guest, sirf English",
        en: "Business guest from Hyderabad, English only",
      },
      { roman: "Good morning. I'm checking out, but there's a 400 rupee breakfast charge. We never had breakfast.", deva: null },
    ),
    persona(
      "p-agarwal", "Mrs. Agarwal", "medium", "hi", "female",
      { hi: "हर पैसे का हिसाब रखने वाली", hinglish: "Har paise ka hisaab rakhne wali", en: "Careful with money, checks every line" },
      {
        roman: "Bhaiya, is bill mein 400 rupaye breakfast ke kyon hain? Humne toh nashta kiya hi nahi.",
        deva: "भैया, इस बिल में चार सौ रुपये ब्रेकफ़ास्ट के क्यों हैं? हमने तो नाश्ता किया ही नहीं।",
      },
    ),
    persona(
      "p-chauhan", "Mr. Chauhan", "hard", "hinglish", "male",
      { hi: "ट्रेन पकड़नी है, बिल पर शक", hinglish: "Train pakadni hai, bill par shak", en: "Rushing for a train, suspicious of the bill" },
      {
        roman: "Yeh 400 rupaye kis cheez ke? Breakfast humne kiya hi nahi. Meri train hai, jaldi bill theek karo.",
        deva: "ये चार सौ रुपये किस चीज़ के? ब्रेकफ़ास्ट हमने किया ही नहीं। मेरी ट्रेन है, जल्दी बिल ठीक करो।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

const lateNoBooking: Situation = {
  id: "sit-late-no-booking",
  source: "seed",
  title: {
    hi: "देर रात पहुँचे, बुकिंग नहीं मिली",
    hinglish: "Late night arrival, booking nahi mili",
    hinglishDeva: "लेट नाइट अराइवल, बुकिंग नहीं मिली",
    en: "Late arrival, booking not found",
  },
  facts: [
    {
      hi: "रात के साढ़े 11 बजे हैं। मेहमान कहते हैं कि उन्होंने ऑनलाइन बुकिंग की थी।",
      hinglish: "Raat ke saadhe 11 baje hain. Guest kehte hain ki unhone online booking ki thi.",
      hinglishDeva: "रात के साढ़े ग्यारह बजे हैं। गेस्ट कहते हैं कि उन्होंने ऑनलाइन बुकिंग की थी।",
      en: "It is 11:30 pm. The guest says they booked online.",
    },
    {
      hi: "होटल की लिस्ट में उनके नाम की बुकिंग नहीं है।",
      hinglish: "Hotel ki list mein unke naam ki booking nahi hai.",
      hinglishDeva: "होटल की लिस्ट में उनके नाम की बुकिंग नहीं है।",
      en: "The hotel's list has no booking in their name.",
    },
    {
      hi: "एक कमरा खाली है। चेक-इन के लिए फ़ोटो आईडी चाहिए।",
      hinglish: "Ek room khaali hai. Check-in ke liye photo ID chahiye.",
      hinglishDeva: "एक रूम खाली है। चेक-इन के लिए फ़ोटो आईडी चाहिए।",
      en: "One room is free. Check-in needs a photo ID.",
    },
  ],
  briefing: {
    hi: "मेहमान देर रात पहुँचे हैं और उनकी बुकिंग नहीं मिल रही। एक कमरा खाली है। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Guest der raat pahunche hain aur unki booking nahi mil rahi. Ek room khaali hai. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "गेस्ट देर रात पहुँचे हैं और उनकी बुकिंग नहीं मिल रही। एक रूम खाली है। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The guest has arrived late at night and their booking cannot be found. One room is free. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, आपको इंतज़ार करना पड़ रहा है।",
      hinglish: "Sorry sir, aapko wait karna pad raha hai.",
      hinglishDeva: "सॉरी सर, आपको वेट करना पड़ रहा है।",
      en: "I am sorry you have to wait.",
    }),
    {
      id: "ask_booking_id",
      label: { hi: "बुकिंग नंबर माँगना", hinglish: "Booking ID maangna", hinglishDeva: "बुकिंग आईडी माँगना", en: "Ask for the booking ID" },
      keywords: lateAskBookingIdKeywords,
      praise: {
        hi: "बुकिंग नंबर माँगना अच्छा था",
        hinglish: "Booking ID maangna achha tha",
        hinglishDeva: "बुकिंग आईडी माँगना अच्छा था",
        en: "Asking for the booking ID was good",
      },
      miss: { hi: "बुकिंग नंबर नहीं माँगा", hinglish: "booking ID nahi maangi", hinglishDeva: "बुकिंग आईडी नहीं माँगी", en: "you did not ask for the booking ID" },
      suggestedLine: {
        hi: "कृपया अपना बुकिंग नंबर या बुकिंग मैसेज दिखाइए।",
        hinglish: "Sir, apna booking ID ya confirmation message dikhaiye.",
        hinglishDeva: "सर, अपना बुकिंग आईडी या कन्फर्मेशन मैसेज दिखाइए।",
        en: "Could you show me your booking ID or confirmation message?",
      },
    },
    {
      id: "offer_room_tonight",
      label: { hi: "आज रात का कमरा देना", hinglish: "Aaj raat ka room dena", hinglishDeva: "आज रात का रूम देना", en: "Offer a room for tonight" },
      keywords: lateOfferRoomTonightKeywords,
      praise: {
        hi: "आज रात का कमरा देना अच्छा था",
        hinglish: "Aaj raat ka room dena achha tha",
        hinglishDeva: "आज रात का रूम देना अच्छा था",
        en: "Offering a room for tonight was good",
      },
      miss: {
        hi: "आज रात का कमरा नहीं दिया",
        hinglish: "aaj raat ka room offer nahi kiya",
        hinglishDeva: "आज रात का रूम ऑफ़र नहीं किया",
        en: "you did not offer the free room for tonight",
      },
      suggestedLine: {
        hi: "चिंता मत कीजिए, आज रात के लिए एक कमरा खाली है।",
        hinglish: "Sir, chinta mat kijiye, aaj raat ke liye ek room khaali hai.",
        hinglishDeva: "सर, चिंता मत कीजिए, आज रात के लिए एक रूम खाली है।",
        en: "Do not worry, one room is available for tonight.",
      },
    },
    {
      id: "ask_id",
      label: { hi: "फ़ोटो आईडी माँगना", hinglish: "Photo ID maangna", hinglishDeva: "फ़ोटो आईडी माँगना", en: "Ask for a photo ID" },
      keywords: lateAskIdKeywords,
      praise: {
        hi: "फ़ोटो आईडी माँगना अच्छा था",
        hinglish: "Photo ID maangna achha tha",
        hinglishDeva: "फ़ोटो आईडी माँगना अच्छा था",
        en: "Asking for a photo ID was good",
      },
      miss: { hi: "फ़ोटो आईडी नहीं माँगी", hinglish: "photo ID nahi maangi", hinglishDeva: "फ़ोटो आईडी नहीं माँगी", en: "you did not ask for a photo ID" },
      suggestedLine: {
        hi: "चेक-इन के लिए अपना आधार या कोई फ़ोटो आईडी दीजिए।",
        hinglish: "Sir, check-in ke liye apna Aadhaar ya koi photo ID dijiye.",
        hinglishDeva: "सर, चेक-इन के लिए अपना आधार या कोई फ़ोटो आईडी दीजिए।",
        en: "For check-in, please give me your Aadhaar or any photo ID.",
      },
    },
  ],
  banned: [
    {
      id: "kahin_aur",
      phrase: { roman: "kahin aur dekh lijiye", deva: "कहीं और देख लीजिए" },
      keywords: kahinAurKeywords,
      miss: {
        hi: "'कहीं और देख लीजिए' बोला, इससे मेहमान और नाराज़ होते हैं",
        hinglish: "'kahin aur dekh lijiye' bola, isse guest aur naraz hota hai",
        hinglishDeva: "'कहीं और देख लीजिए' बोला, इससे गेस्ट और नाराज़ होता है",
        en: "you told the guest to look somewhere else, which makes guests angrier",
      },
      suggestedLine: {
        hi: "आप बैठिए, हम आपके लिए इंतज़ाम करते हैं।",
        hinglish: "Sir, aap baithiye, hum aapke liye intezaam karte hain.",
        hinglishDeva: "सर, आप बैठिए, हम आपके लिए इंतज़ाम करते हैं।",
        en: "Please have a seat, we will sort this out for you.",
      },
    },
  ],
  personas: [
    persona(
      "p-sophie", "Sophie", "easy", "en", "female",
      { hi: "फ़्रांस से अकेली यात्री, सिर्फ़ अंग्रेज़ी", hinglish: "France se akeli traveller, sirf English", en: "Solo traveller from France, English only" },
      { roman: "Hi, I'm Sophie. I have an online booking, but you can't find it? It's so late, please help.", deva: null },
    ),
    persona(
      "p-yadav", "Mr. Yadav", "medium", "hi", "male",
      { hi: "लंबे बस सफ़र से थके हुए", hinglish: "Lambe bus safar se thake hue", en: "Tired after a long bus journey" },
      {
        roman: "Namaste, main Yadav. Maine online booking ki thi, aap keh rahe ho booking nahi hai? Itni raat ko kahan jaoon?",
        deva: "नमस्ते, मैं यादव। मैंने ऑनलाइन बुकिंग की थी, आप कह रहे हो बुकिंग नहीं है? इतनी रात को कहाँ जाऊँ?",
      },
    ),
    persona(
      "p-kapoor", "Mrs. Kapoor", "hard", "hinglish", "female",
      {
        hi: "बच्चे के साथ अकेली, परेशान और गुस्से में",
        hinglish: "Bachche ke saath akeli, pareshaan aur gusse mein",
        en: "Alone with a child, worried and angry",
      },
      {
        roman: "Main Kapoor. Raat ke saadhe gyarah baje hain, bachcha saath hai. Booking ka screenshot hai, aap kaise mana kar sakte ho?",
        deva: "मैं कपूर। रात के साढ़े ग्यारह बजे हैं, बच्चा साथ है। बुकिंग का स्क्रीनशॉट है, आप कैसे मना कर सकते हो?",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

const refundAfterCancel: Situation = {
  id: "sit-refund-after-cancel",
  source: "seed",
  title: {
    hi: "कैंसिल के बाद रिफ़ंड नहीं आया",
    hinglish: "Cancel ke baad refund nahi aaya",
    hinglishDeva: "कैंसल के बाद रिफ़ंड नहीं आया",
    en: "Refund not received after cancelling",
  },
  facts: [
    {
      hi: "मेहमान ने 5 दिन पहले बुकिंग कैंसिल की थी।",
      hinglish: "Guest ne 5 din pehle booking cancel ki thi.",
      hinglishDeva: "गेस्ट ने पाँच दिन पहले बुकिंग कैंसल की थी।",
      en: "The guest cancelled the booking 5 days ago.",
    },
    {
      hi: "होटल ने 3 दिन पहले 2000 रुपये का रिफ़ंड भेजा था।",
      hinglish: "Hotel ne 3 din pehle 2000 rupaye ka refund bheja tha.",
      hinglishDeva: "होटल ने तीन दिन पहले दो हज़ार रुपये का रिफ़ंड भेजा था।",
      en: "The hotel sent a refund of 2000 rupees 3 days ago.",
    },
    {
      hi: "बैंक में पैसे आने में 5 से 7 वर्किंग दिन लगते हैं।",
      hinglish: "Bank mein paise aane mein 5 se 7 working din lagte hain.",
      hinglishDeva: "बैंक में पैसे आने में पाँच से सात वर्किंग दिन लगते हैं।",
      en: "It takes 5 to 7 working days for the money to reach the bank.",
    },
    {
      hi: "रिफ़ंड का रेफ़रेंस नंबर सिस्टम में है।",
      hinglish: "Refund ka reference number system mein hai.",
      hinglishDeva: "रिफ़ंड का रेफ़रेंस नंबर सिस्टम में है।",
      en: "The refund reference number is in the system.",
    },
  ],
  briefing: {
    hi: "मेहमान का रिफ़ंड अभी तक नहीं आया। रिफ़ंड 3 दिन पहले भेजा गया था, बैंक में 5 से 7 वर्किंग दिन लगते हैं। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Guest ka refund abhi tak nahi aaya. Refund 3 din pehle bheja gaya tha, bank mein 5 se 7 working din lagte hain. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "गेस्ट का रिफ़ंड अभी तक नहीं आया। रिफ़ंड तीन दिन पहले भेजा गया था, बैंक में पाँच से सात वर्किंग दिन लगते हैं। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The guest has not received their refund. It was sent 3 days ago, and banks take 5 to 7 working days. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, रिफ़ंड में देर से आपको परेशानी हुई।",
      hinglish: "Sorry sir, refund mein der se aapko pareshaani hui.",
      hinglishDeva: "सॉरी सर, रिफ़ंड में देर से आपको परेशानी हुई।",
      en: "I am sorry the refund is taking so long.",
    }),
    {
      id: "refund_timeline",
      label: { hi: "रिफ़ंड का समय बताना", hinglish: "Refund ka time batana", hinglishDeva: "रिफ़ंड का टाइम बताना", en: "Give the refund timeline" },
      keywords: refundTimelineKeywords,
      praise: {
        hi: "रिफ़ंड का समय अच्छे से बताया",
        hinglish: "Refund ka time achha bataya",
        hinglishDeva: "रिफ़ंड का टाइम अच्छा बताया",
        en: "You explained the refund time clearly",
      },
      miss: {
        hi: "रिफ़ंड का समय नहीं बताया",
        hinglish: "refund ka time nahi bataya",
        hinglishDeva: "रिफ़ंड का टाइम नहीं बताया",
        en: "you did not say when the refund will arrive",
      },
      suggestedLine: {
        hi: "रिफ़ंड 3 दिन पहले भेजा गया है, बैंक में 5 से 7 वर्किंग दिन लगते हैं।",
        hinglish: "Sir, refund 3 din pehle bheja gaya hai, bank mein 5 se 7 working din lagte hain.",
        hinglishDeva: "सर, रिफ़ंड तीन दिन पहले भेजा गया है, बैंक में पाँच से सात वर्किंग दिन लगते हैं।",
        en: "Your refund was sent 3 days ago. Banks take 5 to 7 working days.",
      },
    },
    {
      id: "share_reference",
      label: { hi: "रेफ़रेंस नंबर देना", hinglish: "Reference number dena", hinglishDeva: "रेफ़रेंस नंबर देना", en: "Share the reference number" },
      keywords: refundShareReferenceKeywords,
      praise: {
        hi: "रेफ़रेंस नंबर देना अच्छा था",
        hinglish: "Reference number dena achha tha",
        hinglishDeva: "रेफ़रेंस नंबर देना अच्छा था",
        en: "Sharing the reference number was good",
      },
      miss: {
        hi: "रेफ़रेंस नंबर नहीं दिया",
        hinglish: "reference number nahi diya",
        hinglishDeva: "रेफ़रेंस नंबर नहीं दिया",
        en: "you did not offer the reference number",
      },
      suggestedLine: {
        hi: "मैं आपको रिफ़ंड का रेफ़रेंस नंबर अभी व्हाट्सऐप कर देता हूँ।",
        hinglish: "Sir, main aapko refund ka reference number abhi WhatsApp kar deta hoon.",
        hinglishDeva: "सर, मैं आपको रिफ़ंड का रेफ़रेंस नंबर अभी व्हाट्सऐप कर देता हूँ।",
        en: "I will send you the refund reference number on WhatsApp right now.",
      },
    },
  ],
  banned: [
    {
      id: "bank_se_poochiye",
      phrase: { roman: "bank se poochiye", deva: "बैंक से पूछिए" },
      keywords: bankSePoochiyeKeywords,
      miss: {
        hi: "'बैंक से पूछिए' बोला, इससे मेहमान और नाराज़ होते हैं",
        hinglish: "'bank se poochiye' bola, isse guest aur naraz hota hai",
        hinglishDeva: "'बैंक से पूछिए' बोला, इससे गेस्ट और नाराज़ होता है",
        en: "you told the guest to ask the bank, which makes guests angrier",
      },
      suggestedLine: {
        hi: "मैं खुद देखता हूँ और आपको बताता हूँ।",
        hinglish: "Sir, main khud dekhta hoon aur aapko batata hoon.",
        hinglishDeva: "सर, मैं खुद देखता हूँ और आपको बताता हूँ।",
        en: "I will look into it myself and get back to you.",
      },
    },
  ],
  personas: [
    persona(
      "p-das", "Mr. Das", "easy", "en", "male",
      { hi: "कोलकाता से प्रोफ़ेसर, सिर्फ़ अंग्रेज़ी", hinglish: "Kolkata se professor, sirf English", en: "Professor from Kolkata, English only" },
      { roman: "Hello, this is Mr. Das. I cancelled my booking five days ago, but my refund has not come yet.", deva: null },
    ),
    persona(
      "p-saxena", "Mrs. Saxena", "medium", "hi", "female",
      { hi: "पैसे जल्दी वापस चाहिए", hinglish: "Paise jaldi wapas chahiye", en: "Needs the money back soon" },
      {
        roman: "Namaste, main Saxena bol rahi hoon. Paanch din pehle booking cancel ki thi, abhi tak refund nahi aaya.",
        deva: "नमस्ते, मैं सक्सेना बोल रही हूँ। पाँच दिन पहले बुकिंग कैंसल की थी, अभी तक रिफ़ंड नहीं आया।",
      },
    ),
    persona(
      "p-bansal", "Mr. Bansal", "hard", "hinglish", "male",
      { hi: "सोचते हैं होटल ने पैसे रख लिए", hinglish: "Sochte hain hotel ne paise rakh liye", en: "Thinks the hotel kept his money" },
      {
        roman: "Main Bansal. Do hazaar ka refund kahan hai? Paanch din ho gaye, aap log paise rakh ke baithe ho.",
        deva: "मैं बंसल। दो हज़ार का रिफ़ंड कहाँ है? पाँच दिन हो गए, आप लोग पैसे रख के बैठे हो।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

const walkinFull: Situation = {
  id: "sit-walkin-full",
  source: "seed",
  title: {
    hi: "बिना बुकिंग आए, होटल फ़ुल",
    hinglish: "Walk-in guest, hotel full",
    hinglishDeva: "वॉक-इन गेस्ट, होटल फ़ुल",
    en: "Walk-in guest, hotel full",
  },
  facts: [
    {
      hi: "आज रात होटल के सारे कमरे भरे हैं।",
      hinglish: "Aaj raat hotel ke saare room full hain.",
      hinglishDeva: "आज रात होटल के सारे रूम फ़ुल हैं।",
      en: "All rooms are full tonight.",
    },
    {
      hi: "5 मिनट दूर एक गेस्टहाउस में कमरे खाली हैं।",
      hinglish: "5 minute door ek guesthouse mein room khaali hain.",
      hinglishDeva: "पाँच मिनट दूर एक गेस्टहाउस में रूम खाली हैं।",
      en: "A guesthouse 5 minutes away has free rooms.",
    },
    {
      hi: "कल के लिए होटल में कमरे खाली हैं।",
      hinglish: "Kal ke liye hotel mein room khaali hain.",
      hinglishDeva: "कल के लिए होटल में रूम खाली हैं।",
      en: "The hotel has free rooms for tomorrow.",
    },
  ],
  briefing: {
    hi: "मेहमान बिना बुकिंग आए हैं और आज होटल फ़ुल है। 5 मिनट दूर एक गेस्टहाउस में कमरे खाली हैं। तैयार हों तो 'शुरू करो' बोलिए।",
    hinglish: "Guest bina booking aaye hain aur aaj hotel full hai. 5 minute door ek guesthouse mein room khaali hain. Taiyaar ho toh 'shuru karo' boliye.",
    hinglishDeva: "गेस्ट बिना बुकिंग आए हैं और आज होटल फ़ुल है। पाँच मिनट दूर एक गेस्टहाउस में रूम खाली हैं। तैयार हो तो 'शुरू करो' बोलिए।",
    en: "The guest has walked in without a booking and the hotel is full tonight. A guesthouse 5 minutes away has free rooms. When you are ready, say 'shuru karo'.",
  },
  actions: [
    apologise({
      hi: "माफ़ कीजिए, आज रात हमारे सारे कमरे भरे हैं।",
      hinglish: "Sorry sir, aaj raat hamare saare room full hain.",
      hinglishDeva: "सॉरी सर, आज रात हमारे सारे रूम फ़ुल हैं।",
      en: "I am sorry, all our rooms are full tonight.",
    }),
    {
      id: "suggest_nearby",
      label: { hi: "पास का गेस्टहाउस बताना", hinglish: "Paas ka guesthouse batana", hinglishDeva: "पास का गेस्टहाउस बताना", en: "Suggest the nearby guesthouse" },
      keywords: walkinSuggestNearbyKeywords,
      praise: {
        hi: "पास का गेस्टहाउस बताना अच्छा था",
        hinglish: "Paas ka guesthouse batana achha tha",
        hinglishDeva: "पास का गेस्टहाउस बताना अच्छा था",
        en: "Suggesting the nearby guesthouse was good",
      },
      miss: {
        hi: "पास का गेस्टहाउस नहीं बताया",
        hinglish: "paas ka guesthouse nahi bataya",
        hinglishDeva: "पास का गेस्टहाउस नहीं बताया",
        en: "you did not suggest the nearby guesthouse",
      },
      suggestedLine: {
        hi: "5 मिनट दूर एक अच्छा गेस्टहाउस है, वहाँ कमरे खाली हैं।",
        hinglish: "Sir, 5 minute door ek achha guesthouse hai, wahan room khaali hain.",
        hinglishDeva: "सर, पाँच मिनट दूर एक अच्छा गेस्टहाउस है, वहाँ रूम खाली हैं।",
        en: "There is a good guesthouse 5 minutes away with free rooms.",
      },
    },
    {
      id: "call_ahead",
      label: { hi: "गेस्टहाउस को फ़ोन करना", hinglish: "Guesthouse ko call karna", hinglishDeva: "गेस्टहाउस को कॉल करना", en: "Call the guesthouse for them" },
      keywords: walkinCallAheadKeywords,
      praise: {
        hi: "गेस्टहाउस को फ़ोन करने की बात अच्छी थी",
        hinglish: "Guesthouse ko call karne ki baat achhi thi",
        hinglishDeva: "गेस्टहाउस को कॉल करने की बात अच्छी थी",
        en: "Offering to call the guesthouse was good",
      },
      miss: {
        hi: "गेस्टहाउस को फ़ोन करने को नहीं कहा",
        hinglish: "guesthouse ko call karne ko nahi kaha",
        hinglishDeva: "गेस्टहाउस को कॉल करने को नहीं कहा",
        en: "you did not offer to call the guesthouse",
      },
      suggestedLine: {
        hi: "मैं अभी उन्हें फ़ोन करके आपका कमरा पक्का करता हूँ।",
        hinglish: "Sir, main abhi unhe call karke aapka room confirm karta hoon.",
        hinglishDeva: "सर, मैं अभी उन्हें कॉल करके आपका रूम कन्फर्म करता हूँ।",
        en: "I will call them now and confirm a room for you.",
      },
    },
    {
      id: "offer_tomorrow",
      label: { hi: "कल का कमरा देना", hinglish: "Kal ka room offer karna", hinglishDeva: "कल का रूम ऑफ़र करना", en: "Offer a room for tomorrow" },
      keywords: walkinOfferTomorrowKeywords,
      praise: {
        hi: "कल का कमरा देना अच्छा था",
        hinglish: "Kal ka room offer karna achha tha",
        hinglishDeva: "कल का रूम ऑफ़र करना अच्छा था",
        en: "Offering a room for tomorrow was good",
      },
      miss: { hi: "कल का कमरा नहीं दिया", hinglish: "kal ka room offer nahi kiya", hinglishDeva: "कल का रूम ऑफ़र नहीं किया", en: "you did not offer a room for tomorrow" },
      suggestedLine: {
        hi: "कल के लिए हमारे पास कमरा है, अभी बुक कर दूँ?",
        hinglish: "Sir, kal ke liye hamare paas room hai, abhi book kar doon?",
        hinglishDeva: "सर, कल के लिए हमारे पास रूम है, अभी बुक कर दूँ?",
        en: "We have a room for tomorrow. Shall I book it for you now?",
      },
    },
  ],
  banned: [
    {
      id: "kuch_nahi_kar_sakte",
      phrase: { roman: "kuch nahi kar sakte", deva: "कुछ नहीं कर सकते" },
      keywords: kuchNahiKarSakteKeywords,
      miss: {
        hi: "'कुछ नहीं कर सकते' बोला, इससे मेहमान और नाराज़ होते हैं",
        hinglish: "'kuch nahi kar sakte' bola, isse guest aur naraz hota hai",
        hinglishDeva: "'कुछ नहीं कर सकते' बोला, इससे गेस्ट और नाराज़ होता है",
        en: "you said 'nothing we can do', which makes guests angrier",
      },
      suggestedLine: {
        hi: "आज कमरा नहीं है, पर मैं आपकी मदद करता हूँ।",
        hinglish: "Sir, aaj room nahi hai, par main aapki madad karta hoon.",
        hinglishDeva: "सर, आज रूम नहीं है, पर मैं आपकी मदद करता हूँ।",
        en: "We are full tonight, but let me help you find a room.",
      },
    },
  ],
  personas: [
    persona(
      "p-fernandes", "Mr. Fernandes", "easy", "en", "male",
      { hi: "गोवा से सेल्समैन, सिर्फ़ अंग्रेज़ी", hinglish: "Goa se salesman, sirf English", en: "Salesman from Goa, English only" },
      { roman: "Hello, I'm Mr. Fernandes. I don't have a booking. Do you have a room for tonight?", deva: null },
    ),
    persona(
      "p-mishra", "Mrs. Mishra", "medium", "hi", "female",
      { hi: "मंदिर दर्शन के लिए आईं, थकी हुई", hinglish: "Mandir darshan ke liye aayi, thaki hui", en: "Here for a temple visit, tired" },
      {
        roman: "Namaste, main Mishra. Mandir darshan ke liye aaye hain, booking nahi ki. Ek kamra mil jayega?",
        deva: "नमस्ते, मैं मिश्रा। मंदिर दर्शन के लिए आए हैं, बुकिंग नहीं की। एक कमरा मिल जाएगा?",
      },
    ),
    persona(
      "p-vikram", "Vikram", "hard", "hinglish", "male",
      { hi: "शादी में आए, देर से, ज़िद्दी", hinglish: "Shaadi mein aaye, der se, ziddi", en: "Wedding guest, late and pushy" },
      {
        roman: "Main Vikram, shaadi mein aaya hoon. Koi bhi room chalega, extra paise de dunga. Bas room do.",
        deva: "मैं विक्रम, शादी में आया हूँ। कोई भी रूम चलेगा, एक्स्ट्रा पैसे दे दूँगा। बस रूम दो।",
      },
    ),
  ],
  createdAt: CREATED_AT,
};

export const extraSituations: Situation[] = [
  noiseComplaint,
  roomNotAsBooked,
  billingDispute,
  lateNoBooking,
  refundAfterCancel,
  walkinFull,
];
