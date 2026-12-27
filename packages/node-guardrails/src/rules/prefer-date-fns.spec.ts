import { typedRuleTester } from '../utils/rule-tester.js';
import rule from './prefer-date-fns.js';

const filename = 'file.ts';

typedRuleTester.run('prefer-date-fns', rule, {
  valid: [
    // Component-style and timestamp construction is not string parsing.
    { code: 'new Date(2020, 0, 1)', filename },
    { code: 'new Date(1700000000000)', filename },
    { code: 'new Date()', filename },
    { code: 'const d0 = new Date(); const d1 = new Date(d0);', filename },
    // Date statics are not a footgun.
    { code: 'Date.now(); Date.UTC(2020, 0, 1);', filename },
    // The toString family is not a component accessor.
    {
      code: 'const d = new Date(); d.toString(); d.toISOString();',
      filename,
    },
    // UTC accessors are out of scope — date-fns exports no replacement.
    {
      code: 'const d = new Date(); d.getUTCMonth(); d.getTimezoneOffset();',
      filename,
    },
    // Mutators are owned by require-immutable-dates.
    { code: 'const d = new Date(); d.setMonth(0);', filename },
    // Same-named methods on non-Date receivers are not flagged — the
    // receiver's type decides.
    {
      code: 'const cal = { getMonth(m: number): number { return m; } }; cal.getMonth(1);',
      filename,
    },
    // Referencing an accessor without calling it is not a call.
    { code: 'const d = new Date(); const fn = d.getMonth;', filename },
    // Timestamps are numbers, not strings.
    { code: 'declare const ms: number; new Date(ms);', filename },
    // Annex-B getYear() is out of scope — not a key of ACCESSOR_REPLACEMENTS.
    {
      code: 'declare const d: Date & { getYear(): number }; d.getYear();',
      filename,
    },
  ],
  invalid: [
    // new Date(string): literal, variable and template-literal arguments.
    {
      code: "new Date('2020-01-01')",
      filename,
      errors: [{ messageId: 'parseString' }],
    },
    {
      code: 'declare const s: string; new Date(s);',
      filename,
      errors: [{ messageId: 'parseString' }],
    },
    {
      code: 'declare const s: string; new Date(`day ${s}`);',
      filename,
      errors: [{ messageId: 'parseString' }],
    },
    // Date.parse(string): the same footgun in static form.
    {
      code: "Date.parse('2020-01-01')",
      filename,
      errors: [{ messageId: 'parseString' }],
    },
    {
      code: 'declare const s: string; Date.parse(s);',
      filename,
      errors: [{ messageId: 'parseString' }],
    },
    // getFullYear maps to date-fns getYear (the renamed mapping).
    {
      code: 'const d = new Date(); d.getFullYear();',
      filename,
      errors: [
        {
          messageId: 'accessor',
          data: { name: 'getFullYear', replacement: 'getYear' },
        },
      ],
    },
    // The eight same-named accessors map to same-named date-fns functions.
    {
      code: 'const d = new Date(); d.getMonth(); d.getDate(); d.getDay(); d.getHours(); d.getMinutes(); d.getSeconds(); d.getMilliseconds(); d.getTime();',
      filename,
      errors: [
        { messageId: 'accessor' },
        { messageId: 'accessor' },
        { messageId: 'accessor' },
        { messageId: 'accessor' },
        { messageId: 'accessor' },
        { messageId: 'accessor' },
        { messageId: 'accessor' },
        { messageId: 'accessor' },
      ],
    },
    // Union receivers and optional chaining are still flagged. `declare`
    // keeps the union at the use site — a `const` initialized to `null`
    // would be narrowed to `null` by control-flow analysis.
    {
      code: 'declare const n: Date | null; n?.getMonth();',
      filename,
      errors: [
        {
          messageId: 'accessor',
          data: { name: 'getMonth', replacement: 'getMonth' },
        },
      ],
    },
    // Subclasses of Date are still Dates.
    {
      code: 'class MyDate extends Date {}; new MyDate().getMonth();',
      filename,
      errors: [
        {
          messageId: 'accessor',
          data: { name: 'getMonth', replacement: 'getMonth' },
        },
      ],
    },
    // Intersections with Date are judged by their constituents.
    {
      code: 'declare const x: Date & { tag: string }; x.getMonth();',
      filename,
      errors: [
        {
          messageId: 'accessor',
          data: { name: 'getMonth', replacement: 'getMonth' },
        },
      ],
    },
  ],
});
