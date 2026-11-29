// spec-clarifications 11.5 (PM-68): seed situations whose personas are LLM-driven (script null).
// On S4 they are handled like owner situations. A separate file so the S4 client bundle does not import the full seed.
export const LLM_SEED_SITUATION_IDS = [
  "sit-noise-complaint",
  "sit-room-not-as-booked",
  "sit-billing-dispute",
  "sit-late-no-booking",
  "sit-refund-after-cancel",
  "sit-walkin-full",
];
