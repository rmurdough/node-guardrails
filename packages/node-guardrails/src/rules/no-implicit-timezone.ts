import { AST_NODE_TYPES, ESLintUtils } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import ts from 'typescript';
import { createRule } from '../utils/create-rule.js';

// Local (host-timezone) counterparts of the getUTC* family. The Annex-B
// getYear() is out of scope, and the mutating set* methods are owned by
// require-immutable-dates — the two rules stay orthogonal on purpose.
const LOCAL_ACCESSORS = new Set([
  'getDate',
  'getDay',
  'getFullYear',
  'getHours',
  'getMilliseconds',
  'getMinutes',
  'getMonth',
  'getSeconds',
]);

// Date#toString family — these embed the host timezone in their output.
// toISOString(), toJSON() and toUTCString() are instant-based and allowed.
const HOST_TZ_FORMATTERS = new Set([
  'toString',
  'toDateString',
  'toTimeString',
]);

// Locale formatting — allowed only with an explicit timeZone option.
const LOCALE_METHODS = new Set([
  'toLocaleString',
  'toLocaleDateString',
  'toLocaleTimeString',
]);

// Structurally ISO-like `YYYY-MM-DD[T ]HH:mm[:ss[.fraction]]` with no `Z` or
// `±HH:mm` offset. Date-only `YYYY-MM-DD` literals are not matched — the spec
// parses those as UTC.
const OFFSETLESS_ISO_LIKE =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/u;

// Statically known verdict on an Intl/locale options argument.
type OptionsVerdict = 'explicit' | 'report' | 'skip';

// The statically known string value of a string literal or an
// expression-free template literal.
function staticString(node: TSESTree.Node): string | null {
  if (node.type === AST_NODE_TYPES.Literal) {
    return typeof node.value === 'string' ? node.value : null;
  }
  if (node.type === AST_NODE_TYPES.TemplateLiteral) {
    if (node.expressions.length > 0) {
      return null;
    }
    // quasis is never empty for a TemplateLiteral; cooked is null only for
    // malformed escapes, which staticString reports as "not a static string".
    return node.quasis[0].value.cooked;
  }
  return null;
}

function staticPropertyName(property: TSESTree.Property): string | null {
  const { key } = property;
  if (!property.computed && key.type === AST_NODE_TYPES.Identifier) {
    return key.name;
  }
  if (key.type === AST_NODE_TYPES.Literal && typeof key.value === 'string') {
    return key.value;
  }
  return null;
}

function analyzeObjectTimeZone(
  options: TSESTree.ObjectExpression,
): OptionsVerdict {
  const { properties } = options;
  // A spread or a non-statically-known computed key can supply or overwrite
  // timeZone, so only properties after the last such entry determine the
  // value statically.
  let lastUncertain = -1;
  for (const [index, property] of properties.entries()) {
    // Not a spread: the only remaining shape is Property, whose computed key
    // is unknown unless it is a static string.
    const uncertain =
      property.type === AST_NODE_TYPES.SpreadElement ||
      (property.computed && staticPropertyName(property) === null);
    if (uncertain) {
      lastUncertain = index;
    }
  }
  for (let index = properties.length - 1; index > lastUncertain; index -= 1) {
    const property = properties[index];
    if (
      property.type !== AST_NODE_TYPES.Property ||
      staticPropertyName(property) !== 'timeZone'
    ) {
      continue;
    }
    // A non-static value (variable, template with holes, …) is unknown and
    // left unjudged rather than guessed at.
    const value = staticString(property.value);
    if (value === null) {
      return 'skip';
    }
    return value.length > 0 ? 'explicit' : 'report';
  }
  return lastUncertain >= 0 ? 'skip' : 'report';
}

function analyzeTimeZone(
  node: TSESTree.CallExpression | TSESTree.NewExpression,
): OptionsVerdict {
  const args = node.arguments;
  // A spread among the first two slots makes the options position uncertain
  // (e.g. `...['en-US', { timeZone: 'UTC' }]`).
  if (
    args
      .slice(0, 2)
      .some((argument) => argument.type === AST_NODE_TYPES.SpreadElement)
  ) {
    return 'skip';
  }
  if (args.length < 2) {
    // No options argument at all.
    return 'report';
  }
  const options = args[1];
  if (options.type === AST_NODE_TYPES.Literal && options.value === null) {
    // Explicit null options.
    return 'report';
  }
  // Only a literal options object is analyzed: variables, call results,
  // casts and any other dynamic options argument are outside static
  // analysis coverage.
  if (options.type !== AST_NODE_TYPES.ObjectExpression) {
    return 'skip';
  }
  return analyzeObjectTimeZone(options);
}

function isIntlDateTimeFormat(callee: TSESTree.Node): boolean {
  return (
    callee.type === AST_NODE_TYPES.MemberExpression &&
    !callee.computed &&
    callee.object.type === AST_NODE_TYPES.Identifier &&
    callee.object.name === 'Intl' &&
    callee.property.type === AST_NODE_TYPES.Identifier &&
    callee.property.name === 'DateTimeFormat'
  );
}

type MessageId =
  | 'localConstruction'
  | 'hostTzCall'
  | 'localAccessor'
  | 'hostTzFormatting'
  | 'missingTimeZone'
  | 'missingOffset';

export default createRule<[], MessageId>({
  name: 'no-implicit-timezone',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow host-timezone-dependent Date and Intl operations: local-component construction, callable Date(), local get* accessors, host-timezone string formatting, and locale formatting without an explicit timeZone option.',
      requiresTypeChecking: true,
    },
    messages: {
      localConstruction:
        '`new Date(year, month, ...)` builds an instant from host-timezone components, so the same code yields different instants across environments. Use `Date.UTC(...)` for a UTC instant or convert wall-clock time with an explicit timezone.',
      hostTzCall:
        'Calling `Date()` without `new` returns a host-timezone-dependent string. Create the instant with `new Date(...)` and format it with an explicit timezone.',
      localAccessor:
        '`{{name}}()` reads calendar components in the host timezone, so results shift between environments. Use the `getUTC*` counterpart or convert to an explicit timezone first.',
      hostTzFormatting:
        '`{{name}}()` formats the date in the host timezone. Use `toISOString()` or format with an explicit timezone.',
      missingTimeZone:
        "`{{name}}` has no explicit, non-empty `timeZone` option, so it formats in the host timezone. Pass `{ timeZone: '...' }` with an IANA timezone name.",
      missingOffset:
        'The date-time string has no `Z` or `±HH:mm` offset, so it is interpreted in the host timezone. Add an offset, use a date-only `YYYY-MM-DD` string, or build the instant with `Date.UTC(...)`.',
    },
    schema: [],
    defaultOptions: [],
  },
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
      // `d?.getDate()` on `Date | null` and intersections like
      // `Date & { tag: string }` are judged by their constituents.
      if (type.isUnion() || type.isIntersection()) {
        return type.types.some((constituent) => isDateType(constituent));
      }
      // Assignability covers subclasses of Date.
      return checker.isTypeAssignableTo(type, dateType);
    }

    // Reports an offset-less ISO-like literal passed to new Date() or
    // Date.parse(). Dynamic strings are skipped; string parsing itself is
    // owned by prefer-date-fns.
    function checkOffsetless(argument: TSESTree.Node | undefined): void {
      if (
        argument === undefined ||
        argument.type === AST_NODE_TYPES.SpreadElement
      ) {
        return;
      }
      const value = staticString(argument);
      if (value !== null && OFFSETLESS_ISO_LIKE.test(value)) {
        context.report({ node: argument, messageId: 'missingOffset' });
      }
    }

    function checkTimeZone(
      node: TSESTree.CallExpression | TSESTree.NewExpression,
      name: string,
    ): void {
      if (analyzeTimeZone(node) === 'report') {
        context.report({ node, messageId: 'missingTimeZone', data: { name } });
      }
    }

    return {
      Program(node): void {
        const symbol = checker.resolveName(
          'Date',
          services.esTreeNodeToTSNodeMap.get(node),
          ts.SymbolFlags.Interface,
          // Global-name matching without scope analysis — the same convention
          // the other typed Date rules use: a local binding shadowing Date or
          // Intl, or a globalThis.Date reference, is out of coverage.
          false,
        );
        dateType =
          symbol === undefined
            ? undefined
            : checker.getDeclaredTypeOfSymbol(symbol);
      },
      NewExpression(node): void {
        if (isIntlDateTimeFormat(node.callee)) {
          checkTimeZone(node, 'Intl.DateTimeFormat');
          return;
        }
        if (
          node.callee.type !== AST_NODE_TYPES.Identifier ||
          node.callee.name !== 'Date'
        ) {
          return;
        }
        // Spread arguments make the arity unknowable — skip.
        if (
          node.arguments.some(
            (argument) => argument.type === AST_NODE_TYPES.SpreadElement,
          )
        ) {
          return;
        }
        // Two or more arguments: the year/month component form.
        if (node.arguments.length >= 2) {
          context.report({ node, messageId: 'localConstruction' });
          return;
        }
        // Single argument: only the offset-less literal form is in scope;
        // timestamp, Date and other dynamic arguments are left alone.
        if (node.arguments.length === 1) {
          checkOffsetless(node.arguments[0]);
        }
      },
      CallExpression(node): void {
        const callee = node.callee;
        // Bare Date() — the Annex-B call signature returns a host-timezone
        // string. Date.parse/Date.UTC/Date.now are member expressions and
        // fall through to the checks below.
        if (callee.type === AST_NODE_TYPES.Identifier) {
          if (callee.name === 'Date') {
            context.report({ node, messageId: 'hostTzCall' });
          }
          return;
        }
        if (isIntlDateTimeFormat(callee)) {
          // Intl.DateTimeFormat is callable with or without new.
          checkTimeZone(node, 'Intl.DateTimeFormat');
          return;
        }
        if (
          callee.type !== AST_NODE_TYPES.MemberExpression ||
          callee.computed
        ) {
          return;
        }
        const { object, property } = callee;
        if (property.type !== AST_NODE_TYPES.Identifier) {
          return;
        }
        // Date.parse(string) — the static parser, same offset-less footgun.
        if (
          object.type === AST_NODE_TYPES.Identifier &&
          object.name === 'Date' &&
          property.name === 'parse'
        ) {
          checkOffsetless(node.arguments[0]);
          return;
        }
        if (
          !LOCAL_ACCESSORS.has(property.name) &&
          !HOST_TZ_FORMATTERS.has(property.name) &&
          !LOCALE_METHODS.has(property.name)
        ) {
          return;
        }
        // Destructured methods (`const { getDate } = d; getDate()`) lose the
        // receiver and are outside static analysis coverage, as is computed
        // member access (`d['getMonth']()`).
        if (!isDateType(services.getTypeAtLocation(object))) {
          return;
        }
        if (LOCAL_ACCESSORS.has(property.name)) {
          context.report({
            node: callee,
            messageId: 'localAccessor',
            data: { name: property.name },
          });
        } else if (HOST_TZ_FORMATTERS.has(property.name)) {
          context.report({
            node: callee,
            messageId: 'hostTzFormatting',
            data: { name: property.name },
          });
        } else {
          checkTimeZone(node, property.name);
        }
      },
    };
  },
});
