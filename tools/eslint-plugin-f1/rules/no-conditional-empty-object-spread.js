const unwrapParentheses = (node) => {
  let current = node;

  while (current?.type === "ParenthesizedExpression") {
    current = current.expression;
  }

  return current;
};

const isEmptyObject = (node) => node?.type === "ObjectExpression" && node.properties.length === 0;

/**
 * `...(condition ? {} : { key })` makes the object's shape depend on control
 * flow and hides the key from anyone reading the literal.
 */
export const noConditionalEmptyObjectSpread = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallow spreading a conditional empty object to omit fields.",
    },
    messages: {
      conditionalEmptySpread:
        "Do not spread an empty object to omit a key. Build the object explicitly so its shape does not depend on a condition.",
    },
    schema: [],
  },

  create(context) {
    const checkSpread = (node) => {
      // ESTree uses SpreadElement for object spreads too. Call and array
      // spreads are a different pattern, so keep this to object literals.
      if (node.parent?.type !== "ObjectExpression" && node.type !== "SpreadAssignment") {
        return;
      }

      const argument = unwrapParentheses(node.argument);
      if (argument?.type !== "ConditionalExpression") return;

      if (!isEmptyObject(argument.consequent) && !isEmptyObject(argument.alternate)) {
        return;
      }

      context.report({ node, messageId: "conditionalEmptySpread" });
    };

    return {
      SpreadElement: checkSpread,
      SpreadAssignment: checkSpread,
    };
  },
};
