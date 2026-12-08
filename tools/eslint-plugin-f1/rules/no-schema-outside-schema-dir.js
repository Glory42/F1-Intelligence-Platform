const DEFAULT_ALLOWED_DIR = "src/db/schema/";

const isPgTableCall = (node) =>
  node?.callee?.type === "Identifier" && node.callee.name === "pgTable";

/**
 * Drizzle schema lives in `apps/api/src/db/schema/`; a table defined inline in a
 * route or service splits the schema from its migrations (AGENTS.md critical
 * constraint 2). The rule is safe to enable repo-wide because the schema folder
 * is allowed by default.
 */
export const noSchemaOutsideSchemaDir = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow `pgTable()` outside the Drizzle schema directory.",
    },
    messages: {
      inlineSchema:
        "Define tables in apps/api/src/db/schema/. A table declared next to a route has no generated migration and drifts from the database.",
    },
    schema: [
      {
        type: "object",
        properties: {
          allowDirs: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
  },

  create(context) {
    const allowed = context.options[0]?.allowDirs ?? [DEFAULT_ALLOWED_DIR];
    const filename = context.filename.split("\\").join("/");

    if (allowed.some((dir) => filename.includes(dir))) {
      return {};
    }

    return {
      CallExpression(node) {
        if (isPgTableCall(node)) {
          context.report({ node, messageId: "inlineSchema" });
        }
      },
    };
  },
};
