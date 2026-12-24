import { describe, expect, it } from 'vitest';
import { toEslintRule, toEslintRules } from './to-eslint-rule.js';
import type { AnyRuleModule } from './to-eslint-rule.js';

const rule: AnyRuleModule = {
  meta: { type: 'problem', messages: {}, schema: [] },
  create: () => ({}),
};

describe('toEslintRule', () => {
  it('passes the rule through unchanged', () => {
    expect(toEslintRule(rule)).toBe(rule);
  });
});

describe('toEslintRules', () => {
  it('passes the rules record through unchanged', () => {
    const rules = { 'my-rule': rule };
    expect(toEslintRules(rules)).toBe(rules);
  });
});
