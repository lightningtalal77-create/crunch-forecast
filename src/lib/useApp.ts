import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { derive } from "../engine/actions";
import type { AppState } from "../engine/types";
import { today as readToday } from "./dates";
import { loadState, saveState } from "./storage";

export interface Toast {
  id: number;
  text: string;
  points?: number;
  undo?: () => void;
}

/** The date rolls over while the tab is open, so re-check it on a timer and on focus. */
function useToday(): string {
  const [day, setDay] = useState(readToday);
  useEffect(() => {
    const check = () => setDay(readToday());
    const timer = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return day;
}

export function useApp() {
  const [state, setState] = useState<AppState>(loadState);
  const [toast, setToast] = useState<Toast | null>(null);
  const today = useToday();
  const counter = useRef(0);
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => saveState(state), [state]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.undo ? 8000 : 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((text: string, extra: Omit<Toast, "id" | "text"> = {}) => {
    counter.current += 1;
    setToast({ id: counter.current, text, ...extra });
  }, []);

  /** Applies a change; when `undoText` is given, the toast offers to put everything back. */
  const commit = useCallback((next: AppState, message?: { text: string; points?: number; undoable?: boolean }) => {
    const before = latest.current;
    latest.current = next;
    setState(next);
    if (message) {
      notify(message.text, {
        points: message.points,
        undo: message.undoable
          ? () => {
              latest.current = before;
              setState(before);
              setToast(null);
            }
          : undefined,
      });
    }
  }, [notify]);

  const derived = useMemo(() => derive(state, today), [state, today]);
  return { state, derived, today, toast, setToast, notify, commit };
}
