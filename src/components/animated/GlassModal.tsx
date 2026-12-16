import React, { useEffect } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { motion, radius, shadows, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';

interface GlassModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Dim + blur behind the sheet. Default true. */
  backdrop?: boolean;
  /** 'bottom' slides a sheet; 'center' springs a dialog. */
  placement?: 'bottom' | 'center';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Modal with glass backdrop blur and spring/slide transitions.
 * Reduced-motion: simple fade, no slide/spring.
 */
export function GlassModal({
  visible,
  onClose,
  children,
  backdrop = true,
  placement = 'bottom',
  style,
  testID,
}: GlassModalProps) {
  const { colors, resolved } = useTheme();
  const motionEnabled = useMotionEnabled();
  const pressScale = useSharedValue(1);

  useEffect(() => {
    if (visible && motionEnabled) {
      Haptics.selectionAsync().catch(() => undefined);
    }
  }, [visible, motionEnabled]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const contentAnim =
    placement === 'bottom'
      ? motionEnabled
        ? SlideInDown.duration(motion.standard)
        : FadeIn.duration(motion.quick)
      : motionEnabled
        ? FadeIn.duration(motion.standard)
        : FadeIn.duration(motion.quick);

  const exitAnim =
    placement === 'bottom'
      ? motionEnabled
        ? SlideOutDown.duration(motion.quick)
        : FadeOut.duration(motion.quick)
      : FadeOut.duration(motion.quick);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.root, placement === 'center' && styles.rootCenter]}>
        {backdrop && (
          <>
            <Animated.View entering={FadeIn.duration(motion.quick)} exiting={FadeOut.duration(motion.quick)} style={StyleSheet.absoluteFill}>
              {Platform.OS !== 'android' ? (
                <BlurView
                  intensity={resolved === 'dark' ? 24 : 30}
                  tint={resolved === 'dark' ? 'dark' : 'light'}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
            </Animated.View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              style={StyleSheet.absoluteFill}
              onPress={onClose}
            />
          </>
        )}
        <Animated.View
          testID={testID}
          entering={contentAnim}
          exiting={exitAnim}
          style={[
            styles.sheet,
            placement === 'center' && styles.centered,
            { backgroundColor: colors.surface, borderColor: colors.border }, // hairline defines the sheet on white
            shadows.card,
            sheetStyle,
            style,
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.body}>{children}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  rootCenter: { justifyContent: 'center', alignItems: 'center' },
  sheet: {
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderWidth: StyleSheet.hairlineWidth * 1.5,
    paddingBottom: 24,
    overflow: 'hidden',
  },
  centered: {
    margin: 24,
    borderRadius: radius.xl, // dialog scale (research: sheets/modals 24–28)
    alignSelf: 'center',
    maxWidth: 480,
    width: '100%',
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  body: { paddingHorizontal: 20, paddingTop: 8 },
});
