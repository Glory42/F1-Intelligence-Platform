import { RuleTester } from 'eslint';
import { parseForESLint } from 'astro-eslint-parser';
import { describe, expect, it } from 'vitest';
import plugin from '../../../../../tools/eslint-plugin-f1/index.js';

type TestableRule = Parameters<RuleTester['run']>[1];

const ruleFor = (name: keyof typeof plugin.rules): TestableRule =>
  plugin.rules[name] as unknown as TestableRule;

const ruleTester = new RuleTester({
  languageOptions: {
    parser: { parseForESLint },
    ecmaVersion: 2022,
    sourceType: 'module',
  },
});

// RuleTester throws on the first failure, so a plain describe/it keeps the
// suite's result visible in Vitest's report.
describe('no-astro-client-fetch', () => {
  it('rejects fetch() in a client <script> and allows frontmatter fetches', () => {
    expect(() => {
      ruleTester.run('no-astro-client-fetch', ruleFor('no-astro-client-fetch'), {
        valid: [
          { code: "---\nconst data = await fetch('/api/races');\n---\n<div>{data}</div>", filename: 'page.astro' },
          { code: '<script>document.querySelector("button")?.focus();</script>', filename: 'page.astro' },
          { code: '<div>fetch() in markup is text</div>', filename: 'page.astro' },
        ],
        invalid: [
          {
            code: '<script>const response = await fetch("/api/races");</script>',
            filename: 'page.astro',
            errors: [{ messageId: 'clientFetch' }],
          },
        ],
      });
    }).not.toThrow();
  });
});
