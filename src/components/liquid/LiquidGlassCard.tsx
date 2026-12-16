import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import { useMotionEnabled } from '../../hooks/useMotion';
import { LiquidGlassSurface } from './LiquidGlassSurface';

const cardLayoutTransition = LinearTransition.springify().damping(24).stiffness(180);

interface LiquidGlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Blur intensity override (spec 18–28). */
  intensity?: number;
  /** Top white sheen — the classic glass highlight. */
  sheen?: boolean;
  /** Entrance delay for staggered lists. 0 disables, negative skips anim. */
  enterDelay?: number;
  /** Stronger ambient shadow. */
  elevated?: boolean;
  /** Default 16px content padding. */
  padded?: boolean;
}

/**
 * Level-2 glass card — the app's standard content surface.
 * Same API as the legacy GlassCard (which re-exports this), so every existing
 * screen inherits the Liquid Glass material without per-screen edits.
 */
export function LiquidGlassCard({
  children,
  style,
  intensity,
  sheen = true,
  enterDelay = 0,
  elevated = false,
  padded = true,
}: LiquidGlassCardProps) {
  const motionEnabled = useMotionEnabled();

  const surface = (
    <LiquidGlassSurface level={2} intensity={intensity} sheen={sheen} elevated={elevated}>
      <View style={[styles.content, !padded && styles.contentFlush]}>{children}</View>
    </LiquidGlassSurface>
  );

  if (!motionEnabled || enterDelay < 0) return <View style={style}>{surface}</View>;

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(24).stiffness(190).delay(enterDelay)}
      layout={cardLayoutTransition}
      style={style}
    >
      {surface}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18 },
  contentFlush: { padding: 0 },
});
