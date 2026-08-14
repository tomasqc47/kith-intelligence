import { Parser } from "node-sql-parser";

const parser = new Parser();

// Only these schemas/tables may be referenced. Mirrors the systemPrompt rule
// "ALL queries must target the dashboard.* schema exclusively."
const ALLOWED_SCHEMA = "dashboard";

export class SqlGuardError extends Error {}

/**
 * Validates that `sql` is a single, read-only SELECT statement against the
 * dashboard schema only. Throws SqlGuardError with a human-readable reason
 * if not. Returns nothing on success — call site should still go through
 * runReadonlyQuery(), which enforces READ ONLY at the transaction level too.
 */
export function assertSafeSelect(sql: string): void {
  const trimmed = sql.trim();

  if (!trimmed) {
    throw new SqlGuardError("Empty query.");
  }

  // Reject anything that smells like a stacked statement or comment-based
  // smuggling before it even reaches the parser.
  const withoutTrailing = trimmed.replace(/;\s*$/, "");
  if (withoutTrailing.includes(";")) {
    throw new SqlGuardError("Multiple statements are not allowed.");
  }
  if (/--|\/\*/.test(trimmed)) {
    throw new SqlGuardError("SQL comments are not allowed.");
  }

  let ast;
  try {
    ast = parser.astify(trimmed, { database: "postgresql" });
  } catch (err) {
    throw new SqlGuardError(
      `Could not parse SQL: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const statements = Array.isArray(ast) ? ast : [ast];
  if (statements.length !== 1) {
    throw new SqlGuardError("Exactly one statement is allowed.");
  }

  const stmt = statements[0];
  if (stmt.type !== "select") {
    throw new SqlGuardError(`Only SELECT is allowed, got "${stmt.type}".`);
  }

  // Walk every table reference in the AST (including subqueries/joins/CTEs)
  // and make sure it's schema-qualified to `dashboard`.
  const tableList = parser.tableList(trimmed, { database: "postgresql" });
  // tableList entries look like "select::dashboard::fact_rent_billings"
  for (const entry of tableList) {
    const parts = entry.split("::");
    const schema = parts[1];
    if (schema !== ALLOWED_SCHEMA) {
      throw new SqlGuardError(
        `Query references "${schema ?? "unqualified"}" — only the "${ALLOWED_SCHEMA}" schema is allowed. Qualify every table, e.g. dashboard.fact_rent_billings.`
      );
    }
  }

  if (tableList.length === 0) {
    throw new SqlGuardError("Query does not reference any table.");
  }
}