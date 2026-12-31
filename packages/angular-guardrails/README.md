# @murdough-solutions/angular-guardrails

ESLint rules and guardrails for Angular projects.

Template-based rules require your ESLint config to parse templates with
[`@angular-eslint/template-parser`](https://github.com/angular-eslint/angular-eslint)
(a peer dependency, `>=22`). Rules based on component code run on your
TypeScript sources through the TypeScript parser your config already uses
(`@typescript-eslint/parser`, provided by `angular-eslint`).

## Usage

```js
// eslint.config.mjs
import { rules } from '@murdough-solutions/angular-guardrails';

export default [
  {
    plugins: {
      'angular-guardrails': { rules },
    },
    rules: {
      'angular-guardrails/no-bypass-security-trust': 'error',
      'angular-guardrails/no-nested-form': 'error',
      'angular-guardrails/no-subscribe-in-constructor-or-ng-on-init': 'error',
      'angular-guardrails/no-template-driven-forms': 'error',
      'angular-guardrails/require-form-for-form-group': 'error',
      'angular-guardrails/require-readonly-component-property': 'error',
      'angular-guardrails/require-subscribe-teardown': 'error',
    },
  },
];
```

## Rules

### no-nested-form

Disallow a `<form>` nested inside another `<form>`, directly or through a
child component that renders a `<form>`. HTML does not allow a `<form>`
inside another `<form>`.

Beyond literal `<form>` descendants, the rule indexes the `@Component`
declarations under its `componentRoots` and walks the component tree, so a
child component whose own template renders a `<form>` is flagged too.

```ts
@Component({
  selector: 'app-credentials',
  template: '<form [formGroup]="form"><input formControlName="user" /></form>',
})
export class CredentialsComponent {}
```

```html
<!-- invalid: CredentialsComponent renders its own <form> -->
<form [formGroup]="outer">
  <app-credentials />
</form>
```

```html
<!-- valid: nested groups are bound with formGroupName / formArrayName -->
<form [formGroup]="form">
  <div formGroupName="address">
    <input formControlName="street" />
  </div>
</form>
```

#### Options

- `componentRoots` (`string[]`, default `["."]`, resolved against the ESLint
  run's working directory): directories scanned for `@Component`
  declarations. `node_modules` and `dist` are skipped, and only non-spec
  `.ts` files are read. A root that does not exist is reported.

### no-subscribe-in-constructor-or-ng-on-init

Disallow calling `subscribe()` in a component's constructor or `ngOnInit`
(including when `ngOnInit` is written as an arrow-function property).
Subscriptions started there are invisible to the template and easy to leak.
Expose the observable instead and bind it with the `| async` pipe, which
subscribes when the view renders and unsubscribes when it is destroyed.

```ts
// invalid
@Component({})
export class UserComponent {
  user: User;

  constructor(service: UserService) {
    service.user$.subscribe((user) => (this.user = user));
  }
}
```

```ts
// valid
@Component({})
export class UserComponent {
  user$ = inject(UserService).user$;
}
```

```html
<!-- valid: the async pipe owns the subscription lifecycle -->
<p>{{ user$ | async }}</p>
```

### require-form-for-form-group

Require the root form directives `[formGroup]` and `[formArray]` to be placed
on a `<form>` element. Each root directive is the top of its own form and
only receives the native submit and reset events when its host is a `<form>`.

```html
<!-- invalid -->
<div [formGroup]="form">
  <input formControlName="name" />
</div>
```

```html
<!-- valid -->
<form [formGroup]="form">
  <div formGroupName="address">
    <input formControlName="street" />
  </div>
</form>
```

### no-template-driven-forms

Disallow template-driven forms. `ngForm` and `ngModelGroup` carry mutable
form state inside the template and are always reported; `ngModel` bindings
(`ngModel`, `[ngModel]`, `[(ngModel)]`) are reported unless their element is
listed in `allowedElements`. A standalone `(ngModelChange)` output is not
inspected. Template-driven forms also bypass the reactive-forms rules
(`require-form-for-form-group` and `no-nested-form` only fire when reactive
directives are present), so they would otherwise go unguarded.

```html
<!-- invalid -->
<form #checkout="ngForm">
  <div ngModelGroup="address">
    <input [(ngModel)]="street" />
  </div>
</form>
```

```html
<!-- valid -->
<form [formGroup]="checkout">
  <div formGroupName="address">
    <input formControlName="street" />
  </div>
</form>
```

#### Options

- `allowedElements` (`string[]`, default `[]`): element tag names whose
  `ngModel` bindings are excused — an interoperability exception for
  components that expose a value through `ngModel` as a view convenience
  (e.g. a custom `ControlValueAccessor`), not an endorsement of
  template-driven forms. `ngForm` and `ngModelGroup` are reported even on
  allowed elements.

### no-bypass-security-trust

`DomSanitizer.bypassSecurityTrust*()` disables Angular's built-in
sanitization and is an XSS vector. Bind the plain value (e.g. to
`[innerHTML]`) and let Angular sanitize it, restricting any bypass to
reviewed, scoped exceptions.

```ts
// invalid
this.sanitizer.bypassSecurityTrustHtml(body);
```

```ts
// valid
this.sanitizer.sanitize(SecurityContext.HTML, body);
```

### require-subscribe-teardown

Require every `subscribe()` call to have a teardown. A subscription that is
never torn down outlives its owner — it keeps firing after the component is
destroyed, writes into dead state, and holds the scope graph alive. A
subscription counts as torn down when its pipe contains a teardown operator
(`takeUntil`, `takeUntilDestroyed`, `take`, `takeWhile`, `first`, `last`), or
when the returned `Subscription` is stored on a class field and unsubscribed
in `ngOnDestroy` or `DestroyRef.onDestroy`.

```ts
// invalid — no teardown anywhere
this.service.data$.subscribe((data) => (this.data = data));
```

```ts
// valid — teardown operator in the pipe
this.service.data$
  .pipe(takeUntilDestroyed())
  .subscribe((data) => (this.data = data));
```

```ts
// valid — stored and unsubscribed in the teardown hook
export class UserComponent implements OnDestroy {
  private sub?: Subscription;

  load() {
    this.sub = this.service.user$.subscribe((user) => (this.user = user));
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }
}
```

#### Options

- `completers` (`string[]`, default `["takeUntil", "takeUntilDestroyed", "take", "takeWhile", "first", "last"]`):
  operator names that count as teardown when present in the subscription pipe
  (matched by operator name, including member-form calls like
  `rxjs.takeUntil(…)`). Providing the option replaces the default set — list
  the defaults alongside any project wrappers you add
  (`["takeUntil", "takeUntilDestroyed", "untilDestroyed"]`).

#### Limitations

- An operator anywhere in the pipe counts; placement inside the pipe is not
  validated (`pipe(takeUntilDestroyed(), switchMap(…))` passes this rule but
  leaks the inner subscription — that is `rxjs-x/no-unsafe-takeuntil`'s job).
- Naturally-completing one-shot sources (`http.get()`, `of()`, `from()`) are
  flagged too; `takeUntilDestroyed()` is a safe no-op on them (it needs an
  injection context — outside one it throws NG0203; use
  `takeUntil(<destroy notifier>)` or the stored pattern there), or disable the
  rule for those files in your config.
- The teardown hook must live in the same class that stores the Subscription;
  base classes are not analysed.
- Teardown must be written inline in the hook: a hook that delegates to a
  named method (`ngOnDestroy() { this.cleanup(); }`) or an `onDestroy`
  callback passed by reference (`ref.onDestroy(this.cleanup)`) is not
  recognised — the unsubscribe call must appear inside the hook's own body
  or inside an inline `onDestroy` callback.
- The subscription-array pattern (`this.subs.push(obs.subscribe(…))`) and
  locally-stored subscriptions (`const sub = obs.subscribe(…)`) are not
  recognised — only a direct `this.<field> = …subscribe(…)` assignment is.

### require-readonly-component-property

Require the `readonly` modifier on non-function property declarations of
`@Component` classes, so component properties hold stable references;
mutable state belongs in signals or a service. Fields that are already
`readonly`, `declare` fields, arrow/function-valued properties, and
getters/setters are out of scope. Only classes decorated with
`@Component(...)` — bare or namespaced (`ng.Component(...)`) — are checked,
and each nested class is judged by its own decorators. This rule is
auto-fixable.

```ts
// invalid
@Component({ selector: 'app-example', template: '<p>{{ label }}</p>' })
export class ExampleComponent {
  label = 'hello';
}

// valid
@Component({ selector: 'app-example', template: '<p>{{ label }}</p>' })
export class ExampleComponent {
  readonly label = 'hello';
  readonly users = inject(UsersService).users;
}
```

#### Options

- `ignorePrivateProperties` (`boolean`, default `false`): when `true`, fields
  declared with the TypeScript `private` modifier or ECMAScript `#` private
  names are excused; public, protected and static fields are still checked.
