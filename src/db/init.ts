import type { SQLiteDatabase } from "expo-sqlite";
import Storage from "expo-sqlite/kv-store";
import { adoptFirstChild } from "./profiles";
import { migrationV2, migrationV3, migrationV4, migrationV5, schema } from "./schema";

// Brings the database up to the current version. `user_version` remembers
// which steps already ran, so each one runs once per phone.
export async function initDb(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  const version = row?.user_version ?? 0;

  // v1 added chat_messages.step, back when no real entries existed.
  if (version < 1) {
    await db.execAsync("DROP TABLE IF EXISTS chat_messages;");
  }
  await db.execAsync(schema);
  // v2 adds journal_entries.safety_level.
  if (version < 2) {
    await db.execAsync(migrationV2);
  }
  // v3 adds usage_sessions.
  if (version < 3) {
    await db.execAsync(migrationV3);
  }
  // v4 adds child_profiles, and a child on each entry and visit.
  if (version < 4) {
    await db.execAsync(migrationV4);
  }
  // v5 adds step_reflect.discovery_json.
  if (version < 5) {
    await db.execAsync(migrationV5);
  }
  await db.execAsync("PRAGMA user_version = 5;");
  // The child from the old setup screen becomes the first profile and keeps
  // their journal. Safe to run every launch: it only acts once.
  await adoptFirstChild(db, Storage.getItemSync("childName"));
}
