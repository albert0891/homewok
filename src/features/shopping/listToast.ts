import { createToastStore } from '@/components/toastStore';

/**
 * The Shopping tab's one toast (HW-18, HW-65). Checking an item off shows it from the
 * list, and Remove from list shows it from the Edit item sheet once that has closed.
 */
export const listToast = createToastStore();
