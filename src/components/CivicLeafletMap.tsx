import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, MapPin } from 'lucide-react';
import type { CivicMapPin, ComplaintStatus, Language } from '../types';
import { STATUS_LABELS } from '../i18n/translations';
import { CATEGORY_LABELS, labelFor } from '../constants/civic';

interface CivicLeafletMapProps {
  mode: 'picker' | 'view' | 'pins';
  lat?: number | null;
  lng?: number | null;
  onSelectCoords?: (lat: number, lng: number) => void;
  pins?: CivicMapPin[];
  showHeatLayer?: boolean;
  focusCoords?: { lat: number; lng: number; zoom?: number } | null;
  lang: Language;
  heightClass?: string;
}

const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946]; // Bengaluru Civic Center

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
  showHeatLayer = false,
  focusCoords = null,
  lang,
  heightClass = 'h-72',
}: CivicLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<CivicHeatCanvasLayer | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      typeof lat === 'number' && typeof lng === 'number' ? [lat, lng] : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: typeof lat === 'number' && typeof lng === 'number' ? 14 : 12,
      scrollWheelZoom: mode !== 'view',
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      if (heatLayerRef.current) {
        map.removeLayer(heatLayerRef.current);
        heatLayerRef.current = null;
      }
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

  // Focus coordinates handler (for clicking a Hotspot row)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCoords) return;
    map.setView([focusCoords.lat, focusCoords.lng], focusCoords.zoom ?? 14, { animate: true });
  }, [focusCoords]);

  // Sync markers and optional privacy-limited heat layer
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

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

      if (bounds.length > 0 && !focusCoords) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      }
    }
  }, [mode, lat, lng, pins, showHeatLayer, focusCoords, lang, onSelectCoords]);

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
