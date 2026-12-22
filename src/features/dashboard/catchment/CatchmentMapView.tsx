import React, { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { circleRing, formatDistance, MAX_KM, NO_PATIENTS, SHADES, type Unit } from './catchmentMath';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;
const RINGS_KM = [10, 25, 50, 100, 160];

export interface MapArea {
  key: string;
  name: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  count: number;
  inside: boolean;
  /** Shown on the map without pointing at it. */
  labelled: boolean;
  /** Lines for the pop-up shown when pointing at it. */
  details: string[];
  /** Drawn as a shaded outline instead of a bubble. */
  shaped?: boolean;
}

/** Block outlines to shade. Each feature's properties: key, step (-1 for no patients, else 0 to 4), inside, selected, details (JSON lines). */
export type ShadedBlocks = GeoJSON.FeatureCollection;

interface Props {
  hospital: [number, number];
  hospitalName: string;
  areas: MapArea[];
  radiusKm: number;
  unit: Unit;
  selectedKey: string | null;
  onSelect: (key: string) => void;
  blocks?: ShadedBlocks | null;
}

type Collection = GeoJSON.FeatureCollection;
const collection = (features: GeoJSON.Feature[]): Collection => ({ type: 'FeatureCollection', features });

/**
 * The catchment map on Mapbox, with India's worldview so national borders follow India's
 * requirements. Draws the distance circle, faint rings, a flow line from each place inside the
 * circle to the hospital, and a bubble per place sized by its count. Blocks with an official outline are shaded by count
 * instead of drawn as a bubble. Patient names never reach
 * the map: places carry counts only.
 */
export const CatchmentMapView: React.FC<Props> = ({ hospital, hospitalName, areas, radiusKm, unit, selectedKey, onSelect, blocks }) => {
  const box = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const ready = useRef(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const radiusRef = useRef(radiusKm);
  radiusRef.current = radiusKm;
  const [lat, lng] = hospital;

  const data = useRef<{ blocks: Collection; circle: Collection; rings: Collection; flows: Collection; areas: Collection; hospital: Collection }>();
  const maxCount = Math.max(1, ...areas.map(a => a.count));
  data.current = {
    blocks: blocks ?? collection([]),
    circle: collection(radiusKm > 0 ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circleRing(lat, lng, radiusKm)] } }] : []),
    rings: collection(RINGS_KM.filter(k => k <= MAX_KM).flatMap(k => [
      { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: circleRing(lat, lng, k) } } as GeoJSON.Feature,
      { type: 'Feature', properties: { label: formatDistance(k, unit) }, geometry: { type: 'Point', coordinates: circleRing(lat, lng, k, 4)[1] } } as GeoJSON.Feature,
    ])),
    flows: collection(areas.filter(a => a.inside && a.count > 0).map(a => ({
      type: 'Feature', properties: { w: 1 + (a.count / maxCount) * 9 },
      geometry: { type: 'LineString', coordinates: [[a.longitude, a.latitude], [lng, lat]] },
    }))),
    areas: collection(areas.map(a => ({
      type: 'Feature',
      properties: {
        key: a.key, r: 4 + Math.sqrt(a.count / maxCount) * 18, inside: a.inside, selected: a.key === selectedKey, shaped: !!a.shaped,
        label: a.labelled || a.key === selectedKey ? a.name : '', details: JSON.stringify([a.name, ...a.details]),
      },
      geometry: { type: 'Point', coordinates: [a.longitude, a.latitude] },
    }))),
    hospital: collection([{ type: 'Feature', properties: { name: hospitalName }, geometry: { type: 'Point', coordinates: [lng, lat] } }]),
  };

  // The map itself, once.
  useEffect(() => {
    if (!MAPBOX_TOKEN || !box.current || mapRef.current) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;
    const map = new mapboxgl.Map({
      container: box.current,
      style: 'mapbox://styles/mapbox/light-v11',
      center: [lng, lat],
      zoom: 8,
      worldview: 'IN',
    });
    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new mapboxgl.AttributionControl({ customAttribution: 'Patient counts: 1HMS' }));

    const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false, offset: 12 });
    map.on('load', () => {
      const d = data.current!;
      map.addSource('blocks', { type: 'geojson', data: d.blocks });
      map.addSource('circle', { type: 'geojson', data: d.circle });
      // Block outlines go under everything else: shaded by count inside the circle, grey outside it.
      map.addLayer({
        id: 'blocks-fill', type: 'fill', source: 'blocks',
        paint: {
          'fill-color': ['case', ['<', ['get', 'step'], 0], NO_PATIENTS, ['!', ['get', 'inside']], '#e2e8f0',
            ['match', ['get', 'step'], 0, SHADES[0], 1, SHADES[1], 2, SHADES[2], 3, SHADES[3], SHADES[4]]],
          'fill-opacity': ['case', ['get', 'inside'], 0.78, 0.55],
        },
      });
      map.addLayer({
        id: 'blocks-line', type: 'line', source: 'blocks',
        paint: {
          'line-color': ['case', ['get', 'selected'], '#111827', '#94a3b8'],
          'line-width': ['case', ['get', 'selected'], 2.5, 0.6],
        },
      });
      map.addSource('rings', { type: 'geojson', data: d.rings });
      map.addSource('flows', { type: 'geojson', data: d.flows });
      map.addSource('areas', { type: 'geojson', data: d.areas });
      map.addSource('hospital', { type: 'geojson', data: d.hospital });
      map.addLayer({ id: 'circle-fill', type: 'fill', source: 'circle', paint: { 'fill-color': '#4f46e5', 'fill-opacity': 0.07 } });
      map.addLayer({ id: 'circle-line', type: 'line', source: 'circle', paint: { 'line-color': '#4f46e5', 'line-width': 2 } });
      map.addLayer({ id: 'rings', type: 'line', source: 'rings', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#94a3b8', 'line-width': 1, 'line-dasharray': [2, 3] } });
      map.addLayer({
        id: 'ring-labels', type: 'symbol', source: 'rings', filter: ['==', ['geometry-type'], 'Point'],
        layout: { 'text-field': ['get', 'label'], 'text-size': 11 }, paint: { 'text-color': '#475569', 'text-halo-color': '#ffffff', 'text-halo-width': 2 },
      });
      map.addLayer({ id: 'flows', type: 'line', source: 'flows', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#a5b4fc', 'line-opacity': 0.7, 'line-width': ['get', 'w'] } });
      map.addLayer({
        id: 'areas', type: 'circle', source: 'areas', filter: ['!', ['get', 'shaped']],
        paint: {
          'circle-radius': ['get', 'r'],
          'circle-color': ['case', ['get', 'inside'], '#4f46e5', '#cbd5e1'],
          'circle-opacity': ['case', ['get', 'inside'], 0.8, 0.9],
          'circle-stroke-color': ['case', ['get', 'selected'], '#111827', '#ffffff'],
          'circle-stroke-width': ['case', ['get', 'selected'], 3, 1.5],
        },
      });
      map.addLayer({
        id: 'area-labels', type: 'symbol', source: 'areas', filter: ['!=', ['get', 'label'], ''],
        layout: { 'text-field': ['get', 'label'], 'text-size': 12, 'text-offset': [0, -1.6], 'text-anchor': 'bottom', 'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'] },
        paint: { 'text-color': '#1e1b4b', 'text-halo-color': '#ffffff', 'text-halo-width': 2 },
      });
      map.addLayer({ id: 'hospital', type: 'circle', source: 'hospital', paint: { 'circle-radius': 9, 'circle-color': '#111827', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 } });
      map.addLayer({
        id: 'hospital-label', type: 'symbol', source: 'hospital',
        layout: { 'text-field': ['get', 'name'], 'text-size': 12, 'text-offset': [0, 1.4], 'text-anchor': 'top', 'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'] },
        paint: { 'text-color': '#111827', 'text-halo-color': '#ffffff', 'text-halo-width': 2 },
      });
      ready.current = true;
      fit(map, lat, lng, radiusRef.current);
    });

    const show = (e: mapboxgl.MapLayerMouseEvent) => {
      map.getCanvas().style.cursor = 'pointer';
      const f = e.features?.[0];
      if (!f) return;
      let lines: string[] = [];
      try { lines = JSON.parse(String(f.properties?.details ?? '[]')); } catch { lines = []; }
      // Text nodes only: names come from patient records.
      const el = document.createElement('div');
      el.style.font = '13px Inter, system-ui, sans-serif';
      lines.forEach((line, i) => {
        const p = document.createElement('p');
        p.textContent = line;
        p.style.margin = i === 0 ? '0 0 4px' : '0';
        if (i === 0) p.style.fontWeight = '600';
        el.appendChild(p);
      });
      const at = f.geometry.type === 'Point' ? (f.geometry.coordinates as [number, number]) : e.lngLat;
      popup.setLngLat(at).setDOMContent(el).addTo(map);
    };
    const hide = () => { map.getCanvas().style.cursor = ''; popup.remove(); };
    const pick = (e: mapboxgl.MapLayerMouseEvent) => {
      const key = e.features?.[0]?.properties?.key;
      if (typeof key === 'string') onSelectRef.current(key);
    };
    (['areas', 'blocks-fill'] as const).forEach(layer => {
      map.on('mouseenter', layer, show);
      map.on('mousemove', layer, show);
      map.on('mouseleave', layer, hide);
      map.on('click', layer, pick);
    });

    return () => { ready.current = false; map.remove(); mapRef.current = null; };
    // The map is made once; data and the circle are pushed in below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // New data: push it into the sources.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready.current || !data.current) return;
    const d = data.current;
    (Object.keys(d) as (keyof typeof d)[]).forEach(id => (map.getSource(id) as mapboxgl.GeoJSONSource | undefined)?.setData(d[id]));
  });

  // A new circle: fit the map to it.
  useEffect(() => {
    const map = mapRef.current;
    if (map && ready.current) fit(map, lat, lng, radiusKm);
  }, [lat, lng, radiusKm]);

  if (!MAPBOX_TOKEN) {
    return (
      <div className="flex h-[480px] items-center justify-center rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-600 dark:bg-slate-800/40 dark:text-slate-300">
        The map needs the Mapbox key (VITE_MAPBOX_TOKEN) in this build. The numbers and the table still work.
      </div>
    );
  }
  return <div ref={box} role="region" aria-label="Map of where patients live, with the distance circle around the hospital" className="h-[520px] w-full overflow-hidden rounded-xl" />;
};

function fit(map: mapboxgl.Map, lat: number, lng: number, km: number) {
  if (km <= 0) { map.easeTo({ center: [lng, lat], zoom: 11 }); return; }
  const ring = circleRing(lat, lng, km, 4);
  const lngs = ring.map(p => p[0]);
  const lats = ring.map(p => p[1]);
  map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 32, duration: 400 });
}
