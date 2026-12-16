/**
 * Admin panel — mobile review queue.
 *
 * Research-driven (admin dashboard UX + our button/color research):
 * - Inline actions on each card: act without leaving the queue.
 * - One primary action per card; destructive (Reject) solid danger +
 *   confirmation modal; everything else secondary/ghost.
 * - Status = word + colored dot (never color alone); active filter chips
 *   with a result count; meaningful empty/loading/error states.
 * - Touch targets from buttonSizes (md 48 ≥ 44pt HIG / 48dp Material);
 *   palette from tokens (accentFill #2563EB 5.17:1, dangerFill 4.83:1).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { radius, spacing, useTheme } from '../src/theme';
import {
  AnimatedButton,
  GlassCard,
  GlassModal,
  GlassSkeleton,
  LiquidGlassChip,
  LiquidGlassIconButton,
  LiquidGlassToolbar,
  Screen,
} from '../src/components';
import { useMotionEnabled } from '../src/hooks/useMotion';
import { useAuth } from '../src/stores/useAuth';
import { ApiError } from '../src/api/client';
import { fetchAdminReports, updateAdminReportStatus, type AdminReportItem } from '../src/api/admin';
import { isApiConfigured } from '../src/lib/env';
import { supabase } from '../src/lib/supabase';
import { nextActions, statusToneKey, type StatusAction } from '../src/lib/reportStatus';

const FILTERS = ['', 'Submitted', 'Under Review', 'Accepted', 'In Progress', 'Resolved', 'Rejected'] as const;

export default function AdminPanel() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const { session, loading: authLoading } = useAuth();

  const [items, setItems] = useState<AdminReportItem[]>([]);
  const [filter, setFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState<{ id: string; to: string } | null>(null);
  const [confirmReject, setConfirmReject] = useState<AdminReportItem | null>(null);

  // Same guard as (tabs): no session → login screen.
  useEffect(() => {
    if (!authLoading && !session) router.replace('/(auth)/login');
  }, [authLoading, session]);

  // Admin role comes from admin_roles (RLS lets each user read only their own
  // row) — no personal email is hard-coded in the client bundle.
  const userId = session?.user?.id;
  useEffect(() => {
    if (!userId) {
      setIsAdmin(false);
      return;
    }
    let alive = true;
    (async () => {
      try {
        if (!supabase) throw new Error('supabase not configured');
        const { data, error } = await supabase
          .from('admin_roles')
          .select('user_id')
          .eq('user_id', userId)
          .maybeSingle();
        if (alive) setIsAdmin(!error && !!data);
      } catch {
        if (alive) setIsAdmin(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  const load = useCallback(
    async (silent = false) => {
      // Admins only — never fetch the queue before the role check resolves.
      if (isAdmin === null) return;
      if (!isAdmin) {
        setLoading(false);
        return;
      }
      if (!isApiConfigured()) {
        setError('api-unconfigured');
        setLoading(false);
        return;
      }
      if (!silent) {
        setError(null);
        setLoading(true);
      }
      try {
        const data = await fetchAdminReports(session?.access_token, filter || undefined);
        setItems(Array.isArray(data) ? data : []);
        setError(null);
      } catch (e) {
        if (e instanceof ApiError && e.status === 403) setForbidden(true);
        else setError(e instanceof Error ? e.message : 'Could not load reports.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [session?.access_token, filter, isAdmin],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const applyStatus = async (report: AdminReportItem, to: string) => {
    if (busy) return;
    setBusy({ id: report.id, to });
    try {
      await updateAdminReportStatus(session?.access_token, report.id, to);
      setFlash(`${report.category} → ${to}`);
      await load(true);
      setTimeout(() => setFlash(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update the status.');
    } finally {
      setBusy(null);
    }
  };

  if (authLoading || !session) return null;

  return (
    <Screen>
      <Animated.View entering={motionEnabled ? FadeInDown.duration(300) : undefined}>
        <LiquidGlassToolbar
          title="Admin Panel"
          left={(
            <LiquidGlassIconButton
              testID="admin-back"
              accessibilityLabel="Back"
              size={44}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
            </LiquidGlassIconButton>
          )}
          right={(
            <LiquidGlassIconButton
              testID="admin-refresh"
              accessibilityLabel="Refresh"
              size={44}
              onPress={() => void load()}
            >
              <Ionicons name="refresh" size={19} color={colors.textPrimary} />
            </LiquidGlassIconButton>
          )}
        />
      </Animated.View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {forbidden || isAdmin === false ? (
          <GlassCard style={styles.notice} enterDelay={-1}>
            <Ionicons name="lock-closed" size={30} color={colors.danger} />
            <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>
              Restricted admin page
            </Text>
            <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>
              This page only opens for an admin account. Sign in with an admin account to review
              reports.
            </Text>
            <AnimatedButton
              testID="admin-forbidden-back"
              label="Back to Profile"
              variant="secondary"
              onPress={() => router.replace('/(tabs)/profile')}
              style={styles.retryBtn}
            />
          </GlassCard>
        ) : error === 'api-unconfigured' ? (
          <GlassCard style={styles.notice} enterDelay={-1}>
            <Ionicons name="cloud-offline" size={30} color={colors.warning} />
            <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>Backend not connected</Text>
            <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>
              The review queue appears here once the API is configured.
            </Text>
          </GlassCard>
        ) : error && items.length === 0 ? (
          <GlassCard style={styles.notice} enterDelay={-1}>
            <Ionicons name="alert-circle" size={30} color={colors.danger} />
            <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>{error}</Text>
            <AnimatedButton
              testID="admin-retry"
              label="Retry"
              variant="secondary"
              onPress={() => void load()}
              style={styles.retryBtn}
            />
          </GlassCard>
        ) : loading ? (
          <View style={styles.skeletonList} accessibilityLabel="Loading report queue">
            <Text style={[styles.loadingLabel, { color: colors.textMuted }]}>Loading review queue…</Text>
            {[0, 1, 2].map((key) => (
              <View key={key} testID={`admin-skeleton-${key}`}>
                <GlassCard style={styles.skeletonCard} enterDelay={-1}>
                  <View style={styles.cardTop}>
                    <GlassSkeleton width={112} height={22} round />
                    <GlassSkeleton width={94} height={20} round />
                  </View>
                  <GlassSkeleton width="58%" height={16} />
                  <GlassSkeleton width="42%" height={12} />
                  <GlassSkeleton width="96%" height={13} />
                  <GlassSkeleton width="78%" height={13} />
                  <View style={styles.actions}>
                    <GlassSkeleton height={48} />
                    <View style={styles.actionRow}>
                      <GlassSkeleton width="46%" height={40} />
                      <GlassSkeleton width="46%" height={40} />
                    </View>
                  </View>
                </GlassCard>
              </View>
            ))}
          </View>
        ) : (
          <>
            {flash ? (
              <View style={[styles.flash, { backgroundColor: colors.accentSoft }]} testID="admin-flash">
                <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
                <Text style={[styles.flashText, { color: colors.accent }]}>{flash}</Text>
              </View>
            ) : null}
            {error ? (
              <View style={[styles.flash, { backgroundColor: colors.dangerFill }]}>
                <Ionicons name="alert-circle" size={16} color="#FFF" />
                <Text style={[styles.flashText, { color: '#FFF' }]}>{error}</Text>
              </View>
            ) : null}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filters}
            >
              {FILTERS.map((f) => {
                return (
                  <LiquidGlassChip
                    key={f || 'all'}
                    testID={`admin-filter-${f || 'all'}`}
                    label={f || 'All'}
                    selected={filter === f}
                    onPress={() => setFilter(f)}
                    style={styles.chip}
                  />
                );
              })}
            </ScrollView>
            <Text style={[styles.count, { color: colors.textMuted }]} testID="admin-count">
              {items.length} report{items.length === 1 ? '' : 's'}
              {filter ? ` · ${filter}` : ' · all statuses'}
            </Text>

            {items.length === 0 ? (
              <GlassCard style={styles.notice}>
                <Ionicons name="checkmark-done" size={30} color={colors.textMuted} />
                <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>Queue is clear</Text>
                <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>
                  {filter
                    ? `No reports with status "${filter}". Pick another filter or clear it.`
                    : 'New citizen reports land here for review.'}
                </Text>
                {filter ? (
                  <AnimatedButton
                    testID="admin-clear-filter"
                    label="Clear filter"
                    variant="secondary"
                    onPress={() => setFilter('')}
                    style={styles.retryBtn}
                  />
                ) : null}
              </GlassCard>
            ) : (
              items.map((report, i) => (
                <ReportCard
                  key={report.id}
                  report={report}
                  index={i}
                  busy={busy?.id === report.id ? busy.to : null}
                  allBusy={busy !== null}
                  onAction={(to) => {
                    if (to === 'Rejected') setConfirmReject(report);
                    else void applyStatus(report, to);
                  }}
                  colors={colors}
                  motionEnabled={motionEnabled}
                />
              ))
            )}
          </>
        )}
      </ScrollView>

      <GlassModal
        visible={confirmReject !== null}
        onClose={() => setConfirmReject(null)}
        placement="center"
        testID="reject-modal"
      >
        <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Reject this report?</Text>
        <Text style={[styles.modalBody, { color: colors.textSecondary }]}>
          {confirmReject ? `"${confirmReject.category}" by ${confirmReject.reporter}` : ''} will be
          closed as Rejected. You can reopen it later from the queue.
        </Text>
        <AnimatedButton
          testID="reject-confirm"
          label="Reject report"
          loadingLabel="Rejecting…"
          status={busy && confirmReject && busy.id === confirmReject.id ? 'loading' : 'idle'}
          variant="danger"
          onPress={() => {
            if (confirmReject) {
              const report = confirmReject;
              setConfirmReject(null);
              void applyStatus(report, 'Rejected');
            }
          }}
          style={styles.modalBtn}
        />
        <AnimatedButton
          testID="reject-cancel"
          label="Cancel"
          variant="ghost"
          onPress={() => setConfirmReject(null)}
        />
      </GlassModal>
    </Screen>
  );
}

function ReportCard({
  report,
  index,
  busy,
  allBusy,
  onAction,
  colors,
  motionEnabled,
}: {
  report: AdminReportItem;
  index: number;
  /** The action currently loading on THIS card ('' when idle). */
  busy: string | null;
  allBusy: boolean;
  onAction: (to: string) => void;
  colors: ReturnType<typeof useTheme>['colors'];
  motionEnabled: boolean;
}) {
  const actions: StatusAction[] = nextActions(report.status);
  const tone = statusToneKey(report.status);
  const toneColor =
    tone === 'success'
      ? colors.success
      : tone === 'danger'
        ? colors.danger
        : tone === 'accent'
          ? colors.accent
          : colors.warning;
  const highPriority = report.priority === 'High' || report.priority === 'Critical';

  const primary = actions.find((a) => a.kind === 'primary');
  const rest = actions.filter((a) => a.kind !== 'primary');

  return (
    <Animated.View entering={motionEnabled ? FadeInDown.duration(300).delay(Math.min(index, 6) * 50) : undefined}>
      <GlassCard style={styles.card}>
        <View style={styles.cardTop}>
          <View style={[styles.statusChip, { borderColor: toneColor }]}>
            <View style={[styles.statusDot, { backgroundColor: toneColor }]} />
            <Text style={[styles.statusText, { color: toneColor }]}>{report.status}</Text>
          </View>
          <View
            style={[
              styles.priorityChip,
              { borderColor: highPriority ? colors.danger : colors.border },
            ]}
          >
            <Text
              style={[
                styles.priorityText,
                { color: highPriority ? colors.danger : colors.textSecondary },
              ]}
            >
              {report.priority} · P{report.priority_score}
            </Text>
          </View>
        </View>

        <Text style={[styles.category, { color: colors.textPrimary }]} numberOfLines={1}>
          {report.category}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]}>
          {report.reporter} · {new Date(report.created_at).toLocaleDateString()}
        </Text>
        {report.description ? (
          <Text style={[styles.description, { color: colors.textSecondary }]} numberOfLines={2}>
            {report.description}
          </Text>
        ) : null}

        <View style={[styles.aiRow, { borderTopColor: colors.border }]}>
          <Ionicons
            name={report.ai ? 'sparkles' : 'help-circle-outline'}
            size={14}
            color={report.ai ? colors.accent : colors.textMuted}
          />
          <Text style={[styles.aiText, { color: report.ai ? colors.textSecondary : colors.textMuted }]} numberOfLines={1}>
            {report.ai
              ? `AI: ${report.ai.category} · ${Math.round(report.ai.confidence * 100)}%${
                  report.ai.requires_human_review ? ' · needs review' : ''
                }`
              : 'AI analysis unavailable — fallback category'}
          </Text>
        </View>

        {actions.length > 0 ? (
          <View style={styles.actions}>
            {primary ? (
              <AnimatedButton
                testID={`admin-action-${report.id}-${primary.to}`}
                label={primary.label}
                variant="primary"
                size="md"
                disabled={allBusy}
                status={busy === primary.to ? 'loading' : 'idle'}
                onPress={() => onAction(primary.to)}
                style={styles.primaryBtn}
              />
            ) : null}
            {rest.length > 0 ? (
              <View style={styles.actionRow}>
                {rest.map((a) => (
                  <AnimatedButton
                    key={a.to}
                    testID={`admin-action-${report.id}-${a.to}`}
                    label={a.label}
                    variant={a.kind === 'danger' ? 'danger' : 'secondary'}
                    size="sm"
                    disabled={allBusy}
                    status={busy === a.to ? 'loading' : 'idle'}
                    onPress={() => onAction(a.to)}
                    style={styles.actionBtn}
                  />
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </GlassCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: {
    width: '100%',
    maxWidth: 840,
    alignSelf: 'center',
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  notice: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  noticeTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  noticeBody: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retryBtn: { marginTop: spacing.sm, minWidth: 160 },
  flash: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  flashText: { fontSize: 13, fontWeight: '600', flex: 1 },
  filters: { gap: spacing.sm, paddingVertical: 2 },
  chip: { minHeight: 40, paddingHorizontal: spacing.sm, borderRadius: radius.full },
  count: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  loadingLabel: { fontSize: 13, fontWeight: '600', marginBottom: spacing.xs },
  skeletonList: { gap: spacing.md },
  skeletonCard: { gap: spacing.sm },
  card: { gap: spacing.sm },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full ?? 999,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '700' },
  priorityChip: { borderWidth: 1, borderRadius: radius.full ?? 999, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  priorityText: { fontSize: 12, fontWeight: '600' },
  category: { fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 12, fontWeight: '500' },
  description: { fontSize: 14, lineHeight: 20 },
  aiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
  },
  aiText: { fontSize: 12, flex: 1 },
  actions: { gap: spacing.sm, marginTop: spacing.xs ?? 4 },
  primaryBtn: { width: '100%' },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  actionBtn: { flex: 1 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: spacing.sm },
  modalBody: { fontSize: 14, lineHeight: 20, marginBottom: spacing.md },
  modalBtn: { marginBottom: spacing.sm },
});
