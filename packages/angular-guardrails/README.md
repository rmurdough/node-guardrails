# @murdough-solutions/angular-guardrails

ESLint rules and guardrails for Angular projects.

The rules operate on Angular templates, so your ESLint config must parse
templates with [`@angular-eslint/template-parser`](https://github.com/angular-eslint/angular-eslint)
(a peer dependency, `>=22`).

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
      'angular-guardrails/no-nested-form': 'error',
      'angular-guardrails/require-form-for-form-group': 'error',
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

## Building

Run `nx build angular-guardrails` to build the library.

## Running unit tests

Run `nx test angular-guardrails` to execute the unit tests via [Vitest](https://vitest.dev/).
