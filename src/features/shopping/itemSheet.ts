/**
 * The Add to list and Edit item sheets' rules (HW-19, HW-65,
 * design/components/ShoppingRow.md): what they show for what the person has typed and
 * tapped so far, and what Save does.
 *
 * An amount is optional on the list. A new food starts with none, and Add amount
 * shows the edit sheet's kind and amount rows. A food the household knows fills in
 * its last amount. No amount takes it away again, and it stays away, whatever name
 * is typed after, until Add amount is tapped. A staple never has an amount.
 */
import type { Changes } from '@/data/changes';
import type { HouseholdData, Ingredient, ShoppingItem } from '@/data/rows';
import { fromBase, type Kind, type UnitId, unitOf, unitsOfKind } from '@/data/units';
import { type Amount, amountFor, NEW_FOOD_KIND } from '@/features/kitchen/sheetDraft';
import { cleanName, findIngredient } from '@/features/kitchen/stock';

import { addItem, changeItem, listedItem, type NewItem } from './shoppingList';

/** What the person has typed and tapped. */
export type ItemDraft = {
  name: string;
  /** A new food's kind, once the person has picked it. */
  kind: Kind | null;
  /** Kept with the unit it was set in, since the number means nothing without it. */
  amount: Amount | null;
  /**
   * True after Add amount, false after No amount. Null until either is tapped: then
   * a known food shows its last amount, and a new one none.
   */
  wantsAmount: boolean | null;
};

export const EMPTY_ITEM_DRAFT: ItemDraft = {
  name: '',
  kind: null,
  amount: null,
  wantsAmount: null,
};

/** The amount the sheet shows, with the units to choose from and a counted food's word. */
export type ItemAmount = Amount & { units: UnitId[]; label: string | null };

export type ItemSheet = {
  /** The name as it is saved, without extra spaces. */
  name: string;
  /** The food with the typed name, if the household knows it. */
  food: Ingredient | undefined;
  /** A known staple: the sheet says so and shows no amount. */
  staple: boolean;
  /** The kind to pick, for a new food with an amount. Null when there is nothing to pick. */
  kind: Kind | null;
  /** Null for no amount: the sheet then offers Add amount, unless it is a staple. */
  amount: ItemAmount | null;
};

/** Why Save did nothing. `already` names the item as it is listed. */
export type ItemProblem = { kind: 'name' } | { kind: 'already'; name: string };

/**
 * Edit item opens on exactly what the row says (chosen 2026-12-18): Scallions with no
 * amount shows Add amount, even when the household last bought 1 bunch, so saving
 * without a change changes nothing.
 */
export function itemDraftFor(item: ShoppingItem): ItemDraft {
  if (item.amount === null || item.unit === null) {
    return { name: item.name, kind: null, amount: null, wantsAmount: false };
  }
  return {
    name: item.name,
    kind: unitOf(item.unit).kind,
    amount: { quantity: fromBase(item.amount, item.unit), unit: item.unit },
    wantsAmount: true,
  };
}

/** What the sheet shows for the draft. Before the household has loaded, every name is new. */
export function itemSheetFor(data: HouseholdData | undefined, draft: ItemDraft): ItemSheet {
  const name = cleanName(draft.name);
  const food = data && name !== '' ? findIngredient(data, name) : undefined;

  if (food?.tracking === 'level') {
    return { name, food, staple: true, kind: null, amount: null };
  }

  const knowsAmount = Boolean(food?.usual_amount && food.usual_unit);
  if (!(draft.wantsAmount ?? knowsAmount)) {
    return { name, food, staple: false, kind: null, amount: null };
  }

  // A known food keeps its own kind, so only a new one is asked.
  const tracking = food?.tracking ?? draft.kind ?? NEW_FOOD_KIND;
  const units = unitsOfKind(tracking).map((unit) => unit.id);
  const { quantity, unit } = amountFor(food, units, draft.amount);
  return {
    name,
    food,
    staple: false,
    kind: food ? null : tracking,
    amount: {
      quantity,
      unit,
      units,
      // Only a counted food has a word, and a new one has none yet.
      label: unitOf(unit).kind === 'count' ? (food?.usual_label ?? null) : null,
    },
  };
}

/** A new food's kind, picked in the sheet. The amount starts again in the new kind. */
export function pickItemKind(draft: ItemDraft, kind: Kind): ItemDraft {
  return { ...draft, kind, amount: null };
}

/** What Save does: the item to add, or why nothing was added. */
export function itemFrom(
  data: HouseholdData,
  sheet: ItemSheet,
  newId: string,
  now: string,
): { changes: Changes } | { problem: ItemProblem } {
  if (sheet.name === '') {
    return { problem: { kind: 'name' } };
  }
  return saveResult(data, sheet, addItem(data, entryOf(sheet), newId, now));
}

/** What Save does in Edit item: the changed item, or why nothing was changed. */
export function editItemFrom(
  data: HouseholdData,
  sheet: ItemSheet,
  item: ShoppingItem,
): { changes: Changes } | { problem: ItemProblem } {
  if (sheet.name === '') {
    return { problem: { kind: 'name' } };
  }
  return saveResult(data, sheet, changeItem(data, item.id, entryOf(sheet)), item.id);
}

function entryOf({ name, amount }: ItemSheet): NewItem {
  return amount
    ? { name, quantity: amount.quantity, unit: amount.unit, label: amount.label }
    : { name };
}

/** A food already on the list is named as it is listed there. */
function saveResult(
  data: HouseholdData,
  sheet: ItemSheet,
  saved: { changes: Changes; already: boolean },
  exceptId?: string,
): { changes: Changes } | { problem: ItemProblem } {
  if (saved.already) {
    const listed = listedItem(data, sheet.name, exceptId);
    return { problem: { kind: 'already', name: listed?.name ?? sheet.name } };
  }
  return { changes: saved.changes };
}
