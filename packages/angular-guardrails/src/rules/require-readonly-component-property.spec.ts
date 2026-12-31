import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-readonly-component-property.js';

ruleTester.run('require-readonly-component-property', rule, {
  valid: [
    // Already readonly.
    '@Component({}) class A { readonly x = 1; }',
    // Function-valued properties are out of scope.
    '@Component({}) class A { run = () => { this.x = 1; }; }',
    '@Component({}) class A { run = function () { return 1; }; }',
    // Without a @Component decorator the rule does not apply.
    'class A { x = 1; }',
    '@Injectable() class A { x = 1; }',
    // Getters and setters are accessors, not fields.
    '@Component({}) class A { get x() { return 1; } }',
    '@Component({}) class A { set x(value: number) {} }',
    // Ambient declare fields have no runtime value to protect.
    '@Component({}) class A { declare x: number; }',
    // A nested non-component class brings its own scope: its fields are not
    // the component's.
    '@Component({}) class A { run() { class B { x = 1; } } }',
    // The namespaced decorator form is recognised too.
    '@ng.Component({}) class A { readonly x = 1; }',
    // With ignorePrivateProperties, private fields may stay writable.
    {
      code: '@Component({}) class A { private x = 1; #secret = 2; }',
      options: [{ ignorePrivateProperties: true }],
    },
  ],
  invalid: [
    {
      code: '@Component({}) class A { x = 1; }',
      output: '@Component({}) class A { readonly x = 1; }',
      errors: [
        {
          messageId: 'missingReadonly',
          data: { name: 'x' },
          line: 1,
          column: 26,
        },
      ],
    },
    {
      // A typed field without an initializer is still a writable field.
      code: '@Component({}) class A { x: number; }',
      output: '@Component({}) class A { readonly x: number; }',
      errors: [{ messageId: 'missingReadonly', data: { name: 'x' } }],
    },
    {
      // public modifier: readonly goes after it.
      code: '@Component({}) class A { public x = 1; }',
      output: '@Component({}) class A { public readonly x = 1; }',
      errors: [{ messageId: 'missingReadonly', data: { name: 'x' } }],
    },
    {
      // private is reported by default.
      code: '@Component({}) class A { private x = 1; }',
      output: '@Component({}) class A { private readonly x = 1; }',
      errors: [{ messageId: 'missingReadonly', data: { name: 'x' } }],
    },
    {
      // ignorePrivateProperties: false (the default) still reports private.
      code: '@Component({}) class A { private x = 1; }',
      options: [{ ignorePrivateProperties: false }],
      output: '@Component({}) class A { private readonly x = 1; }',
      errors: [{ messageId: 'missingReadonly', data: { name: 'x' } }],
    },
    {
      // protected modifier.
      code: '@Component({}) class A { protected x = 1; }',
      output: '@Component({}) class A { protected readonly x = 1; }',
      errors: [{ messageId: 'missingReadonly', data: { name: 'x' } }],
    },
    {
      // static modifier: readonly goes after it.
      code: '@Component({}) class A { static a = 1; }',
      output: '@Component({}) class A { static readonly a = 1; }',
      errors: [{ messageId: 'missingReadonly', data: { name: 'a' } }],
    },
    {
      // Two modifiers: readonly goes after the last one.
      code: '@Component({}) class A { private static a = 1; }',
      output: '@Component({}) class A { private static readonly a = 1; }',
      errors: [{ messageId: 'missingReadonly', data: { name: 'a' } }],
    },
    {
      // Decorated field: readonly goes after the last decorator. The report
      // sits on the member, whose range starts at the first decorator.
      code: '@Component({}) class A { @Input() i = 8; }',
      output: '@Component({}) class A { @Input() readonly i = 8; }',
      errors: [
        {
          messageId: 'missingReadonly',
          data: { name: 'i' },
          line: 1,
          column: 26,
        },
      ],
    },
    {
      // Multiple decorators: after the last one.
      code: "@Component({}) class A { @Input() @HostBinding('cls') i = 8; }",
      output:
        "@Component({}) class A { @Input() @HostBinding('cls') readonly i = 8; }",
      errors: [{ messageId: 'missingReadonly', data: { name: 'i' } }],
    },
    {
      // Computed key: readonly goes before the whole member.
      code: "@Component({}) class A { ['foo'] = 1; }",
      output: "@Component({}) class A { readonly ['foo'] = 1; }",
      errors: [
        {
          messageId: 'missingReadonly',
          data: { name: "'foo'" },
          line: 1,
          column: 26,
        },
      ],
    },
    {
      // Soft-private field: reported like any other field.
      code: '@Component({}) class A { #secret = 42; }',
      output: '@Component({}) class A { readonly #secret = 42; }',
      errors: [{ messageId: 'missingReadonly', data: { name: '#secret' } }],
    },
    {
      // The namespaced decorator form (@ng.Component) is recognised.
      code: '@ng.Component({}) class A { x = 1; }',
      output: '@ng.Component({}) class A { readonly x = 1; }',
      errors: [
        {
          messageId: 'missingReadonly',
          data: { name: 'x' },
          line: 1,
          column: 29,
        },
      ],
    },
    {
      // A decorated class nested inside another class is still checked
      // against its own decorators.
      code: 'class Outer { run() { @Component({}) class Inner { x = 1; } } }',
      output:
        'class Outer { run() { @Component({}) class Inner { readonly x = 1; } } }',
      errors: [
        {
          messageId: 'missingReadonly',
          data: { name: 'x' },
          line: 1,
          column: 52,
        },
      ],
    },
    {
      // A decorated class expression is checked too.
      code: 'const A = @Component({}) class { x = 1; };',
      output: 'const A = @Component({}) class { readonly x = 1; };',
      errors: [
        {
          messageId: 'missingReadonly',
          data: { name: 'x' },
          line: 1,
          column: 34,
        },
      ],
    },
    {
      // Multi-line fixture with line/column assertions.
      code: [
        "@Component({ selector: 'app-x', template: '' })",
        'export class XComponent {',
        '  x = 1;',
        '}',
      ].join('\n'),
      output: [
        "@Component({ selector: 'app-x', template: '' })",
        'export class XComponent {',
        '  readonly x = 1;',
        '}',
      ].join('\n'),
      errors: [
        {
          messageId: 'missingReadonly',
          data: { name: 'x' },
          line: 3,
          column: 3,
        },
      ],
    },
  ],
});
