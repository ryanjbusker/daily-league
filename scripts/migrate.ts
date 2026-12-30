import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { assertExpectedSchema } from "../src/lib/db/schema-health";
import { assertMigrationJournal } from "./migration-guard";

const MIGRATIONS_FOLDER = "./drizzle";

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to run migrations");
  }

  const journal = assertMigrationJournal(MIGRATIONS_FOLDER);
  console.log(
    `Validated migration journal (${journal.entries.length} entries): ${journal.entries
      .map((entry) => entry.tag)
      .join(", ")}`,
  );

  const pool = new Pool({ connectionString, max: 1 });
  const db = drizzle(pool);

  try {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    const present = await assertExpectedSchema(pool);
    console.log(`Migrations applied; schema ok (${present.join(", ")})`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Migration failed";
  console.error(message);
  process.exit(1);
});
