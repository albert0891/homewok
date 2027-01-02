import { applyChanges, type Changes, changesBetween, undoChanges } from '@/data/changes';
import { useSaveChanges } from '@/data/household';
import type { HouseholdData } from '@/data/rows';

import { askToList } from './askToList';
import { kitchenToast } from './kitchenToast';

/** What one tap in a Kitchen sheet does: Used some, Used up, a staple's level, Delete. */
export type SheetAction = {
  /** The household as it is before the tap. */
  before: HouseholdData;
  changes: Changes;
  /** What the toast says: "Milk used up". Null shows no toast, when nothing changed. */
  toast: string | null;
  /** The food to offer to put on the shopping list first, or null. */
  offer: string | null;
};

/**
 * Closes the sheet, then saves the action, asks about the shopping list if it has to,
 * and shows the toast. `finish` is useCloseSheet's. One Undo takes back everything, the
 * item on the shopping list included, so the toast waits for the answer.
 */
export function useSheetAction(finish: (then: () => void) => void) {
  const save = useSaveChanges();

  return ({ before, changes, toast, offer }: SheetAction) =>
    finish(() => {
      const after = applyChanges(before, changes);
      save(changes);

      function showToast(added: Changes | null) {
        if (added) {
          save(added);
        }
        if (toast === null) {
          return;
        }
        const everything = changesBetween(before, applyChanges(after, added ?? {}));
        const undo = undoChanges(before, everything);
        kitchenToast.show(toast, () => save(undo));
      }

      if (offer === null) {
        showToast(null);
      } else {
        askToList(after, offer, showToast);
      }
    });
}
