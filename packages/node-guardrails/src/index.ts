export * from './lib/node-guardrails.js';
import requireDispose from './rules/require-dispose.js';
import { toEslintRules } from '@murdough-solutions/eslint-utils';

// Option types are declared here (not re-exported from the rules) so the
// emitted index.d.ts has no relative imports and resolves under every
// moduleResolution mode.

export const rules = toEslintRules({
  'require-dispose': requireDispose,
});
