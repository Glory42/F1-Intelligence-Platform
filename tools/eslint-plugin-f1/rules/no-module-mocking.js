const MOCK_OBJECTS = new Set(["vi", "jest"]);
const MOCK_METHODS = new Set(["mock", "doMock", "unstable_mockModule"]);

const propertyNameOf = (node) => {
  if (node?.type === "Identifier") return node.name;
  if (node?.type === "Literal") return node.value;
  return null;
};

const isModuleMockCall = (callee) => {
  if (callee?.type !== "MemberExpression") return false;

  const objectName = propertyNameOf(callee.object);
  const methodName = propertyNameOf(callee.property);
  if (!objectName || !methodName) return false;

  // Bun: `mock.module("...", () => ({ ... }))`
  if (objectName === "mock" && methodName === "module") return true;

  // Vitest/Jest: `vi.mock`, `vi.doMock`, `vi.unstable_mockModule`, ...
  return MOCK_OBJECTS.has(objectName) && MOCK_METHODS.has(methodName);
};

/**
 * Module mocks replace a whole import graph, so a test can pass while the real
 * dependency would fail. They are sometimes the cheapest seam for a unit test,
 * but the pattern spreads easily. `allowFiles` is the explicit list of tests
 * that deliberately use one; every other file fails.
 */
export const noModuleMocking = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow module mocks (`vi.mock`, `jest.mock`, `mock.module`).",
    },
    messages: {
      moduleMock:
        "Do not mock a whole module. Prefer a real seam (an injected dependency, or MSW at the network boundary). If this test is a deliberate exception, add its path to the rule's allowFiles list.",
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
        if (isModuleMockCall(node.callee)) {
          context.report({ node, messageId: "moduleMock" });
        }
      },
    };
  },
};
