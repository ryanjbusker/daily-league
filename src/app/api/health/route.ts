import { connection } from "next/server";
import { isDatabaseConfigured } from "@/lib/db/client";

export async function GET(): Promise<Response> {
  await connection();
  let database: "unconfigured" | "ok" | "error" = "unconfigured";

  if (isDatabaseConfigured()) {
    try {
      const { getPool } = await import("@/lib/db/client");
      await getPool().query("SELECT 1");
      database = "ok";
    } catch {
      database = "error";
    }
  }

  return Response.json({
    ok: true,
    phase: 1,
    database,
  });
}
