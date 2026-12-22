import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import type { CatchmentArea } from './catchmentApi';

const fetchCatchment = vi.hoisted(() => vi.fn());
const fetchCatchmentShapes = vi.hoisted(() => vi.fn());
vi.mock('./catchmentApi', () => ({ fetchCatchment, fetchCatchmentShapes }));
// Mapbox needs WebGL; the map itself is replaced by a list of what it would draw.
vi.mock('./CatchmentMapView', () => ({
  CatchmentMapView: ({ areas, radiusKm, onSelect, blocks }: {
    areas: { key: string; name: string; inside: boolean; shaped?: boolean }[]; radiusKm: number; onSelect: (k: string) => void;
    blocks?: { features: { properties: { key: string; step: number; inside: boolean } }[] } | null;
  }) => (
    <>
      <ul aria-label="map" data-radius={radiusKm}>
        {areas.map(a => <li key={a.key}><button type="button" onClick={() => onSelect(a.key)}>{a.name}{a.inside ? ' (inside)' : ''}{a.shaped ? ' (outline)' : ''}</button></li>)}
      </ul>
      {blocks && (
        <ul aria-label="outlines">
          {blocks.features.map(f => <li key={f.properties.key}><button type="button" onClick={() => onSelect(f.properties.key)}>{`${f.properties.key} step ${f.properties.step}${f.properties.inside ? ' inside' : ''}`}</button></li>)}
        </ul>
      )}
    </>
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
  beforeEach(() => { fetchCatchment.mockReset(); fetchCatchmentShapes.mockReset(); });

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

  it('shades official block outlines by count and counts a block inside once its edge is', async () => {
    const shaped = (key: string, name: string, km: number, nearest: number, p: number[]) => ({ ...block(key, name, km, p), blockCode: Number(key.slice(4)), nearestKm: nearest, hasShape: true });
    fetchCatchment.mockResolvedValue(payload({
      hasBlockShapes: true,
      blocks: [shaped('lgd:2001', 'Kasba', 18, 9, [300, 320, 0, 0]), shaped('lgd:2002', 'Kishanganj', 70, 48, [200, 150, 0, 0])],
      places: [],
    }));
    const square = (code: number, nearestKm: number) => ({
      type: 'Feature', properties: { code, name: `Block ${code}`, nearestKm },
      geometry: { type: 'Polygon', coordinates: [[[87, 25], [87.1, 25], [87.1, 25.1], [87, 25]]] },
    });
    fetchCatchmentShapes.mockResolvedValue({
      success: true, message: 'ok', attribution: 'Boundaries: Survey of India; blocks: Local Government Directory',
      shapes: { type: 'FeatureCollection', features: [square(2001, 9), square(2002, 48), square(2003, 30), square(2004, 120)] },
    });
    render(<CatchmentPage hospitalId="h1" />);

    const outlines = await screen.findByRole('list', { name: 'outlines' });
    expect(fetchCatchmentShapes).toHaveBeenCalledWith('h1');
    // Kishanganj's centre is 70 km away, but its edge is inside 50 km.
    expect(within(outlines).getByText('lgd:2001 step 4 inside')).toBeInTheDocument();
    expect(within(outlines).getByText('lgd:2002 step 2 inside')).toBeInTheDocument();
    expect(within(outlines).getByText('lgd:2003 step -1 inside')).toBeInTheDocument();
    expect(within(outlines).getByText('lgd:2004 step -1')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'map' })).getByText('Kishanganj (inside) (outline)')).toBeInTheDocument();
    expect(screen.getByText('970')).toBeInTheDocument();
    expect(screen.getByText(/Survey of India/)).toBeInTheDocument();
    expect(screen.getByText('Outside the circle', { selector: 'span' })).toBeInTheDocument();

    // A block with no patients opens nothing; a block with patients opens its towns.
    fireEvent.click(within(outlines).getByText('lgd:2003 step -1 inside'));
    expect(screen.getByRole('heading', { name: 'Inside 50 km' })).toBeInTheDocument();
    fireEvent.click(within(outlines).getByText('lgd:2001 step 4 inside'));
    expect(await screen.findByRole('heading', { name: 'Towns and pincodes in Kasba' })).toBeInTheDocument();
  });

  it('keeps bubbles when the server has no outlines', async () => {
    fetchCatchment.mockResolvedValue(payload());
    render(<CatchmentPage hospitalId="h1" />);
    await screen.findByRole('heading', { name: 'Inside 50 km' });
    expect(fetchCatchmentShapes).not.toHaveBeenCalled();
    expect(screen.queryByRole('list', { name: 'outlines' })).not.toBeInTheDocument();
  });
});
