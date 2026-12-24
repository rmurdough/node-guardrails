import type { TSESLint } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';

export type AnyRuleModule = TSESLint.RuleModule<string, unknown[]>;

// typescript-eslint's RuleContext type still declares legacy context members
// (getAncestors, parserPath, ...) that ESLint's own type no longer has, so its
// RuleModule is not assignable to ESLint's Rule.RuleModule even though the
// runtime objects are interchangeable. These overloads re-type the same object
// without a type assertion.
export function toEslintRule(rule: AnyRuleModule): Rule.RuleModule;
export function toEslintRule(rule: unknown): unknown {
  return rule;
}

export function toEslintRules<RuleName extends string>(
  rules: Record<RuleName, AnyRuleModule>,
): Record<RuleName, Rule.RuleModule>;
export function toEslintRules(rules: unknown): unknown {
  return rules;
}
