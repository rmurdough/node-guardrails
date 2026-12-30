import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

// Parameters that can carry decorators: a plain binding, a binding with a
// default, or a decorated constructor parameter property
// (`constructor(@InjectRepository(User) private readonly repo: Repository<User>)`).
type ConstructorParameter =
  | TSESTree.Identifier
  | TSESTree.AssignmentPattern
  | TSESTree.TSParameterProperty;

// The identifier name of a decorator, matching both the call form
// (@InjectRepository(User)) and the bare form (@Controller). Member
// expressions (@scope.InjectRepository()) are not matched.
function decoratorName(decorator: TSESTree.Decorator): string | undefined {
  const expression = decorator.expression;
  const callee =
    expression.type === AST_NODE_TYPES.CallExpression
      ? expression.callee
      : expression;
  return callee.type === AST_NODE_TYPES.Identifier ? callee.name : undefined;
}

function isConstructorParameter(
  parameter: TSESTree.Parameter,
): parameter is ConstructorParameter {
  return (
    parameter.type === AST_NODE_TYPES.Identifier ||
    parameter.type === AST_NODE_TYPES.AssignmentPattern ||
    parameter.type === AST_NODE_TYPES.TSParameterProperty
  );
}

function bindingIdentifier(
  parameter: ConstructorParameter,
): TSESTree.Identifier | undefined {
  const target =
    parameter.type === AST_NODE_TYPES.TSParameterProperty
      ? parameter.parameter
      : parameter;
  const binding =
    target.type === AST_NODE_TYPES.AssignmentPattern ? target.left : target;
  return binding.type === AST_NODE_TYPES.Identifier ? binding : undefined;
}

function parameterName(parameter: ConstructorParameter): string {
  return bindingIdentifier(parameter)?.name ?? '<parameter>';
}

export default createRule({
  name: 'no-repository-in-controller',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow injecting a TypeORM repository into a @Controller() class — move database access into an @Injectable() service.',
    },
    messages: {
      repositoryInController:
        'Constructor parameter "{{name}}" injects a repository into a @Controller() class via @InjectRepository(), coupling the controller to the database and bypassing the service layer. Move database access into an @Injectable() service and inject that service into the controller instead.',
    },
    schema: [],
    defaultOptions: [],
  },
  create: (context) => {
    return {
      // @InjectRepository is legitimate inside @Injectable() services, so the
      // enclosing class must be a controller for this to be a violation —
      // unlike the other controller rule, a @Controller() check is required.
      ClassDeclaration: (node: TSESTree.ClassDeclaration): void => {
        if (
          !node.decorators.some(
            (decorator) => decoratorName(decorator) === 'Controller',
          )
        ) {
          return;
        }
        const constructor = node.body.body.find(
          (member): member is TSESTree.MethodDefinition =>
            member.type === AST_NODE_TYPES.MethodDefinition &&
            member.kind === 'constructor',
        );
        if (!constructor) {
          return;
        }
        for (const parameter of constructor.value.params) {
          if (
            !isConstructorParameter(parameter) ||
            !parameter.decorators.some(
              (decorator) => decoratorName(decorator) === 'InjectRepository',
            )
          ) {
            continue;
          }
          context.report({
            node: parameter,
            messageId: 'repositoryInController',
            data: { name: parameterName(parameter) },
          });
        }
      },
    };
  },
});
