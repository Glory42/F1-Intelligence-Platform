import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('@/lib/api', () => ({
  api: {
    getHistoryDriverProfile: vi.fn(),
    getHistoryConstructorProfile: vi.fn(),
  },
}));

import { api } from '@/lib/api';
import { loadHistoryConstructorProfile, loadHistoryDriverProfile } from '@/features/history/loadHistoryProfile';
import type { HistoryConstructorProfile, HistoryDriverProfile } from '@/types';

const driver = { f1dbId: 'max-verstappen', name: 'Max Verstappen' } as HistoryDriverProfile;
const constructor = { f1dbId: 'red-bull', name: 'Red Bull' } as HistoryConstructorProfile;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('loadHistoryProfile', () => {
  test('returns the driver profile, or null without an id', async () => {
    vi.mocked(api.getHistoryDriverProfile).mockResolvedValue(driver);

    expect(await loadHistoryDriverProfile('max-verstappen')).toEqual(driver);
    expect(await loadHistoryDriverProfile(undefined)).toBeNull();
  });

  test('a missing or failed profile becomes null instead of throwing in the template', async () => {
    vi.mocked(api.getHistoryDriverProfile).mockRejectedValue(new Error('404'));
    vi.mocked(api.getHistoryConstructorProfile).mockRejectedValue(new Error('404'));

    expect(await loadHistoryDriverProfile('nobody')).toBeNull();
    expect(await loadHistoryConstructorProfile('nobody')).toBeNull();
  });

  test('returns the constructor profile', async () => {
    vi.mocked(api.getHistoryConstructorProfile).mockResolvedValue(constructor);

    expect(await loadHistoryConstructorProfile('red-bull')).toEqual(constructor);
  });
});
