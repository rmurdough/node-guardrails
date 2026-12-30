import { AST_NODE_TYPES, ASTUtils } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import type { AnyRuleModule } from '@murdough-solutions/eslint-utils';
import { createRule } from './create-rule.js';

interface PrimitiveRuleOptions {
  readonly name: string;
  readonly description: string;
  readonly message: string;
  readonly typeMessage: string;
  /** The banned wrapper global (`String`, `Number` or `Boolean`). */
  readonly wrapper: string;
}

// Shared implementation of the require-primitive-* rules. Each one bans
// calling or constructing a wrapper global (`String(...)`, `new Number(...)`,
// ...) and using the wrapper as a type (`let x: String`, `as Number`, ...),
// so values and annotations stay primitives instead of being coerced through
// or boxed by the wrapper object. Reading properties off the wrapper
// namespace (`String.raw`, `Number.MAX_SAFE_INTEGER`) is not a coercion and
// stays allowed.
export function createPrimitiveRule(
  options: PrimitiveRuleOptions,
): AnyRuleModule {
  return createRule({
    name: options.name,
    meta: {
      type: 'problem',
      docs: {
        description: options.description,
      },
      messages: {
        usePrimitive: options.message,
        usePrimitiveType: options.typeMessage,
      },
      schema: [],
      defaultOptions: [],
    },
    create(context) {
      // Type aliases and interfaces declared in this file shadow the wrapper
      // type. Classes, enums, imports and type parameters shadow it through
      // scope variables.
      const localTypeNames = new Set<string>();
      const typeCandidates: TSESTree.Identifier[] = [];

      function resolvesToDeclaredVariable(
        identifier: TSESTree.Identifier,
      ): boolean {
        // A name the file declares itself shadows the wrapper global, so
        // only references that resolve to a global the file does not declare
        // are the built-in wrapper.
        const variable = ASTUtils.findVariable(
          context.sourceCode.getScope(identifier),
          identifier,
        );
        return variable !== null && variable.defs.length > 0;
      }

      function checkCallee(
        node: TSESTree.CallExpression | TSESTree.NewExpression,
      ): void {
        const callee = node.callee;
        if (
          callee.type !== AST_NODE_TYPES.Identifier ||
          callee.name !== options.wrapper
        ) {
          return;
        }
        if (resolvesToDeclaredVariable(callee)) {
          return;
        }
        context.report({ node: callee, messageId: 'usePrimitive' });
      }

      return {
        CallExpression: checkCallee,
        NewExpression: checkCallee,
        TSTypeAliasDeclaration(node): void {
          localTypeNames.add(node.id.name);
        },
        TSInterfaceDeclaration(node): void {
          localTypeNames.add(node.id.name);
        },
        TSTypeReference(node): void {
          if (node.typeName.type === AST_NODE_TYPES.Identifier) {
            typeCandidates.push(node.typeName);
          }
        },
        TSClassImplements(node): void {
          if (node.expression.type === AST_NODE_TYPES.Identifier) {
            typeCandidates.push(node.expression);
          }
        },
        TSInterfaceHeritage(node): void {
          if (node.expression.type === AST_NODE_TYPES.Identifier) {
            typeCandidates.push(node.expression);
          }
        },
        'Program:exit'(): void {
          // Type declarations are hoisted, so a reference may precede the
          // declaration that shadows it; report only once the whole file has
          // been collected.
          for (const typeName of typeCandidates) {
            if (typeName.name !== options.wrapper) {
              continue;
            }
            if (localTypeNames.has(typeName.name)) {
              continue;
            }
            if (resolvesToDeclaredVariable(typeName)) {
              continue;
            }
            context.report({ node: typeName, messageId: 'usePrimitiveType' });
          }
        },
      };
    },
  });
}
