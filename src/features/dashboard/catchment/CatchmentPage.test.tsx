import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import type { CatchmentArea } from './catchmentApi';

const fetchCatchment = vi.hoisted(() => vi.fn());
vi.mock('./catchmentApi', () => ({ fetchCatchment }));
// Mapbox needs WebGL; the map itself is replaced by a list of what it would draw.
vi.mock('./CatchmentMapView', () => ({
  CatchmentMapView: ({ areas, radiusKm, onSelect }: { areas: { key: string; name: string; inside: boolean }[]; radiusKm: number; onSelect: (k: string) => void }) => (
    <ul aria-label="map" data-radius={radiusKm}>
      {areas.map(a => <li key={a.key}><button type="button" onClick={() => onSelect(a.key)}>{a.name}{a.inside ? ' (inside)' : ''}</button></li>)}
    </ul>
  ),
}));
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

import { CatchmentPage } from './CatchmentPage';

const counts = (p: number[], prev: number[] = [0, 0, 0, 0]) => ({ patients: p, visits: p.map(v => v * 2), admissions: [0, 0, 0, 0], prevPatients: prev, prevVisits: [0, 0, 0, 0], prevAdmissions: [0, 0, 0, 0] });
const block = (key: string, name: string, km: number, p: number[], prev?: number[]): CatchmentArea => ({
  key, name, blockKey: key, block: name, district: 'Purnia', state: 'Bihar', pincode: null, latitude: 25.8, longitude: 87.5, distanceKm: km, placedBy: 'pincode', counts: counts(p, prev),
});

const payload = (over: Record<string, unknown> = {}) => ({
  success: true, message: 'ok',
  data: {
    from: '2026-09-24T00:00:00', to: '2026-12-22T00:00:00', hospitalName: 'GLISAN Hospital', hospitalLatitude: 25.78, hospitalLongitude: 87.48,
    bandEdgesKm: [10, 25, 50, 100, 160],
    blocks: [block('b|kasba', 'Kasba', 18, [300, 320, 0, 0], [250, 290, 0, 0]), block('b|kish', 'Kishanganj', 70, [200, 150, 0, 0]), block('b|tiny', 'Baisi', 35, [2, 1, 0, 0])],
    places: [{ ...block('b|kasba|854330', 'Kasba bazar (854330)', 17, [100, 110, 0, 0]), blockKey: 'b|kasba', pincode: '854330' }],
    unplaced: counts([20, 10, 0, 5]),
    seriesUnit: 'week',
    series: [{ start: '2026-12-14T00:00:00', bands: [10, 20, 30, 5, 1, 0, 2], sexes: [30, 36, 0, 2] }],
    ...over,
  },
});

describe('CatchmentPage', () => {
  beforeEach(() => fetchCatchment.mockReset());

  it('shows what is inside the circle, adds up to the whole, and follows the slider', async () => {
    fetchCatchment.mockResolvedValue(payload());
    render(<CatchmentPage hospitalId="h1" />);

    expect(await screen.findByRole('heading', { name: 'Inside 50 km' })).toBeInTheDocument();
    expect(fetchCatchment.mock.calls[0][0]).toBe('h1');
    const map = screen.getByRole('list', { name: 'map' });
    expect(within(map).getByText('Kasba (inside)')).toBeInTheDocument();
    expect(within(map).getByText('Kishanganj')).toBeInTheDocument();
    // Kasba 620 + Baisi 3 inside; Kishanganj 350 outside; 35 not placed.
    expect(screen.getByText('623')).toBeInTheDocument();
    expect(screen.getByText('▲ 15.4% on the 90 days before')).toBeInTheDocument();
    expect(screen.getByText('1,008')).toBeInTheDocument();
    // Small counts are never shown exactly.
    expect(screen.getAllByText('fewer than 5').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Distance from the hospital'), { target: { value: '100' } });
    expect(await screen.findByRole('heading', { name: 'Inside 100 km' })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'map' })).getByText('Kishanganj (inside)')).toBeInTheDocument();
    expect(fetchCatchment).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Miles' }));
    expect(screen.getByRole('heading', { name: 'Inside 60 mi' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '100 mi' }));
    expect(screen.getByText('100 mi (161 km)')).toBeInTheDocument();
    expect(screen.getByLabelText('Distance from the hospital')).toHaveAttribute('max', '100');
  });

  it('opens a block to its towns and pincodes and comes back', async () => {
    fetchCatchment.mockResolvedValue(payload());
    render(<CatchmentPage hospitalId="h1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Kasba' }));
    expect(await screen.findByRole('heading', { name: 'Towns and pincodes in Kasba' })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'map' })).getByText(/Kasba bazar/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to all blocks' }));
    expect(await screen.findByRole('heading', { name: 'Inside 50 km' })).toBeInTheDocument();
  });

  it('asks for the hospital location when none is saved, and reloads for a new period', async () => {
    fetchCatchment.mockResolvedValue(payload({ hospitalLatitude: null, hospitalLongitude: null, blocks: [] }));
    render(<CatchmentPage hospitalId="h1" />);
    expect(await screen.findByText(/Settings › Hospital Info/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Period'), { target: { value: '365' } });
    await waitFor(() => expect(fetchCatchment).toHaveBeenCalledTimes(2));
  });
});
