import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

// Root form directives: each one is the top of its own form and only receives
// the native submit and reset events when its host is a <form>.
const rootFormDirectives = new Set(['formGroup', 'formArray']);

// Minimal shapes of the @angular-eslint/template-parser nodes this rule reads.
// They are declared here so the plugin has no runtime dependency on Angular.
interface TemplateAttribute {
  name: string;
  loc: TSESTree.SourceLocation;
}

interface TemplateElement {
  name: string;
  inputs: TemplateAttribute[];
  attributes: TemplateAttribute[];
}

export default createRule({
  name: 'require-form-for-form-group',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require the Angular formGroup and formArray directives to be placed on a <form> element.',
    },
    messages: {
      notOnForm:
        'Do not put [{{ directive }}] on <{{ element }}>. Bind the root form directive to a <form> element, and bind nested groups inside it with formGroupName or formArrayName.',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    return {
      Element(node: TemplateElement): void {
        if (node.name === 'form') {
          return;
        }
        for (const attribute of [...node.inputs, ...node.attributes]) {
          if (rootFormDirectives.has(attribute.name)) {
            context.report({
              loc: attribute.loc,
              messageId: 'notOnForm',
              data: { directive: attribute.name, element: node.name },
            });
          }
        }
      },
    };
  },
});
