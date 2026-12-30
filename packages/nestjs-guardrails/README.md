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
      'nestjs-guardrails/no-repository-in-controller': 'error',
      'nestjs-guardrails/require-inject-decorator': 'error',
      'nestjs-guardrails/require-typed-controller-params': 'error',
    },
  },
];
```

## Rules

### no-repository-in-controller

Disallow injecting a TypeORM repository into a `@Controller()` class. A
controller should orchestrate HTTP concerns and delegate data access to an
`@Injectable()` service — injecting a repository directly couples the HTTP layer
to the database and bypasses the service layer.

```ts
// invalid
@Controller()
export class DogsController {
  constructor(@InjectRepository(Dog) private readonly repo: Repository<Dog>) {}
}

// valid
@Controller()
export class DogsController {
  constructor(private readonly dogsService: DogsService) {}
}
```

Limitations:

- Only the exact decorator names `Controller` and `InjectRepository` are
  matched, in both the `@Controller()` / `@InjectRepository(Entity)` call form
  and the bare `@Controller` form. Member expressions such as
  `@scope.InjectRepository()` are not matched.
- The manual `@Inject(getRepositoryToken(Entity))` form is not flagged — only
  the `@InjectRepository()` decorator is.
- The rule targets injection only; repository access that reaches a controller
  by any other means is out of scope.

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

### require-typed-controller-params

Require a concrete type annotation on parameters decorated with `@Body()`,
`@Query()` or `@Param()`. These decorators carry unvalidated request data, and
an `any`, `unknown` or bare-bag annotation (`Record<string, unknown>`,
`{ [key: string]: any }`, `object`) defeats the validation pipe — the payload
never gets a concrete DTO shape. The decorators are self-identifying, so the
enclosing class does not need `@Controller()`.

```ts
// invalid
@Controller()
export class DogsController {
  @Post()
  create(@Body() dto: Record<string, unknown>) {}
}

// valid
@Controller()
export class DogsController {
  @Post()
  create(@Body() dto: CreateDogDto) {}
}
```

Limitations:

- Only the exact decorator names `Body`, `Query` and `Param` are matched (in
  both `@Body()` and bare `@Body` form). Custom wrappers such as
  `@ValidatedBody()` are not matched.
- `@Req`, `@Res`, `@Headers`, `@Session` and other framework decorators are
  out of scope — they legitimately carry framework object types.
- The rule does not verify that a referenced type is a class with validation
  metadata — interfaces and type aliases pass; the guard is against the
  `any`/`unknown` escape hatches, not DTO-class purity.
- Annotations are matched syntactically, not semantically: a type alias that
  resolves to `any` is not flagged, and generic wrappers beyond `Array<T>`
  and `T[]` (e.g. `ReadonlyArray<any>`, `readonly any[]`) pass.
- A parameter with a default value but no annotation (`@Body() dto =
new CreateDogDto()`) is still flagged — the rule requires the annotation
  itself.
- TypeScript only allows parameter decorators on class methods and
  constructors — the parser rejects decorated parameters on plain functions,
  arrows, abstract methods and object-literal methods — so those are the only
  parameters the rule can encounter.
