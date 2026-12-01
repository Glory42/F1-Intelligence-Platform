import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { onApiFailure } from '@/lib/apiFailure';

const DRIVERS = [{ id: 1, fullName: 'Max Verstappen' }];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('API client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    onApiFailure(() => undefined);
  });

  it('shares one request between concurrent reads of the same URL', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ data: DRIVERS, error: null }));
    vi.stubGlobal('fetch', fetchMock);

    const [first, second] = await Promise.all([api.getDrivers(2025), api.getDrivers(2025)]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first).toEqual(DRIVERS);
    expect(second).toEqual(DRIVERS);
  });

  it('asks again for a different URL and for a later render', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ data: DRIVERS, error: null }));
    vi.stubGlobal('fetch', fetchMock);

    await Promise.all([api.getDrivers(2025), api.getDrivers(2024)]);
    await api.getDrivers(2025);

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('aborts a call that outruns the timeout and marks the render degraded', async () => {
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
    const failed = vi.fn();
    onApiFailure(failed);
    const fetchMock = vi.fn(() => Promise.reject(new DOMException('timed out', 'TimeoutError')));
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.getDrivers(2025)).rejects.toThrow('timed out');

    expect(timeout).toHaveBeenCalledWith(5000);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/drivers?year=2025'),
      expect.objectContaining({ signal: controller.signal }),
    );
    expect(failed).toHaveBeenCalled();
  });
});
