export const SPRINT_FORMATS = ['sprint', 'sprint_qualifying', 'sprint_shootout'] as const;

// Egress ceilings from docs/plans/intelligence-platform-roadmap.md §E2 (bytes of raw JSON).
// A race page reads these four once per render; the brackets keep them inside the Neon egress budget.
export const PAYLOAD_BUDGET_BYTES = {
  strategy: 15 * 1024,
  strategyInsights: 15 * 1024,
  raceStory: 40 * 1024,
  telemetry: 60 * 1024,
} as const;
