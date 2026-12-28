import { AST_NODE_TYPES, ESLintUtils } from '@typescript-eslint/utils';
import ts from 'typescript';
import { createRule } from '../utils/create-rule.js';

type MessageId = 'parseString' | 'accessor';

// date-fns v4 replacement for each banned Date component accessor.
// getFullYear maps to getYear (date-fns getYear returns the full year);
// every other accessor maps to the same-named function.
const ACCESSOR_REPLACEMENTS: Readonly<Record<string, string>> = {
  getTime: 'getTime',
  getFullYear: 'getYear',
  getMonth: 'getMonth',
  getDate: 'getDate',
  getDay: 'getDay',
  getHours: 'getHours',
  getMinutes: 'getMinutes',
  getSeconds: 'getSeconds',
  getMilliseconds: 'getMilliseconds',
};

function isStringLike(type: ts.Type): boolean {
  if ((type.flags & ts.TypeFlags.StringLike) !== 0) {
    return true;
  }
  return (
    (type.isUnion() || type.isIntersection()) &&
    type.types.some((member) => isStringLike(member))
  );
}

export default createRule<[], MessageId>({
  name: 'prefer-date-fns',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Prefer date-fns functions over parsing date strings with new Date(string) / Date.parse(string) and over calling Date component accessors directly.',
      requiresTypeChecking: true,
    },
    messages: {
      parseString:
        'Do not parse date strings with {{name}} — parsing non-ISO formats is implementation-dependent and silently yields Invalid Date. Use parseISO() from date-fns, or parse() with an explicit format.',
      accessor:
        'Do not call {{name}}() on a Date directly. Use {{replacement}}() from date-fns instead.',
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const services = ESLintUtils.getParserServices(context);
    const checker = services.program.getTypeChecker();
    // Resolved once from the Program node; undefined when the project has no
    // Date declaration (no ES lib), in which case nothing can be flagged.
    let dateType: ts.Type | undefined;

    function isDateType(type: ts.Type): boolean {
      if (dateType === undefined) {
        return false;
      }
      // `d?.getMonth()` on `Date | null` and intersections like
      // `Date & { tag: string }` are judged by their constituents.
      if (type.isUnion() || type.isIntersection()) {
        return type.types.some((constituent) => isDateType(constituent));
      }
      // Assignability covers subclasses of Date.
      return checker.isTypeAssignableTo(type, dateType);
    }

    return {
      Program(node): void {
        const symbol = checker.resolveName(
          'Date',
          services.esTreeNodeToTSNodeMap.get(node),
          ts.SymbolFlags.Interface,
          false,
        );
        dateType =
          symbol === undefined
            ? undefined
            : checker.getDeclaredTypeOfSymbol(symbol);
      },
      NewExpression(node): void {
        if (
          node.callee.type !== AST_NODE_TYPES.Identifier ||
          node.callee.name !== 'Date' ||
          node.arguments.length !== 1
        ) {
          return;
        }
        const [argument] = node.arguments;
        if (
          argument !== undefined &&
          isStringLike(services.getTypeAtLocation(argument))
        ) {
          context.report({
            node,
            messageId: 'parseString',
            data: { name: 'new Date(...)' },
          });
        }
      },
      CallExpression(node): void {
        const callee = node.callee;
        if (
          callee.type !== AST_NODE_TYPES.MemberExpression ||
          callee.computed
        ) {
          return;
        }
        // Date.parse(string) — the static parser, same footgun as new Date.
        if (
          callee.object.type === AST_NODE_TYPES.Identifier &&
          callee.object.name === 'Date' &&
          callee.property.type === AST_NODE_TYPES.Identifier &&
          callee.property.name === 'parse'
        ) {
          const [argument] = node.arguments;
          if (
            node.arguments.length === 1 &&
            argument !== undefined &&
            isStringLike(services.getTypeAtLocation(argument))
          ) {
            context.report({
              node,
              messageId: 'parseString',
              data: { name: 'Date.parse(...)' },
            });
          }
          return;
        }
        // Component accessors. Object.hasOwn (not `in`) so inherited keys
        // like `toString` never match.
        if (
          callee.property.type !== AST_NODE_TYPES.Identifier ||
          !Object.hasOwn(ACCESSOR_REPLACEMENTS, callee.property.name)
        ) {
          return;
        }
        const name = callee.property.name;
        if (isDateType(services.getTypeAtLocation(callee.object))) {
          context.report({
            node: callee,
            messageId: 'accessor',
            data: { name, replacement: ACCESSOR_REPLACEMENTS[name] },
          });
        }
      },
    };
  },
});
