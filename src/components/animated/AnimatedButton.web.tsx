import React from 'react';
import { ActivityIndicator, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import type { CSSProperties } from 'react';

import { GlassButton } from '../liquid-glass';
import { toDomStyle } from '../liquid/webStyle';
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

/**
 * Web: the app's action button as a Liquid Glass kit button — tinted glass
 * carrying the same fills as native (accent gradient primary, danger,
 * success, auth navy CTA, outlined secondary, ghost link), same sizes
 * (40/48/54) and the same loading/success/error states. Kit keeps the
 * promise-pending semantics; `status` mirrors native double-submit lock.
 * Native keeps AnimatedButton.tsx (RN gradient + spring press).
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
  accessibilityLabel,
}: AnimatedButtonProps) {
  const { colors, resolved } = useTheme();

  const locked: boolean = status === 'loading' || disabled;
  const dims = buttonSizes[size];

  const solidPrimary: boolean = variant === 'primary' && (status === 'idle' || status === 'loading');
  const solidDanger: boolean = (variant === 'danger' || status === 'error') && status !== 'success';
  const solidSuccess: boolean = status === 'success';
  const solidDark: boolean = variant === 'dark' && (status === 'idle' || status === 'loading');

  const bgImage = solidPrimary
    ? `linear-gradient(135deg, ${colors.accent}, ${colors.accentFillDeep})`
    : undefined;
  const bgColor = solidSuccess
    ? colors.successFill
    : status === 'error'
      ? colors.dangerFill
      : solidPrimary
        ? colors.accentFillDeep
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

  const showSpinner = status === 'loading';
  const displayLabel = showSpinner ? (loadingLabel ?? 'Please wait…') : label;

  // One height per row: kit sizes (md 40 / lg 48 / xl 64) clamped to ours (40/48/54).
  const kitSize = size === 'sm' ? 'md' : size === 'md' ? 'lg' : 'xl';

  const dom = toDomStyle(style);
  const own: CSSProperties = {
    // minHeight, not height — a fixed height clipped taller labels/spinners.
    minHeight: dims.minHeight,
    backgroundColor: bgColor,
    ...(bgImage ? { backgroundImage: bgImage } : {}),
    ...(variant === 'secondary'
      ? { backgroundColor: colors.inputBg, border: `1.5px solid ${colors.btnBorder}` }
      : {}),
    ...(locked && status !== 'loading' ? { opacity: 0.45 } : {}),
  };

  return (
    <GlassButton
      material="tinted"
      size={kitSize}
      pull={false}
      onClick={() => onPress()}
      disabled={locked}
      aria-label={accessibilityLabel || displayLabel}
      aria-busy={showSpinner}
      style={{ ...own, ...dom }}
    >
      {showSpinner ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        icon
      )}
      <Text
        style={[{ color: fg, fontSize: dims.fontSize, fontWeight: '600' }, textStyle]}
        numberOfLines={1}
      >
        {displayLabel}
      </Text>
    </GlassButton>
  );
}
