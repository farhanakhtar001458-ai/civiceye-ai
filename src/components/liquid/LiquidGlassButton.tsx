import React, { useCallback } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { motion, useTheme } from '../../theme';
import { liquid } from '../../theme/liquid';
import { useMotionEnabled } from '../../hooks/useMotion';
import { LiquidGlassSurface } from './LiquidGlassSurface';

interface LiquidGlassButtonProps {
  onPress: () => void;
  /** Icon + label content (row layout). */
  children: React.ReactNode;
  disabled?: boolean;
  /** Circular control (icon buttons) instead of a pill. */
  circular?: boolean;
  /** Fixed size for circular controls. */
  size?: number;
  /** Compact horizontal padding for tight, equal-width action rows. */
  paddingHorizontal?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  haptic?: boolean;
}

/**
 * Level-3 interactive glass (spec §11A/§11B): press scales to 0.96 with a
 * soft spring release, a radial light bloom stays inside the bounds, and a
 * specular sweep flashes across the surface. Reduced-motion: instant states.
 */
export function LiquidGlassButton({
  onPress,
  children,
  disabled = false,
  circular = false,
  size,
  paddingHorizontal = 18,
  style,
  testID,
  accessibilityLabel,
  haptic = true,
}: LiquidGlassButtonProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const scale = useSharedValue(1);
  const bloom = useSharedValue(0); // 0 → 1 radial light expansion
  const sweep = useSharedValue(0); // specular reflection pass
  const shade = useSharedValue(0); // neumorphic press-in darkening

  const press = useCallback(() => {
    if (disabled) return;
    if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    if (motionEnabled) {
      scale.value = withTiming(liquid.pressScale, { duration: liquid.timing.press });
      bloom.value = withTiming(1, { duration: liquid.timing.press });
      sweep.value = withTiming(1, { duration: liquid.timing.release });
      shade.value = withTiming(1, { duration: liquid.timing.press });
    } else {
      scale.value = liquid.pressScale;
      bloom.value = 1;
      sweep.value = 1;
      shade.value = 1;
    }
    onPress();
  }, [disabled, haptic, motionEnabled, onPress, scale, bloom, sweep, shade]);

  const release = useCallback(() => {
    if (motionEnabled) {
      scale.value = withSpring(1, motion.springSnappy);
      bloom.value = withTiming(0, { duration: liquid.timing.release });
      sweep.value = withTiming(0, { duration: liquid.timing.release });
      shade.value = withTiming(0, { duration: liquid.timing.release });
    } else {
      cancelAnimation(scale);
      scale.value = 1;
      bloom.value = 0;
      sweep.value = 0;
      shade.value = 0;
    }
  }, [motionEnabled, scale, bloom, sweep, shade]);

  const surfaceStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const bloomStyle = useAnimatedStyle(() => ({
    opacity: bloom.value * 0.35,
    transform: [{ scale: 0.4 + bloom.value * 1.6 }],
  }));
  const sweepStyle = useAnimatedStyle(() => ({ opacity: (1 - Math.abs(sweep.value * 2 - 1)) * 0.45 }));
  // Neumorphic press-in: the well deepens while held.
  const shadeStyle = useAnimatedStyle(() => ({ opacity: shade.value * 0.12 }));

  const buttonSize = circular ? (size ?? 48) : 48;
  const buttonRadius = circular ? buttonSize / 2 : liquid.radius.pill;
  const dimension = circular ? { width: buttonSize, height: buttonSize, borderRadius: buttonRadius } : null;

  return (
    <Animated.View style={[styles.wrap, dimension, disabled && styles.disabled, surfaceStyle, style]}>
      <LiquidGlassSurface
        level={3}
        radius={circular && size ? size / 2 : liquid.radius.pill}
        reflection={false}
        style={dimension ?? styles.pill}
      >
        <Pressable
          testID={testID}
          onPress={press}
          onPressOut={release}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          accessibilityLabel={accessibilityLabel}
          style={[
            styles.press,
            {
              borderRadius: buttonRadius,
              paddingHorizontal,
              minHeight: buttonSize,
              minWidth: circular ? buttonSize : 0,
            },
          ]}
        >
          {/* Press-in darkening (neumorphic depth on hold). */}
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.shade, shadeStyle]}
          />
          {/* Radial light bloom — stays inside the button bounds. */}
          <Animated.View pointerEvents="none" style={[styles.bloom, bloomStyle]}>
            <View style={[styles.bloomDot, { backgroundColor: colors.glassHighlight }]} />
          </Animated.View>
          {/* Specular sweep — light reflection on press. */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.sweepWrap, sweepStyle]}>
            <LinearGradient
              colors={['transparent', 'rgba(255,255,255,0.85)', 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <View style={styles.content}>{children}</View>
        </Pressable>
      </LiquidGlassSurface>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { minWidth: 0 },
  pill: { minHeight: 48 },
  press: {
    minHeight: 48,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minWidth: 0, maxWidth: '100%', flexShrink: 1 },
  bloom: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bloomDot: { width: 64, height: 64, borderRadius: 32 },
  shade: { backgroundColor: 'rgba(0,0,0,1)' },
  sweepWrap: { overflow: 'hidden' },
  disabled: { opacity: 0.45 },
});
