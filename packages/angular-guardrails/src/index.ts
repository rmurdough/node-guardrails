export * from './lib/angular-guardrails.js';
import { toEslintRules } from '@murdough-solutions/eslint-utils';
import noBypassSecurityTrust from './rules/no-bypass-security-trust.js';
import noNestedForm from './rules/no-nested-form.js';
import noSubscribeInConstructorOrNgOnInit from './rules/no-subscribe-in-constructor-or-ng-on-init.js';
import noTemplateDrivenForms from './rules/no-template-driven-forms.js';
import requireFormForFormGroup from './rules/require-form-for-form-group.js';
import requireReadonlyComponentProperty from './rules/require-readonly-component-property.js';
import requireSubscribeTeardown from './rules/require-subscribe-teardown.js';

// Option types are local, non-exported interfaces in each rule file;
// toEslintRules re-types rules as RuleModule<string, unknown[]>, so they
// never appear in the emitted index.d.ts.

export const rules = toEslintRules({
  'no-bypass-security-trust': noBypassSecurityTrust,
  'no-nested-form': noNestedForm,
  'no-subscribe-in-constructor-or-ng-on-init':
    noSubscribeInConstructorOrNgOnInit,
  'no-template-driven-forms': noTemplateDrivenForms,
  'require-form-for-form-group': requireFormForFormGroup,
  'require-readonly-component-property': requireReadonlyComponentProperty,
  'require-subscribe-teardown': requireSubscribeTeardown,
});
