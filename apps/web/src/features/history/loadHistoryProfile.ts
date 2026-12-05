import { api } from '@/lib/api';
import type { HistoryConstructorProfile, HistoryDriverProfile } from '@/types';

// The all-time pages share one failure shape: a missing or failed profile is a 404, not a thrown render.
export async function loadHistoryDriverProfile(f1dbId?: string): Promise<HistoryDriverProfile | null> {
  if (!f1dbId) return null;
  try {
    return await api.getHistoryDriverProfile(f1dbId);
  } catch {
    return null;
  }
}

export async function loadHistoryConstructorProfile(f1dbId?: string): Promise<HistoryConstructorProfile | null> {
  if (!f1dbId) return null;
  try {
    return await api.getHistoryConstructorProfile(f1dbId);
  } catch {
    return null;
  }
}
