import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-typed-controller-params.js';

ruleTester.run('require-typed-controller-params', rule, {
  valid: [
    // Concrete DTO inside a @Controller class.
    '@Controller() class DogsController { @Post() create(@Body() dto: CreateDogDto) {} }',
    // No @Controller() requirement — the decorators are self-identifying.
    'class Handler { handle(@Body() dto: CreateDogDto) {} }',
    // Interface- and type-alias-shaped references pass.
    [
      'interface CreateDogDto { name: string }',
      'class Handler { handle(@Body() dto: CreateDogDto) {} }',
    ].join('\n'),
    [
      'type CreateDogDto = { name: string };',
      'class Handler { handle(@Body() dto: CreateDogDto) {} }',
    ].join('\n'),
    'class Handler { handle(@Query() page: number) {} }',
    'class Handler { handle(@Query() page: number | undefined) {} }',
    "class Handler { findOne(@Param('id') id: string) {} }",
    'class Handler { list(@Body() req: PaginatedRequest<CreateDogDto>) {} }',
    "class Handler { handle(@Query('page') page: number) {} }",
    // Decorators outside the trigger set are ignored, even typed any.
    'class Handler { handle(@Req() req: any) {} }',
    'class Handler { handle(@Headers() headers: any) {} }',
    // Undecorated parameters are ignored.
    'class Handler { handle(x: any) {} }',
    // A default value with an explicit annotation passes.
    'class Handler { handle(@Body() dto: CreateDogDto = new CreateDogDto()) {} }',
    // Bare decorator form with a concrete type passes.
    'class Handler { handle(@Body dto: CreateDogDto) {} }',
    // Bags whose value types are not any/unknown pass.
    'class Handler { handle(@Body() ids: Record<string, string>) {} }',
    'class Handler { handle(@Body() meta: { [key: string]: string }) {} }',
    'class Handler { handle(@Body() dto: { name: string }) {} }',
  ],
  invalid: [
    {
      // Missing annotation (implicit any).
      code: 'class Handler { handle(@Body() dto) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      code: 'class Handler { handle(@Body() dto: any) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      code: 'class Handler { handle(@Query() q: unknown) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      code: 'class Handler { handle(@Body() dto: Record<string, unknown>) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      code: 'class Handler { handle(@Body() dto: Record<string, any>) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      code: 'class Handler { handle(@Body() dto: { [key: string]: any }) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      code: 'class Handler { handle(@Body() dto: { [key: string]: unknown }) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      // Any member of a union defeats the annotation.
      code: 'class Handler { handle(@Body() dto: CreateDogDto | any) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      // Parenthesized unions nest in the AST — still caught.
      code: 'class Handler { handle(@Body() dto: (string | any) | number) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      code: 'class Handler { handle(@Body() dto: object) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      code: 'class Handler { handle(@Body() dto: Object) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      code: 'class Handler { handle(@Param() p: any) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      // Array element types, both spellings.
      code: 'class Handler { handle(@Body() tags: any[]) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      code: 'class Handler { handle(@Body() tags: Array<unknown>) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      // Bare decorator form.
      code: 'class Handler { handle(@Query q: unknown) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      // Constructor parameters are MethodDefinitions too.
      code: 'class Handler { constructor(@Body() dto: any) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      // Decorated constructor parameter properties (TSParameterProperty).
      code: 'class Handler { constructor(@Body() private readonly dto: any) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      // A default value without an annotation is still flagged.
      code: 'class Handler { handle(@Body() dto = new CreateDogDto()) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      // Destructured parameter with a default — the name falls back.
      code: 'class Handler { handle(@Body() { name } = {}) {} }',
      errors: [{ messageId: 'untypedParam' }],
    },
    {
      // Every decorated parameter is reported individually.
      code: 'class Handler { handle(@Body() dto, @Query() q: any) {} }',
      errors: [{ messageId: 'untypedParam' }, { messageId: 'untypedParam' }],
    },
  ],
});
