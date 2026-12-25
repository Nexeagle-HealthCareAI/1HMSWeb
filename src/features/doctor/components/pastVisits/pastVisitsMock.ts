import { addDays, format, startOfDay, subDays } from 'date-fns';
import { PAST_MAX_DAYS_BACK, type PastOutcome, type PastVisitRow } from './pastVisitsTypes';

// Browser-only fake data for Past visits (USE_DOCBOARD_MOCK). Deterministic, so the same day
// always shows the same patients. 150 to 299 visits a day, an empty day now and then.

const FIRST = ['Aarav', 'Priya', 'Rohit', 'Neha', 'Farhan', 'Kavita', 'Manoj', 'Sunita', 'Imran', 'Anjali', 'Vikram', 'Meena', 'Sanjay', 'Pooja', 'Arjun', 'Rekha'];
const LAST = ['Sharma', 'Singh', 'Ali', 'Rao', 'Das', 'Kumar', 'Nair', 'Joshi', 'Verma', 'Iyer', 'Gupta', 'Khan', 'Menon', 'Patel', 'Mehta', 'Sinha'];

const hashDay = (d: Date) => ((d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate()) * 2246822519) >>> 0;

const dayCache = new Map<string, PastVisitRow[]>();

function buildDay(d: Date): PastVisitRow[] {
  const iso = format(d, 'yyyy-MM-dd');
  const cached = dayCache.get(iso);
  if (cached) return cached;

  const h0 = hashDay(d);
  // about 1 day in 12 has no visits at all, so the empty state can be seen
  if ((h0 >>> 3) % 12 === 0) {
    dayCache.set(iso, []);
    return [];
  }
  const total = 150 + ((h0 >>> 7) % 150);
  const noShow = Math.max(1, Math.round(total * (0.04 + ((h0 >>> 5) % 9) / 100)));
  const cancelled = Math.max(1, Math.round(total * (0.03 + ((h0 >>> 11) % 5) / 100)));
  const base = ((d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate()) * 2654435761) >>> 0;

  const rows: Array<PastVisitRow & { order: number }> = [];
  for (let k = 0; k < total; k++) {
    const h = (base + (k + 1) * 40503 * 7) >>> 0;
    const outcome: PastOutcome = k < total - noShow - cancelled ? 'Completed' : k < total - cancelled ? 'No show' : 'Cancelled';
    const followUp = (h >>> 13) % 100 >= 40;
    const hasAge = (h >>> 15) % 25 !== 0; // about 1 in 25 has no age, to see the gender-only line
    rows.push({
      key: `mock-${iso}-${k}`,
      iso,
      outcome,
      isMock: true,
      mockAdmissionAdvised: (h >>> 17) % 15 === 0,
      mockLabReady: outcome === 'Completed' && (h >>> 19) % 12 === 0,
      order: h,
      apt: {
        appointmentId: `mock-appt-${iso}-${k}`,
        patientId: `PTID${6900000 + ((h >>> 3) % 90000)}`,
        patientFullName: `${FIRST[(h >>> 5) % 16]} ${LAST[(h >>> 11) % 16]}`,
        doctorName: '',
        startAt: '',
        endAt: '',
        finalStatusCode: outcome === 'Completed' ? 'COMPLETED' : outcome === 'Cancelled' ? 'CANCELLED' : 'VITALS_REQUIRED',
        appointmentType: followUp ? ((h >>> 21) % 2 ? 'Follow-up' : 'Old/Fee') : null,
        phone: `${6 + ((h >>> 2) % 4)}${String(((h >>> 4) * 7919) % 1000000000).padStart(9, '0')}`,
        ageYears: hasAge ? 6 + ((h >>> 7) % 78) : undefined,
        sex: (h >>> 9) % 2 ? 'Male' : 'Female',
      },
    });
  }
  rows.sort((a, b) => a.order - b.order);

  const out = rows.map(({ order: _order, ...r }, ix): PastVisitRow => {
    const minutes = 540 + Math.floor((ix * 720) / rows.length); // 09:00 to 21:00
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    const at = `${iso}T${hh}:${mm}:00`;
    return { ...r, apt: { ...r.apt, startAt: at, endAt: at } };
  });
  dayCache.set(iso, out);
  return out;
}

/** Mock rows for yyyy-MM-dd from..to (inclusive), only days inside the last 90 days. */
export function mockVisitsForRange(fromIso: string, toIso: string): PastVisitRow[] {
  const out: PastVisitRow[] = [];
  const today = startOfDay(new Date());
  const earliest = subDays(today, PAST_MAX_DAYS_BACK);
  for (let d = startOfDay(new Date(`${fromIso}T00:00:00`)); format(d, 'yyyy-MM-dd') <= toIso; d = addDays(d, 1)) {
    if (d >= today || d < earliest) continue;
    out.push(...buildDay(d));
  }
  return out;
}
