import React, { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { radius, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

interface GlassSkeletonProps {
  width?: number | `${number}%`;
  height?: number;
  /** Pill shape for chips/avatars. */
  round?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Elegant glass skeleton with a soft shimmer sweep (spec §11F) — replaces
 * harsh spinners for content that is loading. Reduced-motion: static block.
 */
export function GlassSkeleton({ width = '100%', height = 16, round = false, style, testID }: GlassSkeletonProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const shimmer = useSharedValue(0);

  useEffect(() => {
    if (!motionEnabled) return;
    shimmer.value = withRepeat(withTiming(1, { duration: 1200 }), -1, false);
    return () => cancelAnimation(shimmer);
  }, [motionEnabled, shimmer]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -160 + shimmer.value * 520 }],
    opacity: 0.9,
  }));

  return (
    <View
      testID={testID}
      style={[
        styles.block,
        {
          width,
          height,
          borderRadius: round ? radius.full : radius.sm,
          backgroundColor: colors.skeleton,
        },
        style,
      ]}
    >
      {motionEnabled ? (
        <Animated.View style={[styles.shimmerWrap, shimmerStyle]} pointerEvents="none">
          <Animated.View style={[styles.shimmer, { backgroundColor: colors.glassHighlight }]} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { overflow: 'hidden' },
  shimmerWrap: { position: 'absolute', top: 0, bottom: 0, width: 140 },
  shimmer: {
    flex: 1,
    borderRadius: 999,
    opacity: 0.65,
  },
});
