import { describe, expect, it } from 'bun:test';
import app from '../../../src/main';
import { testEnv } from '../../support/app/request';

const brokenDb = { ...testEnv, DATABASE_URL: 'postgres://f1:f1@localhost:4445/no_such_database' };

describe('health and crawler routes (integration)', () => {
  it('reports the API healthy without waking the database', async () => {
    const res = await app.request('/api/health', undefined, brokenDb);

    expect(res.status).toBe(200);
  });

  it('tells browsers not to sniff the content type', async () => {
    const res = await app.request('/api/health', undefined, brokenDb);

    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('adds a request id and the API hardening headers', async () => {
    const res = await app.request('/api/health', undefined, brokenDb);

    expect(res.headers.get('X-Request-Id')).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(res.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
  });

  it('reports a database outage on the explicit database check', async () => {
    const res = await app.request('/api/health/db', undefined, brokenDb);

    expect(res.status).toBe(503);
  });

  it.each([
    ['/api/health/db', 'production'],
    ['/api/quality', 'production'],
    ['/api/health/db', undefined],
    ['/api/quality', undefined],
    ['/api/health/db', 'preview'],
    ['/api/quality', 'preview'],
  ])('hides the dev-only %s route when ENVIRONMENT is %s', async (path, environment) => {
    const res = await app.request(path, undefined, { ...brokenDb, ENVIRONMENT: environment });

    expect(res.status).toBe(404);
  });

  it('does not allow a localhost origin when the environment is unset', async () => {
    const res = await app.request('/api/health', { headers: { Origin: 'http://localhost:4321' } }, { ...brokenDb, ENVIRONMENT: undefined });

    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('allows a localhost origin only in an explicit local environment', async () => {
    const res = await app.request('/api/health', { headers: { Origin: 'http://localhost:4321' } }, { ...brokenDb, ENVIRONMENT: 'development' });

    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:4321');
  });

  it('keeps the data-quality report outside production', async () => {
    const res = await app.request('/api/quality?year=2099', undefined, testEnv);
    const { error } = (await res.json()) as { error: { message: string } };

    expect([res.status, error.message]).toEqual([404, 'No quality report for 2099']);
  });

  it('tells crawlers to stay off the API', async () => {
    const res = await app.request('/robots.txt', undefined, testEnv);

    expect(await res.text()).toBe('User-agent: *\nDisallow: /\n');
  });
});
