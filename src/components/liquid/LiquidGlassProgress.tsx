import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
  cancelAnimation,
  type SharedValue,
} from 'react-native-reanimated';

import { useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface LiquidGlassProgressProps {
  /** 0…1 fill. */
  progress: number;
  size?: number;
  stroke?: number;
  /** Center content (star icon, value). */
  children?: React.ReactNode;
  /** Delay entrance animation (ms). */
  enterDelay?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Circular contribution progress (spec §7): smooth animated ring with a
 * rounded cap, track from the skeleton token, accent stroke, star slot in
 * the center. Reduced-motion: jumps to final value.
 */
export function LiquidGlassProgress({
  progress,
  size = 72,
  stroke = 7,
  children,
  enterDelay = 0,
  style,
  testID,
}: LiquidGlassProgressProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const ring = useSharedValue(0);
  const center = size / 2;
  const radius = center - stroke / 2 - 2;
  const circumference = 2 * Math.PI * radius;

  React.useEffect(() => {
    if (!motionEnabled) {
      ring.value = progress;
      return;
    }
    ring.value = withDelay(enterDelay, withTiming(progress, { duration: 620 }));
    return () => cancelAnimation(ring);
  }, [progress, enterDelay, motionEnabled, ring]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - ring.value),
  }));

  return (
    <View style={[styles.wrap, { width: size, height: size }, style]} testID={testID}>
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.skeleton}
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.accent}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
