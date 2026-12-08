import { RuleTester } from 'eslint';
import tsParser from '@typescript-eslint/parser';
import plugin from '../../../../../tools/eslint-plugin-f1/index.js';

type TestableRule = Parameters<RuleTester['run']>[1];

// The plugin is plain JS, so its inferred `meta.type` is `string` rather than
// ESLint's literal union. One cast at the test boundary keeps every rule call
// type-checked.
const ruleFor = (name: keyof typeof plugin.rules): TestableRule =>
  plugin.rules[name] as unknown as TestableRule;

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tsParser,
    ecmaVersion: 2022,
    sourceType: 'module',
  },
});

ruleTester.run('no-chained-type-assertions', ruleFor('no-chained-type-assertions'), {
  valid: [
    { code: 'const value = input as Foo;' },
    { code: 'const value = input as unknown;' },
    { code: 'const value = input as const;' },
    {
      code: '// SAFETY: the parser validated every field before this cast.\nconst value = input as unknown as Foo;',
    },
  ],
  invalid: [
    {
      code: 'const value = input as unknown as Foo;',
      errors: [{ messageId: 'chained' }],
    },
    {
      code: 'const value = input as any as Foo;',
      errors: [{ messageId: 'chained' }],
    },
  ],
});

ruleTester.run('no-any-assertion', ruleFor('no-any-assertion'), {
  valid: [{ code: 'const value = input as Foo;' }, { code: 'const value = input as unknown;' }],
  invalid: [
    {
      code: 'const value = input as any;',
      errors: [{ messageId: 'anyAssertion' }],
    },
  ],
});

ruleTester.run('no-conditional-empty-object-spread', ruleFor('no-conditional-empty-object-spread'), {
  valid: [
    { code: 'const value = { a: 1, ...(condition && { b: 2 }) };' },
    { code: 'const value = { a: 1, ...(condition ? { b: 2 } : { c: 3 }) };' },
  ],
  invalid: [
    {
      code: 'const value = { a: 1, ...(condition ? {} : { b: 2 }) };',
      errors: [{ messageId: 'conditionalEmptySpread' }],
    },
    {
      code: 'const value = { a: 1, ...(condition ? { b: 2 } : {}) };',
      errors: [{ messageId: 'conditionalEmptySpread' }],
    },
  ],
});

ruleTester.run('no-focused-tests', ruleFor('no-focused-tests'), {
  valid: [
    { code: "test('a', () => {});" },
    { code: "describe('a', () => {});" },
    { code: "it.each([1])('a', () => {});" },
  ],
  invalid: [
    {
      code: "test.only('a', () => {});",
      errors: [{ messageId: 'focused' }],
    },
    {
      code: "describe.only('a', () => {});",
      errors: [{ messageId: 'focused' }],
    },
  ],
});

ruleTester.run('no-skipped-tests', ruleFor('no-skipped-tests'), {
  valid: [
    { code: "test('a', () => {});" },
    { code: "describe('a', () => {});" },
    // Playwright's runtime browser guard, not a disabled test.
    { code: "test.skip(browserName !== 'chromium');" },
    { code: "test.skip(browserName !== 'chromium', 'Chromium baselines');" },
    { code: 'test.skipIf(isWindows);' },
  ],
  invalid: [
    {
      code: "test.skip('a', () => {});",
      errors: [{ messageId: 'skipped' }],
    },
    {
      code: "it.skip('a', () => {});",
      errors: [{ messageId: 'skipped' }],
    },
    {
      code: "describe.skip('a', () => {});",
      errors: [{ messageId: 'skipped' }],
    },
    {
      code: 'test.skip();',
      errors: [{ messageId: 'skipped' }],
    },
    {
      code: 'test.skip(true);',
      errors: [{ messageId: 'skipped' }],
    },
    {
      code: "test.fixme('a', () => {});",
      errors: [{ messageId: 'skipped' }],
    },
  ],
});

ruleTester.run('no-api-writes', ruleFor('no-api-writes'), {
  valid: [
    { code: 'const rows = await db.select().from(races);' },
    { code: "headers.delete('cache-control');" },
    { code: 'const removed = entries.delete(key);' },
  ],
  invalid: [
    { code: 'await db.insert(races).values(row);', errors: [{ messageId: 'apiWrite' }] },
    { code: 'await db.update(races).set(row);', errors: [{ messageId: 'apiWrite' }] },
    { code: 'await db.delete(races);', errors: [{ messageId: 'apiWrite' }] },
    { code: 'await tx.delete(races);', errors: [{ messageId: 'apiWrite' }] },
  ],
});

ruleTester.run('no-schema-outside-schema-dir', ruleFor('no-schema-outside-schema-dir'), {
  valid: [
    { code: "const races = pgTable('races', {});", filename: 'apps/api/src/db/schema/races.ts' },
    { code: 'const rows = 1;', filename: 'apps/api/src/modules/races/races.service.ts' },
  ],
  invalid: [
    {
      code: "const races = pgTable('races', {});",
      filename: 'apps/api/src/modules/races/races.service.ts',
      errors: [{ messageId: 'inlineSchema' }],
    },
  ],
});

ruleTester.run('no-module-mocking', ruleFor('no-module-mocking'), {
  valid: [
    { code: 'const fn = vi.fn();' },
    { code: 'const mocked = vi.mocked(fn);' },
    {
      code: 'vi.mock("@/lib/api");',
      filename: 'tests/unit/features/predictions/loadPredictionHubData.test.ts',
      options: [{ allowFiles: ['loadPredictionHubData.test.ts'] }],
    },
  ],
  invalid: [
    {
      code: 'vi.mock("@/lib/api");',
      errors: [{ messageId: 'moduleMock' }],
    },
    {
      code: 'vi.doMock("@/lib/api");',
      errors: [{ messageId: 'moduleMock' }],
    },
    {
      code: 'jest.unstable_mockModule("@/lib/api", () => ({}));',
      errors: [{ messageId: 'moduleMock' }],
    },
    {
      code: 'mock.module("../../../src/modules/races/races.service", () => ({}));',
      errors: [{ messageId: 'moduleMock' }],
    },
  ],
});
