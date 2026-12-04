import { answerChoicesFrom, startersFrom, type Choice } from "./choices";
import { parseDiscovery, type Discovery } from "./discovery";
import type { InvestigationPlan } from "./investigate";
import { notesForReflect } from "./investigation-notes";

export type TextBlock = { type: "text"; text: string };
type ImageBlock = {
  type: "image";
  source: {
    type: "base64";
    media_type: "image/jpeg";
    data: string;
  };
};
type ContentBlock = TextBlock | ImageBlock;
export type Message = {
  role: "user" | "assistant";
  content: string | ContentBlock[];
  /** Tap-to-answer tiles for this Nudge question. App-only: never sent to Claude. */
  choices?: Choice[];
  /** Reflect's explanation card. App-only. When set, `content` holds the card's
   *  words too (so Claude and the journal keep the whole explanation), and the
   *  chat shows `intro` in the bubble with the card under it. */
  discovery?: { intro: string; card: Discovery };
  /** The investigation's plan, on its "Let's test it!" message. App-only;
   *  Reflect sends notesForReflect(plan) to Claude with it. */
  investigation?: InvestigationPlan;
};

export type NudgeErrorKind = "offline" | "timeout" | "server";

export class NudgeError extends Error {
  kind: NudgeErrorKind;
  constructor(kind: NudgeErrorKind, message?: string) {
    super(message ?? kind);
    this.kind = kind;
  }
}

export async function askNudge(
  messages: Message[],
  system?: string,
  schema?: object,
): Promise<string> {
  const url = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/claude-proxy`;
  const apiKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (
    !process.env.EXPO_PUBLIC_SUPABASE_URL ||
    !process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    throw new Error(
      "Missing Supabase URL or API key in environment variables.",
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  let gotResponse = false;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        apikey: `${apiKey}`,
        "content-type": "application/json",
      },
      // Only role and content go to Claude; `choices` is the app's own.
      body: JSON.stringify({
        // An investigation message also carries its notes for Claude.
        messages: messages.map(({ role, content, investigation }) => ({
          role,
          content:
            investigation && typeof content === "string"
              ? `${content}\n\n${notesForReflect(investigation)}`
              : content,
        })),
        system,
        schema,
      }),
      signal: controller.signal,
    });
    gotResponse = true;

    if (!res.ok) {
      // The proxy's error body says why (e.g. which auth check failed).
      const detail = await res.text().catch(() => "");
      throw new NudgeError(
        "server",
        `Proxy returned ${res.status}${detail ? `: ${detail.slice(0, 500)}` : ""}`,
      );
    }

    const data = await res.json();
    return data.text;
  } catch (err) {
    if (err instanceof NudgeError) {
      throw err;
    } else if (controller.signal.aborted) {
      throw new NudgeError("timeout", "Request timed out.");
    } else if (!gotResponse) {
      throw new NudgeError("offline", (err as Error)?.message);
    } else {
      throw new NudgeError(
        "server",
        (err as Error)?.message ?? "Unknown error",
      );
    }
  } finally {
    clearTimeout(timeoutId);
  }
}

export type NudgeSafety =
  | "none"
  | "caution"
  | "askAdult"
  | "doNotTouch"
  | "stop";

export type NudgeResult = {
  object?: string;
  safety: NudgeSafety;
  reply: string;
  readyForNext: boolean;
  /** Tiles to show under the reply. Empty when moving on or when safety is "stop". */
  choices: Choice[];
  /** Reflect's explanation card, only in the reply that first explains. */
  discovery: Discovery | null;
};

export const SAFETY_LEVELS: NudgeSafety[] = [
  "none",
  "caution",
  "askAdult",
  "doNotTouch",
  "stop",
];

// Turns whatever Claude sent as "safety" into one of our five levels.
// Structured outputs may change an enum's capitalization ("askadult"), so match
// case-insensitively and return our own spelling. Anything else → "doNotTouch".
export function toSafety(value: unknown): NudgeSafety {
  const text = typeof value === "string" ? value.toLowerCase() : "";
  return (
    SAFETY_LEVELS.find((level) => level.toLowerCase() === text) ?? "doNotTouch"
  );
}

// The level this exploration has already reached, added to a step's prompt so
// Claude can't quietly drop a warning in a later turn (for example a ladybug
// going from "caution" back to "none" once the child stops mentioning it).
// The app never lowers the level either (raiseSafety). Nothing is added for
// "none", so most explorations keep using the cached prompt unchanged.
export function withSafetySoFar(prompt: string, level: NudgeSafety): string {
  if (level === "none") return prompt;
  return `${prompt}

## Safety So Far

Earlier in this exploration, the safety level reached "${level}". Your "safety" must be "${level}" or more cautious, never lower, even if the latest message doesn't mention the hazard. Keep any warning that level needs in your reply.`;
}

export function saferOf(a: NudgeSafety, b: NudgeSafety): NudgeSafety {
  return SAFETY_LEVELS.indexOf(a) >= SAFETY_LEVELS.indexOf(b) ? a : b;
}

const FALLBACK_REPLY =
  "Let's look closely without touching! What do you notice?";

// Reflect's fallback: the Observe one ("What do you notice?") makes no sense mid-Reflect.
export const REFLECT_FALLBACK_REPLY =
  "Oops, I got a little mixed up! Can you tell me that again?";

export function parseNudgeReply(
  raw: string,
  fallbackReply: string = FALLBACK_REPLY,
): NudgeResult {
  try {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    const data = JSON.parse(raw.slice(start, end + 1));
    const safety = toSafety(data.safety);
    const reply =
      typeof data.reply === "string" && data.reply.trim()
        ? data.reply
        : fallbackReply;

    const readyForNext = data.readyForNext === true;
    // No tiles when the child should stop, or when the one way forward is the
    // big next-step button. A fallback reply gets none either: they wouldn't fit it.
    const choices =
      safety === "stop" || readyForNext || reply === fallbackReply
        ? []
        : data.starters !== undefined
          ? startersFrom(data.starters)
          : answerChoicesFrom(data.choices);

    return {
      ...(data.object != null ? { object: String(data.object) } : {}),
      safety,
      reply,
      readyForNext,
      choices,
      discovery:
        readyForNext && safety !== "stop" ? parseDiscovery(data.discovery) : null,
    };
  } catch {
    return {
      safety: "doNotTouch",
      reply: fallbackReply,
      readyForNext: false,
      choices: [],
      discovery: null,
    };
  }
}
