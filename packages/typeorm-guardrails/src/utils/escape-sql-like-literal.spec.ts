import { describe, expect, it } from 'vitest';
import { escapeSqlLikeLiteral } from './escape-sql-like-literal.js';

describe('escapeSqlLikeLiteral', () => {
  it('doubles a single quote so it is treated as a literal character inside a SQL string literal', () => {
    expect(escapeSqlLikeLiteral("jenny's")).toBe("jenny''s");
  });

  it('escapes multiple single quotes in the same value', () => {
    expect(escapeSqlLikeLiteral("o'brien's")).toBe("o''brien''s");
  });

  it('returns the value unchanged when it contains no single quote', () => {
    expect(escapeSqlLikeLiteral('riverside')).toBe('riverside');
  });

  it('leaves other punctuation untouched (only the single quote is SQL-syntax-breaking here)', () => {
    expect(escapeSqlLikeLiteral('john.doe@example.com')).toBe(
      'john.doe@example.com',
    );
  });

  it('returns an empty string unchanged', () => {
    expect(escapeSqlLikeLiteral('')).toBe('');
  });
});
