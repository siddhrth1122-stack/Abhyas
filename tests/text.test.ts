import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// AC-8: no file under src/ or README.md contains an em-dash (U+2014) or an emoji.
const root = path.join(__dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

describe("text rules", () => {
  it("has no em-dash or emoji in src/ or README.md", () => {
    const targets = files(path.join(root, "src"));
    const readme = path.join(root, "README.md");
    if (existsSync(readme)) targets.push(readme);
    const bad = targets.filter((f) => /—|\p{Extended_Pictographic}/u.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
