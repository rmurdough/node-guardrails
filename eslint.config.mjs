import nx from '@nx/eslint-plugin';

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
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
    files: [
      '**/*.ts',
      '**/*.cts',
      '**/*.mts',
      '**/*.js',
      '**/*.cjs',
      '**/*.mjs',
    ],
    // Override or add rules here
    rules: {},
  },
];
