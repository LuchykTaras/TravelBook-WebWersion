import { AppState, EMPTY_STATE } from "./types";

const STORAGE_KEY = "travelbook:web:v1";

export function loadState(): AppState {
  if (typeof window === "undefined") return EMPTY_STATE;

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return structuredClone(EMPTY_STATE);

  try {
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      cities: Array.isArray(parsed.cities) ? parsed.cities : [],
      traditions: Array.isArray(parsed.traditions) ? parsed.traditions : [],
      routes: Array.isArray(parsed.routes) ? parsed.routes : [],
      budget: parsed.budget && Array.isArray(parsed.budget.expenses)
        ? parsed.budget as AppState["budget"]
        : { totalAmount: 0, expenses: [] },
    };
  } catch {
    return structuredClone(EMPTY_STATE);
  }
}

export function saveState(state: AppState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function replaceState(state: AppState) {
  saveState(state);
}
