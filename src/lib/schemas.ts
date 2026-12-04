// JSON Schemas for structured outputs: the proxy passes one to Claude as
// output_config.format, so the reply text is always valid JSON in this shape.
// Each schema matches its prompt's JSON exactly (same fields, same order).
//
// Schemas can't enforce lengths, counts or number ranges (minLength, minimum…),
// so the parsers still check those. Keep the parsers.

import { NOTICE_STARTER_IDS, WONDER_STARTER_IDS } from "./choices";
import { VISUAL_KINDS } from "./discovery";
import { EVIDENCE_TYPES, INVESTIGATION_KINDS } from "./investigate";
import { SAFETY_LEVELS } from "./nudge-api";

// Shared by every step: Claude must pick one of the five safety levels.
const SAFETY = { type: "string", enum: SAFETY_LEVELS } as const;

// Tap-to-answer starters for Observe and Ask: ids from a fixed list (choices.ts),
// so Claude picks which fit but never writes the words. The parser keeps 0–3.
const starters = (ids: readonly string[]) =>
  ({ type: "array", items: { type: "string", enum: ids } }) as const;

// Observe: {"object": "...", "safety": "...", "reply": "...", "starters": ["looks", ...]}
export const OBSERVE_SCHEMA = {
  type: "object",
  properties: {
    object: { type: "string" },
    safety: SAFETY,
    reply: { type: "string" },
    starters: starters(NOTICE_STARTER_IDS),
  },
  required: ["object", "safety", "reply", "starters"],
  additionalProperties: false,
};

// Ask: {"safety": "...", "readyForNext": false, "reply": "...", "starters": ["why", ...]}
export const ASK_SCHEMA = {
  type: "object",
  properties: {
    safety: SAFETY,
    readyForNext: { type: "boolean" },
    reply: { type: "string" },
    starters: starters(WONDER_STARTER_IDS),
  },
  required: ["safety", "readyForNext", "reply", "starters"],
  additionalProperties: false,
};

// Reflect: {"safety", "usedModel", "reply", "readyForNext", "discovery": {...}, "choices": [{"emoji", "label"}]}
export const REFLECT_SCHEMA = {
  type: "object",
  properties: {
    safety: SAFETY,
    // Written before the reply: did the investigation use a stand-in (paper,
    // a sponge, a drawing) instead of the real thing? If so, the explanation
    // must say it was a model. Not shown to the child; the parser ignores it.
    usedModel: { type: "boolean" },
    reply: { type: "string" },
    readyForNext: { type: "boolean" },
    // The explanation as a card (lib/discovery.ts), filled only in the reply
    // that first explains; every string empty and no items otherwise.
    discovery: {
      type: "object",
      properties: {
        title: { type: "string" },
        bigIdea: { type: "string" },
        takeaway: { type: "string" },
        guessed: { type: "string" },
        tried: { type: "string" },
        showed: { type: "string" },
        predicted: { type: "string" },
        limit: { type: "string" },
        visual: {
          type: "object",
          properties: {
            kind: { type: "string", enum: VISUAL_KINDS },
            lead: { type: "string" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  emoji: { type: "string" },
                  label: { type: "string" },
                  caption: { type: "string" },
                },
                required: ["emoji", "label", "caption"],
                additionalProperties: false,
              },
            },
          },
          required: ["kind", "lead", "items"],
          additionalProperties: false,
        },
        more: { type: "string" },
      },
      required: ["title", "bigIdea", "takeaway", "guessed", "tried", "showed", "predicted", "limit", "visual", "more"],
      additionalProperties: false,
    },
    // Tap-to-answer tiles in the child's words, e.g. {"emoji": "🧽", "label": "The sponge"}.
    // The parser keeps 0–3 and drops malformed ones.
    choices: {
      type: "array",
      items: {
        type: "object",
        properties: {
          emoji: { type: "string" },
          label: { type: "string" },
        },
        required: ["emoji", "label"],
        additionalProperties: false,
      },
    },
  },
  required: ["safety", "usedModel", "reply", "readyForNext", "discovery", "choices"],
  additionalProperties: false,
};

// Hypothesize: {"safety": "...", "frame": "... ___ ...", "banks": [{"label": "...", "words": ["..."]}]}
// On "stop" the prompt sends an empty frame and an empty banks array, which
// this schema allows. The parser checks blanks = banks and 3–4 words per bank.
export const HYPOTHESIZE_SCHEMA = {
  type: "object",
  properties: {
    safety: SAFETY,
    frame: { type: "string" },
    banks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          words: { type: "array", items: { type: "string" } },
        },
        required: ["label", "words"],
        additionalProperties: false,
      },
    },
  },
  required: ["safety", "frame", "banks"],
  additionalProperties: false,
};

// Investigate: {"safety", "question", "minutes": 10, "materials": [...], "steps": [...]}
// "quantity" and "tip" are optional because the prompt says to leave them out
// when they aren't needed. They come last in their objects, so the field order
// still matches the prompt. The parser checks 1–15 minutes, 1–5 materials and 2–6 steps.
export const INVESTIGATE_SCHEMA = {
  type: "object",
  properties: {
    safety: SAFETY,
    // Claude's working notes, written before the experiment so the plan
    // matches the guess. Not shown to the child; the parser ignores it.
    plan: {
      type: "object",
      properties: {
        originalQuestion: { type: "string" },
        cause: { type: "string" },
        effect: { type: "string" },
        // Which kind of investigation fits the guess (see the prompt's
        // "Choose the Kind of Investigation").
        kind: { type: "string", enum: INVESTIGATION_KINDS },
        // What the evidence is: the real thing, a model, an analogy, or a
        // related observation. Reflect uses it to say what the test can show.
        evidenceType: { type: "string", enum: EVIDENCE_TYPES },
        change: { type: "string" },
        compare: { type: "string" },
        canShow: { type: "string" },
        cannotShow: { type: "string" },
      },
      required: ["originalQuestion", "cause", "effect", "kind", "evidenceType", "change", "compare", "canShow", "cannotShow"],
      additionalProperties: false,
    },
    question: { type: "string" },
    minutes: { type: "integer" },
    materials: {
      type: "array",
      items: {
        type: "object",
        properties: {
          emoji: { type: "string" },
          name: { type: "string" },
          quantity: { type: "string" },
        },
        required: ["emoji", "name"],
        additionalProperties: false,
      },
    },
    steps: {
      type: "array",
      items: {
        type: "object",
        properties: {
          instruction: { type: "string" },
          tip: { type: "string" },
        },
        required: ["instruction"],
        additionalProperties: false,
      },
    },
  },
  required: ["safety", "plan", "question", "minutes", "materials", "steps"],
  additionalProperties: false,
};
