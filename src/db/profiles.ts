import type { SQLiteDatabase } from "expo-sqlite";

export type Profile = { id: number; name: string };

// Every child on this device, oldest first (the order the picker shows them).
export async function listProfiles(db: SQLiteDatabase): Promise<Profile[]> {
  return db.getAllAsync<Profile>(
    "SELECT id, name FROM child_profiles ORDER BY id",
  );
}

// Adds a child and returns the new id. The name stays on the device and is
// never sent to Claude.
export async function addProfile(
  db: SQLiteDatabase,
  name: string,
): Promise<number> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("A child's name can't be empty");
  const result = await db.runAsync(
    "INSERT INTO child_profiles (name) VALUES (?)",
    trimmed,
  );
  return result.lastInsertRowId;
}

// Before v4 there was one child, kept by name only. Makes that child the first
// profile and gives them every entry and app-time visit saved so far. Runs
// once: does nothing when there's no old name or a profile already exists.
export async function adoptFirstChild(
  db: SQLiteDatabase,
  oldName: string | null,
): Promise<number | null> {
  const name = oldName?.trim();
  if (!name) return null;
  const existing = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM child_profiles",
  );
  if ((existing?.n ?? 0) > 0) return null;

  const id = await addProfile(db, name);
  await db.runAsync(
    "UPDATE journal_entries SET profile_id = ? WHERE profile_id IS NULL",
    id,
  );
  await db.runAsync(
    "UPDATE usage_sessions SET profile_id = ? WHERE profile_id IS NULL",
    id,
  );
  return id;
}
