import React from 'react';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { GlassButton } from '../liquid-glass';
import { toDomStyle } from './webStyle';

interface LiquidGlassButtonProps {
  onPress: () => void;
  /** Icon + label content (row layout). */
  children: ReactNode;
  disabled?: boolean;
  /** Circular control (icon buttons) instead of a pill. */
  circular?: boolean;
  /** Fixed size for circular controls. */
  size?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  haptic?: boolean;
}

/**
 * Web: the real Liquid Glass kit button (bilalgursen/liquid-glass) —
 * WebGL glass that bends the page behind it, with the CSS fallback look
 * before the first frame / without WebGL2. Native keeps the RN surface
 * implementation (LiquidGlassButton.tsx). Props map 1:1; RN styles are
 * converted for the DOM (webStyle.ts). `testID`/`haptic` are native-only.
 */
export function LiquidGlassButton({
  onPress,
  children,
  disabled = false,
  circular = false,
  size,
  style,
  accessibilityLabel,
}: LiquidGlassButtonProps) {
  const dom = toDomStyle(style);

  if (circular) {
    const s = size ?? 48;
    return (
      <GlassButton
        onClick={onPress}
        disabled={disabled}
        aria-label={accessibilityLabel}
        pull={false}
        className="!px-0"
        style={{ width: s, height: s, borderRadius: s / 2, ...dom }}
      >
        {children}
      </GlassButton>
    );
  }

  return (
    <GlassButton
      onClick={onPress}
      disabled={disabled}
      aria-label={accessibilityLabel}
      pull={false}
      className="rounded-full"
      // Cap at the parent so a nowrap label can never push the button out
      // of a row (the "button cut off" bug on tight section headers).
      style={{ maxWidth: '100%', ...dom }}
    >
      {children}
    </GlassButton>
  );
}
