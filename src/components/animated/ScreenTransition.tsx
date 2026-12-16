import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInRight,
  FadeOut,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

/**
 * Standard screen wrapper: themed gradient, safe-area padding and a
 * consistent entrance animation (staggered via `enterDelay`).
 */
export function Screen({
  children,
  style,
  scroll = false,
  enterDelay = 0,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Reserved for future ScrollView integration — kept for API stability. */
  scroll?: boolean;
  enterDelay?: number;
  padded?: boolean;
}) {
  void scroll;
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
      <View
        pointerEvents="none"
        style={[styles.ambientOrb, styles.topOrb, { backgroundColor: colors.accentSoft }]}
      />
      <View
        pointerEvents="none"
        style={[styles.ambientOrb, styles.bottomOrb, { backgroundColor: colors.infoTint }]}
      />
      {children}
    </Animated.View>
  );
}

/** Card entrance: horizontal slide — used in lists/details. */
export function EnterRight({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const motionEnabled = useMotionEnabled();
  return (
    <Animated.View entering={motionEnabled ? FadeInRight.duration(300).delay(delay) : FadeIn.duration(1)}>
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
  ambientOrb: { position: 'absolute', borderRadius: 999 },
  topOrb: { width: 260, height: 260, top: -160, right: -120, opacity: 0.36 },
  bottomOrb: { width: 340, height: 340, bottom: -250, left: -170, opacity: 0.28 },
});
