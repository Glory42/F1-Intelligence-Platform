/**
 * `as any` is the widest escape hatch in the type system. Unlike a normal
 * assertion, it does not even check for overlap, so a typo in a property name
 * compiles cleanly. If the value is genuinely unknown, keep it `unknown` and
 * parse it at the boundary.
 */
export const noAnyAssertion = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow asserting a value to `any`.",
    },
    messages: {
      anyAssertion:
        "Do not assert to `any`; it removes type checking for everything downstream. Keep the value `unknown` and parse it at the boundary, or model the real type.",
    },
    schema: [],
  },

  create(context) {
    const checkAssertion = (node) => {
      if (node.typeAnnotation?.type !== "TSAnyKeyword") return;
      context.report({ node, messageId: "anyAssertion" });
    };

    return {
      TSAsExpression: checkAssertion,
      TSTypeAssertion: checkAssertion,
    };
  },
};
