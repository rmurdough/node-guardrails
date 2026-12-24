export * from './lib/angular-guardrails.js';
import { toEslintRules } from '@murdough-solutions/eslint-utils';
import noNestedForm from './rules/no-nested-form.js';
import requireFormForFormGroup from './rules/require-form-for-form-group.js';

// Option types are declared here (not re-exported from the rules) so the
// emitted index.d.ts has no relative imports and resolves under every
// moduleResolution mode.

export const rules = toEslintRules({
  'no-nested-form': noNestedForm,
  'require-form-for-form-group': requireFormForFormGroup,
});
