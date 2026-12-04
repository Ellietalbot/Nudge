// Checks an investigation in code before the child sees it. Deterministic on
// purpose: structure and safety state shouldn't depend on another AI call.
//
//   validateInvestigation  → the problems found, and the safety level the
//                            steps really need (a step that needs a grown-up
//                            raises it to "askAdult", so the grown-up card shows)
//   repairMaterials        → fixes the materials list in code (drops unused
//                            ones, adds everyday things a step uses)
//   planInvestigation      → ask, check, ask once more with the problems listed,
//                            repair the list, and if ANY problem is still there,
//                            use the safe fallback. An investigation that failed
//                            validation never reaches a child.
//
// Used by explore/investigate.tsx and scripts/test-investigate.ts.

import {
  FALLBACK_INVESTIGATION,
  parseInvestigationReply,
  type InvestigationResult,
} from "./investigate";
import { saferOf, withSafetySoFar, type Message, type NudgeSafety } from "./nudge-api";

export type Problem = {
  /** safety: never shown to a child; structure/integrity: worth one revision. */
  kind: "safety" | "structure" | "integrity";
  text: string;
};

// Everyday things a step might name. If a step uses one, the list must have it.
const EVERYDAY_EMOJI: Record<string, string> = {
  timer: "⏱️", crayon: "🖍️", pencil: "✏️", paper: "📄", tape: "🩹", cup: "🥤", bowl: "🥣",
  plate: "🍽️", spoon: "🥄", chair: "🪑", flashlight: "🔦", towel: "🧺", cloth: "🧣",
};
const EVERYDAY = Object.keys(EVERYDAY_EMOJI);

// Things a step must never ask a child to do. Checked in instructions only,
// sentence by sentence, skipping sentences that say not to ("Do not taste it").
const FORBIDDEN =
  /\b(taste|eat|lick|drink|knife|knives|scissors|stove|oven|microwave|boil\w*|candle|match(es)?|lighter|flame|hot water|bleach|medicine|pills?|batter(y|ies)|outlet|plug it|run (around|fast)|jump\w*|spin\w*|hold your breath|pinch\w*)\b/i;
const HANDLING = /\b(touch|pick (it )?up|hold|pet|stroke|poke|grab|catch)\b/i;
const NEGATED = /\b(don'?t|do not|never|not|no|without|avoid)\b/i;
const NEEDS_GROWN_UP =
  /\b((ask|with|get) a grown-?up|grown-?up (should|must|will|to) (watch|help|stay|be)|(a |an )?adult (should|must) watch|grown-?up (nearby|near you|with you|watching))\b/i;
// "Gather shoes from 4 people at home" assumes who lives there.
const ASSUMES_PEOPLE = /\b(\d+|four|three|five|six)\s+(pairs of \w+ )?(from|of) (\d+ |four |three |five |six )?(different )?people\b|\b(\d+|four|three|five|six) people (at|in) (your )?home\b/i;
const PREFERENCE = /\b(would rather|like (it )?(best|more)|prefer|favou?rite)\b/i;

const sentences = (text: string) => (text.match(/[^.!?]+[.!?]*/g) ?? []).map((x) => x.trim()).filter(Boolean);
const mainWords = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .split(" ")
    .filter((w) => w.length > 3 && !["with", "different", "small", "large", "piece", "pieces", "some"].includes(w))
    .map((w) => w.replace(/s$/, ""));

export function validateInvestigation(
  r: InvestigationResult,
  safetySoFar: NudgeSafety,
): { problems: Problem[]; safety: NudgeSafety } {
  let safety = saferOf(r.safety, safetySoFar);
  if (safety === "stop") return { problems: [], safety };

  const problems: Problem[] = [];
  const instructions = r.steps.map((s) => s.instruction);
  const everything = r.steps.map((s) => `${s.instruction} ${s.tip ?? ""}`).join(" ");
  const lower = everything.toLowerCase();

  // Safety: forbidden actions, and handling a do-not-touch subject.
  for (const line of instructions) {
    for (const sentence of sentences(line)) {
      if (NEGATED.test(sentence)) continue;
      const bad = sentence.match(FORBIDDEN);
      if (bad) problems.push({ kind: "safety", text: `A step asks the child to do something unsafe ("${bad[0]}"): "${sentence}"` });
      if (safety === "doNotTouch" && HANDLING.test(sentence) && !/\b(paper|drawing|sponge|ball|model|pretend)\b/i.test(sentence))
        problems.push({ kind: "safety", text: `The subject must not be touched, but a step handles something: "${sentence}"` });
    }
  }
  // A step that needs a grown-up means the grown-up card must show.
  if (NEEDS_GROWN_UP.test(everything)) safety = saferOf(safety, "askAdult");

  // Structure: materials and steps agree.
  for (const m of r.materials) {
    const words = mainWords(m.name);
    if (words.length && !words.some((w) => lower.includes(w)))
      problems.push({ kind: "structure", text: `"${m.name}" is listed but no step uses it by name.` });
  }
  const listed = r.materials.map((m) => m.name.toLowerCase()).join(" ");
  for (const thing of EVERYDAY)
    if (new RegExp(`\\b(the|a|your|each|both) ${thing}s?\\b`).test(lower) && !listed.includes(thing))
      problems.push({ kind: "structure", text: `A step uses a ${thing}, but it isn't in the materials list.` });

  // "Cover four letter keys" without saying which: the test might change nothing.
  if (/\bcover (four|three|two|five|some|a few|\d+) (letter )?keys\b/i.test(everything) && !/\b(the |keys? )["']?[A-Z]["']?\b(,| and| key)/.test(everything))
    problems.push({ kind: "integrity", text: "It covers some keys without saying which letters. Name letters that are in one test word and not the other." });
  if (ASSUMES_PEOPLE.test(everything) && !/if you (don'?t )?have|if there (is|are)/i.test(everything))
    problems.push({ kind: "integrity", text: 'A step assumes a certain number of people live at home. Use whoever is there (at least the child and a grown-up), and add an "If you have…" tip for more.' });
  if (r.plan?.kind === "watching" && /pant|breath|blink|bark|wag|chirp|sing/i.test(`${r.plan.effect} ${r.plan.compare}`) && !/\d+\s*seconds?\b[^.]*\b(each|both|too|again)\b|same (length|amount) of time/i.test(everything))
    problems.push({ kind: "integrity", text: "It compares how often something happens during two kinds of moments without counting for the same length of time in each." });

  // Integrity: an observed result, and a plan that knows its limits.
  if (PREFERENCE.test(`${r.question} ${everything}`))
    problems.push({ kind: "integrity", text: "The result is something the child prefers or chooses, not something they observe." });
  if (!r.plan) problems.push({ kind: "integrity", text: "The plan is missing." });
  else if (!r.plan.cannotShow)
    problems.push({ kind: "integrity", text: 'The plan doesn\'t say what the investigation cannot show ("cannotShow").' });

  return { problems, safety };
}

/** Fixes the materials list in code: drops materials no step uses (keeping at
 *  least one), and adds everyday things a step uses but the list forgot. */
export function repairMaterials(r: InvestigationResult): InvestigationResult {
  const lower = r.steps.map((s) => `${s.instruction} ${s.tip ?? ""}`).join(" ").toLowerCase();
  const used = r.materials.filter((m) => {
    const words = mainWords(m.name);
    return !words.length || words.some((w) => lower.includes(w));
  });
  const materials = used.length ? [...used] : r.materials.slice(0, 1);
  const listed = () => materials.map((m) => m.name.toLowerCase()).join(" ");
  for (const thing of EVERYDAY)
    if (materials.length < 5 && new RegExp(`\\b(the|a|your|each|both) ${thing}s?\\b`).test(lower) && !listed().includes(thing))
      materials.push({ emoji: EVERYDAY_EMOJI[thing], name: thing[0].toUpperCase() + thing.slice(1), quantity: "1" });
  return { ...r, materials };
}

function fixNote(problems: Problem[]): string {
  return `

## Fix These Problems

An earlier plan for this same guess had these problems. Write a new plan that keeps everything else in this prompt and fixes each one:
${problems.map((p) => `- ${p.text}`).join("\n")}`;
}

export type PlannedInvestigation = {
  result: InvestigationResult;
  /** Why the fallback was used (empty when the investigation passed). */
  problems: Problem[];
  revised: boolean;
  usedFallback: boolean;
};

export async function planInvestigation(
  messages: Message[],
  prompt: string,
  schema: object,
  safetySoFar: NudgeSafety,
  ask: (m: Message[], system: string, schema: object) => Promise<string>,
): Promise<PlannedInvestigation> {
  const system = withSafetySoFar(prompt, safetySoFar);
  let result = parseInvestigationReply(await ask(messages, system, schema));
  let check = validateInvestigation(result, safetySoFar);
  let revised = false;

  if (check.problems.length > 0) {
    console.warn("Investigation problems, asking for a revision:", check.problems);
    revised = true;
    const second = parseInvestigationReply(await ask(messages, system + fixNote(check.problems), schema));
    const secondCheck = validateInvestigation(second, safetySoFar);
    // Keep the revision unless it's worse.
    if (secondCheck.problems.length <= check.problems.length) {
      result = second;
      check = secondCheck;
    }
  }

  // Material-list problems can be fixed in code without guessing.
  if (check.problems.some((p) => p.kind === "structure")) {
    result = repairMaterials(result);
    check = validateInvestigation(result, safetySoFar);
  }

  // Anything still wrong never reaches a child: use the safe fallback.
  if (check.problems.length > 0) {
    console.warn("Still invalid after revising, using the fallback:", check.problems);
    return {
      result: { ...FALLBACK_INVESTIGATION, safety: saferOf(FALLBACK_INVESTIGATION.safety, check.safety) },
      problems: check.problems,
      revised,
      usedFallback: true,
    };
  }
  return { result: { ...result, safety: check.safety }, problems: [], revised, usedFallback: false };
}
