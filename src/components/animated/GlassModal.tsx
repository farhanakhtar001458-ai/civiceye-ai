import React, { useEffect } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { motion, radius, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';
import { LiquidGlassSurface } from '../liquid/LiquidGlassSurface';

interface GlassModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Dim + blur behind the sheet. Default true. */
  backdrop?: boolean;
  /** 'bottom' slides a sheet; 'center' fades a dialog. */
  placement?: 'bottom' | 'center';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Glass bottom sheet/dialog with clipped material and reduced-motion support. */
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
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible && motionEnabled && Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => undefined);
    }
  }, [visible, motionEnabled]);

  const contentAnim =
    placement === 'bottom'
      ? motionEnabled
        ? SlideInDown.duration(motion.standard)
        : FadeIn.duration(motion.quick)
      : FadeIn.duration(motionEnabled ? motion.standard : motion.quick);

  const exitAnim =
    placement === 'bottom' && motionEnabled
      ? SlideOutDown.duration(motion.quick)
      : FadeOut.duration(motion.quick);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.root, placement === 'center' && styles.rootCenter]}>
        {backdrop ? (
          <>
            <Animated.View
              entering={FadeIn.duration(motion.quick)}
              exiting={FadeOut.duration(motion.quick)}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              {Platform.OS !== 'android' ? (
                <BlurView
                  intensity={resolved === 'dark' ? 24 : 40}
                  tint={resolved === 'dark' ? 'dark' : 'light'}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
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
        ) : null}
        <Animated.View
          testID={testID}
          entering={contentAnim}
          exiting={exitAnim}
          accessibilityViewIsModal
          style={[
            styles.sheetShell,
            placement === 'center' ? styles.centered : styles.bottomSheet,
            placement === 'bottom' && { paddingBottom: Math.max(insets.bottom, 16) },
            style,
          ]}
        >
          <LiquidGlassSurface
            level={4}
            radius={placement === 'center' ? radius.xl : radius.xxl}
            intensity={22}
            elevated
            style={styles.glassSheet}
          >
            {placement === 'bottom' ? (
              <View style={[styles.handle, { backgroundColor: colors.textMuted }]} />
            ) : null}
            <View style={styles.body}>{children}</View>
          </LiquidGlassSurface>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  rootCenter: { justifyContent: 'center', alignItems: 'center' },
  sheetShell: { width: '100%', alignSelf: 'center' },
  bottomSheet: { maxWidth: 640 },
  centered: { width: '92%', maxWidth: 480 },
  glassSheet: { paddingBottom: 12 },
  handle: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: 11, marginBottom: 7, opacity: 0.45 },
  body: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
});
