/**
 * Used some and Used up on a Kitchen row (HW-15): the whole row, every purchase of the
 * food in that storage, with no amount asked. The deduction itself is `deductFood`.
 */
import { applyChanges, type Changes, changesBetween } from '@/data/changes';
import type { HouseholdData } from '@/data/rows';
import { formatTotal } from '@/rules/amounts';
import { listedItem } from '@/rules/shoppingList';
import { deductFood } from '@/rules/stock';

/** Used some halves what is left, as a guess. Used up takes all of it. */
export type RowUse = 'some' | 'all';

/** What a use does, worked out before the tap, so its tile can say the result. */
export type RowUsed = {
  changes: Changes;
  /** What will be left in the row, "~1 lb", or null for nothing. */
  left: string | null;
  /**
   * Whether to ask about the shopping list: only when nothing of the food is left in
   * any storage, and it is not on the list already.
   */
  askToList: boolean;
};

/**
 * Works out what Used some or Used up does to the purchases a Kitchen row was opened
 * on. `edits` are the page's changes that were not saved yet: they are made first and
 * saved with it, as one action, so one Undo takes back both. The purchases are named by
 * id, since an edit may have moved one to a storage that holds others.
 */
export function markRowUsed(
  data: HouseholdData,
  ingredientId: string,
  batchIds: readonly string[],
  how: RowUse,
  edits: Changes = {},
): RowUsed {
  const edited = applyChanges(data, edits);
  const { changes, usedUp } = deductFood(edited, ingredientId, { how }, batchIds);
  const after = applyChanges(edited, changes);

  const remaining = after.batches.filter((batch) => batchIds.includes(batch.id));
  const food = after.ingredients.find((row) => row.id === ingredientId);
  const listed = food !== undefined && listedItem(after, food.name) !== undefined;

  return {
    changes: changesBetween(data, after),
    left: remaining.length > 0 ? formatTotal(remaining) : null,
    askToList: usedUp && food !== undefined && !listed,
  };
}
