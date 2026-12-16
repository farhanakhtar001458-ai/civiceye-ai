import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { spacing, useTheme } from '../src/theme';
import { AnimatedButton, GlassCard, Screen, ScreenHeading, staggerDelay } from '../src/components';
import { useMotionEnabled } from '../src/hooks/useMotion';
import { useAuth } from '../src/stores/useAuth';
import { apiFetch } from '../src/api/client';
import { isApiConfigured } from '../src/lib/env';

interface AppNotification {
  id: string;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
}

export default function Notifications() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const { session } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isApiConfigured()) {
      setError('api-unconfigured');
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const data = await apiFetch<AppNotification[]>('/api/notifications', {
        token: session?.access_token,
      });
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    void load();
  }, [load]);

  const markAllRead = async () => {
    if (!isApiConfigured()) return;
    try {
      await apiFetch('/api/notifications/read-all', {
        method: 'POST',
        token: session?.access_token,
      });
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // Silently keep current state; user can retry by reloading.
    }
  };

  const unreadCount = items.filter((item) => !item.read).length;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Animated.View entering={motionEnabled ? FadeInDown.duration(300) : undefined} style={styles.backRow}>
        <AnimatedButton
          testID="notifications-back"
          label=""
          accessibilityLabel="Back"
          variant="ghost"
          onPress={() => router.back()}
          icon={<Ionicons name="arrow-back" size={22} color={colors.textPrimary} />}
          style={styles.backBtn}
        />
      </Animated.View>
      <ScreenHeading
        eyebrow="YOUR INBOX"
        title="Notifications"
        description="Updates on your reports and the issues your community is tackling."
      />
      <View style={styles.inboxActions}>
        <View style={[styles.unreadSummary, { backgroundColor: colors.accentSoft }]}>
          <View style={[styles.unreadDot, { backgroundColor: unreadCount > 0 ? colors.accent : colors.textMuted }]} />
          <Text style={[styles.unreadText, { color: colors.textSecondary }]}>
            {unreadCount} unread
          </Text>
        </View>
        {unreadCount > 0 ? (
          <AnimatedButton
            testID="notifications-read-all"
            label="Mark all read"
            variant="ghost"
            onPress={() => void markAllRead()}
            textStyle={{ color: colors.accent, fontSize: 13 }}
          />
        ) : null}
      </View>

      {error === 'api-unconfigured' ? (
        <GlassCard style={styles.notice} enterDelay={-1}>
          <Ionicons name="cloud-offline" size={30} color={colors.warning} />
          <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>Backend not connected</Text>
          <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>
            Notifications for submissions, status changes and resolutions appear here
            once the API is configured.
          </Text>
        </GlassCard>
      ) : error ? (
        <GlassCard style={styles.notice} enterDelay={-1}>
          <Ionicons name="alert-circle" size={30} color={colors.danger} />
          <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>{error}</Text>
          <AnimatedButton label="Retry" variant="secondary" onPress={() => void load()} testID="notifications-retry" style={styles.retryBtn} />
        </GlassCard>
      ) : loading ? (
        <GlassCard style={styles.notice} enterDelay={-1}>
          <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>Loading…</Text>
        </GlassCard>
      ) : items.length === 0 ? (
        <GlassCard style={styles.notice} enterDelay={-1}>
          <Ionicons name="notifications-off" size={30} color={colors.textMuted} />
          <Text style={[styles.noticeTitle, { color: colors.textPrimary }]}>All caught up</Text>
          <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>
            You'll be notified when a report is accepted, updated or resolved.
          </Text>
        </GlassCard>
      ) : (
        items.map((n, i) => (
          <Animated.View
            key={n.id}
            entering={motionEnabled ? FadeInDown.duration(280).delay(staggerDelay(i, 40, 50)) : undefined}
          >
            <GlassCard
              style={[styles.item, !n.read && { borderColor: colors.accent }]}
              enterDelay={-1}
            >
              <View style={styles.itemRow}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: n.read ? colors.border : colors.accent },
                  ]}
                />
                <View style={styles.itemText}>
                  <View style={styles.itemTitleRow}>
                    <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>{n.title}</Text>
                    {!n.read ? (
                      <View style={[styles.newBadge, { backgroundColor: colors.accentSoft }]}>
                        <Text style={[styles.newBadgeText, { color: colors.accent }]}>NEW</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.itemBody, { color: colors.textSecondary }]}>{n.body}</Text>
                  <Text style={[styles.itemTime, { color: colors.textMuted }]}>
                    {new Date(n.created_at).toLocaleString()}
                  </Text>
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
  scroll: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingBottom: 72 },
  backRow: { height: 44, justifyContent: 'center', marginBottom: spacing.sm },
  backBtn: { width: 44, height: 44, justifyContent: 'center' },
  inboxActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: spacing.md },
  unreadSummary: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 },
  unreadDot: { width: 7, height: 7, borderRadius: 4 },
  unreadText: { fontSize: 12, fontWeight: '700' },
  notice: { alignItems: 'center' },
  noticeTitle: { fontSize: 16, fontWeight: '700', marginTop: 10, textAlign: 'center' },
  noticeBody: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  retryBtn: { marginTop: 14, minWidth: 140 },
  item: { marginBottom: 10 },
  itemRow: { flexDirection: 'row', gap: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  itemText: { flex: 1, minWidth: 0 },
  itemTitleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  itemTitle: { flex: 1, fontSize: 15, fontWeight: '800' },
  newBadge: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 },
  newBadgeText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  itemBody: { fontSize: 13, marginTop: 4, lineHeight: 19 },
  itemTime: { fontSize: 11, marginTop: 6 },
});
