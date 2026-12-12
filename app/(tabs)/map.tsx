import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, UrlTile, PROVIDER_DEFAULT } from '../../src/lib/maps';
import * as Location from 'expo-location';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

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
  const [status, setStatus] = useState<StatusFilter>('all');
  const [selected, setSelected] = useState<PublicReport | null>(null);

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

  useEffect(() => {
    void load();
  }, [load]);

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

  return (
    <Screen padded={false} style={styles.screen}>
      <View style={styles.mapWrap}>
        <MapView
          provider={PROVIDER_DEFAULT}
          style={StyleSheet.absoluteFill}
          region={region}
          showsUserLocation
          showsMyLocationButton={false}
          onPress={() => setSelected(null)}
        >
          {/* OpenStreetMap tiles — no Google Maps API key required. */}
          <UrlTile
            urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maximumZ={19}
            flipY={false}
          />
          {filtered.map((r) => (
            <Marker
              key={r.id}
              coordinate={{ latitude: r.latitude, longitude: r.longitude }}
              onPress={() => setSelected(r)}
              tracksViewChanges={false}
            >
              <View
                style={[
                  styles.marker,
                  {
                    backgroundColor:
                      r.priority === 'Critical' || r.priority === 'High' ? colors.danger : colors.accent,
                  },
                ]}
              >
                <Ionicons
                  name={CATEGORY_ICONS[r.category] ?? 'pin'}
                  size={14}
                  color="#FFF"
                />
              </View>
            </Marker>
          ))}
        </MapView>

        {/* Filter chips — real filtering over loaded data. */}
        <Animated.View entering={FadeInDown.duration(300)} style={styles.filters}>
          <GlassCard style={styles.filterCard} intensity={30} enterDelay={-1}>
            <Text style={[styles.filterHead, { color: colors.textMuted }]}>PRIORITY</Text>
            <View style={styles.chipRow}>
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
            </View>
            <Text style={[styles.filterHead, { color: colors.textMuted, marginTop: 8 }]}>STATUS</Text>
            <View style={styles.chipRow}>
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
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              {CATEGORY_ICONS[selected.category] ? '' : ''}
              {selected.category}
            </Text>
            <View style={styles.sheetMeta}>
              <View style={[styles.pill, { backgroundColor: colors.accentSoft }]}>
                <Text style={[styles.pillText, { color: colors.accent }]}>{selected.priority} priority</Text>
              </View>
              <View style={[styles.pill, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.pillText, { color: statusTone(selected.status) }]}>{selected.status}</Text>
              </View>
            </View>
            <Text style={[styles.sheetBody, { color: colors.textSecondary }]}>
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
  filters: { position: 'absolute', top: spacing.lg, left: spacing.lg, right: spacing.lg },
  filterCard: { paddingVertical: 12 },
  filterHead: { fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 32, paddingHorizontal: 12, borderRadius: radius.full },
  mapNotice: {
    position: 'absolute',
    bottom: spacing.xl,
    left: spacing.lg,
    right: spacing.lg,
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
  sheetTitle: { fontSize: 19, fontWeight: '800' },
  sheetMeta: { flexDirection: 'row', gap: 8, marginTop: 12 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  pillText: { fontSize: 12, fontWeight: '700' },
  sheetBody: { fontSize: 13, marginTop: 12, lineHeight: 19 },
  sheetBtn: { marginTop: 16 },
});
