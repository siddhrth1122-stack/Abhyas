import type { KeywordSet } from "../types";

// Keyword lists for the seed situation, exactly as in spec 4.9.

export const apologiseKeywords: KeywordSet = {
  roman: [
    "sorry", "so sorry", "very sorry", "maaf", "maaf kijiye", "maaf kijiyega", "maf kijiye", "maafi", "mafi",
    "maafi chahta", "maafi chahti", "apologise", "apologize", "apologies", "kshama", "regret",
  ],
  deva: ["सॉरी", "सोरी", "माफ़", "माफ", "माफ़ कीजिए", "माफ़ कीजिएगा", "माफ़ी", "माफी", "क्षमा", "अपोलोजी", "अपोलॉजी"],
};

export const offerTeaKeywords: KeywordSet = {
  roman: ["chai", "chaay", "chay", "tea", "coffee", "kuch peeyenge", "kuch lenge", "refreshment", "welcome drink"],
  deva: ["चाय", "टी", "कॉफी", "कॉफ़ी", "कुछ पिएंगे", "कुछ पीएंगे", "कुछ लेंगे", "ड्रिंक", "रिफ्रेशमेंट"],
};

export const keepLuggageKeywords: KeywordSet = {
  roman: ["luggage", "lagej", "baggage", "bag", "bags", "saamaan", "samaan", "saman", "cloak room", "cloakroom"],
  deva: ["सामान", "लगेज", "बैग", "बैग्स", "बैगेज", "क्लोक रूम", "क्लॉक रूम"],
};

export const exactTimeKeywords: KeywordSet = {
  roman: [
    "2 baje", "do baje", "2 bje", "do bje", "2 pm", "2 p m", "two pm", "two p m", "2 o clock", "two o clock",
    "2 00", "14 00", "dopahar 2", "dopahar do", "two",
  ],
  deva: ["दो बजे", "2 बजे", "दोपहर दो", "दोपहर 2", "टू पीएम", "2 पीएम", "2 पी एम"],
};

export const pataNahiKeywords: KeywordSet = {
  roman: [
    "pata nahi", "pata nahin", "pta nahi", "pta nhi", "pata nhi", "nahi pata", "nahin pata", "nhi pata",
    "dont know", "don t know", "no idea",
  ],
  deva: ["पता नहीं", "पता नही", "नहीं पता", "नही पता", "पता नइ"],
};

// Keyword lists for the six additional seed situations, exactly as in spec-clarifications 11.3.

export const noiseTalkToRoomKeywords: KeywordSet = {
  roman: [
    "204", "room 204", "unse baat", "unko bolta", "unko bolti", "unhe bolta", "unhe bolti", "awaaz kam", "aawaz kam",
    "awaz kam", "shor band", "band karwata", "band karwati", "talk to them", "speak to them", "ask them",
  ],
  deva: ["दो सौ चार", "उनसे बात", "उनको बोलता", "उनको बोलती", "उन्हें बोलता", "उन्हें बोलती", "आवाज कम", "शोर बंद", "बंद करवाता", "बंद करवाती"],
};

export const noiseOfferRoomChangeKeywords: KeywordSet = {
  roman: [
    "108", "room 108", "doosra room", "dusra room", "doosre room", "dusre room", "doosra kamra", "dusra kamra",
    "room change", "shift kar", "shift karwa", "another room", "different room", "move you", "quiet room",
  ],
  deva: ["एक सौ आठ", "दूसरा रूम", "दूसरे रूम", "दूसरा कमरा", "दूसरे कमरे", "रूम चेंज", "शिफ्ट कर", "शिफ्ट करवा"],
};

export const noiseCallBackKeywords: KeywordSet = {
  roman: [
    "10 minute", "10 minutes", "das minute", "ten minutes", "5 minute", "5 minutes", "paanch minute", "five minutes",
    "call back", "callback", "call karke", "call karta", "call karti", "phone karke", "phone karta", "phone karti",
    "call you back",
  ],
  deva: ["10 मिनट", "दस मिनट", "5 मिनट", "पांच मिनट", "कॉल बैक", "कॉल करके", "कॉल करता", "कॉल करती", "फोन करके", "फोन करता", "फोन करती"],
};

export const adjustKarLijiyeKeywords: KeywordSet = {
  roman: [
    "adjust kar lijiye", "adjust kar lijie", "adjust kar lo", "adjust kar lena", "adjust kijiye", "adjust karo",
    "thoda adjust", "please adjust",
  ],
  deva: ["एडजस्ट कर लीजिए", "एडजस्ट कर लो", "एडजस्ट कीजिए", "एडजस्ट करो", "थोड़ा एडजस्ट"],
};

export const roomCheckBookingKeywords: KeywordSet = {
  roman: [
    "booking check", "booking dekh", "booking dekhta", "booking dekhti", "check kar", "check karta", "check karti",
    "check karke", "let me check", "check your booking", "check the booking", "booking details", "confirmation",
  ],
  deva: ["बुकिंग चेक", "बुकिंग देख", "बुकिंग देखता", "बुकिंग देखती", "चेक कर", "चेक करता", "चेक करती", "चेक करके", "जांच", "कन्फर्मेशन"],
};

export const roomOfferBookedRoomKeywords: KeywordSet = {
  roman: ["305", "room 305", "ac deluxe", "a c deluxe", "deluxe", "booked room", "wahi room", "jo book kiya", "the room you booked"],
  deva: ["तीन सौ पांच", "एसी डीलक्स", "डीलक्स", "वही रूम", "वही कमरा", "जो बुक किया"],
};

export const roomGiveWaitTimeKeywords: KeywordSet = {
  roman: [
    "aadhe ghante", "adhe ghante", "aadha ghanta", "adha ghanta", "half an hour", "half hour", "30 minute", "30 minutes",
    "tees minute", "thirty minute", "thirty minutes",
  ],
  deva: ["आधे घंटे", "आधा घंटा", "30 मिनट", "तीस मिनट", "हाफ आवर"],
};

export const galtiNahiKeywords: KeywordSet = {
  roman: [
    "hamari galti nahi", "humari galti nahi", "hamari galti nahin", "humari galti nahin", "hamari koi galti nahi",
    "humari koi galti nahi", "not our fault", "not our mistake",
  ],
  deva: ["हमारी गलती नहीं", "हमारी गलती नही", "हमारी कोई गलती नहीं", "हमारी कोई गलती नही"],
};

export const billCheckRegisterKeywords: KeywordSet = {
  roman: [
    "register", "record", "records", "entry", "kot", "check kar", "check karta", "check karti", "check karke",
    "let me check", "dekhta hoon", "dekhti hoon",
  ],
  deva: ["रजिस्टर", "रिकॉर्ड", "एंट्री", "चेक कर", "चेक करता", "चेक करती", "चेक करके", "देखता हूं", "देखती हूं", "जांच"],
};

export const billRemoveChargeKeywords: KeywordSet = {
  roman: ["hata", "hatwa", "remove", "removed", "kam kar", "naya bill", "new bill", "correct bill", "corrected bill", "waive"],
  deva: ["हटा", "हटवा", "रिमूव", "कम कर", "नया बिल", "बिल ठीक"],
};

export const denaPadegaKeywords: KeywordSet = {
  roman: ["dena padega", "dena hi padega", "dena hoga", "pay karna padega", "pay karna hoga", "have to pay", "must pay"],
  deva: ["देना पड़ेगा", "देना ही पड़ेगा", "देना होगा", "पे करना पड़ेगा", "पे करना होगा"],
};

export const lateAskBookingIdKeywords: KeywordSet = {
  roman: [
    "booking id", "booking number", "booking no", "confirmation", "confirmation message", "booking message", "sms",
    "email", "screenshot", "reference number", "pnr",
  ],
  deva: ["बुकिंग आईडी", "बुकिंग नंबर", "कन्फर्मेशन", "बुकिंग मैसेज", "एसएमएस", "ईमेल", "स्क्रीनशॉट"],
};

export const lateOfferRoomTonightKeywords: KeywordSet = {
  roman: [
    "ek room", "room khaali", "room khali", "room hai", "room available", "room is available", "room is free",
    "room for tonight", "ek kamra", "kamra khaali", "kamra khali", "kamra hai", "free room",
  ],
  deva: ["एक रूम", "रूम खाली", "रूम है", "रूम अवेलेबल", "एक कमरा", "कमरा खाली", "कमरा है"],
};

export const lateAskIdKeywords: KeywordSet = {
  roman: [
    "photo id", "id proof", "id card", "identity card", "aadhaar", "aadhar", "adhaar", "adhar", "driving licence",
    "driving license", "pan card", "voter id", "passport",
  ],
  deva: ["फोटो आईडी", "आईडी प्रूफ", "आईडी कार्ड", "आधार", "ड्राइविंग लाइसेंस", "पैन कार्ड", "वोटर आईडी", "पासपोर्ट", "पहचान पत्र"],
};

export const kahinAurKeywords: KeywordSet = {
  roman: [
    "kahin aur", "kahi aur", "kahin or", "dusra hotel dekh", "doosra hotel dekh", "koi aur hotel", "another hotel",
    "somewhere else", "elsewhere",
  ],
  deva: ["कहीं और", "कही और", "दूसरा होटल देख", "कोई और होटल"],
};

export const refundTimelineKeywords: KeywordSet = {
  roman: [
    "5 se 7", "paanch se saat", "panch se saat", "5 to 7", "five to seven", "5 7", "7 din", "saat din", "7 days",
    "seven days", "working days", "working din",
  ],
  deva: ["5 से 7", "पांच से सात", "7 दिन", "सात दिन", "वर्किंग दिन", "वर्किंग डेज"],
};

export const refundShareReferenceKeywords: KeywordSet = {
  roman: ["reference", "ref number", "ref no", "utr", "transaction id", "transaction number", "txn"],
  deva: ["रेफरेंस", "यूटीआर", "ट्रांजैक्शन", "ट्रांजेक्शन"],
};

export const bankSePoochiyeKeywords: KeywordSet = {
  roman: [
    "bank se poochiye", "bank se puchiye", "bank se poocho", "bank se pucho", "bank se puchh", "ask your bank",
    "ask the bank", "check with your bank", "bank ka kaam",
  ],
  deva: ["बैंक से पूछिए", "बैंक से पूछो", "बैंक से पूछ", "बैंक का काम"],
};

export const walkinSuggestNearbyKeywords: KeywordSet = {
  roman: [
    "guesthouse", "guest house", "paas mein", "paas ka", "paas wala", "pass mein", "nearby", "near by", "close by",
    "5 minute door", "paanch minute door",
  ],
  deva: ["गेस्टहाउस", "गेस्ट हाउस", "पास में", "पास का", "पास वाला", "नियरबाय", "5 मिनट दूर", "पांच मिनट दूर"],
};

export const walkinCallAheadKeywords: KeywordSet = {
  roman: [
    "call karta", "call karti", "call karke", "call kar deta", "call kar deti", "phone karta", "phone karti",
    "phone karke", "phone kar deta", "phone kar deti", "baat karta", "baat karti", "i will call", "call them",
    "book kar deta", "book kar deti",
  ],
  deva: [
    "कॉल करता", "कॉल करती", "कॉल करके", "कॉल कर देता", "कॉल कर देती", "फोन करता", "फोन करती", "फोन करके",
    "फोन कर देता", "फोन कर देती", "बात करता", "बात करती", "बुक कर देता", "बुक कर देती",
  ],
};

export const walkinOfferTomorrowKeywords: KeywordSet = {
  roman: ["kal", "tomorrow", "next day", "agle din"],
  deva: ["कल", "टुमारो", "अगले दिन"],
};

export const kuchNahiKarSakteKeywords: KeywordSet = {
  roman: [
    "kuch nahi kar sakte", "kuchh nahi kar sakte", "kuch nahi kar sakta", "kuch nahi kar sakti", "kuch nhi kar sakte",
    "nothing we can do", "nothing i can do", "can t do anything", "cannot do anything",
  ],
  deva: ["कुछ नहीं कर सकते", "कुछ नही कर सकते", "कुछ नहीं कर सकता", "कुछ नहीं कर सकती"],
};
