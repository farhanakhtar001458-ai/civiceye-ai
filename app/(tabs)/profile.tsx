import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

import { radius, spacing, useTheme } from '../../src/theme';
import {
  AnimatedButton,
  GlassCard,
  GlassModal,
  GlassSkeleton,
  Screen,
  ScreenHeading,
  ScreenScrollView,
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
  const { colors } = useTheme();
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

  return (
    <Screen>
      <ScreenScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <ScreenHeading
        eyebrow="ACCOUNT"
        title="Your profile"
        description="Your local contribution, all in one place."
      />
      <Animated.View entering={motionEnabled ? FadeInDown.duration(320) : undefined}>
        <GlassCard style={styles.headerCard} enterDelay={-1}>
          <View style={styles.identityRow}>
            <View
              style={[
                styles.avatar,
                { backgroundColor: colors.accentSoft, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.avatarText, { color: colors.accent }]}>{initials || '?'}</Text>
            </View>
            <View style={styles.identityCopy}>
              <Text style={[styles.identityEyebrow, { color: colors.accent }]}>CIVICEYE CONTRIBUTOR</Text>
              <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
                {displayName}
              </Text>
              {email ? (
                <Text style={[styles.email, { color: colors.textSecondary }]} numberOfLines={1}>
                  {email}
                </Text>
              ) : null}
            </View>
            <Ionicons name="shield-checkmark" size={19} color={colors.secondary} />
          </View>
          <View style={styles.profileRule} />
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

      <GlassCard style={styles.section} enterDelay={motionEnabled ? 200 : -1}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Account</Text>
          <Ionicons name="shield-checkmark" size={18} color={colors.secondary} />
        </View>
        <MenuRow
          icon="notifications-outline"
          label="Notifications"
          description="Updates on submissions and status changes"
          onPress={() => router.push('/notifications')}
          testID="profile-notifications"
          colors={colors}
        />
        <MenuRow
          icon="document-text-outline"
          label="My reports"
          description="Create and track civic issue reports"
          onPress={() => router.push('/(tabs)/report')}
          testID="profile-my-reports"
          colors={colors}
        />
        <MenuRow
          icon="log-out-outline"
          label="Sign out"
          description="Sign out of this device"
          tone={colors.danger}
          onPress={() => setConfirmLogout(true)}
          testID="profile-logout"
          colors={colors}
          last
        />
      </GlassCard>

      <Text style={[styles.version, { color: colors.textMuted }]}>CivicEye AI · v1.0.0</Text>

      </ScreenScrollView>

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
  description,
  onPress,
  tone,
  testID,
  colors,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  description: string;
  onPress: () => void;
  tone?: string;
  testID?: string;
  colors: ReturnType<typeof useTheme>['colors'];
  last?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${description}`}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [
        styles.menuRow,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
        pressed && styles.menuPressed,
      ]}
    >
      <View style={[styles.menuIcon, { backgroundColor: tone ? 'rgba(217,54,79,0.08)' : colors.accentSoft }]}>
        <Ionicons name={icon} size={19} color={tone ?? colors.accent} />
      </View>
      <View style={styles.menuCopy}>
        <Text style={[styles.menuTitle, { color: tone ?? colors.textPrimary }]}>{label}</Text>
        <Text style={[styles.menuDescription, { color: colors.textSecondary }]}>{description}</Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerCard: {},
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatar: {
    width: 66,
    height: 66,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  avatarText: { fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
  identityCopy: { flex: 1, minWidth: 0 },
  identityEyebrow: { fontSize: 9, fontWeight: '800', letterSpacing: 1.05 },
  name: { fontSize: 20, fontWeight: '800', marginTop: 4, letterSpacing: -0.4 },
  email: { fontSize: 12, marginTop: 3 },
  profileRule: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(32,75,129,0.12)', marginTop: 18 },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 15,
    width: '100%',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  divider: { width: StyleSheet.hairlineWidth, height: 34 },
  scroll: { width: '100%', maxWidth: 680, alignSelf: 'center' },
  section: { marginTop: spacing.lg },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  menuRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderRadius: radius.sm,
    borderBottomWidth: 0,
  },
  menuPressed: { opacity: 0.72 },
  menuIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  menuCopy: { flex: 1, minWidth: 0 },
  menuTitle: { fontSize: 14, fontWeight: '700' },
  menuDescription: { fontSize: 11.5, marginTop: 3, lineHeight: 16 },
  version: { fontSize: 12, textAlign: 'center', marginTop: spacing.xl },
  modalTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  modalBody: { fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  modalBtn: { marginTop: 20 },
});
