import { useEffect, useState } from "react";
import { useApp } from "./model";

// Workspace and module components remount on account or semester changes.
export function usePlannerState<T>(field: string, initial: T) {
  const { user, term } = useApp();
  const key = "planner:" + user + ":" + term.id + ":" + field;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw !== null) {
        const saved = JSON.parse(raw);
        if (
          typeof saved === typeof initial &&
          saved !== null &&
          Array.isArray(saved) === Array.isArray(initial)
        )
          return saved;
      }
    } catch {
      /* Storage is optional. */
    }
    return initial;
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Use in-memory state. */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
