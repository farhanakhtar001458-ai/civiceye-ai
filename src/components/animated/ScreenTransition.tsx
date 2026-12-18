import React from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

/**
 * Standard screen wrapper: gradient-free themed background + safe area +
 * consistent entrance animation (staggered via `enterDelay`).
 */
export function Screen({
  children,
  style,
  enterDelay = 0,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  enterDelay?: number;
  padded?: boolean;
}) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const insets = useSafeAreaInsets();

  const entering = motionEnabled
    ? enterDelay > 0
      ? FadeInDown.duration(320).delay(enterDelay)
      : FadeIn.duration(300)
    : FadeIn.duration(1);

  return (
    <Animated.View
      entering={entering}
      exiting={FadeOut.duration(150)}
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.md,
          paddingHorizontal: padded ? spacing.lg : 0,
        },
        style,
      ]}
    >
      {/* Neumorphic painted background — soft diagonal light→shade (spec §1). */}
      <LinearGradient
        colors={colors.backgroundGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {children}
    </Animated.View>
  );
}

/** Stagger helper for grid/list children: gives each index a delay. */
export function staggerDelay(index: number, base = 0, step = 70): number {
  return base + index * step;
}

export const screenTransition = {
  /** Default stack transition: gentle fade + slight slide from right. */
  card: { animation: 'slide_from_right' as const, gestureEnabled: true },
  /** Modal-style transition. */
  modal: { animation: 'slide_from_bottom' as const, presentation: 'modal' as const },
  /** Fade transition for splash/onboarding. */
  fade: { animation: 'fade' as const },
};

const styles = StyleSheet.create({
  root: { flex: 1 },
});
