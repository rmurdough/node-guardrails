# @murdough-solutions/nestjs-guardrails

ESLint rules and guardrails for [NestJS](https://nestjs.com) projects.

## Usage

```js
// eslint.config.mjs
import { rules } from '@murdough-solutions/nestjs-guardrails';

export default [
  {
    plugins: {
      'nestjs-guardrails': { rules },
    },
    rules: {
      'nestjs-guardrails/require-inject-decorator': 'error',
    },
  },
];
```

## Rules

### require-inject-decorator

Require an explicit injection decorator on every constructor parameter of an
`@Injectable()` class. Without one, the parameter is resolved by its type
annotation alone, which fails at runtime when the token is an interface or is
ambiguous.

```ts
// invalid
@Injectable()
export class Service {
  constructor(private readonly repo: Repository) {}
}

// valid
@Injectable()
export class Service {
  constructor(@Inject(Repository) private readonly repo: Repository) {}
}
```

## Building

Run `nx build nestjs-guardrails` to build the library.

## Running unit tests

Run `nx test nestjs-guardrails` to execute the unit tests via [Vitest](https://vitest.dev/).
