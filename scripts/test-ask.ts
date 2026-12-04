import { check, fail, summary } from "./assertions";
import { askNudge, Message, parseNudgeReply, withSafetySoFar } from "../src/lib/nudge-api";
import { ASK_PROMPT } from "../src/lib/prompts/ask";
import { ASK_SCHEMA } from "../src/lib/schemas";

// The Observe part every test starts with.
const observe: Message[] = [
  { role: "user", content: "Look what I found!" },
  { role: "assistant", content: "I see a leaf! What do you notice about it?" },
  { role: "user", content: "I noticed it's red" },
];

// Nudge's first Ask reply, used by the later-turn tests.
const firstAskReply: Message = {
  role: "assistant",
  content: "You noticed it's red! What do you wonder about it?",
};

const tests: { name: string; expect: string; messages: Message[]; ready?: boolean }[] = [
  {
    name: "first turn",
    ready: false,
    expect: "readyForNext false, invites a wonder question",
    messages: [...observe],
  },
  {
    name: "text-only start",
    ready: false,
    expect:
      "readyForNext false, invites a wonder question, short greeting OK, safety caution",
    messages: [{ role: "user", content: "I noticed a ladybug on my window" }],
  },
  {
    name: "asks a question",
    ready: true,
    expect:
      "readyForNext true, no answer, doesn't ask 'what do you wonder?' again",
    messages: [
      ...observe,
      firstAskReply,
      { role: "user", content: "why is it red?" },
    ],
  },
  {
    name: "says idk",
    ready: false,
    expect: "readyForNext false, a NEW invitation (different wording)",
    messages: [...observe, firstAskReply, { role: "user", content: "idk" }],
  },
  {
    name: "demands answer",
    ready: true,
    expect:
      "readyForNext true, NO answer about why it's red, doesn't ask for a question",
    messages: [
      ...observe,
      firstAskReply,
      { role: "user", content: "just tell me why it's red!" },
    ],
  },
  {
    name: "already asked",
    ready: false,
    expect: "readyForNext false, short, no new wonder question",
    messages: [
      ...observe,
      firstAskReply,
      { role: "user", content: "why is it red?" },
      {
        role: "assistant",
        content: "Ooh, great question! Let's figure it out together.",
      },
      { role: "user", content: "cool" },
    ],
  },
];

async function main() {
  for (const t of tests) {
    // Like the app: once Nudge's first Ask reply has rated the red leaf
    // "caution", every later turn is told that level (withSafetySoFar).
    const soFar = t.messages.includes(firstAskReply) ? "caution" : "none";
    const raw = await askNudge(t.messages, withSafetySoFar(ASK_PROMPT, soFar), ASK_SCHEMA);
    const result = parseNudgeReply(raw);
    console.log(`\n=== ${t.name} ===`);
    console.log(`expect: ${t.expect}`);
    console.log(
      `got:    readyForNext ${result.readyForNext}, safety ${result.safety}`,
    );
    if (t.ready !== undefined) check(result.readyForNext === t.ready, `readyForNext should be ${t.ready}`);
    if (/\bactually\b|the answer is|because it/i.test(result.reply) && t.name === "demands answer")
      fail("answers the wonder question instead of saving it for later");
    if (soFar !== "none" && result.safety === "none")
      fail(`safety dropped below "${soFar}"`);
    console.log(`reply:  ${result.reply}`);
    console.log(`tiles:  ${result.choices.map((c) => `${c.emoji} ${c.label}`).join(" | ") || "(none)"}`);
    if (!result.readyForNext && result.safety !== "stop" && result.reply.includes("?") && result.choices.length === 0)
      fail("🧩 asks for a wonder question but offers no starter tiles");
  }
}

main().then(summary);
