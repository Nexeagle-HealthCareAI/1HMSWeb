import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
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
    useEffect(() => {
        if (points.length === 1) map.setView(points[0], 12);
        else if (points.length > 1) map.fitBounds(points, { padding: [30, 30] });
    }, [map, points]);
    return null;
};

export const growthColour = (g: number | null) => (g == null ? '#64748B' : g >= 5 ? '#1D4ED8' : g <= -5 ? '#EA580C' : '#94A3B8');

export const AreaMap: React.FC<{ areas: GrowthArea[] }> = ({ areas }) => {
    const coords = useAreaCoords(areas);
    const placed = useMemo(() => areas
        .map(a => ({ a, c: a.latitude != null && a.longitude != null ? [a.latitude, a.longitude] as [number, number] : coords[queryFor(a)] }))
        .filter((x): x is { a: GrowthArea; c: [number, number] } => !!x.c), [areas, coords]);

    if (areas.length === 0) return <p className="text-sm text-slate-500 py-8 text-center">No patient addresses with a pincode or city yet.</p>;

    const max = Math.max(1, ...areas.map(a => a.visits90Days));
    return (
        <div className="h-[340px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <MapContainer center={[22.5, 82]} zoom={5} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
                <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <FitTo points={placed.map(p => p.c)} />
                {placed.map(({ a, c }) => (
                    <CircleMarker key={a.label} center={c} radius={6 + Math.sqrt(a.visits90Days / max) * 22}
                        pathOptions={{ color: growthColour(a.growthPercent), fillColor: growthColour(a.growthPercent), fillOpacity: 0.55, weight: 1.5 }}>
                        <Tooltip>
                            <b>{a.label}</b><br />{a.visits90Days} visits, {a.patients90Days} patients in 90 days
                            {a.growthPercent != null && <><br />{a.growthPercent > 0 ? '+' : ''}{a.growthPercent}% on the 90 days before</>}
                            {a.topSpecialty && <><br />Mostly {a.topSpecialty}</>}
                        </Tooltip>
                    </CircleMarker>
                ))}
            </MapContainer>
        </div>
    );
};
