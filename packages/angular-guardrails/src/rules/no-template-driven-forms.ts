import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

// Template-driven forms (ngForm, ngModelGroup, ngModel) keep mutable form
// state inside the template, so the reactive-forms rules never see it. An
// allowed element is an interoperability exception for components that expose
// a value through ngModel (e.g. a custom ControlValueAccessor), not an
// endorsement of template-driven forms.

// Minimal shapes of the @angular-eslint/template-parser nodes this rule
// reads. They are declared here so the plugin has no runtime dependency on
// Angular.
interface TemplateSourceSpan {
  readonly start: unknown;
  readonly end: unknown;
}

interface TemplateAttribute {
  name: string;
  loc: TSESTree.SourceLocation;
}

interface TemplateReference {
  value: string;
  sourceSpan: TemplateSourceSpan;
}

interface TemplateElement {
  name: string;
  loc: TSESTree.SourceLocation;
  inputs: TemplateAttribute[];
  attributes: TemplateAttribute[];
  references: TemplateReference[];
}

interface TemplateParserServices {
  convertNodeSourceSpanToLoc: (
    sourceSpan: TemplateSourceSpan,
  ) => TSESTree.SourceLocation;
}

interface RuleOptions {
  allowedElements?: string[];
}

type MessageId = 'ngForm' | 'ngModelGroup' | 'ngModel';

function isTemplateParserServices(
  services: unknown,
): services is TemplateParserServices {
  return (
    typeof services === 'object' &&
    services !== null &&
    typeof Reflect.get(services, 'convertNodeSourceSpanToLoc') === 'function'
  );
}

export default createRule<[RuleOptions], MessageId>({
  name: 'no-template-driven-forms',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow template-driven forms except ngModel bindings on elements explicitly listed in allowedElements; an allowed element is an interoperability exception, not an endorsement.',
    },
    messages: {
      ngForm:
        'Do not use the template-driven ngForm directive on <{{ element }}>. Bind the root form with [formGroup] on a <form> element, or manage the state with signals.',
      ngModelGroup:
        'Do not use the template-driven ngModelGroup directive on <{{ element }}>. Bind the nested group with formGroupName or formArrayName inside a [formGroup] form, or manage the state with signals.',
      ngModel:
        'Do not use the template-driven ngModel binding on <{{ element }}>. Bind the control with formControlName inside a [formGroup] form, or manage the state with signals.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          allowedElements: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ allowedElements: [] }],
  },
  create(context, [options]) {
    const allowedElements = new Set(options.allowedElements ?? []);
    const services: unknown = context.sourceCode.parserServices;

    // Template references carry no loc of their own, so convert their source
    // span; fall back to the element when the parser services are missing.
    function referenceLoc(
      reference: TemplateReference,
      element: TemplateElement,
    ): TSESTree.SourceLocation {
      return isTemplateParserServices(services)
        ? services.convertNodeSourceSpanToLoc(reference.sourceSpan)
        : element.loc;
    }

    return {
      Element(node: TemplateElement): void {
        // [(ngModel)] is parsed as an ngModel input, so inputs and plain
        // attributes together cover ngModel, [ngModel] and [(ngModel)]. A
        // standalone (ngModelChange) output is not inspected.
        const bindings = [...node.inputs, ...node.attributes];
        const ngModel = bindings.find(
          (attribute) => attribute.name === 'ngModel',
        );
        if (ngModel !== undefined && !allowedElements.has(node.name)) {
          context.report({
            loc: ngModel.loc,
            messageId: 'ngModel',
            data: { element: node.name },
          });
        }
        for (const attribute of bindings) {
          if (attribute.name === 'ngForm') {
            context.report({
              loc: attribute.loc,
              messageId: 'ngForm',
              data: { element: node.name },
            });
          } else if (attribute.name === 'ngModelGroup') {
            context.report({
              loc: attribute.loc,
              messageId: 'ngModelGroup',
              data: { element: node.name },
            });
          }
        }
        // #f="ngForm" exports the NgForm directive through a template
        // reference; the allowlist never excuses it.
        for (const reference of node.references) {
          if (reference.value === 'ngForm') {
            context.report({
              loc: referenceLoc(reference, node),
              messageId: 'ngForm',
              data: { element: node.name },
            });
          }
        }
      },
    };
  },
});
