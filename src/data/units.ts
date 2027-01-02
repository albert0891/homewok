/**
 * The units the app knows, as one list of data.
 *
 * The database keeps every amount in a base unit: grams for weight, ml for volume,
 * and a plain number for counted foods. A unit here only says how an amount is typed
 * and shown, so adding one (grams, say) is a new line in this list. The database
 * refuses a unit it does not know, so a new one also needs a small migration that
 * adds it to the unit checks. units.test.ts fails until the two lists agree.
 */

/** What an amount measures. Code never needs to know more about a food than this. */
export type Kind = 'weight' | 'volume' | 'count';

type UnitShape = {
  /** Saved with each purchase, so it must never change. */
  id: string;
  kind: Kind;
  /** How many grams, ml, or pieces one of this unit is. */
  size: number;
  /** The word after the number. Counted foods use their own word, such as "block". */
  word: string;
  /** The word for more than one, when it differs: "2 cups". */
  plural?: string;
  /** What the unit control in the edit sheet calls it. */
  name: string;
  /** How much one tap on the stepper adds or takes away. */
  step: number;
  /** One-tap amounts offered under the stepper. */
  chips: readonly number[];
};

/** Largest first within each kind, which is the order the unit control offers them. */
export const UNITS = [
  { id: 'lb', kind: 'weight', size: 453.59237, word: 'lb', name: 'lb', step: 0.5, chips: [0.5, 1, 2] },
  { id: 'oz', kind: 'weight', size: 28.349523125, word: 'oz', name: 'oz', step: 2, chips: [4, 8, 12] },
  { id: 'gal', kind: 'volume', size: 3785.411784, word: 'gal', name: 'gal', step: 0.5, chips: [0.5, 1, 2] },
  { id: 'cup', kind: 'volume', size: 236.5882365, word: 'cup', plural: 'cups', name: 'cup', step: 0.5, chips: [0.5, 1, 2] },
  { id: 'fl oz', kind: 'volume', size: 29.5735295625, word: 'fl oz', name: 'fl oz', step: 4, chips: [8, 16, 32] },
  { id: 'count', kind: 'count', size: 1, word: '', name: 'count', step: 1, chips: [0.5, 1, 2] },
] as const satisfies readonly UnitShape[];

export type UnitId = (typeof UNITS)[number]['id'];

export type Unit = UnitShape & { id: UnitId };

const BY_ID = new Map<string, Unit>(UNITS.map((unit) => [unit.id, unit]));

export function unitOf(id: UnitId): Unit {
  const unit = BY_ID.get(id);
  if (!unit) {
    // The types rule this out. If it happens anyway, fail loudly, not with a wrong amount.
    throw new Error(`Unknown unit: ${id}`);
  }
  return unit;
}

/** The units offered for one kind of food, in the order of the list above. */
export function unitsOfKind(kind: Kind): Unit[] {
  return UNITS.filter((unit) => unit.kind === kind);
}

/** From what a person types (1.5 lb) to what the database keeps (680.4 grams). */
export function toBase(quantity: number, unitId: UnitId): number {
  return quantity * unitOf(unitId).size;
}

/** From what the database keeps back to a number in the given unit. */
export function fromBase(amount: number, unitId: UnitId): number {
  return amount / unitOf(unitId).size;
}

/**
 * Units people type that the app does not show. Each always turns into the same one of
 * the app's own, whatever the amount (the user, 2027-01-02). `size` is in grams or ml.
 */
const OTHER_UNITS = [
  { id: 'g', size: 1, shownIn: 'oz' },
  { id: 'kg', size: 1000, shownIn: 'lb' },
  { id: 'ml', size: 1, shownIn: 'fl oz' },
  { id: 'l', size: 1000, shownIn: 'gal' },
  { id: 'qt', size: 946.352946, shownIn: 'gal' },
  { id: 'pt', size: 473.176473, shownIn: 'cup' },
] as const satisfies readonly { id: string; size: number; shownIn: UnitId }[];

/** Every unit the AI server may send: the one that was typed, never converted. */
export type TypedUnitId = UnitId | (typeof OTHER_UNITS)[number]['id'];

export const TYPED_UNIT_IDS: readonly TypedUnitId[] = [
  ...UNITS.map((unit) => unit.id),
  ...OTHER_UNITS.map((unit) => unit.id),
];

/** An amount as it was typed, in a unit the app shows: 500 g is 17.6 oz. */
export function inAppUnit(
  quantity: number,
  typed: TypedUnitId,
): { quantity: number; unit: UnitId } {
  const other = OTHER_UNITS.find((unit) => unit.id === typed);
  return other
    ? { quantity: fromBase(quantity * other.size, other.shownIn), unit: other.shownIn }
    : { quantity, unit: typed as UnitId };
}
