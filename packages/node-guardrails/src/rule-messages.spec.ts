import type { Rule } from 'eslint';
import { describe, expect, it } from 'vitest';
import { rules } from './index.js';

// Enforcement guard: published rule messages must stay generic — they
// describe the rule's behaviour and never point at outside sources. The
// checks below are structural (scoped package references, absolute URLs),
// so this file never embeds the third-party names it bans.
const FORBIDDEN_MESSAGE_PATTERNS: readonly RegExp[] = [
  // Scoped package or repository references, e.g. @org/package.
  /@[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+/,
  // Absolute URLs.
  /https?:\/\/\S+/i,
];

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

  it('no message points at an outside source', () => {
    for (const [name, rule] of Object.entries(rules)) {
      for (const [messageId, message] of Object.entries(messagesOf(rule))) {
        for (const pattern of FORBIDDEN_MESSAGE_PATTERNS) {
          expect(
            message,
            `rule "${name}" message "${messageId}" points at an outside source`,
          ).not.toMatch(pattern);
        }
      }
    }
  });
});
