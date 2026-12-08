const isImportMetaEnv = (node) =>
  node?.type === "MemberExpression" &&
  node.object?.type === "MetaProperty" &&
  node.object.meta?.name === "import" &&
  node.object.property?.name === "meta" &&
  node.property?.name === "env" &&
  !node.computed;

const propertyNameOf = (node) => {
  if (node?.type === "Identifier") return node.name;
  if (node?.type === "Literal") return typeof node.value === "string" ? node.value : null;
  return null;
};

/**
 * `PUBLIC_*` values are inlined into the browser bundle and become part of the
 * deploy contract. Reading one in a page or component makes a new environment
 * variable easy to add without a place in the deployment docs, so the reads
 * stay in the files that own the value (`api.ts`, `middleware.ts`,
 * `shareImage.ts`) and the rule's allowlist is the list to extend.
 */
export const noPublicEnv = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow `PUBLIC_*` environment reads outside the allowlisted config modules.",
    },
    messages: {
      publicEnv:
        "Read PUBLIC_* env only in the module that owns it (lib/api.ts, middleware.ts, shareImage.ts). Pass the value down as a prop; a new allowlist entry is a deploy contract change.",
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
      MemberExpression(node) {
        const name = propertyNameOf(node.property);
        if (!name?.startsWith("PUBLIC_")) return;
        if (!isImportMetaEnv(node.object)) return;

        context.report({ node, messageId: "publicEnv" });
      },
    };
  },
};
