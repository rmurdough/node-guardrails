import nx from '@nx/eslint-plugin';
import tseslint from 'typescript-eslint';

// This repo ships ESLint rules, so it holds itself to the complete set of
// officially curated typescript-eslint rules: all six shared tiers —
// recommended, strict, stylistic and their type-checked variants. The tiers
// are cumulative, so that union reduces exactly to strictTypeChecked +
// stylisticTypeChecked (97 error-level rules, including the type-aware
// no-unsafe-*, no-floating-promises and restrict-template-expressions
// families).
//
// typescript-eslint v8's shared configs are deliberately unscoped when
// spread raw (they expect to be composed inside a `files`-scoped config via
// `extends`), so each entry lacking `files` is scoped to the TS globs here —
// the rules and the TS parser must not leak onto .js/.mjs/.json files,
// which keep the JavaScript configs below. Spread after the Nx configs so
// the stricter rule options win over `recommended`.
const scopeToTs = (config) =>
  config.files ? config : { ...config, files: [tseslint.globs.ts] };
const curatedTiers = [
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
].map(scopeToTs);

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  ...curatedTiers,
  {
    // Official rules that no curated tier enables by default, adopted
    // explicitly on top of the tiers.
    files: [tseslint.globs.ts],
    rules: {
      '@typescript-eslint/explicit-function-return-type': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'function', format: ['camelCase'] },
        { selector: 'typeLike', format: ['PascalCase'] },
      ],
      '@typescript-eslint/prefer-readonly': 'error',
      '@typescript-eslint/promise-function-async': 'error',
      '@typescript-eslint/require-array-sort-compare': 'error',
      '@typescript-eslint/strict-boolean-expressions': 'error',
      // AST-node dispatch switches handle the members that matter and let
      // `default` cover the rest — that is the intended pattern here.
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: true },
      ],
    },
  },
  {
    ignores: [
      '**/dist',
      '**/build',
      '**/vite.config.*.timestamp*',
      '**/vitest.config.*.timestamp*',
    ],
  },
  {
    files: ['**/*.ts', '**/*.js'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$'],
          depConstraints: [
            {
              sourceTag: 'scope:node-guardrails',
              onlyDependOnLibsWithTags: [
                'scope:node-guardrails',
                'scope:eslint-utils',
              ],
            },
            {
              sourceTag: 'scope:angular-guardrails',
              onlyDependOnLibsWithTags: [
                'scope:angular-guardrails',
                'scope:eslint-utils',
              ],
            },
            {
              sourceTag: 'scope:typeorm-guardrails',
              onlyDependOnLibsWithTags: [
                'scope:typeorm-guardrails',
                'scope:eslint-utils',
              ],
            },
            {
              sourceTag: 'scope:nestjs-guardrails',
              onlyDependOnLibsWithTags: [
                'scope:nestjs-guardrails',
                'scope:eslint-utils',
              ],
            },
            {
              sourceTag: 'scope:eslint-utils',
              onlyDependOnLibsWithTags: ['scope:eslint-utils'],
            },
          ],
        },
      ],
    },
  },
  {
    // Type-aware linting: the project service resolves each file to the
    // nearest tsconfig (lib for sources, spec for tests/configs), so the
    // tiered rules above can reason about real types.
    files: [tseslint.globs.ts],
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
  },
];
