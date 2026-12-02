import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';

import { restoreQuickLog } from './quickLog';

/** Puts the quick log notification back on open, and follows a tapped notification's data.url (the SDK 58 docs' Expo Router pattern). */
export function useNotifications(): void {
  const db = useSQLiteContext();

  useEffect(() => {
    restoreQuickLog(db).catch(() => {}); // a failed re-post (e.g. Expo Go's channel bug) shouldn't stop the app; next open tries again
  }, [db]);

  useEffect(() => {
    function redirect(notification: Notifications.Notification) {
      const url = notification.request.content.data?.url;
      if (typeof url === 'string') {
        router.push(url);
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
