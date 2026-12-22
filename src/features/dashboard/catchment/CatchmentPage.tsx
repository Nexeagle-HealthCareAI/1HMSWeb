import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LoadingState, ErrorState } from '@/features/billing/components/StatePanel';
import { fetchCatchment, fetchCatchmentShapes, type CatchmentArea, type CatchmentData } from './catchmentApi';
import {
  changePercent, countOf, femalePer1000, formatDistance, KM_PER_MILE, MAX_KM, placeDetails, shown, summarise, toDistricts,
  emptyCounts, reachKm, shadeBands, shadeStep, NO_PATIENTS, SHADES, type CountKind, type SexFilter, type Unit,
} from './catchmentMath';
import { CatchmentMapView, type MapArea, type ShadedBlocks } from './CatchmentMapView';

const KINDS: { key: CountKind; label: string; noun: string }[] = [
  { key: 'patients', label: 'Patients', noun: 'patients' },
  { key: 'visits', label: 'Visits', noun: 'visits' },
  { key: 'admissions', label: 'Admissions', noun: 'admissions' },
];
const PERIODS = [{ days: 30, label: 'Last 30 days' }, { days: 90, label: 'Last 90 days' }, { days: 365, label: 'Last 12 months' }];
const QUICK_KM = [10, 25, 50, 100, 160];
const QUICK_MI = [5, 10, 25, 50, 100];
const BAND_COLOURS = ['#312e81', '#4f46e5', '#818cf8', '#c7d2fe', '#e0e7ff', '#cbd5e1', '#e5e7eb'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayLabel = (iso: string, unit: 'week' | 'month') => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return unit === 'month' ? `${MONTHS[m - 1]} '${String(y).slice(2)}` : `${d} ${MONTHS[m - 1]}`;
};

function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: { key: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
  <div role="group" aria-label={label} className="flex gap-0.5 rounded-xl bg-brand-50 p-1 dark:bg-brand-950/40">
    {options.map(o => (
      <button key={String(o.key)} type="button" aria-pressed={value === o.key} onClick={() => onChange(o.key)}
        className={cn('min-h-[40px] rounded-lg px-3 text-sm font-semibold',
          value === o.key ? 'bg-white text-brand-900 shadow-sm dark:bg-slate-800 dark:text-white' : 'text-brand-700 dark:text-brand-300')}>
        {o.label}
      </button>
    ))}
  </div>
  );
}

interface Props {
  hospitalId: string;
}

/** The catchment map: where patients come from, within a distance of the hospital. */
export const CatchmentPage: React.FC<Props> = ({ hospitalId }) => {
  const [radiusKm, setRadiusKm] = useState(50);
  const [unit, setUnit] = useState<Unit>('km');
  const [level, setLevel] = useState<'block' | 'district'>('block');
  const [sex, setSex] = useState<SexFilter>('all');
  const [kind, setKind] = useState<CountKind>('patients');
  const [days, setDays] = useState(90);
  const [selected, setSelected] = useState<string | null>(null);
  const [split, setSplit] = useState<'distance' | 'sex'>('distance');
  const [data, setData] = useState<CatchmentData | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [outlines, setOutlines] = useState<{ shapes: GeoJSON.FeatureCollection; attribution: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const today = new Date();
      const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1));
      const res = await fetchCatchment(hospitalId, isoDay(from), isoDay(today));
      if (!res?.success || !res.data) throw new Error(res?.message || 'Could not load the map');
      setData(res.data);
      setMessage(res.message);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not load the map');
    } finally {
      setLoading(false);
    }
  }, [hospitalId, days]);

  useEffect(() => { load(); }, [load]);

  // Official block outlines, once per hospital, when the server has them. The map works without them.
  const hasShapes = !!data?.hasBlockShapes;
  useEffect(() => {
    if (!hasShapes) { setOutlines(null); return; }
    let live = true;
    fetchCatchmentShapes(hospitalId)
      .then(res => { if (live && res?.success && res.shapes) setOutlines({ shapes: res.shapes, attribution: res.attribution }); })
      .catch(() => { /* bubbles stay in place of outlines */ });
    return () => { live = false; };
  }, [hospitalId, hasShapes]);

  const noun = KINDS.find(k => k.key === kind)!.noun;
  const hospital: [number, number] | null = data?.hospitalLatitude != null && data.hospitalLongitude != null
    ? [data.hospitalLatitude, data.hospitalLongitude] : null;
  const selectedBlock = selected ? data?.blocks.find(b => b.key === selected) ?? null : null;

  const areas = useMemo<CatchmentArea[]>(() => {
    if (!data || !hospital) return [];
    if (selectedBlock) return data.places.filter(p => p.blockKey === selectedBlock.key);
    return level === 'district' ? toDistricts(data.blocks, hospital) : data.blocks;
    // hospital is derived from data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, level, selectedBlock]);

  // A block is inside once any part of it is: the nearest edge of its outline, else its centre.
  const inCircle = (a: CatchmentArea) => selectedBlock != null || reachKm(a) <= radiusKm;
  const shading = !!outlines && level === 'block';
  const rows = useMemo(() => areas.filter(inCircle).map(a => {
    const now = countOf(a.counts, kind, sex);
    const pick = kind === 'patients' ? a.counts.patients : kind === 'visits' ? a.counts.visits : a.counts.admissions;
    return { a, now, change: changePercent(now, countOf(a.counts, kind, sex, true)), male: pick[0], female: pick[1] };
  }).filter(r => r.now > 0 || countOf(r.a.counts, kind, sex, true) > 0).sort((x, y) => y.now - x.now),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [areas, radiusKm, kind, sex, selectedBlock]);

  const labelled = new Set(rows.slice(0, 8).map(r => r.a.key));
  const mapAreas: MapArea[] = areas.map(a => {
    const now = countOf(a.counts, kind, sex);
    const pick = kind === 'patients' ? a.counts.patients : kind === 'visits' ? a.counts.visits : a.counts.admissions;
    return {
      key: a.key, name: a.name, latitude: a.latitude, longitude: a.longitude, distanceKm: a.distanceKm, count: now,
      inside: inCircle(a), labelled: labelled.has(a.key), shaped: shading && !selectedBlock && !!a.hasShape,
      details: placeDetails(now, noun, a.distanceKm, unit, changePercent(now, countOf(a.counts, kind, sex, true)), pick[0], pick[1]),
    };
  });

  // Shade each outline by its count; blocks with no patients stay light so the edge of the catchment shows.
  const maxShaded = Math.max(0, ...mapAreas.filter(a => a.shaped && a.inside).map(a => a.count));
  const shadedBlocks = useMemo<ShadedBlocks | null>(() => {
    if (!shading || !outlines) return null;
    const byKey = new Map(mapAreas.map(a => [a.key, a]));
    const features = outlines.shapes.features.flatMap(f => {
      const code = Number(f.properties?.code);
      const key = `lgd:${code}`;
      if (selectedBlock && selectedBlock.key !== key) return [];
      const a = byKey.get(key);
      const nearest = Number(f.properties?.nearestKm ?? 0);
      const inside = a ? a.inside : nearest <= radiusKm;
      const name = String(f.properties?.name ?? '');
      const details = a ? [a.name, ...a.details] : [name, `No ${noun} · ${formatDistance(nearest, unit)} away at the nearest edge`];
      return [{
        ...f, id: code,
        properties: { key, step: selectedBlock ? -1 : shadeStep(a?.count ?? 0, maxShaded), inside, selected: selectedBlock?.key === key, details: JSON.stringify(details) },
      }];
    });
    return { type: 'FeatureCollection', features };
    // mapAreas follows the filters listed here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shading, outlines, data, selectedBlock, radiusKm, kind, sex, unit, maxShaded]);

  const summary = data ? summarise(areas, selectedBlock ? emptyCounts() : data.unplaced, selectedBlock ? Infinity : radiusKm, kind, sex) : null;
  const change = summary ? changePercent(summary.count, summary.prev) : null;
  const split3 = summary ? summary.male + summary.female + summary.other : 0;
  const ratio = summary ? femalePer1000(summary.male, summary.female) : null;

  const chart = useMemo(() => (data?.series ?? []).map(b => ({
    label: dayLabel(b.start, data!.seriesUnit),
    ...(split === 'sex'
      ? { Male: b.sexes[0], Female: b.sexes[1], 'Other or not recorded': b.sexes[2] + b.sexes[3] }
      : Object.fromEntries(b.bands.map((v, i) => [String(i), v]))),
  })), [data, split]);
  const bandNames = (data?.bandEdgesKm ?? [10, 25, 50, 100, 160]).map((edge, i, all) =>
    `${formatDistance(i === 0 ? 0 : all[i - 1], unit).replace(/ (km|mi)$/, '')}–${formatDistance(edge, unit)}`).concat([`Over ${formatDistance(MAX_KM, unit)}`, 'Not placed']);

  // The slider moves in the chosen unit: 0 to 160 km, or 0 to 100 miles (161 km), in steps of 5.
  const sliderValue = unit === 'km' ? Math.round(radiusKm) : Math.round(radiusKm / KM_PER_MILE);
  const fromSlider = (v: number) => (unit === 'km' ? v : v * KM_PER_MILE);
  const radiusText = unit === 'km' ? `${sliderValue} km (${Math.round(radiusKm / KM_PER_MILE)} mi)` : `${sliderValue} mi (${Math.round(radiusKm)} km)`;
  const quick = (unit === 'km' ? QUICK_KM : QUICK_MI).map(v => ({ label: `${v} ${unit === 'km' ? 'km' : 'mi'}`, km: fromSlider(v) }));
  const changeUnit = (u: Unit) => {
    setUnit(u);
    // Keep the circle on a whole step of the new unit.
    setRadiusKm(r => (u === 'km' ? Math.min(MAX_KM, Math.round(r / 5) * 5) : Math.round(r / KM_PER_MILE / 5) * 5 * KM_PER_MILE));
  };
  const what = level === 'district' && !selectedBlock ? 'District' : selectedBlock ? 'Town or pincode' : 'Block';

  return (
    <section aria-labelledby="catchment-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="catchment-title" className="text-lg font-semibold text-slate-900 dark:text-white">Where patients come from</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">Patients by home address, within a distance of {data?.hospitalName || 'the hospital'}</p>
        </div>
        <Button size="sm" variant="outline" className="h-9 gap-1.5 rounded-xl px-3 text-xs" onClick={() => load()} disabled={loading}>
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" /> Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="catchment-radius" className="text-sm font-semibold text-slate-900 dark:text-white">Distance from the hospital</label>
            <span className="text-xl font-bold text-brand-900 dark:text-brand-200">{radiusText}</span>
          </div>
          <input id="catchment-radius" type="range" min={0} max={unit === 'km' ? MAX_KM : 100} step={5} value={sliderValue}
            aria-valuetext={radiusText}
            onChange={e => { setRadiusKm(fromSlider(Number(e.target.value))); setSelected(null); }} className="h-6 w-full accent-brand-600" />
          <div className="flex flex-wrap items-center gap-1.5">
            {quick.map(q => (
              <button key={q.label} type="button" aria-pressed={Math.abs(radiusKm - q.km) < 0.01} onClick={() => { setRadiusKm(q.km); setSelected(null); }}
                className={cn('min-h-[36px] rounded-lg border px-3 text-[13px] font-semibold',
                  Math.abs(radiusKm - q.km) < 0.01 ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200')}>
                {q.label}
              </button>
            ))}
            <div className="ml-auto"><Segmented<Unit> label="Units" options={[{ key: 'km' as Unit, label: 'Km' }, { key: 'mi' as Unit, label: 'Miles' }]} value={unit} onChange={changeUnit} /></div>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Show by</span>
            <Segmented<'block' | 'district'> label="Show by" options={[{ key: 'block' as const, label: 'Block' }, { key: 'district' as const, label: 'District' }]} value={level} onChange={v => { setLevel(v); setSelected(null); }} /></div>
          <div className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Count</span>
            <Segmented<CountKind> label="Count" options={KINDS.map(k => ({ key: k.key, label: k.label }))} value={kind} onChange={setKind} /></div>
          <div className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Sex</span>
            <Segmented<SexFilter> label="Sex" options={[{ key: 'all' as SexFilter, label: 'All' }, { key: 'male' as SexFilter, label: 'Male' }, { key: 'female' as SexFilter, label: 'Female' }]} value={sex} onChange={setSex} /></div>
          <div className="flex flex-col gap-1.5"><label htmlFor="catchment-period" className="text-sm font-semibold">Period</label>
            <select id="catchment-period" value={days} onChange={e => setDays(Number(e.target.value))}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
              {PERIODS.map(p => <option key={p.days} value={p.days}>{p.label}</option>)}
            </select></div>
        </div>
      </div>

      {loading && !data ? <LoadingState rows={6} /> : error ? <ErrorState message={error} onRetry={() => load()} /> : data && !hospital ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {message || "Set the hospital's location to see the map."} Add it under Settings › Hospital Info, then come back.
        </p>
      ) : data && hospital && summary && (
        <>
          <div className="flex flex-wrap items-stretch gap-4">
            <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <nav aria-label="Area" className="flex flex-wrap items-center gap-1.5 px-1 text-[13px] text-slate-600 dark:text-slate-400">
                {selectedBlock ? (
                  <>
                    <button type="button" onClick={() => setSelected(null)} className="text-brand-700 underline underline-offset-2 dark:text-brand-300">All blocks</button>
                    <span aria-hidden="true">›</span><span>{selectedBlock.district}</span>
                    <span aria-hidden="true">›</span><span className="font-semibold text-slate-900 dark:text-white">{selectedBlock.name}</span>
                  </>
                ) : <span className="font-semibold text-slate-900 dark:text-white">{level === 'block' ? 'All blocks' : 'All districts'}</span>}
              </nav>
              <CatchmentMapView hospital={hospital} hospitalName={data.hospitalName} areas={mapAreas} radiusKm={selectedBlock ? 0 : radiusKm}
                unit={unit} selectedKey={null} blocks={shadedBlocks}
                onSelect={key => {
                  if (selectedBlock) return;
                  if (level !== 'block') { setLevel('block'); return; }
                  if (data.blocks.some(b => b.key === key)) setSelected(key);
                }} />
              {shadedBlocks && !selectedBlock && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-slate-700 dark:text-slate-300" aria-label={`Shading: ${noun} per block`}>
                  <span className="font-semibold">{KINDS.find(k => k.key === kind)!.label} per block</span>
                  {shadeBands(maxShaded).map((band, i) => (
                    <span key={band} className="inline-flex items-center gap-1"><span aria-hidden="true" className="h-3 w-4 rounded-sm" style={{ background: SHADES[i] }} />{band}</span>
                  ))}
                  <span className="inline-flex items-center gap-1"><span aria-hidden="true" className="h-3 w-4 rounded-sm border border-slate-300" style={{ background: NO_PATIENTS }} />None</span>
                  <span className="inline-flex items-center gap-1"><span aria-hidden="true" className="h-3 w-4 rounded-sm bg-slate-200" />Outside the circle</span>
                </div>
              )}
              <p className="px-1 text-xs text-slate-600 dark:text-slate-400">
                Point at a place for its numbers; click a block to see its towns and pincodes. Distances are straight lines
                {shadedBlocks ? ', and a block counts as inside once its edge is.' : '.'}
                {outlines?.attribution ? ` ${outlines.attribution}.` : ''}
              </p>
            </div>

            <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                {selectedBlock ? `${selectedBlock.name} block · ${formatDistance(selectedBlock.distanceKm, unit)} away` : `Inside ${formatDistance(radiusKm, unit)}`}
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-600 dark:text-slate-400">{KINDS.find(k => k.key === kind)!.label}{sex !== 'all' ? ` (${sex})` : ''}</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">{summary.count.toLocaleString('en-IN')}</p>
                  <p className={cn('text-xs font-semibold', change == null ? 'text-slate-500' : change >= 0 ? 'text-emerald-700' : 'text-red-700')}>
                    {change == null ? 'Nothing to compare' : `${change >= 0 ? '▲' : '▼'} ${Math.abs(change)}% on the ${days} days before`}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-600 dark:text-slate-400">Share of all</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">{summary.total ? Math.round((summary.count * 100) / summary.total) : 0}%</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">of {summary.total.toLocaleString('en-IN')} {noun}</p>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[13px]"><span className="font-semibold">Male and female</span>
                  <span>{ratio == null ? '–' : `${ratio.toLocaleString('en-IN')} female per 1,000 male`}</span></div>
                <div aria-hidden="true" className="flex h-3.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div className="bg-brand-600" style={{ width: `${split3 ? (summary.male * 100) / split3 : 0}%` }} />
                  <div className="bg-amber-600" style={{ width: `${split3 ? (summary.female * 100) / split3 : 0}%` }} />
                </div>
                <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300">
                  <span>Male {summary.male.toLocaleString('en-IN')} ({split3 ? Math.round((summary.male * 100) / split3) : 0}%)</span>
                  <span>Female {summary.female.toLocaleString('en-IN')} ({split3 ? Math.round((summary.female * 100) / split3) : 0}%)</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">Other or not recorded: {summary.other.toLocaleString('en-IN')}</p>
              </div>
              {!selectedBlock && (
                <dl className="flex flex-col gap-1 border-t border-slate-100 pt-2.5 text-[13px] text-slate-700 dark:border-slate-800 dark:text-slate-300">
                  <div className="flex justify-between"><dt>Outside the circle</dt><dd className="font-semibold">{summary.outside.toLocaleString('en-IN')}</dd></div>
                  <div className="flex justify-between"><dt>Address not placed on the map</dt><dd className="font-semibold">{summary.unplaced.toLocaleString('en-IN')}</dd></div>
                  <div className="flex justify-between"><dt>All {noun} in the period</dt><dd className="font-semibold">{summary.total.toLocaleString('en-IN')}</dd></div>
                </dl>
              )}
              {selectedBlock && (
                <Button variant="outline" onClick={() => setSelected(null)} className="min-h-[40px] rounded-xl">Back to all blocks</Button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
              {selectedBlock ? `Towns and pincodes in ${selectedBlock.name}` : `${what === 'District' ? 'Districts' : 'Blocks'} inside ${formatDistance(radiusKm, unit)}`}
            </h3>
            {rows.length === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-400">No {noun} from inside this distance in the period. Widen the circle or the period.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-[13px]">
                  <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left font-semibold">{what}</th>
                      <th scope="col" className="px-3 py-2 text-left font-semibold">District</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">{unit === 'km' ? 'Km' : 'Miles'}</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">{KINDS.find(k => k.key === kind)!.label}</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">Change</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">Male</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">Female</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">F per 1,000 M</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(r => {
                      const f = femalePer1000(r.male, r.female);
                      return (
                        <tr key={r.a.key} className="border-t border-slate-100 dark:border-slate-800">
                          <th scope="row" className="px-3 py-2 text-left font-medium">
                            {what === 'Block' ? (
                              <button type="button" onClick={() => setSelected(r.a.key)} className="min-h-[32px] text-left text-brand-700 underline underline-offset-2 dark:text-brand-300">{r.a.name}</button>
                            ) : r.a.name}
                            {r.a.placedBy !== 'pincode' && <span className="block text-[11px] font-normal text-slate-500">Placed by {r.a.placedBy === 'block' ? 'block centre' : 'district centre'}</span>}
                          </th>
                          <td className="px-3 py-2">{r.a.district ?? '–'}</td>
                          <td className="px-3 py-2 text-right">{Math.round(unit === 'km' ? r.a.distanceKm : r.a.distanceKm / KM_PER_MILE)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{shown(r.now)}</td>
                          <td className={cn('px-3 py-2 text-right font-semibold', r.change == null ? 'text-slate-500' : r.change >= 0 ? 'text-emerald-700' : 'text-red-700')}>
                            {r.change == null ? 'New' : `${r.change >= 0 ? '+' : ''}${r.change}%`}
                          </td>
                          <td className="px-3 py-2 text-right">{shown(r.male)}</td>
                          <td className="px-3 py-2 text-right">{shown(r.female)}</td>
                          <td className="px-3 py-2 text-right">{r.male >= 5 && r.female >= 5 && f != null ? f.toLocaleString('en-IN') : '–'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-slate-600 dark:text-slate-400">A place with fewer than 5 is not shown exactly, so no one can be picked out; the totals still count them.</p>
          </div>

          <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">Patient flow by {data.seriesUnit}</h3>
              <Segmented<'distance' | 'sex'> label="Split the flow by" options={[{ key: 'distance' as const, label: 'By distance' }, { key: 'sex' as const, label: 'By male and female' }]} value={split} onChange={setSplit} />
            </div>
            <div role="img" aria-label={`Patients by ${data.seriesUnit}, stacked by ${split === 'sex' ? 'sex' : 'distance band'}`} className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#eef0f4" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6b7280' }} tickLine={false} minTickGap={8} />
                  <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
                  <Tooltip />
                  {split === 'sex'
                    ? ['Male', 'Female', 'Other or not recorded'].map((k, i) => <Bar key={k} dataKey={k} stackId="s" fill={['#4f46e5', '#d97706', '#cbd5e1'][i]} isAnimationActive={false} />)
                    : bandNames.map((name, i) => <Bar key={name} dataKey={String(i)} name={name} stackId="s" fill={BAND_COLOURS[i]} isAnimationActive={false} />)}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-slate-700 dark:text-slate-300">
              {(split === 'sex' ? ['Male', 'Female', 'Other or not recorded'] : bandNames).map((name, i) => (
                <span key={name} className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-3 w-3 rounded" style={{ background: split === 'sex' ? ['#4f46e5', '#d97706', '#cbd5e1'][i] : BAND_COLOURS[i] }} />{name}
                </span>
              ))}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">Each patient is counted once a {data.seriesUnit}, by their home's distance from the hospital.</p>
          </div>
        </>
      )}
    </section>
  );
};
