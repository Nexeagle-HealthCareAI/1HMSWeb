import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip, Popup, useMap } from 'react-leaflet';
import type L from 'leaflet';
import { Maximize2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import 'leaflet/dist/leaflet.css';
import './areaMap.css';
import type { GrowthArea } from '../services/analyticsBoardApi';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;
const CACHE_KEY = 'analytics-area-geocode-v1';

type Coords = Record<string, [number, number] | null>;

const readCache = (): Coords => {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch { return {}; }
};
const writeCache = (c: Coords) => {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch { /* storage full or blocked: the map still works this session */ }
};

const queryFor = (a: GrowthArea) => a.pincode ?? [a.city, a.district, a.state].filter(Boolean).join(', ');

/** Looks up each area once (pincode first) and remembers it in this browser. */
const useAreaCoords = (areas: GrowthArea[]) => {
    const [coords, setCoords] = useState<Coords>(readCache);
    useEffect(() => {
        if (!MAPBOX_TOKEN) return; // areas with a known pincode already carry coordinates from the server
        const missing = areas.filter(a => a.latitude == null || a.longitude == null).map(queryFor).filter(q => q && !(q in coords));
        if (missing.length === 0) return;
        let cancelled = false;
        (async () => {
            const next: Coords = { ...coords };
            for (const q of missing) {
                const isPin = /^\d{6}$/.test(q);
                const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?country=in&limit=1${isPin ? '&types=postcode' : ''}&access_token=${MAPBOX_TOKEN}`;
                try {
                    const r = await fetch(url);
                    const j = await r.json();
                    const c = j?.features?.[0]?.center;
                    next[q] = Array.isArray(c) ? [c[1], c[0]] : null;
                } catch {
                    next[q] = null;
                }
            }
            if (!cancelled) { setCoords(next); writeCache(next); }
        })();
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [areas]);
    return coords;
};

const FitTo: React.FC<{ points: [number, number][] }> = ({ points }) => {
    const map = useMap();
    // Fit only when the set of places changes: a new array on every render would undo the
    // zoom-in that picking an area in the list just made.
    const key = points.map(p => p.join(',')).join(';');
    useEffect(() => {
        // The large view opens in a dialog: wait for it to have a size before fitting.
        const t = setTimeout(() => {
            map.invalidateSize();
            if (points.length === 1) map.setView(points[0], 12);
            else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 13 });
        }, 50);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map, key]);
    return null;
};

/** Flies to the area picked in the list and opens its details. */
const FlyTo: React.FC<{ target: { c: [number, number]; key: string } | null; markers: React.MutableRefObject<Record<string, L.CircleMarker | null>> }> = ({ target, markers }) => {
    const map = useMap();
    useEffect(() => {
        if (!target) return;
        map.flyTo(target.c, Math.max(map.getZoom(), 12), { duration: 0.6 });
        const m = markers.current[target.key];
        const t = setTimeout(() => m?.openPopup(), 650);
        return () => clearTimeout(t);
    }, [map, target, markers]);
    return null;
};

export const growthColour = (g: number | null) => (g == null ? '#64748B' : g >= 5 ? '#1D4ED8' : g <= -5 ? '#EA580C' : '#94A3B8');
const growthWord = (g: number | null) => (g == null ? 'new' : g >= 5 ? 'growing' : g <= -5 ? 'falling' : 'steady');

/** Short name for a label on the map: the district from the pincode (one spelling for the whole
 *  board), else the place, else the pincode. */
const shortName = (a: GrowthArea, districtTaken = false) =>
    (districtTaken ? a.locality || a.city : null) || a.district || a.locality || a.city || a.pincode || a.label;

/** Names for the map labels: the district, or the place inside it when two circles share a district. */
const labelNames = (placed: Placed[]) => {
    const perDistrict = new Map<string, number>();
    placed.forEach(p => { if (p.a.district) perDistrict.set(p.a.district, (perDistrict.get(p.a.district) ?? 0) + 1); });
    return placed.map(p => shortName(p.a, !!p.a.district && (perDistrict.get(p.a.district) ?? 0) > 1));
};

/** One circle on the map: an area, or several areas that sit on the same spot (a pincode and the
 *  same town typed without one), added together so their labels never sit on top of each other. */
type Placed = { a: GrowthArea; c: [number, number]; parts: GrowthArea[] };

/** About 1 km: areas closer than this share a circle. */
const sameSpot = (p: [number, number], q: [number, number]) => Math.abs(p[0] - q[0]) < 0.01 && Math.abs(p[1] - q[1]) < 0.01;

const mergeSameSpot = (list: { a: GrowthArea; c: [number, number] }[]): Placed[] => {
    const out: Placed[] = [];
    for (const x of list) {
        const hit = out.find(o => sameSpot(o.c, x.c));
        if (!hit) { out.push({ a: x.a, c: x.c, parts: [x.a] }); continue; }
        hit.parts.push(x.a);
        const lead = hit.parts.reduce((m, p) => (p.visits90Days > m.visits90Days ? p : m));
        hit.a = {
            ...lead,
            visits90Days: hit.parts.reduce((t, p) => t + p.visits90Days, 0),
            patients90Days: hit.parts.reduce((t, p) => t + p.patients90Days, 0),
            nextMonthForecast: hit.parts.reduce((t, p) => t + p.nextMonthForecast, 0),
        };
    }
    return out;
};

const usePlaced = (areas: GrowthArea[]) => {
    const coords = useAreaCoords(areas);
    return useMemo(() => {
        const located = areas
            .map(a => ({ a, c: a.latitude != null && a.longitude != null ? [a.latitude, a.longitude] as [number, number] : coords[queryFor(a)] }))
            .filter((x): x is { a: GrowthArea; c: [number, number] } => !!x.c)
            .sort((x, y) => y.a.visits90Days - x.a.visits90Days);
        return mergeSameSpot(located).sort((x, y) => y.a.visits90Days - x.a.visits90Days);
    }, [areas, coords]);
};

const Legend: React.FC = () => (
    <div className="absolute bottom-2 left-2 z-[400] rounded-lg bg-white/95 dark:bg-slate-900/95 shadow px-2.5 py-1.5 text-[11px] text-slate-700 dark:text-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1">
        {[10, 0, -10].map(g => (
            <span key={g} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: growthColour(g) }} />{growthWord(g)}</span>
        ))}
        <span className="text-slate-500">· bigger circle, more visits</span>
    </div>
);

/** The map itself. `labelAll` puts a name on every circle (large view); otherwise only the busiest few. */
const MapView: React.FC<{ placed: Placed[]; labelAll: boolean; zoomWithWheel: boolean; target?: { c: [number, number]; key: string } | null }> = ({ placed, labelAll, zoomWithWheel, target = null }) => {
    const max = Math.max(1, ...placed.map(p => p.a.visits90Days));
    const markers = useRef<Record<string, L.CircleMarker | null>>({});
    const labelled = labelAll ? placed.length : 6;
    const names = labelNames(placed);
    return (
        <MapContainer center={[22.5, 82]} zoom={5} scrollWheelZoom={zoomWithWheel} style={{ height: '100%', width: '100%' }}>
            <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <FitTo points={placed.map(p => p.c)} />
            <FlyTo target={target} markers={markers} />
            {placed.map(({ a, c, parts }, i) => (
                <CircleMarker key={a.label} center={c} radius={7 + Math.sqrt(a.visits90Days / max) * 22}
                    ref={el => { markers.current[a.label] = el; }}
                    pathOptions={{ color: '#fff', fillColor: growthColour(a.growthPercent), fillOpacity: 0.75, weight: 2 }}>
                    {i < labelled && (
                        <Tooltip permanent direction="top" offset={[0, -6]} className="area-label">
                            {names[i]} · <b>{a.visits90Days}</b>
                        </Tooltip>
                    )}
                    <Popup>
                        <div className="text-xs leading-relaxed">
                            <b className="text-sm">{parts.length > 1 ? shortName(a) : a.label}</b>
                            {parts.length > 1 && <div className="text-slate-500">{parts.map(p => `${p.label} (${p.visits90Days})`).join(', ')}</div>}
                            {a.district && <div>{[a.district, a.state].filter(Boolean).join(', ')}</div>}
                            <div>{a.visits90Days} visits from {a.patients90Days} patients in 90 days</div>
                            <div>{a.growthPercent != null ? `${a.growthPercent > 0 ? '+' : ''}${a.growthPercent}% on the 90 days before` : 'new in this period'}</div>
                            <div>Next month: about {a.nextMonthForecast}</div>
                            {a.topSpecialty && <div>Mostly {a.topSpecialty}</div>}
                        </div>
                    </Popup>
                </CircleMarker>
            ))}
        </MapContainer>
    );
};

export const AreaMap: React.FC<{ areas: GrowthArea[] }> = ({ areas }) => {
    const placed = usePlaced(areas);
    const [open, setOpen] = useState(false);
    const [target, setTarget] = useState<{ c: [number, number]; key: string } | null>(null);

    if (areas.length === 0) return <p className="text-sm text-slate-500 py-8 text-center">No patient addresses with a pincode or city yet.</p>;
    const unplaced = areas.length - placed.reduce((n, p) => n + p.parts.length, 0);

    return (
        <>
            <div className="relative h-[360px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                {!open && <MapView placed={placed} labelAll={false} zoomWithWheel={false} />}
                <Legend />
                <button type="button" onClick={() => { setTarget(null); setOpen(true); }}
                    className="absolute top-2 right-2 z-[400] inline-flex items-center gap-1.5 min-h-[36px] rounded-lg bg-white/95 dark:bg-slate-900/95 shadow px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white">
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" /> Larger map
                </button>
            </div>
            {unplaced > 0 && <p className="text-[11px] text-slate-500">{unplaced} area{unplaced === 1 ? '' : 's'} could not be placed on the map; they are in the table.</p>}

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-[min(1400px,96vw)] w-[96vw] h-[88vh] p-0 gap-0 overflow-hidden flex flex-col">
                    <DialogHeader className="px-5 py-3 border-b border-slate-200 dark:border-slate-800">
                        <DialogTitle>Where patients come from</DialogTitle>
                        <DialogDescription>Last 90 days, by pincode. Pick an area to zoom to it.</DialogDescription>
                    </DialogHeader>
                    <div className="flex-1 min-h-0 flex flex-col md:flex-row">
                        <div className="relative flex-1 min-h-[300px]">
                            {open && <MapView placed={placed} labelAll zoomWithWheel target={target} />}
                            <Legend />
                        </div>
                        <ol className="md:w-80 max-h-[38%] md:max-h-none overflow-y-auto border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                            {placed.map(({ a, c, parts }, i) => (
                                <li key={a.label}>
                                    <button type="button" onClick={() => setTarget({ c, key: a.label })}
                                        className={cn('w-full text-left px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-900', target?.key === a.label && 'bg-brand-50 dark:bg-brand-950/40')}>
                                        <span className="w-5 text-xs font-bold text-slate-500">{i + 1}</span>
                                        <span className="h-3 w-3 rounded-full shrink-0" style={{ background: growthColour(a.growthPercent) }} aria-hidden="true" />
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm font-semibold truncate">{parts.length > 1 ? `${shortName(a)} (${parts.length} areas)` : a.label}</span>
                                            <span className="block text-[11px] text-slate-500 truncate">{[a.district, a.state].filter(Boolean).join(', ') || growthWord(a.growthPercent)}</span>
                                        </span>
                                        <span className="text-right">
                                            <span className="block text-sm font-bold">{a.visits90Days}</span>
                                            <span className="block text-[10px] text-slate-500">next ~{a.nextMonthForecast}</span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ol>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
};
