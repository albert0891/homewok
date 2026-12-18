/**
 * The edit sheet's rules: what it shows for what the person has typed and tapped so
 * far, and what Save does. The same sheet adds a purchase (HW-12), changes one
 * opened from its Kitchen row (HW-13), and changes a staple opened from its row (HW-17).
 *
 * A new food is asked how it is kept track of: Weight, Volume, Count, or Staple
 * (HW-64, HW-66). A staple has a level and an optional place instead of an amount, a
 * date, and a price.
 *
 * Nothing here knows any food. A food the household knows brings its usual purchase,
 * the last one added. The units and their one-tap amounts come from units.ts, and
 * the date estimates from storages.ts.
 */
import { applyChanges, type Changes } from '@/data/changes';
import type { Batch, HouseholdData, Ingredient, StapleStatus } from '@/data/rows';
import { DEFAULT_STORAGE, type StorageId } from '@/data/storages';
import { fromBase, type Kind, type UnitId, unitOf, unitsOfKind } from '@/data/units';
import { listedItem } from '@/features/shopping/shoppingList';

import { nudge } from './amounts';
import { type Day, estimateUseBy } from './dates';
import {
  addPurchase,
  cleanName,
  cleanSpot,
  editBatch,
  findIngredient,
  type Purchase,
  renameFood,
  addStaple,
  sameName,
} from './stock';

/** An amount as the person sees it: 1.5 with 'lb'. */
export type Amount = { quantity: number; unit: UnitId };

/** How a food is kept track of: by weight, volume, or count, or as a staple ('level'). */
export type Tracking = Ingredient['tracking'];

/** How a new food is kept track of until the person picks another kind (HW-67). */
export const NEW_FOOD_KIND: Kind = 'weight';

/** A new staple is assumed to be on hand. */
const NEW_STAPLE_LEVEL: StapleStatus = 'have';

/** A staple's place that the person cleared, by tapping the picked one again. */
export const NO_PLACE = 'none';

/** The highest price the field takes, in cents: $99,999.99. */
const MAX_PRICE_CENTS = 9_999_999;

/** Dollars, with up to two digits of cents: "4", "4.99", ".5". */
const PRICE_PATTERN = /^(\d+\.?\d{0,2}|\.\d{1,2})$/;

/**
 * What the person has typed and tapped. An amount, a level, a storage, or a date that
 * is still null was not touched, so it follows the food: the purchase being changed,
 * the food's usual purchase, or the defaults for a new one.
 */
export type Draft = {
  name: string;
  /** How a new food is kept track of, once the person has picked it. */
  kind: Tracking | null;
  /** Kept with the unit it was set in, since the number means nothing without it. */
  amount: Amount | null;
  /** A staple's Have, Low, or Out. */
  level: StapleStatus | null;
  /** NO_PLACE only for a staple whose place was cleared. A food always has a storage. */
  storage: StorageId | typeof NO_PLACE | null;
  /** A date picked with a chip or the calendar. */
  date: Day | null;
  /** The price as typed, without the "$". Empty means no price. */
  price: string;
  /** The spot as typed or tapped. Empty means none; null means it was not touched. */
  spot: string | null;
};

export const EMPTY_DRAFT: Draft = {
  name: '',
  kind: null,
  amount: null,
  level: null,
  storage: null,
  date: null,
  price: '',
  spot: null,
};

/** What every sheet shows, a food's or a staple's. */
type SheetBase = {
  /** The name as it is saved, without extra spaces. */
  name: string;
  /**
   * The food. When adding, it is the food with the typed name, if the household knows
   * it. When changing a purchase, it is always the purchase's own food, whatever the
   * name field says, since that field renames it.
   */
  food: Ingredient | undefined;
  /**
   * How a new food is kept track of: the choice the sheet shows. Null for a food the
   * household knows, which keeps its own kind, so the sheet shows no choice.
   */
  kind: Tracking | null;
};

/** What the sheet shows for a food with an amount, and what Save keeps. */
export type FoodSheet = SheetBase &
  Amount & {
    tracking: Kind;
    /** The units to choose from. With only one, as for a counted food, there is no unit control. */
    units: UnitId[];
    /** A counted food's own word, such as "block". */
    label: string | null;
    storage: StorageId;
    useBy: Day;
    /** 'estimated' while the date is the app's guess. */
    dateSource: Batch['date_source'];
    /** The price in cents, none, or a field the app cannot read. */
    priceCents: number | null | 'unreadable';
    /** The spot as it is saved, in a chip's spelling when it matches one, or none. */
    spot: string | null;
    /** The spots already used in this storage, offered as chips. */
    spots: string[];
  };

/** What the sheet shows for a staple: its level, and where it is kept if anywhere. */
export type StapleSheet = SheetBase & {
  tracking: 'level';
  level: StapleStatus;
  storage: StorageId | null;
};

export type Sheet = FoodSheet | StapleSheet;

/** Why Save did nothing. `taken` names the food that already has the name. */
export type Problem = { kind: 'name' } | { kind: 'price' } | { kind: 'taken'; name: string };

export type Saved = { changes: Changes } | { problem: Problem };

/** Reads the price field as cents. A field it cannot read is never saved as a made-up price. */
export function parsePrice(text: string): number | null | 'unreadable' {
  // Some keyboards type a comma for the decimal point, and a "$" may be pasted in.
  const cleaned = text
    .trim()
    .replace(/^\$\s*/, '')
    .replace(',', '.');
  if (cleaned === '') {
    return null;
  }
  if (!PRICE_PATTERN.test(cleaned)) {
    return 'unreadable';
  }
  const cents = Math.round(Number(cleaned) * 100);
  return cents > MAX_PRICE_CENTS ? 'unreadable' : cents;
}

/** A price in cents as the field shows it: 499 is "4.99". */
function priceText(cents: number | null): string {
  return cents === null ? '' : (cents / 100).toFixed(2);
}

/** The draft a purchase opens with: everything as it is now. */
export function draftFor(food: Ingredient, batch: Batch): Draft {
  return {
    name: food.name,
    kind: null,
    amount: { quantity: fromBase(batch.amount, batch.unit), unit: batch.unit },
    level: null,
    storage: batch.storage,
    date: null,
    price: priceText(batch.price_cents),
    spot: batch.spot ?? '',
  };
}

/**
 * The spots used in a storage, offered as chips so the spelling stays the same: those
 * of the purchases there now, and each food's last one when the food is usually kept
 * there, so a spot is still offered once its food is used up. A to Z, since purchases
 * keep no time they were added, and each once, whatever its capitals.
 */
export function spotsIn(data: HouseholdData | undefined, storage: StorageId): string[] {
  const used = [
    ...(data?.batches ?? [])
      .filter((batch) => batch.storage === storage)
      .map((batch) => batch.spot),
    ...(data?.ingredients ?? [])
      .filter((food) => food.tracking !== 'level' && food.usual_storage === storage)
      .map((food) => food.usual_spot),
  ];
  const spots: string[] = [];
  for (const spot of used) {
    if (spot !== null && !spots.some((other) => sameName(other, spot))) {
      spots.push(spot);
    }
  }
  return spots.sort((a, b) => a.localeCompare(b));
}

/**
 * The spot to save: none when empty, else the chip it matches, so "drawer 2" is saved
 * as the "Drawer 2" already in use, else as typed.
 */
function spotFor(typed: string | null, spots: string[]): string | null {
  const spot = cleanSpot(typed);
  return spot === null ? null : (spots.find((other) => sameName(other, spot)) ?? spot);
}

/**
 * A food's storage, picked in the sheet. A spot not used in the new storage is
 * cleared, since "Drawer 2" in the freezer means nothing in the fridge.
 */
export function pickStorage(
  data: HouseholdData | undefined,
  draft: Draft,
  sheet: FoodSheet,
  storage: StorageId,
): Draft {
  const keep = sheet.spot === null || spotsIn(data, storage).includes(sheet.spot);
  return { ...draft, storage, spot: keep ? draft.spot : '' };
}

/** How the food is kept track of, or a new one as picked. */
function trackingFor(
  food: Ingredient | undefined,
  picked: Tracking | null,
): { tracking: Tracking; known: boolean } {
  if (food === undefined) {
    return { tracking: picked ?? NEW_FOOD_KIND, known: false };
  }
  return { tracking: food.tracking, known: true };
}

/**
 * A new food's kind, picked in the sheet. The amount starts again at 1 of the kind's
 * first unit, since a number means nothing in another kind's unit; the rest stays,
 * the storage too, so a place someone tapped is kept both ways.
 */
export function pickKind(draft: Draft, kind: Tracking): Draft {
  return { ...draft, kind, amount: null };
}

/**
 * The amount to show: the one the person set, as long as the food takes its unit; else
 * the food's usual purchase; else 1 of the first unit offered.
 */
export function amountFor(food: Ingredient | undefined, units: UnitId[], set: Amount | null): Amount {
  if (set && units.includes(set.unit)) {
    return set;
  }
  const usualUnit = food?.usual_unit;
  if (food?.usual_amount && usualUnit && units.includes(usualUnit)) {
    return { quantity: fromBase(food.usual_amount, usualUnit), unit: usualUnit };
  }
  return { quantity: 1, unit: units[0] };
}

/** The purchase's own food when changing one, else the food with the typed name. */
function foodFor(
  data: HouseholdData | undefined,
  name: string,
  editing: Batch | undefined,
): Ingredient | undefined {
  if (editing) {
    return data?.ingredients.find((ingredient) => ingredient.id === editing.ingredient_id);
  }
  return data && name !== '' ? findIngredient(data, name) : undefined;
}

/**
 * The date: one picked in the sheet; else the purchase's own, unless it was the app's
 * guess for another storage; else the app's guess for the storage. So a date someone
 * picked stays when the food moves, and a guess follows the storage, back and forth.
 */
function dateFor(
  draft: Draft,
  storage: StorageId,
  today: Day,
  editing: Batch | undefined,
): Pick<FoodSheet, 'useBy' | 'dateSource'> {
  if (draft.date !== null) {
    return { useBy: draft.date, dateSource: 'use_by' };
  }
  if (editing && (editing.date_source !== 'estimated' || editing.storage === storage)) {
    return { useBy: editing.use_by, dateSource: editing.date_source };
  }
  return { useBy: estimateUseBy(storage, today), dateSource: 'estimated' };
}

/**
 * What the sheet shows for the draft. `editing` is the purchase being changed, when
 * the sheet was opened from a Kitchen row. It works before the household has loaded
 * too: every name is new then.
 */
export function sheetFor(
  data: HouseholdData | undefined,
  draft: Draft,
  today: Day,
  editing?: Batch,
): Sheet {
  const name = cleanName(draft.name);
  const food = foodFor(data, name, editing);
  const { tracking, known } = trackingFor(food, draft.kind);
  // Only a new food is asked. Changing a purchase never turns it into another kind.
  const base = { name, food, kind: known || editing ? null : tracking };

  if (tracking === 'level') {
    return { ...base, ...stapleFields(draft, food) };
  }

  const units = unitsOfKind(tracking).map((unit) => unit.id);
  const { quantity, unit } = amountFor(food, units, draft.amount);
  const picked = draft.storage === NO_PLACE ? null : draft.storage;
  const storage = picked ?? food?.usual_storage ?? DEFAULT_STORAGE;
  // Only a counted food has a word, and a new one has none yet.
  const label = editing ? editing.label : (food?.usual_label ?? null);
  const spots = spotsIn(data, storage);
  // The purchase's own spot when changing one, else the food's last one.
  const startSpot = editing ? editing.spot : (food?.usual_spot ?? null);

  return {
    ...base,
    tracking,
    units,
    quantity,
    unit,
    label: unitOf(unit).kind === 'count' ? label : null,
    storage,
    ...dateFor(draft, storage, today, editing),
    priceCents: parsePrice(draft.price),
    spot: spotFor(draft.spot ?? startSpot, spots),
    spots,
  };
}

/** A staple's level and place: as picked, else as the staple has them, else Have and none. */
function stapleFields(
  draft: Draft,
  food: Ingredient | undefined,
): Pick<StapleSheet, 'tracking' | 'level' | 'storage'> {
  return {
    tracking: 'level',
    level: draft.level ?? food?.status ?? NEW_STAPLE_LEVEL,
    // A staple's place starts empty: a food's default Fridge is not carried over.
    storage: draft.storage === NO_PLACE ? null : (draft.storage ?? food?.usual_storage ?? null),
  };
}

/**
 * What the sheet shows for a staple opened from its Kitchen row, "Edit staple" (HW-17).
 * It is always that staple, whatever the name field says, since that field renames it.
 */
export function stapleSheetFor(
  data: HouseholdData | undefined,
  draft: Draft,
  staple: Ingredient,
): StapleSheet {
  return { name: cleanName(draft.name), food: staple, kind: null, ...stapleFields(draft, staple) };
}

/** One tap on the stepper. Less never makes the amount bigger, even from below one step. */
export function stepped({ quantity, unit }: Amount, direction: 1 | -1): number {
  const next = nudge(quantity, unitOf(unit).step, direction);
  return direction === 1 ? next : Math.min(next, quantity);
}

/** The purchase on the sheet, or what is missing before it can be saved. */
function purchaseFrom(sheet: FoodSheet): Purchase | Problem {
  if (sheet.name === '') {
    return { kind: 'name' };
  }
  if (sheet.priceCents === 'unreadable') {
    return { kind: 'price' };
  }
  return {
    name: sheet.name,
    quantity: sheet.quantity,
    unit: sheet.unit,
    label: sheet.label,
    storage: sheet.storage,
    use_by: sheet.useBy,
    date_source: sheet.dateSource,
    price_cents: sheet.priceCents,
    spot: sheet.spot,
  };
}

/**
 * What Save does when adding: a new purchase, of a new food or of the one with that
 * name. For a staple, it adds it, or saves the level and place of the one it names.
 */
export function addFrom(
  data: HouseholdData,
  sheet: Sheet,
  newIds: { ingredient: string; batch: string },
): Saved {
  if (sheet.tracking === 'level') {
    if (sheet.name === '') {
      return { problem: { kind: 'name' } };
    }
    const entry = { name: sheet.name, status: sheet.level, storage: sheet.storage };
    return { changes: addStaple(data, entry, newIds.ingredient) };
  }
  const purchase = purchaseFrom(sheet);
  if ('kind' in purchase) {
    return { problem: purchase };
  }
  return { changes: addPurchase(data, purchase, newIds) };
}

/** The problem to show for a rename that renameFood refused. */
function renameProblem(refused: { problem: 'empty' } | { problem: 'taken'; name: string }): Problem {
  return refused.problem === 'taken' ? { kind: 'taken', name: refused.name } : { kind: 'name' };
}

/**
 * What Save does in "Edit staple": the staple's name, level, and place, in one action.
 * A name another food has stops all three, so nothing changes.
 */
export function editStapleFrom(data: HouseholdData, sheet: StapleSheet, stapleId: string): Saved {
  const renamed = renameFood(data, stapleId, sheet.name);
  if ('problem' in renamed) {
    return { problem: renameProblem(renamed) };
  }
  const staple = data.ingredients.find((row) => row.id === stapleId);
  if (!staple) {
    return { changes: {} };
  }
  return {
    changes: {
      ...renamed.changes,
      ingredients: [{ ...staple, name: sheet.name, status: sheet.level, usual_storage: sheet.storage }],
    },
  };
}

/**
 * After a save, which food to offer to put on the shopping list, with the household as
 * it is after the save: a staple saved at Out, every time, from either sheet, unless it
 * is on the list already (HW-17). Null when there is nothing to ask.
 */
export function listOffer(
  data: HouseholdData,
  sheet: Sheet,
  changes: Changes,
): { data: HouseholdData; ingredientId: string } | null {
  if (sheet.tracking !== 'level' || sheet.level !== 'out') {
    return null;
  }
  const after = applyChanges(data, changes);
  const staple = findIngredient(after, sheet.name);
  if (!staple || listedItem(after, staple.name)) {
    return null;
  }
  return { data: after, ingredientId: staple.id };
}

/**
 * What Save does when changing a purchase: the purchase's new fields and the food's
 * name, in one action. A name another food has stops both, so nothing changes. The
 * food's usual purchase stays as it was: only adding a purchase sets it.
 */
export function editFrom(data: HouseholdData, sheet: Sheet, editing: Batch): Saved {
  if (sheet.tracking === 'level') {
    // A staple has no purchases, since adding one turns it into a food (addPurchase).
    throw new Error('A purchase was opened as a staple');
  }
  const purchase = purchaseFrom(sheet);
  if ('kind' in purchase) {
    return { problem: purchase };
  }
  const renamed = renameFood(data, editing.ingredient_id, purchase.name);
  if ('problem' in renamed) {
    // An empty name was caught above, so this is a name another food has.
    return { problem: renameProblem(renamed) };
  }
  return { changes: { ...renamed.changes, ...editBatch(data, editing.id, purchase) } };
}
