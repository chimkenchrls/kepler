import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { Screen } from '../components/Screen';
import { Loading, useLoaded } from '../components/Spinner';
import { Wardrobe } from '../components/Wardrobe';
import { loadStreak, type StreakState } from '../db/streak';
import { today } from '../rules/dates';
import { streakLabel } from '../rules/streak';
import { useReload } from '../useReload';

/** The Streak screen, opened from Home. */
export default function StreakScreen() {
  const db = useSQLiteContext();
  const [streak, setStreak] = useState<StreakState | null>(null);
  const reload = useCallback(() => {
    let live = true; // a slower, older load must not land after a newer one
    loadStreak(db, today()).then((s) => live && setStreak(s));
    return () => {
      live = false;
    };
  }, [db]);
  useReload(reload);
  const shown = useLoaded(streak !== null);

  return (
    <Screen header={{ title: shown && streak ? streakLabel(streak.days) : 'Streak', back: 'HOME' }}>
      {shown && streak ? <Wardrobe best={streak.best} /> : <Loading />}
    </Screen>
  );
}
