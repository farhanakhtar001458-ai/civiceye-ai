import React, { useCallback, useEffect, useState } from 'react';
import { Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { radius, spacing, useTheme } from '../../src/theme';
import {
  AnimatedButton,
  GlassCard,
  GlassSkeleton,
  LiquidGlassIconButton,
  LiquidGlassToolbar,
  Screen,
} from '../../src/components';
import { useMotionEnabled } from '../../src/hooks/useMotion';
import { useAuth } from '../../src/stores/useAuth';
import { apiFetch } from '../../src/api/client';
import { isApiConfigured } from '../../src/lib/env';

interface StatusEvent {
  status: string;
  changed_at: string;
  note?: string | null;
}

interface ReportDetails {
  id: string;
  status: string;
  category: string;
  priority: string;
  priority_score: number;
  description: string;
  created_at: string;
  image_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  analysis?: {
    confidence: number;
    severity: string;
    suggested_action?: string;
    requires_human_review?: boolean;
  } | null;
  status_history?: StatusEvent[];
  is_owner?: boolean;
}

const STATUS_STEPS = [
  'Submitted',
  'Under Review',
  'Accepted',
  'In Progress',
  'Resolved',
] as const;

const statusTone = (s: string, colors: ReturnType<typeof useTheme>['colors']) =>
  s === 'Resolved'
    ? colors.success
    : s === 'Rejected' || s === 'Needs More Information'
      ? colors.danger
      : s === 'Accepted' || s === 'In Progress'
        ? colors.accent
        : colors.warning;

export default function ReportDetailsScreen() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();

  const [report, setReport] = useState<ReportDetails | null>(null);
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
      const data = await apiFetch<ReportDetails>(`/api/reports/${encodeURIComponent(String(id))}`, {
        token: session?.access_token,
      });
      setReport(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the report.');
    } finally {
      setLoading(false);
    }
  }, [id, session?.access_token]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <Screen>
        <LiquidGlassToolbar
          title="Report Details"
          left={(
            <LiquidGlassIconButton
              testID="report-details-back"
              accessibilityLabel="Back"
              size={44}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
            </LiquidGlassIconButton>
          )}
        />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <GlassCard style={styles.card} enterDelay={-1}>
            <GlassSkeleton height={184} style={styles.loadingImage} />
          </GlassCard>
          <GlassCard style={styles.card} enterDelay={-1}>
            <GlassSkeleton width="42%" height={12} />
            <GlassSkeleton width="72%" height={22} style={styles.loadingGap} />
            <View style={styles.metaRow}>
              <GlassSkeleton width="30%" height={46} />
              <GlassSkeleton width="30%" height={46} />
              <GlassSkeleton width="30%" height={46} />
            </View>
            <GlassSkeleton height={14} style={styles.loadingGap} />
            <GlassSkeleton width="84%" height={14} style={styles.loadingLine} />
          </GlassCard>
          <Text style={[styles.loadingLabel, { color: colors.textMuted }]}>Loading report…</Text>
        </ScrollView>
      </Screen>
    );
  }

  if (error || !report) {
    return (
      <Screen>
        <Animated.View entering={motionEnabled ? FadeInDown.duration(300) : undefined}>
          <LiquidGlassToolbar
            title="Report"
            left={(
              <LiquidGlassIconButton
                testID="report-details-back"
                accessibilityLabel="Back"
                size={44}
                onPress={() => router.back()}
              >
                <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
              </LiquidGlassIconButton>
            )}
          />
        </Animated.View>
        <GlassCard style={styles.notice} enterDelay={-1}>
          <Ionicons name={error === 'api-unconfigured' ? 'cloud-offline' : 'alert-circle'} size={30} color={error === 'api-unconfigured' ? colors.warning : colors.danger} />
          <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>
            {error === 'api-unconfigured' ? 'Backend not connected' : 'Report unavailable'}
          </Text>
          <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>
            {error === 'api-unconfigured'
              ? 'Configure EXPO_PUBLIC_API_URL to load report details.'
              : (error ?? 'Unknown error.')}
          </Text>
          {error !== 'api-unconfigured' ? (
            <AnimatedButton label="Retry" variant="secondary" onPress={() => void load()} testID="report-details-retry" style={styles.retryBtn} />
          ) : null}
        </GlassCard>
      </Screen>
    );
  }

  const stepIndex = STATUS_STEPS.indexOf(report.status as (typeof STATUS_STEPS)[number]);

  return (
    <Screen>
      <Animated.View entering={motionEnabled ? FadeInDown.duration(300) : undefined}>
        <LiquidGlassToolbar
          title="Report Details"
          left={(
            <LiquidGlassIconButton
              testID="report-details-back"
              accessibilityLabel="Back"
              size={44}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
            </LiquidGlassIconButton>
          )}
        />
      </Animated.View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {report.image_url ? (
          <GlassCard style={styles.card} enterDelay={-1} padded>
            <Image source={{ uri: report.image_url }} style={styles.image} resizeMode="cover" />
          </GlassCard>
        ) : null}

        <GlassCard style={styles.card} enterDelay={motionEnabled ? 80 : -1}>
          <View style={styles.idRow}>
            <Text style={[styles.reportId, { color: colors.accent }]}>{report.id}</Text>
            <View style={[styles.pill, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.pillText, { color: statusTone(report.status, colors) }]}>
                {report.status}
              </Text>
            </View>
          </View>
          <Text style={[styles.category, { color: colors.textPrimary }]}>{report.category}</Text>
          <View style={styles.metaRow}>
            <Meta label="Priority" value={`${report.priority} (${report.priority_score})`} colors={colors} />
            <Meta
              label="Submitted"
              value={new Date(report.created_at).toLocaleDateString()}
              colors={colors}
            />
            <Meta
              label="Confidence"
              value={report.analysis ? `${Math.round(report.analysis.confidence * 100)}%` : '—'}
              colors={colors}
            />
          </View>
          <Text style={[styles.desc, { color: colors.textSecondary }]}>{report.description}</Text>
          {report.analysis?.suggested_action ? (
            <View style={[styles.actionBox, { backgroundColor: colors.inputBg }]}>
              <Ionicons name="bulb" size={16} color={colors.secondary} />
              <Text style={[styles.actionText, { color: colors.textSecondary }]}>
                {report.analysis.suggested_action}
              </Text>
            </View>
          ) : null}
          {report.analysis?.requires_human_review ? (
            <Text style={[styles.reviewNote, { color: colors.warning }]}>
              AI is uncertain — a human reviewer will confirm this classification.
            </Text>
          ) : null}
        </GlassCard>

        {/* Location — where the issue was reported */}
        {report.latitude != null && report.longitude != null ? (
          <GlassCard style={styles.card} enterDelay={motionEnabled ? 140 : -1}>
            <View style={styles.locRow}>
              <Ionicons name="location" size={18} color={colors.accent} />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, flex: 1 }]}>
                Location
              </Text>
              <AnimatedButton
                testID="report-open-map"
                label="Open in Maps"
                variant="secondary"
                size="sm"
                onPress={() =>
                  Linking.openURL(
                    `https://www.openstreetmap.org/?mlat=${report.latitude}&mlon=${report.longitude}#map=17/${report.latitude}/${report.longitude}`,
                  ).catch(() => undefined)
                }
              />
            </View>
            <Text style={[styles.locCoords, { color: colors.textSecondary }]} testID="report-coords">
              {Number(report.latitude).toFixed(report.is_owner ? 5 : 3)},{' '}
              {Number(report.longitude).toFixed(report.is_owner ? 5 : 3)}
            </Text>
            <Text style={[styles.locNote, { color: colors.textMuted }]}>
              {report.is_owner
                ? 'Coordinates as captured at submission (approximate public location — never your exact live position).'
                : 'Approximate public location (~110 m) — exact positions are never shown.'}
            </Text>
          </GlassCard>
        ) : null}

        {/* Status timeline */}
        <GlassCard style={styles.card} enterDelay={motionEnabled ? 160 : -1}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Status history</Text>
          {report.status === 'Rejected' || report.status === 'Needs More Information' ? (
            <View style={styles.timeline}>
              <TimelineDot done tone={statusTone('Submitted', colors)} />
              <Text style={[styles.timelineLabel, { color: colors.textSecondary }]}>Submitted</Text>
              <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />
              <TimelineDot done tone={statusTone(report.status, colors)} />
              <Text style={[styles.timelineLabel, { color: statusTone(report.status, colors) }]}>
                {report.status}
              </Text>
            </View>
          ) : (
            <View style={styles.timeline}>
              {STATUS_STEPS.map((step, i) => (
                <React.Fragment key={step}>
                  {i > 0 && (
                    <View
                      style={[
                        styles.timelineLine,
                        {
                          backgroundColor: stepIndex >= i ? colors.accent : colors.border,
                          height: stepIndex >= i ? 28 : 28,
                        },
                      ]}
                    />
                  )}
                  <TimelineDot done={stepIndex >= i} tone={colors.accent} />
                  <Text
                    style={[
                      styles.timelineLabel,
                      { color: stepIndex >= i ? colors.textPrimary : colors.textMuted },
                    ]}
                  >
                    {step}
                  </Text>
                </React.Fragment>
              ))}
            </View>
          )}
          {report.status_history?.length ? (
            <View style={styles.historyList}>
              {report.status_history.map((ev, i) => (
                <View key={`${ev.status}-${i}`} style={[styles.historyRow, { borderTopColor: colors.border }]}>
                  <Text style={[styles.historyStatus, { color: statusTone(ev.status, colors) }]}>
                    {ev.status}
                  </Text>
                  <Text style={[styles.historyTime, { color: colors.textMuted }]}>
                    {new Date(ev.changed_at).toLocaleString()}
                  </Text>
                  {ev.note ? (
                    <Text style={[styles.historyNote, { color: colors.textSecondary }]}>{ev.note}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </GlassCard>
      </ScrollView>
    </Screen>
  );
}

function Meta({
  label,
  value,
  colors,
}: {
  label: string;
  value: string;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  return (
    <View style={styles.metaItem}>
      <Text style={[styles.metaLabel, { color: colors.textMuted }]}>{label.toUpperCase()}</Text>
      <Text style={[styles.metaValue, { color: colors.textPrimary }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function TimelineDot({ done, tone }: { done: boolean; tone: string }) {
  return (
    <View
      style={[
        styles.dot,
        { backgroundColor: done ? tone : 'transparent', borderColor: done ? tone : '#64748B55' },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  scrollContent: { width: '100%', maxWidth: 820, alignSelf: 'center', paddingBottom: spacing.xxxl + 24 },
  loadingImage: { width: '100%', borderRadius: radius.sm },
  loadingGap: { marginTop: 14 },
  loadingLine: { marginTop: 8 },
  loadingLabel: { fontSize: 12, textAlign: 'center', paddingVertical: spacing.sm },
  card: { marginBottom: spacing.md },
  image: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.sm }, // concentric in card
  idRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  reportId: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'], flex: 1 },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full },
  pillText: { fontSize: 11, fontWeight: '800' },
  category: { fontSize: 21, fontWeight: '800', marginTop: 10 },
  metaRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  metaItem: { flex: 1 },
  metaLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  metaValue: { fontSize: 14, fontWeight: '700', marginTop: 3 },
  desc: { fontSize: 14, lineHeight: 21, marginTop: 14 },
  actionBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    marginTop: 14,
    alignItems: 'flex-start',
  },
  actionText: { fontSize: 13, flex: 1, lineHeight: 19 },
  reviewNote: { fontSize: 12, fontWeight: '600', marginTop: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 14 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  locCoords: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  locNote: { fontSize: 12, lineHeight: 17, marginTop: 4 },
  timeline: { alignItems: 'flex-start' },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
  timelineLine: { width: 2, height: 28, marginLeft: 6 },
  timelineLabel: { fontSize: 13, fontWeight: '600', marginLeft: 12, marginTop: -2, marginBottom: 2 },
  historyList: { marginTop: 16 },
  historyRow: { paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  historyStatus: { fontSize: 13, fontWeight: '700' },
  historyTime: { fontSize: 11, marginTop: 2 },
  historyNote: { fontSize: 12, marginTop: 4 },
  notice: { alignItems: 'center' },
  noticeTitle: { fontSize: 16, fontWeight: '700', marginTop: 10 },
  noticeBody: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  retryBtn: { marginTop: 14, minWidth: 140 },
});
