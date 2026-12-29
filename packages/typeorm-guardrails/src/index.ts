export * from './lib/typeorm-guardrails.js';
import { toEslintRules } from '@murdough-solutions/eslint-utils';
import noFindByIndex from './rules/no-find-by-index.js';
import noInterpolatedSql from './rules/no-interpolated-sql.js';
import requireOrderForPagination from './rules/require-order-for-pagination.js';
import requireTypedRawResult from './rules/require-typed-raw-result.js';
import requireWhereForMutations from './rules/require-where-for-mutations.js';

// Option types are local, non-exported interfaces in each rule file;
// toEslintRules re-types rules as RuleModule<string, unknown[]>, so they
// never appear in the emitted index.d.ts.

export const rules = toEslintRules({
  'no-find-by-index': noFindByIndex,
  'no-interpolated-sql': noInterpolatedSql,
  'require-order-for-pagination': requireOrderForPagination,
  'require-typed-raw-result': requireTypedRawResult,
  'require-where-for-mutations': requireWhereForMutations,
});
