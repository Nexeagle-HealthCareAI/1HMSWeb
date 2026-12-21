// Browser-only "reviewed" flag for the Lab reports window (S6a, D87, D90).
// The server has no reviewed flag yet; see docs/docboard/backend-needs.md section 5.
// Only used when USE_DOCBOARD_MOCK is on. Nothing is sent to the server.
const KEY = 'docboard.labReviewed.v1';

export const readReviewed = (): string[] => {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

export const markReviewed = (id: string): string[] => {
  const next = Array.from(new Set([...readReviewed(), id]));
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or blocked: keep working */ }
  return next;
};
