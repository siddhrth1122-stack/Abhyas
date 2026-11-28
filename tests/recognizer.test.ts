import { describe, expect, it } from "vitest";
import { classifyRecognizerError, createRecognizer } from "../src/lib/voice/recognizer";

// PM-38 (unknown recogniser errors are fatal) and PM-36 (push-to-talk keeps the first press's text),
// with a fake SpeechRecognition.

type Alt = { transcript: string; confidence: number };
class FakeSR {
  static last: FakeSR;
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  lang = "";
  starts = 0;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  onstart: (() => void) | null = null;
  onspeechstart: (() => void) | null = null;
  onspeechend: (() => void) | null = null;
  constructor() {
    FakeSR.last = this;
  }
  start() {
    this.starts++;
    this.onstart?.();
  }
  stop() {
    this.onend?.();
  }
  abort() {
    this.onend?.();
  }
  emit(items: { text: string; isFinal: boolean; confidence?: number }[]) {
    const results = items.map((i) => Object.assign([{ transcript: i.text, confidence: i.confidence ?? 0.9 } as Alt], { isFinal: i.isFinal }));
    this.onresult?.({ results: Object.assign(results, { length: results.length }) });
  }
}

describe("PM-38 recogniser error codes not named in 4.1 are fatal", () => {
  it("classifies an unknown code as generic", () => {
    expect(classifyRecognizerError("language-not-supported")).toBe("generic");
    expect(classifyRecognizerError("bad-grammar")).toBe("generic");
    expect(classifyRecognizerError("no-speech")).toBe("ignore");
    expect(classifyRecognizerError("aborted")).toBe("ignore");
    expect(classifyRecognizerError("network")).toBe("network");
    expect(classifyRecognizerError("not-allowed")).toBe("mic");
  });

  it("does not restart after an unknown error", () => {
    const errors: string[] = [];
    const rec = createRecognizer({ onError: (e) => errors.push(e.kind) }, { ctor: FakeSR as never });
    rec.start("hi-IN");
    const sr = FakeSR.last;
    sr.onerror?.({ error: "language-not-supported" });
    sr.onend?.();
    expect(errors).toEqual(["generic"]);
    expect(sr.starts).toBe(1);
    expect(rec.wanted).toBe(false);
  });
});

describe("PM-36 push-to-talk pressed again within 1200 ms", () => {
  it("the second press continues the turn text of the first press", () => {
    const texts: string[] = [];
    const rec = createRecognizer({ onResult: (r) => texts.push(r.text) }, { ctor: FakeSR as never });
    rec.start("hi-IN"); // PTT_DOWN
    FakeSR.last.emit([{ text: "sorry sir", isFinal: true }]);
    rec.stop(); // PTT_UP
    rec.start("hi-IN", { keepTurn: true }); // PTT_DOWN again within 1200 ms: same turn (4.3)
    FakeSR.last.emit([{ text: "room 2 baje ready hoga", isFinal: true }]);
    expect(texts.at(-1)).toBe("sorry sir room 2 baje ready hoga");
  });
});
