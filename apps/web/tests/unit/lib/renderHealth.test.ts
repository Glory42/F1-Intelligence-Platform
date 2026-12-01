import { describe, expect, it } from 'vitest';
import { errorDetail, errorTitle, missingPageStatus, trackRenderHealth } from '@/lib/renderHealth';
import { isTransientApiStatus, reportApiFailure } from '@/lib/apiFailure';
import { deferToBackground } from '@/lib/backgroundWork';

describe('render health', () => {
  it('marks only the render whose API call failed', async () => {
    const [failed, clean] = await Promise.all([
      trackRenderHealth(async (health) => {
        await Promise.resolve();
        reportApiFailure();
        return health.degraded;
      }),
      trackRenderHealth(async (health) => {
        await Promise.resolve();
        return health.degraded;
      }),
    ]);

    expect(failed).toBe(true);
    expect(clean).toBe(false);
  });

  it('defers cache writes to the request that is rendering', async () => {
    const started: Promise<unknown>[] = [];

    await trackRenderHealth(async () => {
      deferToBackground(Promise.resolve('write'));
    }, (work) => { started.push(work); });

    expect(started).toHaveLength(1);
    await Promise.all(started);
  });

  it('answers 404 for a missing record the API reported as not found', async () => {
    const status = await trackRenderHealth(async () => missingPageStatus(false));

    expect(status).toBe(404);
  });

  it('answers 503 for a missing record when the API could not be reached', async () => {
    const status = await trackRenderHealth(async () => {
      reportApiFailure();
      return missingPageStatus(false);
    });

    expect(status).toBe(503);
  });

  it('answers 200 when the record is there', async () => {
    expect(await trackRenderHealth(async () => missingPageStatus(true))).toBe(200);
  });

  it('uses friendly unavailable copy for a degraded render, not a fake 404', async () => {
    const copy = await trackRenderHealth(async () => {
      reportApiFailure();
      return [errorTitle('Driver not found'), errorDetail('No driver with that id.')];
    });

    expect(copy).toEqual(['Temporarily unavailable', 'The data service is unavailable. Try again in a moment.']);
  });

  it('keeps the specific copy for a real missing record', async () => {
    const copy = await trackRenderHealth(async () => [
      errorTitle('Driver not found'),
      errorDetail('No driver with that id.'),
    ]);

    expect(copy).toEqual(['Driver not found', 'No driver with that id.']);
  });

  it.each([
    [500, true], [503, true], [429, true], [404, false], [400, false],
  ])('treats API status %i as transient: %s', (status, transient) => {
    expect(isTransientApiStatus(status)).toBe(transient);
  });
});
