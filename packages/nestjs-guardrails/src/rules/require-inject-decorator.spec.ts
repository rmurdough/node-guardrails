import { ruleTester, typedRuleTester } from '../utils/rule-tester.js';
import rule from './require-inject-decorator.js';

ruleTester.run('require-inject-decorator', rule, {
  valid: [
    '@Injectable() class A { constructor(@Inject(B) private readonly b: B, @InjectDataSource() ds: DataSource) {} }',
    'class A { constructor(private readonly b: B) {} }',
    '@Injectable() class A { constructor(@Optional() @Inject(B) b: B, @InjectRepository(X) private readonly x: Repository<X>, @InjectModel(Y) y: Model<Y>) {} }',
    '@Injectable() class A { constructor(@Inject(Logger) logger: Logger = new Logger(), @Inject(L) private readonly l: L = new L()) {} }',
  ],
  invalid: [
    {
      code: [
        "import { Injectable } from '@nestjs/common';",
        '@Injectable() class A { constructor(private readonly b: B, ds: DataSource) {} }',
      ].join('\n'),
      output: [
        "import { Injectable, Inject } from '@nestjs/common';",
        "import { InjectDataSource } from '@nestjs/typeorm';",
        '@Injectable() class A { constructor(@Inject(B) private readonly b: B, @InjectDataSource() ds: DataSource) {} }',
      ].join('\n'),
      errors: [{ messageId: 'missingInject' }, { messageId: 'missingInject' }],
    },
    {
      code: '@Injectable() class A { constructor(private readonly b: B, ds: DataSource) {} }',
      output: [
        "import { Inject } from '@nestjs/common';",
        "import { InjectDataSource } from '@nestjs/typeorm';",
        '@Injectable() class A { constructor(@Inject(B) private readonly b: B, @InjectDataSource() ds: DataSource) {} }',
      ].join('\n'),
      errors: [{ messageId: 'missingInject' }, { messageId: 'missingInject' }],
    },
    {
      code: [
        "import { Injectable, type Inject } from '@nestjs/common';",
        '@Injectable() class A { constructor(private readonly b: B) {} }',
      ].join('\n'),
      output: [
        "import { Injectable, Inject } from '@nestjs/common';",
        '@Injectable() class A { constructor(@Inject(B) private readonly b: B) {} }',
      ].join('\n'),
      errors: [{ messageId: 'missingInject' }],
    },
    {
      code: [
        "import type { Inject } from '@nestjs/common';",
        '@Injectable() class A { constructor(private readonly b: B) {} }',
      ].join('\n'),
      output: [
        "import { Inject } from '@nestjs/common';",
        '@Injectable() class A { constructor(@Inject(B) private readonly b: B) {} }',
      ].join('\n'),
      errors: [{ messageId: 'missingInject' }],
    },
    {
      code: [
        "import type { Inject, ModuleRef } from '@nestjs/common';",
        '@Injectable() class A { constructor(private readonly b: B) {} }',
      ].join('\n'),
      output: [
        "import { Inject, type ModuleRef } from '@nestjs/common';",
        '@Injectable() class A { constructor(@Inject(B) private readonly b: B) {} }',
      ].join('\n'),
      errors: [{ messageId: 'missingInject' }],
    },
    {
      code: [
        "import { Inject } from './my-inject';",
        '@Injectable() class A { constructor(private readonly b: B) {} }',
      ].join('\n'),
      output: null,
      errors: [{ messageId: 'missingInject' }],
    },
    {
      code: [
        "import { Inject } from './my-inject';",
        '@Injectable() class A { constructor(private readonly b: B, ds: DataSource) {} }',
      ].join('\n'),
      output: [
        "import { Inject } from './my-inject';",
        "import { InjectDataSource } from '@nestjs/typeorm';",
        '@Injectable() class A { constructor(private readonly b: B, @InjectDataSource() ds: DataSource) {} }',
      ].join('\n'),
      errors: [{ messageId: 'missingInject' }, { messageId: 'missingInject' }],
    },
    {
      code: '@Injectable() class A { constructor(logger: Logger = new Logger(), private readonly l: L = new L(), @Optional() m: M = new M()) {} }',
      output:
        "import { Inject } from '@nestjs/common';\n@Injectable() class A { constructor(@Inject(Logger) logger: Logger = new Logger(), @Inject(L) private readonly l: L = new L(), @Inject(M) @Optional() m: M = new M()) {} }",
      errors: [
        { messageId: 'missingInject' },
        { messageId: 'missingInject' },
        { messageId: 'missingInject' },
      ],
    },
    {
      code: [
        "import { Inject, Injectable, Optional } from '@nestjs/common';",
        '@Injectable() class A { constructor(@Optional() private readonly b: B) {} }',
      ].join('\n'),
      output: [
        "import { Inject, Injectable, Optional } from '@nestjs/common';",
        '@Injectable() class A { constructor(@Inject(B) @Optional() private readonly b: B) {} }',
      ].join('\n'),
      errors: [{ messageId: 'missingInject' }],
    },
    {
      code: '@Injectable() class A { constructor(private readonly b: B) {} }',
      output:
        "import { Inject } from '@nestjs/common';\n@Injectable() class A { constructor(@Inject(B) private readonly b: B) {} }",
      errors: [{ messageId: 'missingInject' }],
    },
    {
      code: '@Injectable() class R extends Repository<X> { constructor(dataSource: DataSource) { super(X, dataSource.createEntityManager()); } }',
      output:
        "import { InjectDataSource } from '@nestjs/typeorm';\n@Injectable() class R extends Repository<X> { constructor(@InjectDataSource() dataSource: DataSource) { super(X, dataSource.createEntityManager()); } }",
      errors: [{ messageId: 'missingInject' }],
    },
    {
      code: [
        "import { Injectable } from '@nestjs/common';",
        "import { Repository } from 'typeorm';",
        '@Injectable() class R extends Repository<X> { constructor(dataSource: DataSource) { super(X, dataSource.createEntityManager()); } }',
      ].join('\n'),
      output: [
        "import { Injectable } from '@nestjs/common';",
        "import { Repository } from 'typeorm';",
        "import { InjectDataSource } from '@nestjs/typeorm';",
        '@Injectable() class R extends Repository<X> { constructor(@InjectDataSource() dataSource: DataSource) { super(X, dataSource.createEntityManager()); } }',
      ].join('\n'),
      errors: [{ messageId: 'missingInject' }],
    },
    {
      code: [
        "import { Injectable } from '@nestjs/common';",
        "import { DataSource } from 'typeorm';",
        '@Injectable() class A {',
        '  constructor(',
        '    private readonly b: BRepository,',
        '    protected logger: AppLogger,',
        '    @Inject(C) private readonly c: C,',
        '    private readonly dataSource: DataSource',
        '  ) {}',
        '}',
      ].join('\n'),
      output: [
        "import { Injectable, Inject } from '@nestjs/common';",
        "import { DataSource } from 'typeorm';",
        "import { InjectDataSource } from '@nestjs/typeorm';",
        '@Injectable() class A {',
        '  constructor(',
        '    @Inject(BRepository) private readonly b: BRepository,',
        '    @Inject(AppLogger) protected logger: AppLogger,',
        '    @Inject(C) private readonly c: C,',
        '    @InjectDataSource() private readonly dataSource: DataSource',
        '  ) {}',
        '}',
      ].join('\n'),
      errors: [
        { messageId: 'missingInject' },
        { messageId: 'missingInject' },
        { messageId: 'missingInject' },
      ],
    },
    {
      code: [
        "import { Inject, Injectable } from '@nestjs/common';",
        "import { InjectDataSource } from '@nestjs/typeorm';",
        '@Injectable() class A { constructor(private readonly b: B, ds: DataSource) {} }',
      ].join('\n'),
      output: [
        "import { Inject, Injectable } from '@nestjs/common';",
        "import { InjectDataSource } from '@nestjs/typeorm';",
        '@Injectable() class A { constructor(@Inject(B) private readonly b: B, @InjectDataSource() ds: DataSource) {} }',
      ].join('\n'),
      errors: [{ messageId: 'missingInject' }, { messageId: 'missingInject' }],
    },
    {
      code: '@Injectable() class A { constructor(private readonly config: ConfigService<Env>, private readonly x: ns.X, private readonly y: Y | Z, private readonly w) {} }',
      output: null,
      errors: [
        { messageId: 'missingInject' },
        { messageId: 'missingInject' },
        { messageId: 'missingInject' },
        { messageId: 'missingInject' },
      ],
    },
    {
      code: [
        "import type { Options } from './options';",
        "import { type Other } from './other';",
        'interface Local { a: string }',
        '@Injectable() class A { constructor(private readonly o: Options, private readonly p: Other, private readonly l: Local) {} }',
      ].join('\n'),
      output: null,
      errors: [
        { messageId: 'missingInject' },
        { messageId: 'missingInject' },
        { messageId: 'missingInject' },
      ],
    },
  ],
});

typedRuleTester.run('require-inject-decorator (type-aware)', rule, {
  valid: [],
  invalid: [
    {
      code: [
        "import { Inject } from '@nestjs/common';",
        "import { IFoo } from './types';",
        '@Injectable() class A { constructor(private readonly foo: IFoo) {} }',
      ].join('\n'),
      filename: 'file.ts',
      output: null,
      errors: [{ messageId: 'missingInject' }],
    },
    {
      code: [
        "import { Inject } from '@nestjs/common';",
        "import { Foo } from './types';",
        '@Injectable() class A { constructor(private readonly foo: Foo) {} }',
      ].join('\n'),
      filename: 'file.ts',
      output: [
        "import { Inject } from '@nestjs/common';",
        "import { Foo } from './types';",
        '@Injectable() class A { constructor(@Inject(Foo) private readonly foo: Foo) {} }',
      ].join('\n'),
      errors: [{ messageId: 'missingInject' }],
    },
  ],
});
