import { ESLintUtils } from '@typescript-eslint/utils';

export interface RuleDocs {
  requiresTypeChecking?: boolean;
}

export const createRule = ESLintUtils.RuleCreator<RuleDocs>(
  (name) =>
    `https://github.com/rmurdough/node-guardrails/blob/main/packages/typeorm-guardrails/src/rules/${name}.ts`,
);
