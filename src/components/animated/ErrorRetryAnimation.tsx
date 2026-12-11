import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import LottieView from 'lottie-react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';
import { AnimatedButton } from './AnimatedButton';

interface ErrorRetryAnimationProps {
  message?: string;
  retryLabel?: string;
  /** Must perform a real, bounded retry of the failed operation. */
  onRetry?: () => void | Promise<void>;
  retrying?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Error state: shake-in cross animation + message + functional retry button.
 * Reduced-motion falls back to a static error icon with the same retry action.
 */
export function ErrorRetryAnimation({
  message = 'Something went wrong.',
  retryLabel = 'Retry',
  onRetry,
  retrying = false,
  size = 120,
  style,
  testID,
}: ErrorRetryAnimationProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();

  return (
    <View style={[styles.wrap, style]} accessibilityRole="alert" accessibilityLabel={message}>
      {motionEnabled ? (
        <LottieView
          source={require('../../../assets/lottie/error-retry.json')}
          autoPlay
          loop={false}
          style={{ width: size, height: size }}
        />
      ) : (
        <Ionicons name="alert-circle" size={size * 0.7} color={colors.danger} />
      )}
      <Text style={[styles.message, { color: colors.textPrimary }]}>{message}</Text>
      {onRetry ? (
        <AnimatedButton
          testID={testID}
          label={retryLabel}
          loadingLabel="Retrying…"
          status={retrying ? 'loading' : 'idle'}
          variant="secondary"
          onPress={onRetry}
          style={styles.retry}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', padding: 16 },
  message: { marginTop: 8, fontSize: 15, fontWeight: '500', textAlign: 'center' },
  retry: { marginTop: 16, minWidth: 160 },
});
