import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { spacing, useTheme } from '../src/theme';
import {
  AnimatedButton,
  GlassCard,
  GlassSkeleton,
  LiquidGlassIconButton,
  LiquidGlassToolbar,
  Screen,
  staggerDelay,
} from '../src/components';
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

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Animated.View entering={motionEnabled ? FadeInDown.duration(300) : undefined}>
        <LiquidGlassToolbar
          title="Notifications"
          left={(
            <LiquidGlassIconButton
              testID="notifications-back"
              accessibilityLabel="Back"
              size={44}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
            </LiquidGlassIconButton>
          )}
          right={items.some((n) => !n.read) ? (
            <AnimatedButton
              testID="notifications-read-all"
              label="Mark all read"
              size="sm"
              variant="ghost"
              onPress={() => void markAllRead()}
              textStyle={{ color: colors.accent, fontSize: 12 }}
              style={styles.readAllButton}
            />
          ) : null}
        />
      </Animated.View>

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
        <View accessibilityLabel="Loading notifications">
          {[0, 1, 2].map((key) => (
            <View key={key} testID={`notification-skeleton-${key}`}>
              <GlassCard style={styles.item} enterDelay={-1}>
                <View style={styles.itemRow}>
                  <GlassSkeleton width={8} height={8} round style={styles.skeletonDot} />
                  <View style={styles.itemText}>
                    <GlassSkeleton width="48%" height={14} />
                    <GlassSkeleton width="92%" height={12} style={styles.skeletonLine} />
                    <GlassSkeleton width="34%" height={10} style={styles.skeletonTime} />
                  </View>
                </View>
              </GlassCard>
            </View>
          ))}
        </View>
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
                  <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>{n.title}</Text>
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
  scroll: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingBottom: spacing.xxxl + 48 },
  readAllButton: { minHeight: 40, paddingHorizontal: 6 },
  notice: { alignItems: 'center' },
  noticeTitle: { fontSize: 16, fontWeight: '700', marginTop: 10, textAlign: 'center' },
  noticeBody: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  retryBtn: { marginTop: 14, minWidth: 140 },
  item: { marginBottom: 10 },
  itemRow: { flexDirection: 'row', gap: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  skeletonDot: { marginTop: 6 },
  itemText: { flex: 1 },
  skeletonLine: { marginTop: 7 },
  skeletonTime: { marginTop: 8 },
  itemTitle: { fontSize: 15, fontWeight: '700' },
  itemBody: { fontSize: 13, marginTop: 4, lineHeight: 19 },
  itemTime: { fontSize: 11, marginTop: 6 },
});
