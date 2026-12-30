import { ruleTester } from '../utils/rule-tester.js';
import rule from './no-repository-in-controller.js';

ruleTester.run('no-repository-in-controller', rule, {
  valid: [
    // A repository injected into an @Injectable() service is legitimate.
    '@Injectable() class DogsService { constructor(@InjectRepository(Dog) private readonly repo: Repository<Dog>) {} }',
    // A non-controller class injecting a repository is not flagged.
    'class DogsService { constructor(@InjectRepository(Dog) private readonly repo: Repository<Dog>) {} }',
    // A controller that injects a service (not a repository) passes.
    '@Controller() class DogsController { constructor(private readonly service: DogsService) {} }',
    '@Controller() class DogsController { constructor(@Inject(DogsService) private readonly service: DogsService) {} }',
    // A controller injecting a DataSource (not a repository) passes.
    '@Controller() class DogsController { constructor(@InjectDataSource() private readonly dataSource: DataSource) {} }',
    // A controller with an empty constructor passes.
    '@Controller() class DogsController { constructor() {} }',
  ],
  invalid: [
    {
      // The canonical case: a repository injected into a controller.
      code: '@Controller() class DogsController { constructor(@InjectRepository(Dog) private readonly repo: Repository<Dog>) {} }',
      errors: [{ messageId: 'repositoryInController' }],
    },
    {
      // Bare @Controller form (no parentheses).
      code: '@Controller class DogsController { constructor(@InjectRepository(Dog) private readonly repo: Repository<Dog>) {} }',
      errors: [{ messageId: 'repositoryInController' }],
    },
    {
      // @Controller with a route argument.
      code: "@Controller('dogs') class DogsController { constructor(@InjectRepository(Dog) private readonly repo: Repository<Dog>) {} }",
      errors: [{ messageId: 'repositoryInController' }],
    },
    {
      // @InjectRepository with a datasource-name argument.
      code: '@Controller() class DogsController { constructor(@InjectRepository(Dog, "conn") private readonly repo: Repository<Dog>) {} }',
      errors: [{ messageId: 'repositoryInController' }],
    },
    {
      // Plain (non-parameter-property) parameter.
      code: '@Controller() class DogsController { constructor(@InjectRepository(Dog) repo: Repository<Dog>) {} }',
      errors: [{ messageId: 'repositoryInController' }],
    },
    {
      // Exported controller — the decorators attach to the inner ClassDeclaration.
      code: '@Controller() export class DogsController { constructor(@InjectRepository(Dog) private readonly repo: Repository<Dog>) {} }',
      errors: [{ messageId: 'repositoryInController' }],
    },
    {
      // Every repository-injecting parameter is reported individually.
      code: '@Controller() class DogsController { constructor(@InjectRepository(Dog) private readonly dogRepo: Repository<Dog>, @InjectRepository(Cat) private readonly catRepo: Repository<Cat>) {} }',
      errors: [
        { messageId: 'repositoryInController' },
        { messageId: 'repositoryInController' },
      ],
    },
  ],
});
