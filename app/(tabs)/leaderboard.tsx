import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { palette, radius, spacing, useTheme } from '../../src/theme';
import { AnimatedButton, GlassCard, Screen, ScreenHeading, ScreenScrollView, staggerDelay } from '../../src/components';
import { useMotionEnabled } from '../../src/hooks/useMotion';
import { useAuth } from '../../src/stores/useAuth';
import { apiFetch } from '../../src/api/client';
import { isApiConfigured } from '../../src/lib/env';

interface LeaderboardEntry {
  rank: number;
  display_name: string;
  contribution_points: number;
  accepted_reports: number;
  verified_resolved: number;
  monthly_points: number;
}

type Scope = 'overall' | 'monthly';

export default function Leaderboard() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const { session } = useAuth();
  const [scope, setScope] = useState<Scope>('overall');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isApiConfigured()) {
      setError('api-unconfigured');
      setLoading(false);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch<LeaderboardEntry[]>(
        `/api/leaderboard?scope=${scope}`,
        { token: session?.access_token },
      );
      setEntries(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [scope, session?.access_token]);

  useEffect(() => {
    void load();
  }, [load]);

  const medal = (rank: number) =>
    rank === 1 ? colors.warning : rank === 2 ? palette.grey300 : rank === 3 ? '#D97706' : colors.textMuted;
  const leader = entries.find((entry) => entry.rank === 1);
  const otherEntries = entries.filter((entry) => entry !== leader);
  const pointsFor = (entry: LeaderboardEntry) =>
    scope === 'monthly' ? entry.monthly_points : entry.contribution_points;

  return (
    <Screen>
      <ScreenScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Animated.View entering={motionEnabled ? FadeInDown.duration(320) : undefined}>
        <ScreenHeading
          eyebrow="CIVIC CONTRIBUTIONS"
          title="Community leaderboard"
          description="10 points per accepted report, plus 20 for a verified resolution. Spam earns zero."
        />
      </Animated.View>

      {/* Scope switch — actually refetches. */}
      <View style={[styles.scopeRow, { backgroundColor: 'rgba(255,255,255,0.68)', borderColor: colors.border }]}>
        {(['overall', 'monthly'] as Scope[]).map((s) => (
          <AnimatedButton
            key={s}
            testID={`leaderboard-scope-${s}`}
            label={s === 'overall' ? 'Overall' : 'This month'}
            variant={scope === s ? 'primary' : 'secondary'}
            onPress={() => setScope(s)}
            style={styles.scopeBtn}
            textStyle={{ fontSize: 13, fontWeight: '700' }}
          />
        ))}
      </View>

      {error === 'api-unconfigured' ? (
        <LeaderboardNotice icon="cloud-offline" title="Backend not connected">
          Rankings are computed server-side from verified database values. Configure the API to see them.
        </LeaderboardNotice>
      ) : error ? (
        <LeaderboardNotice
          icon="alert-circle"
          title="Couldn't load rankings"
          action={
            <AnimatedButton
              label="Retry"
              variant="secondary"
              onPress={() => void load()}
              testID="leaderboard-retry"
              style={styles.retryBtn}
            />
          }
        >
          {error}
        </LeaderboardNotice>
      ) : loading ? (
        <LeaderboardNotice loading>Loading rankings…</LeaderboardNotice>
      ) : entries.length === 0 ? (
        <LeaderboardNotice icon="people" title="No rankings yet">
          Be the first to earn contribution points with an accepted report.
        </LeaderboardNotice>
      ) : (
        <>
          {leader ? (
            <Animated.View entering={motionEnabled ? FadeInDown.duration(320).delay(70) : undefined}>
              <GlassCard style={styles.leaderCard} enterDelay={-1} elevated>
                <LinearGradient
                  colors={['#EDF5FF', '#E6F3FF', '#F6FBFF']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
                <View style={styles.leaderTop}>
                  <View style={[styles.leaderMedal, { backgroundColor: 'rgba(238,177,59,0.16)' }]}>
                    <Ionicons name="trophy" size={22} color={medal(1)} />
                  </View>
                  <View style={[styles.leaderLabel, { backgroundColor: colors.accentSoft }]}>
                    <Text style={[styles.leaderLabelText, { color: colors.accent }]}>RANK #1 · {scope === 'overall' ? 'OVERALL' : 'THIS MONTH'}</Text>
                  </View>
                </View>
                <Text style={[styles.leaderEyebrow, { color: colors.accent }]}>COMMUNITY LEADER</Text>
                <Text style={[styles.leaderName, { color: colors.textPrimary }]} numberOfLines={1}>
                  {leader.display_name}
                </Text>
                <View style={styles.leaderBottom}>
                  <View style={styles.leaderMetric}>
                    <Text style={[styles.leaderPoints, { color: colors.textPrimary }]}>{pointsFor(leader)}</Text>
                    <Text style={[styles.leaderMetricLabel, { color: colors.textSecondary }]}>
                      {scope === 'overall' ? 'contribution points' : 'points this month'}
                    </Text>
                  </View>
                  <View style={[styles.leaderDivider, { backgroundColor: colors.border }]} />
                  <View style={styles.leaderSecondaryMetric}>
                    <Text style={[styles.leaderSecondaryValue, { color: colors.textPrimary }]}>{leader.accepted_reports}</Text>
                    <Text style={[styles.leaderMetricLabel, { color: colors.textSecondary }]}>accepted</Text>
                  </View>
                  <View style={styles.leaderSecondaryMetric}>
                    <Text style={[styles.leaderSecondaryValue, { color: colors.textPrimary }]}>{leader.verified_resolved}</Text>
                    <Text style={[styles.leaderMetricLabel, { color: colors.textSecondary }]}>resolved</Text>
                  </View>
                </View>
              </GlassCard>
            </Animated.View>
          ) : null}

          <View style={styles.listHeader}>
            <Text style={[styles.listTitle, { color: colors.textPrimary }]}>Full rankings</Text>
            <Text style={[styles.listCount, { color: colors.textMuted }]}>{entries.length} CONTRIBUTORS</Text>
          </View>
          {otherEntries.map((entry, i) => (
            <Animated.View
              key={`${entry.rank}-${entry.display_name}`}
              entering={motionEnabled ? FadeInDown.duration(300).delay(staggerDelay(i, 60, 50)) : undefined}
            >
              <GlassCard
                style={[styles.row, entry.rank <= 3 && { borderColor: medal(entry.rank) }]}
                enterDelay={-1}
                elevated={entry.rank <= 3}
              >
                <View style={styles.rowInner}>
                  <View style={[styles.rankBadge, { backgroundColor: entry.rank <= 3 ? 'rgba(255,255,255,0.78)' : colors.inputBg }]}>
                    {entry.rank <= 3 ? (
                      <Ionicons name="medal" size={18} color={medal(entry.rank)} />
                    ) : (
                      <Text style={[styles.rankNum, { color: colors.textMuted }]}>{entry.rank}</Text>
                    )}
                  </View>
                  <View style={styles.nameCol}>
                    <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
                      {entry.display_name}
                    </Text>
                    <Text style={[styles.nameMeta, { color: colors.textMuted }]}>
                      {entry.accepted_reports} accepted · {entry.verified_resolved} resolved
                    </Text>
                  </View>
                  <View style={styles.pointsCol}>
                    <Text style={[styles.points, { color: colors.accent }]}>{pointsFor(entry)}</Text>
                    <Text style={[styles.pointsLabel, { color: colors.textMuted }]}>pts</Text>
                  </View>
                </View>
              </GlassCard>
            </Animated.View>
          ))}
        </>
      )}
      </ScreenScrollView>
    </Screen>
  );
}

function LeaderboardNotice({
  icon,
  title,
  loading = false,
  action,
  children,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title?: string;
  loading?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const iconColor = icon === 'alert-circle' ? colors.danger : icon === 'cloud-offline' ? colors.warning : colors.textMuted;

  return (
    <GlassCard style={styles.notice} enterDelay={-1}>
      <View style={styles.noticeContent}>
        {loading ? <ActivityIndicator size="small" color={colors.accent} /> : null}
        {icon ? <Ionicons name={icon} size={30} color={iconColor} /> : null}
        {title ? (
          <Text accessibilityRole="header" style={[styles.noticeTitle, { color: colors.textPrimary }]}>
            {title}
          </Text>
        ) : null}
        <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>{children}</Text>
        {action ? <View style={styles.noticeAction}>{action}</View> : null}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  scroll: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  head: { marginBottom: spacing.lg },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { fontSize: 13, marginTop: 6, lineHeight: 19 },
  scopeRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.lg, padding: 5, borderRadius: radius.full, borderWidth: StyleSheet.hairlineWidth },
  scopeBtn: { flex: 1, minHeight: 44 },
  notice: { width: '100%' },
  noticeContent: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  noticeTitle: { width: '100%', fontSize: 16, lineHeight: 22, fontWeight: '700', textAlign: 'center', marginTop: 10 },
  noticeBody: { width: '100%', maxWidth: 480, alignSelf: 'center', fontSize: 13, textAlign: 'center', marginTop: 7, lineHeight: 20 },
  noticeAction: { width: '100%', alignItems: 'center', marginTop: 14 },
  retryBtn: { minWidth: 140 },
  leaderCard: { marginBottom: spacing.lg, overflow: 'hidden' },
  leaderTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  leaderMedal: { width: 42, height: 42, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  leaderLabel: { borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 6 },
  leaderLabelText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  leaderEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.05 },
  leaderName: { fontSize: 23, fontWeight: '800', letterSpacing: -0.6, marginTop: 3 },
  leaderBottom: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 15, paddingTop: 13, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(32,75,129,0.14)' },
  leaderMetric: { flex: 1, minWidth: 0 },
  leaderPoints: { fontSize: 23, fontWeight: '800', fontVariant: ['tabular-nums'] },
  leaderMetricLabel: { fontSize: 10.5, fontWeight: '600', marginTop: 1 },
  leaderDivider: { width: StyleSheet.hairlineWidth, height: 32 },
  leaderSecondaryMetric: { alignItems: 'center', minWidth: 46 },
  leaderSecondaryValue: { fontSize: 16, fontWeight: '800' },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  listTitle: { fontSize: 16, fontWeight: '800' },
  listCount: { fontSize: 9, fontWeight: '800', letterSpacing: 0.9 },
  row: { marginBottom: 10, paddingVertical: 4 },
  rowInner: { flexDirection: 'row', alignItems: 'center' },
  rankBadge: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rankNum: { fontSize: 15, fontWeight: '800' },
  nameCol: { flex: 1 },
  name: { fontSize: 15, fontWeight: '700' },
  nameMeta: { fontSize: 12, marginTop: 2 },
  pointsCol: { alignItems: 'flex-end' },
  points: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  pointsLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
});
