const elementName = (node) =>
  node?.name?.type === "JSXIdentifier" ? node.name.name : null;

const FETCH_CALL = /\bfetch\s*\(/;

/**
 * A `<script>` tag in an `.astro` component runs in the browser. Data for a
 * page is fetched in frontmatter, at request time; the only sanctioned client
 * fetches are the interactive islands listed in AGENTS.md. A new fetch here
 * would be a second, invisible data path that no loader test covers.
 */
export const noAstroClientFetch = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow `fetch()` inside an Astro `<script>` tag.",
    },
    messages: {
      clientFetch:
        "Do not fetch data from an Astro `<script>` tag. Fetch in the page frontmatter and pass it as a prop; a genuinely interactive island belongs in a `.tsx` component with a documented client-side exception.",
    },
    schema: [],
  },

  create(context) {
    return {
      JSXElement(node) {
        if (elementName(node.openingElement) !== "script") return;

        for (const child of node.children) {
          if (child.type !== "AstroRawText" || !FETCH_CALL.test(child.value)) continue;
          context.report({ node: child, messageId: "clientFetch" });
        }
      },
    };
  },
};
