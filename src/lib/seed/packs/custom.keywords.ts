import type { KeywordSet } from "../../types";

// Keyword lists for the Custom starter pack (spec 5.1), following spec R1 4.8 and 4.9 and spec-clarifications 11.3:
// lower case, whole normalised tokens, a nukta variant listed once. The apologise action reuses `apologiseKeywords`.

// sit-angry-customer
export const angryGiveTimeKeywords: KeywordSet = {
  roman: [
    "11 baje", "gyarah baje", "kal subah", "kal 11", "kal gyarah", "11 am", "11 a m", "eleven am", "eleven a m",
    "11 o clock", "eleven o clock", "tomorrow morning", "by tomorrow", "kal tak",
  ],
  deva: ["11 बजे", "ग्यारह बजे", "कल सुबह", "कल 11", "कल ग्यारह", "कल तक", "11 एएम"],
};

export const angryCallWhenReadyKeywords: KeywordSet = {
  roman: [
    "phone karke", "phone karunga", "phone karungi", "phone kar dunga", "phone kar dungi", "call karke", "call karunga",
    "call karungi", "call kar dunga", "call kar dungi", "call you", "phone you", "ring you", "let you know",
    "aapka number", "your number",
  ],
  deva: [
    "फोन करके", "फोन करूंगा", "फोन करूंगी", "फोन कर दूंगा", "फोन कर दूंगी", "कॉल करके", "कॉल करूंगा", "कॉल करूंगी",
    "कॉल कर दूंगा", "कॉल कर दूंगी", "आपका नंबर", "नंबर दीजिए",
  ],
};

export const angryShaantKeywords: KeywordSet = {
  roman: [
    "shaant ho jaiye", "shant ho jaiye", "shaant ho jao", "shant ho jao", "shaant rahiye", "shant rahiye", "calm down",
    "relax kijiye", "relax karo",
  ],
  deva: ["शांत हो जाइए", "शान्त हो जाइए", "शांत हो जाओ", "शांत रहिए", "काम डाउन", "रिलैक्स कीजिए", "रिलैक्स करो"],
};

// sit-refund
export const refundCheckBillKeywords: KeywordSet = {
  roman: [
    "bill dikha", "bill dikhaiye", "bill dikhayiye", "bill dekh", "bill dekhta", "bill dekhti", "bill check", "receipt",
    "bill dijiye", "see the bill", "see your bill", "check the bill", "check your bill", "show me the bill",
  ],
  deva: ["बिल दिखा", "बिल दिखाइए", "बिल देख", "बिल देखता", "बिल देखती", "बिल चेक", "रसीद", "बिल दीजिए"],
};

export const refundTimelineKeywords: KeywordSet = {
  roman: [
    "3 din", "teen din", "3 working", "teen working", "3 days", "three days", "three working", "working days",
    "account mein", "khate mein", "your account",
  ],
  deva: ["3 दिन", "तीन दिन", "3 वर्किंग", "तीन वर्किंग", "वर्किंग दिन", "3 कामकाजी", "तीन कामकाजी", "कामकाजी दिन", "अकाउंट में", "खाते में"],
};

export const refundNahiKeywords: KeywordSet = {
  roman: [
    "refund nahi hota", "refund nahi hoga", "refund nahin hota", "refund nahin hoga", "refund nahi milta",
    "refund nahi milega", "paise wapas nahi", "no refund", "no refunds", "cannot refund", "can t refund",
  ],
  deva: ["रिफंड नहीं होता", "रिफंड नहीं होगा", "रिफंड नहीं मिलता", "रिफंड नहीं मिलेगा", "पैसे वापस नहीं"],
};

// sit-long-wait
export const waitTimeKeywords: KeywordSet = {
  roman: [
    "10 minute", "10 minutes", "das minute", "dus minute", "ten minute", "ten minutes", "10 min", "agla number",
    "next number", "next in line", "you are next", "aap agle",
  ],
  deva: ["10 मिनट", "दस मिनट", "अगला नंबर", "आप अगले", "नेक्स्ट नंबर"],
};

export const waitSeatWaterKeywords: KeywordSet = {
  roman: ["baithiye", "baith jaiye", "paani", "pani", "water", "seat", "sit down", "please sit", "take a seat", "chair", "kursi"],
  deva: ["बैठिए", "बैठ जाइए", "पानी", "कुर्सी", "सीट"],
};

export const waitThodaKeywords: KeywordSet = {
  roman: ["thoda wait", "thoda aur wait", "thodi der", "thoda ruko", "thoda rukiye", "wait a bit", "wait a little", "just wait"],
  deva: ["थोड़ा वेट", "थोड़ा और वेट", "थोड़ी देर", "थोड़ा इंतजार", "थोड़ा रुकिए"],
};

// sit-wrong-item
export const wrongCheckOrderKeywords: KeywordSet = {
  roman: [
    "order check", "order dekh", "order dekhta", "order dekhti", "bill dekh", "bill check", "receipt", "check kar",
    "check karta", "check karti", "check karke", "let me check", "check your order", "check the order", "order details",
  ],
  deva: ["ऑर्डर चेक", "ऑर्डर देख", "बिल देख", "बिल चेक", "रसीद", "चेक कर", "चेक करता", "चेक करती", "चेक करके"],
};

export const wrongRightItemKeywords: KeywordSet = {
  roman: [
    "sahi item", "sahi wala", "sahi saamaan", "sahi samaan", "badal", "badalkar", "badal ke", "exchange", "replace",
    "replacement", "right item", "correct item", "the right one",
  ],
  deva: ["सही आइटम", "सही वाला", "सही सामान", "बदल", "बदलकर", "एक्सचेंज", "रिप्लेस"],
};

export const wrongTimeKeywords: KeywordSet = {
  roman: ["15 minute", "15 minutes", "pandrah minute", "fifteen minute", "fifteen minutes", "15 min", "quarter of an hour"],
  deva: ["15 मिनट", "पंद्रह मिनट", "पन्द्रह मिनट"],
};

export const wrongBlameKeywords: KeywordSet = {
  roman: [
    "aapne galat bola", "aapne hi galat bola", "aapne galat kaha", "aapne hi galat kaha", "aapki galti", "aap hi ki galti",
    "your mistake", "your fault", "you said wrong", "you ordered wrong",
  ],
  deva: ["आपने गलत बोला", "आपने ही गलत बोला", "आपने गलत कहा", "आपने ही गलत कहा", "आपकी गलती", "आप ही की गलती"],
};

// sit-price-question
export const priceExplainKeywords: KeywordSet = {
  roman: [
    "1 december", "ek december", "first december", "december se", "price badha", "price badh", "daam badha", "daam badh",
    "dam badha", "rate badha", "rate badh", "rate badhi", "new price", "price went up", "prices went up",
    "price has gone up", "450",
  ],
  deva: ["1 दिसंबर", "एक दिसंबर", "दिसंबर से", "प्राइस बढ़ा", "दाम बढ़ा", "दाम बढ़े", "रेट बढ़ा", "रेट बढ़ी", "नया दाम", "चार सौ पचास"],
};

export const priceRateListKeywords: KeywordSet = {
  roman: ["rate list", "rate card", "price list", "list dikha", "list dekh", "counter par", "counter pe", "board par", "board pe"],
  deva: ["रेट लिस्ट", "रेट कार्ड", "प्राइस लिस्ट", "लिस्ट दिखा", "लिस्ट देख", "काउंटर पर", "काउंटर पे"],
};

export const priceCheaperKeywords: KeywordSet = {
  roman: [
    "350", "teen sau pachaas", "teen sau pachas", "sasta", "saste", "kam price", "kam daam", "cheaper", "lower price",
    "another option", "doosra option", "dusra option", "budget",
  ],
  deva: ["तीन सौ पचास", "सस्ता", "सस्ते", "कम दाम", "कम प्राइस", "दूसरा ऑप्शन", "बजट"],
};

export const priceLenaHaiKeywords: KeywordSet = {
  roman: ["lena hai toh lo", "lena hai to lo", "lena ho toh lo", "lena ho to lo", "lena hai toh lijiye", "lena hai to lijiye", "take it or leave it"],
  deva: ["लेना है तो लो", "लेना हो तो लो", "लेना है तो लीजिए"],
};

// sit-complaint
export const complaintNoteKeywords: KeywordSet = {
  roman: [
    "likh", "likh leta", "likh leti", "likh lete", "likhta", "likhti", "note kar", "note karta", "note karti", "register",
    "complaint likh", "shikayat likh", "write it down", "write down", "note it", "note down",
  ],
  deva: ["लिख", "लिखता", "लिखती", "नोट कर", "नोट करता", "नोट करती", "रजिस्टर", "शिकायत लिख"],
};

export const complaintTellOwnerKeywords: KeywordSet = {
  roman: [
    "owner ko", "owner se", "malik ko", "maalik ko", "malik se", "manager ko", "manager se", "boss ko", "tell the owner",
    "inform the owner", "to the owner", "tell the manager", "inform the manager", "to the manager",
  ],
  deva: ["ओनर को", "ओनर से", "मालिक को", "मालिक से", "मैनेजर को", "मैनेजर से"],
};

export const complaintCallBackKeywords: KeywordSet = {
  roman: [
    "kal shaam", "kal sham", "tomorrow evening", "by tomorrow", "call karenge", "phone karenge", "call aayega",
    "phone aayega", "call you", "call back", "callback",
  ],
  deva: ["कल शाम", "कॉल करेंगे", "फोन करेंगे", "कॉल आएगा", "फोन आएगा", "कॉल बैक"],
};

export const complaintDenyKeywords: KeywordSet = {
  roman: [
    "aisa ho hi nahi sakta", "aisa nahi ho sakta", "aisa ho nahi sakta", "woh aisa nahi", "wo aisa nahi",
    "hamara staff aisa nahi", "humara staff aisa nahi", "that can t be", "that cannot be", "cannot be true",
    "can t be true", "not possible", "i don t believe",
  ],
  deva: ["ऐसा हो ही नहीं सकता", "ऐसा नहीं हो सकता", "ऐसा हो नहीं सकता", "वो ऐसा नहीं", "हमारा स्टाफ ऐसा नहीं"],
};
