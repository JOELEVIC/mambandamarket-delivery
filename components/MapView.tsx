'use client';

// One map for the portal: Map 0 places drawn as dots on OpenStreetMap tiles.
// MapLibre loads only when a map is on screen (it is ~800 KB), and the style
// is OpenFreeMap's dark one unless NEXT_PUBLIC_MAP_STYLE_URL says otherwise.
// Map data © OpenStreetMap contributors.

import React, { useEffect, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as MlMap, GeoJSONSource, MapLayerMouseEvent } from 'maplibre-gl';
import { useTheme } from '@/lib/theme';

export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  color: string;
  label?: string;
  /** Radius in px at zoom 12. */
  size?: number;
};

export type MapHub = { id: string; name: string; lat: number; lng: number };

// One basemap per theme; the dots keep their colours, outlines follow the theme.
const STYLE = {
  dark: process.env.NEXT_PUBLIC_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/dark',
  light: process.env.NEXT_PUBLIC_MAP_STYLE_URL_LIGHT || 'https://tiles.openfreemap.org/styles/positron',
};
const INK = { dark: { ink: '#f4f6ef', bg: '#07080f' }, light: { ink: '#12141c', bg: '#ffffff' } };
const DOUALA: [number, number] = [9.73, 4.05];

function toGeo(points: MapPoint[]) {
  return {
    type: 'FeatureCollection' as const,
    features: points.map((p) => ({
      type: 'Feature' as const,
      id: p.id,
      properties: { id: p.id, color: p.color, label: p.label ?? '', size: p.size ?? 6 },
      geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
    })),
  };
}

export default function MapView({
  points, hubs = [], selected, onSelect, className = 'h-[60vh]', fitKey,
}: {
  points: MapPoint[];
  hubs?: MapHub[];
  selected?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
  /** Change it to re-fit the view to the points (e.g. when filters change). */
  fitKey?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const theme = useTheme();
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);

  useEffect(() => {
    let dead = false;
    let m: MlMap | null = null;
    const c = INK[theme];
    void import('maplibre-gl').then(({ default: ml }) => {
      if (dead || !box.current) return;
      m = new ml.Map({ container: box.current, style: STYLE[theme], center: DOUALA, zoom: 11, attributionControl: { compact: true } });
      m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
      m.on('error', (e) => { if (String(e?.error?.message ?? '').includes('style')) setFailed(true); });
      // style.load, not load: 'load' waits for every tile, which on a slow line is seconds.
      m.once('style.load', () => {
        if (!m) return;
        m.addSource('pts', { type: 'geojson', data: toGeo([]) });
        m.addSource('hubs', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({
          id: 'pts', type: 'circle', source: 'pts',
          paint: {
            'circle-color': ['get', 'color'],
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, ['*', ['get', 'size'], 0.5], 12, ['get', 'size'], 15, ['*', ['get', 'size'], 1.8]],
            'circle-stroke-color': c.bg,
            'circle-stroke-width': 1,
            'circle-opacity': 0.9,
          },
        });
        m.addLayer({
          id: 'pts-sel', type: 'circle', source: 'pts', filter: ['==', ['get', 'id'], ''],
          paint: { 'circle-color': 'rgba(0,0,0,0)', 'circle-radius': 14, 'circle-stroke-color': c.ink, 'circle-stroke-width': 2 },
        });
        m.addLayer({
          id: 'pts-label', type: 'symbol', source: 'pts', minzoom: 12.5,
          layout: { 'text-field': ['get', 'label'], 'text-size': 11, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-optional': true },
          paint: { 'text-color': c.ink, 'text-halo-color': c.bg, 'text-halo-width': 1.2 },
        });
        m.addLayer({
          id: 'hubs', type: 'circle', source: 'hubs',
          paint: { 'circle-color': '#c9ee0a', 'circle-radius': 8, 'circle-stroke-color': '#0a0b10', 'circle-stroke-width': 3 },
        });
        m.on('click', 'pts', (e: MapLayerMouseEvent) => { const id = e.features?.[0]?.properties?.id; if (id) onSelectRef.current?.(String(id)); });
        m.on('mouseenter', 'pts', () => { if (m) m.getCanvas().style.cursor = 'pointer'; });
        m.on('mouseleave', 'pts', () => { if (m) m.getCanvas().style.cursor = ''; });
        map.current = m;
        setReady(true);
      });
    }).catch(() => setFailed(true));
    return () => { dead = true; m?.remove(); map.current = null; setReady(false); };
    // A new basemap when the theme changes: rebuild, the data effects re-run on `ready`.
  }, [theme]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    (m.getSource('pts') as GeoJSONSource | undefined)?.setData(toGeo(points));
    (m.getSource('hubs') as GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: hubs.filter((h) => h.lat != null && h.lng != null).map((h) => ({ type: 'Feature', properties: { name: h.name }, geometry: { type: 'Point', coordinates: [h.lng, h.lat] } })),
    });
  }, [ready, points, hubs]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !points.length) return;
    let w = 180, s = 90, e = -180, n = -90;
    for (const p of points) { w = Math.min(w, p.lng); e = Math.max(e, p.lng); s = Math.min(s, p.lat); n = Math.max(n, p.lat); }
    if (w === e && s === n) m.easeTo({ center: [w, s], zoom: 14 });
    else m.fitBounds([[w, s], [e, n]], { padding: 40, maxZoom: 15, duration: 400 });
    // Only when the caller says the set changed, not on every price edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fitKey]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    m.setFilter('pts-sel', ['==', ['get', 'id'], selected ?? '']);
    const p = selected ? points.find((x) => x.id === selected) : null;
    if (p) m.easeTo({ center: [p.lng, p.lat], zoom: Math.max(m.getZoom(), 13.5), duration: 400 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selected]);

  return (
    <div className={`relative rounded-2xl overflow-hidden border border-line bg-p2 ${className}`}>
      <div ref={box} className="absolute inset-0" />
      {!ready && !failed && <div className="absolute inset-0 flex items-center justify-center text-sm text-mute">Loading map…</div>}
      {failed && <div className="absolute inset-0 flex items-center justify-center text-sm text-mute p-6 text-center">The map couldn’t load. The list still works.</div>}
    </div>
  );
}
