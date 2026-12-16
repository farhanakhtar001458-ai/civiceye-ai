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
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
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
  /** Fired after user pan/zoom settles so the parent can persist the view. */
  onRegionChangeComplete?: (region: Region) => void;
  showsUserLocation?: boolean;
  showsMyLocationButton?: boolean;
  provider?: string;
  children?: React.ReactNode;
}

export interface MarkerProps {
  coordinate: { latitude: number; longitude: number };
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
  const latRad = (lat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale;
  return { x, y };
}

/** Zoom level where longitudeDelta roughly spans `width` px. */
function zoomFromDelta(longitudeDelta: number, width: number): number {
  const z = Math.ceil(Math.log2((width * 360) / (Math.max(longitudeDelta, 0.001) * TILE)));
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
export default function WebMapView({ style, region, onPress, onRegionChangeComplete, children }: MapViewProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const center = region ?? DEFAULT_REGION;

  const mapElRef = useRef<HTMLDivElement | null>(null);
  const googleMapRef = useRef<any>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [gView, setGView] = useState<GoogleView | null>(null);
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;
  const ocrRef = useRef(onRegionChangeComplete);
  ocrRef.current = onRegionChangeComplete;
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
    ocrRef.current({ latitude: v.lat, longitude: v.lng, latitudeDelta: delta, longitudeDelta: delta });
  };

  const onLayout = useCallback((e: { nativeEvent: { layout: { width: number; height: number } } }) => {
    setSize((prev) => {
      const { width, height } = e.nativeEvent.layout;
      return prev.w === width && prev.h === height ? prev : { w: width, h: height };
    });
  }, []);

  // Boot Google Maps when we have a key and a sized container.
  useEffect(() => {
    if (!GOOGLE_KEY || googleReady || size.w === 0 || !mapElRef.current) return;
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
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
          keyboardShortcuts: true,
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
          ocrRef.current?.({
            latitude: c.lat(),
            longitude: c.lng(),
            latitudeDelta: delta,
            longitudeDelta: delta,
          });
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
  }, [size.w > 0]);

  // Follow the region prop (user location updates) once Google is live.
  useEffect(() => {
    const map = googleMapRef.current;
    if (!map || !googleReady) return;
    map.setCenter({ lat: center.latitude, lng: center.longitude });
    map.setZoom(zoomFromDelta(center.longitudeDelta, size.w || 800));
  }, [center, googleReady, size.w]);

  // OSM mode: adopt the region prop when it changes BY VALUE (location fix,
  // marker recenter) — but never stomp the user's own drag, which echoes back
  // through onRegionChangeComplete with identical values.
  useEffect(() => {
    if (googleReady) return;
    const target: OsmView = {
      lat: center.latitude,
      lng: center.longitude,
      zoom: zoomFromDelta(center.longitudeDelta, size.w || 800),
    };
    const cur = osmViewRef.current;
    if (
      cur &&
      Math.abs(cur.lat - target.lat) < 1e-7 &&
      Math.abs(cur.lng - target.lng) < 1e-7 &&
      cur.zoom === target.zoom
    ) {
      return;
    }
    osmViewRef.current = target;
    bumpOsm();
  }, [center, googleReady, size.w]);

  // OSM interactivity: pointer drag to pan, wheel to zoom, tap to deselect.
  // (The fallback previously had NO pan/zoom at all — the map never moved.)
  useEffect(() => {
    // Attach to the wrapper Pressable's own DOM node (testID="web-map") —
    // NOT its parent, which also hosts the filter overlay (must not pan).
    const target = document.querySelector<HTMLElement>('[data-testid="web-map"]');
    if (!target || googleReady) return;

    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let startLat = 0;
    let startLng = 0;
    let startZoom = 12;
    let wheelTimer: ReturnType<typeof setTimeout> | null = null;

    const currentView = (): OsmView => {
      const v = osmViewRef.current;
      if (v) return v;
      const r = regionRef.current ?? DEFAULT_REGION;
      return {
        lat: r.latitude,
        lng: r.longitude,
        zoom: zoomFromDelta(r.longitudeDelta, sizeRef.current.w || 800),
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const v = currentView();
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      startLat = v.lat;
      startLng = v.lng;
      startZoom = v.zoom;
      try {
        // Keep receiving pointermove even when the cursor leaves the map.
        target.setPointerCapture(e.pointerId);
      } catch {
        // capture unsupported — drag still works while over the map
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      moved = true;
      // Meters per pixel at the current latitude/zoom (web-mercator).
      const res = (156543.03392 * Math.cos((startLat * Math.PI) / 180)) / Math.pow(2, startZoom);
      const dLat = (dy * res) / 111320;
      const dLng = (-dx * res) / (111320 * Math.max(0.01, Math.cos((startLat * Math.PI) / 180)));
      osmViewRef.current = { lat: startLat + dLat, lng: startLng + dLng, zoom: startZoom };
      bumpOsm();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        // Swallow the click a drag produces so it never deselects/taps.
        const stop = (ev: Event) => {
          ev.stopPropagation();
          ev.preventDefault();
          target.removeEventListener('click', stop, true);
        };
        target.addEventListener('click', stop, true);
        setTimeout(() => target.removeEventListener('click', stop, true), 300);
        emitOsmRegion();
      } else {
        onPressRef.current?.();
      }
      try {
        target.releasePointerCapture(e.pointerId);
      } catch {
        // pointer already released
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = currentView();
      const next = Math.min(19, Math.max(1, v.zoom + (e.deltaY < 0 ? 1 : -1)));
      if (next === v.zoom) return;
      osmViewRef.current = { ...v, zoom: next };
      bumpOsm();
      if (wheelTimer) clearTimeout(wheelTimer);
      wheelTimer = setTimeout(emitOsmRegion, 250);
    };

    target.addEventListener('pointerdown', onPointerDown);
    target.addEventListener('pointermove', onPointerMove);
    target.addEventListener('pointerup', onPointerUp);
    target.addEventListener('pointercancel', onPointerUp);
    target.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      target.removeEventListener('pointerdown', onPointerDown);
      target.removeEventListener('pointermove', onPointerMove);
      target.removeEventListener('pointerup', onPointerUp);
      target.removeEventListener('pointercancel', onPointerUp);
      target.removeEventListener('wheel', onWheel);
      if (wheelTimer) clearTimeout(wheelTimer);
    };
  }, [googleReady]);

  // Container resize → Google needs an explicit repaint.
  useEffect(() => {
    const map = googleMapRef.current;
    if (map && googleReady && (window as any).google?.maps) {
      (window as any).google.maps.event.trigger(map, 'resize');
    }
  }, [size, googleReady]);

  // Pick a zoom level for the OSM fallback (Google uses its own view).
  const zoom = useMemo(() => zoomFromDelta(center.longitudeDelta, size.w), [center.longitudeDelta, size.w]);

  const view: GoogleView | null = googleReady ? gView : null;
  const osm = osmViewRef.current;
  const projCenter = view
    ? { lat: view.lat, lng: view.lng, zoom: view.zoom }
    : osm
      ? { lat: osm.lat, lng: osm.lng, zoom: osm.zoom }
      : { lat: center.latitude, lng: center.longitude, zoom };
  const centerPx = useMemo(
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

  const originX = centerPx.x - size.w / 2;
  const originY = centerPx.y - size.h / 2;

  const tiles: React.ReactNode[] = [];
  if (!googleReady && size.w > 0 && size.h > 0) {
    const n = Math.pow(2, zoom);
    const startTx = Math.floor(originX / TILE);
    const startTy = Math.floor(originY / TILE);
    const cols = Math.ceil(size.w / TILE) + 2;
    const rows = Math.ceil(size.h / TILE) + 2;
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
            src={tileUrl(zoom, urlX, ty)}
            alt=""
            draggable={false}
            style={{
              position: 'absolute',
              left: tx * TILE - originX,
              top: ty * TILE - originY,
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
      onPress={undefined}
      onLayout={onLayout}
      style={[
        StyleSheet.absoluteFill,
        // touchAction is web-only CSS (not in RN's ViewStyle types) — keeps
        // touch drags on the map instead of scrolling the page.
        { overflow: 'hidden', touchAction: 'none' } as unknown as ViewStyle,
        style,
      ]}
      testID="web-map"
    >
      {GOOGLE_KEY ? (
        <div
          ref={mapElRef}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'auto' }}
          data-testid="google-map"
        />
      ) : null}
      {tiles}
      {size.w > 0 &&
        markers.map((m, i) => {
          const px = toPx(m.props.coordinate.latitude, m.props.coordinate.longitude, projCenter.zoom);
          const left = px.x - originX;
          const top = px.y - originY;
          if (left < -30 || top < -30 || left > size.w + 30 || top > size.h + 30) {
            return null;
          }
          return (
            <Pressable
              key={`marker-${i}`}
              onPress={m.props.onPress}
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
            color: '#F5F8FF',
            backgroundColor: 'rgba(4,12,23,0.82)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.13)',
            paddingHorizontal: 7,
            paddingVertical: 4,
            borderRadius: 6,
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
