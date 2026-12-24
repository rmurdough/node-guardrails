/// <reference types='vitest' />
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import * as path from 'path';

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/packages/angular-guardrails',
  plugins: [
    dts({
      entryRoot: 'src',
      tsconfigPath: path.join(import.meta.dirname, 'tsconfig.lib.json'),
    }),
  ],
  // Uncomment this if you are using workers.
  // worker: {
  //  plugins: [],
  // },
  // Configuration for building your library.
  // See: https://vite.dev/guide/build.html#library-mode
  build: {
    outDir: './dist',
    emptyOutDir: true,
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
    lib: {
      // Could also be a dictionary or array of multiple entry points.
      entry: 'src/index.ts',
      name: '@murdough-solutions/angular-guardrails',
      fileName: 'index',
      // Change this to the formats you want to support.
      // Don't forget to update your package.json as well.
      formats: ['es' as const],
    },
    rolldownOptions: {
      // External packages that should not be bundled into your library.
      // Node builtins must be external: without this the browser-targeted
      // build replaces them with empty stubs, so rules using fs/path throw
      // at runtime (e.g. "p.resolve is not a function").
      external: [
        /^node:/,
        '@murdough-solutions/eslint-utils',
        '@typescript-eslint/utils',
        '@angular-eslint/template-parser',
        'typescript',
      ],
    },
  },
  test: {
    name: '@murdough-solutions/angular-guardrails',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    // The no-nested-form fixtures include a deliberately invalid
    // *.spec.ts file (it proves the component index skips spec files), so
    // the fixtures directory is not a test source root.
    exclude: ['**/node_modules/**', '**/dist/**', 'src/rules/fixtures/**'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
    },
  },
}));
