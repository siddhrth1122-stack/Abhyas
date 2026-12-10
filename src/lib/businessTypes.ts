import type { BusinessType, PlanKey, RoleKey, Situation } from "./types";
import { clinicPack } from "./seed/packs/clinic";
import { customPack } from "./seed/packs/custom";
import { gymPack } from "./seed/packs/gym";
import { hotelPack } from "./seed/packs/hotel";
import { restaurantPack } from "./seed/packs/restaurant";
import { retailPack } from "./seed/packs/retail";
import { salonPack } from "./seed/packs/salon";

// Business types, roles, plans and starter packs (spec 5.1, 5.5; architecture AD-R2-3, R2-5.2, R2-23.1).
// Client-safe. Labels from design.md R2-2.

export type Label = { hinglish: string; hi: string; en: string };

// Order as spec 5.1.
export const BUSINESS_TYPES: BusinessType[] = ["hotel", "restaurant", "retail", "salon", "clinic", "gym", "custom"];

// Types offered at signup and seeded as demo businesses. Cut order if time is short (spec 3): gym, then clinic, then salon.
export const SHIPPED_TYPES: BusinessType[] = ["hotel", "restaurant", "retail", "salon", "clinic", "gym", "custom"];

export const ROLE_KEYS: RoleKey[] = [
  "front_desk",
  "waiter",
  "counter_staff",
  "cashier",
  "floor_stock",
  "receptionist",
  "stylist_therapist",
  "pharmacy_counter",
  "trainer",
  "staff",
];

export const ROLES_BY_TYPE: Record<BusinessType, RoleKey[]> = {
  hotel: ["front_desk"],
  restaurant: ["waiter", "counter_staff"],
  retail: ["cashier", "floor_stock"],
  salon: ["receptionist", "stylist_therapist"],
  clinic: ["receptionist", "pharmacy_counter"],
  gym: ["front_desk", "trainer"],
  custom: ["staff"],
};

export const PLAN_KEYS: PlanKey[] = ["lite", "starter", "growth"];

export const TYPE_LABELS: Record<BusinessType, Label> = {
  hotel: { hinglish: "Hotel", hi: "होटल", en: "Hotel" },
  restaurant: { hinglish: "Restaurant/cafe", hi: "रेस्टोरेंट/कैफ़े", en: "Restaurant/cafe" },
  retail: { hinglish: "Dukaan/retail", hi: "दुकान/रिटेल", en: "Retail/shop" },
  salon: { hinglish: "Salon aur spa", hi: "सैलून और स्पा", en: "Salon & spa" },
  clinic: { hinglish: "Clinic aur pharmacy", hi: "क्लिनिक और फ़ार्मेसी", en: "Clinic & pharmacy" },
  gym: { hinglish: "Gym aur fitness", hi: "जिम और फ़िटनेस", en: "Gym & fitness" },
  custom: { hinglish: "Custom (apna type)", hi: "कस्टम (अपना प्रकार)", en: "Custom (your own type)" },
};

export const ROLE_LABELS: Record<RoleKey, Label> = {
  front_desk: { hinglish: "Front desk", hi: "फ़्रंट डेस्क", en: "Front desk" },
  waiter: { hinglish: "Waiter", hi: "वेटर", en: "Waiter" },
  counter_staff: { hinglish: "Counter staff", hi: "काउंटर स्टाफ़", en: "Counter staff" },
  cashier: { hinglish: "Cashier", hi: "कैशियर", en: "Cashier" },
  floor_stock: { hinglish: "Floor aur stock staff", hi: "फ़्लोर और स्टॉक स्टाफ़", en: "Floor and stock staff" },
  receptionist: { hinglish: "Receptionist", hi: "रिसेप्शनिस्ट", en: "Receptionist" },
  stylist_therapist: { hinglish: "Stylist/therapist", hi: "स्टाइलिस्ट/थेरेपिस्ट", en: "Stylist/therapist" },
  pharmacy_counter: { hinglish: "Pharmacy counter", hi: "फ़ार्मेसी काउंटर", en: "Pharmacy counter" },
  trainer: { hinglish: "Trainer", hi: "ट्रेनर", en: "Trainer" },
  staff: { hinglish: "Staff", hi: "स्टाफ़", en: "Staff" },
};

// Starter pack of each type, ordered, scripted situation first (spec 5.1).
export const PACKS: Record<BusinessType, Situation[]> = {
  hotel: hotelPack,
  restaurant: restaurantPack,
  retail: retailPack,
  salon: salonPack,
  clinic: clinicPack,
  gym: gymPack,
  custom: customPack,
};

export function isRoleOfType(type: BusinessType, roleKey: RoleKey): boolean {
  return ROLES_BY_TYPE[type].includes(roleKey);
}

// architecture R2-23.1: "hotel" for Hotel, "customer" for every other type.
export type Wording = "hotel" | "customer";
export function wordingFor(type: BusinessType): Wording {
  return type === "hotel" ? "hotel" : "customer";
}
