import { applyChanges, type Changes } from '@/data/changes';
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
  editStapleFrom,
  foodSheetFor,
  isChanged,
  listOffer,
  NO_PLACE,
  parsePrice,
  priceValue,
  pickKind,
  type FoodSheet,
  type Saved,
  type Sheet,
  pickStorage,
  sheetFor,
  spotsIn,
  stapleSheetFor,
  stepped,
} from './sheetDraft';

// Thursday, November 12, 2026.
const today = '2026-11-12';

function draft(fields: Partial<Draft> = {}): Draft {
  return { ...EMPTY_DRAFT, ...fields };
}

/** A food's sheet, for the tests that read its amount. */
function asFood(sheet: Sheet): FoodSheet {
  if (sheet.tracking === 'level') {
    throw new Error(`${sheet.name} opened as a staple`);
  }
  return sheet;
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
      isEstimate: false,
      tracking: 'weight',
      kind: 'weight',
      units: ['lb', 'oz'],
      quantity: 1,
      unit: 'lb',
      label: null,
      storage: 'fridge',
      useBy: '2026-11-19',
      dateSource: 'estimated',
      priceCents: null,
      spot: null,
      spots: [],
    });
  });

  it("fills in a known food's usual purchase, whatever the capitals", () => {
    const sheet = asFood(sheetFor(kitchen, draft({ name: 'ground PORK' }), today));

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
    const sheet = asFood(sheetFor(kitchen, draft({ name: 'Milk' }), today));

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

  it('starts at 1 when a known food has no usual purchase yet', () => {
    const garlic = ingredient({ id: id(6), name: 'Garlic', tracking: 'count' });

    expect(
      sheetFor(household({ ingredients: [garlic] }), draft({ name: 'Garlic' }), today),
    ).toMatchObject({
      units: ['count'],
      quantity: 1,
      unit: 'count',
      label: null,
      storage: 'fridge',
    });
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
    const sheet = asFood(sheetFor(kitchen, draft({ name: 'Milk', kind: 'count' }), today));

    expect(sheet).toMatchObject({ kind: null, units: ['gal', 'cup', 'fl oz'], unit: 'gal' });
    expect(sheet.quantity).toBeCloseTo(0.5, 10);
  });
});

describe('a staple', () => {
  // The sample kitchen's Soy sauce is Low, with no place.
  const lowSoySauce = staple({ id: id(5), name: 'Soy sauce', status: 'low' });
  const pantry = household({ ingredients: [eggs, lowSoySauce] });

  it('shows a new staple at Have with no place, and no amount, date, or price', () => {
    expect(sheetFor(kitchen, draft({ name: 'Doubanjiang', kind: 'level' }), today)).toEqual({
      name: 'Doubanjiang',
      food: undefined,
      tracking: 'level',
      kind: 'level',
      level: 'have',
      storage: null,
    });
  });

  it("shows a known staple's level and place, with no kind to choose", () => {
    expect(sheetFor(pantry, draft({ name: 'soy sauce' }), today)).toMatchObject({
      food: lowSoySauce,
      tracking: 'level',
      kind: null,
      level: 'low',
      storage: null,
    });
    const kept = household({ ingredients: [{ ...lowSoySauce, usual_storage: 'fridge' }] });
    expect(sheetFor(kept, draft({ name: 'Soy sauce' }), today)).toMatchObject({
      storage: 'fridge',
    });
  });

  it('shows no kind to choose for a known staple, whatever was picked while typing', () => {
    expect(sheetFor(pantry, draft({ name: 'Soy sauce', kind: 'weight' }), today)).toMatchObject({
      tracking: 'level',
      kind: null,
    });
  });

  it('keeps the level and the place picked', () => {
    expect(
      sheetFor(
        kitchen,
        draft({ name: 'Doubanjiang', kind: 'level', level: 'out', storage: 'fridge' }),
        today,
      ),
    ).toMatchObject({ level: 'out', storage: 'fridge' });
  });

  it('shows no place once the picked one is cleared, even for a staple that had one', () => {
    const kept = household({ ingredients: [{ ...lowSoySauce, usual_storage: 'fridge' }] });

    expect(sheetFor(kept, draft({ name: 'Soy sauce', storage: NO_PLACE }), today)).toMatchObject({
      storage: null,
    });
  });

  it('keeps a place someone tapped when the kind changes, both ways', () => {
    const pantryStaple = draft({ name: 'Doubanjiang', kind: 'level', storage: 'pantry' });

    expect(sheetFor(kitchen, pickKind(pantryStaple, 'weight'), today)).toMatchObject({
      tracking: 'weight',
      quantity: 1,
      unit: 'lb',
      storage: 'pantry',
      useBy: '2027-05-11',
      dateSource: 'estimated',
    });
    const freezerFood = draft({ name: 'Doubanjiang', storage: 'freezer' });
    expect(sheetFor(kitchen, pickKind(freezerFood, 'level'), today)).toMatchObject({
      storage: 'freezer',
    });
  });

  it("does not carry a food's default Fridge into Staple, and goes back to it from no place", () => {
    const untouched = draft({ name: 'Doubanjiang' });

    expect(sheetFor(kitchen, untouched, today)).toMatchObject({ storage: 'fridge' });
    expect(sheetFor(kitchen, pickKind(untouched, 'level'), today)).toMatchObject({
      storage: null,
    });
    const cleared = draft({ name: 'Doubanjiang', kind: 'level', storage: NO_PLACE });
    expect(sheetFor(kitchen, pickKind(cleared, 'count'), today)).toMatchObject({
      storage: 'fridge',
    });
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

describe('priceValue', () => {
  it('says a price in dollars, and nothing for none', () => {
    expect(priceValue('8.5')).toBe('$8.50');
    expect(priceValue('4')).toBe('$4.00');
    expect(priceValue(' ')).toBeNull();
  });

  it('keeps what was typed when it is no price, so nothing is made up', () => {
    expect(priceValue('4.999')).toBe('4.999');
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
    function kitchenAmount(fields: Partial<Draft>): string | null | undefined {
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

  describe('a staple', () => {
    function staplesAfter(data: HouseholdData, fields: Partial<Draft>) {
      const after = applyChanges(
        data,
        changesOf(addFrom(data, sheetFor(data, draft(fields), today), newIds)),
      );
      return { after, sections: kitchenSections(after, today) };
    }

    it('adds Doubanjiang with Fridge under Staples as Have, and not under Fridge', () => {
      const { after, sections } = staplesAfter(household(), {
        name: 'Doubanjiang',
        kind: 'level',
        storage: 'fridge',
      });

      expect(sections.map((section) => section.id)).toEqual(['staples']);
      expect(sections[0].data).toEqual([
        expect.objectContaining({ name: 'Doubanjiang', meta: 'Fridge', amount: 'Have' }),
      ]);
      expect(after.batches).toEqual([]);
      expect(after.ingredients[0]).toMatchObject({
        id: newIds.ingredient,
        tracking: 'level',
        status: 'have',
        usual_storage: 'fridge',
      });
    });

    it('adds Black vinegar with no place and no second line', () => {
      const { sections } = staplesAfter(household(), { name: 'Black vinegar', kind: 'level' });

      expect(sections[0].data).toEqual([
        expect.objectContaining({ name: 'Black vinegar', meta: null, amount: 'Have' }),
      ]);
    });

    it('saves a known staple at its new level, and keeps it a staple', () => {
      const lowSoySauce = staple({ id: id(5), name: 'Soy sauce', status: 'low' });
      const { after, sections } = staplesAfter(household({ ingredients: [lowSoySauce] }), {
        name: 'Soy sauce',
        level: 'have',
      });

      expect(after.ingredients).toEqual([{ ...lowSoySauce, status: 'have' }]);
      expect(after.batches).toEqual([]);
      expect(sections[0].data).toEqual([
        expect.objectContaining({ name: 'Soy sauce', amount: 'Have' }),
      ]);
    });

    it('says when the name is missing', () => {
      expect(
        addFrom(kitchen, sheetFor(kitchen, draft({ name: ' ', kind: 'level' }), today), newIds),
      ).toEqual({ problem: { kind: 'name' } });
    });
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

describe('editing a staple', () => {
  // The sample kitchen's Soy sauce is Low, with no place.
  const soySauce = staple({ id: id(5), name: 'Soy sauce', status: 'low' });
  const sesameOil = staple({ id: id(6), name: 'Sesame oil', status: 'out', usual_storage: 'pantry' });
  const pantry = household({ ingredients: [eggs, soySauce, sesameOil] });

  function saved(sheetDraft: Partial<Draft>, opened = soySauce, data = pantry): Saved {
    return editStapleFrom(data, stapleSheetFor(data, draft(sheetDraft), opened), opened.id);
  }

  it('opens with its name, level, and place, and no kind to choose', () => {
    expect(stapleSheetFor(pantry, draft({ name: 'Soy sauce' }), soySauce)).toEqual({
      name: 'Soy sauce',
      food: soySauce,
      tracking: 'level',
      kind: null,
      level: 'low',
      storage: null,
    });
    expect(stapleSheetFor(pantry, draft({ name: 'Sesame oil' }), sesameOil)).toMatchObject({
      level: 'out',
      storage: 'pantry',
    });
  });

  it('stays the same staple while its name is changed, even to an empty name', () => {
    expect(stapleSheetFor(pantry, draft({ name: 'Eggs' }), soySauce).food).toBe(soySauce);
    expect(stapleSheetFor(pantry, draft({ name: '' }), soySauce)).toMatchObject({
      tracking: 'level',
      level: 'low',
    });
  });

  it('saves the level and the place picked, and stays a staple', () => {
    const result = saved({ name: 'Soy sauce', level: 'out', storage: 'pantry' });

    expect(result).toEqual({
      changes: {
        ingredients: [{ ...soySauce, status: 'out', usual_storage: 'pantry' }],
        items: [],
      },
    });
    expect(kitchenSections(applyChanges(pantry, (result as { changes: Changes }).changes), today)).toEqual([
      expect.objectContaining({
        id: 'staples',
        data: expect.arrayContaining([expect.objectContaining({ name: 'Soy sauce', meta: 'Pantry', level: 'Out' })]),
      }),
    ]);
  });

  it('clears the place when the picked one is tapped again', () => {
    expect(saved({ name: 'Sesame oil', storage: NO_PLACE }, sesameOil)).toEqual({
      changes: { ingredients: [{ ...sesameOil, usual_storage: null }], items: [] },
    });
  });

  it('renames it, and its item on the shopping list too', () => {
    const listed = household({
      ingredients: [soySauce],
      items: [item({ id: id(201), ingredient_id: soySauce.id, name: 'Soy sauce' })],
    });

    expect(saved({ name: '  Light soy sauce ' }, soySauce, listed)).toEqual({
      changes: {
        ingredients: [{ ...soySauce, name: 'Light soy sauce' }],
        items: [item({ id: id(201), ingredient_id: soySauce.id, name: 'Light soy sauce' })],
      },
    });
  });

  it('refuses an empty name, or a name another food has', () => {
    expect(saved({ name: ' ' })).toEqual({ problem: { kind: 'name' } });
    expect(saved({ name: 'eggs' })).toEqual({ problem: { kind: 'taken', name: 'Eggs' } });
  });
});

describe('listOffer', () => {
  const soySauce = staple({ id: id(5), name: 'Soy sauce', status: 'low' });
  const pantry = household({ ingredients: [eggs, soySauce] });

  function offerAfter(data: HouseholdData, sheet: Sheet, result: Saved) {
    if ('problem' in result) {
      throw new Error('The save was refused');
    }
    return listOffer(data, sheet, result.changes);
  }

  it('offers the shopping list after a staple is saved at Out', () => {
    const sheet = stapleSheetFor(pantry, draft({ name: 'Soy sauce', level: 'out' }), soySauce);
    const offer = offerAfter(pantry, sheet, editStapleFrom(pantry, sheet, soySauce.id));

    expect(offer?.ingredientId).toBe(soySauce.id);
    expect(offer?.data.ingredients).toContainEqual({ ...soySauce, status: 'out' });
  });

  it('offers it again when Out is tapped for a staple that was already Out', () => {
    const out = household({ ingredients: [{ ...soySauce, status: 'out' }] });
    const sheet = stapleSheetFor(out, draft({ name: 'Soy sauce', level: 'out' }), out.ingredients[0]);

    expect(offerAfter(out, sheet, editStapleFrom(out, sheet, soySauce.id))?.ingredientId).toBe(soySauce.id);
  });

  it('offers it for a new staple added at Out with the +, with its new id', () => {
    const sheet = sheetFor(pantry, draft({ name: 'Doubanjiang', kind: 'level', level: 'out' }), today);
    const offer = offerAfter(pantry, sheet, addFrom(pantry, sheet, { ingredient: id(9), batch: id(109) }));

    expect(offer?.ingredientId).toBe(id(9));
  });

  it('offers nothing for Have or Low, for a food, or for a staple already on the list', () => {
    const low = stapleSheetFor(pantry, draft({ name: 'Soy sauce', level: 'low' }), soySauce);
    expect(offerAfter(pantry, low, editStapleFrom(pantry, low, soySauce.id))).toBeNull();

    const food = sheetFor(pantry, draft({ name: 'Eggs' }), today);
    expect(offerAfter(pantry, food, addFrom(pantry, food, { ingredient: id(9), batch: id(109) }))).toBeNull();

    const listed = household({ ingredients: [soySauce], items: [item({ ingredient_id: soySauce.id, name: 'Soy sauce' })] });
    const out = stapleSheetFor(listed, draft({ name: 'Soy sauce', level: 'out' }), soySauce);
    expect(offerAfter(listed, out, editStapleFrom(listed, out, soySauce.id))).toBeNull();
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
    return foodSheetFor(data, { ...draftFor(food, row), ...fields }, today, row);
  }

  function saved(row: Batch, fields: Partial<Draft> = {}): HouseholdData {
    return applyChanges(data, changesOf(editFrom(data, opened(row, fields), row)));
  }

  function kitchenAmount(after: HouseholdData, name: string): string | null | undefined {
    return kitchenSections(after, today)
      .flatMap((section) => section.data)
      .find((row) => row.name === name)?.amount;
  }

  it('opens with the purchase as it is', () => {
    // Only the two fields that are typed as text start filled in. The rest follows the purchase.
    expect(draftFor(groundPork, { ...pork, price_cents: 499 })).toEqual({
      ...EMPTY_DRAFT,
      name: 'Ground pork',
      price: '4.99',
    });
    expect(opened(pork)).toMatchObject({
      food: groundPork,
      kind: null,
      units: ['lb', 'oz'],
      quantity: expect.closeTo(1, 10),
      unit: 'lb',
      isEstimate: false,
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

  it('keeps a guessed amount a guess until it is changed, and then it is exact', () => {
    const guess = { ...pork, is_estimate: true };
    const same = asFood(opened(guess));

    expect(same.isEstimate).toBe(true);
    expect(saved(guess, { spot: 'Top shelf' }).batches[0].is_estimate).toBe(true);
    // The same number, typed: now someone has said it is right.
    expect(saved(guess, { amount: { quantity: 1, unit: 'lb' } }).batches[0].is_estimate).toBe(false);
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

describe('isChanged', () => {
  const pork = batch({
    id: id(101),
    ingredient_id: groundPork.id,
    amount: toBase(2, 'lb'),
    unit: 'lb',
    label: null,
    price_cents: 850,
  });
  const data = household({ ingredients: kitchen.ingredients, batches: [pork] });

  function changed(fields: Partial<Draft>, row = pork): boolean {
    const start = draftFor(groundPork, row);
    return isChanged(
      sheetFor(data, { ...start, ...fields }, today, row),
      sheetFor(data, start, today, row),
    );
  }

  it('is false when nothing was touched, or was put back', () => {
    expect(changed({})).toBe(false);
    expect(changed({ amount: { quantity: 2, unit: 'lb' } })).toBe(false);
    expect(changed({ name: ' Ground  pork ' })).toBe(false);
    expect(changed({ storage: 'fridge' })).toBe(false);
    expect(changed({ price: '8.5' })).toBe(false);
  });

  it.each<[string, Partial<Draft>]>([
    ['the name', { name: 'Pork mince' }],
    ['an empty name', { name: '' }],
    ['the amount', { amount: { quantity: 1.5, unit: 'lb' } }],
    ['the unit', { amount: { quantity: 2, unit: 'oz' } }],
    ['the storage', { storage: 'freezer' }],
    ['the spot', { spot: 'Drawer 2' }],
    ['the date', { date: '2026-11-15' }],
    ['the same date, picked instead of guessed', { date: pork.use_by }],
    ['the price', { price: '9' }],
    ['a price that cannot be read', { price: '9.999' }],
  ])('is true for %s', (_what, fields) => {
    expect(changed(fields)).toBe(true);
  });

  it('is true when a guess is confirmed with the same number', () => {
    const guess = { ...pork, is_estimate: true };

    expect(changed({}, guess)).toBe(false);
    expect(changed({ amount: { quantity: 2, unit: 'lb' } }, guess)).toBe(true);
  });

  it("sees a staple's new name or place", () => {
    const soySauce = staple({ id: id(5), name: 'Soy sauce', status: 'low' });
    const start = stapleSheetFor(kitchen, draft({ name: 'Soy sauce' }), soySauce);
    const now = (fields: Partial<Draft>) =>
      stapleSheetFor(kitchen, draft({ name: 'Soy sauce', ...fields }), soySauce);

    expect(isChanged(now({}), start)).toBe(false);
    // Picked, then cleared again.
    expect(isChanged(now({ storage: NO_PLACE }), start)).toBe(false);
    expect(isChanged(now({ storage: 'pantry' }), start)).toBe(true);
    expect(isChanged(now({ name: 'Light soy sauce' }), start)).toBe(true);
  });
});

describe('the spot', () => {
  const freezerPork = ingredient({ ...groundPork, usual_spot: 'Drawer 2' });
  const dumplings = ingredient({
    id: id(6),
    name: 'Pork dumplings',
    tracking: 'count',
    usual_storage: 'freezer',
    usual_spot: 'Garage freezer',
  });
  const shrimp = ingredient({ id: id(7), name: 'Shrimp', tracking: 'weight' });
  const shrimpBatch = batch({
    id: id(111),
    ingredient_id: shrimp.id,
    amount: toBase(2, 'lb'),
    unit: 'lb',
    label: null,
    storage: 'freezer',
    spot: 'drawer 1',
    use_by: '2027-04-10',
  });
  const fridgeTofu = batch({
    id: id(112),
    ingredient_id: tofu.id,
    storage: 'fridge',
    spot: 'Top shelf',
  });
  const data = household({
    ingredients: [
      eggs,
      tofu,
      milk,
      freezerPork,
      dumplings,
      shrimp,
      staple({ id: id(5), usual_storage: 'freezer' }),
    ],
    batches: [shrimpBatch, fridgeTofu, { ...shrimpBatch, id: id(113), spot: 'Drawer 1' }],
  });
  const newIds = { ingredient: id(900), batch: id(901) };

  it("offers the spots used in a storage: its purchases' and its foods' last ones, A to Z, once each", () => {
    expect(spotsIn(data, 'freezer')).toEqual(
      ['Drawer 2', 'drawer 1', 'Garage freezer'].sort((a, b) => a.localeCompare(b)),
    );
    expect(spotsIn(data, 'fridge')).toEqual(['Top shelf']);
    expect(spotsIn(data, 'pantry')).toEqual([]);
  });

  it('starts a food bought before with its last spot', () => {
    expect(asFood(sheetFor(data, draft({ name: 'ground pork' }), today))).toMatchObject({
      storage: 'freezer',
      spot: 'Drawer 2',
      spots: spotsIn(data, 'freezer'),
    });
  });

  it('starts a new food with no spot', () => {
    expect(asFood(sheetFor(data, draft({ name: 'Bok choy' }), today))).toMatchObject({
      spot: null,
    });
  });

  it("opens a purchase with its own spot, not the food's last one", () => {
    const sheet = sheetFor(data, draftFor(shrimp, shrimpBatch), today, shrimpBatch);
    expect(asFood(sheet).spot).toBe('drawer 1');
  });

  it("saves a typed spot that matches a chip in the chip's spelling, and a new one as typed", () => {
    function savedSpot(spot: string): string | null | undefined {
      const sheet = sheetFor(data, draft({ name: 'Edamame', storage: 'freezer', spot }), today);
      return changesOf(addFrom(data, sheet, newIds)).batches?.[0]?.spot;
    }

    expect(savedSpot(' garage  FREEZER ')).toBe('Garage freezer');
    expect(savedSpot('Drawer 3')).toBe('Drawer 3');
    expect(savedSpot('')).toBeNull();
  });

  it('clears a spot that is not used in the storage picked, and keeps one that is', () => {
    const pork = draft({ name: 'Ground pork' });
    const sheet = asFood(sheetFor(data, pork, today));

    expect(asFood(sheetFor(data, pickStorage(data, pork, sheet, 'fridge'), today)).spot).toBeNull();
    const typed = draft({ name: 'Ground pork', spot: 'Top shelf' });
    expect(
      asFood(
        sheetFor(
          data,
          pickStorage(data, typed, asFood(sheetFor(data, typed, today)), 'fridge'),
          today,
        ),
      ).spot,
    ).toBe('Top shelf');
  });

  it('adds a food again with its last spot, and leaves everything else alone when the spot is empty', () => {
    const again = applyChanges(
      data,
      changesOf(addFrom(data, sheetFor(data, draft({ name: 'Ground pork' }), today), newIds)),
    );
    expect(again.batches.find((row) => row.id === newIds.batch)?.spot).toBe('Drawer 2');

    const empty = applyChanges(
      data,
      changesOf(
        addFrom(data, sheetFor(data, draft({ name: 'Ground pork', spot: '' }), today), newIds),
      ),
    );
    expect(empty.batches.find((row) => row.id === newIds.batch)).toMatchObject({
      spot: null,
      storage: 'freezer',
      amount: toBase(1, 'lb'),
    });
  });

  it("changes a purchase's spot and leaves the food's last spot alone", () => {
    const sheet = foodSheetFor(
      data,
      { ...draftFor(shrimp, shrimpBatch), spot: 'Drawer 2' },
      today,
      shrimpBatch,
    );
    const after = applyChanges(data, changesOf(editFrom(data, sheet, shrimpBatch)));

    expect(after.batches.find((row) => row.id === shrimpBatch.id)?.spot).toBe('Drawer 2');
    expect(after.ingredients.find((food) => food.id === shrimp.id)?.usual_spot).toBeNull();
  });
});
