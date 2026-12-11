// App lock (docs/superpowers/specs/2026-12-04-preferences-design.md).
import { authenticateAsync, getEnrolledLevelAsync, SecurityLevel } from 'expo-local-authentication';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Modal, StyleSheet, Text, View } from 'react-native';

import { usePrefs, useStyles, useTheme } from '../prefs';
import { shouldLock } from '../rules/prefs';
import { space, type Theme } from '../theme';
import { Logo } from './Logo';
import { Pill } from './ui';

/** Whether the phone has a fingerprint, PIN or pattern. An error counts as no, so the lock never shuts the user out. */
export function hasScreenLock(): Promise<boolean> {
  return getEnrolledLevelAsync().then((level) => level !== SecurityLevel.NONE, () => false);
}

const LockedContext = createContext(false);

/** True while the lock cover is up, or while Kepler is away and may lock on return. */
export function useLocked(): boolean {
  return useContext(LockedContext);
}

const CoveredContext = createContext(false);

/** True while locked (useLocked), or while the intro plays: nothing should pop up over either. */
export function useCovered(): boolean {
  return useContext(CoveredContext);
}

/**
 * Covers the app on a cold start and after 60 s away, until the phone's fingerprint or screen lock says it's the user.
 * `hold` puts off the cover and its prompt (while the intro plays); the screens still wait for the unlock.
 */
export function LockGate({ children, hold }: { children: ReactNode; hold: boolean }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { appLock } = usePrefs();
  const [locked, setLocked] = useState(appLock);
  // On a cold start the screens wait for the first unlock, so nothing can show before the cover does.
  const [cold, setCold] = useState(appLock);
  const [away, setAway] = useState(false);
  const lockOn = useRef(appLock);
  const prompting = useRef(false);
  const awayAt = useRef<number | null>(null);

  useEffect(() => {
    lockOn.current = appLock;
  }, [appLock]);

  const open = useCallback(() => {
    setLocked(false);
    setCold(false);
  }, []);

  const unlock = useCallback(() => {
    if (prompting.current) return; // one prompt at a time
    prompting.current = true;
    authenticateAsync({ promptMessage: 'Unlock Kepler' })
      .then((result) => result.success && open(), () => {}) // an error leaves the cover and its Unlock pill to try again
      .finally(() => {
        prompting.current = false;
      });
  }, [open]);

  useEffect(() => {
    // Locks at once when it might need to, then lifts the cover if the phone turns out to have no screen lock.
    function lockIf(coldStart: boolean, awayMs: number) {
      const s = { lockOn: lockOn.current, coldStart, awayMs };
      if (!shouldLock({ ...s, hasScreenLock: true })) return;
      setLocked(true);
      hasScreenLock().then((has) => {
        if (!shouldLock({ ...s, hasScreenLock: has })) open();
      });
    }

    lockIf(true, 0); // the cover is already up from the first render; this checks the phone still has a screen lock
    const subscription = AppState.addEventListener('change', (state) => {
      // The prompt's own PIN screen can send Kepler to the background; that isn't time away.
      if (state === 'background' && lockOn.current && !prompting.current && awayAt.current === null) {
        awayAt.current = Date.now();
        setAway(true);
      } else if (state === 'active' && awayAt.current !== null) {
        const awayMs = Date.now() - awayAt.current;
        awayAt.current = null;
        lockIf(false, awayMs);
        setAway(false);
      }
    });
    return () => subscription.remove();
  }, [open]);

  const shut = locked && appLock; // turning the lock off (e.g. a restored Backup) lifts the cover
  const cover = shut && !hold;

  useEffect(() => {
    if (cover) unlock();
  }, [cover, unlock]);

  return (
    <LockedContext.Provider value={shut || away}>
      <CoveredContext.Provider value={hold || shut || away}>{!(shut && cold) && children}</CoveredContext.Provider>
      <Modal visible={cover} statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
        <View style={styles.cover}>
          <Logo height={40} />
          <Text style={t.type.title}>Kepler is locked</Text>
          <Pill label="Unlock" onPress={unlock} />
        </View>
      </Modal>
    </LockedContext.Provider>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  cover: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.heroPad, backgroundColor: t.colors.bg },
});
