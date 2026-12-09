"use client";
// Feature flags: new features ship OFF. A build-time default (NEXT_PUBLIC_FLAG_*=1) can turn one on for
// everyone; the Settings page lets a person turn it on or off for this browser (localStorage).
import { useCallback, useSyncExternalStore } from "react";

export const FLAGS = {
  debtSimulator: {
    label: "Debt payoff simulator",
    description: "See when your debts are paid off, compare paying the highest rate first with the smallest balance first, and what an extra payment saves. Shows on the Money tab of your plan.",
    envDefault: process.env.NEXT_PUBLIC_FLAG_DEBT_SIMULATOR === "1",
  },
} as const;

export type FlagId = keyof typeof FLAGS;
const KEY = "sprout:flags";
const listeners = new Set<() => void>();

function readAll(): Partial<Record<FlagId, boolean>> {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Partial<Record<FlagId, boolean>>) : {};
  } catch {
    return {};
  }
}

export function flagValue(id: FlagId, stored: Partial<Record<FlagId, boolean>>): boolean {
  const v = stored[id];
  return typeof v === "boolean" ? v : FLAGS[id].envDefault;
}

export function setFlag(id: FlagId, on: boolean) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [id]: on }));
  } catch {
    // Storage blocked: the toggle can't persist; nothing else breaks.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === KEY && l();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
};

// Server render and hydration use the build default; the stored choice applies once in the browser.
export function useFlag(id: FlagId): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, () => flagValue(id, readAll()), () => FLAGS[id].envDefault);
  const set = useCallback((v: boolean) => setFlag(id, v), [id]);
  return [on, set];
}
