import React, { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

interface ScanAnimationProps {
  active?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * AI scanning effect: a luminous line sweeps vertically over the captured
 * image inside animated corner brackets (the "analysis" affordance).
 * When `active` is false the sweep stops (no needless continuous animation).
 * Reduced-motion: static brackets only.
 */
export function ScanAnimation({ active = true, style, testID }: ScanAnimationProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const sweep = useSharedValue(0);
  const glow = useSharedValue(0.6);

  const shouldRun = active && motionEnabled;

  useEffect(() => {
    if (!shouldRun) {
      cancelAnimation(sweep);
      cancelAnimation(glow);
      sweep.value = 0;
      return;
    }
    sweep.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
    glow.value = withRepeat(
      withSequence(withTiming(1, { duration: 700 }), withTiming(0.45, { duration: 700 })),
      -1,
      false,
    );
    return () => {
      cancelAnimation(sweep);
      cancelAnimation(glow);
    };
  }, [shouldRun, sweep, glow]);

  const lineStyle = useAnimatedStyle(() => ({
    top: `${sweep.value * 100}%`,
    opacity: glow.value,
  }));

  const bracketStyle = (corner: 'tl' | 'tr' | 'bl' | 'br') =>
    useAnimatedStyle(() => ({
      borderColor: shouldRun
        ? `rgba(103, 232, 249, ${0.35 + glow.value * 0.5})`
        : colors.secondary + '66',
    }));

  const tl = bracketStyle('tl');
  const tr = bracketStyle('tr');
  const bl = bracketStyle('bl');
  const br = bracketStyle('br');

  return (
    <View
      style={[styles.wrap, style]}
      pointerEvents="none"
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={active ? 'Scanning image' : 'Scan area'}
    >
      {shouldRun && <Animated.View style={[styles.line, lineStyle]} />}
      <Animated.View style={[styles.bracket, styles.tl, tl]} />
      <Animated.View style={[styles.bracket, styles.tr, tr]} />
      <Animated.View style={[styles.bracket, styles.bl, bl]} />
      <Animated.View style={[styles.bracket, styles.br, br]} />
    </View>
  );
}

const B = 3; // bracket thickness
const SIZE = 26;

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  line: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#67E8F9',
    shadowColor: '#67E8F9',
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  bracket: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderColor: '#67E8F966',
  },
  tl: { top: 10, left: 10, borderTopWidth: B, borderLeftWidth: B, borderTopLeftRadius: 8 },
  tr: { top: 10, right: 10, borderTopWidth: B, borderRightWidth: B, borderTopRightRadius: 8 },
  bl: { bottom: 10, left: 10, borderBottomWidth: B, borderLeftWidth: B, borderBottomLeftRadius: 8 },
  br: { bottom: 10, right: 10, borderBottomWidth: B, borderRightWidth: B, borderBottomRightRadius: 8 },
});
