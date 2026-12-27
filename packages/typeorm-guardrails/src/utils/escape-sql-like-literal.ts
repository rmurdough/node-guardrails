/**
 * Escapes a value for use inside a raw SQL string literal (e.g. `ILIKE '%...%'`)
 * by doubling its single quotes, so it cannot break out of the literal.
 *
 * Only use this when interpolating a value directly into raw SQL text —
 * callers binding the value as a TypeORM named parameter (e.g. `ILIKE :search`)
 * must NOT use this: the driver binds such values out-of-band and they are
 * never parsed as SQL, so doubling the quotes would corrupt the match.
 *
 * Only single quotes are escaped. LIKE wildcards (`%`, `_`) are not escaped;
 * escaping them requires an `ESCAPE` clause and changes match semantics.
 */
export function escapeSqlLikeLiteral(value: string): string {
  return value.replace(/'/g, "''");
}
