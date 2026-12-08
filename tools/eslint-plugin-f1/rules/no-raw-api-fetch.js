const propertyNameOf = (node) => {
  if (node?.type === "Identifier") return node.name;
  if (node?.type === "Literal") return typeof node.value === "string" ? node.value : null;
  return null;
};

const isFetchCallee = (callee) => {
  if (callee?.type === "Identifier") return callee.name === "fetch";
  if (callee?.type !== "MemberExpression") return false;

  const object = propertyNameOf(callee.object);
  return (object === "globalThis" || object === "window") && propertyNameOf(callee.property) === "fetch";
};

/**
 * Every API read goes through `lib/api.ts`, which owns the timeout, the API
 * response envelope, the edge cache, and the outage signal. A raw `fetch` in a
 * page or feature silently skips all four. Non-API fetches are listed in
 * `allowFiles` with the reason they are not API traffic.
 */
export const noRawApiFetch = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow raw `fetch()` in the web app outside the API client.",
    },
    messages: {
      rawFetch:
        "Call lib/api.ts instead of fetching directly: it owns the timeout, envelope parsing, cache, and outage reporting. A non-API fetch must be added to the rule's allowFiles list with its reason.",
    },
    schema: [
      {
        type: "object",
        properties: {
          allowFiles: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
  },

  create(context) {
    const allowFiles = context.options[0]?.allowFiles ?? [];
    const filename = context.filename.split("\\").join("/");

    if (allowFiles.some((suffix) => filename.endsWith(suffix))) {
      return {};
    }

    return {
      CallExpression(node) {
        if (isFetchCallee(node.callee)) {
          context.report({ node, messageId: "rawFetch" });
        }
      },
    };
  },
};
