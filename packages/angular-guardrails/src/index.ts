export * from './lib/angular-guardrails.js';
import { toEslintRules } from '@murdough-solutions/eslint-utils';
import noBypassSecurityTrust from './rules/no-bypass-security-trust.js';
import noNestedForm from './rules/no-nested-form.js';
import noSubscribeInConstructorOrNgOnInit from './rules/no-subscribe-in-constructor-or-ng-on-init.js';
import requireFormForFormGroup from './rules/require-form-for-form-group.js';

// Option types are declared here (not re-exported from the rules) so the
// emitted index.d.ts has no relative imports and resolves under every
// moduleResolution mode.

export const rules = toEslintRules({
  'no-bypass-security-trust': noBypassSecurityTrust,
  'no-nested-form': noNestedForm,
  'no-subscribe-in-constructor-or-ng-on-init':
    noSubscribeInConstructorOrNgOnInit,
  'require-form-for-form-group': requireFormForFormGroup,
});
