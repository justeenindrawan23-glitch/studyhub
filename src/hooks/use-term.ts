"use client";
import { useSyncExternalStore } from "react";
import { DEFAULT_TERM, getTerm, type TermId } from "@/lib/constants";
import { setSetting } from "@/lib/db";

const KEY = "studyhub:lastTerm";
const listeners = new Set<() => void>();

function read(): TermId {
  try {
    const v = localStorage.getItem(KEY);
    if (v && getTerm(v)) return v as TermId;
  } catch {}
  return DEFAULT_TERM;
}

/** Remember the last term opened (localStorage for instant load, mirrored to IndexedDB). */
export function rememberTerm(id: TermId) {
  try {
    if (localStorage.getItem(KEY) === id) return;
    localStorage.setItem(KEY, id);
  } catch {}
  setSetting("lastTermId", id).catch(() => {});
  listeners.forEach((l) => l());
}

export function useLastTerm(): TermId {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => DEFAULT_TERM,
  );
}
