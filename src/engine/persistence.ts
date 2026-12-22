import { PersistedState } from '../types/timetable';
import { createInitialState, STATE_VERSION } from './recoveryManager';

export const STORAGE_KEY = 'classrescue_state_v1';

export function loadPersistedState(): PersistedState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialState();
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();

    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      parsed.version !== STATE_VERSION ||
      !Array.isArray(parsed.originalTimetable) ||
      !Array.isArray(parsed.currentTimetable) ||
      !Array.isArray(parsed.activeDisruptions) ||
      !Array.isArray(parsed.recoveryHistory) ||
      !Array.isArray(parsed.notices)
    ) {
      return createInitialState();
    }

    return parsed as PersistedState;
  } catch {
    return createInitialState();
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / private browsing errors gracefully
  }
}

export function clearPersistedState(): PersistedState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage cleanup errors
  }
  return createInitialState();
}
