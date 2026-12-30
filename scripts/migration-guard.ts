import fs from "node:fs";
import path from "node:path";

export interface JournalEntry {
  idx: number;
  version: string;
  when: number;
  tag: string;
  breakpoints: boolean;
}

export interface Journal {
  version: string;
  dialect: string;
  entries: JournalEntry[];
}

/**
 * Drizzle applies a migration only when last applied created_at < journal `when`.
 * Out-of-order `when` values (or SQL files missing from the journal) cause silent skips.
 * Fail loudly before migrate() so deploys cannot claim success while schema lags.
 */
export function assertMigrationJournal(migrationsFolder: string): Journal {
  const journalPath = path.join(migrationsFolder, "meta", "_journal.json");
  if (!fs.existsSync(journalPath)) {
    throw new Error(`Missing migration journal at ${journalPath}`);
  }

  const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as Journal;
  if (!Array.isArray(journal.entries) || journal.entries.length === 0) {
    throw new Error(`Migration journal ${journalPath} has no entries`);
  }

  const sqlFiles = fs
    .readdirSync(migrationsFolder)
    .filter((name) => name.endsWith(".sql"))
    .sort();

  const journalTagSet = new Set(journal.entries.map((entry) => entry.tag));

  for (const file of sqlFiles) {
    const tag = file.replace(/\.sql$/, "");
    if (!journalTagSet.has(tag)) {
      throw new Error(
        `Migration file ${file} is not listed in meta/_journal.json. ` +
          `Drizzle will never apply it. Add a journal entry with a \`when\` ` +
          `strictly greater than the previous migration.`,
      );
    }
  }

  for (const entry of journal.entries) {
    const sqlPath = path.join(migrationsFolder, `${entry.tag}.sql`);
    if (!fs.existsSync(sqlPath)) {
      throw new Error(
        `Journal lists ${entry.tag} but ${sqlPath} does not exist`,
      );
    }
  }

  if (sqlFiles.length !== journal.entries.length) {
    throw new Error(
      `Migration SQL file count (${sqlFiles.length}) does not match journal entries (${journal.entries.length})`,
    );
  }

  let previousWhen = -Infinity;
  for (const entry of journal.entries) {
    if (!Number.isFinite(entry.when)) {
      throw new Error(`Journal entry ${entry.tag} has invalid when=${entry.when}`);
    }
    if (entry.when <= previousWhen) {
      throw new Error(
        `Journal entry ${entry.tag} has when=${entry.when}, which is not greater than the previous entry's when=${previousWhen}. ` +
          `Drizzle skips migrations whose \`when\` is <= the latest applied created_at, so out-of-order timestamps never apply.`,
      );
    }
    previousWhen = entry.when;
  }

  for (let i = 0; i < journal.entries.length; i += 1) {
    if (journal.entries[i].idx !== i) {
      throw new Error(
        `Journal entry ${journal.entries[i].tag} has idx=${journal.entries[i].idx}, expected ${i}`,
      );
    }
  }

  return journal;
}
