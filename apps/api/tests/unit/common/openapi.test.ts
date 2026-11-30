import { describe, expect, test } from 'bun:test';
import app from '../../../src/main';
import { buildOpenApi, querySchema } from '../../../src/common/openapi';

const apiGets = app.routes.filter((r) => r.method === 'GET' && r.path.startsWith('/api/'));
const document = buildOpenApi(app.routes);

describe('OpenAPI contract', () => {
  test('covers every mounted GET API route', () => {
    expect(Object.keys(document.paths).sort()).toEqual([...new Set(apiGets.map((r) => r.path))].sort());
  });

  test('keeps operation ids unique', () => {
    const ids = Object.values(document.paths).map((path) => (path as { get: { operationId: string } }).get.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('documents the common filters', () => {
    const races = (document.paths['/api/races'] as { get: { parameters: Array<{ name: string }> } }).get;
    const telemetry = (document.paths['/api/races/:id/telemetry'] as { get: { parameters: Array<{ name: string }> } }).get;

    expect(races.parameters.map((p) => p.name).sort()).toEqual(['status', 'year']);
    expect(telemetry.parameters.map((p) => p.name).sort()).toEqual(['a', 'b', 'id', 'session']);
  });

  test('leaves the non-API robots route out', () => {
    expect(document.paths['/robots.txt']).toBeUndefined();
  });

  test('query schemas reject malformed values', () => {
    expect(querySchema('/api/races')?.safeParse({ year: 'abcd' }).success).toBe(false);
    expect(querySchema('/api/races')?.safeParse({ year: '2026' }).success).toBe(true);
    expect(querySchema('/api/races/:id/telemetry')?.safeParse({ a: 'x'.repeat(50) }).success).toBe(false);
  });
});
