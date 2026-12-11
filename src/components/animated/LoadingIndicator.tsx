import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import LottieView from 'lottie-react-native';

import { useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

interface LoadingIndicatorProps {
  /** 'spinner' = Lottie arc, 'dots' = compact inline activity indicator. */
  variant?: 'spinner' | 'dots';
  size?: number;
  /** Optional caption below the animation. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Lottie loading animation with an accessible reduced-motion fallback
 * (native ActivityIndicator) so loading state is never invisible.
 */
export function LoadingIndicator({ variant = 'spinner', size = 96, label, style }: LoadingIndicatorProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();

  if (variant === 'dots' || !motionEnabled) {
    return (
      <View style={[styles.wrap, style]} accessibilityRole="progressbar" accessibilityLabel={label ?? 'Loading'}>
        <ActivityIndicator size={variant === 'dots' ? 'small' : 'large'} color={colors.accent} />
        {label ? <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text> : null}
      </View>
    );
  }

  return (
    <View style={[styles.wrap, style]} accessibilityRole="progressbar" accessibilityLabel={label ?? 'Loading'}>
      <LottieView
        source={require('../../../assets/lottie/loading-spinner.json')}
        autoPlay
        loop
        style={{ width: size, height: size }}
      />
      {label ? <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 12, fontSize: 14, fontWeight: '500' },
});
