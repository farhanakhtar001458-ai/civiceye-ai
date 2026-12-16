import React, { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/tabs';

import { motion, radius, shadows, useTheme } from '../../theme';
import { liquid } from '../../theme/liquid';
import { useMotionEnabled } from '../../hooks/useMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Glass bottom tab bar with a springing pill indicator, icon pop and label fade.
 * Fully driven by Reanimated shared values on the UI thread — route changes
 * never jank. Honors reduced-motion (instant swaps instead of springs).
 *
 * Usage with Expo Router:
 *   <Tabs tabBar={(props) => <AnimatedTabs {...props} />}>…
 */
export function AnimatedTabs({ state, descriptors, navigateToTab, insets }: BottomTabBarProps) {
  const { colors, resolved } = useTheme();
  const motionEnabled = useMotionEnabled();

  const count = state.routes.length;
  const indicator = useSharedValue(state.index);

  useEffect(() => {
    indicator.value = motionEnabled ? withSpring(state.index, motion.spring) : state.index;
    return () => cancelAnimation(indicator);
  }, [state.index, motionEnabled, indicator]);

  // Circular glass highlight parks at the center of the active slot.
  const indicatorStyle = useAnimatedStyle(() => {
    const slot = 100 / count;
    return {
      left: `${indicator.value * slot + slot * 0.5}%`,
    };
  });

  // Neumorphic rim: bright top-left, dark bottom-right (floating bar reads
  // as an extruded pill).
  const edge = resolved === 'dark' ? liquid.edge.dark : liquid.edge.light;

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.tabBar,
          borderTopColor: edge.top,
          borderLeftColor: edge.left,
          borderRightColor: edge.right,
          borderBottomColor: edge.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        shadows.soft,
      ]}
    >
      {/* Floating glass material — blur sits under the tab content. */}
      {Platform.OS !== 'android' ? (
        <BlurView
          intensity={22}
          tint={resolved === 'dark' ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(247,250,255,0.66)' }]}
        />
      )}
      <Animated.View
        style={[
          styles.indicator,
          { backgroundColor: colors.accentSoft, borderColor: colors.glassBorder },
          indicatorStyle,
        ]}
      />
      {state.routes.map((route, index) => {
        const options = descriptors[route.key].options;
        const label =
          (typeof options.tabBarLabel === 'string' && options.tabBarLabel) ||
          options.title ||
          route.name;

        return (
          <TabItem
            key={route.key}
            routeName={route.name}
            label={label}
            focused={state.index === index}
            icon={options.tabBarIcon}
            activeColor={colors.accent}
            inactiveColor={colors.textMuted}
            onPress={() => {
              if (state.index !== index) {
                if (motionEnabled) Haptics.selectionAsync().catch(() => undefined);
                navigateToTab(route.key);
              }
            }}
          />
        );
      })}
    </View>
  );
}

function TabItem({
  routeName,
  label,
  focused,
  icon,
  activeColor,
  inactiveColor,
  onPress,
}: {
  routeName: string;
  label: string;
  focused: boolean;
  icon: BottomTabBarProps['descriptors'][string]['options']['tabBarIcon'];
  activeColor: string;
  inactiveColor: string;
  onPress: () => void;
}) {
  const motionEnabled = useMotionEnabled();
  // Spec §10: icon scales 1.0 → ~1.15 and settles; label opacity cross-fades.
  const progress = useSharedValue(focused ? 1.12 : 0.94);

  useEffect(() => {
    progress.value = motionEnabled
      ? withSpring(focused ? 1.12 : 0.94, motion.spring)
      : focused
        ? 1.12
        : 0.94;
    return () => cancelAnimation(progress);
  }, [focused, motionEnabled, progress]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: progress.value }],
    opacity: 0.72 + (progress.value - 0.94) * (0.28 / 0.18),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0.7, Math.min(1, 0.7 + (progress.value - 0.94) * (0.3 / 0.18))),
  }));

  return (
    <AnimatedPressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      testID={`tab-${routeName}`}
      onPress={onPress}
      style={[styles.tab, iconStyle]}
    >
      <View style={styles.iconWrap}>
        {icon?.({ focused, color: focused ? activeColor : inactiveColor, size: 22 })}
      </View>
      <Animated.Text
        numberOfLines={1}
        style={[styles.label, { color: focused ? activeColor : inactiveColor }, labelStyle]}
      >
        {label}
      </Animated.Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    paddingTop: 10,
    marginTop: 6,
    marginHorizontal: 14,
    borderRadius: liquid.radius.nav,
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: 'hidden',
  },
  indicator: {
    position: 'absolute',
    top: 5,
    width: 44,
    height: 44,
    marginLeft: -22,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  iconWrap: { alignItems: 'center', justifyContent: 'center', height: 26 },
  label: { fontSize: 11, fontWeight: '600', marginTop: 4 },
});
