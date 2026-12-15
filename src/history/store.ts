import { createHash } from "node:crypto";
import { closeSync, lstatSync, mkdirSync, openSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";

type Row = Record<string, string | number>;
type Parameter = string | number;
interface Statement {
  run(...params: Parameter[]): unknown;
  get(...params: Parameter[]): Row | undefined;
  all(...params: Parameter[]): Row[];
}
interface Database {
  exec(sql: string): void;
  prepare(sql: string): Statement;
  close(): void;
}
type Entry = Record<string, unknown> & { id: string };
export type Receipt = { id: string; committed_at: string; revision?: number };

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, item]) => [key, canonical(item)]));
}

function entry(row: Row): Entry & Receipt {
  const stored = JSON.parse(String(row.body)) as Entry;
  return { ...stored, committed_at: String(row.committed_at), ...(row.revision === undefined ? {} : { revision: Number(row.revision) }) };
}

const migration = `
  CREATE TABLE IF NOT EXISTS history_attempts (
    id TEXT PRIMARY KEY, model TEXT NOT NULL, feature TEXT NOT NULL, body TEXT NOT NULL,
    digest TEXT NOT NULL, committed_at TEXT NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS history_attempt_lookup ON history_attempts(model, feature, committed_at DESC);
  CREATE TABLE IF NOT EXISTS history_feedback (
    id TEXT PRIMARY KEY, attempt_id TEXT NOT NULL REFERENCES history_attempts(id), body TEXT NOT NULL,
    digest TEXT NOT NULL, committed_at TEXT NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS history_feedback_attempt ON history_feedback(attempt_id, committed_at DESC);
  CREATE TABLE IF NOT EXISTS history_revisions (
    id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, revision INTEGER NOT NULL,
    attempt_id TEXT NOT NULL REFERENCES history_attempts(id),
    feedback_id TEXT NOT NULL REFERENCES history_feedback(id), body TEXT NOT NULL,
    digest TEXT NOT NULL, committed_at TEXT NOT NULL, UNIQUE(profile_id, revision)
  ) STRICT;
`;

export class LocalPrintHistory {
  constructor(private readonly file: string) {}

  private withDb<T>(run: (db: Database) => T): T {
    const parent = dirname(this.file);
    mkdirSync(parent, { recursive: true, mode: 0o700 });
    const directory = lstatSync(parent);
    if (!directory.isDirectory() || (process.platform !== "win32" && ((directory.mode & 0o022) !== 0 || directory.uid !== process.getuid?.()))) {
      throw Error("Use a history parent directory writable only by your user.");
    }
    // Create the file privately before SQLite opens it. Reopening a shared or symlinked file is a configuration error.
    try {
      closeSync(openSync(this.file, "wx", 0o600));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    const stat = lstatSync(this.file);
    if (!stat.isFile() || (process.platform !== "win32" && ((stat.mode & 0o077) !== 0 || stat.uid !== process.getuid?.()))) {
      throw Error("Use a regular SQLite history file accessible only by your user.");
    }
    // The project still uses Node 18 type declarations. SQLite ships with the required Node 24 runtime.
    const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (file: string) => Database };
    const db = new DatabaseSync(this.file);
    try {
      db.exec("PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
      if (db.prepare("PRAGMA user_version").get()?.user_version === 0) {
        db.exec("BEGIN IMMEDIATE;");
        try {
          db.exec(migration + "PRAGMA user_version = 1;");
          db.exec("COMMIT;");
        } catch (error) {
          db.exec("ROLLBACK;");
          throw error;
        }
      }
      if (db.prepare("PRAGMA user_version").get()?.user_version !== 1) throw Error("Unsupported print history database version.");
      return run(db);
    } finally {
      db.close();
    }
  }

  private write(table: "history_attempts" | "history_feedback" | "history_revisions", value: Entry,
    insert: (db: Database, fields: [string, string, string, string]) => number | undefined): Receipt {
    const body = JSON.stringify(canonical(value));
    const digest = createHash("sha256").update(body).digest("hex");
    return this.withDb(db => {
      db.exec("BEGIN IMMEDIATE;");
      try {
        const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(value.id);
        if (existing && existing.digest !== digest) throw Error("History conflict: the ID already has different content.");
        const committedAt = existing ? String(existing.committed_at) : new Date().toISOString();
        const revision = existing ? existing.revision : insert(db, [value.id, body, digest, committedAt]);
        db.exec("COMMIT;");
        return { id: value.id, committed_at: committedAt, ...(revision === undefined ? {} : { revision: Number(revision) }) };
      } catch (error) {
        db.exec("ROLLBACK;");
        throw error;
      }
    });
  }

  recordAttempt(value: Entry & { printer: { model: string }; feature: string }): Receipt {
    return this.write("history_attempts", value, (db, fields) => {
      db.prepare("INSERT INTO history_attempts(id, body, digest, committed_at, model, feature) VALUES (?, ?, ?, ?, ?, ?)")
        .run(...fields, value.printer.model, value.feature);
      return undefined;
    });
  }

  recordFeedback(value: Entry & { attempt_id: string }): Receipt {
    return this.write("history_feedback", value, (db, fields) => {
      if (!db.prepare("SELECT id FROM history_attempts WHERE id = ?").get(value.attempt_id)) throw Error("Print attempt not found.");
      db.prepare("INSERT INTO history_feedback(id, body, digest, committed_at, attempt_id) VALUES (?, ?, ?, ?, ?)").run(...fields, value.attempt_id);
      return undefined;
    });
  }

  approve(value: Entry & { profile_id: string; attempt_id: string; feedback_id: string; expected_revision: number },
    validate: (attempt: Entry, feedback: Entry) => void): Receipt {
    return this.write("history_revisions", value, (db, fields) => {
      const attempt = db.prepare("SELECT * FROM history_attempts WHERE id = ?").get(value.attempt_id);
      const feedback = db.prepare("SELECT * FROM history_feedback WHERE id = ? AND attempt_id = ?").get(value.feedback_id, value.attempt_id);
      if (!attempt || !feedback) throw Error("Profile approval requires feedback from that attempt.");
      validate(entry(attempt), entry(feedback));
      const latest = db.prepare("SELECT MAX(revision) AS revision FROM history_revisions WHERE profile_id = ?").get(value.profile_id);
      const previous = Number(latest?.revision ?? 0);
      if (previous !== value.expected_revision) throw Error(`Profile revision conflict: current revision is ${previous}.`);
      const revision = previous + 1;
      db.prepare("INSERT INTO history_revisions(id, body, digest, committed_at, profile_id, revision, attempt_id, feedback_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run(...fields, value.profile_id, revision, value.attempt_id, value.feedback_id);
      return revision;
    });
  }

  search(query: { attempt_id?: string; model?: string; feature?: string; source_sha256?: string; brand?: string; product?: string }) {
    return this.withDb(db => {
      const attempts = query.attempt_id
        ? db.prepare("SELECT * FROM history_attempts WHERE id = ?").all(query.attempt_id)
        : db.prepare(`SELECT * FROM history_attempts
             WHERE (model = COALESCE(NULLIF(?, ''), model) OR model = 'unknown') AND feature = COALESCE(NULLIF(?, ''), feature)
             ORDER BY CASE WHEN json_extract(body, '$.source_sha256') = ? THEN 0 ELSE 1 END,
               CASE WHEN lower(trim(json_extract(body, '$.material.brand'))) = ?
                 AND lower(trim(json_extract(body, '$.material.product'))) = ? THEN 0 ELSE 1 END,
               committed_at DESC, rowid DESC LIMIT 60`)
          .all(query.model ?? "", query.feature ?? "", query.source_sha256 ?? "", query.brand?.trim().toLowerCase() ?? "", query.product?.trim().toLowerCase() ?? "");
      const feedback = db.prepare("SELECT * FROM history_feedback WHERE attempt_id = ? ORDER BY committed_at DESC, rowid DESC LIMIT 30");
      const revisions = db.prepare(`SELECT * FROM history_revisions AS h WHERE attempt_id = ? AND revision =
        (SELECT MAX(revision) FROM history_revisions WHERE profile_id = h.profile_id) ORDER BY committed_at DESC LIMIT 20`);
      return attempts.map(row => ({
        ...entry(row), feedback: feedback.all(String(row.id)).map(entry), revisions: revisions.all(String(row.id)).map(entry)
      }));
    });
  }
}
