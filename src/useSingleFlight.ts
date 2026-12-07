import { useRef } from 'react';

export type Run = (work: () => Promise<boolean | void>, stayBlocked?: boolean) => Promise<void>;

/**
 * Runs `work` unless one is already running (a double tap must not save twice). A ref, so even a call in the same frame is ignored.
 * `work` fails by throwing or returning false, and then saving works again. With `stayBlocked`, a success keeps it blocked (the screen is closing).
 */
export function useSingleFlight(): Run {
  const busy = useRef(false);
  return async (work, stayBlocked = false) => {
    if (busy.current) return;
    busy.current = true;
    let ok = false;
    try {
      ok = (await work()) !== false;
    } finally {
      if (!ok || !stayBlocked) busy.current = false;
    }
  };
}
