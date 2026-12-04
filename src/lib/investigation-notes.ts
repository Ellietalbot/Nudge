import type { InvestigationPlan } from "./investigate";

// Kept apart from investigate.ts so nudge-api.ts can use it without an import cycle.

const EVIDENCE_WORDS: Record<InvestigationPlan["evidenceType"], string> = {
  direct: "the real thing",
  model: "a model (a pretend version of the real thing)",
  analogy: "an analogy (different things that share the idea)",
  relatedObservation: "a related observation (it can't test the cause itself)",
};

/** Notes for Reflect, added to the investigation message when it's sent to
 *  Claude (never shown in the chat), so the discovery card stays within what
 *  this investigation can really show. */
export function notesForReflect(plan: InvestigationPlan): string {
  return [
    "[Notes for Nudge, not shown to the child.",
    `Evidence: ${EVIDENCE_WORDS[plan.evidenceType]}.`,
    plan.canShow && `This investigation can show: ${plan.canShow}`,
    plan.cannotShow && `It cannot show: ${plan.cannotShow}`,
  ]
    .filter(Boolean)
    .join(" ") + "]";
}
