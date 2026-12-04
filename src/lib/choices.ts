// Tap-to-answer choices shown under Nudge's question (see AnswerCard).
//
// Two kinds:
//   answer   a whole answer in the child's words ("The sponge"). Tapping sends it.
//   starter  the start of a sentence ("I wonder why…"). Tapping opens the text box
//            with the starter in front, and the child finishes the sentence.
//
// Observe and Ask may only pick starters from the fixed lists below (by id), so
// Nudge can never put an idea, feature or question in the child's mouth there.
// Reflect writes its own answer choices, because by then there is a real result
// to ask about ("Which one bounced back up?").

export type Choice = {
  emoji: string;
  /** What the tile says, in the child's words. Starters end with "…". */
  label: string;
  /** Set for starters: the words put in front of the text box. */
  starter?: string;
};

function starter(emoji: string, words: string): Choice {
  return { emoji, label: `${words}…`, starter: words };
}

/** The general noticing tile. The app always shows it first under Observe's
 *  "What do you notice?", so Claude never has to pick it. */
export const I_SEE = starter("👀", "I see");

/** Ways of noticing, for "What do you notice?" (Observe's reply). */
export const NOTICE_STARTERS = {
  looks: starter("🎨", "It looks"),
  feels: starter("✋", "It feels"),
  sounds: starter("👂", "It sounds"),
  smells: starter("👃", "It smells"),
  moves: starter("🏃", "It moves"),
  like: starter("💭", "It's like"),
} as const;

/** Ways of wondering, for "What do you wonder?" (Ask). */
export const WONDER_STARTERS = {
  why: starter("❓", "I wonder why"),
  how: starter("⚙️", "I wonder how"),
  what: starter("🤔", "I wonder what"),
  whatIf: starter("✨", "What if"),
  where: starter("📍", "I wonder where"),
  when: starter("⏰", "I wonder when"),
} as const;

export const NOTICE_STARTER_IDS = Object.keys(NOTICE_STARTERS) as (keyof typeof NOTICE_STARTERS)[];
export const WONDER_STARTER_IDS = Object.keys(WONDER_STARTERS) as (keyof typeof WONDER_STARTERS)[];

const ALL_STARTERS: Record<string, Choice> = { ...NOTICE_STARTERS, ...WONDER_STARTERS };

/** The most tiles under one question. The screen adds "I'm not sure" and "Tell Nudge". */
export const MAX_CHOICES = 3;
const MAX_LABEL = 40;

/** Starter ids from Claude → tiles. Unknown ids and repeats are dropped. */
export function startersFrom(value: unknown): Choice[] {
  if (!Array.isArray(value)) return [];
  const ids = [...new Set(value.filter((v): v is string => typeof v === "string"))];
  return ids
    .map((id) => ALL_STARTERS[id])
    .filter((c): c is Choice => !!c)
    .slice(0, MAX_CHOICES);
}

/** Observe's tiles: "I see…" first, then up to two that Claude picked. */
export function withISee(choices: Choice[]): Choice[] {
  return [I_SEE, ...choices.filter((c) => c.label !== I_SEE.label)].slice(0, MAX_CHOICES);
}

/** Reflect's own answer choices → tiles. Anything malformed is dropped. */
export function answerChoicesFrom(value: unknown): Choice[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: Choice[] = [];
  for (const item of value) {
    const emoji = typeof item?.emoji === "string" ? item.emoji.trim() : "";
    const label = typeof item?.label === "string" ? item.label.trim() : "";
    // An emoji is a few code units at most; a long "emoji" is words in the wrong field.
    if (!emoji || emoji.length > 8 || !label || label.length > MAX_LABEL) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ emoji, label });
  }
  return out.slice(0, MAX_CHOICES);
}
