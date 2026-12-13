import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AccessibilityInfo } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { lightColors, type ThemeColors } from './tokens';

export type ThemeMode = 'dark' | 'light' | 'system';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'dark' | 'light';
  colors: ThemeColors;
  reducedMotion: boolean;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggle: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const STORAGE_KEY = 'civiceye.theme.mode';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Light-only (user request: "sirf white hi rehne do" — Appearance toggle
  // removed). Any previously stored dark/system preference is cleared so
  // every user lands on the white glass theme.
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
  }, []);

  // Track the OS reduced-motion setting.
  useEffect(() => {
    let mounted = true;
    const sync = (value: boolean) => mounted && setReducedMotion(value);
    AccessibilityInfo.isReduceMotionEnabled().then(sync).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', sync);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const resolved: 'dark' | 'light' = 'light';

  // Kept for API compatibility — light-only now, so these are no-ops.
  const setMode = useCallback(async (_next: ThemeMode) => {
    setModeState('light');
  }, []);

  const toggle = useCallback(async () => {
    setModeState('light');
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolved,
      colors: lightColors, // light-only: Appearance toggle removed
      reducedMotion,
      setMode,
      toggle,
    }),
    [mode, resolved, reducedMotion, setMode, toggle],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within <ThemeProvider>');
  return ctx;
}
