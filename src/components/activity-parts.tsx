import type { Choice } from "@/lib/choices";
import type { Message } from "@/lib/nudge-api";

/** Nudge's current question and its tiles, if Nudge spoke last. */
export function currentQuestion(messages: Message[]): {
  question?: string;
  choices: Choice[];
} {
  const last = messages[messages.length - 1];
  if (last?.role !== "assistant" || typeof last.content !== "string") {
    return { choices: [] };
  }
  return { question: last.content, choices: last.choices ?? [] };
}
