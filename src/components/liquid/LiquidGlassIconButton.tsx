import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { LiquidGlassButton } from './LiquidGlassButton';

interface LiquidGlassIconButtonProps {
  onPress: () => void;
  /** Icon node (Ionicons etc.). */
  children: React.ReactNode;
  /** Circle diameter — default 48 (HIG ≥44pt). */
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

/** Circular level-3 glass icon control (camera, bell, avatar actions). */
export function LiquidGlassIconButton({
  onPress,
  children,
  size = 48,
  disabled,
  style,
  testID,
  accessibilityLabel,
}: LiquidGlassIconButtonProps) {
  return (
    <LiquidGlassButton
      onPress={onPress}
      circular
      size={size}
      disabled={disabled}
      style={style}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
    >
      {children}
    </LiquidGlassButton>
  );
}
