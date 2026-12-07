const unwrapParentheses = (node) => {
  let current = node;

  while (current?.type === "ParenthesizedExpression") {
    current = current.expression;
  }

  return current;
};

const isTypeAssertion = (node) =>
  node?.type === "TSAsExpression" || node?.type === "TSTypeAssertion";

const isConstAssertion = (node) =>
  node?.type === "TSAsExpression" &&
  node.typeAnnotation?.type === "TSTypeReference" &&
  node.typeAnnotation.typeName?.type === "Identifier" &&
  node.typeAnnotation.typeName.name === "const";

const isSafetyComment = (comment) => /^\s*SAFETY:/i.test(comment.value.trim());

// A `// SAFETY: <invariant>` comment immediately above the assertion (or its
// containing statement) is the explicit escape hatch. Keep the walk shallow so
// an unrelated comment higher in the file cannot justify a cast.
const hasSafetyComment = (sourceCode, node) => {
  let current = node;

  for (let depth = 0; current && depth < 5; depth += 1) {
    const comments = sourceCode.getCommentsBefore(current);
    if (comments.some(isSafetyComment)) return true;
    current = current.parent;
  }

  return false;
};

/**
 * `value as unknown as Foo` tells the compiler to forget everything it knew
 * about the value. If the value really is unknown, parse it at the boundary;
 * if it isn't, the first assertion was unnecessary.
 */
export const noChainedTypeAssertions = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow chained TypeScript type assertions.",
    },
    messages: {
      chained:
        "Do not chain type assertions (for example `as unknown as Foo`). Keep the original type, or validate the value at its I/O boundary with a schema or a named type guard. If the conversion is genuinely safe, put a `// SAFETY: <why>` comment immediately above the statement.",
    },
    schema: [
      {
        type: "object",
        properties: { requireSafetyComment: { type: "boolean" } },
        additionalProperties: false,
      },
    ],
  },

  create(context) {
    const requireSafetyComment = context.options[0]?.requireSafetyComment ?? true;
    const sourceCode = context.sourceCode;

    const checkAssertion = (node) => {
      const inner = unwrapParentheses(node.expression);
      if (!isTypeAssertion(inner)) return;

      // `as const` chains carry no invented type evidence.
      if (isConstAssertion(node) && isConstAssertion(inner)) return;

      if (requireSafetyComment && hasSafetyComment(sourceCode, node)) return;

      context.report({ node, messageId: "chained" });
    };

    return {
      TSAsExpression: checkAssertion,
      TSTypeAssertion: checkAssertion,
    };
  },
};
