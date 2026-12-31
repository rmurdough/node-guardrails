export * from './lib/node-guardrails.js';
import requireDispose from './rules/require-dispose.js';
import requireImmutableDates from './rules/require-immutable-dates.js';
import noImplicitTimezone from './rules/no-implicit-timezone.js';
import requirePrimitiveString from './rules/require-primitive-string.js';
import requirePrimitiveNumber from './rules/require-primitive-number.js';
import requirePrimitiveBoolean from './rules/require-primitive-boolean.js';
import preferDateFns from './rules/prefer-date-fns.js';
import requireNumberIsNaN from './rules/require-number-is-nan.js';
import noDoubleBang from './rules/no-double-bang.js';
import { toEslintRules } from '@murdough-solutions/eslint-utils';

// Option types are local, non-exported interfaces in each rule file;
// toEslintRules re-types rules as RuleModule<string, unknown[]>, so they
// never appear in the emitted index.d.ts.

export const rules = toEslintRules({
  'require-dispose': requireDispose,
  'require-immutable-dates': requireImmutableDates,
  'no-implicit-timezone': noImplicitTimezone,
  'require-primitive-string': requirePrimitiveString,
  'require-primitive-number': requirePrimitiveNumber,
  'require-primitive-boolean': requirePrimitiveBoolean,
  'prefer-date-fns': preferDateFns,
  'require-number-is-nan': requireNumberIsNaN,
  'no-double-bang': noDoubleBang,
});
