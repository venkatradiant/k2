import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

/**
 * One URL search parameter as state, so dialogs and panels are deep-linkable
 * (e.g. /alerts?open=alert-w, /cases?new=1). Changes replace the history entry.
 */
export function useSearchParam(name: string): [string | null, (value: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const value = params.get(name);
  const set = useCallback(
    (next: string | null) => {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          if (next === null) p.delete(name);
          else p.set(name, next);
          return p;
        },
        { replace: true },
      );
    },
    [name, setParams],
  );
  return [value, set];
}

/** `?new=1` opens a page's create dialog (from the Create menu or ⌘K). */
export function useCreateParam(): [boolean, (open: boolean) => void] {
  const [value, set] = useSearchParam('new');
  const setOpen = useCallback(
    (open: boolean) => {
      set(open ? '1' : null);
    },
    [set],
  );
  return [value === '1', setOpen];
}
