import nx from '@nx/eslint-plugin';
import tseslint from 'typescript-eslint';

// This repo ships ESLint rules, so it holds itself to the strictest tier:
// typescript-eslint's strict-type-checked config — 76 error-level rules
// including the type-aware checks (no-unsafe-*, no-floating-promises,
// restrict-template-expressions, unbound-method, ...).
//
// typescript-eslint v8's shared configs are deliberately unscoped when
// spread raw (they expect to be composed inside a `files`-scoped config via
// `extends`), so each entry lacking `files` is scoped to the TS globs here —
// the strict rules and the TS parser must not leak onto .js/.mjs/.json files,
// which keep the JavaScript configs below. Spread after the Nx configs so
// the stricter rule options win over `recommended`.
const strictTypeChecked = tseslint.configs.strictTypeChecked.map((config) =>
  config.files ? config : { ...config, files: [tseslint.globs.ts] },
);

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  ...strictTypeChecked,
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
    // strict-type-checked rules above can reason about real types.
    files: [tseslint.globs.ts],
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
  },
];
