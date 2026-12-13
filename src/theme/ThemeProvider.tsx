import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { darkColors, lightColors, type ThemeColors } from './tokens';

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
  const system = useColorScheme();
  // Liquid Glass ivory is the app's primary identity — default to light
  // (stored user preference still wins once they pick a mode).
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [reducedMotion, setReducedMotion] = useState(false);

  // Load persisted preference once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && (stored === 'dark' || stored === 'light' || stored === 'system')) {
          setModeState(stored);
        }
      } catch {
        // Persistence failure must not break theming.
      }
    })();
    return () => {
      cancelled = true;
    };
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

  const resolved: 'dark' | 'light' =
    mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode;

  const setMode = useCallback(async (next: ThemeMode) => {
    setModeState(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore write failures; in-memory mode still applies.
    }
  }, []);

  const toggle = useCallback(() => setMode(resolved === 'dark' ? 'light' : 'dark'), [resolved, setMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolved,
      colors: resolved === 'dark' ? darkColors : lightColors,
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
