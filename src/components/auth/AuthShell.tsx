import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { spacing, useTheme } from '../../theme';

interface AuthShellProps {
  /** Centered top-bar title (reference design: back arrow · title · slot). */
  title: string;
  children: React.ReactNode;
}

/**
 * Shared chrome for login/signup: a midnight canvas, restrained cool aurora,
 * centered title bar and keyboard-safe scroll container. Theme-aware so the
 * shared auth flow remains readable if the optional light palette is selected.
 */
export function AuthShell({ title, children }: AuthShellProps) {
  const { colors, resolved } = useTheme();
  const canGoBack = router.canGoBack();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Neumorphic painted base — same diagonal as every Screen. */}
      <LinearGradient
        colors={colors.backgroundGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {/* Aurora glows — signature of the reference design. */}
      <LinearGradient
        pointerEvents="none"
        locations={[0, 0.5, 0.78, 1]}
        colors={
          resolved === 'light'
            ? [
                // Cool white-blue diffusion — glass substrate on white.
                'rgba(46,95,176,0)',
                'rgba(46,95,176,0.04)',
                'rgba(147,197,253,0.10)',
                'rgba(219,234,254,0.40)',
              ]
            : [
                'rgba(7,17,31,0)',
                'rgba(87,215,255,0.025)',
                'rgba(86,168,255,0.07)',
                'rgba(139,156,255,0.10)',
              ]
        }
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.topBar}>
        {canGoBack ? (
          <Pressable
            testID="auth-back"
            onPress={() => router.back()}
            style={[
              styles.topSlot,
              styles.backButton,
              { backgroundColor: colors.glass, borderColor: colors.glassBorder },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={12}
          >
            <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
          </Pressable>
        ) : (
          <View style={styles.topSlot} />
        )}
        {/* Absolutely centered so back/right slots never shift it. */}
        <View pointerEvents="none" style={styles.topTitleWrap}>
          <Text style={[styles.topTitle, { color: colors.textSecondary }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={styles.topSlot} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: spacing.sm,
    marginTop: spacing.sm,
  },
  topSlot: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backButton: { borderRadius: 22, borderWidth: 1 },
  topTitleWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { fontSize: 15, fontWeight: '600', letterSpacing: 0.2 },
  scroll: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    paddingBottom: spacing.xxl,
  },
});
