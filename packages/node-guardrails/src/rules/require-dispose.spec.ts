import { typedRuleTester } from '../utils/rule-tester.js';
import rule from './require-dispose.js';

const filename = 'file.ts';

const declarations = `
declare class AsyncRes { [Symbol.asyncDispose](): Promise<void>; }
declare class SyncRes { [Symbol.dispose](): void; }
declare class Plain { close(): void; }
declare function beforeAll(fn: () => unknown): void;
declare function afterAll(fn: () => unknown): void;
declare function consume(value: unknown): void;
declare function expect(value: unknown): void;
declare const c: boolean;
declare const other: SyncRes;
`;

function code(body: string): string {
  return `${declarations}\n${body}`;
}

typedRuleTester.run('require-dispose', rule, {
  valid: [
    {
      code: code('async function f() { await using p = new AsyncRes(); }'),
      filename,
    },
    { code: code('function f() { using s = new SyncRes(); }'), filename },
    {
      code: code(
        'let p: AsyncRes; beforeAll(() => { p = new AsyncRes(); }); afterAll(async () => { await p[Symbol.asyncDispose](); });',
      ),
      filename,
    },
    {
      code: code(
        'let p: AsyncRes | undefined; beforeAll(() => { p = new AsyncRes(); }); afterAll(async () => { await p?.[Symbol.asyncDispose](); });',
      ),
      filename,
    },
    {
      code: code(
        'const s = new SyncRes(); try { consume(1); } finally { s[Symbol.dispose](); }',
      ),
      filename,
    },
    {
      code: code(
        'class Owner { p?: AsyncRes; start() { this.p = new AsyncRes(); } async stop() { await this.p?.[Symbol.asyncDispose](); } }',
      ),
      filename,
    },
    {
      code: code(
        'class Owner { p!: AsyncRes; start() { this.p = new AsyncRes(); } async stop() { await this.p[Symbol.asyncDispose](); } }',
      ),
      filename,
    },
    { code: code('function f() { return new AsyncRes(); }'), filename },
    { code: code('consume(new AsyncRes());'), filename },
    {
      code: code('function f() { const p = new AsyncRes(); return p; }'),
      filename,
    },
    {
      code: code('function f() { const p = new AsyncRes(); consume(p); }'),
      filename,
    },
    { code: code('const arr = [new SyncRes()]; consume(arr);'), filename },
    { code: code('const obj = { s: new SyncRes() }; consume(obj);'), filename },
    { code: code('function* g() { yield new SyncRes(); }'), filename },
    { code: code('export const shared = new AsyncRes();'), filename },
    { code: code('const x = new Plain();'), filename },
    {
      code: code(
        'class Owner { private readonly r = new AsyncRes(); async stop() { await this.r[Symbol.asyncDispose](); } }',
      ),
      filename,
    },
    {
      code: code(
        'class Owner { #r = new SyncRes(); stop() { this.#r[Symbol.dispose](); } }',
      ),
      filename,
    },
    {
      code: code(
        'async function f() { await using r = c ? new AsyncRes() : null; }',
      ),
      filename,
    },
    {
      code: code('function f(a?: SyncRes) { using r = a ?? new SyncRes(); }'),
      filename,
    },
    {
      code: code('function f(a?: SyncRes) { using r = a || new SyncRes(); }'),
      filename,
    },
    {
      code: code(
        'class Owner { p?: AsyncRes; start() { this.p = c ? new AsyncRes() : undefined; } async stop() { await this.p?.[Symbol.asyncDispose](); } }',
      ),
      filename,
    },
    {
      code: code(
        'class Owner { r = c ? new AsyncRes() : undefined; async stop() { await this.r?.[Symbol.asyncDispose](); } }',
      ),
      filename,
    },
    { code: code('const q = new AsyncRes(); expect(q);'), filename },
    {
      code: code(
        'function f() { const r = c ? new SyncRes() : undefined; return r ?? null; }',
      ),
      filename,
    },
    {
      code: code('const r = new SyncRes(); consume(c ? r : other);'),
      filename,
    },
    { code: code('new SyncRes()[Symbol.dispose]();'), filename },
    { code: code('new SyncRes()?.[Symbol.dispose]();'), filename },
    {
      code: code(
        'async function f() { await new AsyncRes()[Symbol.asyncDispose](); }',
      ),
      filename,
    },
    {
      code: code(
        'async function f() { await new AsyncRes()?.[Symbol.asyncDispose](); }',
      ),
      filename,
    },
    { code: code('const p = new AsyncRes(); export { p };'), filename },
    {
      code: code(
        'declare const dispose: unique symbol; declare class Fake { [dispose](): void; } const f = new Fake();',
      ),
      filename,
    },
  ],
  invalid: [
    {
      code: code('class Owner { private readonly r = new AsyncRes(); }'),
      filename,
      errors: [{ messageId: 'notDisposed', data: { name: 'AsyncRes' } }],
    },
    {
      code: code(
        'function a() { const r = new AsyncRes(); } async function b(r: AsyncRes) { await r[Symbol.asyncDispose](); }',
      ),
      filename,
      errors: [{ messageId: 'notDisposed', data: { name: 'AsyncRes' } }],
    },
    {
      code: code(
        'function a() { const q = new AsyncRes(); } function b() { const q = 1; expect(q); }',
      ),
      filename,
      errors: [{ messageId: 'notDisposed', data: { name: 'AsyncRes' } }],
    },
    {
      code: code('function f() { const r = c ? new AsyncRes() : null; }'),
      filename,
      errors: [{ messageId: 'notDisposed', data: { name: 'AsyncRes' } }],
    },
    {
      code: code('const p = new AsyncRes();'),
      filename,
      errors: [{ messageId: 'notDisposed', data: { name: 'AsyncRes' } }],
    },
    {
      code: code('let p: AsyncRes; beforeAll(() => { p = new AsyncRes(); });'),
      filename,
      errors: [{ messageId: 'notDisposed', data: { name: 'AsyncRes' } }],
    },
    {
      code: code('function f() { using r = new SyncRes() && undefined; }'),
      filename,
      errors: [{ messageId: 'notDisposed', data: { name: 'SyncRes' } }],
    },
    {
      code: code('new SyncRes();'),
      filename,
      errors: [{ messageId: 'notDisposed', data: { name: 'SyncRes' } }],
    },
    {
      code: code(
        'const p = new AsyncRes(); const q = new AsyncRes(); afterAll(() => q[Symbol.asyncDispose]());',
      ),
      filename,
      errors: [{ messageId: 'notDisposed', data: { name: 'AsyncRes' } }],
    },
  ],
});
