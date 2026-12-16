import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, UrlTile, PROVIDER_DEFAULT } from '../../src/lib/maps';
import { TILE_URL_TEMPLATE, TILE_ATTRIBUTION } from '../../src/lib/mapTiles';
import * as Location from 'expo-location';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';

import { radius, spacing, useTheme } from '../../src/theme';
import { AnimatedButton, GlassCard, GlassModal, LiquidGlassIconButton, Screen } from '../../src/components';
import { useAuth } from '../../src/stores/useAuth';
import { apiFetch } from '../../src/api/client';
import { isApiConfigured } from '../../src/lib/env';

interface PublicReport {
  id: string;
  latitude: number;
  longitude: number;
  category: string;
  priority: string;
  status: string;
  /** Expiring signed URL of the report photo (private bucket). */
  image_url?: string | null;
}

interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

interface MapCoordinate {
  latitude: number;
  longitude: number;
}

const DEFAULT_MAP_REGION: MapRegion = {
  latitude: 23.2599, // Bhopal default until permission resolves
  longitude: 77.4126,
  latitudeDelta: 0.2,
  longitudeDelta: 0.2,
};

type PriorityFilter = 'all' | 'Critical' | 'High' | 'Medium' | 'Low';
type StatusFilter = 'all' | 'open' | 'resolved';

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  Pothole: 'car-sport',
  Garbage: 'trash',
  'Water Leakage': 'water',
  'Broken Streetlight': 'bulb',
  'Damaged Public Infrastructure': 'construct',
  'Drainage Problem': 'git-branch',
  'Road Damage': 'remove-circle',
  Other: 'ellipsis-horizontal',
};

export default function ExploreMap() {
  const { colors } = useTheme();
  const { session } = useAuth();
  const [reports, setReports] = useState<PublicReport[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [region, setRegion] = useState<MapRegion>(DEFAULT_MAP_REGION);
  const [homeRegion, setHomeRegion] = useState<MapRegion>(DEFAULT_MAP_REGION);
  const [currentLocation, setCurrentLocation] = useState<MapCoordinate | null>(null);
  const [locationGranted, setLocationGranted] = useState(false);
  const [locating, setLocating] = useState(false);
  const [mapFeedback, setMapFeedback] = useState<string | null>(null);
  const mapInteracted = useRef(false);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [priority, setPriority] = useState<PriorityFilter>('all');
  /** Default "open" — resolved issues leave the map as soon as they resolve. */
  const [status, setStatus] = useState<StatusFilter>('open');
  const [selected, setSelected] = useState<PublicReport | null>(null);
  /** Reverse-geocoded place names ("kaha se submit hua hai") per report. */
  const [places, setPlaces] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!isApiConfigured()) {
      setError('api-unconfigured');
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const data = await apiFetch<PublicReport[]>('/api/reports/public', {
        token: session?.access_token,
      });
      setReports(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load reports.');
    } finally {
      setLoading(false);
    }
  }, [session?.access_token]);

  // Reload whenever the tab regains focus — resolving elsewhere (report
  // details) must be reflected here without an app restart.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Persist user pan/zoom (fired by the map after gestures settle).
  const persistRegion = useCallback((r: MapRegion, details?: { isGesture?: boolean }) => {
    if (details?.isGesture) mapInteracted.current = true;
    setRegion((prev) =>
      Math.abs(prev.latitude - r.latitude) < 1e-6 &&
      Math.abs(prev.longitude - r.longitude) < 1e-6 &&
      Math.abs(prev.latitudeDelta - r.latitudeDelta) < 1e-9 &&
      Math.abs(prev.longitudeDelta - r.longitudeDelta) < 1e-9
        ? prev
        : { ...r },
    );
  }, []);

  useEffect(() => {
    let active = true;
    const initializeLocation = async () => {
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (!active) return;
        setLocationGranted(permission.granted);
        if (!permission.granted) return;

        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!active) return;
        const coordinate = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        const home = { ...DEFAULT_MAP_REGION, ...coordinate };
        setCurrentLocation(coordinate);
        setHomeRegion(home);
        if (!mapInteracted.current) setRegion(home);
      } catch {
        // Keep the current camera — map browsing does not require location.
      }
    };

    void initializeLocation();
    return () => {
      active = false;
    };
  }, []);

  const showMapFeedback = useCallback((message: string) => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setMapFeedback(message);
    feedbackTimer.current = setTimeout(() => {
      setMapFeedback(null);
      feedbackTimer.current = null;
    }, 3800);
  }, []);

  useEffect(() => () => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
  }, []);

  const filtered = useMemo(
    () =>
      reports.filter((r) => {
        if (priority !== 'all' && r.priority !== priority) return false;
        if (status === 'open' && r.status === 'Resolved') return false;
        if (status === 'resolved' && r.status !== 'Resolved') return false;
        return true;
      }),
    [reports, priority, status],
  );

  const priorityColor = (value: string) =>
    value === 'Critical'
      ? colors.critical
      : value === 'High'
        ? colors.danger
        : value === 'Medium'
          ? colors.warning
          : colors.accent;

  const centerOnUser = useCallback(async () => {
    if (locating) return;
    setLocating(true);
    setMapFeedback(null);
    try {
      const permission = await Location.getForegroundPermissionsAsync();
      setLocationGranted(permission.granted);
      if (!permission.granted) {
        showMapFeedback('Location access is off. You can still browse the community map.');
        return;
      }

      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coordinate = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      const home = { ...DEFAULT_MAP_REGION, ...coordinate };
      mapInteracted.current = true;
      setCurrentLocation(coordinate);
      setHomeRegion(home);
      setSelected(null);
      setRegion({ ...home, latitudeDelta: 0.045, longitudeDelta: 0.045 });
    } catch {
      showMapFeedback('Could not find your location. The map is still available to explore.');
    } finally {
      setLocating(false);
    }
  }, [locating, showMapFeedback]);

  const zoomMap = useCallback((direction: 'in' | 'out') => {
    mapInteracted.current = true;
    setRegion((previous) => {
      const factor = direction === 'in' ? 0.5 : 2;
      return {
        ...previous,
        latitudeDelta: Math.max(0.003, Math.min(2.5, previous.latitudeDelta * factor)),
        longitudeDelta: Math.max(0.003, Math.min(2.5, previous.longitudeDelta * factor)),
      };
    });
  }, []);

  const recenterMap = useCallback(() => {
    mapInteracted.current = true;
    setSelected(null);
    if (filtered.length === 0) {
      setRegion(homeRegion);
      return;
    }

    const firstReport = filtered[0];
    let minLatitude = firstReport.latitude;
    let maxLatitude = firstReport.latitude;
    let minLongitude = firstReport.longitude;
    let maxLongitude = firstReport.longitude;
    for (let index = 1; index < filtered.length; index += 1) {
      const report = filtered[index];
      minLatitude = Math.min(minLatitude, report.latitude);
      maxLatitude = Math.max(maxLatitude, report.latitude);
      minLongitude = Math.min(minLongitude, report.longitude);
      maxLongitude = Math.max(maxLongitude, report.longitude);
    }
    const latSpan = Math.max(maxLatitude - minLatitude, 0.025);
    const lonSpan = Math.max(maxLongitude - minLongitude, 0.025);
    setRegion({
      latitude: (maxLatitude + minLatitude) / 2,
      longitude: (maxLongitude + minLongitude) / 2,
      latitudeDelta: Math.min(2.5, latSpan * 1.6),
      longitudeDelta: Math.min(2.5, lonSpan * 1.6),
    });
  }, [filtered, homeRegion]);

  const statusTone = (s: string) =>
    s === 'Resolved' ? colors.success : s === 'Rejected' ? colors.danger : colors.warning;

  // Resolve a human-readable place for the selected marker (OSM Nominatim,
  // on-demand per tap; falls back to approximate coordinates).
  const resolvePlace = useCallback(
    async (r: PublicReport) => {
      if (places[r.id]) return;
      const fallback = `${r.latitude.toFixed(3)}, ${r.longitude.toFixed(3)} (approx.)`;
      setPlaces((p) => ({ ...p, [r.id]: 'Locating…' }));
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${r.latitude}&lon=${r.longitude}&zoom=16`,
        );
        const json = (await res.json()) as {
          address?: Record<string, string>;
          display_name?: string;
        };
        const a = json.address ?? {};
        const place = [a.suburb || a.neighbourhood || a.locality || a.road, a.city || a.town || a.state]
          .filter(Boolean)
          .join(', ');
        setPlaces((p) => ({ ...p, [r.id]: place || json.display_name?.split(',').slice(0, 2).join(', ') || fallback }));
      } catch {
        setPlaces((p) => ({ ...p, [r.id]: fallback }));
      }
    },
    [places],
  );

  useEffect(() => {
    if (selected) void resolvePlace(selected);
  }, [selected, resolvePlace]);

  return (
    <Screen padded={false} style={styles.screen}>
      <View style={styles.mapWrap}>
        <MapView
          provider={PROVIDER_DEFAULT}
          style={StyleSheet.absoluteFill}
          region={region}
          onRegionChange={(_, details) => {
            if (details?.isGesture) mapInteracted.current = true;
          }}
          onRegionChangeComplete={persistRegion}
          showsUserLocation={locationGranted}
          showsMyLocationButton={false}
          scrollEnabled
          zoomEnabled
          zoomTapEnabled
          pitchEnabled
          rotateEnabled
          loadingEnabled
          loadingBackgroundColor="#EEF5FD"
          onPanDrag={() => {
            mapInteracted.current = true;
          }}
          onPress={() => setSelected(null)}
        >
          {/* Geoapify styled tiles (key set) or plain OSM — shared source. */}
          <UrlTile urlTemplate={TILE_URL_TEMPLATE} maximumZ={19} flipY={false} />
          {Platform.OS === 'web' && currentLocation ? (
            <Marker
              key="current-location"
              coordinate={currentLocation}
              title="Your current location"
              tracksViewChanges={false}
            >
              <View style={styles.userLocationHalo}>
                <View style={styles.userLocationDot} />
              </View>
            </Marker>
          ) : null}
          {filtered.map((report) => {
            const isSelected = selected?.id === report.id;
            const markerColor = priorityColor(report.priority);
            return (
              <Marker
                key={report.id}
                coordinate={{ latitude: report.latitude, longitude: report.longitude }}
                title={report.category}
                description={`${report.priority} priority · ${report.status}`}
                onPress={() => {
                  mapInteracted.current = true;
                  setSelected(report);
                  setRegion((previous) => ({
                    ...previous,
                    latitude: report.latitude,
                    longitude: report.longitude,
                    latitudeDelta: Math.min(previous.latitudeDelta, 0.05),
                    longitudeDelta: Math.min(previous.longitudeDelta, 0.05),
                  }));
                }}
                tracksViewChanges={isSelected}
              >
                {report.image_url ? (
                  <Image
                    source={{ uri: report.image_url }}
                    style={[
                      styles.markerPhoto,
                      isSelected && styles.markerPhotoSelected,
                      { borderColor: isSelected ? colors.warning : markerColor },
                    ]}
                  />
                ) : (
                  <View
                    style={[
                      styles.marker,
                      { backgroundColor: markerColor },
                      isSelected && {
                        borderColor: colors.warning,
                        borderWidth: 3,
                        width: 38,
                        height: 38,
                        borderRadius: 19,
                      },
                    ]}
                  >
                    <Ionicons
                      name={CATEGORY_ICONS[report.category] ?? 'pin'}
                      size={isSelected ? 16 : 14}
                      color="#FFF"
                    />
                  </View>
                )}
              </Marker>
            );
          })}
        </MapView>

        {/* Tile-source attribution — mandatory for Geoapify free plan & OSM. */}
        <Text style={styles.attribution} numberOfLines={1}>
          {TILE_ATTRIBUTION}
        </Text>

        {/* Filter chips — compact single-line rows so the overlay never
            swallows the map. */}
        <Animated.View entering={FadeInDown.duration(300)} style={styles.filters}>
          <GlassCard style={styles.filterCard} intensity={24} enterDelay={-1}>
            <View style={styles.filterHeader}>
              <View style={[styles.filterIcon, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="map-outline" size={18} color={colors.accent} />
              </View>
              <View style={styles.filterTitleCol}>
                <Text style={[styles.mapKicker, { color: colors.accent }]}>LIVE COMMUNITY MAP</Text>
                <Text style={[styles.mapTitle, { color: colors.textPrimary }]}>Explore local issues</Text>
              </View>
              <View style={[styles.mapCount, { backgroundColor: colors.accentSoft }]}>
                <Text style={[styles.mapCountValue, { color: colors.accent }]}>{filtered.length}</Text>
                <Text style={[styles.mapCountLabel, { color: colors.textSecondary }]}>visible</Text>
              </View>
            </View>
            <View style={styles.chipLine}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>Priority</Text>
              <ScrollView horizontal style={styles.chipScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {(['all', 'Critical', 'High', 'Medium', 'Low'] as PriorityFilter[]).map((p) => (
                  <AnimatedButton
                    key={p}
                    testID={`filter-priority-${p}`}
                    label={p === 'all' ? 'All' : p}
                    variant={priority === p ? 'primary' : 'ghost'}
                    onPress={() => setPriority(p)}
                    style={styles.chip}
                    textStyle={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: priority === p ? '#FFF' : colors.textSecondary,
                    }}
                  />
                ))}
              </ScrollView>
            </View>
            <View style={[styles.chipLine, { marginTop: 6 }]}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>Status</Text>
              <ScrollView horizontal style={styles.chipScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {(['all', 'open', 'resolved'] as StatusFilter[]).map((s) => (
                  <AnimatedButton
                    key={s}
                    testID={`filter-status-${s}`}
                    label={s === 'all' ? 'All' : s === 'open' ? 'Open' : 'Resolved'}
                    variant={status === s ? 'primary' : 'ghost'}
                    onPress={() => setStatus(s)}
                    style={styles.chip}
                    textStyle={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: status === s ? '#FFF' : colors.textSecondary,
                    }}
                  />
                ))}
              </ScrollView>
            </View>
          </GlassCard>
        </Animated.View>

        {error === 'api-unconfigured' ? (
          <GlassCard style={styles.mapNotice} enterDelay={-1}>
            <Ionicons name="cloud-offline" size={26} color={colors.warning} />
            <Text style={[styles.mapNoticeText, { color: colors.textSecondary }]}>
              Backend not connected — public reports will appear once the API is configured.
            </Text>
          </GlassCard>
        ) : error ? (
          <GlassCard style={styles.mapNotice} enterDelay={-1}>
            <Ionicons name="alert-circle" size={26} color={colors.danger} />
            <Text style={[styles.mapNoticeText, { color: colors.textSecondary }]}>{error}</Text>
            <AnimatedButton label="Retry" variant="secondary" onPress={() => void load()} testID="map-retry" />
          </GlassCard>
        ) : loading ? (
          <GlassCard style={styles.mapNotice} enterDelay={-1}>
            <Text style={[styles.mapNoticeText, { color: colors.textSecondary }]}>Loading nearby reports…</Text>
          </GlassCard>
        ) : null}

        {mapFeedback ? (
          <GlassCard style={styles.mapFeedback} enterDelay={-1}>
            <View style={styles.mapFeedbackRow}>
              <Ionicons name="information-circle-outline" size={18} color={colors.accent} />
              <Text style={[styles.mapFeedbackText, { color: colors.textSecondary }]}>{mapFeedback}</Text>
            </View>
          </GlassCard>
        ) : null}

        <View pointerEvents="box-none" style={styles.mapControls}>
          <LiquidGlassIconButton
            testID="map-current-location"
            accessibilityLabel={locating ? 'Finding current location' : 'Center on current location'}
            onPress={() => void centerOnUser()}
            disabled={locating}
            size={46}
          >
            <Ionicons name={locating ? 'locate' : 'locate-outline'} size={20} color={colors.accent} />
          </LiquidGlassIconButton>
          <LiquidGlassIconButton
            testID="map-recenter"
            accessibilityLabel="Recenter to visible reports"
            onPress={recenterMap}
            size={46}
          >
            <Ionicons name="scan-outline" size={19} color={colors.accent} />
          </LiquidGlassIconButton>
          <View style={styles.zoomControls}>
            <LiquidGlassIconButton
              testID="map-zoom-in"
              accessibilityLabel="Zoom in"
              onPress={() => zoomMap('in')}
              disabled={region.latitudeDelta <= 0.003}
              size={44}
            >
              <Ionicons name="add" size={22} color={colors.textPrimary} />
            </LiquidGlassIconButton>
            <LiquidGlassIconButton
              testID="map-zoom-out"
              accessibilityLabel="Zoom out"
              onPress={() => zoomMap('out')}
              disabled={region.latitudeDelta >= 2.5}
              size={44}
            >
              <Ionicons name="remove" size={22} color={colors.textPrimary} />
            </LiquidGlassIconButton>
          </View>
        </View>
      </View>

      {/* Selected report sheet */}
      <GlassModal visible={!!selected} onClose={() => setSelected(null)} testID="map-report-sheet">
        {selected ? (
          <View>
            {selected.image_url ? (
              <Image
                source={{ uri: selected.image_url }}
                style={styles.sheetImage}
                resizeMode="cover"
                testID="map-sheet-photo"
              />
            ) : null}
            <View style={styles.sheetHeading}>
              <View style={styles.sheetTitleCol}>
                <Text style={[styles.sheetEyebrow, { color: colors.accent }]}>COMMUNITY REPORT</Text>
                <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
                  {selected.category}
                </Text>
              </View>
              <Pressable
                testID="map-clear-selection"
                accessibilityRole="button"
                accessibilityLabel="Close selected report"
                onPress={() => setSelected(null)}
                style={styles.sheetClose}
                hitSlop={8}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.sheetMeta}>
              <View style={[styles.pill, { backgroundColor: colors.accentSoft }]}>
                <Text style={[styles.pillText, { color: colors.accent }]}>{selected.priority} priority</Text>
              </View>
              <View style={[styles.pill, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.pillText, { color: statusTone(selected.status) }]}>{selected.status}</Text>
              </View>
            </View>
            <View style={styles.placeRow}>
              <Ionicons name="location" size={15} color={colors.accent} />
              <Text style={[styles.placeText, { color: colors.textSecondary }]} numberOfLines={2} testID="map-sheet-place">
                {places[selected.id] ?? 'Locating…'}
              </Text>
            </View>
            <Text style={[styles.sheetBody, { color: colors.textMuted }]}>
              Location shown at approximate public precision.
            </Text>
            <AnimatedButton
              testID="map-open-report"
              label="Open report"
              onPress={() => {
                const id = selected.id;
                setSelected(null);
                router.push(`/report/${id}`);
              }}
              style={styles.sheetBtn}
            />
          </View>
        ) : null}
      </GlassModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: 0 },
  mapWrap: { flex: 1, backgroundColor: '#EAF2FC' },
  attribution: {
    position: 'absolute',
    left: spacing.sm,
    right: 78,
    bottom: spacing.sm,
    fontSize: 9,
    color: '#333',
    backgroundColor: 'rgba(255,255,255,0.82)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 5,
    overflow: 'hidden',
  },
  filters: { position: 'absolute', top: spacing.md, left: spacing.md, right: spacing.md, maxWidth: 620, alignSelf: 'center' },
  filterCard: { paddingVertical: 5, paddingHorizontal: 5 },
  filterHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  filterIcon: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  filterTitleCol: { flex: 1, minWidth: 0 },
  mapKicker: { fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  mapTitle: { fontSize: 15, fontWeight: '800', marginTop: 2, letterSpacing: -0.2 },
  mapCount: { minWidth: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 13 },
  mapCountValue: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  mapCountLabel: { fontSize: 9, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  chipLine: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34 },
  rowLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.55, width: 42 },
  chipScroll: { flex: 1, minWidth: 0 },
  chipRow: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingRight: 4 },
  chip: { minHeight: 30, paddingHorizontal: 10, borderRadius: radius.full },
  mapNotice: {
    position: 'absolute',
    top: 196,
    left: spacing.md,
    right: 76,
    maxWidth: 520,
    alignSelf: 'flex-start',
    alignItems: 'center',
  },
  mapNoticeText: { fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 18 },
  mapFeedback: {
    position: 'absolute',
    bottom: spacing.md,
    left: spacing.md,
    right: 72,
    maxWidth: 430,
    alignSelf: 'flex-start',
  },
  mapFeedbackRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mapFeedbackText: { flex: 1, minWidth: 0, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  mapControls: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    alignItems: 'center',
    gap: spacing.sm,
  },
  zoomControls: { alignItems: 'center', gap: spacing.sm },
  marker: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  markerPhoto: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#FFF',
    backgroundColor: '#1E293B',
  },
  markerPhotoSelected: { width: 48, height: 48, borderRadius: 24, borderWidth: 4 },
  userLocationHalo: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(23,104,200,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(23,104,200,0.36)',
  },
  userLocationDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#1768C8',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  sheetImage: {
    width: '100%',
    height: 150,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
    backgroundColor: '#0F172A',
  },
  placeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: spacing.sm },
  placeText: { fontSize: 13, lineHeight: 18, flex: 1, fontWeight: '600' },
  sheetHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 2 },
  sheetClose: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(23,104,200,0.08)' },
  sheetTitleCol: { flex: 1, minWidth: 0 },
  sheetEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  sheetTitle: { fontSize: 21, fontWeight: '800', letterSpacing: -0.45, marginTop: 3 },
  sheetMeta: { flexDirection: 'row', gap: 8, marginTop: 11, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  pillText: { fontSize: 12, fontWeight: '700' },
  sheetBody: { fontSize: 13, marginTop: 12, lineHeight: 19 },
  sheetBtn: { marginTop: 16 },
});
