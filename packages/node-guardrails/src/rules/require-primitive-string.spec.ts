import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-primitive-string.js';

ruleTester.run('require-primitive-string', rule, {
  valid: [
    'const s = `${value}`;',
    'const s = String.raw`raw ${value}`;',
    // A name the file declares shadows the wrapper global.
    'function String(value) { return `${value}`; } const s = String(1);',
    // Primitive type annotations.
    'let s: string = `${value}`;',
    'function f(a: string): string { return a; }',
    // File-local type declarations shadow the wrapper type.
    'type String = string; let x: String;',
    'interface String { length: number } let x: String;',
    'import type { String } from "shadow"; let x: String;',
    'function f<String>(x: String): String { return x; }',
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
    {
      code: 'let s: String;',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'function f(a: String): void {}',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'type X = String | null;',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'const x = value as String;',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'const arr: Array<String> = [];',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'class Box implements String {}',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'interface Foo extends String {}',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'let a: String; let b: String;',
      errors: [
        { messageId: 'usePrimitiveType' },
        { messageId: 'usePrimitiveType' },
      ],
    },
  ],
});
