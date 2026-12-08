const isClientDirective = (attribute) =>
  attribute?.type === "JSXAttribute" &&
  attribute.name?.type === "JSXNamespacedName" &&
  attribute.name.namespace?.name === "client";

const elementName = (openingElement) =>
  openingElement?.name?.type === "JSXIdentifier" ? openingElement.name.name : null;

/**
 * `client:*` ships a component to the browser. AGENTS.md allows a closed list:
 * the compare tools and the filter/what-if widgets whose data depends on the
 * user's interaction. A new island is a new client-side data path, so it must
 * be a deliberate edit to the allowlist, not a directive that slipped in.
 */
export const noClientIslandOutsideAllowlist = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow `client:*` on components outside the AGENTS.md allowlist.",
    },
    messages: {
      clientIsland:
        "This component is not on the client-island allowlist. Keep the page server-rendered; if this interaction genuinely cannot be pre-fetched, add the component to the rule's allowComponents list and to AGENTS.md.",
    },
    schema: [
      {
        type: "object",
        properties: {
          allowComponents: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
  },

  create(context) {
    const allowComponents = new Set(context.options[0]?.allowComponents ?? []);

    return {
      JSXElement(node) {
        const name = elementName(node.openingElement);
        if (!name || allowComponents.has(name)) return;

        for (const attribute of node.openingElement.attributes) {
          if (isClientDirective(attribute)) {
            context.report({ node: attribute, messageId: "clientIsland" });
          }
        }
      },
    };
  },
};
