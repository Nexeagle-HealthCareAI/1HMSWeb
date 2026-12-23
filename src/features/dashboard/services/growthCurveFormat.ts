import type { GrowthCurveData, GrowthPeriod } from './growthCurveApi';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const LAST: Record<GrowthPeriod, string> = { day: 'Yesterday', week: 'Last week', month: 'Last month', year: 'Last year' };
export const THIS: Record<GrowthPeriod, string> = { day: 'Today', week: 'This week', month: 'This month', year: 'This year' };

/** Dates come as "2026-12-21T00:00:00": read the calendar day, never shift it by time zone. */
const day = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const shortLabel = (period: GrowthPeriod, iso: string) => {
  const d = day(iso);
  if (period === 'year') return String(d.getFullYear());
  if (period === 'month') return `${MONTHS[d.getMonth()]} '${String(d.getFullYear()).slice(2)}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const longLabel = (period: GrowthPeriod, iso: string) => {
  const d = day(iso);
  if (period === 'year') return String(d.getFullYear());
  if (period === 'month') return `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
  if (period === 'week') return `Week of ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const formatValue = (unit: GrowthCurveData['unit'], v: number | null | undefined) => {
  if (v == null) return '–';
  if (unit !== 'rupees') return Math.round(v).toLocaleString('en-IN');
  const a = Math.abs(v);
  if (a >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `₹${(v / 1e5).toFixed(1)} L`;
  return `₹${Math.round(v).toLocaleString('en-IN')}`;
};
