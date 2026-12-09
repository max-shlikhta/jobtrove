'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { api, type ApiError, toApiError } from './api';

type State<T> = { key: string; data?: T; error?: ApiError };

// How many loads are on the way, across the page: the shell shows a page once its first loads are
// in (components/shell/page-reveal.tsx), so nothing of it comes later and pushes the rest.
let pending = 0;
const listeners = new Set<() => void>();

const setPending = (change: number) => {
  pending += change;
  listeners.forEach((listener) => {
    listener();
  });
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export const usePendingLoads = () =>
  useSyncExternalStore(
    subscribe,
    () => pending,
    () => 0,
  );

// Loads a GET endpoint and keeps the last data while it loads again, so nothing flickers.
export const useResource = <T>(path: string | null) => {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<State<T>>({ key: '' });
  const key = path === null ? '' : `${path}#${String(version)}`;

  useEffect(() => {
    if (path === null) {
      return undefined;
    }

    const controller = new AbortController();
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        setPending(-1);
      }
    };

    setPending(1);
    api<T>(path, { signal: controller.signal })
      .then(
        (data) => {
          setState({ key, data });
        },
        (error: unknown) => {
          if (!controller.signal.aborted) {
            setState((previous) => ({ key, data: previous.data, error: toApiError(error) }));
          }
        },
      )
      .finally(finish);

    return () => {
      controller.abort();
      finish();
    };
  }, [path, key]);

  const reload = useCallback(() => {
    setVersion((value) => value + 1);
  }, []);

  // Shown at once after a change made here, before the server answers again.
  const replace = useCallback(
    (data: T) => {
      setState({ key, data });
    },
    [key],
  );

  return {
    data: state.data,
    error: state.key === key ? state.error : undefined,
    loading: state.key !== key,
    reload,
    replace,
  };
};
