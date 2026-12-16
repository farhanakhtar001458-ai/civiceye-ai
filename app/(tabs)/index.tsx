import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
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
  LiquidGlassIconButton,
  LiquidGlassProgress,
  ScreenHeading,
  LiquidGlassSurface,
  Screen,
  ScreenScrollView,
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
      <ScreenScrollView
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

        {/* A clear, single-action entry point; quick actions keep the existing camera, gallery and voice flows. */}
        <Animated.View entering={motionEnabled ? FadeInDown.duration(340).delay(60) : undefined}>
          <GlassCard enterDelay={-1} style={styles.ctaCard} padded={false}>
            <View style={styles.heroStage}>
              <LinearGradient
                colors={['#F2F8FF', '#E5F2FF', '#F2FAFF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
              <View style={styles.heroTopline}>
                <View style={[styles.heroDot, { backgroundColor: colors.accent }]} />
                <Text style={[styles.heroKicker, { color: colors.accent }]}>CIVIC ACTION</Text>
                <View style={styles.heroAiBadge}>
                  <Ionicons name="sparkles" size={12} color={colors.secondary} />
                  <Text style={[styles.heroAiText, { color: colors.secondary }]}>AI assisted</Text>
                </View>
              </View>
              <View style={styles.ctaTop}>
                <LiquidGlassIconButton
                  onPress={() => router.push('/(tabs)/report')}
                  accessibilityLabel="Camera — create a report"
                  size={58}
                  style={styles.ctaCamera}
                >
                  <Ionicons name="camera" size={24} color={colors.accent} />
                </LiquidGlassIconButton>
                <Pressable
                  testID="dashboard-quick-report"
                  onPress={() => router.push('/(tabs)/report')}
                  accessibilityRole="button"
                  accessibilityLabel="See a problem — create a report"
                  style={styles.ctaTextAction}
                >
                  <View style={styles.ctaTextCol}>
                    <Text style={[styles.ctaTitle, { color: colors.textPrimary }]}>See a problem?</Text>
                    <Text style={[styles.ctaBody, { color: colors.textSecondary }]}>
                      Capture it. We’ll help get it noticed.
                    </Text>
                  </View>
                  <View style={[styles.ctaArrow, { backgroundColor: 'rgba(255,255,255,0.78)' }]}>
                    <Ionicons name="arrow-forward" size={17} color={colors.accent} />
                  </View>
                </Pressable>
              </View>
              <View style={[styles.ctaDivider, { backgroundColor: 'rgba(23,104,200,0.12)' }]} />
              <View style={styles.ctaActions}>
                <LiquidGlassButton
                  onPress={() => router.push('/(tabs)/report')}
                  accessibilityLabel="Report with camera"
                  paddingHorizontal={8}
                  style={styles.ctaAction}
                >
                  <Ionicons name="camera-outline" size={17} color={colors.textPrimary} />
                  <Text style={[styles.ctaActionText, { color: colors.textPrimary }]}>Report</Text>
                </LiquidGlassButton>
                <LiquidGlassButton
                  testID="dashboard-gallery"
                  onPress={() => router.push('/(tabs)/report?source=gallery')}
                  accessibilityLabel="Report from gallery"
                  paddingHorizontal={8}
                  style={styles.ctaAction}
                >
                  <Ionicons name="image-outline" size={17} color={colors.textPrimary} />
                  <Text style={[styles.ctaActionText, { color: colors.textPrimary }]}>Gallery</Text>
                </LiquidGlassButton>
                <LiquidGlassButton
                  testID="dashboard-voice"
                  onPress={showVoiceNotice}
                  accessibilityLabel="Voice reporting"
                  paddingHorizontal={8}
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
            </View>
          </GlassCard>
        </Animated.View>

        <ScreenHeading
          eyebrow="YOUR IMPACT"
          title="Community impact"
          description="A live view of the issues you’re helping move forward."
          compact
        />

        {/* Live totals stay connected to the dashboard API. */}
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

        {/* Contribution ladder remains derived from the live API point total. */}
        <GlassCard style={styles.section} enterDelay={motionEnabled ? 320 : -1}>
          <View style={styles.contribHeading}>
            <View>
              <Text style={[styles.miniEyebrow, { color: colors.accent }]}>YOUR CONTRIBUTION</Text>
              <Text style={[styles.contribTitle, { color: colors.textPrimary }]}>Every report moves things</Text>
            </View>
            <View style={[styles.rankIcon, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="trophy" size={17} color={colors.accent} />
            </View>
          </View>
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
            <View>
              <Text style={[styles.miniEyebrow, { color: colors.accent }]}>LATEST UPDATES</Text>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Recent activity</Text>
            </View>
            <View style={[styles.sectionIcon, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="pulse" size={17} color={colors.accent} />
            </View>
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
      </ScreenScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  ctaCard: { marginBottom: spacing.xl },
  heroStage: { overflow: 'hidden', position: 'relative' },
  heroTopline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginHorizontal: 16,
    marginTop: 16,
  },
  heroDot: { width: 7, height: 7, borderRadius: 4 },
  heroKicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, flex: 1 },
  heroAiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.72)',
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  heroAiText: { fontSize: 11, fontWeight: '700' },
  ctaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 16,
    paddingTop: 15,
    paddingBottom: 17,
  },
  ctaCamera: { width: 58, height: 58 },
  ctaTextAction: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58 },
  ctaTextCol: { flex: 1, minWidth: 0 },
  ctaTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.55 },
  ctaBody: { fontSize: 13, marginTop: 4, lineHeight: 18 },
  ctaArrow: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  ctaDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
  ctaActions: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 13,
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
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  statCell: { width: '47.5%', flexGrow: 1 },
  section: { marginTop: spacing.lg },
  lastSection: { marginBottom: spacing.sm },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  sectionTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.25, marginTop: 2 },
  miniEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  sectionIcon: { width: 34, height: 34, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  contribHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  contribTitle: { fontSize: 16, fontWeight: '700', marginTop: 4, letterSpacing: -0.2 },
  rankIcon: { width: 34, height: 34, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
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
    // borderColor set inline from theme (hairline defines the pane on white)
  },
  countBadge: { position: 'absolute', left: 10, bottom: 10 },
  countInner: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7 },
  countText: { fontSize: 12, fontWeight: '700' },
  exploreBtn: { minHeight: 40, paddingHorizontal: 14 },
  exploreText: { fontSize: 13, fontWeight: '700' },
  feedDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
});
