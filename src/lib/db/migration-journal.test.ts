import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { assertMigrationJournal } from "../../../scripts/migration-guard";

const tempDirs: string[] = [];

function tempMigrationFolder(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dl-migrate-"));
  tempDirs.push(dir);
  fs.mkdirSync(path.join(dir, "meta"));
  return dir;
}

function writeJournal(
  folder: string,
  entries: { idx: number; when: number; tag: string }[],
): void {
  fs.writeFileSync(
    path.join(folder, "meta", "_journal.json"),
    JSON.stringify({
      version: "7",
      dialect: "postgresql",
      entries: entries.map((entry) => ({
        ...entry,
        version: "7",
        breakpoints: true,
      })),
    }),
  );
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("assertMigrationJournal", () => {
  it("accepts a journal with strictly increasing when and matching sql files", () => {
    const folder = tempMigrationFolder();
    fs.writeFileSync(path.join(folder, "0000_init.sql"), "SELECT 1;");
    fs.writeFileSync(path.join(folder, "0001_next.sql"), "SELECT 2;");
    writeJournal(folder, [
      { idx: 0, when: 100, tag: "0000_init" },
      { idx: 1, when: 200, tag: "0001_next" },
    ]);

    const journal = assertMigrationJournal(folder);
    expect(journal.entries.map((entry) => entry.tag)).toEqual([
      "0000_init",
      "0001_next",
    ]);
  });

  it("fails when a sql file is missing from the journal", () => {
    const folder = tempMigrationFolder();
    fs.writeFileSync(path.join(folder, "0000_init.sql"), "SELECT 1;");
    fs.writeFileSync(path.join(folder, "0002_orphan.sql"), "SELECT 2;");
    writeJournal(folder, [{ idx: 0, when: 100, tag: "0000_init" }]);

    expect(() => assertMigrationJournal(folder)).toThrow(
      /0002_orphan\.sql is not listed/,
    );
  });

  it("fails when journal when values are out of order (the production bug)", () => {
    const folder = tempMigrationFolder();
    fs.writeFileSync(path.join(folder, "0000_init.sql"), "SELECT 1;");
    fs.writeFileSync(path.join(folder, "0001_league_play.sql"), "SELECT 2;");
    fs.writeFileSync(path.join(folder, "0002_configurable_games.sql"), "SELECT 3;");
    writeJournal(folder, [
      { idx: 0, when: 1767052800000, tag: "0000_init" },
      { idx: 1, when: 1767139200000, tag: "0001_league_play" },
      { idx: 2, when: 1767105600000, tag: "0002_configurable_games" },
    ]);

    expect(() => assertMigrationJournal(folder)).toThrow(
      /0002_configurable_games.*not greater than/,
    );
  });

  it("validates the real drizzle journal in the repo", () => {
    const journal = assertMigrationJournal("./drizzle");
    expect(journal.entries.at(-1)?.tag).toBe("0003_result_score_history");
  });
});
