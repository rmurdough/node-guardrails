import * as path from 'node:path';
import tsParser from '@typescript-eslint/parser';
import { RuleTester } from 'eslint';
import type { Linter } from 'eslint';
import { describe, it } from 'vitest';
import { toEslintRule } from '@murdough-solutions/eslint-utils';
import type { AnyRuleModule } from '@murdough-solutions/eslint-utils';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

type RuleTests = Parameters<RuleTester['run']>[2];

class TypeScriptRuleTester {
  readonly #tester: RuleTester;

  constructor(config: Linter.Config) {
    this.#tester = new RuleTester(config);
  }

  run(name: string, rule: AnyRuleModule, tests: RuleTests): void {
    this.#tester.run(name, toEslintRule(rule), tests);
  }
}

const fixturesDir = path.join(import.meta.dirname, '../rules/fixtures');

export const ruleTester = new TypeScriptRuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  },
});

export const typedRuleTester = new TypeScriptRuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      projectService: true,
      tsconfigRootDir: fixturesDir,
    },
  },
});
