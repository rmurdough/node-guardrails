export * from './lib/typeorm-guardrails.js';
import { toEslintRules } from '@murdough-solutions/eslint-utils';
import noFindByIndex from './rules/no-find-by-index.js';
import noUnescapedLikeInterpolation from './rules/no-unescaped-like-interpolation.js';
import requireTypedRawResult from './rules/require-typed-raw-result.js';

// Option types are local, non-exported interfaces in each rule file;
// toEslintRules re-types rules as RuleModule<string, unknown[]>, so they
// never appear in the emitted index.d.ts.

export const rules = toEslintRules({
  'no-find-by-index': noFindByIndex,
  'no-unescaped-like-interpolation': noUnescapedLikeInterpolation,
  'require-typed-raw-result': requireTypedRawResult,
});
