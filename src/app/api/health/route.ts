import { connection } from "next/server";
import { isDatabaseConfigured } from "@/lib/db/client";
import { checkExpectedSchema } from "@/lib/db/schema-health";

export async function GET(): Promise<Response> {
  await connection();
  let database: "unconfigured" | "ok" | "error" = "unconfigured";
  let schema: "unconfigured" | "ok" | "error" = "unconfigured";
  let missing: string[] = [];

  if (isDatabaseConfigured()) {
    try {
      const { getPool } = await import("@/lib/db/client");
      const pool = getPool();
      await pool.query("SELECT 1");
      database = "ok";

      const schemaCheck = await checkExpectedSchema(pool);
      if (schemaCheck.ok) {
        schema = "ok";
      } else {
        schema = "error";
        missing = schemaCheck.missing;
      }
    } catch {
      database = "error";
      schema = "error";
    }
  }

  const ok = database !== "error" && schema !== "error";

  return Response.json(
    {
      ok,
      phase: 2,
      database,
      schema,
      ...(missing.length > 0 ? { missing } : {}),
    },
    { status: ok ? 200 : 503 },
  );
}
