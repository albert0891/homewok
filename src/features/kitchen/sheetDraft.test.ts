import { applyChanges } from '@/data/changes';
import type { Batch, HouseholdData } from '@/data/rows';
import { batch, household, id, ingredient, item, staple } from '@/data/testRows';
import { toBase } from '@/data/units';

import { kitchenSections } from './kitchenList';
import {
  addFrom,
  type Draft,
  draftFor,
  EMPTY_DRAFT,
  editFrom,
  parsePrice,
  pickKind,
  type Saved,
  sheetFor,
  stepped,
} from './sheetDraft';

// Thursday, November 12, 2026.
const today = '2026-11-12';

function draft(fields: Partial<Draft> = {}): Draft {
  return { ...EMPTY_DRAFT, ...fields };
}

const eggs = ingredient({
  id: id(1),
  name: 'Eggs',
  tracking: 'count',
  usual_amount: 12,
  usual_unit: 'count',
  usual_storage: 'fridge',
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
const milk = ingredient({
  id: id(3),
  name: 'Milk',
  tracking: 'volume',
  usual_amount: toBase(0.5, 'gal'),
  usual_unit: 'gal',
  usual_storage: 'fridge',
});
const groundPork = ingredient({
  id: id(4),
  name: 'Ground pork',
  tracking: 'weight',
  usual_amount: toBase(1, 'lb'),
  usual_unit: 'lb',
  usual_storage: 'freezer',
});
const kitchen = household({
  ingredients: [eggs, tofu, milk, groundPork, staple({ id: id(5), name: 'Soy sauce' })],
});

describe('sheetFor', () => {
  it('starts a new food at 1 lb in the fridge, with a week to use it', () => {
    expect(sheetFor(kitchen, draft({ name: ' Pork  belly ' }), today)).toEqual({
      name: 'Pork belly',
      food: undefined,
      kind: 'weight',
      units: ['lb', 'oz'],
      quantity: 1,
      unit: 'lb',
      label: null,
      storage: 'fridge',
      useBy: '2026-11-19',
      dateSource: 'estimated',
      priceCents: null,
    });
  });

  it("fills in a known food's usual purchase, whatever the capitals", () => {
    const sheet = sheetFor(kitchen, draft({ name: 'ground PORK' }), today);

    expect(sheet.food).toBe(groundPork);
    expect(sheet).toMatchObject({ units: ['lb', 'oz'], unit: 'lb', storage: 'freezer' });
    expect(sheet.quantity).toBeCloseTo(1, 10);
  });

  it('shows a counted food as a count, with no unit to choose', () => {
    expect(sheetFor(kitchen, draft({ name: 'Eggs' }), today)).toMatchObject({
      units: ['count'],
      quantity: 12,
      unit: 'count',
      label: null,
    });
  });

  it("keeps a counted food's own word", () => {
    expect(sheetFor(kitchen, draft({ name: 'Firm tofu' }), today)).toMatchObject({
      units: ['count'],
      quantity: 2,
      label: 'block',
    });
  });

  it("offers only the units of the food's kind", () => {
    const sheet = sheetFor(kitchen, draft({ name: 'Milk' }), today);

    expect(sheet).toMatchObject({ units: ['gal', 'cup', 'fl oz'], unit: 'gal', label: null });
    expect(sheet.quantity).toBeCloseTo(0.5, 10);
  });

  it('keeps the amount the person set', () => {
    const sheet = sheetFor(
      kitchen,
      draft({ name: 'Pork belly', amount: { quantity: 8, unit: 'oz' } }),
      today,
    );

    expect(sheet).toMatchObject({ quantity: 8, unit: 'oz' });
  });

  it('drops an amount set in a unit the food does not take', () => {
    // Set while the name was still "Egg", a new food. Eggs are counted.
    const sheet = sheetFor(
      kitchen,
      draft({ name: 'Eggs', amount: { quantity: 2, unit: 'lb' } }),
      today,
    );

    expect(sheet).toMatchObject({ quantity: 12, unit: 'count' });
  });

  it('keeps the storage the person picked, and estimates the date for it', () => {
    expect(sheetFor(kitchen, draft({ name: 'Eggs', storage: 'freezer' }), today)).toMatchObject({
      storage: 'freezer',
      useBy: '2027-02-10',
    });
    expect(
      sheetFor(kitchen, draft({ name: 'Ground pork', storage: 'pantry' }), today),
    ).toMatchObject({ storage: 'pantry', useBy: '2027-05-11' });
  });

  it('offers a staple the choice of a new food, until HW-66 shows its level', () => {
    expect(sheetFor(kitchen, draft({ name: 'Soy sauce' }), today)).toMatchObject({
      kind: 'weight',
      units: ['lb', 'oz'],
      quantity: 1,
      unit: 'lb',
    });
  });

  it('starts at 1 when a known food has no usual purchase yet', () => {
    const garlic = ingredient({ id: id(6), name: 'Garlic', tracking: 'count' });

    expect(
      sheetFor(household({ ingredients: [garlic] }), draft({ name: 'Garlic' }), today),
    ).toMatchObject({ units: ['count'], quantity: 1, unit: 'count', label: null, storage: 'fridge' });
  });

  it('treats every name as new until the household has loaded', () => {
    expect(sheetFor(undefined, draft({ name: 'Eggs' }), today)).toMatchObject({
      food: undefined,
      unit: 'lb',
    });
  });
});

describe('how a new food is kept track of', () => {
  it('starts a new liquid at 1 gal, with gal, cup, and fl oz', () => {
    expect(sheetFor(kitchen, draft({ name: 'Oat milk', kind: 'volume' }), today)).toMatchObject({
      kind: 'volume',
      units: ['gal', 'cup', 'fl oz'],
      quantity: 1,
      unit: 'gal',
      label: null,
    });
  });

  it('starts a new counted food at a plain 1, with no unit to choose and no word', () => {
    expect(sheetFor(kitchen, draft({ name: 'Silken tofu', kind: 'count' }), today)).toMatchObject({
      kind: 'count',
      units: ['count'],
      quantity: 1,
      unit: 'count',
      label: null,
    });
  });

  it('starts the amount again at 1 of the first unit when the kind changes', () => {
    const halfGallon = draft({
      name: 'Oat milk',
      kind: 'volume',
      amount: { quantity: 0.5, unit: 'gal' },
    });

    expect(sheetFor(kitchen, pickKind(halfGallon, 'weight'), today)).toMatchObject({
      kind: 'weight',
      quantity: 1,
      unit: 'lb',
    });
    // Back to Volume: the ½ gal set before is not brought back.
    expect(
      sheetFor(kitchen, pickKind(pickKind(halfGallon, 'weight'), 'volume'), today),
    ).toMatchObject({ quantity: 1, unit: 'gal' });
  });

  it('keeps the storage, the date, and the price when the kind changes', () => {
    const picked = draft({
      name: 'Oat milk',
      storage: 'pantry',
      date: '2026-12-01',
      price: '3.99',
    });

    expect(pickKind(picked, 'count')).toEqual({ ...picked, kind: 'count', amount: null });
  });

  it('shows no choice for a food the household knows, whatever was picked while typing', () => {
    // Volume was picked while the name was still "Mil", a new food.
    const sheet = sheetFor(kitchen, draft({ name: 'Milk', kind: 'count' }), today);

    expect(sheet).toMatchObject({ kind: null, units: ['gal', 'cup', 'fl oz'], unit: 'gal' });
    expect(sheet.quantity).toBeCloseTo(0.5, 10);
  });
});

describe('stepped', () => {
  it('moves by one step of the unit', () => {
    expect(stepped({ quantity: 1, unit: 'lb' }, 1)).toBeCloseTo(1.5, 10);
    expect(stepped({ quantity: 1, unit: 'lb' }, -1)).toBeCloseTo(0.5, 10);
    expect(stepped({ quantity: 8, unit: 'oz' }, 1)).toBeCloseTo(10, 10);
    expect(stepped({ quantity: 12, unit: 'count' }, -1)).toBeCloseTo(11, 10);
  });

  it('never makes the amount bigger on Less, even below one step', () => {
    // ½ bunch, from a one-tap amount, is less than one step of 1.
    expect(stepped({ quantity: 0.5, unit: 'count' }, -1)).toBe(0.5);
    expect(stepped({ quantity: 0.5, unit: 'lb' }, -1)).toBe(0.5);
  });
});

describe('sheetFor, with a date picked', () => {
  it('takes a picked date as a real date, not a guess', () => {
    expect(sheetFor(kitchen, draft({ name: 'Eggs', date: '2026-11-13' }), today)).toMatchObject({
      useBy: '2026-11-13',
      dateSource: 'use_by',
    });
  });

  it('keeps a picked date when the storage changes', () => {
    expect(
      sheetFor(kitchen, draft({ name: 'Eggs', date: '2026-11-15', storage: 'freezer' }), today),
    ).toMatchObject({ useBy: '2026-11-15', dateSource: 'use_by' });
  });
});

describe('parsePrice', () => {
  it('is no price when the field is empty', () => {
    expect(parsePrice('')).toBeNull();
    expect(parsePrice('   ')).toBeNull();
  });

  it('reads dollars and cents as cents', () => {
    expect(parsePrice('4.99')).toBe(499);
    expect(parsePrice('4')).toBe(400);
    expect(parsePrice('.5')).toBe(50);
    expect(parsePrice(' $12.30 ')).toBe(1230);
    // Some keyboards type a comma for the decimal point.
    expect(parsePrice('4,99')).toBe(499);
    expect(parsePrice('0.1')).toBe(10);
  });

  it('cannot read anything else', () => {
    for (const text of ['abc', '.', '4.999', '-1', '1.2.3', '4 99', '100000']) {
      expect(parsePrice(text)).toBe('unreadable');
    }
  });
});

/** The changes a save makes, or a failed test that says why there are none. */
function changesOf(saved: Saved) {
  if ('problem' in saved) {
    throw new Error(`Expected changes, got the problem ${saved.problem.kind}`);
  }
  return saved.changes;
}

describe('addFrom', () => {
  const newIds = { ingredient: id(900), batch: id(901) };

  function addedBatch(fields: Partial<Draft>): Batch | undefined {
    return changesOf(addFrom(kitchen, sheetFor(kitchen, draft(fields), today), newIds))
      .batches?.[0];
  }

  it('adds the cleaned name, the amount, and an estimated date', () => {
    const added = applyChanges(
      kitchen,
      changesOf(
        addFrom(kitchen, sheetFor(kitchen, draft({ name: '  Pork   belly ' }), today), newIds),
      ),
    );

    expect(added.ingredients.find((food) => food.id === newIds.ingredient)?.name).toBe(
      'Pork belly',
    );
    expect(added.batches).toEqual([
      expect.objectContaining({
        id: newIds.batch,
        amount: toBase(1, 'lb'),
        unit: 'lb',
        storage: 'fridge',
        use_by: '2026-11-19',
        date_source: 'estimated',
        price_cents: null,
      }),
    ]);
  });

  it('keeps a picked date and a price', () => {
    expect(addedBatch({ name: 'Bok choy', date: '2026-11-15', price: '2.49' })).toMatchObject({
      use_by: '2026-11-15',
      date_source: 'use_by',
      price_cents: 249,
    });
  });

  it('adds to the food the household knows instead of making a second one', () => {
    const after = applyChanges(
      kitchen,
      changesOf(addFrom(kitchen, sheetFor(kitchen, draft({ name: 'eggs' }), today), newIds)),
    );

    expect(after.ingredients).toHaveLength(kitchen.ingredients.length);
    expect(after.batches).toEqual([
      expect.objectContaining({
        ingredient_id: eggs.id,
        amount: 12,
        unit: 'count',
        storage: 'fridge',
      }),
    ]);
  });

  it('adds a new liquid and a new counted food as the Kitchen shows them', () => {
    function kitchenAmount(fields: Partial<Draft>): string | undefined {
      const after = applyChanges(
        kitchen,
        changesOf(addFrom(kitchen, sheetFor(kitchen, draft(fields), today), newIds)),
      );
      return kitchenSections(after, today)
        .flatMap((section) => section.data)
        .find((row) => row.name === fields.name)?.amount;
    }

    expect(
      kitchenAmount({ name: 'Oat milk', kind: 'volume', amount: { quantity: 0.5, unit: 'gal' } }),
    ).toBe('½ gal');
    expect(
      kitchenAmount({ name: 'Silken tofu', kind: 'count', amount: { quantity: 2, unit: 'count' } }),
    ).toBe('2');
  });

  it('says what is missing: a name, or a price it can read', () => {
    for (const name of ['', '   ']) {
      expect(addFrom(kitchen, sheetFor(kitchen, draft({ name }), today), newIds)).toEqual({
        problem: { kind: 'name' },
      });
    }
    expect(
      addFrom(kitchen, sheetFor(kitchen, draft({ name: 'Eggs', price: 'abc' }), today), newIds),
    ).toEqual({ problem: { kind: 'price' } });
  });
});

describe('editing a purchase', () => {
  const pork = batch({
    id: id(101),
    ingredient_id: groundPork.id,
    amount: toBase(1, 'lb'),
    unit: 'lb',
    label: null,
    storage: 'fridge',
    use_by: '2026-11-16',
    date_source: 'estimated',
  });
  const milkBatch = batch({
    id: id(102),
    ingredient_id: milk.id,
    amount: toBase(0.5, 'gal'),
    unit: 'gal',
    label: null,
    use_by: '2026-11-20',
    date_source: 'use_by',
  });
  const tofuBatch = batch({
    id: id(103),
    ingredient_id: tofu.id,
    amount: 2,
    unit: 'count',
    label: 'block',
  });
  const data = household({
    ingredients: kitchen.ingredients,
    batches: [pork, milkBatch, tofuBatch],
    items: [item({ id: id(201), ingredient_id: groundPork.id, name: 'Ground pork' })],
  });

  /** The sheet for a purchase, opened and then changed as `fields` say. */
  function opened(row: Batch, fields: Partial<Draft> = {}) {
    const food = data.ingredients.find((ingredient) => ingredient.id === row.ingredient_id);
    if (!food) {
      throw new Error('Expected the food');
    }
    return sheetFor(data, { ...draftFor(food, row), ...fields }, today, row);
  }

  function saved(row: Batch, fields: Partial<Draft> = {}): HouseholdData {
    return applyChanges(data, changesOf(editFrom(data, opened(row, fields), row)));
  }

  function kitchenAmount(after: HouseholdData, name: string): string | undefined {
    return kitchenSections(after, today)
      .flatMap((section) => section.data)
      .find((row) => row.name === name)?.amount;
  }

  it('opens with the purchase as it is', () => {
    expect(draftFor(groundPork, { ...pork, price_cents: 499 })).toEqual({
      name: 'Ground pork',
      amount: { quantity: expect.closeTo(1, 10), unit: 'lb' },
      kind: null,
      storage: 'fridge',
      date: null,
      price: '4.99',
    });
    expect(opened(pork)).toMatchObject({
      food: groundPork,
      kind: null,
      units: ['lb', 'oz'],
      unit: 'lb',
      storage: 'fridge',
      useBy: '2026-11-16',
      dateSource: 'estimated',
    });
  });

  it('shows 8 oz after Ground pork is changed from 1 lb to 8 oz, not ½ lb', () => {
    expect(kitchenAmount(saved(pork, { amount: { quantity: 8, unit: 'oz' } }), 'Ground pork')).toBe(
      '8 oz',
    );
  });

  it('shows 1 gal after Milk is changed from ½ gal to 1 gal', () => {
    expect(kitchenAmount(saved(milkBatch, { amount: { quantity: 1, unit: 'gal' } }), 'Milk')).toBe(
      '1 gal',
    );
  });

  it('shows 1 block after Firm tofu is changed from 2 blocks to 1', () => {
    expect(opened(tofuBatch)).toMatchObject({ units: ['count'], label: 'block' });
    expect(
      kitchenAmount(saved(tofuBatch, { amount: { quantity: 1, unit: 'count' } }), 'Firm tofu'),
    ).toBe('1 block');
  });

  it('estimates the date again when an estimated purchase moves, and brings it back on the way back', () => {
    expect(opened(pork, { storage: 'freezer' })).toMatchObject({
      useBy: '2027-02-10',
      dateSource: 'estimated',
    });
    expect(opened(pork, { storage: 'fridge' })).toMatchObject({ useBy: '2026-11-16' });
  });

  it('keeps a date that was picked when the purchase moves', () => {
    expect(opened(milkBatch, { storage: 'freezer' })).toMatchObject({
      useBy: '2026-11-20',
      dateSource: 'use_by',
    });
  });

  it('takes a date picked in the sheet as a real date', () => {
    expect(
      saved(pork, { date: '2026-11-15' }).batches.find((row) => row.id === pork.id),
    ).toMatchObject({
      use_by: '2026-11-15',
      date_source: 'use_by',
    });
  });

  it('keeps the price', () => {
    expect(
      saved(pork, { price: '6.50' }).batches.find((row) => row.id === pork.id)?.price_cents,
    ).toBe(650);
    expect(
      saved({ ...pork, price_cents: 650 }, { price: '' }).batches.find((row) => row.id === pork.id)
        ?.price_cents,
    ).toBeNull();
  });

  it("leaves the food's usual purchase as it was", () => {
    const after = saved(pork, { amount: { quantity: 8, unit: 'oz' } });

    expect(after.ingredients.find((food) => food.id === groundPork.id)).toEqual(groundPork);
  });

  it('renames the food and keeps its purchases, and its shopping item takes the new name', () => {
    const after = saved(pork, { name: 'Pork mince' });

    expect(after.ingredients.find((food) => food.id === groundPork.id)?.name).toBe('Pork mince');
    expect(after.batches.filter((row) => row.ingredient_id === groundPork.id)).toHaveLength(1);
    expect(after.items[0]?.name).toBe('Pork mince');
  });

  it('keeps the food it opened while the name is changed, even to a name another food has', () => {
    expect(opened(pork, { name: 'Eggs' }).food).toBe(groundPork);
  });

  it('refuses a name another food has, and changes nothing', () => {
    expect(
      editFrom(data, opened(pork, { name: 'eggs', amount: { quantity: 8, unit: 'oz' } }), pork),
    ).toEqual({
      problem: { kind: 'taken', name: 'Eggs' },
    });
  });

  it('says what is missing: a name, or a price it can read', () => {
    expect(editFrom(data, opened(pork, { name: '  ' }), pork)).toEqual({
      problem: { kind: 'name' },
    });
    expect(editFrom(data, opened(pork, { price: '4.999' }), pork)).toEqual({
      problem: { kind: 'price' },
    });
  });
});
