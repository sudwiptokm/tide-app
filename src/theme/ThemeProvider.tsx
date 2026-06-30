import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';

import { darkColors, lightColors, type ColorTokens } from './tokens';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type Currency = '£' | '$' | '€';

type ThemeContextValue = {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  scheme: 'light' | 'dark';
  colors: ColorTokens;
  isDark: boolean;
  reduceMotion: boolean;
  setReduceMotion: (v: boolean) => void;
  currency: Currency;
  setCurrency: (c: Currency) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>('auto');
  const [reduceMotionPref, setReduceMotionPref] = useState(false);
  const [systemReduceMotion, setSystemReduceMotion] = useState(false);
  const [currency, setCurrency] = useState<Currency>('£');

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (mounted) setSystemReduceMotion(v);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) =>
      setSystemReduceMotion(v),
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const scheme: 'light' | 'dark' =
    mode === 'auto' ? (system === 'dark' ? 'dark' : 'light') : mode;

  const value = useMemo<ThemeContextValue>(() => {
    const isDark = scheme === 'dark';
    return {
      mode,
      setMode,
      scheme,
      colors: isDark ? darkColors : lightColors,
      isDark,
      reduceMotion: reduceMotionPref || systemReduceMotion,
      setReduceMotion: setReduceMotionPref,
      currency,
      setCurrency,
    };
  }, [mode, scheme, reduceMotionPref, systemReduceMotion, currency]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

/** Convenience: just the resolved color tokens. */
export function useColors() {
  return useTheme().colors;
}
