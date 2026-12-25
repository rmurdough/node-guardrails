import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-primitive-string.js';

ruleTester.run('require-primitive-string', rule, {
  valid: [
    'const s = `${value}`;',
    'const s = String.raw`raw ${value}`;',
    // A name the file declares shadows the wrapper global.
    'function String(value) { return `${value}`; } const s = String(1);',
  ],
  invalid: [
    {
      code: 'const s = String(value);',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const boxed = new String(value);',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const s = String();',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'log(String(value));',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const s = flag ? String(a) : new String(b);',
      errors: [{ messageId: 'usePrimitive' }, { messageId: 'usePrimitive' }],
    },
  ],
});
