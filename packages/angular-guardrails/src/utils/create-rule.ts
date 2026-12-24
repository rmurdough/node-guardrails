import { ESLintUtils } from '@typescript-eslint/utils';

export const createRule = ESLintUtils.RuleCreator(
  (name) =>
    `https://github.com/rmurdough/node-guardrails/blob/main/packages/angular-guardrails/src/rules/${name}.ts`,
);
