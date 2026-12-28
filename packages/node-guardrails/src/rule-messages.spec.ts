import type { Rule } from 'eslint';
import { describe, expect, it } from 'vitest';
import { rules } from './index.js';

// Enforcement guard: published rule messages must stay generic — they
// describe the rule's behaviour, never the provenance of this code. The
// pattern below is the ban list itself (enforcement data), not an
// attribution to any project.
const FORBIDDEN_MESSAGE_PATTERN = /alakai|banyan/i;

function messagesOf(rule: Rule.RuleModule): Record<string, string> {
  return rule.meta?.messages ?? {};
}

describe('rule messages', () => {
  it('every rule defines at least one message', () => {
    for (const [name, rule] of Object.entries(rules)) {
      expect(
        Object.keys(messagesOf(rule)).length,
        `rule "${name}" defines no meta.messages`,
      ).toBeGreaterThan(0);
    }
  });

  it('no message mentions a source repository', () => {
    for (const [name, rule] of Object.entries(rules)) {
      for (const [messageId, message] of Object.entries(messagesOf(rule))) {
        expect(
          message,
          `rule "${name}" message "${messageId}" mentions a source repository`,
        ).not.toMatch(FORBIDDEN_MESSAGE_PATTERN);
      }
    }
  });
});
