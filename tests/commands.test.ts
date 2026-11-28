import { describe, expect, it } from "vitest";
import { COMMAND_KEYWORDS, type Command, matchCommand } from "../src/lib/detection/commands";

// Spec 4.10 command table.

const table: { command: Command; words: string[] }[] = [
  {
    command: "start",
    words: ["shuru karo", "shuru", "start", "start karo", "chalo shuru", "शुरू करो", "शुरू", "स्टार्ट", "स्टार्ट करो"],
  },
  {
    command: "end",
    words: [
      "call khatam", "call khatm", "call khatam karo", "khatam karo", "end call", "end the call",
      "कॉल खत्म", "कॉल ख़त्म", "कॉल खत्म करो", "खत्म करो", "ख़त्म करो", "एंड कॉल",
    ],
  },
  {
    command: "retry",
    words: ["phir se", "fir se", "dobara", "retry", "again", "try again", "फिर से", "दोबारा", "रिट्राई", "अगेन"],
  },
  { command: "next", words: ["agla", "agli", "next", "aage", "अगला", "अगली", "नेक्स्ट", "आगे"] },
  {
    command: "yes",
    words: ["haan", "haa", "ha", "han", "yes", "ji haan", "sahi hai", "theek hai", "हाँ", "हां", "हा", "जी हाँ", "सही है", "ठीक है", "यस"],
  },
  {
    command: "keepAll",
    words: ["teeno rakho", "teeno", "sab rakho", "all three", "keep all", "तीनों रखो", "तीनो रखो", "तीनों", "सब रखो", "ऑल थ्री"],
  },
  { command: "pickEasy", words: ["easy", "aasaan", "asaan", "ईज़ी", "आसान"] },
  { command: "pickMedium", words: ["medium", "madhyam", "मीडियम", "मध्यम"] },
  { command: "pickHard", words: ["hard", "mushkil", "kathin", "हार्ड", "मुश्किल", "कठिन"] },
];

describe("command table (4.10)", () => {
  for (const row of table) {
    it(`${row.command}: every listed word matches`, () => {
      for (const w of row.words) expect(matchCommand(w, [row.command])).toBe(row.command);
      for (const w of row.words) expect(matchCommand(`${w}.`, [row.command])).toBe(row.command);
    });
  }

  it("the table in code is the spec table", () => {
    for (const row of table) {
      const c = COMMAND_KEYWORDS.find((k) => k.command === row.command)!;
      expect([...c.roman, ...c.deva]).toEqual(row.words);
    }
  });

  it("a command is checked only where it is allowed", () => {
    expect(matchCommand("shuru karo", ["retry", "next"])).toBeNull();
    expect(matchCommand("agla", [])).toBeNull();
  });

  it("retry wins when both retry and next match on S7", () => {
    expect(matchCommand("agla nahi, phir se", ["retry", "next"])).toBe("retry");
  });

  it("end matches even with other words in the turn", () => {
    expect(matchCommand("theek hai sir, call khatam karo", ["end"])).toBe("end");
  });

  it("yes counts only for 3 words or fewer (D-12)", () => {
    expect(matchCommand("haan sahi hai", ["yes"])).toBe("yes");
    expect(matchCommand("haan, theek hai, par chai bhi add karo", ["yes"])).toBeNull();
  });

  it("no fuzzy matching", () => {
    expect(matchCommand("aglaa", ["next"])).toBeNull();
    expect(matchCommand("restart", ["start"])).toBeNull();
  });
});
