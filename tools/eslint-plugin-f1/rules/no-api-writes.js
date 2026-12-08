const WRITE_METHODS = new Set(["insert", "update", "delete"]);
const WRITE_RECEIVERS = new Set(["db", "tx"]);

const propertyNameOf = (node) => {
  if (node?.type === "Identifier") return node.name;
  if (node?.type === "Literal") return typeof node.value === "string" ? node.value : null;
  return null;
};

/**
 * The API is read-only: Python ETL jobs write to Neon directly, and a write
 * endpoint would break the cache contract and the data pipeline (AGENTS.md
 * critical constraint 4). Seed data is the one deliberate exception, disabled
 * in that file's ESLint override.
 */
export const noApiWrites = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow Drizzle writes (`db.insert/update/delete`) in the API.",
    },
    messages: {
      apiWrite:
        "The API is read-only. ETL jobs write to Neon directly; do not add insert/update/delete to apps/api. Seed data belongs in src/db/seed.ts.",
    },
    schema: [],
  },

  create(context) {
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (callee?.type !== "MemberExpression") return;

        const receiver = propertyNameOf(callee.object);
        const method = propertyNameOf(callee.property);
        if (!WRITE_RECEIVERS.has(receiver) || !WRITE_METHODS.has(method)) return;

        context.report({ node, messageId: "apiWrite" });
      },
    };
  },
};
