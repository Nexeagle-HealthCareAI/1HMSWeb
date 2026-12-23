import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const fetchGrowthCurve = vi.hoisted(() => vi.fn());
vi.mock('../services/growthCurveApi', () => ({ fetchGrowthCurve }));

import { GrowthCurveCard } from './GrowthCurveCard';
import { formatValue, longLabel, shortLabel } from '../services/growthCurveFormat';

// The chart sizes itself to its box; jsdom has none.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const point = (start: string, end: string, p: Partial<Record<string, unknown>>) => ({
  start, end, actual: null, forecast: null, low: null, high: null, earlierForecast: null, isCurrent: false, soFar: null, ...p,
});

const curve = (over: Record<string, unknown> = {}) => ({
  success: true, message: 'ok',
  data: {
    measure: 'visits', period: 'month', unit: 'count', today: '2026-12-22T00:00:00', hasForecast: true,
    points: [
      point('2026-10-01T00:00:00', '2026-10-31T00:00:00', { actual: 900, earlierForecast: 880 }),
      point('2026-11-01T00:00:00', '2026-11-30T00:00:00', { actual: 1000, earlierForecast: 960 }),
      point('2026-12-01T00:00:00', '2026-12-31T00:00:00', { forecast: 1050, low: 990, high: 1110, isCurrent: true, soFar: 700 }),
      point('2027-01-01T00:00:00', '2027-01-31T00:00:00', { forecast: 1080, low: 980, high: 1190 }),
    ],
    lastCompleteValue: 1000, previousCompleteValue: 900, lastChangePercent: 11.1, recentChangePercent: 6.2, recentPeriods: 3,
    averageErrorPercent: 4.5, backtestCount: 2, trendPercent: 2,
    busiestWeekday: 'Monday', busiestWeekdayPercent: 35, quietestWeekday: 'Sunday', quietestWeekdayPercent: -50,
    highestMonth: 9, highestMonthPercent: 12, lowestMonth: 4, lowestMonthPercent: -9, completePeriods: 12,
    ...over,
  },
});

describe('GrowthCurveCard', () => {
  beforeEach(() => fetchGrowthCurve.mockReset());

  it('shows the headline figures, the explanation and the coming periods, and reloads on a new grouping or measure', async () => {
    fetchGrowthCurve.mockResolvedValue(curve());
    render(<GrowthCurveCard hospitalId="h1" />);

    expect(await screen.findByText('Last month')).toBeInTheDocument();
    expect(fetchGrowthCurve).toHaveBeenCalledWith('h1', 'visits', 'month');
    expect(screen.getByText('▲ 11.1% on the month before')).toBeInTheDocument();
    expect(screen.getByText('This month (expected)')).toBeInTheDocument();
    expect(screen.getByText('So far 700 · likely 990 to 1,110')).toBeInTheDocument();
    expect(screen.getByText('96%')).toBeInTheDocument();
    expect(screen.getByText(/OPD visits changed by \+6.2% over the last 3 months/)).toBeInTheDocument();
    expect(screen.getByText(/September has run highest/)).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: /January 2027/ })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: /December 2026.*so far 700/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Week' }));
    await waitFor(() => expect(fetchGrowthCurve).toHaveBeenLastCalledWith('h1', 'visits', 'week'));
    fireEvent.click(screen.getByRole('button', { name: 'Revenue' }));
    await waitFor(() => expect(fetchGrowthCurve).toHaveBeenLastCalledWith('h1', 'revenue', 'week'));
    expect(screen.getByRole('button', { name: 'Revenue' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('says plainly when there is not enough history to forecast', async () => {
    fetchGrowthCurve.mockResolvedValue(curve({
      hasForecast: false, averageErrorPercent: null, backtestCount: 0, lastChangePercent: null,
      points: [point('2026-12-01T00:00:00', '2026-12-31T00:00:00', { isCurrent: true, soFar: 40 })],
    }));
    render(<GrowthCurveCard hospitalId="h1" />);
    expect(await screen.findByText(/not enough history to forecast yet/)).toBeInTheDocument();
    expect(screen.getByText('This month (so far)')).toBeInTheDocument();
    expect(screen.getByText('Not yet')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows the error with a way to try again', async () => {
    fetchGrowthCurve.mockResolvedValue({ success: false, message: 'Could not build the growth curve: boom', data: null });
    render(<GrowthCurveCard hospitalId="h1" />);
    expect(await screen.findByText(/Could not build the growth curve/)).toBeInTheDocument();
  });

  it('formats rupees in lakh and crore and reads dates as calendar days', () => {
    expect(formatValue('rupees', 18_40_000)).toBe('₹18.4 L');
    expect(formatValue('rupees', 2_35_00_000)).toBe('₹2.35 Cr');
    expect(formatValue('rupees', 4500)).toBe('₹4,500');
    expect(formatValue('count', 12345)).toBe('12,345');
    expect(shortLabel('month', '2027-01-01T00:00:00')).toBe("Jan '27");
    expect(longLabel('week', '2026-12-21T00:00:00')).toBe('Week of 21 Dec 2026');
    expect(longLabel('day', '2026-12-22T00:00:00')).toBe('Tue 22 Dec 2026');
  });
});
