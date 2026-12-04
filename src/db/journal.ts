import type { ChatLine, JournalEntryData } from "@/lib/journal-entry";
import type { NudgeSafety } from "@/lib/nudge-api";
import type { SQLiteDatabase } from "expo-sqlite";

// Writes one finished exploration: the journal entry, one row per step table,
// and every chat message. All of it saves, or none of it does.
// Returns the new journal entry's id.
export async function saveExploration(
  db: SQLiteDatabase,
  data: JournalEntryData,
  profileId: number,
): Promise<number> {
  let entryId = 0;

  // Exclusive: nothing else can write in the middle. Every query inside must
  // use `txn`, not `db`. If anything throws, SQLite rolls everything back.
  await db.withExclusiveTransactionAsync(async (txn) => {
    const entry = await txn.runAsync(
      "INSERT INTO journal_entries (input_type, safety_level, profile_id) VALUES (?, ?, ?)",
      data.inputType,
      data.safety,
      profileId,
    );
    entryId = entry.lastInsertRowId;

    await txn.runAsync(
      "INSERT INTO step_observe (journal_entry_id, photo_path, question_text) VALUES (?, ?, ?)",
      entryId,
      data.photoPath,
      data.noticed,
    );
    await txn.runAsync(
      "INSERT INTO step_ask (journal_entry_id, ai_question_text, child_question_text) VALUES (?, ?, ?)",
      entryId,
      data.nudgeQuestion,
      data.childQuestion,
    );
    await txn.runAsync(
      "INSERT INTO step_hypothesize (journal_entry_id, hypothesis_text) VALUES (?, ?)",
      entryId,
      data.hypothesis,
    );
    await txn.runAsync(
      "INSERT INTO step_investigate (journal_entry_id, experiment_text, result_notes) VALUES (?, ?, ?)",
      entryId,
      data.experiment,
      null, // the child doesn't write results yet
    );
    await txn.runAsync(
      "INSERT INTO step_reflect (journal_entry_id, finding_text, discovery_json) VALUES (?, ?, ?)",
      entryId,
      data.finding,
      data.discovery ? JSON.stringify(data.discovery) : null,
    );

    // `for...of` with `await` keeps the messages in order.
    for (const line of data.chat) {
      await txn.runAsync(
        "INSERT INTO chat_messages (journal_entry_id, step, sender, message_text) VALUES (?, ?, ?, ?)",
        entryId,
        line.step,
        line.sender,
        line.text,
      );
    }
  });

  return entryId;
}

export type EntryRow = {
  id: number;
  created_at: string;
  photo_path: string | null;
  child_question_text: string | null;
  finding_text: string | null;
};

export type DashboardRow = {
  id: number;
  created_at: string;
  input_type: string;
  safety_level: NudgeSafety;
  photo_path: string | null;
  noticed_text: string | null;
  child_question_text: string | null;
  hypothesis_text: string | null;
  experiment_text: string | null;
  finding_text: string | null;
  message_count: number;
};

// One row per saved exploration for one child, newest first: what the
// journal list shows. Another child's entries never appear.
export async function listEntries(
  db: SQLiteDatabase,
  profileId: number,
): Promise<EntryRow[]> {
  return db.getAllAsync<EntryRow>(
    `SELECT e.id, e.created_at, o.photo_path, a.child_question_text, r.finding_text
   FROM journal_entries e
   LEFT JOIN step_observe o ON o.journal_entry_id = e.id
   LEFT JOIN step_ask     a ON a.journal_entry_id = e.id
   LEFT JOIN step_reflect r ON r.journal_entry_id = e.id
   WHERE e.profile_id = ?
   ORDER BY e.created_at DESC, e.id DESC`,
    profileId,
  );
}

// How many explorations this child has saved: "Discovery #N" is this plus one.
export async function countEntries(
  db: SQLiteDatabase,
  profileId: number,
): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM journal_entries WHERE profile_id = ?",
    profileId,
  );
  return row?.n ?? 0;
}

// One entry's chat, oldest first, for the entry detail screen.
export async function getEntryChat(
  db: SQLiteDatabase,
  id: number,
): Promise<ChatLine[]> {
  return db.getAllAsync<ChatLine>(
    `SELECT step, sender, message_text AS text
    FROM chat_messages
    WHERE journal_entry_id = ?
    ORDER BY id`,
    id,
  );
}

// One row per saved exploration for one child, newest first, with every
// step's main line and the chat length: what the parent dashboard shows.
export async function listDashboardEntries(
  db: SQLiteDatabase,
  profileId: number,
): Promise<DashboardRow[]> {
  return db.getAllAsync<DashboardRow>(
    `SELECT e.id, e.created_at, e.input_type, e.safety_level, o.photo_path,
      o.question_text AS noticed_text,
      a.child_question_text,
      h.hypothesis_text,
      i.experiment_text,
      r.finding_text,
      (SELECT COUNT(*) FROM chat_messages c WHERE c.journal_entry_id = e.id) AS message_count
   FROM journal_entries e
   LEFT JOIN step_observe     o ON o.journal_entry_id = e.id
   LEFT JOIN step_ask         a ON a.journal_entry_id = e.id
   LEFT JOIN step_hypothesize h ON h.journal_entry_id = e.id
   LEFT JOIN step_investigate i ON i.journal_entry_id = e.id
   LEFT JOIN step_reflect     r ON r.journal_entry_id = e.id
   WHERE e.profile_id = ?
   ORDER BY e.created_at DESC, e.id DESC`,
    profileId,
  );
}

export type EntrySummary = {
  created_at: string;
  photo_path: string | null;
  child_question_text: string | null;
  discovery_json: string | null;
  safety_level: NudgeSafety | null;
};

// The top of one entry's page: when it was saved, its photo and the question.
// null when there's no entry with this id.
export async function getEntrySummary(
  db: SQLiteDatabase,
  id: number,
): Promise<EntrySummary | null> {
  return db.getFirstAsync<EntrySummary>(
    `SELECT e.created_at, e.safety_level, o.photo_path, a.child_question_text, r.discovery_json
   FROM journal_entries e
   LEFT JOIN step_observe o ON o.journal_entry_id = e.id
   LEFT JOIN step_ask     a ON a.journal_entry_id = e.id
   LEFT JOIN step_reflect r ON r.journal_entry_id = e.id
   WHERE e.id = ?`,
    id,
  );
}
