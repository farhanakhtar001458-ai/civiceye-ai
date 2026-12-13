import React from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useMotionEnabled } from '../../hooks/useMotion';
import { GlassCard } from '../liquid-glass';

interface LiquidGlassCardProps {
  children: React.ReactNode;
  style?: import('react-native').StyleProp<import('react-native').ViewStyle>;
  /** Blur intensity override (native spec 18–28). Kit glass uses its own frost. */
  intensity?: number;
  /** Top white sheen — the classic glass highlight (kit draws its own rim). */
  sheen?: boolean;
  /** Entrance delay for staggered lists. 0 disables, negative skips anim. */
  enterDelay?: number;
  /** Stronger ambient shadow (kit shadow is fixed and size-independent). */
  elevated?: boolean;
  /** Default 16px content padding. */
  padded?: boolean;
}

/**
 * Web: the real Liquid Glass kit card (bilalgursen/liquid-glass) — a WebGL
 * pane whose rim bends whatever slides behind it, with a CSS frosted
 * fallback. Mirrors the native structure exactly: outer view carries the
 * screen's style + entrance animation, the glass holds the content.
 * Corners follow our scale (24) via `rounded-[24px]` (kit rule: any
 * `rounded-*` class replaces its 28px default).
 */
export function LiquidGlassCard({
  children,
  style,
  enterDelay = 0,
  padded = true,
}: LiquidGlassCardProps) {
  const motionEnabled = useMotionEnabled();

  const card = (
    <GlassCard className={`rounded-[24px]${padded ? ' p-4' : ''}`}>{children}</GlassCard>
  );

  if (!motionEnabled || enterDelay < 0) return <View style={style}>{card}</View>;

  return (
    <Animated.View entering={FadeInDown.duration(320).delay(enterDelay)} style={style}>
      {card}
    </Animated.View>
  );
}
