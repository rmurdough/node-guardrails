import { typedRuleTester } from '../utils/rule-tester.js';
import rule from './require-immutable-dates.js';

const filename = 'file.ts';

const declarations = `
declare function consume(value: unknown): void;
`;

function code(body: string): string {
  return `${declarations}\n${body}`;
}

typedRuleTester.run('require-immutable-dates', rule, {
  valid: [
    // Reading a Date is fine — only mutators are banned.
    { code: code('const d = new Date(); consume(d.getTime());'), filename },
    {
      code: code(
        'const d = new Date(); consume(d.toISOString(), d.getFullYear(), d.getMonth());',
      ),
      filename,
    },
    // Constructing Dates is fine.
    { code: code('const d = new Date(2020, 0, 1);'), filename },
    // Statics on the Date constructor are not mutators.
    {
      code: code(
        "consume(Date.now()); consume(Date.parse('2020-01-01T00:00:00Z'));",
      ),
      filename,
    },
    // Non-Date objects that happen to have the same method names are not
    // flagged — the receiver's type decides.
    {
      code: code(
        'const cal = { setMonth(month: number): void { consume(month); } }; cal.setMonth(0);',
      ),
      filename,
    },
    {
      code: code(
        'declare const cal: { setTime(time: number): void; setMonth(month: number): void }; cal.setTime(0); cal.setMonth(0);',
      ),
      filename,
    },
    {
      code: code(
        'class Calendar { setMonth(month: number): void { consume(month); } } const cal = new Calendar(); cal.setMonth(0);',
      ),
      filename,
    },
    // Referencing a mutator without calling it is not a mutation.
    {
      code: code('declare const d: Date; const fn = d.setMonth; consume(fn);'),
      filename,
    },
  ],
  invalid: [
    // The three mutators banned by the original no-restricted-syntax setup.
    {
      code: code('const d = new Date(); d.setMonth(0);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setMonth' } }],
    },
    {
      code: code('declare const d: Date; d.setFullYear(2020);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setFullYear' } }],
    },
    {
      code: code('declare const d: Date; d.setDate(1);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setDate' } }],
    },
    // Every other Date mutator is banned too, not just the classic three.
    {
      code: code('declare const d: Date; d.setTime(0);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setTime' } }],
    },
    {
      code: code('declare const d: Date; d.setHours(1);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setHours' } }],
    },
    {
      code: code('declare const d: Date; d.setUTCFullYear(2020);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setUTCFullYear' } }],
    },
    {
      code: code('declare const d: Date; d.setYear(2020);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setYear' } }],
    },
    // The receiver can be any expression typed as Date.
    {
      code: code('const box = { d: new Date() }; box.d.setMonth(0);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setMonth' } }],
    },
    {
      code: code('declare function makeDate(): Date; makeDate().setHours(0);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setHours' } }],
    },
    // Subclasses of Date are still Dates.
    {
      code: code(
        'class BizDate extends Date {} const d = new BizDate(); d.setMonth(0);',
      ),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setMonth' } }],
    },
    // Nullable receivers: the call still mutates the Date when present.
    {
      code: code('declare const d: Date | null; d?.setMonth(0);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setMonth' } }],
    },
    {
      code: code('declare const d: Date | undefined; d!.setHours(0);'),
      filename,
      errors: [{ messageId: 'mutateDate', data: { name: 'setHours' } }],
    },
  ],
});
