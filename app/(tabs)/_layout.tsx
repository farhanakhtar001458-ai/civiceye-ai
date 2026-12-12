import React, { useEffect } from 'react';
import { Tabs } from 'expo-router/tabs';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AnimatedTabs } from '../../src/components';
import { useTheme } from '../../src/theme';
import { useAuth } from '../../src/stores/useAuth';

export default function TabsLayout() {
  const { colors } = useTheme();
  const { session, loading } = useAuth();

  // Auth guard: guests never sit in the tab shell — every backend call needs
  // a token, so a session-less visit used to produce raw
  // "Missing authorization token" errors instead of the login screen.
  useEffect(() => {
    if (!loading && !session) {
      router.replace('/(auth)/login');
    }
  }, [loading, session]);

  if (!loading && !session) return null;

  return (
    <Tabs
      tabBar={(props) => <AnimatedTabs {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={typeof color === 'string' ? color : undefined} />,
        }}
      />
      <Tabs.Screen
        name="report"
        options={{
          title: 'Report',
          tabBarIcon: ({ color, size }) => <Ionicons name="add-circle" size={size} color={typeof color === 'string' ? color : undefined} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Map',
          tabBarIcon: ({ color, size }) => <Ionicons name="map" size={size} color={typeof color === 'string' ? color : undefined} />,
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: 'Ranks',
          tabBarIcon: ({ color, size }) => <Ionicons name="trophy" size={size} color={typeof color === 'string' ? color : undefined} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={typeof color === 'string' ? color : undefined} />,
        }}
      />
    </Tabs>
  );
}
