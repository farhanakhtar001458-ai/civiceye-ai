import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useMotionEnabled } from '../../hooks/useMotion';
import { LiquidGlassSurface } from './LiquidGlassSurface';

interface LiquidGlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  sheen?: boolean;
  enterDelay?: number;
  elevated?: boolean;
  padded?: boolean;
}

/** Web rendering of the same lightweight glass material used on native. */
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
  const card = (
    <LiquidGlassSurface level={2} intensity={intensity} sheen={sheen} elevated={elevated}>
      <View style={[styles.content, !padded && styles.contentFlush]}>{children}</View>
    </LiquidGlassSurface>
  );

  if (!motionEnabled || enterDelay < 0) return <View style={style}>{card}</View>;
  return (
    <Animated.View entering={FadeInDown.duration(320).delay(enterDelay)} style={style}>
      {card}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  contentFlush: { padding: 0 },
});
