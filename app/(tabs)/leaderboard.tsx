import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { palette, radius, spacing, useTheme } from '../../src/theme';
import { AnimatedButton, GlassCard, GlassSkeleton, LiquidGlassChip, Screen, staggerDelay } from '../../src/components';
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

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Animated.View entering={motionEnabled ? FadeInDown.duration(320) : undefined} style={styles.head}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Leaderboard</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Transparent scoring: 10 pts per accepted report, +20 for verified resolution.
          Spam earns zero.
        </Text>
      </Animated.View>

      {/* Scope switch — actually refetches. */}
      <View style={styles.scopeRow}>
        {(['overall', 'monthly'] as Scope[]).map((s) => (
          <LiquidGlassChip
            key={s}
            testID={`leaderboard-scope-${s}`}
            label={s === 'overall' ? 'Overall' : 'This Month'}
            selected={scope === s}
            size="md"
            onPress={() => setScope(s)}
            style={styles.scopeBtn}
          />
        ))}
      </View>

      {error === 'api-unconfigured' ? (
        <GlassCard style={styles.notice} enterDelay={-1}>
          <Ionicons name="cloud-offline" size={30} color={colors.warning} />
          <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>Backend not connected</Text>
          <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>
            Rankings are computed server-side from verified database values. Configure
            the API to see them.
          </Text>
        </GlassCard>
      ) : error ? (
        <GlassCard style={styles.notice} enterDelay={-1}>
          <Ionicons name="alert-circle" size={30} color={colors.danger} />
          <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>Couldn't load rankings</Text>
          <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>{error}</Text>
          <AnimatedButton label="Retry" variant="secondary" onPress={() => void load()} testID="leaderboard-retry" style={styles.retryBtn} />
        </GlassCard>
      ) : loading ? (
        <View accessibilityLabel="Loading rankings">
          {[0, 1, 2, 3, 4].map((key) => (
            <View key={key} testID={`leaderboard-skeleton-${key}`}>
              <GlassCard style={styles.row} enterDelay={-1}>
                <View style={styles.rowInner}>
                  <GlassSkeleton width={40} height={40} style={styles.skeletonRank} />
                  <View style={styles.nameCol}>
                    <GlassSkeleton width="62%" height={14} />
                    <GlassSkeleton width="84%" height={11} style={styles.skeletonMeta} />
                  </View>
                  <View style={styles.pointsCol}>
                    <GlassSkeleton width={34} height={20} />
                    <GlassSkeleton width={20} height={8} style={styles.skeletonPointsLabel} />
                  </View>
                </View>
              </GlassCard>
            </View>
          ))}
        </View>
      ) : entries.length === 0 ? (
        <GlassCard style={styles.notice} enterDelay={-1}>
          <Ionicons name="people" size={30} color={colors.textMuted} />
          <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>No rankings yet</Text>
          <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>
            Be the first to earn contribution points with an accepted report.
          </Text>
        </GlassCard>
      ) : (
        entries.map((entry, i) => (
          <Animated.View
            key={`${entry.rank}-${entry.display_name}`}
            entering={motionEnabled ? FadeInDown.duration(300).delay(staggerDelay(i, 60, 50)) : undefined}
          >
            <GlassCard
              style={[styles.row, i < 3 && { borderColor: medal(entry.rank) }]}
              enterDelay={-1}
              elevated={i < 3}
            >
              <View style={styles.rowInner}>
                <View style={[styles.rankBadge, { backgroundColor: colors.inputBg }]}>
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
                  <Text style={[styles.points, { color: colors.accent }]}>{entry.contribution_points}</Text>
                  <Text style={[styles.pointsLabel, { color: colors.textMuted }]}>pts</Text>
                </View>
              </View>
            </GlassCard>
          </Animated.View>
        ))
      )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { width: '100%', maxWidth: 780, alignSelf: 'center', paddingBottom: spacing.xxxl + 48 },
  head: { marginBottom: spacing.lg },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { fontSize: 13, marginTop: 6, lineHeight: 19 },
  scopeRow: { flexDirection: 'row', gap: 10, marginBottom: spacing.lg },
  scopeBtn: { flex: 1, minHeight: 46 },
  notice: { alignItems: 'center' },
  noticeTitle: { fontSize: 16, fontWeight: '700', marginTop: 10 },
  noticeBody: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  retryBtn: { marginTop: 14, minWidth: 140 },
  row: { marginBottom: 10, paddingVertical: 4 },
  rowInner: { flexDirection: 'row', alignItems: 'center' },
  skeletonRank: { borderRadius: radius.md, marginRight: 12 },
  skeletonMeta: { marginTop: 6 },
  skeletonPointsLabel: { marginTop: 5 },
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
