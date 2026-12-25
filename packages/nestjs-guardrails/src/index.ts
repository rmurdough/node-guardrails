export * from './lib/nestjs-guardrails.js';
import { toEslintRules } from '@murdough-solutions/eslint-utils';
import requireInjectDecorator from './rules/require-inject-decorator.js';

export const rules = toEslintRules({
  'require-inject-decorator': requireInjectDecorator,
});
