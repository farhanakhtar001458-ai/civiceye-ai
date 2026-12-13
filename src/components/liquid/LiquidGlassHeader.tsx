import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { motion, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';
import { LiquidGlassSurface } from './LiquidGlassSurface';

interface LiquidGlassHeaderProps {
  /** Display name shown large. */
  name: string;
  /** 1–2 letter avatar content (initials). */
  initials: string;
  /** Time-based greeting — pass the computed string (Good Morning…). */
  greeting: string;
  /** Unread notifications → red dot with a gentle pulse. */
  unread?: boolean;
  onAvatar?: () => void;
  onNotifications: () => void;
}

/** Time-of-day greeting (spec §4). */
export function timeGreeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Good Morning ☀️';
  if (h < 17) return 'Good Afternoon 🌤';
  return 'Good Evening 🌙';
}

/**
 * Profile header (spec §4): circular glass avatar with subtle scale-on-tap,
 * greeting + name, circular glass bell with a pulsing unread dot.
 */
export function LiquidGlassHeader({
  name,
  initials,
  greeting,
  unread = false,
  onAvatar,
  onNotifications,
}: LiquidGlassHeaderProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const avatarScale = useSharedValue(1);
  const dotPulse = useSharedValue(1);

  React.useEffect(() => {
    if (!motionEnabled || !unread) return;
    dotPulse.value = withRepeat(
      withSequence(
        withTiming(1.35, { duration: 700 }),
        withTiming(1, { duration: 700 }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(dotPulse);
  }, [unread, motionEnabled, dotPulse]);

  const avatarStyle = useAnimatedStyle(() => ({ transform: [{ scale: avatarScale.value }] }));
  const dotStyle = useAnimatedStyle(() => ({ transform: [{ scale: dotPulse.value }] }));

  const pressAvatar = () => {
    if (motionEnabled) {
      avatarScale.value = withSequence(withTiming(0.94, { duration: 110 }), withSpring(1, motion.springSnappy));
    }
    onAvatar?.();
  };

  return (
    <View style={styles.row}>
      <Pressable
        testID="header-avatar"
        onPress={pressAvatar}
        accessibilityRole="button"
        accessibilityLabel="Profile"
        style={styles.avatarWrap}
      >
        <Animated.View style={avatarStyle}>
          <LiquidGlassSurface
            level={3}
            radius={28}
            style={[styles.avatar, { backgroundColor: colors.accentSoft }]}
          >
            <Text style={[styles.initials, { color: colors.textPrimary }]}>{initials || '?'}</Text>
          </LiquidGlassSurface>
        </Animated.View>
      </Pressable>

      <View style={styles.textCol}>
        <Text style={[styles.greeting, { color: colors.textSecondary }]} numberOfLines={1}>
          {greeting}
        </Text>
        <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
          {name}
        </Text>
      </View>

      <Pressable
        testID="header-notifications"
        onPress={onNotifications}
        accessibilityRole="button"
        accessibilityLabel={unread ? 'Notifications, unread items' : 'Notifications'}
        style={styles.bellWrap}
      >
        <LiquidGlassSurface level={3} radius={26} style={styles.bell}>
          <Ionicons name="notifications-outline" size={23} color={colors.textPrimary} />
        </LiquidGlassSurface>
        {unread ? (
          <Animated.View style={[styles.dot, dotStyle]}>
            <View style={[styles.dotCore, { backgroundColor: colors.critical }]} />
          </Animated.View>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  avatarWrap: { borderRadius: 28 },
  avatar: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  textCol: { flex: 1 },
  greeting: { fontSize: 13, fontWeight: '600' },
  name: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5, marginTop: 1 },
  bellWrap: { borderRadius: 26 },
  bell: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 6, right: 7 },
  dotCore: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
  },
});
