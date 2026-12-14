import { useSyncExternalStore } from 'react';

/**
 * Tiny external store: `use(selector)` re-renders only when the selected slice
 * changes (Object.is). `set` accepts a partial or an updater. Usable from HUD,
 * scenes and pointer handlers alike; `get()` is safe inside useFrame.
 */
export function createStore<T extends object>(initial: T, persistKey?: string, persistPick?: (s: T) => Partial<T>) {
  let state: T = initial;
  if (persistKey && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(persistKey);
      if (raw) state = { ...state, ...(JSON.parse(raw) as Partial<T>) };
    } catch {
      /* ignore corrupt storage */
    }
  }
  const listeners = new Set<() => void>();

  const get = () => state;
  const set = (patch: Partial<T> | ((s: T) => Partial<T>)) => {
    const p = typeof patch === 'function' ? patch(state) : patch;
    state = { ...state, ...p };
    if (persistKey && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(persistKey, JSON.stringify(persistPick ? persistPick(state) : state));
      } catch {
        /* quota */
      }
    }
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  function use<R>(selector: (s: T) => R): R {
    return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
  }
  const reset = () => set(initial);
  return { get, set, use, subscribe, reset };
}
