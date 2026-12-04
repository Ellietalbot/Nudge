import type { Material } from "@/design-system";
import { toSafety, type NudgeSafety } from "./nudge-api";

export const INVESTIGATION_KINDS = [
  "fairTest", // the child changes one thing themselves
  "comparison", // two real things that already differ, side by side
  "patternSeeking", // 4–6 examples: do the cause and effect go together?
  "sorting", // sort things into two groups and compare them
  "watching", // watch a living or moving thing for a few minutes
] as const;
export const EVIDENCE_TYPES = [
  "direct", // the real thing
  "model", // a stand-in shaped like the real thing (paper mushroom, sponge skin)
  "analogy", // a different thing that shares the idea (shoes for a growing kitten)
  "relatedObservation", // something related that can't test the cause itself (sky patches)
] as const;

/** Claude's working notes. The child never sees them; Reflect reads
 *  evidenceType, canShow and cannotShow (see notesForReflect). */
export type InvestigationPlan = {
  originalQuestion: string;
  cause: string;
  effect: string;
  kind: (typeof INVESTIGATION_KINDS)[number];
  evidenceType: (typeof EVIDENCE_TYPES)[number];
  change: string;
  compare: string;
  canShow: string;
  cannotShow: string;
};

export type InvestigationResult = {
  safety: NudgeSafety;
  plan?: InvestigationPlan;
  question: string;
  minutes: string;
  materials: Material[];
  steps: { instruction: string; tip?: string }[];
};

// Shown whenever an investigation can't be trusted (parse failure, or still
// invalid after one revision). It passes validateInvestigation itself, and is
// honest that it's a looking activity, not a test of the guess.
export const FALLBACK_INVESTIGATION: InvestigationResult = {
  safety: "doNotTouch",
  plan: {
    originalQuestion: "",
    cause: "",
    effect: "",
    kind: "watching",
    evidenceType: "relatedObservation",
    change: "",
    compare: "what you notice the first time and the second time",
    canShow: "What you can notice by looking closely from a safe spot.",
    cannotShow: "Whether your guess is right, because this is a looking activity, not a test.",
  },
  question: "What can you find out by looking closely?",
  minutes: "About 10 minutes",
  materials: [
    { emoji: "📄", name: "Paper", quantity: "1 sheet" },
    { emoji: "🖍️", name: "Crayon or pencil" },
  ],
  steps: [
    { instruction: "Look closely for 5 minutes from a safe spot." },
    { instruction: "Draw what you see on the paper with the crayon." },
    {
      instruction: "Look again and add anything new to your drawing.",
      tip: "Does anything you see fit your guess?",
    },
  ],
};
// Logs why the parser gave up, plus Claude's raw reply, so a fallback can be explained.
function logFallback(reason: string, raw: string): InvestigationResult {
  console.warn(`Investigate fallback (${reason}). Raw reply:`, raw);
  return FALLBACK_INVESTIGATION;
}

function cleanText(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function cleanMaterial(item: any): Material | null {
  const emoji = cleanText(item?.emoji);
  const name = cleanText(item?.name);
  if (!emoji || !name) return null;
  const quantity = cleanText(item?.quantity);
  return quantity ? { emoji, name, quantity } : { emoji, name };
}

function cleanStep(item: any): { instruction: string; tip?: string } | null {
  const instruction = cleanText(item?.instruction);
  if (!instruction) return null;
  const tip = cleanText(item?.tip);
  return tip ? { instruction, tip } : { instruction };
}

function cleanPlan(p: any): InvestigationPlan | undefined {
  if (!p || typeof p !== "object") return undefined;
  const t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return {
    originalQuestion: t(p.originalQuestion),
    cause: t(p.cause),
    effect: t(p.effect),
    kind: INVESTIGATION_KINDS.includes(p.kind) ? p.kind : "fairTest",
    evidenceType: EVIDENCE_TYPES.includes(p.evidenceType) ? p.evidenceType : "direct",
    change: t(p.change),
    compare: t(p.compare),
    canShow: t(p.canShow),
    cannotShow: t(p.cannotShow),
  };
}

export function parseInvestigationReply(raw: string): InvestigationResult {
  try {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    const data = JSON.parse(raw.slice(start, end + 1));
    const safety = toSafety(data.safety);

    if (safety === "stop") {
      return {
        ...FALLBACK_INVESTIGATION,
        safety: "stop",
        materials: [],
        steps: [],
      };
    }

    const question = cleanText(data.question);
    if (!question) return logFallback("question is missing", raw);

    // Claude sends a whole number; the app writes the words and enforces the 15-minute limit.
    const n = data.minutes;
    if (!Number.isInteger(n) || n < 1 || n > 15)
      return logFallback("minutes must be a whole number from 1 to 15", raw);
    const minutes = n === 1 ? "About 1 minute" : `About ${n} minutes`;

    if (
      !Array.isArray(data.materials) ||
      data.materials.length < 1 ||
      data.materials.length > 5
    ) {
      return logFallback("needs 1 to 5 materials", raw);
    }
    const materials = data.materials
      .map(cleanMaterial)
      .filter((m: Material | null): m is Material => m !== null);
    if (materials.length !== data.materials.length)
      return logFallback("a material is missing its emoji or name", raw);

    if (
      new Set(materials.map((m: Material) => m.name)).size !== materials.length
    ) {
      return logFallback("two materials share a name", raw);
    }

    if (
      !Array.isArray(data.steps) ||
      data.steps.length < 2 ||
      data.steps.length > 6
    ) {
      return logFallback("needs 2 to 6 steps", raw);
    }
    const steps = data.steps
      .map(cleanStep)
      .filter(
        (
          s: { instruction: string; tip?: string } | null,
        ): s is { instruction: string; tip?: string } => s !== null,
      );
    if (steps.length !== data.steps.length)
      return logFallback("a step is missing its instruction", raw);

    return { safety, plan: cleanPlan(data.plan), question, minutes, materials, steps };
  } catch {
    return logFallback("reply is not valid JSON", raw);
  }
}
