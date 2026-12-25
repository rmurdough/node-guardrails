import tsParser from '@typescript-eslint/parser';
import { templateParser } from 'angular-eslint';
import { RuleTester } from 'eslint';
import type { Linter } from 'eslint';
import { describe, it } from 'vitest';
import { toEslintRule } from '@murdough-solutions/eslint-utils';
import type { AnyRuleModule } from '@murdough-solutions/eslint-utils';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

type RuleTests = Parameters<RuleTester['run']>[2];

class GuardrailRuleTester {
  readonly #tester: RuleTester;

  constructor(config: Linter.Config) {
    this.#tester = new RuleTester(config);
  }

  run(name: string, rule: AnyRuleModule, tests: RuleTests): void {
    this.#tester.run(name, toEslintRule(rule), tests);
  }
}

export const templateRuleTester = new GuardrailRuleTester({
  languageOptions: { parser: templateParser },
});

export const ruleTester = new GuardrailRuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  },
});
