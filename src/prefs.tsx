// The user's preferences and the look they pick (docs/superpowers/specs/2026-12-04-preferences-design.md).
import * as SplashScreen from 'expo-splash-screen';
import { type SQLiteDatabase, useSQLiteContext } from 'expo-sqlite';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, useColorScheme } from 'react-native';

import { getSetting, type SettingKey, setSetting } from './db/settings';
import { formatAmount, HIDDEN_AMOUNT, maskAmounts } from './rules/money';
import { cleanName, resolveScheme, type ThemeSetting } from './rules/prefs';
import { type Outfit, OUTFITS, type StreakOnHome } from './rules/streak';
import { type Theme, THEMES } from './theme';

type Values = { name: string | null; themeSetting: ThemeSetting; hideBalances: boolean; appLock: boolean; orbi: boolean; outfit: Outfit | null; streakOnHome: StreakOnHome };
type Prefs = Values & {
  setName(text: string): Promise<void>;
  setThemeSetting(t: ThemeSetting): Promise<void>;
  setHideBalances(on: boolean): Promise<void>;
  setAppLock(on: boolean): Promise<void>;
  setOrbi(on: boolean): Promise<void>;
  setOutfit(o: Outfit | null): Promise<void>;
  setStreakOnHome(s: StreakOnHome): Promise<void>;
  reload(): Promise<void>;
};

const DEFAULTS: Values = { name: null, themeSetting: 'dark', hideBalances: false, appLock: false, orbi: false, outfit: null, streakOnHome: 'both' };
const PrefsContext = createContext<Prefs | null>(null);

async function readValues(db: SQLiteDatabase): Promise<Values> {
  const [name, theme, hide, lock, orbi, outfit, streak] = await Promise.all(
    (['name', 'theme', 'hide_balances', 'app_lock', 'orbi', 'outfit', 'streak_on_home'] as const).map((key) => getSetting(db, key)),
  );
  return {
    name: cleanName(name ?? ''), // an empty stored name means no name; one saved before names were capitalized is tidied here
    themeSetting: theme === 'light' || theme === 'system' ? theme : 'dark',
    hideBalances: hide === 'on',
    appLock: lock === 'on',
    orbi: orbi === 'on',
    outfit: OUTFITS.find((o) => o.key === outfit)?.key ?? null,
    streakOnHome: streak === 'card' || streak === 'number' ? streak : 'both',
  };
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [values, setValues] = useState<Values | null>(null);

  useEffect(() => {
    readValues(db).catch(() => DEFAULTS).then((v) => {
      setValues(v);
      SplashScreen.hide();
    });
  }, [db]);

  const themeSetting = values?.themeSetting;
  useEffect(() => {
    // The screens the phone draws itself (date picker, fingerprint prompt) follow Kepler's look, not the phone's.
    // Not before the setting is read, so Match phone never starts out forced dark.
    if (themeSetting) Appearance.setColorScheme(themeSetting === 'system' ? 'unspecified' : themeSetting);
  }, [themeSetting]);

  if (!values) return null; // the splash stays up until the look is known, so nothing flashes

  const save = async (key: SettingKey, value: string, change: Partial<Values>) => {
    await setSetting(db, key, value);
    setValues((v) => ({ ...v!, ...change }));
  };
  const prefs: Prefs = {
    ...values,
    setName: (text) => {
      const name = cleanName(text);
      return save('name', name ?? '', { name });
    },
    setThemeSetting: (t) => save('theme', t, { themeSetting: t }),
    setHideBalances: (on) => save('hide_balances', on ? 'on' : 'off', { hideBalances: on }),
    setAppLock: (on) => save('app_lock', on ? 'on' : 'off', { appLock: on }),
    setOrbi: (on) => save('orbi', on ? 'on' : 'off', { orbi: on }),
    setOutfit: (o) => save('outfit', o ?? 'none', { outfit: o }),
    setStreakOnHome: (s) => save('streak_on_home', s, { streakOnHome: s }),
    reload: () => readValues(db).then(setValues, () => {}), // a failed re-read keeps what's shown
  };
  return <PrefsContext.Provider value={prefs}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): Prefs {
  const prefs = useContext(PrefsContext);
  if (!prefs) throw new Error('usePrefs needs a PrefsProvider above it');
  return prefs;
}

export function useTheme(): Theme {
  return THEMES[resolveScheme(usePrefs().themeSetting, useColorScheme())];
}

/** Styles rebuilt only when the look changes. `make` lives at module level, so its identity never changes. */
export function useStyles<T>(make: (t: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => make(theme), [make, theme]);
}

/** Amounts as shown on screen: masked as ₱•••• when Hide balances is on. */
export function useAmounts() {
  const hidden = usePrefs().hideBalances;
  return {
    amount: (centavos: number) => (hidden ? HIDDEN_AMOUNT : formatAmount(centavos)),
    text: (s: string) => (hidden ? maskAmounts(s) : s),
    label: (centavos: number) => (hidden ? 'amount hidden' : formatAmount(centavos)),
  };
}
