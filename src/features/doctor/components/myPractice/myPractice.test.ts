import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';
import {
  bookings, buildBuckets, changeFor, countFor, granularityFor, NO_SELECTION, pctChange, periodRange, previousRange, ptsChange, rangeDays,
  totalsFor, trendSeries,
} from './myPracticeModel';
import { mockDay, mockProvider } from './myPracticeMock';
import { mockVisitsForRange } from '../pastVisits/pastVisitsMock';

const TODAY = new Date(2026, 11, 21); // 21 Dec 2026
const iso = (d: Date) => format(d, 'yyyy-MM-dd');

describe('periods', () => {
  it('this month and last month', () => {
    const [f, e] = periodRange('tm', TODAY);
    expect([iso(f), iso(e)]).toEqual(['2026-12-01', '2026-12-21']);
    const [lf, le] = periodRange('lm', TODAY);
    expect([iso(lf), iso(le)]).toEqual(['2026-11-01', '2026-11-30']);
  });
  it('3 and 12 months end today', () => {
    expect(iso(periodRange('3m', TODAY)[0])).toBe('2026-10-01');
    expect(iso(periodRange('12m', TODAY)[0])).toBe('2026-01-01');
  });
  it('previous period', () => {
    const [f, e] = previousRange('tm', TODAY);
    expect([iso(f), iso(e)]).toEqual(['2026-11-01', '2026-11-21']);
    const [lf, le] = previousRange('lm', TODAY);
    expect([iso(lf), iso(le)]).toEqual(['2026-10-01', '2026-10-31']);
    expect(iso(previousRange('3m', TODAY)[0])).toBe('2026-07-01');
    expect(iso(previousRange('12m', TODAY)[0])).toBe('2025-01-01');
  });
  it('weekly for month and 3 months, monthly for 12 months', () => {
    expect(granularityFor(...periodRange('tm', TODAY))).toBe('weekly');
    expect(granularityFor(...periodRange('3m', TODAY))).toBe('weekly');
    expect(granularityFor(...periodRange('12m', TODAY))).toBe('monthly');
  });
  it('buckets cover every day once', () => {
    const [f, e] = periodRange('3m', TODAY);
    const b = buildBuckets(f, e, 'weekly');
    expect(b.reduce((n, x) => n + x.days.length, 0)).toBe(rangeDays(f, e).length);
    const m = buildBuckets(...periodRange('12m', TODAY), 'monthly');
    expect(m).toHaveLength(12);
  });
});

describe('changes', () => {
  it('percent and points', () => {
    expect(pctChange(110, 100)).toBe(10);
    expect(pctChange(5, 0)).toBe(0);
    expect(ptsChange(6.25, 5)).toBe(1.3);
  });
});

describe('sample data', () => {
  const days = rangeDays(...periodRange('3m', new Date()));
  it('filters never exceed the total and one chip splits the total', () => {
    const all = countFor(days, mockProvider, NO_SELECTION);
    const byGender = [0, 1, 2].map((g) => countFor(days, mockProvider, { ...NO_SELECTION, gender: g }));
    expect(Math.abs(byGender.reduce((a, b) => a + b, 0) - all)).toBeLessThanOrEqual(3);
    expect(byGender.every((n) => n <= all)).toBe(true);
  });
  it('trend adds up to patients treated', () => {
    const [f, e] = periodRange('3m', new Date());
    const t = trendSeries(buildBuckets(f, e, 'weekly'), mockProvider, NO_SELECTION).reduce((a, b) => a + b, 0);
    expect(Math.abs(t - totalsFor(rangeDays(f, e), mockProvider, NO_SELECTION).treated)).toBeLessThanOrEqual(buildBuckets(f, e, 'weekly').length);
  });
  it('Seen on Past visits equals Patients treated for the same days', () => {
    const yesterday = new Date();
    yesterday.setHours(0, 0, 0, 0);
    yesterday.setDate(yesterday.getDate() - 3);
    const rows = mockVisitsForRange(iso(yesterday), iso(yesterday));
    const seen = rows.filter((r) => r.outcome === 'Completed').length;
    const d = mockDay(yesterday);
    expect(d.treated).toBe(seen);
    expect(d.noShow).toBe(rows.filter((r) => r.outcome === 'No show').length);
    expect(d.cancelled).toBe(rows.filter((r) => r.outcome === 'Cancelled').length);
  });
});

describe('change figures (spec 3.3)', () => {
  it('counts show percent with the right sign and colour', () => {
    expect(changeFor(112.5, 100, { upIsGood: true })).toEqual({ text: '+12.5%', tone: 'good' });
    expect(changeFor(92.2, 100, { upIsGood: true })).toEqual({ text: '\u22127.8%', tone: 'bad' });
  });
  it('colour means good or bad: a falling rate is good, a falling count is bad', () => {
    expect(changeFor(6.5, 10, { points: true, upIsGood: false })).toEqual({ text: '\u22123.5 pt', tone: 'good' });
    expect(changeFor(0.5, 0, { points: true, upIsGood: false })).toEqual({ text: '+0.5 pt', tone: 'bad' });
  });
  it('no change is grey', () => {
    expect(changeFor(10, 10, { upIsGood: true })).toEqual({ text: '0%', tone: 'flat' });
    expect(changeFor(4, 4, { points: true, upIsGood: false })).toEqual({ text: '0 pt', tone: 'flat' });
  });
  it('previous count 0 gives no figure', () => {
    expect(changeFor(5, 0, { upIsGood: true })).toBeNull();
  });
  it('bookings are treated + no show + cancelled and can be 0', () => {
    expect(bookings({ treated: 5, newCount: 2, returning: 3, noShow: 1, cancelled: 2, booked: 8 })).toBe(8);
    expect(bookings({ treated: 0, newCount: 0, returning: 0, noShow: 0, cancelled: 0, booked: 1 })).toBe(0);
  });
});
