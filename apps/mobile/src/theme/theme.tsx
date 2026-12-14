/**
 * Appearance follows the platform until the person picks light or dark, as in the prototype.
 * The choice is remembered on the device. Settings (phase 2) adds "System" back as an option.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';

import { MEDIUM, palettes, RAIL, WIDE, type Colors, type Scheme } from './tokens';

export type { Colors, Scheme };
export type AppearancePref = 'system' | Scheme;

const KEY = 'ls.appearance';

type ThemeValue = {
  scheme: Scheme;
  c: Colors;
  pref: AppearancePref;
  setPref: (p: AppearancePref) => void;
  /** switch to the other appearance, like the prototype's toggle */
  toggle: () => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [pref, setPrefState] = useState<AppearancePref>('system');

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(v => {
        if (v === 'light' || v === 'dark' || v === 'system') setPrefState(v);
      })
      .catch(() => {});
  }, []);

  const setPref = useCallback((p: AppearancePref) => {
    setPrefState(p);
    AsyncStorage.setItem(KEY, p).catch(() => {});
  }, []);

  const scheme: Scheme = pref === 'system' ? system : pref;
  const toggle = useCallback(() => setPref(scheme === 'dark' ? 'light' : 'dark'), [scheme, setPref]);

  const value = useMemo(
    () => ({ scheme, c: palettes[scheme], pref, setPref, toggle }),
    [scheme, pref, setPref, toggle],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const v = useContext(ThemeContext);
  if (!v) throw new Error('useTheme needs ThemeProvider');
  return v;
}

/** The prototype's breakpoints: 700 bordered posts, 900 side bar and side panels, 1200 suggestions rail. */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  return { width, height, medium: width >= MEDIUM, wide: width >= WIDE, rail: width >= RAIL };
}
