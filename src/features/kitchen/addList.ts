/**
 * The rules of the Add sheet's list (HW-29, design/components/AddSheet.md): what each
 * food the AI read becomes, what its row says, and what Add does with all of them.
 *
 * The AI only says what was typed. What the household already knows about a food wins
 * over anything the AI guessed: whether it is a staple, its usual amount, and its place.
 */
import { applyChanges, type Changes, changesBetween } from '@/data/changes';
import type { HouseholdData, Ingredient } from '@/data/rows';
import { storageOf } from '@/data/storages';
import { inAppUnit, toBase } from '@/data/units';
import { formatAmount } from '@/rules/amounts';
import { dateLine, type Day } from '@/rules/dates';
import { findIngredient } from '@/rules/stock';

import { joinMeta, placeText, STATUS_LABELS } from './kitchenList';
import type { ReadFood } from './readList';
import {
  addFrom,
  type Draft,
  type DraftAmount,
  EMPTY_DRAFT,
  type Sheet,
  sheetFor,
  type StapleSheet,
  startAmount,
} from './sheetDraft';

/**
 * The amount that was typed. Without one, a known food's last amount beats the AI's guess.
 *
 * A counted food's word is the one that was typed, or else the food's own: "firm tofu 3" is
 * 3 blocks. The AI's guess at a word only counts for a new food whose whole amount is a
 * guess, where "~" says so.
 */
function amountFrom(food: Ingredient | undefined, read: ReadFood): DraftAmount {
  if (read.amount_is_guess && food?.usual_amount) {
    return { ...startAmount(food), isEstimate: true };
  }
  const keepsLabel = !read.label_is_guess || (read.amount_is_guess && food === undefined);
  return {
    ...inAppUnit(read.amount, read.unit),
    // Null follows the food: its own word, or none when it has none.
    label: keepsLabel ? read.label : null,
    isEstimate: read.amount_is_guess,
  };
}

/** A food the AI read, as the draft its page starts from. */
export function draftFrom(data: HouseholdData, read: ReadFood): Draft {
  const food = findIngredient(data, read.known_food ?? read.name);
  // A known food has a place of its own, and a staple needs none. So the AI's guess at
  // one only counts for a new food with an amount.
  const hasOwnPlace = food !== undefined || read.is_staple;
  const storage = read.storage_is_guess && hasOwnPlace ? null : read.storage;

  return {
    ...EMPTY_DRAFT,
    name: food?.name ?? read.name,
    staple: read.is_staple,
    // Buying a staple means there is some again.
    level: 'have',
    amount: amountFrom(food, read),
    storage,
    // The food's last spot belongs to its usual place, and not to another one.
    spot: storage === null || storage === food?.usual_storage ? null : '',
    date: read.use_by,
  };
}

/** One row of the list, as text ready to show. */
export type ListRow = {
  name: string;
  /** Where it goes and its date, or what adding a staple does. */
  line: string | null;
  /** "1½ lb". Null for a staple, which has no amount. */
  value: string | null;
};

/** What adding a staple does to it. */
function stapleLine({ level, food }: StapleSheet): string {
  if (level !== 'have') {
    return `Set to ${STATUS_LABELS[level]}`;
  }
  return food ? `Back to ${STATUS_LABELS.have}` : 'New staple';
}

export function listRow(sheet: Sheet, today: Day): ListRow {
  const name = sheet.food?.name ?? sheet.name;
  if (sheet.tracking === 'level') {
    return { name, line: stapleLine(sheet), value: null };
  }
  return {
    name,
    line: joinMeta([
      placeText(storageOf(sheet.storage).label, sheet.spot),
      dateLine(sheet.useBy, sheet.dateSource, today),
    ]),
    value: formatAmount({
      amount: toBase(sheet.quantity, sheet.unit),
      unit: sheet.unit,
      label: sheet.label,
      is_estimate: sheet.isEstimate,
    }),
  };
}

/**
 * What Add does: every food on the list goes into the Kitchen as one action.
 *
 * Each goes in as its row showed it, worked out from the Kitchen as it is, but after the
 * rows before it, so a new food that is there twice becomes one food with two purchases.
 */
export function addListFrom(
  data: HouseholdData,
  drafts: Draft[],
  today: Day,
  newId: () => string,
): Changes {
  let kitchen = data;

  for (const draft of drafts) {
    const sheet = sheetFor(data, draft, today);
    const sameFood = findIngredient(kitchen, sheet.name);
    // A food is a staple or has amounts, never both. When two rows of one new food
    // disagree, the first decides, and the other has nothing to add.
    const disagrees =
      sameFood !== undefined && (sameFood.tracking === 'level') !== (sheet.tracking === 'level');
    if (disagrees) {
      continue;
    }
    const added = addFrom(kitchen, sheet, { ingredient: newId(), batch: newId() });
    if ('problem' in added) {
      // A food's page cannot be left with a problem, so the list holds none.
      throw new Error(`${sheet.name || 'A food'} on the list cannot be added.`);
    }
    kitchen = applyChanges(kitchen, added.changes);
  }
  return changesBetween(data, kitchen);
}
