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
