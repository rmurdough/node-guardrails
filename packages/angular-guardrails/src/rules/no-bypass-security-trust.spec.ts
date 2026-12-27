import { ruleTester } from '../utils/rule-tester.js';
import rule from './no-bypass-security-trust.js';

ruleTester.run('no-bypass-security-trust', rule, {
  valid: [
    // An unrelated sanitizer method.
    'sanitizer.sanitize(ctx, html);',
    // A string literal that merely contains the method name.
    "const s = 'bypassSecurityTrustHtml';",
    // A reference to the method, not a call.
    'const fn = sanitizer.bypassSecurityTrustHtml;',
    // The method name does not match /^bypassSecurityTrust/.
    'sanitizer.bypassSecurity(ctx, v);',
    // Deliberate limitation: computed access is not flagged.
    "sanitizer['bypassSecurityTrustHtml'](html);",
  ],
  invalid: [
    {
      code: 'sanitizer.bypassSecurityTrustHtml(html);',
      errors: [{ messageId: 'bypass' }],
    },
    {
      code: 'this.sanitizer.bypassSecurityTrustUrl(url);',
      errors: [{ messageId: 'bypass' }],
    },
    {
      // Every bypassSecurityTrust* variant is matched by the regex.
      code: 'sanitizer.bypassSecurityTrustResourceUrl(url); sanitizer.bypassSecurityTrustStyle(style); sanitizer.bypassSecurityTrustScript(script);',
      errors: [
        { messageId: 'bypass' },
        { messageId: 'bypass' },
        { messageId: 'bypass' },
      ],
    },
  ],
});
