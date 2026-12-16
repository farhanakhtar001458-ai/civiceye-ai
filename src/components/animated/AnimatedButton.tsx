import React, { useCallback, useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { buttonSizes, motion, radius, shadows, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type AnimatedButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
export type AnimatedButtonStatus = 'idle' | 'loading' | 'success' | 'error';
export type AnimatedButtonSize = 'sm' | 'md' | 'lg';

interface AnimatedButtonProps {
  label: string;
  onPress: () => void | Promise<void>;
  variant?: AnimatedButtonVariant;
  /**
   * sm 40px (dense rows/chips) · md 48px (default) · lg 54px (hero CTA).
   * Research: HIG ≥44pt, Material ≥48dp, 44–48 standard, 52–56 hero.
   */
  size?: AnimatedButtonSize;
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
 *
 * Design (research: Apple HIG, WCAG 2.1, Material, 2026 color guidance):
 * - One primary per view: solid accent gradient + white label (5.17:1–6.70:1),
 *   colored elevation so it reads as raised on dark surfaces.
 * - Secondary: outlined (btnBorder ≥3:1) — visibly weaker than primary.
 * - Ghost: text-only for tertiary actions (Skip, Forgot password).
 * - Danger: solid dangerFill (white 4.83:1) — never primary-styled.
 * - Dark: pill hero CTA for auth screens — navy #0F172A (light theme) or
 *   accentFill (dark theme), white label, radius.full.
 * - Press: scale 0.96 spring + darken overlay (tactile feedback, 100–200ms).
 * - Loading: spinner + label swap; input locked (prevents double submit).
 * - Disabled: 45% opacity, no elevation, still visible (no mystery-meat).
 * - Success/error: accessible solid fills with a brief pop.
 */
export function AnimatedButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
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
  const { colors, resolved } = useTheme();
  const motionEnabled = useMotionEnabled();

  const scale = useSharedValue(1);
  const press = useSharedValue(0); // 0 rest → 1 pressed (darken overlay)
  const glow = useSharedValue(0);
  // Explicit `: boolean` annotations stop TS from narrowing `status` through
  // these aliases (aliased-condition CFA), which breaks later comparisons.
  const locked: boolean = status === 'loading' || disabled;
  const dims = buttonSizes[size];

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
    opacity: 1 - glow.value * 0.1,
  }));

  const overlayStyle = useAnimatedStyle(() => ({ opacity: press.value * 0.16 }));

  const handlePressIn = useCallback(() => {
    if (locked || !motionEnabled) return;
    scale.value = withSpring(0.96, motion.springSnappy); // spec §11A: ~0.96 press
    press.value = withTiming(1, { duration: motion.quick });
  }, [locked, motionEnabled, scale, press]);

  const handlePressOut = useCallback(() => {
    if (!motionEnabled) return;
    scale.value = withSpring(1, motion.spring);
    press.value = withTiming(0, { duration: motion.quick });
  }, [motionEnabled, scale, press]);

  const handlePress = useCallback(async () => {
    if (locked) return; // double-submit guard
    if (haptic) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
    await onPress();
  }, [locked, haptic, onPress]);

  // Loading keeps the resting fill so the button never flashes transparent.
  const solidPrimary: boolean = variant === 'primary' && (status === 'idle' || status === 'loading');
  const solidDanger: boolean = (variant === 'danger' || status === 'error') && status !== 'success';
  const solidSuccess: boolean = status === 'success';
  // Auth hero CTA (reference design): navy pill on light, accent on dark.
  const solidDark: boolean = variant === 'dark' && (status === 'idle' || status === 'loading');

  // Solid fills carry white labels at ≥4.5:1 (see tokens.ts).
  const bg =
    solidSuccess
      ? colors.successFill
      : status === 'error'
        ? colors.dangerFill
        : solidPrimary
          ? colors.accentFill
          : solidDark
            ? resolved === 'light'
              ? '#0F172A' // grey900 navy — 17:1 with white, matches reference CTA
              : colors.accentFill
            : solidDanger
              ? colors.dangerFill
              : 'transparent';

  const fg =
    solidPrimary || solidDanger || solidSuccess || solidDark || status === 'error'
      ? '#FFFFFF'
      : variant === 'ghost'
        ? colors.accent // ghost links read as interactive (4.99:1 dark / 4.81:1 light)
        : colors.textPrimary;

  const showSpinner = status === 'loading';
  const displayLabel = showSpinner ? (loadingLabel ?? 'Please wait…') : label;

  const content = (
    <>
      {showSpinner ? (
        <ActivityIndicator color={fg} size="small" style={styles.spinner} />
      ) : (
        icon
      )}
      <Text
        style={[styles.label, { color: fg, fontSize: dims.fontSize }, icon ? styles.labelWithIcon : null, textStyle]}
        numberOfLines={1}
      >
        {displayLabel}
      </Text>
      {/* Press darken overlay — tactile feedback on every variant (research). */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.pressOverlay, overlayStyle]}
      />
    </>
  );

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
        { minHeight: dims.minHeight, paddingHorizontal: dims.paddingHorizontal },
        variant === 'secondary' && {
          backgroundColor: colors.inputBg,
          borderColor: colors.btnBorder,
          borderWidth: 1.5,
        },
        variant === 'ghost' && styles.ghost,
        variant === 'dark' && styles.pill,
        solidPrimary && shadows.actionBlue,
        solidPrimary && styles.primaryRim,
        solidDanger && shadows.actionRed,
        locked && status !== 'loading' && styles.disabled,
        locked && status === 'loading' && styles.loading,
        animatedStyle,
        style,
      ]}
    >
      {solidPrimary ? (
        // Gradient primary — depth without excess (research: restrained elevation).
        <LinearGradient
          colors={[colors.accentFill, colors.accentFillDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: bg }]} pointerEvents="none" />
      )}
      {solidPrimary ? (
        <LinearGradient
          colors={['rgba(255,255,255,0.08)', 'transparent']}
          start={{ x: 0.08, y: 0 }}
          end={{ x: 0.8, y: 0.9 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      {content}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.full, // Liquid Glass spec §2: button radius 40–60 (pill)
    borderWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  primaryRim: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  ghost: {
    backgroundColor: 'transparent',
    minHeight: 40,
  },
  pill: {
    borderRadius: radius.full,
  },
  pressOverlay: {
    backgroundColor: '#000',
    borderRadius: radius.full, // must match the pill button — r12 inside a pill showed square corners on press
  },
  label: {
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
    opacity: 0.45,
    shadowOpacity: 0,
    elevation: 0,
  },
  loading: {
    opacity: 0.85,
  },
});
