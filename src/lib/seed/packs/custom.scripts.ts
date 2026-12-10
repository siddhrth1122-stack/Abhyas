import type { Script } from "../../types";

// Persona scripts for the Custom pack's scripted situation `sit-angry-customer` (spec 5.1: full round-1 script set,
// R1 4.6 and 4.7). Easy English only (1 pushback), Medium Hindi (2), Hard Hinglish (3, interrupts).

export const anitaScript: Script = {
  opening: { roman: "Hi, I'm Anita. I was told my order would be ready today. I came all this way and it isn't. Why?", deva: null },
  pushbacks: [{ roman: "This is really frustrating. I took time off for this. When will it actually be ready?", deva: null }],
  escalations: [
    { roman: "Please don't talk to me like that. I have every reason to be upset.", deva: null },
    { roman: "Honestly, this is poor service. I might leave a bad review.", deva: null },
  ],
  insist: { roman: "Sorry, that doesn't really help. What exactly are you going to do for me?", deva: null },
  acceptance: { roman: "Okay, that works for me. Please don't let me down again. Thank you.", deva: null },
  unhappyClose: { roman: "Forget it. I'll take my business somewhere else.", deva: null },
  silenceNudge: { roman: "Hello? Are you still there?", deva: null },
  unclear: { roman: "Sorry, I didn't quite catch that. Could you say it again?", deva: null },
  interrupt: null,
};

export const tiwariScript: Script = {
  opening: {
    roman: "Namaste, main Tiwari. Aapne kaha tha mera order aaj taiyaar hoga. Main aaya hoon, aur kuch taiyaar nahi hai!",
    deva: "नमस्ते, मैं तिवारी। आपने कहा था मेरा ऑर्डर आज तैयार होगा। मैं आया हूँ, और कुछ तैयार नहीं है!",
  },
  pushbacks: [
    { roman: "Aaj nahi? Toh kab hoga? Mujhe theek theek samay bataiye.", deva: "आज नहीं? तो कब होगा? मुझे ठीक ठीक समय बताइए।" },
    {
      roman: "Aur main phir se chakkar lagaun? Mujhe kaise pata chalega ki taiyaar ho gaya?",
      deva: "और मैं फिर से चक्कर लगाऊँ? मुझे कैसे पता चलेगा कि तैयार हो गया?",
    },
  ],
  escalations: [
    {
      roman: "Yeh kaisi baat hai? Galti aapki hai, aur aap mujhe samjha rahe hain?",
      deva: "ये कैसी बात है? गलती आपकी है, और आप मुझे समझा रहे हैं?",
    },
    {
      roman: "Bas, bahut ho gaya. Main sabko bataunga ki yahan kaisa kaam hota hai.",
      deva: "बस, बहुत हो गया। मैं सबको बताऊँगा कि यहाँ कैसा काम होता है।",
    },
  ],
  insist: { roman: "Bhai sahab, seedhi baat bataiye, ab aap kya karenge?", deva: "भाई साहब, सीधी बात बताइए, अब आप क्या करेंगे?" },
  acceptance: {
    roman: "Achha, theek hai. Is baar vaada mat todiyega. Dhanyavaad.",
    deva: "अच्छा, ठीक है। इस बार वादा मत तोड़िएगा। धन्यवाद।",
  },
  unhappyClose: { roman: "Rehne dijiye. Ab main yahan dobara nahi aaunga.", deva: "रहने दीजिए। अब मैं यहाँ दोबारा नहीं आऊँगा।" },
  silenceNudge: { roman: "Hello? Aap sun rahe hain?", deva: "हैलो? आप सुन रहे हैं?" },
  unclear: {
    roman: "Maaf kijiye, aawaz saaf nahi aayi. Phir se boliye?",
    deva: "माफ़ कीजिए, आवाज़ साफ़ नहीं आई। फिर से बोलिए?",
  },
  interrupt: null,
};

export const sethiScript: Script = {
  opening: {
    roman: "Main Sethi. Aaj order ready hona tha, main chhutti lekar aayi hoon. Yeh kya mazaak hai?",
    deva: "मैं सेठी। आज ऑर्डर रेडी होना था, मैं छुट्टी लेकर आई हूँ। ये क्या मज़ाक है?",
  },
  pushbacks: [
    {
      roman: "Ready nahi hai matlab? Aapne promise kiya tha. Mujhe aaj hi chahiye.",
      deva: "रेडी नहीं है मतलब? आपने प्रॉमिस किया था। मुझे आज ही चाहिए।",
    },
    {
      roman: "Theek hai, toh exact kab milega? Time bataiye, 'jaldi' mat boliye.",
      deva: "ठीक है, तो एग्ज़ैक्ट कब मिलेगा? टाइम बताइए, 'जल्दी' मत बोलिए।",
    },
    {
      roman: "Aur main phir aaun aur phir ready na ho toh? Mujhe kaise pata chalega?",
      deva: "और मैं फिर आऊँ और फिर रेडी न हो तो? मुझे कैसे पता चलेगा?",
    },
  ],
  escalations: [
    { roman: "Yeh kya jawab hai? Main online review likh dungi.", deva: "ये क्या जवाब है? मैं ऑनलाइन रिव्यू लिख दूँगी।" },
    { roman: "Bas. Apne owner ko bulao, abhi.", deva: "बस। अपने ओनर को बुलाओ, अभी।" },
  ],
  insist: { roman: "Gol gol baat mat karo. Seedha batao, ab kya karoge?", deva: "गोल गोल बात मत करो। सीधा बताओ, अब क्या करोगे?" },
  acceptance: {
    roman: "Theek hai, is baar bharosa kar rahi hoon. Time pe ready rakhna. Thank you.",
    deva: "ठीक है, इस बार भरोसा कर रही हूँ। टाइम पे रेडी रखना। थैंक यू।",
  },
  unhappyClose: { roman: "Bas, rehne do. Main kahin aur se karwa lungi.", deva: "बस, रहने दो। मैं कहीं और से करवा लूँगी।" },
  silenceNudge: { roman: "Hello? Aap sun rahe ho?", deva: "हैलो? आप सुन रहे हो?" },
  unclear: {
    roman: "Sorry, aawaz clear nahi aayi, phir se boliye?",
    deva: "सॉरी, आवाज़ क्लियर नहीं आई, फिर से बोलिए?",
  },
  interrupt: { roman: "Ek minute, ek minute.", deva: "एक मिनट, एक मिनट।" },
};
