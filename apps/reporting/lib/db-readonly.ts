import { Pool } from "pg";

// Separate connection pool, bound to the ai_readonly Postgres role.
// Never import this into anything that also does writes.
const connectionString = process.env.AI_READONLY_DATABASE_URL;

if (!connectionString) {
  throw new Error("AI_READONLY_DATABASE_URL is not set");
}

export const readonlyPool = new Pool({
  connectionString,
  max: 5,
  // Extra safety net even though the role itself has statement_timeout set.
  statement_timeout: 5_000,
  idleTimeoutMillis: 10_000,
});

export async function runReadonlyQuery(sql: string): Promise<unknown[]> {
  const client = await readonlyPool.connect();
  try {
    // Belt-and-suspenders: refuse writes even if validation upstream is buggy.
    await client.query("SET TRANSACTION READ ONLY");
    const result = await client.query(sql);
    return result.rows;
  } catch (err) {
    console.error("[runReadonlyQuery] failed:", err);
    throw err;
  } finally {
    client.release();
  }
}