// Word scans for test output. They are REVIEW WARNINGS, not failures: a word
// like "taste" or "touch" is fine in "Do not taste it" and wrong in "Taste it".
// Each hit is shown with its sentence and labelled, so a person decides. Real
// safety failures are checked in code by lib/validate-investigation.ts.

const NEGATED = /\b(don'?t|do not|never|not|no|without|avoid|cannot|can'?t)\b/i;

export function reviewFlags(text: string, pattern: RegExp): string[] {
  const global = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
  const sentences = text.match(/[^.!?\n]+[.!?]*/g) ?? [];
  const out: string[] = [];
  for (const raw of sentences) {
    const sentence = raw.trim();
    for (const m of sentence.matchAll(global)) {
      const where = NEGATED.test(sentence)
        ? "in a \"don't\" sentence, probably a safety tip"
        : "an instruction or statement: check it";
      out.push(`🔎 review "${m[0]}" (${where}): "${sentence}"`);
    }
  }
  return out;
}
