/**
 * Repo-local ESLint rules that reject patterns agents tend to produce.
 *
 * Kept dependency-free on purpose: these rules run inside the apps' existing
 * ESLint setup, so no extra package or build step is needed. Add a rule here
 * when the convention can be checked from the syntax tree; leave semantic
 * checks (N+1 queries, writes on GET, cache invalidation) to review + skills.
 */

import { noAnyAssertion } from "./rules/no-any-assertion.js";
import { noAstroClientFetch } from "./rules/no-astro-client-fetch.js";
import { noChainedTypeAssertions } from "./rules/no-chained-type-assertions.js";
import { noConditionalEmptyObjectSpread } from "./rules/no-conditional-empty-object-spread.js";
import { noFocusedTests } from "./rules/no-focused-tests.js";
import { noModuleMocking } from "./rules/no-module-mocking.js";
import { noSkippedTests } from "./rules/no-skipped-tests.js";

export default {
  meta: {
    name: "eslint-plugin-f1",
    version: "0.0.0",
  },
  rules: {
    "no-any-assertion": noAnyAssertion,
    "no-astro-client-fetch": noAstroClientFetch,
    "no-chained-type-assertions": noChainedTypeAssertions,
    "no-conditional-empty-object-spread": noConditionalEmptyObjectSpread,
    "no-focused-tests": noFocusedTests,
    "no-module-mocking": noModuleMocking,
    "no-skipped-tests": noSkippedTests,
  },
};
