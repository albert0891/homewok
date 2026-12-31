import { useSyncExternalStore } from 'react';

import type { ToastMessage } from './Toast';

/**
 * Keeps one toast for a tab. A sheet shows its toast after it has closed, so the toast
 * is kept outside both the sheet and the tab. Each tab makes its own store, so a toast
 * never shows on another tab. A new toast takes the old one's place.
 */
export function createToastStore() {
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

  return {
    /** Shows "Milk used up" with Undo, in place of any toast showing now. */
    show(text: string, onUndo: () => void) {
      count += 1;
      set({ id: count, text, onUndo });
    },
    hide() {
      set(null);
    },
    /** The toast showing now, or null. */
    useToast(): ToastMessage | null {
      return useSyncExternalStore(subscribe, () => current);
    },
  };
}
