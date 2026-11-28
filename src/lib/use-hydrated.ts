"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * false on the server and during hydration, true once the page is interactive.
 * Used to keep submit buttons disabled until React has attached its handlers, so an early
 * Enter/click can't fall back to a native form submit (which would put values in the URL).
 */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
