import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, MapPin } from 'lucide-react';
import type { CivicAreaSummary, CivicMapPin, ComplaintStatus, Language } from '../types';
import { STATUS_LABELS, getTranslations } from '../i18n/translations';
import { CATEGORY_LABELS, CIVIC_CATEGORIES, getCategoryVisual, labelFor } from '../constants/civic';

interface CivicLeafletMapProps {
  mode: 'picker' | 'view' | 'pins' | 'areas';
  lat?: number | null;
  lng?: number | null;
  onSelectCoords?: (lat: number, lng: number) => void;
  pins?: CivicMapPin[];
  areas?: CivicAreaSummary[];
  selectedCategory?: string | null;
  showHeatLayer?: boolean;
  focusCoords?: { lat: number; lng: number; zoom?: number; areaKey?: string; seq?: number } | null;
  lang: Language;
  heightClass?: string;
}

const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946]; // Bengaluru Civic Center
const BHOPAL_CENTER: [number, number] = [23.2599, 77.4126]; // Bhopal fallback for areas mode when empty
const BHOPAL_ZOOM = 11;

function pinColor(status?: ComplaintStatus, isOverdue?: boolean): string {
  if (isOverdue && status !== 'Resolved') return '#b91c1c';
  switch (status) {
    case 'Resolved':
      return '#166534';
    case 'In Progress':
    case 'Assigned':
      return '#b45309';
    case 'Reopened':
      return '#b91c1c';
    case 'Under Review':
    case 'Submitted':
    default:
      return '#1b4332';
  }
}

function createPinIcon(color: string): L.DivIcon {
  return L.divIcon({
    className: 'jansetu-map-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);color:#ffffff;">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
        <circle cx="12" cy="10" r="3"></circle>
      </svg>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 26],
    popupAnchor: [0, -24],
  });
}

function describePieSlice(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const startRad = ((startAngleDeg - 90) * Math.PI) / 180;
  const endRad = ((endAngleDeg - 90) * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(startRad);
  const y1 = cy + radius * Math.sin(startRad);
  const x2 = cx + radius * Math.cos(endRad);
  const y2 = cy + radius * Math.sin(endRad);
  const largeArcFlag = endAngleDeg - startAngleDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2.toFixed(
    2
  )} ${y2.toFixed(2)} Z`;
}

function createAreaPieIcon(area: CivicAreaSummary, selectedCategory?: string | null): L.DivIcon {
  const size = Math.min(62, Math.max(34, Math.round(32 + Math.sqrt(Math.max(area.openCount, 0)) * 7)));
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - 2;
  const innerR = Math.max(9, Math.round(size * 0.27));

  const orderedEntries: Array<[string, number]> = [];
  const seen = new Set<string>();
  for (const cat of CIVIC_CATEGORIES) {
    const cnt = area.byCategory[cat] || 0;
    if (cnt > 0) {
      orderedEntries.push([cat, cnt]);
      seen.add(cat);
    }
  }
  for (const [cat, cnt] of Object.entries(area.byCategory)) {
    if (!seen.has(cat) && cnt > 0) {
      orderedEntries.push([cat, cnt]);
    }
  }

  const totalFromSlices = orderedEntries.reduce((sum, [, cnt]) => sum + cnt, 0);
  const displayCount = area.totalCount || totalFromSlices;
  const activeFilter = selectedCategory && selectedCategory !== 'All' ? selectedCategory : null;

  let slicesSvg = '';
  if (activeFilter) {
    const color = getCategoryVisual(activeFilter).color;
    slicesSvg = `<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="${color}" stroke="#ffffff" stroke-width="2" />`;
  } else if (orderedEntries.length <= 1 || totalFromSlices <= 0) {
    const singleColor =
      orderedEntries.length === 1 ? getCategoryVisual(orderedEntries[0][0]).color : '#6B7280';
    slicesSvg = `<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="${singleColor}" stroke="#ffffff" stroke-width="2" />`;
  } else {
    let currentAngle = 0;
    const paths: string[] = [];
    for (let idx = 0; idx < orderedEntries.length; idx += 1) {
      const [cat, cnt] = orderedEntries[idx];
      const sweep = idx === orderedEntries.length - 1 ? 360 - currentAngle : (cnt / totalFromSlices) * 360;
      const color = getCategoryVisual(cat).color;
      paths.push(
        `<path d="${describePieSlice(
          cx,
          cy,
          outerR,
          currentAngle,
          currentAngle + sweep
        )}" fill="${color}" stroke="#ffffff" stroke-width="1" />`
      );
      currentAngle += sweep;
    }
    slicesSvg = `${paths.join('')}<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="none" stroke="#ffffff" stroke-width="2" />`;
  }

  const fontSize = displayCount >= 100 ? 10 : size >= 46 ? 12 : 11;
  const ringColor = area.overdueCount > 0 ? '#b91c1c' : '#1b4332';

  return L.divIcon({
    className: 'jansetu-area-pie-marker',
    html: `<div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 2px 5px rgba(0,0,0,0.32));">
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
        ${slicesSvg}
        <circle cx="${cx}" cy="${cy}" r="${innerR}" fill="#ffffff" stroke="${ringColor}" stroke-width="1.5" />
        <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="${fontSize}" font-weight="700" font-family="ui-sans-serif, system-ui, sans-serif" fill="#111827">${displayCount}</text>
      </svg>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [cx, cy],
    popupAnchor: [0, -cy + 4],
  });
}

function buildAreaPopupHtml(area: CivicAreaSummary, lang: Language): string {
  const t = getTranslations(lang);
  const am = t.areaMap;

  const catEntries: Array<[string, number]> = [];
  const seen = new Set<string>();
  for (const cat of CIVIC_CATEGORIES) {
    const cnt = area.byCategory[cat] || 0;
    if (cnt > 0) {
      catEntries.push([cat, cnt]);
      seen.add(cat);
    }
  }
  for (const [cat, cnt] of Object.entries(area.byCategory)) {
    if (!seen.has(cat) && cnt > 0) {
      catEntries.push([cat, cnt]);
    }
  }

  const categoryRowsHtml = catEntries
    .map(([cat, cnt]) => {
      const visual = getCategoryVisual(cat);
      const label = labelFor(CATEGORY_LABELS, cat, lang);
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;padding:2px 0;">
        <span style="display:inline-flex;align-items:center;gap:5px;color:#1f2937;">
          <span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background:${visual.color};flex-shrink:0;"></span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${visual.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">${visual.svgInner}</svg>
          <span>${escapeHtml(label)}</span>
        </span>
        <strong style="color:#111827;font-variant-numeric:tabular-nums;">${cnt}</strong>
      </div>`;
    })
    .join('');

  return `
    <div style="min-width:220px;max-width:270px;font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.35;">
      <div style="font-size:13px;font-weight:700;color:#1b4332;margin-bottom:6px;">${escapeHtml(
        area.area
      )}</div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-bottom:8px;text-align:center;">
        <div style="background:#f3f4f6;border-radius:4px;padding:4px 6px;">
          <div style="font-size:10px;color:#4b5563;">${escapeHtml(am.openLabel)}</div>
          <div style="font-size:13px;font-weight:700;color:#1b4332;font-variant-numeric:tabular-nums;">${
            area.openCount
          }</div>
        </div>
        <div style="background:#fef2f2;border-radius:4px;padding:4px 6px;">
          <div style="font-size:10px;color:#991b1b;">${escapeHtml(am.overdueLabel)}</div>
          <div style="font-size:13px;font-weight:700;color:#b91c1c;font-variant-numeric:tabular-nums;">${
            area.overdueCount
          }</div>
        </div>
        <div style="background:#f0fdf4;border-radius:4px;padding:4px 6px;">
          <div style="font-size:10px;color:#166534;">${escapeHtml(am.resolvedLabel)}</div>
          <div style="font-size:13px;font-weight:700;color:#166534;font-variant-numeric:tabular-nums;">${
            area.resolvedCount
          }</div>
        </div>
      </div>
      <div style="border-top:1px solid #e5e7eb;padding-top:6px;">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#6b7280;margin-bottom:3px;">${escapeHtml(
          am.categoryBreakdown
        )}</div>
        ${categoryRowsHtml}
      </div>
    </div>
  `;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

class CivicHeatCanvasLayer extends L.Layer {
  private canvas: HTMLCanvasElement | null = null;
  private points: Array<{ lat: number; lng: number; weight: number }> = [];

  constructor(points: Array<{ lat: number; lng: number; weight: number }>) {
    super();
    this.points = points;
  }

  setPoints(points: Array<{ lat: number; lng: number; weight: number }>) {
    this.points = points;
    this.redraw();
  }

  onAdd(map: L.Map): this {
    this._map = map;
    const canvas = L.DomUtil.create('canvas', 'leaflet-layer pointer-events-none') as HTMLCanvasElement;
    canvas.style.position = 'absolute';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '250';
    this.canvas = canvas;
    map.getPanes().overlayPane.appendChild(canvas);
    map.on('moveend zoomend resize', this.redraw, this);
    this.redraw();
    return this;
  }

  onRemove(map: L.Map): this {
    map.off('moveend zoomend resize', this.redraw, this);
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    return this;
  }

  private redraw = () => {
    const map = this._map;
    const canvas = this.canvas;
    if (!map || !canvas) return;

    const size = map.getSize();
    const topLeft = map.containerPointToLayerPoint([0, 0]);
    L.DomUtil.setPosition(canvas, topLeft);
    canvas.width = size.x;
    canvas.height = size.y;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, size.x, size.y);

    const radius = Math.max(30, Math.min(54, Math.round(map.getZoom() * 3.4)));
    for (const pt of this.points) {
      const p = map.latLngToContainerPoint([pt.lat, pt.lng]);
      const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, radius);
      const alpha = Math.min(0.85, 0.35 + pt.weight * 0.25);
      grad.addColorStop(0, `rgba(185, 28, 28, ${alpha})`);
      grad.addColorStop(0.45, `rgba(217, 119, 6, ${alpha * 0.65})`);
      grad.addColorStop(0.8, `rgba(245, 158, 11, ${alpha * 0.25})`);
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };
}

export function CivicLeafletMap({
  mode,
  lat,
  lng,
  onSelectCoords,
  pins = [],
  areas = [],
  selectedCategory = null,
  showHeatLayer = false,
  focusCoords = null,
  lang,
  heightClass = 'h-72',
}: CivicLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<CivicHeatCanvasLayer | null>(null);
  const areaMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const focusCoordsRef = useRef(focusCoords);
  focusCoordsRef.current = focusCoords;
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const hasPointCoords = typeof lat === 'number' && typeof lng === 'number';
    const initialCenter: [number, number] = hasPointCoords
      ? [lat as number, lng as number]
      : mode === 'areas' && areas.length === 0
      ? BHOPAL_CENTER
      : DEFAULT_CENTER;
    const initialZoom = hasPointCoords ? 14 : mode === 'areas' && areas.length === 0 ? BHOPAL_ZOOM : 12;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      scrollWheelZoom: mode !== 'view',
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 80);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(timer);
      resizeObserver?.disconnect();
      if (heatLayerRef.current) {
        map.removeLayer(heatLayerRef.current);
        heatLayerRef.current = null;
      }
      areaMarkersRef.current.clear();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Picker click handler
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode !== 'picker' || !onSelectCoords) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      setGeoError(null);
      onSelectCoords(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    };
    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [mode, onSelectCoords]);

  // Focus coordinates handler (Hotspots row or Ranked Area row)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCoords) return;
    map.invalidateSize();
    map.setView([focusCoords.lat, focusCoords.lng], focusCoords.zoom ?? 14, { animate: true });
    let popupTimer: number | undefined;
    if (focusCoords.areaKey) {
      const marker = areaMarkersRef.current.get(focusCoords.areaKey);
      if (marker) {
        popupTimer = window.setTimeout(() => {
          marker.openPopup();
        }, 120);
      }
    }
    return () => {
      if (popupTimer !== undefined) {
        window.clearTimeout(popupTimer);
      }
    };
  }, [focusCoords]);

  // Sync markers and optional privacy-limited heat layer
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    areaMarkersRef.current.clear();

    if (mode === 'picker' || mode === 'view') {
      if (heatLayerRef.current) {
        map.removeLayer(heatLayerRef.current);
        heatLayerRef.current = null;
      }
      if (typeof lat === 'number' && typeof lng === 'number') {
        const marker = L.marker([lat, lng], {
          icon: createPinIcon('#1b4332'),
          draggable: mode === 'picker',
        });
        if (mode === 'picker' && onSelectCoords) {
          marker.on('dragend', () => {
            const pos = marker.getLatLng();
            onSelectCoords(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
          });
        }
        marker.addTo(group);
        map.setView([lat, lng], Math.max(map.getZoom(), 14));
      }
      return;
    }

    if (mode === 'areas') {
      if (heatLayerRef.current) {
        map.removeLayer(heatLayerRef.current);
        heatLayerRef.current = null;
      }
      const bounds: Array<[number, number]> = [];
      for (const area of areas) {
        if (typeof area.lat !== 'number' || typeof area.lng !== 'number') continue;
        bounds.push([area.lat, area.lng]);
        const marker = L.marker([area.lat, area.lng], {
          icon: createAreaPieIcon(area, selectedCategory),
        })
          .bindPopup(buildAreaPopupHtml(area, lang), { maxWidth: 290 })
          .addTo(group);
        areaMarkersRef.current.set(area.areaKey, marker);
      }

      map.invalidateSize();
      if (bounds.length === 0) {
        map.setView(BHOPAL_CENTER, BHOPAL_ZOOM);
      } else if (!focusCoordsRef.current) {
        map.fitBounds(bounds, { padding: [42, 42], maxZoom: 14 });
      }
      return;
    }

    if (mode === 'pins') {
      const bounds: Array<[number, number]> = [];
      for (const pin of pins) {
        if (typeof pin.lat !== 'number' || typeof pin.lng !== 'number') continue;
        bounds.push([pin.lat, pin.lng]);
        const statusLabel = STATUS_LABELS[pin.status]?.[lang] ?? pin.status;
        const categoryLabel = labelFor(CATEGORY_LABELS, pin.category, lang);
        const protoTag = pin.isPrototype
          ? `<span style="display:inline-block;margin-left:6px;padding:1px 6px;border-radius:4px;background:#fef3c7;color:#92400e;font-size:10px;font-weight:600;">${
              lang === 'hi' ? 'प्रोटोटाइप' : 'Prototype'
            }</span>`
          : '';
        const overdueTag =
          pin.isOverdue && pin.status !== 'Resolved'
            ? `<span style="display:inline-block;margin-left:6px;padding:1px 6px;border-radius:4px;background:#fee2e2;color:#991b1b;font-size:10px;font-weight:700;">${
                lang === 'hi' ? 'विलंबित (SLA)' : 'OVERDUE'
              }</span>`
            : '';
        const popupHtml = `
          <div style="min-width:190px;font-family:sans-serif;line-height:1.4;">
            <div style="font-size:11px;font-weight:700;color:#1b4332;font-family:monospace;">#${escapeHtml(
              pin.referenceNo
            )}${protoTag}${overdueTag}</div>
            <div style="font-size:13px;font-weight:700;margin:3px 0;color:#111827;">${escapeHtml(
              pin.title
            )}</div>
            <div style="font-size:11px;color:#4b5563;">${escapeHtml(categoryLabel)}</div>
            <div style="font-size:11px;color:#4b5563;">${escapeHtml(pin.generalArea)}</div>
            <div style="font-size:11px;font-weight:600;margin-top:4px;color:#92400e;">${escapeHtml(
              statusLabel
            )}</div>
          </div>
        `;
        L.marker([pin.lat, pin.lng], {
          icon: createPinIcon(pinColor(pin.status, pin.isOverdue)),
        })
          .bindPopup(popupHtml)
          .addTo(group);
      }

      if (showHeatLayer) {
        const heatPoints = pins
          .filter((p) => p.status !== 'Resolved' && typeof p.lat === 'number' && typeof p.lng === 'number')
          .map((p) => ({
            lat: Number(p.lat.toFixed(3)),
            lng: Number(p.lng.toFixed(3)),
            weight: p.isOverdue ? 1.6 : 1,
          }));
        if (!heatLayerRef.current) {
          heatLayerRef.current = new CivicHeatCanvasLayer(heatPoints).addTo(map);
        } else {
          heatLayerRef.current.setPoints(heatPoints);
        }
      } else if (heatLayerRef.current) {
        map.removeLayer(heatLayerRef.current);
        heatLayerRef.current = null;
      }

      if (bounds.length > 0 && !focusCoordsRef.current) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      }
    }
  }, [mode, lat, lng, pins, areas, selectedCategory, showHeatLayer, lang, onSelectCoords]);

  const handleLocateMe = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError(
        lang === 'hi'
          ? 'आपके ब्राउज़र में स्थान सेवा उपलब्ध नहीं है। कृपया मानचित्र पर क्लिक करें।'
          : 'Geolocation is not supported in this browser. Please click on the map to drop a pin.'
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        onSelectCoords?.(nextLat, nextLng);
        mapRef.current?.setView([nextLat, nextLng], 15);
      },
      () => {
        setLocating(false);
        setGeoError(
          lang === 'hi'
            ? 'वर्तमान स्थान प्राप्त नहीं हो सका। कृपया मानचित्र पर क्लिक करके पिन लगाएं।'
            : 'Unable to access current location. Please click directly on the map or enter an address.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2">
      {mode === 'picker' && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-on-surface-variant flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>
              {lang === 'hi'
                ? 'मानचित्र पर क्लिक करें या पिन खींचकर सटीक स्थान चुनें'
                : 'Click on the map or drag the pin to mark the complaint location'}
            </span>
          </span>
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-outline-variant/80 bg-surface-container-lowest text-primary font-semibold hover:bg-surface-container cursor-pointer disabled:opacity-50"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>
              {locating
                ? lang === 'hi'
                  ? 'खोजा जा रहा है...'
                  : 'Locating...'
                : lang === 'hi'
                ? 'मेरा वर्तमान स्थान उपयोग करें'
                : 'Use Current Location'}
            </span>
          </button>
        </div>
      )}

      {geoError && (
        <div className="px-3 py-2 rounded bg-error-container/50 border border-error/30 text-xs text-on-error-container">
          {geoError}
        </div>
      )}

      <div
        ref={containerRef}
        className={`w-full ${heightClass} rounded-lg border border-outline-variant/70 overflow-hidden bg-surface-container z-0`}
        aria-label={lang === 'hi' ? 'नागरिक स्थान मानचित्र' : 'Civic location map'}
      />

      {mode === 'picker' && typeof lat === 'number' && typeof lng === 'number' && (
        <div className="text-[11px] font-mono text-on-surface-variant tabular-nums">
          {lang === 'hi' ? 'चयनित निर्देशांक' : 'Selected Coordinates'}: {lat.toFixed(5)},{' '}
          {lng.toFixed(5)}
        </div>
      )}
    </div>
  );
}
