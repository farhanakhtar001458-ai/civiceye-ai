import React, { useEffect } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  interpolateColor,
} from 'react-native-reanimated';

import { motion, radius, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

interface UploadProgressProps {
  /** 0..1 */
  progress: number;
  label?: string;
  /** Show the numeric percentage. Default true. */
  showPercent?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Determinate upload progress bar. The fill width interpolates smoothly on
 * the UI thread; color shifts blue → cyan → success as it completes.
 * Reduced-motion: snaps to the latest value without tweening.
 */
export function UploadProgress({
  progress,
  label,
  showPercent = true,
  style,
  testID,
}: UploadProgressProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();

  const clamped = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  const fill = useSharedValue(0);

  useEffect(() => {
    fill.value = motionEnabled
      ? withTiming(clamped, { duration: motion.standard })
      : clamped;
    return () => cancelAnimation(fill);
  }, [clamped, motionEnabled, fill]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${fill.value * 100}%`,
    backgroundColor: interpolateColor(
      fill.value,
      [0, 0.6, 1],
      [colors.accent, colors.secondary, colors.success],
    ),
  }));

  const percent = Math.round(clamped * 100);

  return (
    <View
      style={[styles.wrap, style]}
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      accessibilityLabel={label ?? 'Upload progress'}
    >
      {(label || showPercent) && (
        <View style={styles.header}>
          {label ? (
            <Text style={[styles.label, { color: colors.textSecondary }]} numberOfLines={1}>
              {label}
            </Text>
          ) : (
            <View />
          )}
          {showPercent ? (
            <Text style={[styles.percent, { color: colors.textPrimary }]}>{percent}%</Text>
          ) : null}
        </View>
      )}
      <View style={[styles.track, { backgroundColor: colors.skeleton }]}>
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  label: { fontSize: 13, fontWeight: '500', flex: 1 },
  percent: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  track: {
    height: 8,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.full,
  },
});
