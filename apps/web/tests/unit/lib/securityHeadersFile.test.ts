import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { securityHeaders } from '@/lib/securityHeaders';

const headersFile = readFileSync(new URL('../../../public/_headers', import.meta.url), 'utf8');
const expected = securityHeaders('https://f1-api.gorkemkaryol.dev');

describe('static security headers', () => {
  it('keeps the static header file in step with the middleware policy', () => {
    const csp = /^ {2}Content-Security-Policy: (.+)$/m.exec(headersFile)?.[1];

    expect(csp).toBe(expected['Content-Security-Policy']);
  });

  it('sets the transport and framing headers on every static path', () => {
    expect(headersFile).toContain('/*');
    for (const [name, value] of Object.entries(expected)) {
      expect(headersFile).toContain(`${name}: ${value}`);
    }
  });
});
