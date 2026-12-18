/**
 * The shopping list's rules: adding a thing to buy, and moving a bought item into
 * the kitchen. Like the kitchen's rules, each function returns Changes and saves
 * nothing itself.
 */
import type { Changes } from '@/data/changes';
import type { Batch, HouseholdData, Ingredient, ShoppingItem } from '@/data/rows';
import { DEFAULT_STORAGE } from '@/data/storages';
import { fromBase, toBase, type UnitId, unitOf } from '@/data/units';
import { formatAmount } from '@/features/kitchen/amounts';
import { type Day, estimateUseBy } from '@/features/kitchen/dates';
import {
  cleanLabel,
  cleanName,
  findIngredient,
  newIngredient,
  sameName,
} from '@/features/kitchen/stock';

/** What "Add to list" collects. Only the name is needed. */
export type NewItem = {
  name: string;
  /** The number as typed, in `unit`. */
  quantity?: number | null;
  unit?: UnitId | null;
  label?: string | null;
};

type Added = {
  changes: Changes;
  /** True when the thing was on the list already, so nothing was added. */
  already: boolean;
};

/**
 * The item already on the list for this name: the same name, or the same food.
 * `exceptId` leaves out the item being changed, so it never stands in its own way.
 */
export function listedItem(
  data: HouseholdData,
  name: string,
  exceptId?: string,
): ShoppingItem | undefined {
  const known = findIngredient(data, name);
  return data.items.find(
    (row) =>
      row.id !== exceptId &&
      (sameName(row.name, name) || (known !== undefined && row.ingredient_id === known.id)),
  );
}

/**
 * The item's name, food, and amount for what was typed. A food the household knows
 * keeps the name it already has. The id and the time it was added come from the caller.
 */
function itemFields(
  data: HouseholdData,
  name: string,
  entry: NewItem,
): Pick<ShoppingItem, 'ingredient_id' | 'name' | 'amount' | 'unit' | 'label'> {
  const known = findIngredient(data, name);
  const amount =
    entry.quantity && entry.unit
      ? {
          amount: toBase(entry.quantity, entry.unit),
          unit: entry.unit,
          label: cleanLabel(entry.unit, entry.label),
        }
      : { amount: null, unit: null, label: null };
  return { ingredient_id: known?.id ?? null, name: known?.name ?? name, ...amount };
}

/** Adds a thing to buy. The same food is never listed twice. */
export function addItem(data: HouseholdData, entry: NewItem, newId: string, now: string): Added {
  const name = cleanName(entry.name);
  if (name === '') {
    return { changes: {}, already: false };
  }

  if (listedItem(data, name)) {
    return { changes: {}, already: true };
  }

  const item: ShoppingItem = { id: newId, ...itemFields(data, name, entry), created_at: now };
  return { changes: { items: [item] }, already: false };
}

/**
 * Changes an item's name or amount (HW-65). It keeps its id and the time it was added,
 * so it keeps its place on the list. Only the item changes: renaming it points it at
 * the food with the new name, if there is one, and never renames a food in the Kitchen.
 */
export function changeItem(data: HouseholdData, itemId: string, entry: NewItem): Added {
  const item = data.items.find((row) => row.id === itemId);
  const name = cleanName(entry.name);
  if (!item || name === '') {
    return { changes: {}, already: false };
  }
  if (listedItem(data, name, itemId)) {
    return { changes: {}, already: true };
  }
  return { changes: { items: [{ ...item, ...itemFields(data, name, entry) }] }, already: false };
}

/**
 * Puts a food from the kitchen on the list: one that is used up, with the last amount
 * bought, or a staple that is out.
 */
export function addFoodToList(
  data: HouseholdData,
  ingredientId: string,
  newId: string,
  now: string,
): Added {
  const ingredient = data.ingredients.find((row) => row.id === ingredientId);
  if (!ingredient) {
    return { changes: {}, already: false };
  }
  const { usual_amount: amount, usual_unit: unit, usual_label: label } = ingredient;
  const usual = amount && unit ? { quantity: fromBase(amount, unit), unit, label } : {};
  return addItem(data, { name: ingredient.name, ...usual }, newId, now);
}

/** Takes an item off the list without buying it. */
export function removeItem(itemId: string): Changes {
  return { removeItems: [itemId] };
}

/** What the toast says after the food's name (HW-18): a staple gets no purchase. */
const BOUGHT_TOAST = { food: 'moved to Kitchen', staple: 'back to Have' } as const;

type Bought = Pick<Batch, 'amount' | 'unit' | 'label' | 'is_estimate'>;

/**
 * How much was bought. The item's own amount comes first. Without one it is the
 * usual purchase of that food, and for a food nobody knows yet it is one piece.
 * The last two are guesses, and shown as such.
 */
function boughtAmount(item: ShoppingItem, known: Ingredient | undefined): Bought {
  if (item.amount !== null && item.unit !== null) {
    return { amount: item.amount, unit: item.unit, label: item.label, is_estimate: false };
  }
  if (known?.usual_amount && known.usual_unit) {
    return {
      amount: known.usual_amount,
      unit: known.usual_unit,
      label: known.usual_label,
      is_estimate: true,
    };
  }
  return { amount: 1, unit: 'count', label: null, is_estimate: true };
}

/**
 * Checks an item off: it leaves the list and arrives in the kitchen as a new
 * purchase with an estimated date. A staple only goes back to "have".
 *
 * Returns what the toast says happened, or null when the item is already gone.
 */
export function buyItem(
  data: HouseholdData,
  itemId: string,
  newIds: { ingredient: string; batch: string },
  today: Day,
): { toast: string; changes: Changes } | null {
  const item = data.items.find((row) => row.id === itemId);
  if (!item) {
    return null;
  }

  const known =
    data.ingredients.find((row) => row.id === item.ingredient_id) ??
    findIngredient(data, item.name);

  if (known?.tracking === 'level') {
    return {
      toast: `${item.name} ${BOUGHT_TOAST.staple}`,
      changes: { ingredients: [{ ...known, status: 'have' }], batches: [], removeItems: [item.id] },
    };
  }

  const bought = boughtAmount(item, known);
  const food = known ?? newIngredient(newIds.ingredient, item.name, unitOf(bought.unit).kind);
  // Only an amount the person gave is remembered as the usual purchase. A guess is not.
  const ingredient: Ingredient = bought.is_estimate
    ? food
    : {
        ...food,
        tracking: unitOf(bought.unit).kind,
        usual_amount: bought.amount,
        usual_unit: bought.unit,
        usual_label: bought.label,
      };

  const storage = ingredient.usual_storage ?? DEFAULT_STORAGE;
  const batch: Batch = {
    id: newIds.batch,
    ingredient_id: ingredient.id,
    ...bought,
    storage,
    spot: null,
    use_by: estimateUseBy(storage, today),
    date_source: 'estimated',
    price_cents: null,
  };

  return {
    toast: `${item.name} ${BOUGHT_TOAST.food}`,
    changes: { ingredients: [ingredient], batches: [batch], removeItems: [item.id] },
  };
}

/** One row of the shopping list, as text ready to show. */
export type ShoppingRow = {
  id: string;
  name: string;
  /** "1 lb" or "2 blocks", when the person gave an amount. */
  amount: string | null;
  /** A staple shows "Staple" where a food shows its amount. */
  staple: boolean;
};

/** The list in the order things were added. */
export function shoppingRows(data: HouseholdData): ShoppingRow[] {
  return [...data.items]
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
    .map((item) => {
      // An item listed before its food was known points at no food, so the name is tried too.
      const food =
        data.ingredients.find((row) => row.id === item.ingredient_id) ??
        findIngredient(data, item.name);
      return {
        id: item.id,
        name: item.name,
        amount:
          item.amount !== null && item.unit !== null
            ? formatAmount({
                amount: item.amount,
                unit: item.unit,
                label: item.label,
                is_estimate: false,
              })
            : null,
        staple: food?.tracking === 'level',
      };
    });
}
