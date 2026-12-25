import { ruleTester } from '../utils/rule-tester.js';
import rule from './no-subscribe-in-constructor-or-ng-on-init.js';

ruleTester.run('no-subscribe-in-constructor-or-ng-on-init', rule, {
  valid: [
    // Exposing the observable is the async-pipe pattern; no subscribe needed.
    '@Component({}) class A { data$ = of(1); ngOnInit() { this.data$ = of(1); } }',
    // subscribe outside the constructor / ngOnInit is allowed.
    '@Component({}) class A { load() { this.data$.subscribe(); } }',
    // Without a @Component decorator the async-pipe advice does not apply.
    'class A { constructor() { this.data$.subscribe(); } }',
    'class A { ngOnInit() { this.data$.subscribe(); } }',
    '@Injectable() class A { constructor() { this.data$.subscribe(); } }',
    // A nested non-component class brings its own scope: its method is not
    // the component's ngOnInit.
    '@Component({}) class A { ngOnInit() { class B { run() { this.data$.subscribe(); } } new B(); } }',
  ],
  invalid: [
    {
      code: '@Component({}) class A { constructor() { this.data$.subscribe(); } }',
      errors: [
        {
          messageId: 'subscribeInInit',
          data: { location: 'constructor' },
          line: 1,
          column: 42,
        },
      ],
    },
    {
      code: '@Component({}) class A { ngOnInit() { this.data$.subscribe(); } }',
      errors: [
        {
          messageId: 'subscribeInInit',
          data: { location: 'ngOnInit' },
          line: 1,
          column: 39,
        },
      ],
    },
    {
      // ngOnInit written as an arrow-function property.
      code: '@Component({}) class A { ngOnInit = () => { this.data$.subscribe(); }; }',
      errors: [
        { messageId: 'subscribeInInit', data: { location: 'ngOnInit' } },
      ],
    },
    {
      // A piped subscription is still a subscribe call.
      code: '@Component({}) class A { constructor() { this.data$.pipe(map((r) => r.x)).subscribe(); } }',
      errors: [
        { messageId: 'subscribeInInit', data: { location: 'constructor' } },
      ],
    },
    {
      // Every subscribe lexically inside the hook is reported, including
      // ones inside callbacks.
      code: "@Component({}) class A { ngOnInit() { fromEvent(this.el, 'click').subscribe(() => { this.inner$.subscribe(); }); } }",
      errors: [
        { messageId: 'subscribeInInit', data: { location: 'ngOnInit' } },
        { messageId: 'subscribeInInit', data: { location: 'ngOnInit' } },
      ],
    },
    {
      code: '@Component({}) class A { constructor() { this.a$.subscribe(); } ngOnInit() { this.b$.subscribe(); } }',
      errors: [
        { messageId: 'subscribeInInit', data: { location: 'constructor' } },
        { messageId: 'subscribeInInit', data: { location: 'ngOnInit' } },
      ],
    },
    {
      // A callback scheduled from the constructor still subscribes there.
      code: '@Component({}) class A { constructor() { setTimeout(() => { this.data$.subscribe(); }); } }',
      errors: [
        { messageId: 'subscribeInInit', data: { location: 'constructor' } },
      ],
    },
    {
      code: [
        "import { Component, OnInit } from '@angular/core';",
        '',
        "@Component({ selector: 'app-x', template: '' })",
        'export class XComponent implements OnInit {',
        '  constructor() {',
        '    this.service.data$.subscribe();',
        '  }',
        '}',
      ].join('\n'),
      errors: [
        {
          messageId: 'subscribeInInit',
          data: { location: 'constructor' },
          line: 6,
          column: 5,
        },
      ],
    },
    {
      // A decorated component nested inside another class is still checked
      // against its own constructor.
      code: 'class Outer { ngOnInit() { @Component({}) class Inner { constructor() { this.s$.subscribe(); } } } }',
      errors: [
        { messageId: 'subscribeInInit', data: { location: 'constructor' } },
      ],
    },
  ],
});
