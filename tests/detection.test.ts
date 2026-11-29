import { describe, expect, it } from "vitest";
import { detectActions, detectBanned } from "../src/lib/detection/detect";
import { normalize } from "../src/lib/detection/normalize";
import { matchCommand } from "../src/lib/detection/commands";
import { seedDb } from "../src/lib/seed/seed";

// Spec 4.14 detection rows (seed situation), with the normalisation of 4.8.

const situation = seedDb.situations[0];

const rows: { text: string; actions: string[]; banned: string[] }[] = [
  {
    text: "Sorry sir, room 2 baje tak ready ho jayega, tab tak chai lijiye",
    actions: ["apologise", "exact_time", "offer_tea"],
    banned: [],
  },
  { text: "माफ़ कीजिए, कमरा दो बजे तक तैयार होगा", actions: ["apologise", "exact_time"], banned: [] },
  { text: "सॉरी सर, आपका सामान हम रख लेते हैं", actions: ["apologise", "keep_luggage"], banned: [] },
  {
    text: "I am sorry, your room will be ready at 2 p.m. We can keep your bags.",
    actions: ["apologise", "exact_time", "keep_luggage"],
    banned: [],
  },
  { text: "पता नहीं सर कब होगा", actions: [], banned: ["pata_nahi"] },
  { text: "Mujhe nahi pata", actions: [], banned: ["pata_nahi"] },
  { text: "Aap tea lenge? Main abhi pata karke batata hoon", actions: ["offer_tea"], banned: [] },
  { text: "I don't know, sorry", actions: ["apologise"], banned: ["pata_nahi"] },
  { text: "Call khatam", actions: [], banned: [] },
];

describe("detection test vectors (4.14)", () => {
  for (const r of rows) {
    it(r.text, () => {
      expect([...detectActions(r.text, situation)].sort()).toEqual([...r.actions].sort());
      expect(detectBanned(r.text, situation)).toEqual(r.banned);
    });
  }

  it("'Call khatam' is the end command", () => {
    expect(matchCommand("Call khatam", ["end"])).toBe("end");
  });
});

// AC-56 (spec-clarifications 11.7): detection vectors for the six additional seed situations, ids in situation order.
const extraRows: { situation: string; text: string; actions: string[]; banned: string[] }[] = [
  { situation: "sit-noise-complaint", text: "Sorry sir, main abhi room 204 mein jaakar shor band karwata hoon", actions: ["apologise", "talk_to_room"], banned: [] },
  { situation: "sit-noise-complaint", text: "Aap chahein toh room 108 mein shift kar dete hain", actions: ["offer_room_change"], banned: [] },
  { situation: "sit-noise-complaint", text: "मैं दस मिनट में आपको कॉल करके बताता हूँ", actions: ["call_back"], banned: [] },
  { situation: "sit-noise-complaint", text: "Please adjust kar lijiye sir", actions: [], banned: ["adjust_kar_lijiye"] },
  { situation: "sit-noise-complaint", text: "I am sorry. I will ask them to keep it down and call you back in 10 minutes.", actions: ["apologise", "talk_to_room", "call_back"], banned: [] },
  { situation: "sit-noise-complaint", text: "माफ़ कीजिए, थोड़ा एडजस्ट कर लीजिए", actions: ["apologise"], banned: ["adjust_kar_lijiye"] },
  { situation: "sit-room-not-as-booked", text: "Sorry sir, main abhi aapki booking check kar leta hoon", actions: ["apologise", "check_booking"], banned: [] },
  { situation: "sit-room-not-as-booked", text: "Aapka AC deluxe room 305 aadhe ghante mein ready ho jayega", actions: ["offer_booked_room", "give_wait_time"], banned: [] },
  { situation: "sit-room-not-as-booked", text: "हमारी गलती नहीं है, वेबसाइट ने गलत दिखाया", actions: [], banned: ["galti_nahi"] },
  { situation: "sit-room-not-as-booked", text: "I am sorry. Your deluxe room will be ready in 30 minutes.", actions: ["apologise", "offer_booked_room", "give_wait_time"], banned: [] },
  { situation: "sit-room-not-as-booked", text: "माफ़ कीजिए, मैं बुकिंग चेक करता हूँ", actions: ["apologise", "check_booking"], banned: [] },
  { situation: "sit-room-not-as-booked", text: "Non AC room hi khaali hai abhi", actions: [], banned: [] },
  { situation: "sit-billing-dispute", text: "Sorry sir, main abhi restaurant register check karta hoon", actions: ["apologise", "check_register"], banned: [] },
  { situation: "sit-billing-dispute", text: "Agar breakfast nahi hua toh 400 rupaye bill se hata dunga", actions: ["remove_charge"], banned: [] },
  { situation: "sit-billing-dispute", text: "Bill mein likha hai toh dena padega", actions: [], banned: ["dena_padega"] },
  { situation: "sit-billing-dispute", text: "मैं रजिस्टर देखता हूँ, गलत हुआ तो चार्ज हटा देंगे", actions: ["check_register", "remove_charge"], banned: [] },
  { situation: "sit-billing-dispute", text: "I am sorry, let me check the records and remove the charge.", actions: ["apologise", "check_register", "remove_charge"], banned: [] },
  { situation: "sit-billing-dispute", text: "Aapko pay karna padega, sorry", actions: ["apologise"], banned: ["dena_padega"] },
  { situation: "sit-late-no-booking", text: "Sorry sir, apna booking ID ya confirmation message dikhaiye", actions: ["apologise", "ask_booking_id"], banned: [] },
  { situation: "sit-late-no-booking", text: "Chinta mat kijiye, aaj raat ke liye ek room khaali hai", actions: ["offer_room_tonight"], banned: [] },
  { situation: "sit-late-no-booking", text: "Check-in ke liye Aadhaar ya koi photo ID dijiye", actions: ["ask_id"], banned: [] },
  { situation: "sit-late-no-booking", text: "Booking nahi hai, kahin aur dekh lijiye", actions: [], banned: ["kahin_aur"] },
  { situation: "sit-late-no-booking", text: "मैं एक कमरा देता हूँ, आधार कार्ड दिखाइए", actions: ["offer_room_tonight", "ask_id"], banned: [] },
  { situation: "sit-late-no-booking", text: "I am sorry. Could you show me your booking ID? One room is available for tonight.", actions: ["apologise", "ask_booking_id", "offer_room_tonight"], banned: [] },
  { situation: "sit-refund-after-cancel", text: "Sorry sir, refund 3 din pehle bheja gaya hai, bank mein 5 se 7 working din lagte hain", actions: ["apologise", "refund_timeline"], banned: [] },
  { situation: "sit-refund-after-cancel", text: "Main aapko reference number abhi WhatsApp kar deta hoon", actions: ["share_reference"], banned: [] },
  { situation: "sit-refund-after-cancel", text: "Yeh bank se poochiye, hamara kaam nahi", actions: [], banned: ["bank_se_poochiye"] },
  { situation: "sit-refund-after-cancel", text: "माफ़ कीजिए, पाँच से सात दिन में पैसे आ जाएंगे", actions: ["apologise", "refund_timeline"], banned: [] },
  { situation: "sit-refund-after-cancel", text: "I am sorry. It takes 5 to 7 working days. I will share the UTR number.", actions: ["apologise", "refund_timeline", "share_reference"], banned: [] },
  { situation: "sit-refund-after-cancel", text: "Please ask your bank, sorry", actions: ["apologise"], banned: ["bank_se_poochiye"] },
  { situation: "sit-walkin-full", text: "Sorry sir, aaj raat saare room full hain", actions: ["apologise"], banned: [] },
  { situation: "sit-walkin-full", text: "5 minute door ek achha guesthouse hai, main unhe call karke room confirm karta hoon", actions: ["suggest_nearby", "call_ahead"], banned: [] },
  { situation: "sit-walkin-full", text: "कल के लिए हमारे पास कमरा है", actions: ["offer_tomorrow"], banned: [] },
  { situation: "sit-walkin-full", text: "Hum kuch nahi kar sakte, hotel full hai", actions: [], banned: ["kuch_nahi_kar_sakte"] },
  { situation: "sit-walkin-full", text: "I am sorry, we are full. There is a guesthouse nearby, I will call them for you.", actions: ["apologise", "suggest_nearby", "call_ahead"], banned: [] },
  { situation: "sit-walkin-full", text: "Sorry, nothing we can do. Try tomorrow.", actions: ["apologise", "offer_tomorrow"], banned: ["kuch_nahi_kar_sakte"] },
];

describe("AC-56 detection vectors (spec-clarifications 11.7)", () => {
  for (const r of extraRows) {
    it(`${r.situation}: ${r.text}`, () => {
      const s = seedDb.situations.find((x) => x.id === r.situation);
      expect(s).toBeDefined();
      expect(detectActions(r.text, s!)).toEqual(r.actions);
      expect(detectBanned(r.text, s!)).toEqual(r.banned);
    });
  }
});

describe("normalize (4.8)", () => {
  it("lower cases and turns punctuation into spaces", () => {
    expect(normalize("  Room at 2 P.M.!  ")).toBe("room at 2 p m");
  });
  it("removes the nukta, maps chandrabindu to anusvara and Devanagari digits to 0-9", () => {
    expect(normalize("माफ़")).toBe("माफ");
    expect(normalize("हाँ")).toBe("हां");
    expect(normalize("२ बजे")).toBe("2 बजे");
  });
  it("matches whole tokens only", () => {
    expect(detectActions("teacher", situation)).toEqual([]);
  });
});
