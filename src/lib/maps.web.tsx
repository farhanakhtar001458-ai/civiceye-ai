/**
 * Web platform map — Metro resolves this file instead of maps.ts when
 * bundling for web (react-native-maps is native-only and crashes
 * react-native-web at module load).
 *
 * Provider strategy:
 * - Google Maps JS API when EXPO_PUBLIC_GOOGLE_MAPS_API_KEY is set
 *   (real pan/zoom, Google tiles). We only switch to Google after its
 *   `tilesloaded` event fires — an invalid/missing key silently keeps the
 *   fallback below, so the map is NEVER broken.
 * - Geoapify raster tiles when EXPO_PUBLIC_GEOAPIFY_API_KEY is set
 *   (styled OSM, see lib/mapTiles.ts); plain OpenStreetMap otherwise.
 *   Both fallbacks are zero-dependency and key-optional.
 *
 * The component surface matches native maps.tsx: MapView, Marker, UrlTile,
 * PROVIDER_DEFAULT — app/(tabs)/map.tsx is provider-agnostic.
 *
 * Report markers stay React overlays (photo thumbnails + press handlers)
 * projected onto the tile grid / Google view with web-mercator math.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { tileUrl, TILE_ATTRIBUTION } from './mapTiles';

export const PROVIDER_DEFAULT = 'default';

/** Public by design (baked into the web bundle at build time). */
const GOOGLE_KEY = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '').trim();

interface Region {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

interface MapViewProps {
  style?: ViewStyle | ViewStyle[];
  region?: Region;
  onPress?: () => void;
  onRegionChange?: (region: Region, details?: { isGesture?: boolean }) => void;
  /** Fired after user pan/zoom settles so the parent can persist the view. */
  onRegionChangeComplete?: (region: Region, details?: { isGesture?: boolean }) => void;
  onPanDrag?: () => void;
  showsUserLocation?: boolean;
  showsMyLocationButton?: boolean;
  scrollEnabled?: boolean;
  zoomEnabled?: boolean;
  zoomTapEnabled?: boolean;
  pitchEnabled?: boolean;
  rotateEnabled?: boolean;
  loadingEnabled?: boolean;
  loadingBackgroundColor?: string;
  provider?: string;
  children?: React.ReactNode;
}

export interface MarkerProps {
  coordinate: { latitude: number; longitude: number };
  title?: string;
  description?: string;
  onPress?: () => void;
  tracksViewChanges?: boolean;
  children?: React.ReactNode;
}

/** Ignored — tiles come from Google (with key) or OSM (fallback). */
export function UrlTile(_props: {
  urlTemplate?: string;
  maximumZ?: number;
  flipY?: boolean;
}): null {
  return null;
}

/** Marker is intercepted by MapView and projected onto the tile grid. */
export function Marker(_props: MarkerProps): null {
  return null;
}

const TILE = 256;
const DEFAULT_REGION: Region = {
  latitude: 23.2599,
  longitude: 77.4126,
  latitudeDelta: 0.2,
  longitudeDelta: 0.2,
};

/** Web-mercator projection to global pixel coordinates at a given zoom. */
function toPx(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = TILE * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale;
  return { x, y };
}

/** Inverse Web-Mercator projection used to keep zoom gestures anchored. */
function fromPx(x: number, y: number, zoom: number): { lat: number; lng: number } {
  const worldSize = TILE * Math.pow(2, zoom);
  const normalizedX = ((x % worldSize) + worldSize) % worldSize;
  const clampedY = Math.max(0, Math.min(worldSize, y));
  const lng = (normalizedX / worldSize) * 360 - 180;
  const mercatorY = Math.PI - (2 * Math.PI * clampedY) / worldSize;
  const lat = (Math.atan(Math.sinh(mercatorY)) * 180) / Math.PI;
  return { lat, lng };
}

/** Zoom level where longitudeDelta roughly spans `width` px. */
function zoomFromDelta(longitudeDelta: number, width: number): number {
  const z = Math.log2((width * 360) / (Math.max(longitudeDelta, 0.001) * TILE));
  return Math.min(19, Math.max(1, z));
}

/** longitudeDelta that spans `width` px at `zoom` (inverse of zoomFromDelta). */
function deltaFromZoom(zoom: number, width: number): number {
  return ((width / TILE) * 360) / Math.pow(2, zoom);
}

interface OsmView {
  lat: number;
  lng: number;
  zoom: number;
}

/* --------------------------- Google Maps loader --------------------------- */

let googleMapsPromise: Promise<void> | null = null;

function loadGoogleMapsScript(key: string): Promise<void> {
  if (googleMapsPromise) return googleMapsPromise;
  googleMapsPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-civiceye-gmaps]');
    if (existing) {
      // Already loaded (or in flight) from a previous mount.
      if ((window as unknown as { google?: unknown }).google) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Google Maps failed to load')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`;
    script.async = true;
    script.dataset.civiceyeGmaps = '1';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Google Maps failed to load'));
    document.head.appendChild(script);
    setTimeout(() => reject(new Error('Google Maps load timed out')), 15_000);
  }).catch((err) => {
    googleMapsPromise = null; // allow a retry on next mount
    throw err;
  });
  return googleMapsPromise;
}

interface GoogleView {
  lat: number;
  lng: number;
  zoom: number;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- minimal Google typings */
export default function WebMapView({
  style,
  region,
  onPress,
  onRegionChangeComplete,
  onPanDrag,
  scrollEnabled = true,
  zoomEnabled = true,
  zoomTapEnabled = true,
  children,
}: MapViewProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const center = region ?? DEFAULT_REGION;

  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<React.ComponentRef<typeof Pressable> | null>(null);
  const googleMapRef = useRef<any>(null);
  const googleGestureRef = useRef(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [gView, setGView] = useState<GoogleView | null>(null);
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;
  const ocrRef = useRef(onRegionChangeComplete);
  ocrRef.current = onRegionChangeComplete;
  const onPanDragRef = useRef(onPanDrag);
  onPanDragRef.current = onPanDrag;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const regionRef = useRef(region);
  regionRef.current = region;

  // OSM fallback view (drag/zoom) — ref for event handlers + tick for renders.
  const osmViewRef = useRef<OsmView | null>(null);
  const [, setOsmTick] = useState(0);
  const bumpOsm = () => setOsmTick((t) => t + 1);
  const emitOsmRegion = () => {
    const v = osmViewRef.current;
    if (!v || !ocrRef.current) return;
    const w = sizeRef.current.w || 800;
    const delta = deltaFromZoom(v.zoom, w);
    ocrRef.current(
      { latitude: v.lat, longitude: v.lng, latitudeDelta: delta, longitudeDelta: delta },
      { isGesture: true },
    );
  };

  const onLayout = useCallback((e: { nativeEvent: { layout: { width: number; height: number } } }) => {
    setSize((prev) => {
      const { width, height } = e.nativeEvent.layout;
      return prev.w === width && prev.h === height ? prev : { w: width, h: height };
    });
  }, []);

  // Boot Google Maps when we have a key and a sized container.
  useEffect(() => {
    if (!GOOGLE_KEY || googleReady || size.w === 0 || size.h === 0 || !mapElRef.current) return;
    let cancelled = false;
    loadGoogleMapsScript(GOOGLE_KEY)
      .then(() => {
        if (cancelled || !mapElRef.current) return;
        const g = (window as any).google;
        if (!g?.maps) return;
        const map = new g.maps.Map(mapElRef.current, {
          center: { lat: center.latitude, lng: center.longitude },
          zoom: zoomFromDelta(center.longitudeDelta, size.w),
          disableDefaultUI: true,
          zoomControl: false,
          clickableIcons: false,
          gestureHandling: scrollEnabled || zoomEnabled ? 'greedy' : 'none',
          draggable: scrollEnabled,
          scrollwheel: zoomEnabled,
          disableDoubleClickZoom: !(zoomEnabled && zoomTapEnabled),
          keyboardShortcuts: scrollEnabled || zoomEnabled,
          mapTypeId: 'roadmap',
        });
        googleMapRef.current = map;
        const syncView = () => {
          const c = map.getCenter();
          setGView({ lat: c.lat(), lng: c.lng(), zoom: map.getZoom() });
        };
        map.addListener('idle', () => {
          syncView();
          // Persist the user's pan/zoom into the parent's region state.
          const c = map.getCenter();
          const w = sizeRef.current.w || 800;
          const delta = deltaFromZoom(map.getZoom(), w);
          ocrRef.current?.(
            {
              latitude: c.lat(),
              longitude: c.lng(),
              latitudeDelta: delta,
              longitudeDelta: delta,
            },
            { isGesture: googleGestureRef.current },
          );
          googleGestureRef.current = false;
        });
        map.addListener('dragstart', () => {
          googleGestureRef.current = true;
          onPanDragRef.current?.();
        });
        map.addListener('zoom_changed', () => {
          googleGestureRef.current = true;
          onPanDragRef.current?.();
        });
        // Only adopt Google once tiles actually render (invalid keys never
        // fire this → OSM fallback stays up instead of a grey box).
        map.addListener('tilesloaded', () => {
          syncView();
          setGoogleReady(true);
        });
        map.addListener('click', () => onPressRef.current?.());
      })
      .catch((err) => {
        console.warn('[map] Google Maps unavailable, keeping OSM:', err);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w > 0 && size.h > 0]);

  // Keep the Google provider aligned with the MapView gesture flags.
  useEffect(() => {
    const map = googleMapRef.current;
    if (!map || !googleReady) return;
    map.setOptions({
      gestureHandling: scrollEnabled || zoomEnabled ? 'greedy' : 'none',
      draggable: scrollEnabled,
      scrollwheel: zoomEnabled,
      disableDoubleClickZoom: !(zoomEnabled && zoomTapEnabled),
      keyboardShortcuts: scrollEnabled || zoomEnabled,
    });
  }, [googleReady, scrollEnabled, zoomEnabled, zoomTapEnabled]);

  // Follow the region prop (user location updates) once Google is live.
  useEffect(() => {
    const map = googleMapRef.current;
    if (!map || !googleReady) return;
    const targetZoom = zoomFromDelta(center.longitudeDelta, size.w || 800);
    const currentCenter = map.getCenter();
    if (
      !currentCenter ||
      Math.abs(currentCenter.lat() - center.latitude) > 1e-5 ||
      Math.abs(currentCenter.lng() - center.longitude) > 1e-5
    ) {
      map.setCenter({ lat: center.latitude, lng: center.longitude });
    }
    if (Math.abs(map.getZoom() - targetZoom) > 0.02) map.setZoom(targetZoom);
  }, [center, googleReady, size.w]);

  // OSM mode: adopt the region prop when it changes BY VALUE (location fix,
  // marker recenter) — but never stomp the user's own drag, which echoes back
  // through onRegionChangeComplete with identical values.
  useEffect(() => {
    if (googleReady || size.w === 0 || size.h === 0) return;
    const target: OsmView = {
      lat: center.latitude,
      lng: center.longitude,
      zoom: zoomFromDelta(center.longitudeDelta, size.w),
    };
    const cur = osmViewRef.current;
    if (
      cur &&
      Math.abs(cur.lat - target.lat) < 1e-7 &&
      Math.abs(cur.lng - target.lng) < 1e-7 &&
      Math.abs(cur.zoom - target.zoom) < 0.02
    ) {
      return;
    }
    osmViewRef.current = target;
    bumpOsm();
  }, [center, googleReady, size.w, size.h]);

  // OSM fallback gestures are scoped to this map instance. A document-wide
  // testID query could attach the primary map to the dashboard's inert preview.
  useEffect(() => {
    const target = mapContainerRef.current as unknown as HTMLElement | null;
    if (!target || googleReady) return;

    type PointerPoint = { x: number; y: number };
    const pointers = new Map<number, PointerPoint>();
    let mode: 'idle' | 'pan' | 'pinch' | 'tap' = 'idle';
    let moved = false;
    let panStartPoint: PointerPoint = { x: 0, y: 0 };
    let panStartView: OsmView | null = null;
    let pinchStartDistance = 1;
    let pinchStartView: OsmView | null = null;
    let pinchAnchorWorld: PointerPoint | null = null;
    let lastTapAt = 0;
    let lastTapPoint: PointerPoint | null = null;
    let wheelTimer: ReturnType<typeof setTimeout> | null = null;
    let renderFrame = 0;

    const currentView = (): OsmView => {
      const view = osmViewRef.current;
      if (view) return view;
      const currentRegion = regionRef.current ?? DEFAULT_REGION;
      return {
        lat: currentRegion.latitude,
        lng: currentRegion.longitude,
        zoom: zoomFromDelta(currentRegion.longitudeDelta, sizeRef.current.w || 800),
      };
    };
    const clampZoom = (value: number) => Math.max(1, Math.min(19, value));
    const localOffset = (point: PointerPoint): PointerPoint => {
      const rect = target.getBoundingClientRect();
      return {
        x: point.x - rect.left - rect.width / 2,
        y: point.y - rect.top - rect.height / 2,
      };
    };
    const distanceBetween = (a: PointerPoint, b: PointerPoint) =>
      Math.hypot(a.x - b.x, a.y - b.y);
    const zoomAroundPoint = (view: OsmView, point: PointerPoint, nextZoom: number): OsmView => {
      const offset = localOffset(point);
      const worldPoint = toPx(view.lat, view.lng, view.zoom);
      const zoomScale = Math.pow(2, nextZoom - view.zoom);
      const nextCenter = fromPx(
        (worldPoint.x + offset.x) * zoomScale - offset.x,
        (worldPoint.y + offset.y) * zoomScale - offset.y,
        nextZoom,
      );
      return { ...nextCenter, zoom: nextZoom };
    };
    const scheduleRender = () => {
      if (renderFrame) return;
      renderFrame = requestAnimationFrame(() => {
        renderFrame = 0;
        bumpOsm();
      });
    };
    const isMarkerTarget = (eventTarget: EventTarget | null) =>
      eventTarget instanceof Element && eventTarget.closest('[data-testid^="web-marker-"]') !== null;

    const onPointerDown = (event: PointerEvent) => {
      if (isMarkerTarget(event.target)) {
        lastTapAt = 0;
        lastTapPoint = null;
        return;
      }
      if ((!scrollEnabled && !zoomEnabled) || (event.pointerType === 'mouse' && event.button !== 0)) return;
      event.preventDefault();

      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try {
        target.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is unavailable on a few embedded browsers.
      }

      if (pointers.size === 1) {
        mode = scrollEnabled ? 'pan' : 'tap';
        moved = false;
        panStartPoint = { x: event.clientX, y: event.clientY };
        panStartView = currentView();
      } else if (pointers.size === 2 && zoomEnabled) {
        const [first, second] = Array.from(pointers.values());
        mode = 'pinch';
        moved = true;
        lastTapAt = 0;
        lastTapPoint = null;
        onPanDragRef.current?.();
        pinchStartDistance = Math.max(1, distanceBetween(first, second));
        pinchStartView = currentView();
        const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
        const midpointOffset = localOffset(midpoint);
        const pinchCenter = toPx(pinchStartView.lat, pinchStartView.lng, pinchStartView.zoom);
        pinchAnchorWorld = {
          x: pinchCenter.x + midpointOffset.x,
          y: pinchCenter.y + midpointOffset.y,
        };
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      const point = { x: event.clientX, y: event.clientY };
      pointers.set(event.pointerId, point);

      if (mode === 'pinch' && zoomEnabled && pointers.size >= 2 && pinchStartView && pinchAnchorWorld) {
        const [first, second] = Array.from(pointers.values());
        const nextZoom = clampZoom(
          pinchStartView.zoom + Math.log2(Math.max(1, distanceBetween(first, second)) / pinchStartDistance),
        );
        const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
        const midpointOffset = localOffset(midpoint);
        const zoomScale = Math.pow(2, nextZoom - pinchStartView.zoom);
        const nextCenter = fromPx(
          pinchAnchorWorld.x * zoomScale - midpointOffset.x,
          pinchAnchorWorld.y * zoomScale - midpointOffset.y,
          nextZoom,
        );
        const nextView = { ...nextCenter, zoom: nextZoom };
        const current = currentView();
        if (
          Math.abs(nextView.lat - current.lat) < 1e-7 &&
          Math.abs(nextView.lng - current.lng) < 1e-7 &&
          Math.abs(nextView.zoom - current.zoom) < 0.004
        ) {
          return;
        }
        osmViewRef.current = nextView;
        scheduleRender();
        return;
      }

      if (mode === 'tap' && pointers.size === 1) {
        const dx = point.x - panStartPoint.x;
        const dy = point.y - panStartPoint.y;
        if (Math.abs(dx) + Math.abs(dy) >= 4) moved = true;
        return;
      }
      if (mode !== 'pan' || !scrollEnabled || pointers.size !== 1 || !panStartView) return;
      const dx = point.x - panStartPoint.x;
      const dy = point.y - panStartPoint.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      if (!moved) onPanDragRef.current?.();
      moved = true;

      const startCenterPx = toPx(panStartView.lat, panStartView.lng, panStartView.zoom);
      const nextCenter = fromPx(startCenterPx.x - dx, startCenterPx.y - dy, panStartView.zoom);
      osmViewRef.current = { ...nextCenter, zoom: panStartView.zoom };
      scheduleRender();
    };

    const finishPointer = (event: PointerEvent, cancelled = false) => {
      if (!pointers.has(event.pointerId)) return;
      const wasPinching = mode === 'pinch';
      pointers.delete(event.pointerId);
      try {
        target.releasePointerCapture(event.pointerId);
      } catch {
        // The browser may already have released this pointer.
      }

      if (wasPinching && pointers.size === 0) {
        mode = 'idle';
        moved = false;
        panStartView = null;
        pinchStartView = null;
        pinchAnchorWorld = null;
        lastTapAt = 0;
        lastTapPoint = null;
        emitOsmRegion();
        return;
      }

      if (pointers.size === 1 && (mode === 'pan' || mode === 'tap' || wasPinching)) {
        const [, remainingPoint] = Array.from(pointers.entries())[0];
        mode = scrollEnabled ? 'pan' : 'tap';
        panStartPoint = remainingPoint;
        panStartView = currentView();
        pinchStartView = null;
        pinchAnchorWorld = null;
        moved = true;
        return;
      }

      if ((mode !== 'pan' && mode !== 'tap') || pointers.size > 0) return;
      const finishedMode = mode;
      mode = 'idle';

      if (moved) {
        lastTapAt = 0;
        lastTapPoint = null;
        if (finishedMode === 'pan' || zoomEnabled) emitOsmRegion();
      } else if (!cancelled) {
        const now = Date.now();
        const tapPoint = { x: event.clientX, y: event.clientY };
        const isDoubleTap =
          zoomEnabled &&
          zoomTapEnabled &&
          lastTapPoint !== null &&
          now - lastTapAt < 320 &&
          distanceBetween(tapPoint, lastTapPoint) < 32;

        if (isDoubleTap) {
          const view = currentView();
          const nextZoom = clampZoom(view.zoom + 1);
          if (nextZoom > view.zoom) {
            onPanDragRef.current?.();
            osmViewRef.current = zoomAroundPoint(view, tapPoint, nextZoom);
            scheduleRender();
            emitOsmRegion();
          }
          lastTapAt = 0;
          lastTapPoint = null;
        } else {
          lastTapAt = now;
          lastTapPoint = tapPoint;
          onPressRef.current?.();
        }
      }

      panStartView = null;
      pinchStartView = null;
    };

    const onPointerUp = (event: PointerEvent) => finishPointer(event);
    const onPointerCancel = (event: PointerEvent) => finishPointer(event, true);

    const onWheel = (event: WheelEvent) => {
      if (!zoomEnabled) return;
      event.preventDefault();
      const view = currentView();
      const nextZoom = clampZoom(view.zoom - event.deltaY / 300);
      if (Math.abs(nextZoom - view.zoom) < 0.004) return;
      lastTapAt = 0;
      lastTapPoint = null;
      onPanDragRef.current?.();
      osmViewRef.current = zoomAroundPoint(view, { x: event.clientX, y: event.clientY }, nextZoom);
      scheduleRender();
      if (wheelTimer) clearTimeout(wheelTimer);
      wheelTimer = setTimeout(emitOsmRegion, 180);
    };

    target.addEventListener('pointerdown', onPointerDown);
    target.addEventListener('pointermove', onPointerMove);
    target.addEventListener('pointerup', onPointerUp);
    target.addEventListener('pointercancel', onPointerCancel);
    target.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      target.removeEventListener('pointerdown', onPointerDown);
      target.removeEventListener('pointermove', onPointerMove);
      target.removeEventListener('pointerup', onPointerUp);
      target.removeEventListener('pointercancel', onPointerCancel);
      target.removeEventListener('wheel', onWheel);
      if (wheelTimer) clearTimeout(wheelTimer);
      if (renderFrame) cancelAnimationFrame(renderFrame);
      for (const pointerId of pointers.keys()) {
        try {
          target.releasePointerCapture(pointerId);
        } catch {
          // Pointer capture may already have been released by the browser.
        }
      }
      pointers.clear();
    };
  }, [googleReady, scrollEnabled, zoomEnabled, zoomTapEnabled]);

  // Container resize → Google needs an explicit repaint.
  useEffect(() => {
    const map = googleMapRef.current;
    if (map && googleReady && (window as any).google?.maps) {
      (window as any).google.maps.event.trigger(map, 'resize');
    }
  }, [size, googleReady]);

  // Keep zoom fractional for smooth OSM pinch gestures; fetch integer zoom
  // tiles and scale the tile layer between zoom levels instead of requesting
  // invalid fractional tile URLs.
  const regionZoom = useMemo(
    () => zoomFromDelta(center.longitudeDelta, size.w),
    [center.longitudeDelta, size.w],
  );

  const view: GoogleView | null = googleReady ? gView : null;
  const osm = osmViewRef.current;
  const projCenter = view
    ? { lat: view.lat, lng: view.lng, zoom: view.zoom }
    : osm
      ? { lat: osm.lat, lng: osm.lng, zoom: osm.zoom }
      : { lat: center.latitude, lng: center.longitude, zoom: regionZoom };
  const tileZoom = Math.max(1, Math.min(19, Math.round(projCenter.zoom)));
  const tileScale = Math.pow(2, projCenter.zoom - tileZoom);
  const tileCenterPx = useMemo(
    () => toPx(projCenter.lat, projCenter.lng, tileZoom),
    [projCenter.lat, projCenter.lng, tileZoom],
  );
  const markerCenterPx = useMemo(
    () => toPx(projCenter.lat, projCenter.lng, projCenter.zoom),
    [projCenter.lat, projCenter.lng, projCenter.zoom],
  );

  // Collect <Marker> children (same module identity as this file's Marker).
  const markers: React.ReactElement<MarkerProps>[] = [];
  React.Children.forEach(children, (child) => {
    if (React.isValidElement(child) && child.type === Marker) {
      markers.push(child as React.ReactElement<MarkerProps>);
    }
  });

  const tileOriginX = tileCenterPx.x - size.w / 2;
  const tileOriginY = tileCenterPx.y - size.h / 2;
  const tileWindowOriginX = tileCenterPx.x - size.w / (2 * tileScale);
  const tileWindowOriginY = tileCenterPx.y - size.h / (2 * tileScale);
  const markerOriginX = markerCenterPx.x - size.w / 2;
  const markerOriginY = markerCenterPx.y - size.h / 2;

  const tiles: React.ReactNode[] = [];
  if (!googleReady && size.w > 0 && size.h > 0) {
    const n = Math.pow(2, tileZoom);
    const startTx = Math.floor(tileWindowOriginX / TILE);
    const startTy = Math.floor(tileWindowOriginY / TILE);
    const cols = Math.ceil(size.w / (TILE * tileScale)) + 2;
    const rows = Math.ceil(size.h / (TILE * tileScale)) + 2;
    for (let row = 0; row < rows; row += 1) {
      const ty = startTy + row;
      if (ty < 0 || ty >= n) continue;
      for (let col = 0; col < cols; col += 1) {
        const tx = startTx + col;
        const urlX = ((tx % n) + n) % n;
        tiles.push(
          <img
            key={`${tx}-${ty}`}
            // Attribution badge below satisfies OSM/Geoapify tile policies.
            src={tileUrl(tileZoom, urlX, ty)}
            alt=""
            draggable={false}
            style={{
              position: 'absolute',
              left: tx * TILE - tileOriginX,
              top: ty * TILE - tileOriginY,
              width: TILE,
              height: TILE,
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          />,
        );
      }
    }
  }

  return (
    <Pressable
      // Tap handling happens in the pointer handlers below (movement
      // threshold distinguishes taps from drags) so panning never deselects.
      ref={mapContainerRef}
      onPress={undefined}
      onLayout={onLayout}
      style={[
        StyleSheet.absoluteFill,
        // touchAction is web-only CSS (not in RN's ViewStyle types) — keeps
        // touch drags on the map instead of scrolling the page.
        {
          overflow: 'hidden',
          touchAction: scrollEnabled || zoomEnabled ? 'none' : 'auto',
        } as unknown as ViewStyle,
        style,
      ]}
      testID="web-map"
    >
      {GOOGLE_KEY ? (
        <div
          ref={mapElRef}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: googleReady ? 1 : 0,
            pointerEvents: googleReady ? 'auto' : 'none',
          }}
          data-testid="google-map"
        />
      ) : null}
      {!googleReady ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { transform: [{ scale: tileScale }] },
          ]}
        >
          {tiles}
        </View>
      ) : null}
      {size.w > 0 &&
        markers.map((m, i) => {
          const px = toPx(m.props.coordinate.latitude, m.props.coordinate.longitude, projCenter.zoom);
          const left = px.x - markerOriginX;
          const top = px.y - markerOriginY;
          if (left < -30 || top < -30 || left > size.w + 30 || top > size.h + 30) {
            return null;
          }
          return (
            <Pressable
              key={`marker-${i}`}
              onPress={m.props.onPress}
              accessibilityRole={m.props.onPress ? 'button' : undefined}
              accessibilityLabel={[m.props.title, m.props.description].filter(Boolean).join('. ') || 'Map marker'}
              style={{ position: 'absolute', left: left - 15, top: top - 15 }}
              testID={`web-marker-${i}`}
            >
              {m.props.children}
            </Pressable>
          );
        })}
      {!googleReady ? (
        <Text
          style={{
            position: 'absolute',
            right: 6,
            bottom: 4,
            fontSize: 10,
            color: '#333',
            backgroundColor: 'rgba(255,255,255,0.75)',
            paddingHorizontal: 6,
            paddingVertical: 2,
            borderRadius: 4,
            overflow: 'hidden',
          }}
        >
          {TILE_ATTRIBUTION}
        </Text>
      ) : null}
    </Pressable>
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
