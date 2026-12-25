import baseConfig from '../../eslint.config.mjs';

const eslintConfig = [
  {
    ignores: ['src/rules/fixtures/**'],
  },
  ...baseConfig,
  {
    files: ['**/*.json'],
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          // eslint is a peer dependency for consumers (the published rule
          // types reference ESLint's Rule.RuleModule), not imported by this
          // package's own source.
          ignoredDependencies: ['eslint'],
          ignoredFiles: [
            '{projectRoot}/eslint.config.{js,cjs,mjs,ts,cts,mts}',
            '{projectRoot}/vite.config.{js,ts,mjs,mts}',
            // Test-only files: dependency-checks only validates the production
            // dependency sections, so test-harness imports (vitest,
            // angular-eslint, @typescript-eslint/parser) can never be
            // satisfied there.
            '{projectRoot}/src/**/*.spec.ts',
            '{projectRoot}/src/utils/rule-tester.ts',
          ],
        },
      ],
    },
    languageOptions: {
      parser: await import('jsonc-eslint-parser'),
    },
  },
  {
    ignores: ['**/out-tsc'],
  },
];

export default eslintConfig;
