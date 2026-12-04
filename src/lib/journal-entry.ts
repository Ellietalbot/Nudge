import type { Message, NudgeSafety, TextBlock } from "./nudge-api";
import type { StepId } from "@/design-system";
import type { StepStarts } from "./exploration-context";
import type { Discovery } from "./discovery";

// One message as the journal stores it: which step, who said it, and the words.
export type ChatLine = {
  step: StepId;
  sender: "child" | "nudge";
  text: string;
};

// Everything one saved exploration needs, one field per column it fills.
export type JournalEntryData = {
  inputType: "photo" | "text";
  photoPath: string | null;
  noticed: string | null; // step_observe.question_text
  nudgeQuestion: string | null; // step_ask.ai_question_text
  childQuestion: string | null; // step_ask.child_question_text
  hypothesis: string | null; // step_hypothesize.hypothesis_text
  experiment: string | null; // step_investigate.experiment_text
  finding: string | null; // step_reflect.finding_text: the card's takeaway, or Nudge's last words
  discovery: Discovery | null; // step_reflect.discovery_json: the explanation card
  safety: NudgeSafety; // journal_entries.safety_level
  chat: ChatLine[];
};

export function messageText(message: Message): string {
  if (typeof message.content === "string") {
    return message.content;
  }
  return message.content
    .filter((block): block is TextBlock => block.type === "text")
    .map((block) => block.text)
    .join(" ");
}

export function stepOf(index: number, stepStarts: StepStarts): StepId {
  let step: StepId = "observe";
  for (const id of ["ask", "hypothesize", "investigate", "reflect"] as const) {
    const start = stepStarts[id];
    // if this step has a start AND the message is at or after it, update `step`
    if (start !== undefined && index >= start) {
      step = id;
    }
  }
  return step;
}

// Turns the exploration into what each table needs. Pure: no database, no phone,
// so scripts/test-journal-entry.ts can check it in Node.
export function buildEntry(
  messages: Message[],
  stepStarts: StepStarts,
  photoUri: string | null,
  safety: NudgeSafety = "none",
): JournalEntryData {
  const chat: ChatLine[] = messages.map((message, index) => ({
    step: stepOf(index, stepStarts),
    sender: message.role === "user" ? "child" : "nudge",
    text: messageText(message),
  }));

  const discovery =
    [...messages].reverse().find((m) => m.discovery)?.discovery?.card ?? null;

  function first(step: StepId, sender: ChatLine["sender"]): string | null {
    return (
      chat.find((l) => l.step === step && l.sender === sender)?.text ?? null
    );
  }

  function last(step: StepId, sender: ChatLine["sender"]): string | null {
    const matches = chat.filter((l) => l.step === step && l.sender === sender);
    return matches[matches.length - 1]?.text ?? null;
  }

  return {
    inputType: photoUri ? "photo" : "text",
    photoPath: photoUri,
    noticed: last("observe", "child"), // "I noticed…", not "Look what I found!"
    nudgeQuestion: first("ask", "nudge"),
    childQuestion: last("ask", "child"), // the question that moved them on
    hypothesis: last("hypothesize", "child"),
    experiment: first("investigate", "nudge"), // "Let's test it!" + the plan
    // The short "Did you know?" answer when there's a card; otherwise the
    // explanation, which comes last.
    finding: discovery?.takeaway ?? last("reflect", "nudge"),
    discovery,
    safety,
    chat,
  };
}

// SQLite saves UTC as "YYYY-MM-DD HH:MM:SS" with no zone; this gives the date in the device's own time zone
export function formatEntryDate(createdAt: string): string {
  const date = new Date(createdAt.replace(" ", "T") + "Z");
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// "Nov 28 | 3:42 PM": the date and time on a grown-up's exploration card.
export function formatEntryDateTime(createdAt: string): string {
  const date = new Date(createdAt.replace(" ", "T") + "Z");
  if (Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${day} | ${time}`;
}

// Turns a saved chat back into what ChatThread draws: the messages, and where
// each step's divider goes. The reverse of buildEntry's `chat`.
export function chatToThread(chat: ChatLine[]): {
  messages: Message[];
  stepStarts: StepStarts;
} {
  const messages: Message[] = chat.map((line) => ({
    role: line.sender === "child" ? "user" : "assistant",
    content: line.text,
  }));

  const stepStarts: StepStarts = {};
  // Each step's divider goes before its first line. Observe has none.
  chat.forEach((line, index) => {
    if (line.step !== "observe" && stepStarts[line.step] === undefined) {
      stepStarts[line.step] = index;
    }
  });
  return { messages, stepStarts };
}

// What the discovery story shows (DiscoveryStory). With a card, its short parts;
// without one (an older entry, or Nudge never explained), the saved words.
export function storyOf(entry: {
  childQuestion: string | null;
  noticed: string | null;
  hypothesis: string | null;
  finding: string | null;
  discovery: Discovery | null;
}) {
  const d = entry.discovery;
  return {
    title: d?.title || entry.childQuestion || entry.noticed || "My discovery",
    guessed: d?.guessed || entry.hypothesis?.replace(/^I think\s+/i, "") || null,
    tried: d?.tried || null,
    showed: d?.showed || null,
    predicted: d?.predicted || null,
    limit: d?.limit || null,
    bigIdea: d?.bigIdea || null,
    takeaway: d?.takeaway || entry.finding,
    more: d?.more || null,
  };
}
