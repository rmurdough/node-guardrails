import { typedRuleTester } from '../utils/rule-tester.js';
import rule from './no-implicit-timezone.js';

const filename = 'file.ts';

typedRuleTester.run('no-implicit-timezone', rule, {
  valid: [
    // Construction without host-timezone components.
    { code: 'new Date()', filename },
    { code: 'new Date(1700000000000)', filename },
    { code: 'const d0 = new Date(); const d1 = new Date(d0);', filename },
    // Offset-bearing and date-only literals are unambiguous.
    { code: "new Date('2026-01-02T09:00:00Z')", filename },
    { code: "new Date('2026-01-02T09:00:00.500+09:00')", filename },
    { code: "new Date('2026-01-02')", filename },
    // Date statics are explicit or instant-based.
    { code: 'Date.UTC(2020, 0, 1); Date.now();', filename },
    // Instant-based and UTC accessors are allowed.
    {
      code: 'const d = new Date(); d.getTime(); d.getTimezoneOffset(); d.valueOf();',
      filename,
    },
    {
      code: 'const d = new Date(); d.toISOString(); d.toJSON(); d.toUTCString();',
      filename,
    },
    {
      code: 'const d = new Date(); d.getUTCMonth(); d.getUTCDate(); d.getUTCFullYear();',
      filename,
    },
    // Locale formatting with an explicit timeZone is fine.
    {
      code: "const d = new Date(); d.toLocaleString('en-US', { timeZone: 'UTC' });",
      filename,
    },
    {
      code: "new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo' });",
      filename,
    },
    // A spread before an explicit timeZone leaves the value statically known.
    {
      code: "declare const base: {}; new Intl.DateTimeFormat('en-US', { ...base, timeZone: 'UTC' });",
      filename,
    },
    // A spread after the property makes the object uncertain — skipped.
    {
      code: "declare const base: {}; new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...base });",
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
    {
      code: "const cal = { toString(): string { return 'cal'; } }; cal.toString();",
      filename,
    },
    // Referencing an accessor without calling it is not a call.
    { code: 'const d = new Date(); const fn = d.getMonth;', filename },
    // Computed member access and destructured methods are outside static
    // analysis coverage.
    { code: "const d = new Date(); d['getMonth']();", filename },
    {
      code: 'const d = new Date(); const { getDate } = d; getDate();',
      filename,
    },
    // Dynamic options are skipped — the options argument must be a literal.
    {
      code: "declare const opts: Intl.DateTimeFormatOptions; new Intl.DateTimeFormat('en-US', opts);",
      filename,
    },
    {
      code: "declare const opts: Record<string, string>; const d = new Date(); d.toLocaleString('en-US', opts);",
      filename,
    },
    // Spread constructor arguments are dynamic.
    {
      code: 'declare const args: [number, number]; new Date(...args);',
      filename,
    },
    // Non-literal strings are dynamic — string parsing is owned by
    // prefer-date-fns.
    { code: 'declare const s: string; new Date(s); Date.parse(s);', filename },
    {
      code: 'declare const s: string; new Date(`2026-01-02T09:00:00${s}`); Date.parse(`2026-01-02T09:00:00${s}`);',
      filename,
    },
  ],
  invalid: [
    // Local-component construction (two or more arguments).
    {
      code: 'new Date(2020, 0, 1)',
      filename,
      errors: [{ messageId: 'localConstruction', line: 1, column: 1 }],
    },
    {
      code: 'new Date(2020, 1)',
      filename,
      errors: [{ messageId: 'localConstruction' }],
    },
    // Callable Date() without new.
    {
      code: 'Date()',
      filename,
      errors: [{ messageId: 'hostTzCall', line: 1, column: 1 }],
    },
    // The eight local accessors on a Date.
    {
      code: 'const d = new Date(); d.getDate(); d.getDay(); d.getFullYear(); d.getHours(); d.getMilliseconds(); d.getMinutes(); d.getMonth(); d.getSeconds();',
      filename,
      errors: [
        { messageId: 'localAccessor', data: { name: 'getDate' } },
        { messageId: 'localAccessor', data: { name: 'getDay' } },
        { messageId: 'localAccessor', data: { name: 'getFullYear' } },
        { messageId: 'localAccessor', data: { name: 'getHours' } },
        { messageId: 'localAccessor', data: { name: 'getMilliseconds' } },
        { messageId: 'localAccessor', data: { name: 'getMinutes' } },
        { messageId: 'localAccessor', data: { name: 'getMonth' } },
        { messageId: 'localAccessor', data: { name: 'getSeconds' } },
      ],
    },
    // Host-timezone string formatting on a Date.
    {
      code: 'const d = new Date(); d.toString(); d.toDateString(); d.toTimeString();',
      filename,
      errors: [
        { messageId: 'hostTzFormatting', data: { name: 'toString' } },
        { messageId: 'hostTzFormatting', data: { name: 'toDateString' } },
        { messageId: 'hostTzFormatting', data: { name: 'toTimeString' } },
      ],
    },
    // Intl.DateTimeFormat without an explicit timeZone — new and call forms.
    {
      code: "new Intl.DateTimeFormat('en-US')",
      filename,
      errors: [
        { messageId: 'missingTimeZone', data: { name: 'Intl.DateTimeFormat' } },
      ],
    },
    {
      code: "Intl.DateTimeFormat('en-US')",
      filename,
      errors: [
        { messageId: 'missingTimeZone', data: { name: 'Intl.DateTimeFormat' } },
      ],
    },
    // Options object without a timeZone key; empty options; null options
    // (a runtime pattern the TS signature rejects — the rule is structural).
    {
      code: "new Intl.DateTimeFormat('en-US', {})",
      filename,
      errors: [{ messageId: 'missingTimeZone' }],
    },
    {
      code: "new Intl.DateTimeFormat('en-US', { dateStyle: 'full' })",
      filename,
      errors: [{ messageId: 'missingTimeZone' }],
    },
    {
      code: "new Intl.DateTimeFormat('en-US', null)",
      filename,
      errors: [{ messageId: 'missingTimeZone' }],
    },
    // A static empty timeZone is not explicit.
    {
      code: "const d = new Date(); d.toLocaleString('en-US', { timeZone: '' });",
      filename,
      errors: [
        { messageId: 'missingTimeZone', data: { name: 'toLocaleString' } },
      ],
    },
    // toLocale* without options / without timeZone.
    {
      code: 'const d = new Date(); d.toLocaleString(); d.toLocaleDateString(); d.toLocaleTimeString();',
      filename,
      errors: [
        { messageId: 'missingTimeZone', data: { name: 'toLocaleString' } },
        {
          messageId: 'missingTimeZone',
          data: { name: 'toLocaleDateString' },
        },
        {
          messageId: 'missingTimeZone',
          data: { name: 'toLocaleTimeString' },
        },
      ],
    },
    {
      code: "const d = new Date(); d.toLocaleDateString('en-US', { dateStyle: 'full' });",
      filename,
      errors: [
        {
          messageId: 'missingTimeZone',
          data: { name: 'toLocaleDateString' },
        },
      ],
    },
    // ISO-like literals without an offset — reported on the literal.
    {
      code: "new Date('2026-01-02T09:00:00')",
      filename,
      errors: [{ messageId: 'missingOffset', line: 1, column: 10 }],
    },
    {
      code: "Date.parse('2026-01-02 09:00:00.500')",
      filename,
      errors: [{ messageId: 'missingOffset', line: 1, column: 12 }],
    },
    {
      code: "new Date('2026-01-02T09:00')",
      filename,
      errors: [{ messageId: 'missingOffset' }],
    },
    {
      code: 'new Date(`2026-01-02T09:00:00`)',
      filename,
      errors: [{ messageId: 'missingOffset' }],
    },
    // Union receivers are judged by their constituents — a Date in the union
    // is still flagged (mirrors require-immutable-dates).
    {
      code: 'declare const n: Date | null; n?.getDate();',
      filename,
      errors: [{ messageId: 'localAccessor', data: { name: 'getDate' } }],
    },
    // Subclasses and intersections with Date are still Dates.
    {
      code: 'class MyDate extends Date {}; new MyDate().getMonth();',
      filename,
      errors: [{ messageId: 'localAccessor', data: { name: 'getMonth' } }],
    },
    {
      code: 'declare const x: Date & { tag: string }; x.toDateString();',
      filename,
      errors: [
        { messageId: 'hostTzFormatting', data: { name: 'toDateString' } },
      ],
    },
  ],
});
