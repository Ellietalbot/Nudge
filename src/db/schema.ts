export const schema = `PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS journal_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    input_type TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
   );

CREATE TABLE IF NOT EXISTS step_observe (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    journal_entry_id INTEGER NOT NULL UNIQUE,
    photo_path TEXT,
    question_text TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE
   );
CREATE TABLE IF NOT EXISTS step_ask (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    journal_entry_id INTEGER NOT NULL UNIQUE,
    ai_question_text TEXT,
    child_question_text TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE
   );

CREATE TABLE IF NOT EXISTS step_hypothesize (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    journal_entry_id INTEGER NOT NULL UNIQUE,
    hypothesis_text TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE
   );
CREATE TABLE IF NOT EXISTS step_investigate (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    journal_entry_id INTEGER NOT NULL UNIQUE,
    experiment_text TEXT,
    result_notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE   
    );

CREATE TABLE IF NOT EXISTS step_reflect (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    journal_entry_id INTEGER NOT NULL UNIQUE,
    finding_text TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE
   );
CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    journal_entry_id INTEGER NOT NULL,
    step TEXT NOT NULL CHECK (step IN ('observe', 'ask', 'hypothesize', 'investigate', 'reflect')),
    message_text TEXT,
    sender TEXT NOT NULL CHECK (sender IN ('child', 'nudge')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE
   );`;

// v2: the exploration's safety level (the most cautious any step reported),
// so the parent dashboard can show it. ALTER, not CREATE: real entries exist.
export const migrationV2 = `ALTER TABLE journal_entries
  ADD COLUMN safety_level TEXT NOT NULL DEFAULT 'none'
  CHECK (safety_level IN ('none', 'caution', 'askAdult', 'doNotTouch', 'stop'));`;

export const migrationV3 = `CREATE TABLE IF NOT EXISTS usage_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL,
  ended_at TEXT NOT NULL,
  CHECK (ended_at >= started_at)
);`;

// v4: more than one child on the device. Each journal entry and each app-time
// visit belongs to one child. ALTER, not CREATE: real entries exist. Existing
// rows start with no child; initDb gives them to the first child (the one from
// the old setup screen), so nothing already saved is lost.
export const migrationV4 = `CREATE TABLE IF NOT EXISTS child_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
ALTER TABLE journal_entries
  ADD COLUMN profile_id INTEGER REFERENCES child_profiles(id) ON DELETE CASCADE;
ALTER TABLE usage_sessions
  ADD COLUMN profile_id INTEGER REFERENCES child_profiles(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS journal_entries_profile ON journal_entries(profile_id);`;

// v5: Reflect's explanation card (lib/discovery.ts) as JSON, so a saved
// discovery can show its story and picture again.
export const migrationV5 = `ALTER TABLE step_reflect ADD COLUMN discovery_json TEXT;`;
