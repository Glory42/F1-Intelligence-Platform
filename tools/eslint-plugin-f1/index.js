/**
 * Repo-local ESLint rules that reject patterns agents tend to produce.
 *
 * Kept dependency-free on purpose: these rules run inside the apps' existing
 * ESLint setup, so no extra package or build step is needed. Add a rule here
 * when the convention can be checked from the syntax tree; leave semantic
 * checks (N+1 queries, writes on GET, cache invalidation) to review + skills.
 */

import { noAnyAssertion } from "./rules/no-any-assertion.js";
import { noApiWrites } from "./rules/no-api-writes.js";
import { noAstroClientFetch } from "./rules/no-astro-client-fetch.js";
import { noChainedTypeAssertions } from "./rules/no-chained-type-assertions.js";
import { noClientIslandOutsideAllowlist } from "./rules/no-client-island-outside-allowlist.js";
import { noConditionalEmptyObjectSpread } from "./rules/no-conditional-empty-object-spread.js";
import { noFocusedTests } from "./rules/no-focused-tests.js";
import { noModuleMocking } from "./rules/no-module-mocking.js";
import { noPublicEnv } from "./rules/no-public-env.js";
import { noRawApiFetch } from "./rules/no-raw-api-fetch.js";
import { noSchemaOutsideSchemaDir } from "./rules/no-schema-outside-schema-dir.js";
import { noSkippedTests } from "./rules/no-skipped-tests.js";

export default {
  meta: {
    name: "eslint-plugin-f1",
    version: "0.0.0",
  },
  rules: {
    "no-any-assertion": noAnyAssertion,
    "no-api-writes": noApiWrites,
    "no-astro-client-fetch": noAstroClientFetch,
    "no-chained-type-assertions": noChainedTypeAssertions,
    "no-client-island-outside-allowlist": noClientIslandOutsideAllowlist,
    "no-conditional-empty-object-spread": noConditionalEmptyObjectSpread,
    "no-focused-tests": noFocusedTests,
    "no-module-mocking": noModuleMocking,
    "no-public-env": noPublicEnv,
    "no-raw-api-fetch": noRawApiFetch,
    "no-schema-outside-schema-dir": noSchemaOutsideSchemaDir,
    "no-skipped-tests": noSkippedTests,
  },
};
