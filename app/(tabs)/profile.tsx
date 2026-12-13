import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { radius, spacing, useTheme, type ThemeMode } from '../../src/theme';
import {
  AnimatedButton,
  GlassCard,
  GlassModal,
  GlassSkeleton,
  Screen,
} from '../../src/components';
import { useMotionEnabled } from '../../src/hooks/useMotion';
import { useAuth } from '../../src/stores/useAuth';
import { apiFetch } from '../../src/api/client';

interface ProfileStats {
  total_reports: number;
  resolved_reports: number;
  contribution_points: number;
}

export default function Profile() {
  const { colors, mode, resolved, setMode } = useTheme();
  const motionEnabled = useMotionEnabled();
  const { session, signOut } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  // Real counts — these used to be hardcoded zeros (user-reported bug).
  const [profileStats, setProfileStats] = useState<ProfileStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await apiFetch<ProfileStats>('/api/dashboard/stats', {
          token: session?.access_token,
        });
        if (alive) setProfileStats(data);
      } catch {
        if (alive) setProfileStats(null);
      } finally {
        if (alive) setStatsLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [session?.access_token]);

  const user = session?.user;
  const displayName = String(user?.user_metadata?.display_name ?? 'CivicEye user');
  const email = user?.email ?? '';
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const doSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      router.replace('/(auth)/login');
    } finally {
      setSigningOut(false);
      setConfirmLogout(false);
    }
  };

  const themeOptions: { key: ThemeMode; label: string }[] = [
    { key: 'dark', label: 'Dark' },
    { key: 'light', label: 'Light' },
    { key: 'system', label: 'System' },
  ];

  return (
    <Screen>
      <Animated.View entering={motionEnabled ? FadeInDown.duration(320) : undefined}>
        <GlassCard style={styles.headerCard} enterDelay={-1}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: colors.glass, borderColor: colors.glassBorder },
            ]}
          >
            <Text style={[styles.avatarText, { color: colors.textPrimary }]}>{initials || '?'}</Text>
          </View>
          <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
            {displayName}
          </Text>
          {email ? (
            <Text style={[styles.email, { color: colors.textMuted }]} numberOfLines={1}>
              {email}
            </Text>
          ) : null}
          <View style={styles.statsRow} testID="profile-stats">
            <View style={styles.statItem}>
              {statsLoading ? (
                <GlassSkeleton width={54} height={22} round />
              ) : (
                <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                  {profileStats?.total_reports ?? '—'}
                </Text>
              )}
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Submitted</Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              {statsLoading ? (
                <GlassSkeleton width={54} height={22} round />
              ) : (
                <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                  {profileStats?.resolved_reports ?? '—'}
                </Text>
              )}
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Resolved</Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              {statsLoading ? (
                <GlassSkeleton width={54} height={22} round />
              ) : (
                <Text style={[styles.statValue, { color: colors.accent }]}>
                  {profileStats?.contribution_points ?? '—'}
                </Text>
              )}
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Points</Text>
            </View>
          </View>
        </GlassCard>
      </Animated.View>

      {/* Theme switching — real, persisted. */}
      <GlassCard style={styles.section} enterDelay={motionEnabled ? 120 : -1}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Appearance</Text>
          <Ionicons name={resolved === 'dark' ? 'moon' : 'sunny'} size={18} color={colors.secondary} />
        </View>
        <View style={styles.themeRow}>
          {themeOptions.map((opt) => (
            <AnimatedButton
              key={opt.key}
              testID={`theme-${opt.key}`}
              label={opt.label}
              variant={mode === opt.key ? 'primary' : 'secondary'}
              onPress={() => void setMode(opt.key)}
              style={styles.themeBtn}
              textStyle={{ fontSize: 13, fontWeight: '700' }}
            />
          ))}
        </View>
      </GlassCard>

      <GlassCard style={styles.section} enterDelay={motionEnabled ? 200 : -1}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Account</Text>
          <Ionicons name="shield-checkmark" size={18} color={colors.secondary} />
        </View>
        <MenuRow
          icon="notifications-outline"
          label="Notifications"
          onPress={() => router.push('/notifications')}
          testID="profile-notifications"
          colors={colors}
        />
        <MenuRow
          icon="document-text-outline"
          label="My reports"
          onPress={() => router.push('/(tabs)/report')}
          testID="profile-my-reports"
          colors={colors}
        />
        <MenuRow
          icon="log-out-outline"
          label="Sign out"
          tone={colors.danger}
          onPress={() => setConfirmLogout(true)}
          testID="profile-logout"
          colors={colors}
          last
        />
      </GlassCard>

      <Text style={[styles.version, { color: colors.textMuted }]}>CivicEye AI · v1.0.0</Text>

      <GlassModal visible={confirmLogout} onClose={() => setConfirmLogout(false)} placement="center" testID="logout-modal">
        <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Sign out?</Text>
        <Text style={[styles.modalBody, { color: colors.textSecondary }]}>
          You'll need your email and password to sign back in.
        </Text>
        <AnimatedButton
          testID="logout-confirm"
          label="Sign Out"
          loadingLabel="Signing out…"
          status={signingOut ? 'loading' : 'idle'}
          variant="danger"
          onPress={doSignOut}
          style={styles.modalBtn}
        />
        <AnimatedButton
          testID="logout-cancel"
          label="Stay signed in"
          variant="ghost"
          onPress={() => setConfirmLogout(false)}
        />
      </GlassModal>
    </Screen>
  );
}

function MenuRow({
  icon,
  label,
  onPress,
  tone,
  testID,
  colors,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  tone?: string;
  testID?: string;
  colors: ReturnType<typeof useTheme>['colors'];
  last?: boolean;
}) {
  return (
    <AnimatedButton
      testID={testID}
      label={label}
      variant="ghost"
      onPress={onPress}
      icon={<Ionicons name={icon} size={20} color={tone ?? colors.textSecondary} />}
      style={[styles.menuRow, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}
      textStyle={{ color: tone ?? colors.textSecondary, fontSize: 15, fontWeight: '500' }}
      haptic
    />
  );
}

const styles = StyleSheet.create({
  headerCard: { alignItems: 'center' },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  avatarText: { fontSize: 30, fontWeight: '800' },
  name: { fontSize: 21, fontWeight: '800', marginTop: 14 },
  email: { fontSize: 13, marginTop: 4 },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    width: '100%',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  divider: { width: StyleSheet.hairlineWidth, height: 34 },
  section: { marginTop: spacing.lg },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  themeRow: { flexDirection: 'row', gap: 10 },
  themeBtn: { flex: 1, minHeight: 44 },
  menuRow: {
    minHeight: 50,
    justifyContent: 'flex-start',
    paddingHorizontal: 4,
    borderRadius: radius.sm,
    borderBottomWidth: 0,
  },
  version: { fontSize: 12, textAlign: 'center', marginTop: spacing.xl },
  modalTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  modalBody: { fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  modalBtn: { marginTop: 20 },
});
