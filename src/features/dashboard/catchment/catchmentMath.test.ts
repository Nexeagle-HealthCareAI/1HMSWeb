import { describe, it, expect } from 'vitest';
import { changePercent, circleRing, countOf, distanceKm, emptyCounts, femalePer1000, formatDistance, shown, summarise, toDistricts } from './catchmentMath';
import type { CatchmentArea } from './catchmentApi';

const area = (key: string, km: number, patients: number[], prev: number[] = [0, 0, 0, 0], district = 'Purnia', lat = 25.8, lng = 87.5): CatchmentArea => ({
  key, name: key, blockKey: key, block: key, district, state: 'Bihar', pincode: null, latitude: lat, longitude: lng, distanceKm: km, placedBy: 'pincode',
  counts: { ...emptyCounts(), patients, visits: patients.map(v => v * 2), prevPatients: prev },
});

describe('catchment maths', () => {
  it('adds up inside, outside and not placed to the whole, for any distance', () => {
    const areas = [area('A', 4, [10, 12, 0, 1]), area('B', 40, [5, 3, 1, 0]), area('C', 120, [2, 2, 0, 0])];
    const unplaced = { ...emptyCounts(), patients: [3, 1, 0, 2] };
    for (const km of [0, 10, 50, 160]) {
      const s = summarise(areas, unplaced, km, 'patients', 'all');
      expect(s.count + s.outside + s.unplaced).toBe(s.total);
      expect(s.total).toBe(23 + 9 + 4 + 6);
    }
    const s = summarise(areas, unplaced, 50, 'patients', 'all');
    expect(s.count).toBe(32);
    expect([s.male, s.female, s.other]).toEqual([15, 15, 2]);
    expect(summarise(areas, unplaced, 50, 'patients', 'female').count).toBe(15);
    expect(summarise(areas, unplaced, 50, 'visits', 'all').count).toBe(64);
  });

  it('counts by sex and compares with the period before', () => {
    const a = area('A', 4, [10, 12, 0, 1], [8, 10, 0, 2]);
    expect(countOf(a.counts, 'patients', 'male')).toBe(10);
    expect(countOf(a.counts, 'patients', 'all', true)).toBe(20);
    expect(changePercent(23, 20)).toBe(15);
    expect(changePercent(5, 0)).toBeNull();
    expect(femalePer1000(800, 760)).toBe(950);
    expect(femalePer1000(0, 3)).toBeNull();
  });

  it('never shows a count below 5 exactly', () => {
    expect(shown(0)).toBe('0');
    expect(shown(3)).toBe('fewer than 5');
    expect(shown(5)).toBe('5');
    expect(shown(12345)).toBe('12,345');
  });

  it('converts km and miles and draws a circle of the right size', () => {
    expect(formatDistance(161, 'mi')).toBe('100 mi');
    expect(formatDistance(50, 'km')).toBe('50 km');
    const ring = circleRing(25.78, 87.48, 50);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    for (const [lng, lat] of ring.filter((_, i) => i % 12 === 0)) expect(Math.abs(distanceKm(25.78, 87.48, lat, lng) - 50)).toBeLessThan(0.5);
  });

  it('groups blocks into districts at their patient-weighted middle', () => {
    const d = toDistricts([area('A', 4, [10, 10, 0, 0], undefined, 'Purnia', 25.8, 87.5), area('B', 40, [0, 0, 0, 0], [1, 0, 0, 0], 'Purnia', 26.0, 87.7), area('C', 60, [2, 2, 0, 0], undefined, 'Araria', 26.1, 87.4)], [25.78, 87.48]);
    expect(d).toHaveLength(2);
    const purnia = d.find(x => x.name === 'Purnia')!;
    expect(purnia.counts.patients).toEqual([10, 10, 0, 0]);
    expect(purnia.latitude).toBeGreaterThan(25.8);
    expect(purnia.latitude).toBeLessThan(25.82);
  });
});
