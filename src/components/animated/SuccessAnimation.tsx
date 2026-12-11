import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import LottieView from 'lottie-react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

interface SuccessAnimationProps {
  size?: number;
  /** Fires once when the Lottie sequence finishes (loop=false). */
  onFinish?: () => void;
  message?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * One-shot success confirmation (ring pop + checkmark draw).
 * Reduced-motion shows a static check icon instead — never a blank state.
 */
export function SuccessAnimation({ size = 140, onFinish, message, style }: SuccessAnimationProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const finishedRef = useRef(false);

  useEffect(() => {
    if (!motionEnabled && !finishedRef.current) {
      finishedRef.current = true;
      onFinish?.();
    }
  }, [motionEnabled, onFinish]);

  return (
    <View
      style={[styles.wrap, style]}
      accessibilityRole="alert"
      accessibilityLabel={message ?? 'Success'}
    >
      {motionEnabled ? (
        <LottieView
          source={require('../../../assets/lottie/success-check.json')}
          autoPlay
          loop={false}
          style={{ width: size, height: size }}
          onAnimationFinish={() => {
            if (finishedRef.current) return;
            finishedRef.current = true;
            onFinish?.();
          }}
        />
      ) : (
        <Ionicons name="checkmark-circle" size={size} color={colors.success} />
      )}
      {message ? <Text style={[styles.message, { color: colors.textPrimary }]}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  message: { marginTop: 12, fontSize: 17, fontWeight: '600', textAlign: 'center' },
});
