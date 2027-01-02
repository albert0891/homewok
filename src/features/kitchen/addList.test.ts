import { applyChanges } from '@/data/changes';
import type { HouseholdData } from '@/data/rows';
import { batch, household, id, ingredient, staple } from '@/data/testRows';
import { toBase } from '@/data/units';

import { addListFrom, draftFrom, listRow } from './addList';
import { kitchenSections } from './kitchenList';
import type { ReadFood } from './readList';
import { type Draft, EMPTY_DRAFT, sheetFor } from './sheetDraft';

// Thursday, November 12, 2026.
const today = '2026-11-12';

const groundPork = ingredient({
  id: id(1),
  name: 'Ground pork',
  tracking: 'weight',
  usual_amount: toBase(1, 'lb'),
  usual_unit: 'lb',
  usual_storage: 'freezer',
  usual_spot: 'Drawer 2',
});
const tofu = ingredient({
  id: id(2),
  name: 'Firm tofu',
  tracking: 'count',
  usual_amount: 2,
  usual_unit: 'count',
  usual_label: 'block',
  usual_storage: 'fridge',
});
const soySauce = staple({ id: id(3), name: 'Soy sauce', status: 'low', usual_storage: 'pantry' });
const kitchen = household({
  ingredients: [groundPork, tofu, soySauce],
  batches: [batch({ id: id(101), ingredient_id: tofu.id })],
});

/** One food as the AI server sends it: "pork ribs 3 lb", a food nobody knows yet. */
function read(fields: Partial<ReadFood> = {}): ReadFood {
  return {
    name: 'Pork ribs',
    known_food: null,
    amount: 3,
    unit: 'lb',
    label: null,
    label_is_guess: false,
    amount_is_guess: false,
    is_staple: false,
    storage: 'fridge',
    storage_is_guess: true,
    use_by: null,
    ...fields,
  };
}

/** What the row on the list says. */
function row(fields: Partial<ReadFood>, change: Partial<Draft> = {}, data = kitchen) {
  return listRow(sheetFor(data, { ...draftFrom(data, read(fields)), ...change }, today), today);
}

/** New ids in order, so a test can tell the rows apart. */
function ids(): () => string {
  let last = 900;
  return () => id(++last);
}

describe('the word of a counted food', () => {
  const typedCount = { unit: 'count', amount: 3 } as const;
  const guessed = { label: 'package', label_is_guess: true };
  const eggs = ingredient({ id: id(4), name: 'Eggs', tracking: 'count', usual_label: null });
  const withEggs = { ...kitchen, ingredients: [...kitchen.ingredients, eggs] };

  it('is the known food’s own when only a number was typed', () => {
    expect(row({ ...typedCount, known_food: 'Firm tofu' }).value).toBe('3 blocks');
    expect(row({ ...typedCount, ...guessed, known_food: 'Firm tofu' }).value).toBe('3 blocks');
  });

  it('is the one that was typed, even when the food has another', () => {
    const packages = { ...typedCount, label: 'package', known_food: 'Firm tofu' };

    expect(row(packages).value).toBe('3 packages');
  });

  it('is never a guess for a known food that is counted without one', () => {
    const typed = { ...typedCount, ...guessed, known_food: 'Eggs' };

    expect(row(typed, {}, withEggs).value).toBe('3');
  });

  it('is never a guess next to a number that was typed', () => {
    expect(row({ ...typedCount, ...guessed, name: 'Silken tofu' }).value).toBe('3');
  });

  it('may be a guess for a new food whose whole amount is one', () => {
    const typed = { ...typedCount, ...guessed, name: 'Silken tofu', amount_is_guess: true };

    expect(row(typed).value).toBe('~3 packages');
  });
});

describe('a row on the list', () => {
  it('shows a new food with where it goes and a guessed date', () => {
    expect(row({})).toEqual({
      name: 'Pork ribs',
      line: 'Fridge, use by about Nov 19',
      value: '3 lb',
    });
  });

  it('shows a known food by its own name, in its usual place', () => {
    const typed = { name: '豬絞肉', known_food: 'Ground pork', amount: 1 };

    expect(row(typed)).toEqual({
      name: 'Ground pork',
      line: 'Freezer, Drawer 2, use by about Feb 10',
      value: '1 lb',
    });
  });

  it('shows a date the text named without "about"', () => {
    expect(row({ use_by: '2026-11-20' }).line).toBe('Fridge, use by Fri, Nov 20');
  });

  it('puts a food where the text says, without the spot of its usual place', () => {
    const fridge = { known_food: 'Ground pork', storage: 'fridge', storage_is_guess: false } as const;
    expect(row(fridge).line).toBe('Fridge, use by about Nov 19');

    const usual = { ...fridge, storage: 'freezer' } as const;
    expect(row(usual).line).toBe('Freezer, Drawer 2, use by about Feb 10');
  });

  it('shows a counted food with its word, or as a plain number', () => {
    const count = { amount: 2, unit: 'count' } as const;

    expect(row({ ...count, name: 'Silken tofu', label: 'block' }).value).toBe('2 blocks');
    expect(row({ ...count, name: 'Avocados' }).value).toBe('2');
    // A known food's own word, when only a number was typed.
    expect(row({ ...count, known_food: 'Firm tofu' }).value).toBe('2 blocks');
  });

  it("shows amounts in the app's own units", () => {
    expect(row({ amount: 500, unit: 'g' }).value).toBe('17.6 oz');
    expect(row({ amount: 1, unit: 'qt' }).value).toBe('¼ gal');
  });

  it('keeps an amount typed in another kind of unit than the food is counted in', () => {
    expect(row({ known_food: 'Firm tofu', amount: 1, unit: 'lb' }).value).toBe('1 lb');
  });

  it('marks a guess: the last amount of a known food, else the one the AI guessed', () => {
    const guess = { amount: 3, unit: 'lb', amount_is_guess: true } as const;

    expect(row({ ...guess, known_food: 'Ground pork' }).value).toBe('~1 lb');
    expect(row({ ...guess, known_food: 'Firm tofu' }).value).toBe('~2 blocks');
    expect(row({ ...guess, name: 'Lotus root' }).value).toBe('~3 lb');

    // Bought once, as a guess, so there is no last amount.
    const bokChoy = ingredient({ id: id(4), name: 'Bok choy', tracking: 'weight' });
    expect(
      row({ ...guess, known_food: 'Bok choy' }, {}, household({ ingredients: [bokChoy] })).value,
    ).toBe('~3 lb');
  });

  it('shows a staple with what adding it will do', () => {
    const typed = { known_food: 'Soy sauce', amount_is_guess: true, is_staple: true };

    expect(row(typed)).toEqual({ name: 'Soy sauce', line: 'Back to Have', value: null });
    expect(row(typed, { level: 'low' }).line).toBe('Set to Low');
    expect(row({ name: 'Fish sauce', is_staple: true })).toEqual({
      name: 'Fish sauce',
      line: 'New staple',
      value: null,
    });
  });

  it('goes by how the household keeps track of a food, whatever the AI says', () => {
    expect(row({ known_food: 'Soy sauce', is_staple: false }).line).toBe('Back to Have');
    expect(row({ known_food: 'Firm tofu', is_staple: true, unit: 'count' }).value).toBe('3 blocks');
  });
});

describe('addListFrom', () => {
  /** The Kitchen after the foods were added, as its list shows it. */
  function added(foods: Partial<ReadFood>[], data: HouseholdData = kitchen) {
    const drafts = foods.map((food) => draftFrom(data, read(food)));
    const after = applyChanges(data, addListFrom(data, drafts, today, ids()));
    const amounts = Object.fromEntries(
      kitchenSections(after, today)
        .flatMap((section) => section.data)
        .map((food) => [food.name, food.amount ?? food.level]),
    );
    return { after, amounts };
  }

  it('adds every row in one action', () => {
    const { after, amounts } = added([
      { known_food: 'Ground pork', amount: 2 },
      { name: 'Eggs', amount: 10, unit: 'count' },
      { known_food: 'Soy sauce' },
      { name: 'Fish sauce', is_staple: true },
    ]);

    expect(amounts).toEqual({
      'Ground pork': '2 lb',
      Eggs: '10',
      'Firm tofu': '2 blocks',
      'Soy sauce': 'Have',
      'Fish sauce': 'Have',
    });
    expect(after.ingredients.find((food) => food.id === soySauce.id)).toEqual({
      ...soySauce,
      status: 'have',
    });
  });

  it('adds one more purchase to a food the household knows, never a second food', () => {
    const { after } = added([{ known_food: 'Firm tofu', amount: 3, unit: 'count', label: 'block' }]);

    expect(after.ingredients).toHaveLength(kitchen.ingredients.length);
    expect(after.batches.map((row) => row.amount)).toEqual([2, 3]);
  });

  it('shows two kinds of unit side by side, and still counts the food its own way', () => {
    const { after, amounts } = added([{ known_food: 'Firm tofu', amount: 1, unit: 'lb' }]);

    expect(amounts['Firm tofu']).toBe('2 blocks + 1 lb');
    expect(after.ingredients.find((food) => food.id === tofu.id)).toEqual(tofu);
  });

  it('does not remember a guess as the usual amount', () => {
    const { after } = added([
      { name: 'Lotus root', amount: 1, amount_is_guess: true },
      { known_food: 'Firm tofu', amount_is_guess: true },
    ]);

    expect(after.ingredients.find((food) => food.name === 'Lotus root')?.usual_amount).toBeNull();
    expect(after.batches.slice(1).map((row) => row.is_estimate)).toEqual([true, true]);
  });

  it('puts a new food that is on the list twice in one food, with two purchases', () => {
    const { after } = added([
      { name: 'Oat milk', amount: 1, unit: 'gal' },
      { name: 'oat milk', amount: 2, unit: 'cup' },
    ]);

    const oatMilk = after.ingredients.filter((food) => food.name === 'Oat milk');
    expect(oatMilk).toHaveLength(1);
    expect(after.batches.filter((row) => row.ingredient_id === oatMilk[0].id)).toHaveLength(2);
  });

  it('saves each row as the list showed it, whatever the rows before it did', () => {
    // The second row said "~1 lb, Freezer, Drawer 2", the last purchase before this list.
    const { after } = added([
      { known_food: 'Ground pork', amount: 5, storage: 'fridge', storage_is_guess: false },
      { known_food: 'Ground pork', amount_is_guess: true },
    ]);

    expect(after.batches.slice(1)).toEqual([
      expect.objectContaining({ amount: toBase(5, 'lb'), storage: 'fridge', spot: null }),
      expect.objectContaining({ amount: toBase(1, 'lb'), storage: 'freezer', spot: 'Drawer 2' }),
    ]);
  });

  it('lets the first row decide, when one new name is a staple and a counted food', () => {
    const fishSauce = { name: 'Fish sauce', unit: 'count', label: 'bottle', amount: 1 } as const;
    const asStaple = { ...fishSauce, is_staple: true };

    expect(added([asStaple, fishSauce]).amounts['Fish sauce']).toBe('Have');
    expect(added([fishSauce, asStaple]).amounts['Fish sauce']).toBe('1 bottle');
  });

  it('adds a food typed by hand with the others', () => {
    const byHand: Draft = { ...EMPTY_DRAFT, name: 'firm tofu' };
    const changes = addListFrom(kitchen, [draftFrom(kitchen, read()), byHand], today, ids());

    expect(changes.batches).toEqual([
      expect.objectContaining({ amount: toBase(3, 'lb') }),
      expect.objectContaining({ ingredient_id: tofu.id, amount: 2, label: 'block' }),
    ]);
  });
});
