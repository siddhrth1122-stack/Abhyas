import type { Script } from "../types";

// Persona scripts for the seed situation, exactly as in spec 4.7.

export const sharmaScript: Script = {
  opening: {
    roman: "Main Sharma, booking mere naam pe hai. Mujhe abhi room chahiye, 12 baje meeting hai.",
    deva: "मैं शर्मा, बुकिंग मेरे नाम पे है। मुझे अभी रूम चाहिए, बारह बजे मीटिंग है।",
  },
  pushbacks: [
    {
      roman: "Ready nahi hai matlab? Maine online booking ki thi. Koi bhi room de do, abhi.",
      deva: "रेडी नहीं है मतलब? मैंने ऑनलाइन बुकिंग की थी। कोई भी रूम दे दो, अभी।",
    },
    {
      roman: "Dekhiye, mujhe fresh hona hai. Kitni der lagegi? Exact time bataiye.",
      deva: "देखिए, मुझे फ्रेश होना है। कितनी देर लगेगी? एग्ज़ैक्ट टाइम बताइए।",
    },
    {
      roman: "Aur mera saamaan? Main bag lekar meeting mein nahi ja sakta.",
      deva: "और मेरा सामान? मैं बैग लेकर मीटिंग में नहीं जा सकता।",
    },
  ],
  escalations: [
    { roman: "Pata nahi matlab? Main review likh dunga.", deva: "पता नहीं मतलब? मैं रिव्यू लिख दूँगा।" },
    { roman: "Yeh kaisa jawab hai? Manager ko bulao, abhi.", deva: "ये कैसा जवाब है? मैनेजर को बुलाओ, अभी।" },
  ],
  insist: {
    roman: "Aap baat ghuma rahe ho. Seedha batao, mere liye kya kar sakte ho?",
    deva: "आप बात घुमा रहे हो। सीधा बताओ, मेरे लिए क्या कर सकते हो?",
  },
  acceptance: {
    roman: "Theek hai, main lobby mein wait karta hoon. Jaldi kijiye. Thank you.",
    deva: "ठीक है, मैं लॉबी में वेट करता हूँ। जल्दी कीजिए। थैंक यू।",
  },
  unhappyClose: {
    roman: "Bas, rehne do. Main manager se baat karunga.",
    deva: "बस, रहने दो। मैं मैनेजर से बात करूँगा।",
  },
  silenceNudge: { roman: "Hello? Aap sun rahe ho?", deva: "हैलो? आप सुन रहे हो?" },
  unclear: {
    roman: "Sorry, aawaz clear nahi aayi, phir se boliye?",
    deva: "सॉरी, आवाज़ क्लियर नहीं आई, फिर से बोलिए?",
  },
  interrupt: { roman: "Ek minute, ek minute.", deva: "एक मिनट, एक मिनट।" },
};

export const guptaScript: Script = {
  opening: {
    roman: "Namaste, main Gupta. Bachche bahut thak gaye hain, raat bhar train mein the. Kamra abhi mil jayega?",
    deva: "नमस्ते, मैं गुप्ता। बच्चे बहुत थक गए हैं, रात भर ट्रेन में थे। कमरा अभी मिल जाएगा?",
  },
  pushbacks: [
    {
      roman: "Abhi nahi? Bachche kahan baithenge itni der? Koi aur kamra nahi hai?",
      deva: "अभी नहीं? बच्चे कहाँ बैठेंगे इतनी देर? कोई और कमरा नहीं है?",
    },
    {
      roman: "Aur itna saara saamaan lekar hum kahan ghoomenge? Kitne baje tak milega kamra?",
      deva: "और इतना सारा सामान लेकर हम कहाँ घूमेंगे? कितने बजे तक मिलेगा कमरा?",
    },
  ],
  escalations: [
    {
      roman: "Pata nahi? Aise kaise? Hum bachchon ke saath hain, kuch toh bataiye.",
      deva: "पता नहीं? ऐसे कैसे? हम बच्चों के साथ हैं, कुछ तो बताइए।",
    },
    {
      roman: "Yeh theek nahi hai. Main online review mein likhungi.",
      deva: "ये ठीक नहीं है। मैं ऑनलाइन रिव्यू में लिखूँगी।",
    },
  ],
  insist: { roman: "Bhaiya, saaf saaf bataiye, hum kya karein?", deva: "भैया, साफ़ साफ़ बताइए, हम क्या करें?" },
  acceptance: {
    roman: "Achha, theek hai. Tab tak lobby mein baithte hain. Dhanyavaad, bhaiya.",
    deva: "अच्छा, ठीक है। तब तक लॉबी में बैठते हैं। धन्यवाद, भैया।",
  },
  unhappyClose: { roman: "Rehne dijiye. Hum kahin aur dekh lenge.", deva: "रहने दीजिए। हम कहीं और देख लेंगे।" },
  silenceNudge: { roman: "Hello? Aap sun rahe hain?", deva: "हैलो? आप सुन रहे हैं?" },
  unclear: {
    roman: "Maaf kijiye, aawaz saaf nahi aayi. Phir se boliye?",
    deva: "माफ़ कीजिए, आवाज़ साफ़ नहीं आई। फिर से बोलिए?",
  },
  interrupt: null,
};

export const emmaScript: Script = {
  opening: { roman: "Hi, I'm Emma. I have a booking. I've just arrived from Delhi. Could I check in now, please?", deva: null },
  pushbacks: [{ roman: "Oh, that's a shame. I'm really tired. Is there anything you can do?", deva: null }],
  escalations: [
    { roman: "You don't know? Hmm, that's not very reassuring.", deva: null },
    { roman: "Honestly, I expected better. I might mention this in my review.", deva: null },
  ],
  insist: { roman: "Sorry, I'm not sure I follow. What can I do until then?", deva: null },
  acceptance: { roman: "Lovely, that works for me. Thank you so much for your help.", deva: null },
  unhappyClose: { roman: "Never mind. I'll sort something out myself.", deva: null },
  silenceNudge: { roman: "Hello? Are you still there?", deva: null },
  unclear: { roman: "Sorry, I didn't quite catch that. Could you say it again?", deva: null },
  interrupt: null,
};
