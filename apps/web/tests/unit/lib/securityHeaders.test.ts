import { describe, expect, it } from 'vitest';
import { securityHeaders, withSecurityHeaders } from '@/lib/securityHeaders';

const API = 'https://f1-api.example';

describe('securityHeaders', () => {
  const headers = securityHeaders(API);

  it('enforces the transport and framing protections', () => {
    expect(headers['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin');
    expect(headers['Cross-Origin-Resource-Policy']).toBe('same-origin');
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'");
  });

  it('enforces the source policy instead of only reporting it', () => {
    expect(headers['Content-Security-Policy']).toContain("default-src 'self'");
    expect(headers).not.toHaveProperty('Content-Security-Policy-Report-Only');
  });

  it("allows the ClientRouter's empty data: script", () => {
    expect(headers['Content-Security-Policy']).toMatch(/script-src [^;]*data:/);
  });

  it('lets the client-fetch islands reach the API', () => {
    expect(headers['Content-Security-Policy']).toMatch(new RegExp(`connect-src [^;]*${API}`));
  });

  it('loads every font from this origin', () => {
    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain("font-src 'self';");
    expect(csp).toContain("style-src 'self' 'unsafe-inline';");
    expect(csp).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });

  it('allows media and headshots only from known hosts', () => {
    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain('img-src \'self\' data: https://*.formula1.com https://f1.bucket.gorkemkaryol.dev');
    expect(csp).toContain('media-src \'self\' https://*.formula1.com');
    expect(csp).not.toMatch(/img-src[^;]* https:(?: |;|$)/);
    expect(csp).not.toMatch(/media-src[^;]* https:(?: |;|$)/);
  });
});

describe('withSecurityHeaders', () => {
  it('adds the headers and keeps status, body and existing headers', async () => {
    const res = withSecurityHeaders(
      new Response('page', { status: 404, headers: { 'Content-Type': 'text/html' } }),
      { 'X-Content-Type-Options': 'nosniff' },
    );

    expect([res.status, await res.text(), res.headers.get('Content-Type'), res.headers.get('X-Content-Type-Options')])
      .toEqual([404, 'page', 'text/html', 'nosniff']);
  });

  it('works on a redirect, whose headers are immutable', () => {
    const res = withSecurityHeaders(Response.redirect('https://f1.example/drivers', 301), { 'X-Frame-Options': 'DENY' });

    expect([res.status, res.headers.get('Location'), res.headers.get('X-Frame-Options')])
      .toEqual([301, 'https://f1.example/drivers', 'DENY']);
  });
});
