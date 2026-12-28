import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-number-is-nan.js';

ruleTester.run('require-number-is-nan', rule, {
  valid: [
    // The member form is never flagged.
    'Number.isNaN(value); Number.isFinite(value);',
    // A shadowed local of the same name is the developer's own function.
    'function isNaN(value: unknown): boolean { return value !== value; } isNaN(1);',
    // Script-mode top-level declarations live in the global scope, so this
    // pins the defs guard that keeps the rule off the developer's own
    // function. The override sits in parserOptions because tsParser
    // computes scopes from parserOptions.sourceType, which the harness base
    // config pins to 'module'.
    {
      code: 'function isNaN(value: unknown): boolean { return value !== value; } isNaN(1);',
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    // An import binding is not the global.
    "import { isNaN } from './utils'; isNaN(1);",
    // Referencing the global without calling it is not a call.
    'const f = isNaN;',
  ],
  invalid: [
    {
      code: 'isNaN(value);',
      errors: [{ messageId: 'coercingCheck' }],
      output: 'Number.isNaN(value);',
    },
    {
      code: 'isFinite(value);',
      errors: [{ messageId: 'coercingCheck' }],
      output: 'Number.isFinite(value);',
    },
    // The fixer reaches inside a larger expression.
    {
      code: 'if (!isNaN(value)) { run(value); }',
      errors: [{ messageId: 'coercingCheck' }],
      output: 'if (!Number.isNaN(value)) { run(value); }',
    },
    // A declared global is still the coercing global.
    {
      code: 'isNaN(1);',
      languageOptions: { globals: { isNaN: 'readonly' } },
      errors: [{ messageId: 'coercingCheck' }],
      output: 'Number.isNaN(1);',
    },
  ],
});
