import React from 'react';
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

import { buttonSizes, useTheme } from '../../theme';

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

/** Web counterpart to the native action button, using the same glass tokens. */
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
  const locked = status === 'loading' || disabled;
  const dims = buttonSizes[size];
  const solidPrimary: boolean = variant === 'primary' && (status === 'idle' || status === 'loading');
  const solidDanger: boolean = (variant === 'danger' || status === 'error') && status !== 'success';
  const solidSuccess: boolean = status === 'success';
  const solidDark: boolean = variant === 'dark' && (status === 'idle' || status === 'loading');
  const solid: boolean = solidPrimary || solidDanger || solidSuccess || solidDark || status === 'error';
  const fill = solidSuccess
    ? colors.successFill
    : status === 'error'
      ? colors.dangerFill
      : solidDark
        ? resolved === 'light' ? '#0F172A' : colors.accentFill
        : solidDanger
          ? colors.dangerFill
          : 'transparent';
  const foreground = solid ? '#FFFFFF' : variant === 'ghost' ? colors.accent : colors.textPrimary;
  const showSpinner = status === 'loading';
  const displayLabel = showSpinner ? loadingLabel ?? 'Please wait…' : label;

  return (
    <Pressable
      testID={testID}
      onPress={() => void onPress()}
      disabled={locked}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || displayLabel}
      accessibilityState={{ disabled: locked, busy: showSpinner }}
      style={({ pressed }) => [
        styles.base,
        { minHeight: dims.minHeight, paddingHorizontal: dims.paddingHorizontal },
        variant === 'secondary' && {
          backgroundColor: colors.inputBg,
          borderColor: colors.btnBorder,
          borderWidth: 1.2,
        },
        variant === 'ghost' && styles.ghost,
        (solidPrimary || solidDark) && styles.primaryRim,
        (solidPrimary || solidDanger) && styles.actionShadow,
        locked && status !== 'loading' && styles.disabled,
        locked && status === 'loading' && styles.loading,
        pressed && !locked && styles.pressed,
        style,
      ]}
    >
      {solidPrimary ? (
        <LinearGradient
          colors={[colors.accentFill, colors.accentFillDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} pointerEvents="none" />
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
      <View style={styles.content}>
        {showSpinner ? <ActivityIndicator color={foreground} size="small" /> : icon}
        <Text
          style={[styles.label, { color: foreground, fontSize: dims.fontSize }, icon ? styles.withIcon : undefined, textStyle]}
          numberOfLines={1}
        >
          {displayLabel}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  primaryRim: { borderColor: 'rgba(255,255,255,0.16)' },
  actionShadow: { shadowColor: '#000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.28, shadowRadius: 15 },
  ghost: { backgroundColor: 'transparent', borderColor: 'transparent', minHeight: 40 },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { fontWeight: '600', letterSpacing: 0.2 },
  withIcon: { marginLeft: 2 },
  disabled: { opacity: 0.45 },
  loading: { opacity: 0.85 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
});
