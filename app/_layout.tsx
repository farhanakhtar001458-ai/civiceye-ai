import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { ThemeProvider, useTheme, darkColors, lightColors } from '../src/theme';
import { screenTransition } from '../src/components';
// Liquid Glass kit stylesheet (web) — native resolves the no-op stub.
import '../src/styles/kit-css';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootStack() {
  const { resolved } = useTheme();

  useEffect(() => {
    // Hide the native splash once the theme has mounted.
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  return (
    <>
      <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: resolved === 'dark' ? darkColors.background : lightColors.background },
          animation: screenTransition.card.animation,
        }}
      >
        <Stack.Screen name="index" options={screenTransition.fade} />
        <Stack.Screen name="onboarding" options={screenTransition.fade} />
        <Stack.Screen name="(auth)" options={screenTransition.fade} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="report/[id]" options={screenTransition.card} />
        <Stack.Screen name="notifications" options={screenTransition.modal} />
        <Stack.Screen name="admin" options={screenTransition.card} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <RootStack />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
