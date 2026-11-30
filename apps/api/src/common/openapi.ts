import { z } from 'zod';

export interface RouteLike {
  method: string;
  path: string;
}

const YEAR = z.string().regex(/^\d{4}$/).optional();
const STATUS = z.enum(['scheduled', 'sprint_qualifying_done', 'sprint_done', 'qualifying_done', 'completed']).optional();
const SESSION = z.enum(['race', 'sprint']).optional();
const DRIVER_CODE = z.string().regex(/^[A-Za-z0-9]{1,10}$/).optional();
const TEAM_ID = z.string().regex(/^\d+$/).optional();
const MONTH_DAY = z.string().regex(/^\d{2}-\d{2}$/).optional();
const CACHE_BUSTER = z.string().optional();

const QUERY_SCHEMAS: Record<string, z.ZodObject> = {
  '/api/races': z.object({ year: YEAR, status: STATUS }),
  '/api/drivers': z.object({ year: YEAR, team_id: TEAM_ID }),
  '/api/drivers/standings': z.object({ year: YEAR }),
  '/api/drivers/racecraft': z.object({ year: YEAR }),
  '/api/teams': z.object({ year: YEAR }),
  '/api/teams/standings': z.object({ year: YEAR }),
  '/api/teams/pit-stops': z.object({ year: YEAR }),
  '/api/predictions/history': z.object({ year: YEAR }),
  '/api/predictions/standings': z.object({ year: YEAR }),
  '/api/predictions/title-odds': z.object({ year: YEAR }),
  '/api/predictions/accuracy': z.object({}),
  '/api/quality': z.object({ year: YEAR }),
  '/api/history/on-this-day': z.object({ date: MONTH_DAY, v: CACHE_BUSTER }),
  '/api/races/:id/telemetry': z.object({ session: z.enum(['Q', 'SQ']).optional(), a: DRIVER_CODE, b: DRIVER_CODE }),
};

const SESSION_SUBRESOURCES = new Set([
  'race-control', 'overtakes', 'team-radio', 'strategy', 'strategy-insights', 'race-story',
]);

export function querySchema(path: string): z.ZodObject | undefined {
  if (QUERY_SCHEMAS[path]) return QUERY_SCHEMAS[path];
  const sub = /^\/api\/races\/:id\/([^/]+)$/.exec(path)?.[1];
  if (sub && SESSION_SUBRESOURCES.has(sub)) return z.object({ session: SESSION });
  if (path.startsWith('/api/history/')) return z.object({ v: CACHE_BUSTER });
  return undefined;
}

function tagFor(path: string): string {
  return path.split('/')[2] ?? 'root';
}

type Parameter = { name: string; in: 'path' | 'query'; required: boolean; schema: Record<string, unknown> };

function parameters(path: string, query: z.ZodObject | undefined): Parameter[] {
  const params: Parameter[] = [...path.matchAll(/:(\w+)/g)].map((match) => ({
    name: match[1],
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));
  if (!query) return params;

  const json = z.toJSONSchema(query) as {
    properties?: Record<string, Record<string, unknown>>;
    required?: string[];
  };
  const required = new Set(json.required ?? []);
  for (const [name, schema] of Object.entries(json.properties ?? {})) {
    params.push({ name, in: 'query', required: required.has(name), schema });
  }
  return params;
}

const ERROR_RESPONSE = {
  description: 'Error envelope',
  content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } } },
};

const SUCCESS_RESPONSE = {
  description: 'Success envelope',
  content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessEnvelope' } } },
};

// Generated from the Hono route table so a new route cannot be silently missing from the contract.
export function buildOpenApi(routes: RouteLike[]) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of routes) {
    if (route.method !== 'GET' || !route.path.startsWith('/api/')) continue;
    const operation = {
      tags: [tagFor(route.path)],
      summary: `${route.method} ${route.path}`,
      operationId: route.path.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, ''),
      parameters: parameters(route.path, querySchema(route.path)),
      responses: {
        '200': SUCCESS_RESPONSE,
        '400': ERROR_RESPONSE,
        '404': ERROR_RESPONSE,
        '500': ERROR_RESPONSE,
      },
    };
    paths[route.path] = { ...(paths[route.path] ?? {}), get: operation };
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'F1 Intelligence Platform API',
      version: '1.0.0',
      description: 'Read-only race, prediction and history API. Every answer uses the { data, error } envelope.',
    },
    servers: [{ url: 'https://f1-api.gorkemkaryol.dev' }],
    tags: [...new Set(routes.filter((r) => r.method === 'GET' && r.path.startsWith('/api/')).map((r) => tagFor(r.path)))]
      .sort()
      .map((name) => ({ name })),
    paths,
    components: {
      schemas: {
        SuccessEnvelope: {
          type: 'object',
          required: ['data', 'error'],
          properties: { data: {}, error: { type: 'null' } },
        },
        ErrorEnvelope: {
          type: 'object',
          required: ['data', 'error'],
          properties: {
            data: { type: 'null' },
            error: {
              type: 'object',
              required: ['code', 'message'],
              properties: { code: { type: 'string' }, message: { type: 'string' } },
            },
          },
        },
      },
    },
  };
}
