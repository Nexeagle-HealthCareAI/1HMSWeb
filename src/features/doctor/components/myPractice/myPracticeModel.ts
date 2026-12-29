import { addDays, addMonths, differenceInCalendarDays, format, startOfDay, startOfMonth, endOfMonth, subMonths } from 'date-fns';

// Pure rules for My practice (D72). No React, no network, so they can be tested.

export type PeriodKey = 'tm' | 'lm' | '3m' | '12m';
export type Granularity = 'weekly' | 'monthly';

/** Who the numbers are about. -1 means "all" for that dimension. */
export interface Selection {
  region: number;
  gender: number;
  age: number;
}
export const NO_SELECTION: Selection = { region: -1, gender: -1, age: -1 };

/** What one day holds. `share*` are fractions of that day's patients treated (each list sums to about 1). */
export interface DayData {
  treated: number;
  newCount: number;
  noShow: number;
  cancelled: number;
  shareRegion?: number[];
  shareGender?: number[];
  shareAge?: number[];
}
export type DayProvider = (day: Date) => DayData;

export interface Totals {
  treated: number;
  newCount: number;
  returning: number;
  noShow: number;
  cancelled: number;
  /** booked = seen + no show + cancelled (D66). At least 1 so percentages never divide by zero. */
  booked: number;
}

export interface Bucket {
  label: string;
  days: Date[];
}

export const PERIODS: Array<{ key: PeriodKey; fallback: string }> = [
  { key: 'tm', fallback: 'This month' },
  { key: 'lm', fallback: 'Last month' },
  { key: '3m', fallback: 'Last 3 months' },
  { key: '12m', fallback: 'Last 12 months' },
];
export const DEFAULT_PERIOD: PeriodKey = '3m';

export function periodRange(pre: PeriodKey, today: Date): [Date, Date] {
  const t = startOfDay(today);
  if (pre === 'tm') return [startOfMonth(t), t];
  if (pre === 'lm') {
    const l = subMonths(t, 1);
    return [startOfMonth(l), endOfMonth(l)];
  }
  if (pre === '12m') return [startOfMonth(subMonths(t, 11)), t];
  return [startOfMonth(subMonths(t, 2)), t];
}

/** The period before: last month for This month and Last month, else the same number of months before. */
export function previousRange(pre: PeriodKey, today: Date): [Date, Date] {
  const [f, e] = periodRange(pre, today);
  if (pre === 'tm') return [addMonths(f, -1), addMonths(e, -1)];
  if (pre === 'lm') {
    const l = subMonths(f, 1);
    return [startOfMonth(l), endOfMonth(l)];
  }
  const k = pre === '12m' ? 12 : 3;
  return [addMonths(f, -k), addMonths(e, -k)];
}

export function rangeDays(from: Date, to: Date): Date[] {
  const out: Date[] = [];
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** D72: weekly for month and 3-month views, monthly for 12 months. */
export function granularityFor(from: Date, to: Date): Granularity {
  return differenceInCalendarDays(to, from) + 1 <= 200 ? 'weekly' : 'monthly';
}

export function buildBuckets(from: Date, to: Date, g: Granularity): Bucket[] {
  const out: Bucket[] = [];
  if (g === 'weekly') {
    let a = addDays(startOfDay(from), -((startOfDay(from).getDay() + 6) % 7)); // Monday
    while (a <= to) {
      const days: Date[] = [];
      for (let k = 0; k < 7; k++) {
        const b = addDays(a, k);
        if (b >= from && b <= to) days.push(b);
      }
      out.push({ label: format(a, 'd MMM'), days });
      a = addDays(a, 7);
    }
  } else {
    let a = startOfMonth(from);
    while (a <= to) {
      const days = rangeDays(a, endOfMonth(a)).filter((b) => b >= from && b <= to);
      out.push({ label: format(a, 'MMM') + (a.getMonth() === 0 || !out.length ? ' ' + format(a, 'yy') : ''), days });
      a = addMonths(a, 1);
    }
  }
  return out;
}

const fraction = (share: number[] | undefined, i: number) => (i < 0 ? 1 : (share?.[i] ?? 0));

/** Patients treated on one day for the given region, gender and age (each -1 = all). */
export function cellTreated(d: DayData, region: number, gender: number, age: number): number {
  return d.treated * fraction(d.shareRegion, region) * fraction(d.shareGender, gender) * fraction(d.shareAge, age);
}

export function totalsFor(days: Date[], provider: DayProvider, sel: Selection): Totals {
  let T = 0;
  let N = 0;
  let NS = 0;
  let CN = 0;
  for (const day of days) {
    const d = provider(day);
    const c = cellTreated(d, sel.region, sel.gender, sel.age);
    const fr = d.treated ? c / d.treated : 0;
    T += c;
    N += c * (d.treated ? d.newCount / d.treated : 0);
    // no show and cancelled follow the same filter share as the treated patients of that day
    NS += d.noShow * fr;
    CN += d.cancelled * fr;
  }
  const treated = Math.round(T);
  const newCount = Math.min(Math.round(N), treated);
  const noShow = Math.round(NS);
  const cancelled = Math.round(CN);
  return { treated, newCount, returning: treated - newCount, noShow, cancelled, booked: Math.max(1, treated + noShow + cancelled) };
}

export function countFor(days: Date[], provider: DayProvider, sel: Selection): number {
  return Math.round(days.reduce((s, day) => s + cellTreated(provider(day), sel.region, sel.gender, sel.age), 0));
}

export function trendSeries(buckets: Bucket[], provider: DayProvider, sel: Selection): number[] {
  return buckets.map((b) => Math.round(b.days.reduce((s, day) => s + cellTreated(provider(day), sel.region, sel.gender, sel.age), 0)));
}

/** Percent change, one decimal. Previous 0 gives 0 (no made-up infinity). */
export function pctChange(now: number, before: number): number {
  return before ? Math.round(((now - before) * 1000) / before) / 10 : 0;
}

export const rate = (part: number, t: Totals) => (part * 100) / t.booked;

/** Percentage points change of a rate, one decimal. */
export function ptsChange(now: number, before: number): number {
  return Math.round((now - before) * 10) / 10;
}

// ---- Stat cards (spec 3.2, 3.3) ----

export type MetricKey = 'treated' | 'new' | 'returning' | 'noShow' | 'cancelled';

export const metricValue = (t: Totals, m: MetricKey): number =>
  m === 'treated' ? t.treated : m === 'new' ? t.newCount : m === 'returning' ? t.returning : m === 'noShow' ? t.noShow : t.cancelled;

/** Counts per bucket for the chosen card. No show and Cancelled plot counts, the card shows the rate. */
export function metricSeries(buckets: Bucket[], provider: DayProvider, sel: Selection, m: MetricKey): number[] {
  return buckets.map((b) => metricValue(totalsFor(b.days, provider, sel), m));
}

/** Real bookings (treated + no show + cancelled). `Totals.booked` is clamped to 1, this one is not. */
export const bookings = (t: Totals): number => t.treated + t.noShow + t.cancelled;

export interface Change {
  text: string;
  /** Colour means good or bad, not up or down. */
  tone: 'good' | 'bad' | 'flat';
}

/**
 * Change against the previous period. Counts: percent, rates: points. One decimal at most.
 * Returns null when there is nothing honest to show (previous count 0, or a rate without bookings).
 */
export function changeFor(now: number, before: number, opts: { points?: boolean; upIsGood: boolean }): Change | null {
  if (!opts.points && before === 0) return null;
  const v = opts.points ? Math.round((now - before) * 10) / 10 : Math.round(((now - before) * 1000) / before) / 10;
  const unit = opts.points ? ' pt' : '%';
  if (v === 0) return { text: `0${unit}`, tone: 'flat' };
  const sign = v > 0 ? '+' : '\u2212';
  return { text: `${sign}${Math.abs(v)}${unit}`, tone: v > 0 === opts.upIsGood ? 'good' : 'bad' };
}
