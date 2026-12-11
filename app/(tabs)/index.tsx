import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { spacing, useTheme } from '../../src/theme';
import {
  AnimatedButton,
  AnimatedStat,
  GlassCard,
  Screen,
  staggerDelay,
} from '../../src/components';
import { useMotionEnabled } from '../../src/hooks/useMotion';
import { useAuth } from '../../src/stores/useAuth';
import { env, isApiConfigured } from '../../src/lib/env';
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

export default function Dashboard() {
  const { colors, resolved } = useTheme();
  const motionEnabled = useMotionEnabled();
  const { session } = useAuth();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
  }, [session?.access_token]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    void load();
  };

  const displayName = String(session?.user?.user_metadata?.display_name ?? 'there');

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
        }
      >
        {/* Header */}
        <Animated.View entering={motionEnabled ? FadeInDown.duration(320) : undefined} style={styles.headerRow}>
          <View>
            <Text style={[styles.hello, { color: colors.textMuted }]}>GOOD TO SEE YOU</Text>
            <Text style={[styles.name, { color: colors.textPrimary }]}>{displayName}</Text>
          </View>
          <AnimatedButton
            testID="dashboard-notifications"
            label=""
            accessibilityLabel="Notifications"
            variant="secondary"
            onPress={() => router.push('/notifications')}
            icon={<Ionicons name="notifications-outline" size={20} color={colors.textPrimary} />}
            style={styles.iconBtn}
            haptic={false}
          />
        </Animated.View>

        {/* Quick report CTA */}
        <Animated.View entering={motionEnabled ? FadeInDown.duration(340).delay(80) : undefined}>
          <LinearGradient
            colors={[colors.accent, resolved === 'dark' ? '#1D4ED8' : '#1D4ED8']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cta}
          >
            <View style={styles.ctaRow}>
              <View style={styles.ctaIcon}>
                <Ionicons name="camera" size={26} color="#FFF" />
              </View>
              <View style={styles.ctaTextCol}>
                <Text style={styles.ctaTitle}>See a problem?</Text>
                <Text style={styles.ctaBody}>Snap a photo and let AI build the report.</Text>
              </View>
            </View>
            <AnimatedButton
              testID="dashboard-quick-report"
              label="Report an Issue"
              variant="secondary"
              onPress={() => router.push('/(tabs)/report')}
              style={styles.ctaBtn}
              textStyle={{ color: '#FFF', fontWeight: '700' }}
            />
          </LinearGradient>
        </Animated.View>

        {/* Stats */}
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
              icon={<Ionicons name="documents" size={22} color={colors.accent} />}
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
              icon={<Ionicons name="flame" size={22} color={colors.danger} />}
              trendTone="danger"
              enterDelay={staggerDelay(3, motionEnabled ? 180 : 0)}
              style={styles.statCell}
            />
          </View>
        )}

        {/* Contribution */}
        <GlassCard style={styles.section} enterDelay={motionEnabled ? 320 : -1}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Your contribution</Text>
            <Ionicons name="ribbon" size={18} color={colors.secondary} />
          </View>
          <View style={styles.pointsRow}>
            <AnimatedStat
              testID="stat-points"
              label="Contribution points"
              value={stats?.contribution_points ?? 0}
              progress={Math.min(1, (stats?.contribution_points ?? 0) / 500)}
              icon={<Ionicons name="star" size={18} color={colors.accent} />}
              enterDelay={motionEnabled ? 360 : 0}
            />
          </View>
        </GlassCard>

        {/* Recent activity */}
        <GlassCard style={styles.section} enterDelay={motionEnabled ? 400 : -1}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Recent activity</Text>
            <Ionicons name="pulse" size={18} color={colors.secondary} />
          </View>
          {recent.length === 0 ? (
            <Text style={[styles.empty, { color: colors.textMuted }]}>
              {loading ? 'Loading…' : 'No activity yet. Your reports will appear here.'}
            </Text>
          ) : (
            recent.map((item, i) => (
              <Animated.View
                key={item.id}
                entering={motionEnabled ? FadeInDown.duration(280).delay(staggerDelay(i, 60)) : undefined}
              >
                <View style={[styles.activityRow, { borderBottomColor: colors.border }]}>
                  <View style={[styles.activityDot, { backgroundColor: colors.accent }]} />
                  <Text style={[styles.activityTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[styles.activityStatus, { color: colors.textMuted }]}>{item.status}</Text>
                </View>
              </Animated.View>
            ))
          )}
        </GlassCard>

        {/* Nearby issues entry */}
        <AnimatedButton
          testID="dashboard-nearby"
          label="Explore nearby issues on the map"
          variant="secondary"
          onPress={() => router.push('/(tabs)/map')}
          style={styles.section}
          icon={<Ionicons name="location" size={18} color={colors.textPrimary} />}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxl },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  hello: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  name: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4, marginTop: 2 },
  iconBtn: { minHeight: 44, width: 44, paddingHorizontal: 0 },
  cta: { borderRadius: 20, padding: 18, marginBottom: spacing.lg },
  ctaRow: { flexDirection: 'row', alignItems: 'center' },
  ctaIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  ctaTextCol: { flex: 1 },
  ctaTitle: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  ctaBody: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 },
  ctaBtn: { marginTop: 16, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  statCell: { width: '47.5%', flexGrow: 1 },
  notice: { alignItems: 'center', marginTop: spacing.xs },
  noticeTitle: { fontSize: 16, fontWeight: '700', marginTop: 10 },
  noticeBody: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  retryBtn: { marginTop: 14, minWidth: 140 },
  section: { marginTop: spacing.lg },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  pointsRow: {},
  empty: { fontSize: 13, lineHeight: 19 },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  activityDot: { width: 8, height: 8, borderRadius: 4 },
  activityTitle: { flex: 1, fontSize: 14, fontWeight: '500' },
  activityStatus: { fontSize: 12, fontWeight: '600' },
});
