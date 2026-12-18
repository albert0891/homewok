import { useSyncExternalStore } from 'react';

import type { ToastMessage } from '@/components/Toast';

/**
 * The Shopping tab's one toast (HW-18, HW-65). Checking an item off shows it from the
 * list, and Remove from list shows it from the Edit item sheet once the sheet has
 * closed, so it is kept here, outside both. A new toast takes the old one's place.
 */
let current: ToastMessage | null = null;
let count = 0;
const listeners = new Set<() => void>();

function set(next: ToastMessage | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Shows "Scallions removed from list" with Undo, in place of any toast showing now. */
export function showListToast(text: string, onUndo: () => void) {
  count += 1;
  set({ id: count, text, onUndo });
}

export function hideListToast() {
  set(null);
}

/** The toast showing now, or null. */
export function useListToast(): ToastMessage | null {
  return useSyncExternalStore(subscribe, () => current);
}
