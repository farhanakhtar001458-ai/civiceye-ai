import React, { useCallback } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '../../theme';
import { liquid } from '../../theme/liquid';
import { useMotionEnabled } from '../../hooks/useMotion';
import { LiquidGlassSurface } from './LiquidGlassSurface';

interface LiquidGlassButtonProps {
  onPress: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  circular?: boolean;
  size?: number;
  paddingHorizontal?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  haptic?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Lightweight web twin of the native control; avoids the canvas/WebGL layer
 * that could flash outside rounded bounds or crowd compact action rows. */
export function LiquidGlassButton({
  onPress,
  children,
  disabled = false,
  circular = false,
  size,
  paddingHorizontal = 18,
  style,
  testID,
  accessibilityLabel,
  haptic = true,
}: LiquidGlassButtonProps) {
  const motionEnabled = useMotionEnabled();
  const scale = useSharedValue(1);
  const buttonSize = circular ? (size ?? 48) : 48;
  const radius = circular ? buttonSize / 2 : liquid.radius.pill;
  const dimension = circular ? { width: buttonSize, height: buttonSize, borderRadius: radius } : null;

  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const handlePressIn = useCallback(() => {
    scale.value = motionEnabled ? withTiming(liquid.pressScale, { duration: liquid.timing.press }) : liquid.pressScale;
  }, [motionEnabled, scale]);
  const handlePressOut = useCallback(() => {
    if (motionEnabled) scale.value = withSpring(1, motion.springSnappy);
    else {
      cancelAnimation(scale);
      scale.value = 1;
    }
  }, [motionEnabled, scale]);
  const handlePress = useCallback(() => {
    if (disabled) return;
    if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onPress();
  }, [disabled, haptic, onPress]);

  return (
    <Animated.View style={[styles.wrap, dimension, pressStyle, style]}>
      <LiquidGlassSurface
        level={3}
        radius={radius}
        sheen
        reflection={false}
        style={dimension ?? styles.pill}
      >
        <AnimatedPressable
          testID={testID}
          onPress={handlePress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          accessibilityLabel={accessibilityLabel}
          style={[
            styles.press,
            {
              borderRadius: radius,
              paddingHorizontal,
              minHeight: buttonSize,
              minWidth: circular ? buttonSize : 0,
            },
            disabled && styles.disabled,
          ]}
        >
          <View style={styles.content}>{children}</View>
        </AnimatedPressable>
      </LiquidGlassSurface>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { minWidth: 0 },
  pill: { minHeight: 48 },
  press: {
    minHeight: 48,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  content: {
    minWidth: 0,
    maxWidth: '100%',
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disabled: { opacity: 0.45 },
});
