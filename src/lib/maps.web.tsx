/**
 * Web platform map — Metro resolves this file instead of maps.ts when
 * bundling for web (react-native-maps is native-only and crashes
 * react-native-web at module load).
 *
 * Real OpenStreetMap raster tiles + report markers, zero extra dependencies.
 * Pan/zoom gestures are intentionally not implemented; region follows the
 * user's location when permission is granted (same behaviour as native).
 */
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';

export const PROVIDER_DEFAULT = 'default';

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

/** Ignored on web — tiles are always OpenStreetMap (matches native UrlTile). */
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

export default function WebMapView({ style, region, onPress, children }: MapViewProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const center = region ?? DEFAULT_REGION;

  const onLayout = useCallback((e: { nativeEvent: { layout: { width: number; height: number } } }) => {
    setSize((prev) => {
      const { width, height } = e.nativeEvent.layout;
      return prev.w === width && prev.h === height ? prev : { w: width, h: height };
    });
  }, []);

  // Pick a zoom level where longitudeDelta roughly spans the container.
  const zoom = useMemo(() => {
    if (size.w === 0) return 14;
    const z = Math.ceil(
      Math.log2((size.w * 360) / (Math.max(center.longitudeDelta, 0.001) * TILE)),
    );
    return Math.min(19, Math.max(1, z));
  }, [size.w, center.longitudeDelta]);

  const centerPx = useMemo(
    () => toPx(center.latitude, center.longitude, zoom),
    [center.latitude, center.longitude, zoom],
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
  if (size.w > 0 && size.h > 0) {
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
            // OSM tile usage policy requires attribution (shown below).
            src={`https://tile.openstreetmap.org/${zoom}/${urlX}/${ty}.png`}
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
      onPress={onPress}
      onLayout={onLayout}
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, style]}
      testID="web-map"
    >
      {tiles}
      {size.w > 0 &&
        markers.map((m, i) => {
          const px = toPx(m.props.coordinate.latitude, m.props.coordinate.longitude, zoom);
          const left = px.x - originX;
          const top = px.y - originY;
          if (left < -30 || top < -30 || left > size.w + 30 || top > size.h + 30) {
            return null;
          }
          return (
            <Pressable
              key={m.props.children ? `marker-${i}` : `marker-${i}`}
              onPress={m.props.onPress}
              style={{ position: 'absolute', left: left - 15, top: top - 15 }}
              testID={`web-marker-${i}`}
            >
              {m.props.children}
            </Pressable>
          );
        })}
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
        © OpenStreetMap
      </Text>
    </Pressable>
  );
}
