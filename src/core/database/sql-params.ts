/**
 * Translate Postgres-style `$1, $2, ...` placeholders to SQLite `?`
 * positional parameters. Quoted strings and identifiers are left intact so a
 * literal `$1` inside quotes is never rewritten. Repeated `$n` values are
 * rebound in appearance order.
 */
export function translatePgPlaceholders(
  sql: string,
  params: readonly unknown[] = [],
): { sql: string; params: unknown[] } {
  let out = "";
  const bound: unknown[] = [];
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i]!;

    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      out += ch;
      i += 1;
      while (i < sql.length) {
        const current = sql[i]!;
        out += current;
        i += 1;
        if (current === quote) {
          if (sql[i] === quote) {
            out += sql[i];
            i += 1;
            continue;
          }
          break;
        }
      }
      continue;
    }

    if (ch === "$" && i + 1 < sql.length && /[0-9]/.test(sql[i + 1]!)) {
      let j = i + 1;
      while (j < sql.length && /[0-9]/.test(sql[j]!)) j += 1;
      const index = Number(sql.slice(i + 1, j));
      if (!Number.isInteger(index) || index < 1 || index > params.length) {
        throw new Error(`SQL placeholder $${index} is out of range`);
      }
      out += "?";
      bound.push(params[index - 1]);
      i = j;
      continue;
    }

    out += ch;
    i += 1;
  }

  return { sql: out, params: bound };
}
