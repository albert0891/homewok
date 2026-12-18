/**
 * Used some and Used up on a Kitchen row (HW-15): the whole row, every purchase of the
 * food in that storage, with no amount asked. The deduction itself is `deductFood`.
 */
import type { Changes } from '@/data/changes';
import type { HouseholdData } from '@/data/rows';
import type { StorageId } from '@/data/storages';
import { listedItem } from '@/features/shopping/shoppingList';

import { deductFood } from './stock';

/** Used some halves what is left, as a guess. Used up takes all of it. */
export type RowUse = 'some' | 'all';

/**
 * Works out what Used some or Used up changes. `askToList` is true when the person
 * should be asked whether to put the food on the shopping list: only when nothing of
 * it is left in any storage, and it is not on the list already.
 */
export function markRowUsed(
  data: HouseholdData,
  ingredientId: string,
  storage: StorageId,
  how: RowUse,
): { changes: Changes; askToList: boolean } {
  const { changes, usedUp } = deductFood(data, ingredientId, { how }, storage);
  const food = data.ingredients.find((row) => row.id === ingredientId);
  const listed = food !== undefined && listedItem(data, food.name) !== undefined;

  return { changes, askToList: usedUp && food !== undefined && !listed };
}
