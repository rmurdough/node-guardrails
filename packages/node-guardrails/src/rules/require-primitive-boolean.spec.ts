import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-primitive-boolean.js';

ruleTester.run('require-primitive-boolean', rule, {
  valid: [
    'const b = value !== null && value !== undefined;',
    'const b = value === true;',
    // A name the file declares shadows the wrapper global.
    'function Boolean(value) { return value; } const b = Boolean(1);',
    // Primitive type annotations.
    'let b: boolean = value !== null;',
    'function f(a: boolean): boolean { return a === true; }',
    // File-local type declarations shadow the wrapper type.
    'type Boolean = boolean; let x: Boolean;',
    'interface Boolean { valueOf(): boolean } let x: Boolean;',
    'import type { Boolean } from "shadow"; let x: Boolean;',
    'function f<Boolean>(x: Boolean): Boolean { return x; }',
  ],
  invalid: [
    {
      code: 'const b = Boolean(value);',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const boxed = new Boolean(value);',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const b = Boolean();',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'log(Boolean(value));',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const b = flag ? Boolean(a) : new Boolean(c);',
      errors: [{ messageId: 'usePrimitive' }, { messageId: 'usePrimitive' }],
    },
    {
      code: 'let b: Boolean;',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'function f(a: Boolean): void {}',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'type X = Boolean;',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'const x = value as Boolean;',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'const arr: Array<Boolean> = [];',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'class Box implements Boolean {}',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'interface Foo extends Boolean {}',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'let a: Boolean; let b: Boolean;',
      errors: [
        { messageId: 'usePrimitiveType' },
        { messageId: 'usePrimitiveType' },
      ],
    },
  ],
});
