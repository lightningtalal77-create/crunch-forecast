import { emptyState } from "../engine/demo";
import { AppStateSchema, type AppState } from "../engine/types";

const KEY = "crunch-forecast:v1";

/**
 * Everything stays in this browser. Saved data is validated on load, so a corrupted or
 * hand-edited save falls back to a fresh start instead of crashing the app.
 */
export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = AppStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : emptyState();
  } catch {
    return emptyState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or disabled (private mode): the app keeps working for this visit.
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
