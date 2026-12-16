import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { BottomTabBarHeightCallbackContext } from 'expo-router/js-tabs';
import type { BottomTabBarProps } from 'expo-router/tabs';

import { motion, shadows, useTheme } from '../../theme';
import { liquid } from '../../theme/liquid';
import { useMotionEnabled } from '../../hooks/useMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Floating glass tab bar. Its measured wrapper includes the device bottom inset,
 * keeping the pill above Android gesture/three-button areas and the iOS home
 * indicator while the navigator reserves the same space from screen content.
 */
export function AnimatedTabs({ state, descriptors, navigateToTab, insets }: BottomTabBarProps) {
  const { colors, resolved } = useTheme();
  const motionEnabled = useMotionEnabled();
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [hostHeight, setHostHeight] = useState(0);

  const count = state.routes.length;
  const indicator = useSharedValue(state.index);

  useEffect(() => {
    indicator.value = motionEnabled ? withSpring(state.index, motion.spring) : state.index;
    return () => cancelAnimation(indicator);
  }, [state.index, motionEnabled, indicator]);

  const handleHostLayout = useCallback((event: LayoutChangeEvent) => {
    setHostHeight(event.nativeEvent.layout.height);
  }, []);

  useEffect(() => {
    onHeightChange?.(keyboardVisible ? 0 : hostHeight);
  }, [hostHeight, keyboardVisible, onHeightChange]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const indicatorStyle = useAnimatedStyle(() => ({
    left: `${(indicator.value + 0.5) * (100 / count)}%`,
  }));

  if (keyboardVisible) return null;

  return (
    <View
      onLayout={handleHostLayout}
      style={[
        styles.host,
        {
          paddingBottom: Math.max(insets.bottom, Platform.OS === 'web' ? 8 : 6),
          paddingLeft: Math.max(14, insets.left),
          paddingRight: Math.max(14, insets.right),
        },
      ]}
    >
      <View style={[styles.shadowWrap, shadows.soft]}>
        <View style={[styles.bar, { backgroundColor: colors.tabBar, borderColor: colors.tabBarBorder }]}>
          {Platform.OS !== 'android' ? (
            <BlurView
              intensity={18}
              tint={resolved === 'dark' ? 'dark' : 'light'}
              style={styles.blur}
              pointerEvents="none"
            />
          ) : (
            <View pointerEvents="none" style={[styles.blur, { backgroundColor: colors.tabBar }]} />
          )}
          <Animated.View
            pointerEvents="none"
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
      </View>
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
  const progress = useSharedValue(focused ? 1.08 : 0.96);

  useEffect(() => {
    progress.value = motionEnabled
      ? withSpring(focused ? 1.08 : 0.96, motion.spring)
      : focused
        ? 1.08
        : 0.96;
    return () => cancelAnimation(progress);
  }, [focused, motionEnabled, progress]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: progress.value }],
    opacity: 0.78 + (progress.value - 0.96) * (0.22 / 0.12),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0.76, Math.min(1, 0.76 + (progress.value - 0.96) * (0.24 / 0.12))),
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
  host: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 6,
    backgroundColor: 'transparent',
  },
  shadowWrap: {
    width: '100%',
    maxWidth: 600,
    borderRadius: liquid.radius.nav,
  },
  bar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    borderRadius: liquid.radius.nav,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  blur: {
    ...StyleSheet.absoluteFill,
    borderRadius: liquid.radius.nav,
  },
  indicator: {
    position: 'absolute',
    top: 5,
    width: 42,
    height: 42,
    marginLeft: -21,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 0,
    minHeight: 48,
    paddingHorizontal: 2,
  },
  iconWrap: { alignItems: 'center', justifyContent: 'center', height: 25 },
  label: { maxWidth: '100%', fontSize: 11, fontWeight: '600', marginTop: 3 },
});
