import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState } from 'react-native';

/**
 * Like useFocusEffect, and runs again when Kepler is reopened from the background: no screen changes then, but the day may have.
 * Wrap `effect` in useCallback.
 */
export function useReload(effect: () => void | (() => void)) {
  useFocusEffect(
    useCallback(() => {
      let cleanup = effect();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state !== 'active') return;
        cleanup?.();
        cleanup = effect();
      });
      return () => {
        subscription.remove();
        cleanup?.();
      };
    }, [effect]),
  );
}
