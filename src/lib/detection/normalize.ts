// Text normalisation from spec 4.8. Used for both input text and keywords.

const DEVA_DIGITS = "०१२३४५६७८९";

export function normalize(s: string): string {
  let out = s.normalize("NFC").toLowerCase();
  out = out.replace(/़/g, "").replace(/ँ/g, "ं");
  out = out.replace(/[०-९]/g, (d) => String(DEVA_DIGITS.indexOf(d)));
  out = out.replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ");
  return out.replace(/\s+/g, " ").trim();
}

export function tokens(s: string): string[] {
  const n = normalize(s);
  return n === "" ? [] : n.split(" ");
}

// True if the keyword's normalised tokens appear as a contiguous run of whole tokens in the text tokens.
export function containsKeyword(textTokens: string[], keyword: string): boolean {
  const k = tokens(keyword);
  if (k.length === 0 || k.length > textTokens.length) return false;
  for (let i = 0; i + k.length <= textTokens.length; i++) {
    let ok = true;
    for (let j = 0; j < k.length; j++) {
      if (textTokens[i + j] !== k[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

export function matchesAny(textTokens: string[], keywords: string[]): boolean {
  return keywords.some((kw) => containsKeyword(textTokens, kw));
}
