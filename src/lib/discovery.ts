// The structured "what I found out" that Reflect sends with its explanation,
// instead of one long paragraph. It fills two places:
//   - the illustrated explanation card in the chat (ExplanationCard)
//   - the discovery story on the "You did it!" screen and in the journal (DiscoveryStory)
//
// Word limits live in the Reflect prompt; the parser only throws away a card
// that is missing its core parts, so a long field still shows rather than
// losing the explanation. scripts/test-reflect.ts flags anything over the limits.

export const VISUAL_KINDS = [
  "sequence", // 2–4 steps in order: push down → squishes → let go → pops up
  "beforeAfter", // exactly 2: how it was, how it is now
  "compare", // 2–3 things side by side
  "causeEffect", // exactly 2: this happens → so this happens
  "labels", // 2–4 parts of one thing, each with what it does
] as const;
export type VisualKind = (typeof VISUAL_KINDS)[number];

export type VisualItem = {
  emoji: string;
  /** 1–3 words: "Push down" */
  label: string;
  /** Up to about 8 words: "The rubber dome squishes." */
  caption: string;
};

export type Discovery = {
  /** 3–8 words, the wonder question: "Why do keys pop back up?" */
  title: string;
  /** 3–8 words, the headline: "Springy things pop back into shape!" */
  bigIdea: string;
  /** 10–20 words, the simple answer ("Did you know?"). */
  takeaway: string;
  /** 1 sentence, the child's guess in their words: "There's a tiny spring under the key." */
  guessed: string;
  /** 1 sentence: "Making a pretend key with a sponge and paper." */
  tried: string;
  /** 1 sentence, what THEIR test showed (says so when it was a pretend version). May be empty. */
  showed: string;
  /** 1 sentence, what the child THOUGHT would happen when they skipped the test.
   *  Never a result: "tried" and "showed" stay empty when this is set. */
  predicted: string;
  /** "Something to remember": 1 kid sentence on what the test CAN'T tell us.
   *  Required when the evidence was a model, analogy or related observation
   *  (enforceLimit fills it in from the plan if Claude left it out). */
  limit: string;
  visual: { kind: VisualKind; lead: string; items: VisualItem[] };
  /** 1–3 short sentences for "Tell me more!". May be empty. */
  more: string;
};

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Claude's "discovery" field → a card, or null when it's empty or unusable. */
export function parseDiscovery(value: unknown): Discovery | null {
  if (!value || typeof value !== "object") return null;
  const d = value as Record<string, unknown>;
  const v = (d.visual ?? {}) as Record<string, unknown>;
  const items: VisualItem[] = (Array.isArray(v.items) ? v.items : [])
    .map((i: Record<string, unknown>) => ({
      emoji: text(i?.emoji),
      label: text(i?.label),
      caption: text(i?.caption),
    }))
    .filter((i) => i.emoji && i.emoji.length <= 8 && i.label)
    .slice(0, 4);
  const kind = VISUAL_KINDS.includes(v.kind as VisualKind)
    ? (v.kind as VisualKind)
    : "sequence";
  const card: Discovery = {
    title: text(d.title),
    bigIdea: text(d.bigIdea),
    takeaway: text(d.takeaway),
    guessed: text(d.guessed),
    tried: text(d.tried),
    showed: text(d.showed),
    predicted: text(d.predicted),
    limit: text(d.limit),
    // Two-part layouts need exactly two items; with more, show them as steps.
    visual: {
      kind:
        (kind === "beforeAfter" || kind === "causeEffect") && items.length !== 2
          ? "sequence"
          : kind,
      lead: text(v.lead),
      items,
    },
    more: text(d.more),
  };
  // A prediction is never a result: if both came back, keep only the prediction.
  if (card.predicted) {
    card.tried = "";
    card.showed = "";
  }
  if (!card.bigIdea || !card.takeaway || card.visual.items.length < 2) return null;
  return card;
}

/** The whole card as plain words: what Claude sees in later turns, what the
 *  journal's chat keeps, and what Read to me says. */
export function discoveryWords(d: Discovery): string {
  const steps = d.visual.items
    .map((i) => [i.label, i.caption].filter(Boolean).join(": "))
    .map((step) => (/[.!?]$/.test(step) ? step : `${step}.`))
    .join(" ");
  return [d.bigIdea, d.takeaway, d.visual.lead, steps, d.showed, d.predicted && `You predicted: ${d.predicted}`, d.limit, d.more]
    .filter(Boolean)
    .map((s) => (/[.!?]$/.test(s) ? s : `${s}.`))
    .join(" ");
}

/** A test that used a model, an analogy or a related observation must say what
 *  it can't tell us. If Claude left "limit" empty, write it from the plan's
 *  cannotShow, so the limit always reaches the child. */
export function enforceLimit(
  card: Discovery,
  plan: { evidenceType: string; cannotShow: string } | undefined,
): Discovery {
  if (card.limit || !plan || plan.evidenceType === "direct" || !plan.cannotShow) return card;
  const what = plan.cannotShow.trim().replace(/[.!]+$/, "");
  return { ...card, limit: `Our test can't tell us ${what.charAt(0).toLowerCase()}${what.slice(1)}.` };
}

export const countWords = (s: string) => s.split(/\s+/).filter(Boolean).length;
