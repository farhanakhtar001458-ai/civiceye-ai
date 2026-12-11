import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { motion, radius, shadows, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Blur intensity for the frosted surface (Android-friendly moderate value). */
  intensity?: number;
  /** Subtle top highlight gradient — the classic glassmorphism sheen. */
  sheen?: boolean;
  /** Entrance animation delay for staggered lists. 0 disables entering anim. */
  enterDelay?: number;
  /** Dim the background behind the card slightly. */
  elevated?: boolean;
  /** Apply the default 16px content padding. */
  padded?: boolean;
}

/**
 * Frosted glass surface: expo-blur + translucent fill + thin light border + soft shadow.
 * Works on Android (expo-blur renders a dimmed/scrim blur) and iOS.
 */
export function GlassCard({
  children,
  style,
  intensity = 24,
  sheen = true,
  enterDelay = 0,
  elevated = false,
  padded = true,
}: GlassCardProps) {
  const { colors, resolved } = useTheme();
  const motionEnabled = useMotionEnabled();

  const surface = (
    <View style={[styles.surface, { backgroundColor: colors.glass, borderColor: colors.glassBorder }, elevated && shadows.card, shadows.soft]}>
      <BlurView
        intensity={resolved === 'dark' ? intensity : intensity + 16}
        tint={resolved === 'dark' ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
      />
      {sheen && (
        <LinearGradient
          colors={[colors.glassHighlight, 'transparent']}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.6, y: 0.5 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      <View style={[styles.content, !padded && styles.contentFlush]}>{children}</View>
    </View>
  );

  if (!motionEnabled || enterDelay < 0) return <View style={style}>{surface}</View>;

  return (
    <Animated.View entering={FadeInDown.duration(motion.standard).delay(enterDelay)} style={style}>
      {surface}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  surface: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth * 1.5,
    overflow: 'hidden',
  },
  content: {
    padding: 16,
  },
  contentFlush: {
    padding: 0,
  },
});
