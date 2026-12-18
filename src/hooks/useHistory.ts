import { useCallback, useState } from 'react';

interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

const MAX_HISTORY = 60;

export function useHistory<T>(initialPresent: T) {
  const [state, setState] = useState<HistoryState<T>>({
    past: [],
    present: initialPresent,
    future: [],
  });

  const set = useCallback((nextOrUpdater: T | ((prev: T) => T), recordHistory = true) => {
    setState((prev) => {
      const next =
        typeof nextOrUpdater === 'function'
          ? (nextOrUpdater as (curr: T) => T)(prev.present)
          : nextOrUpdater;

      if (Object.is(next, prev.present)) {
        return prev;
      }

      if (!recordHistory) {
        return {
          ...prev,
          present: next,
        };
      }

      const nextPast = [...prev.past, prev.present];
      if (nextPast.length > MAX_HISTORY) {
        nextPast.shift();
      }

      return {
        past: nextPast,
        present: next,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    setState((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      const nextPast = prev.past.slice(0, -1);
      return {
        past: nextPast,
        present: previous,
        future: [prev.present, ...prev.future].slice(0, MAX_HISTORY),
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      const nextFuture = prev.future.slice(1);
      return {
        past: [...prev.past, prev.present].slice(-MAX_HISTORY),
        present: next,
        future: nextFuture,
      };
    });
  }, []);

  const commit = useCallback((before: T, after: T) => {
    if (Object.is(before, after)) return;
    setState((prev) => ({
      past: [...prev.past, before].slice(-MAX_HISTORY),
      present: after,
      future: [],
    }));
  }, []);

  const reset = useCallback((nextPresent: T) => {
    setState({
      past: [],
      present: nextPresent,
      future: [],
    });
  }, []);

  return {
    present: state.present,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    set,
    commit,
    undo,
    redo,
    reset,
  };
}
