import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

// Parameters that can carry decorators and a type annotation.
// TSParameterProperty occurs on decorated constructor parameter properties
// (`constructor(@Body() private readonly dto: Dto)`) — unwrap it the same way
// the injection rule does.
type DecoratedParameter =
  | TSESTree.Identifier
  | TSESTree.AssignmentPattern
  | TSESTree.TSParameterProperty;

const TRIGGER_DECORATORS = new Set(['Body', 'Query', 'Param']);

function isDecoratedParameter(
  parameter: TSESTree.Parameter,
): parameter is DecoratedParameter {
  return (
    parameter.type === AST_NODE_TYPES.Identifier ||
    parameter.type === AST_NODE_TYPES.AssignmentPattern ||
    parameter.type === AST_NODE_TYPES.TSParameterProperty
  );
}

// Matches both the call form (@Body()) and the bare form (@Body).
function triggerDecoratorName(
  parameter: DecoratedParameter,
): string | undefined {
  for (const decorator of parameter.decorators) {
    const expression = decorator.expression;
    const callee =
      expression.type === AST_NODE_TYPES.CallExpression
        ? expression.callee
        : expression;
    if (
      callee.type === AST_NODE_TYPES.Identifier &&
      TRIGGER_DECORATORS.has(callee.name)
    ) {
      return callee.name;
    }
  }
  return undefined;
}

function bindingIdentifier(
  parameter: DecoratedParameter,
): TSESTree.Identifier | undefined {
  const target =
    parameter.type === AST_NODE_TYPES.TSParameterProperty
      ? parameter.parameter
      : parameter;
  const binding =
    target.type === AST_NODE_TYPES.AssignmentPattern ? target.left : target;
  return binding.type === AST_NODE_TYPES.Identifier ? binding : undefined;
}

function parameterName(parameter: DecoratedParameter): string {
  return bindingIdentifier(parameter)?.name ?? '<parameter>';
}

function isAnyOrUnknown(node: TSESTree.TypeNode): boolean {
  return (
    node.type === AST_NODE_TYPES.TSAnyKeyword ||
    node.type === AST_NODE_TYPES.TSUnknownKeyword
  );
}

// Parenthesized unions nest in the AST, so recurse to catch `Dto | (string | any)`.
function unionContainsAnyOrUnknown(
  types: readonly TSESTree.TypeNode[],
): boolean {
  return types.some(
    (member) =>
      isAnyOrUnknown(member) ||
      (member.type === AST_NODE_TYPES.TSUnionType &&
        unionContainsAnyOrUnknown(member.types)),
  );
}

// True when the annotation lets request data through without a concrete
// shape: missing, `any`/`unknown` (directly or inside a union), a bare bag
// (`Record<string, any>`, an index signature of `any`/`unknown`,
// `object`/`Object`), or an array of `any`/`unknown`.
function isUntypedAnnotation(
  annotation: TSESTree.TypeNode | undefined,
): boolean {
  if (annotation === undefined || isAnyOrUnknown(annotation)) {
    return true;
  }
  switch (annotation.type) {
    case AST_NODE_TYPES.TSUnionType:
      return unionContainsAnyOrUnknown(annotation.types);
    case AST_NODE_TYPES.TSArrayType:
      return isAnyOrUnknown(annotation.elementType);
    case AST_NODE_TYPES.TSObjectKeyword:
      return true;
    case AST_NODE_TYPES.TSTypeReference: {
      if (annotation.typeName.type !== AST_NODE_TYPES.Identifier) {
        return false;
      }
      const params = annotation.typeArguments?.params;
      switch (annotation.typeName.name) {
        case 'Object':
          return true;
        case 'Record':
          return (
            params !== undefined &&
            params.length === 2 &&
            params[0].type === AST_NODE_TYPES.TSStringKeyword &&
            isAnyOrUnknown(params[1])
          );
        case 'Array':
          return (
            params !== undefined &&
            params.length === 1 &&
            isAnyOrUnknown(params[0])
          );
        default:
          return false;
      }
    }
    case AST_NODE_TYPES.TSTypeLiteral:
      return annotation.members.some(
        (member) =>
          member.type === AST_NODE_TYPES.TSIndexSignature &&
          member.typeAnnotation !== undefined &&
          isAnyOrUnknown(member.typeAnnotation.typeAnnotation),
      );
    default:
      return false;
  }
}

function typeDescription(
  sourceCode: TSESLint.SourceCode,
  annotation: TSESTree.TypeNode,
): string {
  return `\`${sourceCode.getText(annotation).replace(/\s+/g, ' ')}\``;
}

export default createRule({
  name: 'require-typed-controller-params',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require a concrete type annotation on parameters decorated with @Body(), @Query() or @Param().',
    },
    messages: {
      untypedParam:
        'Controller parameter "{{name}}" (@{{decorator}}()) is typed as {{type}} — request data reaches the handler without a concrete DTO shape, so the validation pipe cannot transform or validate it. Annotate it with a class or interface describing the payload.',
    },
    schema: [],
    defaultOptions: [],
  },
  create: (context) => {
    const { sourceCode } = context;
    const checkParameter = (parameter: TSESTree.Parameter): void => {
      if (!isDecoratedParameter(parameter)) {
        return;
      }
      const decorator = triggerDecoratorName(parameter);
      if (decorator === undefined) {
        return;
      }
      const annotation =
        bindingIdentifier(parameter)?.typeAnnotation?.typeAnnotation;
      if (!isUntypedAnnotation(annotation)) {
        return;
      }
      context.report({
        node: parameter,
        messageId: 'untypedParam',
        data: {
          name: parameterName(parameter),
          decorator,
          type:
            annotation === undefined
              ? 'implicitly `any`'
              : typeDescription(sourceCode, annotation),
        },
      });
    };
    return {
      // The decorators are self-identifying, so no @Controller() check on the
      // enclosing class. Parameter decorators are only valid on class methods
      // and constructors — both MethodDefinitions — so no other function form
      // can carry them (the parser rejects decorated parameters anywhere else).
      MethodDefinition: (node: TSESTree.MethodDefinition): void => {
        for (const parameter of node.value.params) {
          checkParameter(parameter);
        }
      },
    };
  },
});
