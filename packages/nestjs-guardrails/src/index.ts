export * from './lib/nestjs-guardrails.js';
import { toEslintRules } from '@murdough-solutions/eslint-utils';
import requireInjectDecorator from './rules/require-inject-decorator.js';
import requireTypedControllerParams from './rules/require-typed-controller-params.js';

export const rules = toEslintRules({
  'require-inject-decorator': requireInjectDecorator,
  'require-typed-controller-params': requireTypedControllerParams,
});
