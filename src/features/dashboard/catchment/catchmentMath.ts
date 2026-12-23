import type { CatchmentArea, CatchmentCounts } from './catchmentApi';

export type CountKind = 'patients' | 'visits' | 'admissions';
export type SexFilter = 'all' | 'male' | 'female';
export type Unit = 'km' | 'mi';

export const KM_PER_MILE = 1.609344;
export const MAX_KM = 160;
export const SMALL_COUNT = 5;

/** Show a place's count, but never one below 5, so no one in a small village can be singled out. */
export const shown = (n: number) => (n > 0 && n < SMALL_COUNT ? 'fewer than 5' : n.toLocaleString('en-IN'));

export const formatDistance = (km: number, unit: Unit) =>
  unit === 'km' ? `${Math.round(km)} km` : `${Math.round(km / KM_PER_MILE)} mi`;

const pick = (c: CatchmentCounts, kind: CountKind, prev = false): number[] =>
  prev ? (kind === 'patients' ? c.prevPatients : kind === 'visits' ? c.prevVisits : c.prevAdmissions)
    : (kind === 'patients' ? c.patients : kind === 'visits' ? c.visits : c.admissions);

/** The count for a place under the chosen measure and sex. */
export const countOf = (c: CatchmentCounts, kind: CountKind, sex: SexFilter, prev = false) => {
  const v = pick(c, kind, prev);
  return sex === 'all' ? v.reduce((a, b) => a + b, 0) : sex === 'male' ? v[0] : v[1];
};

export const changePercent = (now: number, before: number): number | null =>
  before > 0 ? Math.round(((now - before) * 1000) / before) / 10 : null;

/** Female patients per 1,000 male, the way India reports sex ratio. */
export const femalePer1000 = (male: number, female: number): number | null =>
  male > 0 ? Math.round((female * 1000) / male) : null;

export const emptyCounts = (): CatchmentCounts => ({
  patients: [0, 0, 0, 0], visits: [0, 0, 0, 0], admissions: [0, 0, 0, 0],
  prevPatients: [0, 0, 0, 0], prevVisits: [0, 0, 0, 0], prevAdmissions: [0, 0, 0, 0],
});

export const addCounts = (into: CatchmentCounts, c: CatchmentCounts) => {
  (Object.keys(into) as (keyof CatchmentCounts)[]).forEach(k => { into[k] = into[k].map((v, i) => v + c[k][i]); });
  return into;
};

/** How far a place reaches towards the hospital: the nearest edge of its outline, else its centre. */
export const reachKm = (a: CatchmentArea) => a.nearestKm ?? a.distanceKm;

/** Five shades for block outlines, light to dark, with the count bands they stand for. */
export const SHADES = ['#e0e7ff', '#a5b4fc', '#6366f1', '#4338ca', '#312e81'];
export const NO_PATIENTS = '#f8fafc';

/** The shade step (0 to 4) for a count, scaled to the largest count; -1 for none. */
export const shadeStep = (count: number, max: number) =>
  count <= 0 || max <= 0 ? -1 : Math.min(4, Math.floor((count / max) * 5 - 1e-9));

/** The counts each shade covers, for the legend: "1–20", "21–40" and so on. */
export const shadeBands = (max: number): string[] => SHADES.map((_, i) => {
  const lo = i === 0 ? 1 : Math.floor((max * i) / 5) + 1;
  const hi = Math.max(lo, Math.floor((max * (i + 1)) / 5));
  return i === 4 ? `${lo.toLocaleString('en-IN')} or more` : `${lo.toLocaleString('en-IN')}–${hi.toLocaleString('en-IN')}`;
});

/** Straight-line km between two points. */
export const distanceKm = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  const r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a)));
};

/** Blocks grouped into districts: each district sits at the patient-weighted middle of its blocks. */
export const toDistricts = (blocks: CatchmentArea[], hospital: [number, number]): CatchmentArea[] => {
  const groups = new Map<string, CatchmentArea[]>();
  blocks.forEach(b => {
    const key = `${(b.state ?? '').toLowerCase()}|${(b.district ?? 'District not recorded').toLowerCase()}`;
    groups.set(key, [...(groups.get(key) ?? []), b]);
  });
  return [...groups.entries()].map(([key, g]) => {
    const weight = (b: CatchmentArea) => Math.max(1, b.counts.patients.reduce((a, x) => a + x, 0) + b.counts.prevPatients.reduce((a, x) => a + x, 0));
    const total = g.reduce((a, b) => a + weight(b), 0);
    const latitude = g.reduce((a, b) => a + b.latitude * weight(b), 0) / total;
    const longitude = g.reduce((a, b) => a + b.longitude * weight(b), 0) / total;
    return {
      key, name: g[0].district ?? 'District not recorded', blockKey: null, block: null, district: g[0].district, state: g[0].state, pincode: null,
      latitude, longitude, distanceKm: Math.round(distanceKm(hospital[0], hospital[1], latitude, longitude) * 10) / 10,
      // A district reaches the circle once any of its blocks does.
      nearestKm: Math.min(...g.map(reachKm)),
      placedBy: 'block', counts: g.reduce((acc, b) => addCounts(acc, b.counts), emptyCounts()),
    };
  });
};

/** A circle of radius km around a point, as a closed ring of [lng, lat] for the map. */
export const circleRing = (lat: number, lng: number, km: number, steps = 96): [number, number][] => {
  const ring: [number, number][] = [];
  const dLat = km / 110.574;
  const dLng = km / (111.32 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * 2 * Math.PI;
    ring.push([lng + dLng * Math.sin(t), lat + dLat * Math.cos(t)]);
  }
  return ring;
};

export interface InsideSummary {
  count: number;
  prev: number;
  male: number;
  female: number;
  other: number;
  outside: number;
  unplaced: number;
  total: number;
}

/** Totals for the areas within km, with outside and not placed, so the three always add up. */
export const summarise = (areas: CatchmentArea[], unplaced: CatchmentCounts, km: number, kind: CountKind, sex: SexFilter): InsideSummary => {
  const inside = areas.filter(a => reachKm(a) <= km);
  const sum = (list: CatchmentArea[], prev = false) => list.reduce((a, x) => a + countOf(x.counts, kind, sex, prev), 0);
  const byKind = (i: number) => inside.reduce((a, x) => a + pick(x.counts, kind)[i], 0);
  const count = sum(inside);
  const outside = sum(areas.filter(a => reachKm(a) > km));
  const unplacedCount = countOf(unplaced, kind, sex);
  return {
    count, prev: sum(inside, true), male: byKind(0), female: byKind(1), other: byKind(2) + byKind(3),
    outside, unplaced: unplacedCount, total: count + outside + unplacedCount,
  };
};

/** Pop-up lines for a place on the map. */
export const placeDetails = (count: number, noun: string, km: number, unit: Unit, change: number | null, male: number, female: number) => [
  `${shown(count)} ${noun} · ${formatDistance(km, unit)} away`,
  change == null ? 'No earlier figure to compare' : `${change >= 0 ? '+' : ''}${change}% on the period before`,
  `Male ${shown(male)} · female ${shown(female)}`,
];
