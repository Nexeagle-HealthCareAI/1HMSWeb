// Browser-only parts of "My saved items" (D43, D45, D46), used only when USE_DOCBOARD_MOCK is on.
// The server has no pin flag, no hospital/mine source and no Advice list yet:
// see docs/docboard/backend-needs.md 6.2. Nothing here is sent to the server.

export type SavedCategory = 'complaint' | 'dx' | 'advice';

export interface SavedItem {
  /** personalId from the server for real rows; a local id for mock rows. */
  id: string;
  name: string;
  usage: number;
  source: 'me' | 'hosp';
  pin: boolean;
}

export const PINS_KEY = 'docboard.pins.v1';
export const ADVICE_KEY = 'docboard.adviceItems.v1';

/** Sample hospital terms (set by admin in the real product). Read-only for the doctor. */
export const MOCK_HOSPITAL_ITEMS: Record<SavedCategory, string[]> = {
  complaint: ['Fever', 'Cough', 'Headache', 'Body ache'],
  dx: ['Viral fever', 'Hypertension', 'Type 2 diabetes'],
  advice: ['Plenty of fluids and rest', 'Low-salt diet'],
};

export const pinKey = (cat: SavedCategory, name: string) => `${cat}:${name.trim().toLowerCase()}`;

export function loadPins(): Record<string, true> {
  try {
    const raw = localStorage.getItem(PINS_KEY);
    const o = raw ? JSON.parse(raw) : {};
    return o && typeof o === 'object' ? o : {};
  } catch {
    return {};
  }
}

export function savePins(p: Record<string, true>) {
  try { localStorage.setItem(PINS_KEY, JSON.stringify(p)); } catch { /* keep working in memory */ }
}

export interface MockAdviceRow { id: string; name: string; usage: number }

export function loadAdvice(): MockAdviceRow[] {
  try {
    const raw = localStorage.getItem(ADVICE_KEY);
    const l = raw ? JSON.parse(raw) : [];
    return Array.isArray(l) ? l.filter((x) => x && x.id && x.name) : [];
  } catch {
    return [];
  }
}

export function saveAdvice(l: MockAdviceRow[]) {
  try { localStorage.setItem(ADVICE_KEY, JSON.stringify(l)); } catch { /* keep working in memory */ }
}
