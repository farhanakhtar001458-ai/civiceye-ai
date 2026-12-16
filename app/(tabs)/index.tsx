import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { radius, spacing, useTheme } from '../../src/theme';
import {
  AnimatedButton,
  AnimatedStat,
  GlassCard,
  GlassSkeleton,
  LiquidGlassBadge,
  LiquidGlassButton,
  LiquidGlassHeader,
  LiquidGlassProgress,
  LiquidGlassSurface,
  Screen,
  statusTone,
  staggerDelay,
  timeGreeting,
} from '../../src/components';
import MapView, { Marker } from '../../src/lib/maps';
import { useMotionEnabled } from '../../src/hooks/useMotion';
import { useAuth } from '../../src/stores/useAuth';
import { isApiConfigured } from '../../src/lib/env';
import { apiFetch } from '../../src/api/client';

interface DashboardStats {
  total_reports: number;
  resolved_reports: number;
  pending_reports: number;
  high_priority_reports: number;
  contribution_points: number;
}

interface RecentActivity {
  id: string;
  title: string;
  status: string;
  created_at: string;
}

interface MiniReport {
  id: string;
  latitude: number;
  longitude: number;
  priority: string;
}

const DEFAULT_REGION = {
  latitude: 23.2599,
  longitude: 77.4126,
  latitudeDelta: 0.18,
  longitudeDelta: 0.18,
};

/** Contribution rank (display-only ladder — points come from the API). */
function rankFor(points: number): string {
  if (points >= 500) return 'Legend';
  if (points >= 300) return 'Champion';
  if (points >= 150) return 'Contributor';
  return 'Beginner';
}

function timeAgo(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  const m = s / 60;
  if (m < 60) return `${Math.floor(m)}m ago`;
  const h = m / 60;
  if (h < 24) return `${Math.floor(h)}h ago`;
  const d = h / 24;
  if (d < 30) return `${Math.floor(d)}d ago`;
  return new Date(t).toLocaleDateString();
}

export default function Dashboard() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const { session } = useAuth();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unread, setUnread] = useState(false);
  const [feed, setFeed] = useState<MiniReport[]>([]);
  const [voiceNotice, setVoiceNotice] = useState(false);

  const load = useCallback(async () => {
    if (!isApiConfigured()) {
      setLoading(false);
      setError('api-unconfigured');
      return;
    }
    setError(null);
    try {
      const data = await apiFetch<DashboardStats>('/api/dashboard/stats', {
        token: session?.access_token,
      });
      setStats(data);
      const activity = await apiFetch<RecentActivity[]>('/api/dashboard/recent', {
        token: session?.access_token,
      });
      setRecent(Array.isArray(activity) ? activity : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }

    // Side queries — failure must never break the dashboard.
    try {
      const notes = await apiFetch<{ read: boolean }[]>('/api/notifications', {
        token: session?.access_token,
      });
      setUnread(Array.isArray(notes) && notes.some((n) => !n.read));
    } catch {
      setUnread(false);
    }
    try {
      const posts = await apiFetch<MiniReport[]>('/api/reports/public', {
        token: session?.access_token,
      });
      setFeed(
        (Array.isArray(posts) ? posts : []).filter(
          (r) => typeof r.latitude === 'number' && typeof r.longitude === 'number',
        ),
      );
    } catch {
      setFeed([]);
    }
  }, [session?.access_token]);

  useEffect(() => {
    load();
  }, [load]);

  // Best-effort user location for the mini map (honest blue dot on native).
  const [userRegion, setUserRegion] = useState(DEFAULT_REGION);
  useEffect(() => {
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (!perm.granted) return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setUserRegion({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          latitudeDelta: 0.15,
          longitudeDelta: 0.15,
        });
      } catch {
        // Keep the default Bhopal region.
      }
    })();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    void load();
  };

  const displayName = String(session?.user?.user_metadata?.display_name ?? 'there');
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const points = stats?.contribution_points ?? 0;
  const rank = useMemo(() => rankFor(points), [points]);

  const showVoiceNotice = () => {
    setVoiceNotice(true);
    setTimeout(() => setVoiceNotice(false), 3000);
  };

  const priorityColor = (p: string) =>
    p === 'Critical' || p === 'High' ? colors.critical : p === 'Medium' ? colors.warning : colors.accent;

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
        }
      >
        {/* Header — glass avatar, time greeting, bell with unread dot (spec §4). */}
        <LiquidGlassHeader
          name={displayName}
          initials={initials}
          greeting={timeGreeting()}
          unread={unread}
          onNotifications={() => router.push('/notifications')}
        />

        {/* Main report card — Liquid Glass, camera circle + Report/Gallery/Voice (spec §5). */}
        <Animated.View entering={motionEnabled ? FadeInDown.duration(340).delay(60) : undefined}>
          <GlassCard enterDelay={-1} style={styles.ctaCard} padded={false}>
            <Pressable
              testID="dashboard-quick-report"
              onPress={() => router.push('/(tabs)/report')}
              accessibilityRole="button"
              accessibilityLabel="See a problem — create a report"
              style={({ pressed }) => [styles.ctaTop, pressed && styles.ctaPressed]}
            >
              <LiquidGlassSurface level={3} radius={29} style={styles.ctaCamera}>
                <Ionicons name="camera" size={26} color={colors.accent} />
              </LiquidGlassSurface>
              <View style={[styles.ctaDivider, { backgroundColor: colors.border }]} />
              <View style={styles.ctaTextCol}>
                <Text style={[styles.ctaTitle, { color: colors.textPrimary }]}>See a Problem?</Text>
                <Text style={[styles.ctaBody, { color: colors.textSecondary }]}>
                  Snap a photo and let AI build the report.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </Pressable>

            <View style={styles.ctaActions}>
              <LiquidGlassButton
                onPress={() => router.push('/(tabs)/report')}
                accessibilityLabel="Report with camera"
                style={styles.ctaAction}
              >
                <Ionicons name="camera-outline" size={17} color={colors.textPrimary} />
                <Text style={[styles.ctaActionText, { color: colors.textPrimary }]}>Report</Text>
              </LiquidGlassButton>
              <LiquidGlassButton
                testID="dashboard-gallery"
                onPress={() => router.push('/(tabs)/report?source=gallery')}
                accessibilityLabel="Report from gallery"
                style={styles.ctaAction}
              >
                <Ionicons name="image-outline" size={17} color={colors.textPrimary} />
                <Text style={[styles.ctaActionText, { color: colors.textPrimary }]}>Gallery</Text>
              </LiquidGlassButton>
              <LiquidGlassButton
                testID="dashboard-voice"
                onPress={showVoiceNotice}
                accessibilityLabel="Voice reporting"
                style={styles.ctaAction}
              >
                <Ionicons name="mic-outline" size={17} color={colors.textPrimary} />
                <Text style={[styles.ctaActionText, { color: colors.textPrimary }]}>Voice</Text>
              </LiquidGlassButton>
            </View>
            {voiceNotice ? (
              <Text
                testID="dashboard-voice-notice"
                accessibilityRole="alert"
                style={[styles.voiceNotice, { color: colors.textSecondary }]}
              >
                Voice reporting is coming soon — use Report or Gallery for now.
              </Text>
            ) : null}
          </GlassCard>
        </Animated.View>

        {/* Live API values stay in one compact city overview. */}
        {!error ? (
          <View style={styles.statsIntro}>
            <View>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Civic overview</Text>
              <Text style={[styles.statsCaption, { color: colors.textMuted }]}>Community reports at a glance</Text>
            </View>
            <View style={[styles.livePill, { borderColor: colors.glassBorder, backgroundColor: colors.glass }]}>
              <View style={[styles.liveDot, { backgroundColor: loading ? colors.warning : colors.success }]} />
              <Text style={[styles.liveLabel, { color: colors.textSecondary }]}>
                {loading ? 'SYNCING' : 'LIVE'}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Stats — 2×2 glass grid with animated counting (spec §6). */}
        {error === 'api-unconfigured' ? (
          <GlassCard style={styles.notice} enterDelay={motionEnabled ? 160 : -1}>
            <Ionicons name="cloud-offline" size={30} color={colors.warning} />
            <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>Backend not connected</Text>
            <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>
              Set EXPO_PUBLIC_API_URL in .env and deploy the backend to see live
              statistics. Your account and navigation still work.
            </Text>
          </GlassCard>
        ) : error ? (
          <GlassCard style={styles.notice} enterDelay={motionEnabled ? 160 : -1}>
            <Ionicons name="alert-circle" size={30} color={colors.danger} />
            <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>Couldn't load stats</Text>
            <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>{error}</Text>
            <AnimatedButton
              testID="dashboard-retry"
              label="Retry"
              variant="secondary"
              onPress={() => {
                setLoading(true);
                void load();
              }}
              style={styles.retryBtn}
            />
          </GlassCard>
        ) : loading && !stats ? (
          <View style={styles.statGrid}>
            {[0, 1, 2, 3].map((key) => (
              <GlassCard key={key} style={styles.statCell} enterDelay={-1}>
                <View style={styles.statSkeleton}>
                  <GlassSkeleton width={36} height={12} round />
                  <GlassSkeleton width={58} height={28} />
                  <GlassSkeleton width={94} height={11} />
                </View>
              </GlassCard>
            ))}
          </View>
        ) : (
          <View style={styles.statGrid}>
            <AnimatedStat
              testID="stat-total"
              label="Total Reports"
              value={stats?.total_reports ?? 0}
              icon={<Ionicons name="documents" size={22} color={colors.textPrimary} />}
              enterDelay={staggerDelay(0, motionEnabled ? 180 : 0)}
              style={styles.statCell}
            />
            <AnimatedStat
              testID="stat-resolved"
              label="Resolved"
              value={stats?.resolved_reports ?? 0}
              icon={<Ionicons name="checkmark-done" size={22} color={colors.success} />}
              trendTone="success"
              enterDelay={staggerDelay(1, motionEnabled ? 180 : 0)}
              style={styles.statCell}
            />
            <AnimatedStat
              testID="stat-pending"
              label="Pending"
              value={stats?.pending_reports ?? 0}
              icon={<Ionicons name="time" size={22} color={colors.warning} />}
              enterDelay={staggerDelay(2, motionEnabled ? 180 : 0)}
              style={styles.statCell}
            />
            <AnimatedStat
              testID="stat-high"
              label="High Priority"
              value={stats?.high_priority_reports ?? 0}
              icon={<Ionicons name="flame" size={22} color={colors.critical} />}
              trendTone="danger"
              enterDelay={staggerDelay(3, motionEnabled ? 180 : 0)}
              style={styles.statCell}
            />
          </View>
        )}

        {/* Contribution & rewards (spec §7): animated ring + rank + rewards. */}
        <GlassCard style={styles.section} enterDelay={motionEnabled ? 320 : -1}>
          <View style={styles.contribRow}>
            <LiquidGlassProgress progress={Math.min(1, points / 500)} size={72} enterDelay={400}>
              <Ionicons name="star" size={26} color={colors.accent} />
            </LiquidGlassProgress>
            <View style={styles.contribPoints} testID="stat-points">
              <Text style={[styles.pointsValue, { color: colors.textPrimary }]}>{points}</Text>
              <Text style={[styles.pointsLabel, { color: colors.textSecondary }]}>
                Contribution Points
              </Text>
            </View>
            <View style={[styles.vDivider, { backgroundColor: colors.border }]} />
            <View style={styles.rankCol}>
              <Ionicons name="trophy-outline" size={20} color={colors.textPrimary} />
              <Text style={[styles.rankValue, { color: colors.textPrimary }]}>{rank}</Text>
              <Text style={[styles.rankLabel, { color: colors.textMuted }]}>Rank</Text>
            </View>
          </View>
          <LiquidGlassButton
            testID="dashboard-rewards"
            onPress={() => router.push('/(tabs)/leaderboard')}
            accessibilityLabel="View rewards"
            style={styles.rewardsBtn}
          >
            <Ionicons name="gift-outline" size={17} color={colors.textPrimary} />
            <Text style={[styles.ctaActionText, { color: colors.textPrimary }]}>View Rewards</Text>
          </LiquidGlassButton>
        </GlassCard>

        {/* Recent activity (spec §8): badge + time + press to details. */}
        <GlassCard style={styles.section} enterDelay={motionEnabled ? 400 : -1}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Recent Activity</Text>
            <Ionicons name="pulse" size={18} color={colors.textSecondary} />
          </View>
          {loading && recent.length === 0 ? (
            <View style={styles.skeletonCol}>
              <GlassSkeleton height={44} testID="recent-skeleton-1" />
              <GlassSkeleton height={44} testID="recent-skeleton-2" />
            </View>
          ) : recent.length === 0 ? (
            <Text style={[styles.empty, { color: colors.textMuted }]}>
              No activity yet. Your reports will appear here.
            </Text>
          ) : (
            recent.map((item, i) => (
              <Animated.View
                key={item.id}
                entering={motionEnabled ? FadeInDown.duration(280).delay(staggerDelay(i, 60)) : undefined}
              >
                <Pressable
                  testID={`recent-${item.id}`}
                  onPress={() => router.push(`/report/${item.id}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.title}, ${item.status}`}
                  style={({ pressed }) => [styles.activityRow, pressed && styles.activityPressed]}
                >
                  <View
                    style={[
                      styles.activityIcon,
                      {
                        backgroundColor:
                          item.status === 'Resolved' ? colors.successTint : colors.glass,
                        borderColor: colors.glassBorder,
                      },
                    ]}
                  >
                    <Ionicons
                      name={item.status === 'Resolved' ? 'checkmark-done' : 'alert-circle-outline'}
                      size={16}
                      color={item.status === 'Resolved' ? colors.success : colors.warning}
                    />
                  </View>
                  <View style={styles.activityTextCol}>
                    <Text style={[styles.activityTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={[styles.activityTime, { color: colors.textMuted }]}>
                      {timeAgo(item.created_at)}
                    </Text>
                  </View>
                  <LiquidGlassBadge label={item.status} tone={statusTone(item.status)} />
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </Pressable>
              </Animated.View>
            ))
          )}
        </GlassCard>

        {/* Nearby issues — glass map preview + Explore Map (spec §9). */}
        <GlassCard style={[styles.section, styles.lastSection]} enterDelay={motionEnabled ? 460 : -1}>
          <View style={styles.sectionHead}>
            <View style={styles.sectionHeadLeft}>
              <Ionicons name="location" size={18} color={colors.textPrimary} />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Nearby Issues</Text>
            </View>
            <LiquidGlassButton
              testID="dashboard-nearby"
              onPress={() => router.push('/(tabs)/map')}
              accessibilityLabel="Explore map"
              style={styles.exploreBtn}
            >
              <Text style={[styles.exploreText, { color: colors.textPrimary }]}>Explore Map</Text>
              <Ionicons name="chevron-forward" size={15} color={colors.textPrimary} />
            </LiquidGlassButton>
          </View>

          {isApiConfigured() && !error ? (
            <View style={[styles.mapWrap, { borderColor: colors.border }]} pointerEvents="none">
              {feed.length === 0 && loading ? (
                <GlassSkeleton height={120} style={{ borderRadius: radius.sm }} testID="map-skeleton" />
              ) : (
                <>
                  <MapView
                    style={StyleSheet.absoluteFill}
                    region={userRegion}
                    showsUserLocation
                    showsMyLocationButton={false}
                    scrollEnabled={false}
                    zoomEnabled={false}
                    pitchEnabled={false}
                    rotateEnabled={false}
                  >
                    {feed.slice(0, 14).map((r) => (
                      <Marker
                        key={r.id}
                        coordinate={{ latitude: r.latitude, longitude: r.longitude }}
                        tracksViewChanges={false}
                      >
                        <View
                          style={[
                            styles.feedDot,
                            { borderColor: colors.glassBorder, backgroundColor: priorityColor(r.priority) },
                          ]}
                        />
                      </Marker>
                    ))}
                  </MapView>
                  <LiquidGlassSurface level={4} radius={999} style={styles.countBadge} intensity={24}>
                    <View style={styles.countInner}>
                      <Ionicons name="pin" size={13} color={colors.accent} />
                      <Text style={[styles.countText, { color: colors.textPrimary }]}>
                        {feed.length} issue{feed.length === 1 ? '' : 's'} reported
                      </Text>
                    </View>
                  </LiquidGlassSurface>
                </>
              )}
            </View>
          ) : null}
        </GlassCard>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxxl + 48,
  },
  ctaCard: { marginBottom: spacing.lg },
  ctaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
  },
  ctaCamera: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  ctaDivider: { width: StyleSheet.hairlineWidth, height: 40 },
  ctaPressed: { opacity: 0.9, transform: [{ scale: 0.995 }] },
  ctaTextCol: { flex: 1 },
  ctaTitle: { fontSize: 19, fontWeight: '800', letterSpacing: -0.4 },
  ctaBody: { fontSize: 13, marginTop: 3, lineHeight: 18 },
  ctaActions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  // Tighter side padding: three nowrap kit buttons (icon+label) must fit
  // one row inside the card — default px-5 overflowed and clipped Voice.
  ctaAction: { flex: 1, minHeight: 46, paddingHorizontal: 8 },
  ctaActionText: { fontSize: 13.5, fontWeight: '700' },
  voiceNotice: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 17,
  },
  notice: { alignItems: 'center', marginTop: spacing.xs },
  noticeTitle: { fontSize: 16, fontWeight: '700', marginTop: 10 },
  noticeBody: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  retryBtn: { marginTop: 14, minWidth: 140 },
  statsIntro: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  statsCaption: { fontSize: 12, marginTop: 3 },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 6 },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  liveLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  statCell: { width: '47.5%', flexGrow: 1 },
  statSkeleton: { gap: 9 },
  section: { marginTop: spacing.lg },
  lastSection: { marginBottom: spacing.sm },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  contribRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  contribPoints: { flex: 1 },
  pointsValue: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  pointsLabel: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  vDivider: { width: StyleSheet.hairlineWidth, height: 44 },
  rankCol: { alignItems: 'center', minWidth: 74, gap: 2 },
  rankValue: { fontSize: 14, fontWeight: '800', marginTop: 2 },
  rankLabel: { fontSize: 10.5, fontWeight: '600' },
  rewardsBtn: { marginTop: 14, minHeight: 46 },
  skeletonCol: { gap: 10 },
  empty: { fontSize: 13, lineHeight: 19 },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
    borderRadius: radius.md,
  },
  activityPressed: { opacity: 0.7, transform: [{ scale: 0.99 }] },
  activityIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityTextCol: { flex: 1 },
  activityTitle: { fontSize: 14, fontWeight: '600' },
  activityTime: { fontSize: 11.5, marginTop: 3, fontWeight: '500' },
  mapWrap: {
    height: 130,
    borderRadius: radius.sm, // concentric: card 24 − padding 16 = 8
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth * 2,
    // borderColor set inline from theme to define the clipped map pane
  },
  countBadge: { position: 'absolute', left: 10, bottom: 10 },
  countInner: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7 },
  countText: { fontSize: 12, fontWeight: '700' },
  exploreBtn: { minHeight: 40, paddingHorizontal: 14 },
  exploreText: { fontSize: 13, fontWeight: '700' },
  feedDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
});
