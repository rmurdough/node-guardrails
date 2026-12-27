export * from './lib/typeorm-guardrails.js';
import { toEslintRules } from '@murdough-solutions/eslint-utils';
import noFindByIndex from './rules/no-find-by-index.js';
import noUnescapedLikeInterpolation from './rules/no-unescaped-like-interpolation.js';
import requireTypedRawResult from './rules/require-typed-raw-result.js';

// Option types are declared here (not re-exported from the rules) so the
// emitted index.d.ts has no relative imports and resolves under every
// moduleResolution mode.

export const rules = toEslintRules({
  'no-find-by-index': noFindByIndex,
  'no-unescaped-like-interpolation': noUnescapedLikeInterpolation,
  'require-typed-raw-result': requireTypedRawResult,
});
