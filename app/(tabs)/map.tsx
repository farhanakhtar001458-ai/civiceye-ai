import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, UrlTile, PROVIDER_DEFAULT } from '../../src/lib/maps';
import { TILE_URL_TEMPLATE, TILE_ATTRIBUTION } from '../../src/lib/mapTiles';
import * as Location from 'expo-location';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';

import { radius, spacing, useTheme } from '../../src/theme';
import { AnimatedButton, GlassCard, GlassModal, Screen } from '../../src/components';
import { useMotionEnabled } from '../../src/hooks/useMotion';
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
  const [region, setRegion] = useState({
    latitude: 23.2599, // Bhopal default until permission resolves
    longitude: 77.4126,
    latitudeDelta: 0.2,
    longitudeDelta: 0.2,
  });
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
  const persistRegion = useCallback(
    (r: { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number }) => {
      setRegion((prev) =>
        Math.abs(prev.latitude - r.latitude) < 1e-6 &&
        Math.abs(prev.longitude - r.longitude) < 1e-6 &&
        Math.abs(prev.latitudeDelta - r.latitudeDelta) < 1e-9 &&
        Math.abs(prev.longitudeDelta - r.longitudeDelta) < 1e-9
          ? prev
          : { ...r },
      );
    },
    [],
  );

  useEffect(() => {
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (!perm.granted) return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setRegion((r) => ({
          ...r,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }));
      } catch {
        // Keep default region — map still works.
      }
    })();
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
          onRegionChangeComplete={persistRegion}
          showsUserLocation
          showsMyLocationButton={false}
          onPress={() => setSelected(null)}
        >
          {/* Geoapify styled tiles (key set) or plain OSM — shared source. */}
          <UrlTile
            urlTemplate={TILE_URL_TEMPLATE}
            maximumZ={19}
            flipY={false}
          />
          {filtered.map((r) => (
            <Marker
              key={r.id}
              coordinate={{ latitude: r.latitude, longitude: r.longitude }}
              onPress={() => {
                setSelected(r);
                // Bring the selected issue into view (map moves to it).
                setRegion((prev) => ({
                  ...prev,
                  latitude: r.latitude,
                  longitude: r.longitude,
                  latitudeDelta: Math.min(prev.latitudeDelta, 0.05),
                  longitudeDelta: Math.min(prev.longitudeDelta, 0.05),
                }));
              }}
              tracksViewChanges={false}
            >
              {r.image_url ? (
                /* Chota photo marker — every issue shows its actual photo. */
                <Image
                  source={{ uri: r.image_url }}
                  style={[
                    styles.markerPhoto,
                    {
                      borderColor:
                        r.priority === 'Critical' || r.priority === 'High' ? colors.danger : colors.accent,
                    },
                  ]}
                />
              ) : (
                <View
                  style={[
                    styles.marker,
                    {
                      backgroundColor:
                        r.priority === 'Critical' || r.priority === 'High' ? colors.danger : colors.accent,
                    },
                  ]}
                >
                  <Ionicons name={CATEGORY_ICONS[r.category] ?? 'pin'} size={14} color="#FFF" />
                </View>
              )}
            </Marker>
          ))}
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
              <Ionicons name="pin" size={19} color={colors.accent} />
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
  mapWrap: { flex: 1 },
  attribution: {
    position: 'absolute',
    right: spacing.sm,
    bottom: 88, // above the floating tab bar (was 8 — hidden behind it)
    fontSize: 9,
    color: '#333',
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
    maxWidth: '80%',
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
    bottom: 88, // above the floating tab bar (was 24 — hidden behind it)
    left: spacing.lg,
    right: spacing.lg,
    maxWidth: 520,
    alignSelf: 'center',
    alignItems: 'center',
  },
  mapNoticeText: { fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 18 },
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
  sheetTitleCol: { flex: 1, minWidth: 0 },
  sheetEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  sheetTitle: { fontSize: 21, fontWeight: '800', letterSpacing: -0.45, marginTop: 3 },
  sheetMeta: { flexDirection: 'row', gap: 8, marginTop: 11, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  pillText: { fontSize: 12, fontWeight: '700' },
  sheetBody: { fontSize: 13, marginTop: 12, lineHeight: 19 },
  sheetBtn: { marginTop: 16 },
});
