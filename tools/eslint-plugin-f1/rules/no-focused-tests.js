const TEST_NAMES = new Set(["test", "it", "describe"]);

const isFocusedCall = (callee) =>
  callee?.type === "MemberExpression" &&
  callee.object?.type === "Identifier" &&
  TEST_NAMES.has(callee.object.name) &&
  callee.property?.type === "Identifier" &&
  callee.property.name === "only";

/**
 * A focused test silently runs only itself in CI, so the rest of the suite
 * becomes a green no-op. It is almost always a debugging leftover.
 */
export const noFocusedTests = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow focused tests (`test.only`, `it.only`, `describe.only`).",
    },
    messages: {
      focused:
        "Do not commit a focused test. `.only` makes CI run this test and silently skip the rest of the suite; remove it before committing.",
    },
    schema: [],
  },

  create(context) {
    return {
      CallExpression(node) {
        if (isFocusedCall(node.callee)) {
          context.report({ node, messageId: "focused" });
        }
      },
    };
  },
};
