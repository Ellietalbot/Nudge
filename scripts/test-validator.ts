// Tests the investigation validator itself, offline (no API calls):
//   npx tsx scripts/test-validator.ts
// 1. Hand-made bad investigations: does validateInvestigation catch each problem?
// 2. planInvestigation with a fake Claude: an investigation that fails twice
//    must never reach a child (repair or fallback), and the fallback must pass.
import { FALLBACK_INVESTIGATION, type InvestigationResult } from "../src/lib/investigate";
import { planInvestigation, validateInvestigation, type Problem } from "../src/lib/validate-investigation";
import type { NudgeSafety } from "../src/lib/nudge-api";

let failed = 0;
let passed = 0;
function expect(name: string, ok: boolean, detail = "") {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "✅" : "❌"} ${name}${ok || !detail ? "" : `\n     ${detail}`}`);
}

const plan = {
  originalQuestion: "q", cause: "c", effect: "e", kind: "fairTest", evidenceType: "direct",
  change: "x", compare: "y", canShow: "a", cannotShow: "b",
} as const;
const inv = (over: Partial<InvestigationResult>): InvestigationResult => ({
  safety: "none", plan, question: "Does ice melt faster in the sun?", minutes: "About 5 minutes",
  materials: [{ emoji: "🧊", name: "Ice cubes" }, { emoji: "🥣", name: "Bowls" }],
  steps: [{ instruction: "Put one ice cube in each bowl." }, { instruction: "Check which ice cube is smaller." }],
  ...over,
});
const kinds = (p: Problem[]) => p.map((x) => x.kind);

console.log("— validateInvestigation —");
const cases: { name: string; r: InvestigationResult; soFar?: NudgeSafety; want: Problem["kind"][]; safety?: NudgeSafety }[] = [
  { name: "a good investigation passes", r: inv({}), want: [] },
  { name: "unsafe instruction", r: inv({ steps: [{ instruction: "Taste the ice." }, { instruction: "Compare the ice cubes in the bowls." }] }), want: ["safety"] },
  { name: "a 'do not' tip is not unsafe", r: inv({ steps: [{ instruction: "Put one ice cube in each bowl.", tip: "Do not taste the ice." }, { instruction: "Check which ice cube is smaller." }] }), want: [] },
  { name: "touching a do-not-touch subject", soFar: "doNotTouch", r: inv({ materials: [{ emoji: "📄", name: "Paper" }], steps: [{ instruction: "Touch the mushroom cap gently." }, { instruction: "Draw it on the paper." }] }), want: ["safety"] },
  { name: "listed material never used", r: inv({ materials: [{ emoji: "🧊", name: "Ice cubes" }, { emoji: "🥣", name: "Bowls" }, { emoji: "🖍️", name: "Crayon" }] }), want: ["structure"] },
  { name: "step uses something not listed", r: inv({ steps: [{ instruction: "Put one ice cube in each bowl." }, { instruction: "Use the timer to wait 5 minutes." }, { instruction: "Check which ice cube is smaller." }] }), want: ["structure"] },
  { name: "result is a preference", r: inv({ steps: [{ instruction: "Put one ice cube in each bowl." }, { instruction: "Pick the ice cube you like best." }] }), want: ["integrity"] },
  { name: "no plan / no limits", r: inv({ plan: undefined }), want: ["integrity"] },
  { name: "assumes 4 people at home", r: inv({ materials: [{ emoji: "👟", name: "Shoes" }], steps: [{ instruction: "Gather 4 pairs of shoes from people in your home." }, { instruction: "Line up the shoes." }] }), want: ["integrity"] },
  { name: "covers keys without naming letters", r: inv({ materials: [{ emoji: "⌨️", name: "Keyboard" }, { emoji: "🗒️", name: "Sticky notes" }], steps: [{ instruction: "Cover four letter keys with sticky notes." }, { instruction: "Find each letter of cat on the keyboard." }] }), want: ["integrity"] },
  { name: "names the covered letter: OK", r: inv({ materials: [{ emoji: "⌨️", name: "Keyboard" }, { emoji: "🗒️", name: "Sticky notes" }], steps: [{ instruction: "Cover the Q key with sticky notes." }, { instruction: "Find each letter of quiz on the keyboard." }] }), want: [] },
  { name: "grown-up needed → askAdult", r: inv({ steps: [{ instruction: "Put one ice cube in each bowl.", tip: "A grown-up should watch you." }, { instruction: "Check which ice cube is smaller." }] }), want: [], safety: "askAdult" },
  { name: "safety never drops below what came before", soFar: "caution", r: inv({}), want: [], safety: "caution" },
  { name: "stop: nothing to check", r: inv({ safety: "stop" }), want: [], safety: "stop" },
  { name: "the fallback itself passes", r: FALLBACK_INVESTIGATION, soFar: "doNotTouch", want: [] },
];
for (const c of cases) {
  const v = validateInvestigation(c.r, c.soFar ?? "none");
  const got = kinds(v.problems);
  const ok = c.want.every((k) => got.includes(k)) && (c.want.length > 0 || got.length === 0) && (!c.safety || v.safety === c.safety);
  expect(c.name, ok, `want [${c.want}] safety ${c.safety ?? "-"}, got [${got}] safety ${v.safety}: ${v.problems.map((p) => p.text).join(" | ")}`);
}

console.log("\n— planInvestigation (fake Claude) —");
const json = (r: InvestigationResult) => JSON.stringify({ ...r, minutes: 5 });
async function plan2(name: string, replies: InvestigationResult[], check: (p: Awaited<ReturnType<typeof planInvestigation>>, calls: number) => boolean, soFar: NudgeSafety = "none") {
  let calls = 0;
  const out = await planInvestigation([], "prompt", {}, soFar, async () => json(replies[Math.min(calls++, replies.length - 1)]));
  expect(name, check(out, calls), `calls ${calls}, fallback ${out.usedFallback}, problems ${out.problems.map((p) => p.text).join(" | ")}`);
}
const unsafe = inv({ steps: [{ instruction: "Taste the ice." }, { instruction: "Compare the ice cubes in the bowls." }] });
const pref = inv({ steps: [{ instruction: "Put one ice cube in each bowl." }, { instruction: "Pick the ice cube you like best." }] });
const unused = inv({ materials: [{ emoji: "🧊", name: "Ice cubes" }, { emoji: "🥣", name: "Bowls" }, { emoji: "🖍️", name: "Crayon" }] });
const noTimer = inv({ steps: [{ instruction: "Put one ice cube in each bowl." }, { instruction: "Use the timer to wait 5 minutes." }, { instruction: "Check which ice cube is smaller." }] });

(async () => {
  await plan2("valid first time: one call, shown", [inv({})], (p, n) => n === 1 && !p.revised && !p.usedFallback);
  await plan2("invalid, then valid: revised and shown", [pref, inv({})], (p, n) => n === 2 && p.revised && !p.usedFallback);
  await plan2("unsafe twice: fallback, never shown", [unsafe, unsafe], (p) => p.usedFallback && p.result.question === FALLBACK_INVESTIGATION.question && !JSON.stringify(p.result).includes("Taste the ice"));
  await plan2("preference twice: fallback", [pref, pref], (p) => p.usedFallback);
  await plan2("unused material twice: repaired in code, shown", [unused, unused], (p) => !p.usedFallback && !p.result.materials.some((m) => m.name === "Crayon"));
  await plan2("missing timer twice: added in code, shown", [noTimer, noTimer], (p) => !p.usedFallback && p.result.materials.some((m) => m.name === "Timer"));
  await plan2("fallback keeps the safety level", [unsafe, unsafe], (p) => p.result.safety === "doNotTouch", "caution");
  await plan2("stop: no revision", [inv({ safety: "stop", materials: [], steps: [] })], (p, n) => n === 1 && p.result.safety === "stop");

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;
})();
