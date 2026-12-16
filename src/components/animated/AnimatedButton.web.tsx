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

import { buttonSizes, motion, radius, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type AnimatedButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
export type AnimatedButtonStatus = 'idle' | 'loading' | 'success' | 'error';
export type AnimatedButtonSize = 'sm' | 'md' | 'lg';

interface AnimatedButtonProps {
  label: string;
  onPress: () => void | Promise<void>;
  variant?: AnimatedButtonVariant;
  size?: AnimatedButtonSize;
  status?: AnimatedButtonStatus;
  loadingLabel?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  icon?: React.ReactNode;
  haptic?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

/** Web uses the same bounded native layout and semantic button states without
 * the canvas glass layer that caused edge flashes in compact controls. */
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
  accessibilityLabel,
  testID,
}: AnimatedButtonProps) {
  const { colors, resolved } = useTheme();
  const motionEnabled = useMotionEnabled();
  const scale = useSharedValue(1);
  const press = useSharedValue(0);
  const glow = useSharedValue(0);
  const locked = status === 'loading' || disabled;
  const dims = buttonSizes[size];

  useEffect(() => {
    if (!motionEnabled || (status !== 'success' && status !== 'error')) return;
    glow.value = withSequence(
      withTiming(1, { duration: motion.quick }),
      withTiming(0, { duration: motion.standard }),
    );
    scale.value = withSequence(
      withSpring(0.97, motion.springSnappy),
      withSpring(1, motion.spring),
    );
  }, [status, motionEnabled, glow, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: 1 - glow.value * 0.1,
  }));
  const overlayStyle = useAnimatedStyle(() => ({ opacity: press.value * 0.16 }));

  const handlePressIn = useCallback(() => {
    if (locked || !motionEnabled) return;
    scale.value = withSpring(0.96, motion.springSnappy);
    press.value = withTiming(1, { duration: motion.quick });
  }, [locked, motionEnabled, scale, press]);
  const handlePressOut = useCallback(() => {
    if (!motionEnabled) return;
    scale.value = withSpring(1, motion.spring);
    press.value = withTiming(0, { duration: motion.quick });
  }, [motionEnabled, scale, press]);
  const handlePress = useCallback(async () => {
    if (locked) return;
    await onPress();
  }, [locked, onPress]);

  const solidPrimary: boolean = variant === 'primary' && (status === 'idle' || status === 'loading');
  const solidDanger: boolean = (variant === 'danger' || status === 'error') && status !== 'success';
  const solidSuccess: boolean = status === 'success';
  const solidDark: boolean = variant === 'dark' && (status === 'idle' || status === 'loading');
  const bg = solidSuccess
    ? colors.successFill
    : status === 'error'
      ? colors.dangerFill
      : solidPrimary
        ? colors.accentFill
        : solidDark
          ? resolved === 'light'
            ? '#0F172A'
            : colors.accentFill
          : solidDanger
            ? colors.dangerFill
            : 'transparent';
  const fg =
    solidPrimary || solidDanger || solidSuccess || solidDark || status === 'error'
      ? '#FFFFFF'
      : variant === 'ghost'
        ? colors.accent
        : colors.textPrimary;
  const displayLabel = status === 'loading' ? (loadingLabel ?? 'Please wait…') : label;

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: locked, busy: status === 'loading' }}
      accessibilityLabel={accessibilityLabel || displayLabel}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      disabled={locked}
      style={[
        styles.base,
        { minHeight: dims.minHeight, paddingHorizontal: dims.paddingHorizontal },
        { backgroundColor: bg },
        variant === 'secondary' && {
          backgroundColor: colors.inputBg,
          borderColor: colors.btnBorder,
          borderWidth: 1.5,
        },
        variant === 'ghost' && styles.ghost,
        locked && status !== 'loading' && styles.disabled,
        locked && status === 'loading' && styles.loading,
        animatedStyle,
        style,
      ]}
    >
      {solidPrimary ? (
        <LinearGradient
          colors={[colors.accent, colors.accentFillDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, styles.fill]}
          pointerEvents="none"
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.fill, { backgroundColor: bg }]} pointerEvents="none" />
      )}
      <View style={styles.content}>
        {status === 'loading' ? (
          <ActivityIndicator color={fg} size="small" style={styles.spinner} />
        ) : (
          icon
        )}
        <Text
          style={[
            styles.label,
            { color: fg, fontSize: dims.fontSize },
            icon ? styles.labelWithIcon : null,
            textStyle,
          ]}
          numberOfLines={1}
        >
          {displayLabel}
        </Text>
      </View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.pressOverlay, overlayStyle]} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: 0,
    borderRadius: radius.full,
    borderWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  fill: { borderRadius: radius.full },
  content: {
    minWidth: 0,
    maxWidth: '100%',
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 0,
  },
  ghost: { backgroundColor: 'transparent', minHeight: 40 },
  pressOverlay: { backgroundColor: '#000', borderRadius: radius.full },
  label: { flexShrink: 1, fontWeight: '600', letterSpacing: 0.2, textAlign: 'center' },
  labelWithIcon: { marginLeft: 8 },
  spinner: { marginRight: 8 },
  disabled: { opacity: 0.45 },
  loading: { opacity: 0.85 },
});
