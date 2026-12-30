import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-subscribe-teardown.js';

ruleTester.run('require-subscribe-teardown', rule, {
  valid: [
    // P1: teardown operator in the pipe (default completers).
    'this.service.data$.pipe(takeUntilDestroyed()).subscribe((v) => this.handle(v))',
    'this.data$.pipe(takeUntil(this.destroy$)).subscribe()',
    // A completing operator counts too.
    'this.data$.pipe(first()).subscribe()',
    // Member-form operator call (rxjs.takeUntil).
    'this.data$.pipe(rxjs.takeUntil(this.destroy$)).subscribe()',
    // Chained pipes: the operator sits in the first pipe of the chain.
    'this.data$.pipe(takeUntilDestroyed()).pipe(map((r) => r.x)).subscribe()',
    // P2: stored on a field, unsubscribed in an ngOnDestroy method.
    [
      'class A {',
      '  sub: Subscription;',
      '  load() { this.sub = this.data$.subscribe(); }',
      '  ngOnDestroy() { this.sub.unsubscribe(); }',
      '}',
    ].join('\n'),
    // P2: ngOnDestroy written as an arrow-function property.
    [
      'class A {',
      '  sub: Subscription;',
      '  load() { this.sub = this.data$.subscribe(); }',
      '  ngOnDestroy = () => { this.sub.unsubscribe(); };',
      '}',
    ].join('\n'),
    // P2: ngOnDestroy written as a function-expression property.
    [
      'class A {',
      '  sub: Subscription;',
      '  load() { this.sub = this.data$.subscribe(); }',
      '  ngOnDestroy = function () { this.sub.unsubscribe(); };',
      '}',
    ].join('\n'),
    // P2: DestroyRef.onDestroy callback unsubscribes the field.
    [
      'class A {',
      '  sub: Subscription;',
      '  constructor() {',
      '    const ref = inject(DestroyRef);',
      '    this.sub = this.data$.subscribe();',
      '    ref.onDestroy(() => { this.sub.unsubscribe(); });',
      '  }',
      '}',
    ].join('\n'),
    // P2: optional-chained unsubscribe receiver.
    [
      'class A {',
      '  sub: Subscription;',
      '  load() { this.sub = this.data$.subscribe(); }',
      '  ngOnDestroy() { this.sub?.unsubscribe(); }',
      '}',
    ].join('\n'),
    // P2: non-null-asserted unsubscribe receiver.
    [
      'class A {',
      '  sub: Subscription;',
      '  load() { this.sub = this.data$.subscribe(); }',
      '  ngOnDestroy() { this.sub!.unsubscribe(); }',
      '}',
    ].join('\n'),
    // A reassigned field still name-matches the hook (handle loss is out of scope).
    [
      'class A {',
      '  sub: Subscription;',
      '  load() {',
      '    this.sub = this.a$.subscribe();',
      '    this.sub = this.b$.subscribe();',
      '  }',
      '  ngOnDestroy() { this.sub.unsubscribe(); }',
      '}',
    ].join('\n'),
    // Custom completers: a project wrapper counts when listed.
    {
      code: 'this.data$.pipe(untilDestroyed()).subscribe()',
      options: [{ completers: ['untilDestroyed'] }],
    },
    // Limitation pin: operator placement is not validated — a teardown
    // operator anywhere in the pipe keeps the rule silent (rxjs-x owns placement).
    'this.data$.pipe(takeUntilDestroyed(), switchMap((x) => this.inner$)).subscribe()',
  ],
  invalid: [
    {
      // Bare subscribe: no pipe, no storage.
      code: 'this.data$.subscribe((v) => this.handle(v))',
      errors: [{ messageId: 'missingTeardown' }],
    },
    {
      // A pipe without a teardown operator.
      code: 'this.data$.pipe(map((r) => r.x)).subscribe()',
      errors: [{ messageId: 'missingTeardown' }],
    },
    {
      // finalize() runs a callback but does not tear the subscription down.
      code: 'this.data$.pipe(finalize(() => this.cleanup())).subscribe()',
      errors: [{ messageId: 'missingTeardown' }],
    },
    {
      // A merged source with no pipe.
      code: 'merge(a$, b$).subscribe()',
      errors: [{ messageId: 'missingTeardown' }],
    },
    {
      // Stored but no teardown hook at all.
      code: [
        'class A {',
        '  sub: Subscription;',
        '  load() { this.sub = this.data$.subscribe(); }',
        '}',
      ].join('\n'),
      errors: [{ messageId: 'storedWithoutUnsubscribe' }],
    },
    {
      // The hook unsubscribes a different field.
      code: [
        'class A {',
        '  sub: Subscription;',
        '  other: Subscription;',
        '  load() { this.sub = this.data$.subscribe(); }',
        '  ngOnDestroy() { this.other.unsubscribe(); }',
        '}',
      ].join('\n'),
      errors: [{ messageId: 'storedWithoutUnsubscribe' }],
    },
    {
      // The hook exists but never unsubscribes.
      code: [
        'class A {',
        '  sub: Subscription;',
        '  load() { this.sub = this.data$.subscribe(); }',
        '  ngOnDestroy() { console.log("bye"); }',
        '}',
      ].join('\n'),
      errors: [{ messageId: 'storedWithoutUnsubscribe' }],
    },
    {
      // Limitation pin: teardown delegated to a named method is not
      // recognised — the unsubscribe must sit inside the hook's own body
      // or inside an inline onDestroy callback.
      code: [
        'class A {',
        '  sub: Subscription;',
        '  load() { this.sub = this.data$.subscribe(); }',
        '  ngOnDestroy() { this.cleanup(); }',
        '  cleanup() { this.sub.unsubscribe(); }',
        '}',
      ].join('\n'),
      errors: [{ messageId: 'storedWithoutUnsubscribe' }],
    },
    {
      // Providing completers replaces the default set.
      code: 'this.data$.pipe(takeUntilDestroyed()).subscribe()',
      options: [{ completers: ['untilDestroyed'] }],
      errors: [{ messageId: 'missingTeardown' }],
    },
    {
      // Limitation pin: a locally stored subscription is not recognised.
      code: 'function load() { const sub = data$.subscribe(); return () => sub.unsubscribe(); }',
      errors: [{ messageId: 'missingTeardown' }],
    },
    {
      // Limitation pin: the subscription-array pattern is not recognised.
      code: [
        'class A {',
        '  subs: Subscription[] = [];',
        '  load() { this.subs.push(this.data$.subscribe()); }',
        '  ngOnDestroy() { this.subs.forEach((s) => s.unsubscribe()); }',
        '}',
      ].join('\n'),
      errors: [{ messageId: 'missingTeardown' }],
    },
    {
      // The teardown hook must live in the same class as the stored field:
      // the subscribe sits in the nested class, the hook in the outer one.
      code: [
        'class Outer {',
        '  sub: Subscription;',
        '  load() {',
        '    class Inner {',
        '      sub: Subscription;',
        '      run() { this.sub = this.data$.subscribe(); }',
        '    }',
        '  }',
        '  ngOnDestroy() { this.sub.unsubscribe(); }',
        '}',
      ].join('\n'),
      errors: [{ messageId: 'storedWithoutUnsubscribe' }],
    },
    {
      // Limitation pin: naturally-completing one-shot sources are flagged too;
      // the accepted fix is a takeUntilDestroyed() no-op or a config disable.
      code: 'this.http.get(url).subscribe((r) => (this.data = r))',
      errors: [{ messageId: 'missingTeardown' }],
    },
  ],
});
