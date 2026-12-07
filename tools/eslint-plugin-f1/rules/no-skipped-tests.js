const TEST_NAMES = new Set(["test", "it", "describe"]);
const SKIP_PROPERTIES = new Set(["skip", "fixme"]);

const propertyName = (callee) =>
  callee?.type === "MemberExpression" &&
  callee.object?.type === "Identifier" &&
  TEST_NAMES.has(callee.object.name) &&
  callee.property?.type === "Identifier" &&
  SKIP_PROPERTIES.has(callee.property.name)
    ? callee.property.name
    : null;

const isStringLiteral = (node) =>
  node?.type === "Literal" || node?.type === "TemplateLiteral";

const isLiteralTrue = (node) => node?.type === "Literal" && node.value === true;

/**
 * A skipped test is deferred work that never shows up in CI. Playwright also
 * uses `test.skip(condition)` inside a test for a browser/feature guard: that
 * is a real skip decision at runtime, not a disabled test, so it stays allowed.
 */
export const noSkippedTests = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow skipped tests (`test.skip`, `it.skip`, `describe.skip`).",
    },
    messages: {
      skipped:
        "Do not commit a skipped test. Fix it or delete it; a permanent `.skip` is untested code that CI still reports as green.",
    },
    schema: [],
  },

  create(context) {
    return {
      CallExpression(node) {
        const property = propertyName(node.callee);
        if (!property) return;

        const objectName = node.callee.object.name;
        const [firstArgument] = node.arguments;

        // `test.skip(condition)` / `test.fixme(condition)` inside a Playwright
        // test is a runtime guard, not a declaration. Everything else is a
        // disabled test: no-argument runtime skip, a title-first declaration,
        // or an unconditional `test.skip(true)`.
        const isRuntimeGuard =
          objectName !== "describe" &&
          firstArgument &&
          !isStringLiteral(firstArgument) &&
          !isLiteralTrue(firstArgument);
        if (isRuntimeGuard) return;

        context.report({ node, messageId: "skipped" });
      },
    };
  },
};
