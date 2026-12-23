import { subDays } from 'date-fns';
import type { DayData, DayProvider } from './myPracticeModel';

// Browser-only sample data for My practice (USE_DOCBOARD_MOCK). Nothing comes from the server.
// Day totals use the same rule as the Past visits mock, so Seen (Past visits) = Patients treated here.

export const MOCK_REGIONS = [
  ['Ranchi', 0.30], ['Jamshedpur', 0.14], ['Dhanbad', 0.11], ['Bokaro', 0.09], ['Hazaribagh', 0.08], ['Deoghar', 0.07],
  ['Giridih', 0.06], ['Ramgarh', 0.05], ['Dumka', 0.04], ['Chaibasa', 0.03], ['Gumla', 0.02], ['Lohardaga', 0.01],
] as const;
export const MOCK_GENDERS = [['Male', 0.48], ['Female', 0.50], ['Other', 0.02]] as const;
export const MOCK_AGES = [['0 to 12', 0.14], ['13 to 30', 0.30], ['31 to 50', 0.32], ['51 and above', 0.24]] as const;

const hashA = (d: Date) => ((d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate()) * 2246822519) >>> 0; // same as pastVisitsMock
const hashB = (d: Date) => ((d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate()) * 2654435761) >>> 0;

function split(kind: ReadonlyArray<readonly [string, number]>, total: number, base: number): number[] {
  const raw = kind.map((s, i) => s[1] * (0.8 + (((base + (i + 1) * 40503) >>> 0) % 100) / 250));
  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  return raw.map((r) => (total ? r / sum : 0));
}

const cache = new Map<string, DayData>();

export const mockDay: DayProvider = (day) => {
  const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const h0 = hashA(day);
  let out: DayData;
  if ((h0 >>> 3) % 12 === 0) {
    out = { treated: 0, newCount: 0, noShow: 0, cancelled: 0, shareRegion: [], shareGender: [], shareAge: [] };
  } else {
    // same formulas as buildDay in pastVisitsMock.ts
    const total = 150 + ((h0 >>> 7) % 150);
    const noShow = Math.max(1, Math.round(total * (0.04 + ((h0 >>> 5) % 9) / 100)));
    const cancelled = Math.max(1, Math.round(total * (0.03 + ((h0 >>> 11) % 5) / 100)));
    const treated = total - noShow - cancelled;
    const b = hashB(day);
    const newCount = Math.round(treated * (0.3 + ((b >>> 8) % 25) / 100));
    out = {
      treated, newCount, noShow, cancelled,
      shareRegion: split(MOCK_REGIONS, treated, b),
      shareGender: split(MOCK_GENDERS, treated, b + 7),
      shareAge: split(MOCK_AGES, treated, b + 13),
    };
  }
  cache.set(key, out);
  return out;
};

/** Sample data never covers today (the day is not over), like Past visits. */
export const mockProvider: DayProvider = (day) => {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return day >= subDays(t, 0) ? { treated: 0, newCount: 0, noShow: 0, cancelled: 0 } : mockDay(day);
};
