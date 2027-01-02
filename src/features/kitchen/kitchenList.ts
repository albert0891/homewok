/**
 * Turns the household's rows into what the Kitchen screen lists: one section per
 * storage place and one for staples, with one row per food.
 */
import type { Batch, HouseholdData, Ingredient, StapleStatus } from '@/data/rows';
import { type StorageId, STORAGES, storageOf } from '@/data/storages';
import { formatTotal } from '@/rules/amounts';
import { dateNote, type Day, soonestFirst } from '@/rules/dates';

/** One row of the list, as text ready to show. */
export type KitchenRow = {
  key: string;
  ingredientId: string;
  name: string;
  /** The quiet line under the name: the spot, how many purchases, and the date. */
  meta: string | null;
  /** The use-soon pill: "Today", "Tomorrow", "2 days". */
  pill: string | null;
  /** "Past date, check first". */
  warning: string | null;
  /** A staple that is running low or out: "Low" or "Out", drawn as a pill (HW-17). */
  level: string | null;
  /** On the right: "1½ lb", "~2 blocks", or a staple's quiet "Have". None beside a level. */
  amount: string | null;
  /** The purchases a tap opens, soonest first. A staple has none. */
  batchIds: string[];
};

/** A section in the shape React Native's SectionList takes. */
export type KitchenSection = {
  id: StorageId | 'staples';
  title: string;
  data: KitchenRow[];
};

/** A staple's Have, Low, and Out, as its row and its sheet say them. */
export const STATUS_LABELS: Record<StapleStatus, string> = {
  have: 'Have',
  low: 'Low',
  out: 'Out',
};

/** "2 purchases" and "Use by Fri, Nov 20" become "2 purchases, use by Fri, Nov 20". */
export function joinMeta(parts: (string | null)[]): string | null {
  const [first, ...rest] = parts.filter((part) => part !== null);
  if (first === undefined) {
    return null;
  }
  return [first, ...rest.map((part) => part.charAt(0).toLowerCase() + part.slice(1))].join(', ');
}

/** Where a purchase is kept: "Fridge", or "Freezer, Drawer 2" with a spot. */
export function placeText(storage: string, spot: string | null): string {
  return spot === null ? storage : `${storage}, ${spot}`;
}

/** One food in one storage place: the total of its purchases there, and the soonest date. */
function foodRow(ingredient: Ingredient, batches: Batch[], storage: StorageId, today: Day): KitchenRow {
  const soonest = batches[0];
  const note = dateNote(soonest.use_by, soonest.date_source, today);
  // A spot is shown when every purchase here has the same one; the list shows each.
  const spot = batches.every((batch) => batch.spot === soonest.spot) ? soonest.spot : null;

  return {
    key: `${ingredient.id}:${storage}`,
    ingredientId: ingredient.id,
    name: ingredient.name,
    meta: joinMeta([
      spot,
      batches.length > 1 ? `${batches.length} purchases` : null,
      note.type === 'later' ? note.text : null,
    ]),
    pill: note.type === 'soon' ? note.text : null,
    warning: note.type === 'past' ? note.text : null,
    level: null,
    amount: formatTotal(batches),
    batchIds: batches.map((batch) => batch.id),
  };
}

/** The foods kept in one storage place. The one that needs using first is at the top. */
function foodRows(data: HouseholdData, storage: StorageId, today: Day): KitchenRow[] {
  return data.ingredients
    .map((ingredient) => ({
      ingredient,
      batches: soonestFirst(
        data.batches.filter(
          (batch) => batch.ingredient_id === ingredient.id && batch.storage === storage,
        ),
      ),
    }))
    .filter((food) => food.batches.length > 0)
    .sort(
      (a, b) =>
        a.batches[0].use_by.localeCompare(b.batches[0].use_by) ||
        a.ingredient.name.localeCompare(b.ingredient.name),
    )
    .map((food) => foodRow(food.ingredient, food.batches, storage, today));
}

/** The levels that stand out as a pill. Have is the usual case, so it stays quiet. */
const PILL_LEVELS: readonly StapleStatus[] = ['low', 'out'];

/**
 * Staples by name. They show Have, Low, or Out, and never a date. A staple's place is
 * only its second line: it stays under Staples wherever it is kept.
 */
function stapleRows(data: HouseholdData): KitchenRow[] {
  return data.ingredients
    .filter((ingredient) => ingredient.tracking === 'level')
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((ingredient) => {
      const status = ingredient.status ?? 'have';
      const stands = PILL_LEVELS.includes(status);
      return {
        key: ingredient.id,
        ingredientId: ingredient.id,
        name: ingredient.name,
        meta: ingredient.usual_storage && storageOf(ingredient.usual_storage).label,
        pill: null,
        warning: null,
        level: stands ? STATUS_LABELS[status] : null,
        amount: stands ? null : STATUS_LABELS[status],
        batchIds: [],
      };
    });
}

/**
 * The Kitchen list: Fridge, Freezer, Pantry, then Staples. A section with nothing in
 * it is left out, so an empty kitchen gives an empty list.
 */
export function kitchenSections(data: HouseholdData, today: Day): KitchenSection[] {
  const places: KitchenSection[] = STORAGES.map((storage) => ({
    id: storage.id,
    title: storage.label,
    data: foodRows(data, storage.id, today),
  }));
  const staples: KitchenSection = { id: 'staples', title: 'Staples', data: stapleRows(data) };

  return [...places, staples].filter((section) => section.data.length > 0);
}

/**
 * What VoiceOver reads for a row, in the order the row shows it. A pill alone, such
 * as "2 days", would not say what it means, so it gets "use soon" in front.
 */
export function rowLabel(row: KitchenRow): string {
  return [
    row.name,
    row.meta,
    row.pill && `use soon: ${row.pill}`,
    row.warning,
    row.level,
    row.amount,
  ]
    .filter((part) => part !== null)
    .join(', ');
}
