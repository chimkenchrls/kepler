import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useLocked } from '../components/LockGate';
import { restoreQuickLog } from './quickLog';
import { refreshReminder } from './reminder';

/** Puts the quick log notification back and redoes the smart 9 PM reminder on open and on leaving, and follows a tapped notification's data.url (the SDK 58 docs' Expo Router pattern). */
export function useNotifications(): void {
  const db = useSQLiteContext();
  const locked = useLocked();
  const lockedRef = useRef(locked);
  const held = useRef<string | null>(null);

  // The lock comes first: a tap while locked waits here, so Add's keyboard doesn't pop up over the cover.
  useEffect(() => {
    lockedRef.current = locked;
    if (!locked && held.current) {
      router.push(held.current);
      held.current = null;
    }
  }, [locked]);

  useEffect(() => {
    restoreQuickLog(db).catch(() => {}); // a failed re-post (e.g. Expo Go's channel bug) shouldn't stop the app; next open tries again
    refreshReminder(db).catch(() => {});
    // Leaving the app covers every way today can start or stop counting (an Entry, "I spent nothing today", a deleted Entry).
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') refreshReminder(db).catch(() => {});
    });
    return () => sub.remove();
  }, [db]);

  useEffect(() => {
    function redirect(notification: Notifications.Notification) {
      const url = notification.request.content.data?.url;
      if (typeof url === 'string') {
        if (lockedRef.current) held.current = url;
        else router.push(url);
        Notifications.clearLastNotificationResponse();
      }
    }

    // The tap that opened Kepler from closed; the listener catches taps while it's running.
    const response = Notifications.getLastNotificationResponse();
    if (response?.notification) redirect(response.notification);

    const subscription = Notifications.addNotificationResponseReceivedListener((r) => redirect(r.notification));
    return () => subscription.remove();
  }, []);
}
