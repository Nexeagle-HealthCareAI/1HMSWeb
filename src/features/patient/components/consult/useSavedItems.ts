import { useCallback, useEffect, useRef, useState } from 'react';
import { personalizedDataApi, type PersonalizedLookupType } from '@/features/prescription/services/personalizedDataApi';
import { USE_DOCBOARD_MOCK } from '@/features/doctor/config/docboardMock';
import {
  MOCK_HOSPITAL_ITEMS, loadAdvice, loadPins, pinKey, saveAdvice, savePins,
  type SavedCategory, type SavedItem,
} from './savedItemsMock';

// Only these two have a lookup type on the server today. Advice is browser-only (backend-needs 6.2).
const LOOKUP: Partial<Record<SavedCategory, PersonalizedLookupType>> = { complaint: 'CHIEF_COMPLAINT', dx: 'DIAGNOSIS' };

export const savedCategories = (mockOn: boolean): SavedCategory[] => (mockOn ? ['complaint', 'dx', 'advice'] : ['complaint', 'dx']);

export interface UseSavedItems {
  items: Record<SavedCategory, SavedItem[]>;
  loading: boolean;
  error: string;
  add: (cat: SavedCategory, name: string) => Promise<void>;
  rename: (cat: SavedCategory, item: SavedItem, name: string) => Promise<void>;
  remove: (cat: SavedCategory, item: SavedItem) => Promise<void>;
  togglePin: (cat: SavedCategory, item: SavedItem) => void;
}

const empty = (): Record<SavedCategory, SavedItem[]> => ({ complaint: [], dx: [], advice: [] });

/** My saved items: real personalized-data list/upsert/remove for complaints and diagnoses.
 *  Pin, hospital rows and the Advice list are browser-only and exist only with the mock flag on. */
export function useSavedItems(doctorId: string, hospitalId: string, enabled: boolean, mockOn: boolean = USE_DOCBOARD_MOCK): UseSavedItems {
  const [items, setItems] = useState<Record<SavedCategory, SavedItem[]>>(empty);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const pins = useRef<Record<string, true>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    pins.current = mockOn ? loadPins() : {};
    const next = empty();
    const withPin = (cat: SavedCategory, name: string) => !!pins.current[pinKey(cat, name)];
    try {
      for (const cat of ['complaint', 'dx'] as const) {
        const rows = await personalizedDataApi.list(doctorId, hospitalId, LOOKUP[cat]!);
        next[cat] = rows
          .filter((r) => (r.name || '').trim())
          .map((r) => ({ id: String(r.personalId ?? r.id ?? r.name), name: r.name!.trim(), usage: r.usageCount ?? 0, source: 'me' as const, pin: withPin(cat, r.name!) }));
      }
    } catch {
      setError('Could not load your saved items.');
    }
    if (mockOn) {
      next.advice = loadAdvice().map((r) => ({ id: r.id, name: r.name, usage: r.usage, source: 'me' as const, pin: withPin('advice', r.name) }));
      for (const cat of ['complaint', 'dx', 'advice'] as const) {
        const have = new Set(next[cat].map((i) => i.name.toLowerCase()));
        MOCK_HOSPITAL_ITEMS[cat].filter((n) => !have.has(n.toLowerCase())).forEach((n) =>
          next[cat].push({ id: `hosp:${cat}:${n}`, name: n, usage: 0, source: 'hosp', pin: withPin(cat, n) }));
      }
    }
    setItems(next);
    setLoading(false);
  }, [doctorId, hospitalId, mockOn]);

  useEffect(() => { if (enabled && doctorId && hospitalId) void load(); }, [enabled, doctorId, hospitalId, load]);

  const add = useCallback(async (cat: SavedCategory, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    if (cat === 'advice') {
      const rows = loadAdvice();
      if (!rows.some((r) => r.name.toLowerCase() === clean.toLowerCase())) saveAdvice([...rows, { id: `adv-${Date.now()}`, name: clean, usage: 0 }]);
    } else {
      await personalizedDataApi.upsert(doctorId, hospitalId, LOOKUP[cat]!, { personalId: null, name: clean, code: '', shortDesc: '', synonyms: '' }, 'saved-items');
    }
    await load();
  }, [doctorId, hospitalId, load]);

  const rename = useCallback(async (cat: SavedCategory, item: SavedItem, name: string) => {
    const clean = name.trim();
    if (!clean || clean === item.name || item.source === 'hosp') return;
    if (item.pin && mockOn) { const p = loadPins(); delete p[pinKey(cat, item.name)]; p[pinKey(cat, clean)] = true; savePins(p); }
    if (cat === 'advice') saveAdvice(loadAdvice().map((r) => (r.id === item.id ? { ...r, name: clean } : r)));
    else await personalizedDataApi.upsert(doctorId, hospitalId, LOOKUP[cat]!, { personalId: item.id, name: clean, code: '', shortDesc: '', synonyms: '' }, 'saved-items');
    await load();
  }, [doctorId, hospitalId, load, mockOn]);

  const remove = useCallback(async (cat: SavedCategory, item: SavedItem) => {
    if (item.source === 'hosp') return;
    if (cat === 'advice') saveAdvice(loadAdvice().filter((r) => r.id !== item.id));
    else await personalizedDataApi.remove(doctorId, hospitalId, item.id);
    if (mockOn) { const p = loadPins(); delete p[pinKey(cat, item.name)]; savePins(p); }
    await load();
  }, [doctorId, hospitalId, load, mockOn]);

  const togglePin = useCallback((cat: SavedCategory, item: SavedItem) => {
    if (!mockOn) return; // no pin flag on the server yet
    const p = loadPins();
    const k = pinKey(cat, item.name);
    if (p[k]) delete p[k]; else p[k] = true;
    savePins(p);
    pins.current = p;
    setItems((prev) => ({ ...prev, [cat]: prev[cat].map((i) => (i.id === item.id ? { ...i, pin: !i.pin } : i)) }));
  }, [mockOn]);

  return { items, loading, error, add, rename, remove, togglePin };
}
