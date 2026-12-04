// Runs saveExploration against a real SQLite database in memory (Node's built-in
// node:sqlite) with the app's own schema. No phone, no API.
// Run: npx tsx scripts/test-journal-save.ts
import { DatabaseSync } from "node:sqlite";
import type { SQLiteDatabase } from "expo-sqlite";
import {
  getEntryChat,
  getEntrySummary,
  listDashboardEntries,
  listEntries,
  saveExploration,
} from "../src/db/journal";
import { addProfile, adoptFirstChild, listProfiles } from "../src/db/profiles";
import {
  migrationV2,
  migrationV3,
  migrationV4,
  migrationV5,
  schema,
} from "../src/db/schema";
import { saveUsageSession, usageSecondsSince } from "../src/db/usage";
import type { JournalEntryData } from "../src/lib/journal-entry";

let failures = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(
    `${ok ? "✅" : "❌"} ${name} → ${JSON.stringify(actual)}${ok ? "" : ` (expected ${JSON.stringify(expected)})`}`,
  );
}

// A stand-in for expo-sqlite with just the methods journal.ts uses.
function fakeExpoDb(sqlite: DatabaseSync) {
  const txn = {
    async runAsync(sql: string, ...params: (string | number | null)[]) {
      const r = sqlite.prepare(sql).run(...params);
      return {
        lastInsertRowId: Number(r.lastInsertRowid),
        changes: Number(r.changes),
      };
    },
  };
  return {
    runAsync: txn.runAsync,
    async getAllAsync(sql: string, ...params: (string | number | null)[]) {
      return sqlite.prepare(sql).all(...params);
    },
    async getFirstAsync(sql: string, ...params: (string | number | null)[]) {
      return sqlite.prepare(sql).get(...params) ?? null;
    },
    async withExclusiveTransactionAsync(
      task: (t: typeof txn) => Promise<void>,
    ) {
      sqlite.exec("BEGIN");
      try {
        await task(txn);
        sqlite.exec("COMMIT");
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as SQLiteDatabase;
}

const entry: JournalEntryData = {
  inputType: "photo",
  photoPath: "file:///photos/keyboard.jpg",
  noticed: "I noticed the keys have letters",
  nudgeQuestion: "What's a question?",
  childQuestion: "How does the computer know which key I press?",
  hypothesis: "each key has its own spot.",
  experiment: "Let's test it!\n1. Draw four squares",
  finding: "Each key sends its own signal.",
  discovery: null,
  safety: "doNotTouch",
  chat: [
    { step: "observe", sender: "child", text: "Look what I found!" },
    { step: "ask", sender: "nudge", text: "What's a question?" },
    {
      step: "reflect",
      sender: "nudge",
      text: "Didn't that work? It's like magic!",
    }, // apostrophes
  ],
};

async function main() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(schema);
  sqlite.exec(migrationV2);
  sqlite.exec(migrationV3);
  sqlite.exec(migrationV4);
  sqlite.exec(migrationV5);
  const db = fakeExpoDb(sqlite);
  const kid = await addProfile(db, "Ava");

  console.log("\nSaving one exploration");
  const id = await saveExploration(db, entry, kid);
  check("returns the new id", id, 1);
  check(
    "one journal entry",
    sqlite.prepare("SELECT input_type FROM journal_entries").all(),
    [{ input_type: "photo" }],
  );
  check(
    "observe row",
    sqlite
      .prepare(
        "SELECT journal_entry_id, photo_path, question_text FROM step_observe",
      )
      .get(),
    {
      journal_entry_id: 1,
      photo_path: "file:///photos/keyboard.jpg",
      question_text: "I noticed the keys have letters",
    },
  );
  check(
    "reflect row",
    sqlite.prepare("SELECT finding_text FROM step_reflect").get(),
    { finding_text: "Each key sends its own signal." },
  );
  check(
    "investigate result_notes is null",
    sqlite.prepare("SELECT result_notes FROM step_investigate").get(),
    { result_notes: null },
  );
  check(
    "chat in order, apostrophes intact",
    sqlite
      .prepare(
        "SELECT step, sender, message_text FROM chat_messages ORDER BY id",
      )
      .all()
      .map((r: any) => `${r.step}/${r.sender}: ${r.message_text}`),
    [
      "observe/child: Look what I found!",
      "ask/nudge: What's a question?",
      "reflect/nudge: Didn't that work? It's like magic!",
    ],
  );

  console.log("\nA second save gets its own id");
  check(
    "returns 2",
    await saveExploration(
      db,
      {
        ...entry,
        inputType: "text",
        photoPath: null,
        safety: "none",
      },
      kid,
    ),
    2,
  );
  check(
    "two entries",
    sqlite.prepare("SELECT COUNT(*) AS n FROM journal_entries").get(),
    { n: 2 },
  );

  console.log("\nA bad message rolls back the whole save");
  const bad = {
    ...entry,
    chat: [{ step: "lunch", sender: "child", text: "oops" }],
  } as unknown as JournalEntryData;
  let threw = false;
  try {
    await saveExploration(db, bad, kid);
  } catch {
    threw = true;
  }
  check("the save throws", threw, true);
  check(
    "still only two entries (nothing half-saved)",
    sqlite.prepare("SELECT COUNT(*) AS n FROM journal_entries").get(),
    { n: 2 },
  );
  check(
    "no step_observe row for the failed save",
    sqlite.prepare("SELECT COUNT(*) AS n FROM step_observe").get(),
    { n: 2 },
  );

  console.log("\nListing entries");
  const rows = await listEntries(db, kid);
  check("two rows (the failed save isn't there)", rows.length, 2);
  // Both saves happen in the same second, so this tests the `e.id DESC` tie-breaker.
  check(
    "newest first",
    rows.map((r) => r.id),
    [2, 1],
  );
  check("text entry has no photo", rows[0].photo_path, null);
  check(
    "photo entry has its photo, question and finding",
    {
      photo_path: rows[1].photo_path,
      child_question_text: rows[1].child_question_text,
      finding_text: rows[1].finding_text,
    },
    {
      photo_path: "file:///photos/keyboard.jpg",
      child_question_text: "How does the computer know which key I press?",
      finding_text: "Each key sends its own signal.",
    },
  );
  check(
    "created_at comes back as a string",
    typeof rows[0].created_at,
    "string",
  );

  console.log("\nOne entry's chat");
  check(
    "entry 1's chat, in order, as ChatLines",
    await getEntryChat(db, 1),
    entry.chat,
  );
  check("an id that doesn't exist → []", await getEntryChat(db, 99), []);

  console.log("\nOne entry's summary");
  const summary = await getEntrySummary(db, 1);
  check(
    "photo and question for entry 1",
    { photo_path: summary?.photo_path, question: summary?.child_question_text },
    {
      photo_path: "file:///photos/keyboard.jpg",
      question: "How does the computer know which key I press?",
    },
  );
  check("created_at is a string", typeof summary?.created_at, "string");
  check("an id that doesn't exist → null", await getEntrySummary(db, 99), null);

  console.log("\nDashboard rows");
  const dash = await listDashboardEntries(db, kid);
  check(
    "newest first",
    dash.map((r) => r.id),
    [2, 1],
  );
  check(
    "input types",
    dash.map((r) => r.input_type),
    ["text", "photo"],
  );
  check("text entry has no photo", dash[0].photo_path, null);
  check(
    "photo entry has every step's line",
    {
      noticed_text: dash[1].noticed_text,
      child_question_text: dash[1].child_question_text,
      hypothesis_text: dash[1].hypothesis_text,
      experiment_text: dash[1].experiment_text,
      finding_text: dash[1].finding_text,
    },
    {
      noticed_text: entry.noticed,
      child_question_text: entry.childQuestion,
      hypothesis_text: entry.hypothesis,
      experiment_text: entry.experiment,
      finding_text: entry.finding,
    },
  );
  check(
    "safety levels saved and listed",
    dash.map((r) => r.safety_level),
    ["none", "doNotTouch"],
  );
  check(
    "message_count counts each entry's own chat",
    dash.map((r) => r.message_count),
    [3, 3],
  );
  await saveExploration(db, { ...entry, chat: [] }, kid);
  const withEmpty = await listDashboardEntries(db, kid);
  check(
    "an entry with no messages still shows, with 0",
    { id: withEmpty[0].id, message_count: withEmpty[0].message_count },
    { id: 3, message_count: 0 },
  );

  // A discovery card and its safety level come back on the entry's page.
  const card = {
    title: "Why do mushrooms have spots?", bigIdea: "Spots can be leftover covers!",
    takeaway: "Some mushroom spots are bits of a cover the mushroom had when it was tiny.",
    guessed: "Spots scare animals away.", tried: "Drawing paper mushrooms.",
    showed: "Our paper mushrooms were a pretend version.", predicted: "",
    limit: "Our paper test can't tell us what real animals think.",
    visual: { kind: "beforeAfter" as const, lead: "", items: [{ emoji: "🥚", label: "Young", caption: "" }, { emoji: "🍄", label: "Grown", caption: "" }] },
    more: "",
  };
  await saveExploration(db, { ...entry, discovery: card, finding: card.takeaway, safety: "doNotTouch" }, kid);
  const saved = await getEntrySummary(db, 4);
  check(
    "a saved discovery keeps its safety level and its limit",
    { safety: saved?.safety_level, limit: saved?.discovery_json ? JSON.parse(saved.discovery_json).limit : null },
    { safety: "doNotTouch", limit: card.limit },
  );

  await profileChecks();

  console.log(failures === 0 ? "\nAll passed 🎉" : `\n${failures} failed`);
}
main();

// More than one child: each child's journal, dashboard and app time are their
// own, and an old single-child phone keeps its entries after the upgrade.
async function profileChecks() {
  console.log("\nUpgrading a one-child phone (before v4)");
  const old = new DatabaseSync(":memory:");
  old.exec(schema);
  old.exec(migrationV2);
  old.exec(migrationV3);
  const oldDb = fakeExpoDb(old);
  // Two entries and a visit saved the old way, with no child on them.
  old.exec(
    "INSERT INTO journal_entries (input_type) VALUES ('photo'), ('text')",
  );
  old.exec(
    "INSERT INTO usage_sessions (started_at, ended_at) VALUES ('2026-11-30T10:00:00.000Z', '2026-11-30T10:05:00.000Z')",
  );
  old.exec(migrationV4);
  old.exec(migrationV5);
  check(
    "no old name → no profile made",
    await adoptFirstChild(oldDb, null),
    null,
  );
  check(
    "blank old name → no profile made",
    await adoptFirstChild(oldDb, "  "),
    null,
  );
  const first = await adoptFirstChild(oldDb, " Ava ");
  check("the old child becomes profile 1", first, 1);
  check("their name is trimmed", await listProfiles(oldDb), [
    { id: 1, name: "Ava" },
  ]);
  check("they keep both old entries", (await listEntries(oldDb, 1)).length, 2);
  check(
    "they keep their app time",
    Math.round(
      await usageSecondsSince(oldDb, 1, new Date("2026-11-30T00:00:00.000Z")),
    ),
    300,
  );
  check(
    "running it again does nothing",
    await adoptFirstChild(oldDb, "Ava"),
    null,
  );
  check("still one profile", (await listProfiles(oldDb)).length, 1);

  console.log("\nTwo children, separate journals");
  const two = new DatabaseSync(":memory:");
  two.exec(schema);
  two.exec(migrationV2);
  two.exec(migrationV3);
  two.exec(migrationV4);
  two.exec(migrationV5);
  two.exec("PRAGMA foreign_keys = ON");
  const db = fakeExpoDb(two);
  const ava = await addProfile(db, "Ava");
  const sam = await addProfile(db, "Sam");
  check("profiles listed oldest first", await listProfiles(db), [
    { id: ava, name: "Ava" },
    { id: sam, name: "Sam" },
  ]);
  let emptyThrew = false;
  try {
    await addProfile(db, "   ");
  } catch {
    emptyThrew = true;
  }
  check("an empty name is refused", emptyThrew, true);

  const avaEntry = await saveExploration(
    db,
    { ...entry, childQuestion: "Ava's question" },
    ava,
  );
  const samEntry = await saveExploration(
    db,
    { ...entry, childQuestion: "Sam's question" },
    sam,
  );
  await saveExploration(db, { ...entry, childQuestion: "Sam's second" }, sam);
  check(
    "Ava's journal shows only Ava's entry",
    (await listEntries(db, ava)).map((r) => r.child_question_text),
    ["Ava's question"],
  );
  check(
    "Sam's journal shows only Sam's entries",
    (await listEntries(db, sam)).map((r) => r.child_question_text),
    ["Sam's second", "Sam's question"],
  );
  check(
    "dashboard for Ava shows only Ava's entry",
    (await listDashboardEntries(db, ava)).map((r) => r.id),
    [avaEntry],
  );
  check(
    "dashboard for Sam doesn't include Ava's",
    (await listDashboardEntries(db, sam)).some((r) => r.id === avaEntry),
    false,
  );
  check(
    "Sam's entry still opens by id",
    (await getEntryChat(db, samEntry)).length,
    3,
  );
  let badKidThrew = false;
  try {
    await saveExploration(db, entry, 99);
  } catch {
    badKidThrew = true;
  }
  check("saving for a child who doesn't exist fails", badKidThrew, true);

  console.log("\nApp time per child");
  const midnight = new Date("2026-11-30T00:00:00.000Z");
  await saveUsageSession(
    db,
    ava,
    new Date("2026-11-30T09:00:00.000Z"),
    new Date("2026-11-30T09:10:00.000Z"),
  );
  await saveUsageSession(
    db,
    sam,
    new Date("2026-11-30T09:10:00.000Z"),
    new Date("2026-11-30T09:13:00.000Z"),
  );
  check(
    "Ava: 10 minutes",
    Math.round(await usageSecondsSince(db, ava, midnight)),
    600,
  );
  check(
    "Sam: 3 minutes",
    Math.round(await usageSecondsSince(db, sam, midnight)),
    180,
  );
}
