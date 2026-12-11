import React, { useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { motion, radius, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type AnimatedButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type AnimatedButtonStatus = 'idle' | 'loading' | 'success' | 'error';

interface AnimatedButtonProps {
  label: string;
  onPress: () => void | Promise<void>;
  variant?: AnimatedButtonVariant;
  status?: AnimatedButtonStatus;
  /** Label shown while status === 'loading'. */
  loadingLabel?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  icon?: React.ReactNode;
  /** Haptic tap feedback (respects device settings). Default true. */
  haptic?: boolean;
  /** Overrides the accessibility label (useful for icon-only buttons). */
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * The app's standard action button.
 * - Press: scale 0.96 spring response on the UI thread.
 * - Loading: spinner + label swap; input locked (prevents double submit).
 * - Success/error: tinted status surface with a brief pop.
 */
export function AnimatedButton({
  label,
  onPress,
  variant = 'primary',
  status = 'idle',
  loadingLabel,
  disabled = false,
  style,
  textStyle,
  icon,
  haptic = true,
  accessibilityLabel,
  testID,
}: AnimatedButtonProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();

  const scale = useSharedValue(1);
  const glow = useSharedValue(0);
  const locked = status === 'loading' || disabled;

  // Brief pop when entering success/error state.
  useEffect(() => {
    if (!motionEnabled) return;
    if (status === 'success' || status === 'error') {
      glow.value = withSequence(
        withTiming(1, { duration: motion.quick }),
        withTiming(0, { duration: motion.standard }),
      );
      scale.value = withSequence(
        withSpring(0.97, motion.springSnappy),
        withSpring(1, motion.spring),
      );
    }
  }, [status, motionEnabled, glow, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: 1 - glow.value * 0.12,
  }));

  const handlePressIn = useCallback(() => {
    if (locked || !motionEnabled) return;
    scale.value = withSpring(0.96, motion.springSnappy);
  }, [locked, motionEnabled, scale]);

  const handlePressOut = useCallback(() => {
    if (!motionEnabled) return;
    scale.value = withSpring(1, motion.spring);
  }, [motionEnabled, scale]);

  const handlePress = useCallback(async () => {
    if (locked) return; // double-submit guard
    if (haptic) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
    await onPress();
  }, [locked, haptic, onPress]);

  const bg =
    status === 'success'
      ? colors.success
      : status === 'error'
        ? colors.danger
        : variant === 'primary'
          ? colors.accent
          : variant === 'danger'
            ? colors.danger
            : 'transparent';

  const border =
    variant === 'secondary'
      ? colors.glassBorder
      : variant === 'ghost'
        ? 'transparent'
        : 'transparent';

  const fg =
    variant === 'primary' || variant === 'danger' || status === 'success' || status === 'error'
      ? '#FFFFFF'
      : colors.textPrimary;

  const showSpinner = status === 'loading';
  const displayLabel = showSpinner ? (loadingLabel ?? 'Please wait…') : label;

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: locked, busy: showSpinner }}
      accessibilityLabel={accessibilityLabel || displayLabel}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      disabled={locked}
      style={[
        styles.base,
        { backgroundColor: bg, borderColor: border },
        variant === 'secondary' && { backgroundColor: colors.inputBg, borderWidth: 1 },
        variant === 'ghost' && { backgroundColor: 'transparent' },
        locked && status !== 'loading' && styles.disabled,
        locked && status === 'loading' && styles.loading,
        animatedStyle,
        style,
      ]}
    >
      {showSpinner ? (
        <ActivityIndicator color={fg} size="small" style={styles.spinner} />
      ) : (
        icon
      )}
      <Text
        style={[styles.label, { color: fg }, icon ? styles.labelWithIcon : null, textStyle]}
        numberOfLines={1}
      >
        {displayLabel}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  labelWithIcon: {
    marginLeft: 8,
  },
  spinner: {
    marginRight: 8,
  },
  disabled: {
    opacity: 0.5,
  },
  loading: {
    opacity: 0.85,
  },
});
