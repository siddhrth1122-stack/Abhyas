import { detectActions, detectBanned } from "../detection/detect";
import type { Line, Persona, Script, Situation } from "../types";

// Pure scripted guest engine from spec 4.6. No timers, no I/O.

export type GuestState = {
  pushbacksDone: number;
  escalationsUsed: number;
  insistsUsed: number;
  actionsSeen: string[];
};

export type GuestReplyKind = "pushback" | "escalation" | "insist" | "acceptance" | "unhappy_close";

export type GuestReply = {
  line: Line;
  kind: GuestReplyKind;
  newState: GuestState;
  ends: boolean;
  endReason: "guest_closed" | "guest_unhappy" | null;
};

export function initialGuestState(): GuestState {
  return { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0, actionsSeen: [] };
}

function withPrefix(prefix: Line, line: Line): Line {
  return {
    roman: `${prefix.roman} ${line.roman}`,
    deva: prefix.deva !== null && line.deva !== null ? `${prefix.deva} ${line.deva}` : line.deva,
  };
}

// `opts.interrupted` is true when the staff turn has status "interrupted" (Hard, 4.6 step 7).
export function nextGuestReply(
  state: GuestState,
  staffText: string,
  persona: Persona,
  situation: Situation,
  opts: { interrupted?: boolean } = {},
): GuestReply {
  const script: Script | null = persona.script;
  if (script === null) throw new Error("persona has no script");

  const found = detectActions(staffText, situation);
  const banned = detectBanned(staffText, situation);
  const s: GuestState = {
    ...state,
    actionsSeen: [...state.actionsSeen, ...found.filter((id) => !state.actionsSeen.includes(id))],
  };

  let line: Line;
  let kind: GuestReplyKind;
  let endReason: GuestReply["endReason"] = null;

  if (banned.length > 0) {
    line = script.escalations[Math.min(s.escalationsUsed, 1)];
    s.escalationsUsed += 1;
    kind = "escalation";
  } else if (s.pushbacksDone < persona.pushbacks) {
    line = script.pushbacks[s.pushbacksDone];
    s.pushbacksDone += 1;
    kind = "pushback";
  } else if (s.actionsSeen.length >= Math.ceil(situation.actions.length / 2)) {
    line = script.acceptance;
    kind = "acceptance";
    endReason = "guest_closed";
  } else if (s.insistsUsed < 2) {
    line = script.insist;
    s.insistsUsed += 1;
    kind = "insist";
  } else {
    line = script.unhappyClose;
    kind = "unhappy_close";
    endReason = "guest_unhappy";
  }

  if (opts.interrupted && script.interrupt !== null) line = withPrefix(script.interrupt, line);

  return { line, kind, newState: s, ends: endReason !== null, endReason };
}
