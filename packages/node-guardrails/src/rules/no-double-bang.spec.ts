import { ruleTester } from '../utils/rule-tester.js';
import rule from './no-double-bang.js';

ruleTester.run('no-double-bang', rule, {
  valid: [
    // A single bang is not a double-bang.
    '!value',
    // Explicit coercion without bangs.
    'Boolean(value)',
    // An explicit comparison is the preferred replacement.
    'value !== undefined',
    // A bang applied to a non-unary expression.
    '!(a && b)',
    '!isReady',
  ],
  invalid: [
    {
      code: '!!value',
      errors: [{ messageId: 'doubleBang' }],
    },
    {
      code: 'if (!!value) {}',
      errors: [{ messageId: 'doubleBang' }],
    },
    {
      code: 'const enabled = !!obj;',
      errors: [{ messageId: 'doubleBang' }],
    },
    {
      // Parentheses do not change the AST, so this is still a double-bang.
      code: '!(!value)',
      errors: [{ messageId: 'doubleBang' }],
    },
    {
      // Each `!` applied to another `!` is reported: the outer and the middle,
      // but not the innermost (its argument is not a unary expression).
      code: '!!!value',
      errors: [{ messageId: 'doubleBang' }, { messageId: 'doubleBang' }],
    },
  ],
});
