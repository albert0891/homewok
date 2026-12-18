import { household, id, ingredient, item, staple } from '@/data/testRows';
import { toBase } from '@/data/units';

import {
  EMPTY_ITEM_DRAFT,
  editItemFrom,
  type ItemDraft,
  itemDraftFor,
  itemFrom,
  itemSheetFor,
  pickItemKind,
} from './itemSheet';

const now = '2026-12-18T18:00:00.000Z';

const pork = ingredient({
  id: id(1),
  name: 'Ground pork',
  tracking: 'weight',
  usual_amount: toBase(1, 'lb'),
  usual_unit: 'lb',
});
const eggs = ingredient({
  id: id(2),
  name: 'Eggs',
  tracking: 'count',
  usual_amount: 12,
  usual_unit: 'count',
});
const tofu = ingredient({
  id: id(3),
  name: 'Firm tofu',
  tracking: 'count',
  usual_amount: 2,
  usual_unit: 'count',
  usual_label: 'block',
});
const soySauce = staple({ id: id(4), name: 'Soy sauce' });
// A food that came in from the list with no amount, so nothing is remembered about it.
const scallions = ingredient({ id: id(5), name: 'Scallions', tracking: 'count' });

const data = household({ ingredients: [pork, eggs, tofu, soySauce, scallions] });

function draft(fields: Partial<ItemDraft>): ItemDraft {
  return { ...EMPTY_ITEM_DRAFT, ...fields };
}

describe('itemSheetFor', () => {
  it('starts a new food with no amount and no kind to pick', () => {
    expect(itemSheetFor(data, draft({ name: 'Oat milk' }))).toEqual({
      name: 'Oat milk',
      food: undefined,
      staple: false,
      kind: null,
      amount: null,
    });
  });

  it('shows Weight, Volume, and Count with 1 lb once Add amount is tapped', () => {
    const sheet = itemSheetFor(data, draft({ name: 'Oat milk', wantsAmount: true }));

    expect(sheet.kind).toBe('weight');
    expect(sheet.amount).toEqual({ quantity: 1, unit: 'lb', units: ['lb', 'oz'], label: null });
  });

  it('offers the units of the kind picked for a new food', () => {
    const sheet = itemSheetFor(
      data,
      draft({ name: 'Oat milk', wantsAmount: true, kind: 'volume' }),
    );

    expect(sheet.kind).toBe('volume');
    expect(sheet.amount?.unit).toBe('gal');
    expect(sheet.amount?.units).toEqual(['gal', 'cup', 'fl oz']);
  });

  it('keeps the amount the person set', () => {
    const sheet = itemSheetFor(
      data,
      draft({
        name: 'Oat milk',
        wantsAmount: true,
        kind: 'volume',
        amount: { quantity: 0.5, unit: 'gal' },
      }),
    );

    expect(sheet.amount).toMatchObject({ quantity: 0.5, unit: 'gal' });
  });

  it('fills in a known food’s last amount, with no kind to pick', () => {
    const sheet = itemSheetFor(data, draft({ name: 'ground pork' }));

    expect(sheet).toMatchObject({ name: 'ground pork', food: pork, staple: false, kind: null });
    expect(sheet.amount).toEqual({ quantity: 1, unit: 'lb', units: ['lb', 'oz'], label: null });
  });

  it('fills in a counted food’s own word', () => {
    expect(itemSheetFor(data, draft({ name: 'Firm tofu' })).amount).toEqual({
      quantity: 2,
      unit: 'count',
      units: ['count'],
      label: 'block',
    });
  });

  it('starts a known food with no last amount with Add amount', () => {
    expect(itemSheetFor(data, draft({ name: 'Scallions' })).amount).toBeNull();
  });

  it('takes the amount away with No amount, also for a known food', () => {
    expect(
      itemSheetFor(data, draft({ name: 'Ground pork', wantsAmount: false })).amount,
    ).toBeNull();
  });

  it('keeps no amount when the name changes to another known food', () => {
    expect(itemSheetFor(data, draft({ name: 'Eggs', wantsAmount: false })).amount).toBeNull();
  });

  it('shows a known staple with no amount, whatever was tapped before', () => {
    const sheet = itemSheetFor(
      data,
      draft({ name: 'Soy sauce', wantsAmount: true, amount: { quantity: 2, unit: 'lb' } }),
    );

    expect(sheet).toEqual({
      name: 'Soy sauce',
      food: soySauce,
      staple: true,
      kind: null,
      amount: null,
    });
  });

  it('cleans the name as it is saved', () => {
    expect(itemSheetFor(data, draft({ name: '  Oat   milk ' })).name).toBe('Oat milk');
  });

  it('works before the household has loaded, when every name is new', () => {
    expect(itemSheetFor(undefined, draft({ name: 'Eggs' })).food).toBeUndefined();
  });
});

describe('pickItemKind', () => {
  it('starts the amount again in the new kind', () => {
    const before = draft({
      name: 'Oat milk',
      wantsAmount: true,
      amount: { quantity: 2, unit: 'lb' },
    });

    expect(pickItemKind(before, 'volume')).toEqual({ ...before, kind: 'volume', amount: null });
  });
});

describe('itemFrom', () => {
  function save(fields: Partial<ItemDraft>, onList = household({ ...data })) {
    return itemFrom(onList, itemSheetFor(onList, draft(fields)), id(900), now);
  }

  it('adds a new food by its name alone', () => {
    expect(save({ name: 'Scallion bunch' })).toEqual({
      changes: {
        items: [
          {
            id: id(900),
            ingredient_id: null,
            name: 'Scallion bunch',
            amount: null,
            unit: null,
            label: null,
            created_at: now,
          },
        ],
      },
    });
  });

  it('adds a new liquid with its amount', () => {
    const saved = save({
      name: 'Oat milk',
      wantsAmount: true,
      kind: 'volume',
      amount: { quantity: 0.5, unit: 'gal' },
    });

    expect(saved).toMatchObject({
      changes: {
        items: [{ name: 'Oat milk', amount: toBase(0.5, 'gal'), unit: 'gal', label: null }],
      },
    });
  });

  it('adds a known food with the amount filled in', () => {
    expect(save({ name: 'ground pork' })).toMatchObject({
      changes: {
        items: [
          { ingredient_id: pork.id, name: 'Ground pork', amount: toBase(1, 'lb'), unit: 'lb' },
        ],
      },
    });
  });

  it('keeps a counted food’s word', () => {
    expect(save({ name: 'Firm tofu' })).toMatchObject({
      changes: { items: [{ amount: 2, unit: 'count', label: 'block' }] },
    });
  });

  it('adds a known food with no amount after No amount', () => {
    expect(save({ name: 'Eggs', wantsAmount: false })).toMatchObject({
      changes: { items: [{ name: 'Eggs', amount: null, unit: null, label: null }] },
    });
  });

  it('adds a staple with no amount', () => {
    expect(save({ name: 'soy sauce', wantsAmount: true })).toMatchObject({
      changes: {
        items: [{ ingredient_id: soySauce.id, name: 'Soy sauce', amount: null, unit: null }],
      },
    });
  });

  it('asks for a name first', () => {
    expect(save({ name: '   ' })).toEqual({ problem: { kind: 'name' } });
  });

  it('adds nothing for a food already on the list, and names it as listed', () => {
    const listed = household({
      ...data,
      items: [item({ ingredient_id: eggs.id, name: 'Eggs', amount: 12, unit: 'count' })],
    });

    expect(save({ name: 'eggs', amount: { quantity: 6, unit: 'count' } }, listed)).toEqual({
      problem: { kind: 'already', name: 'Eggs' },
    });
  });
});

describe('itemDraftFor', () => {
  it('opens Eggs, 12 on its own amount', () => {
    const listed = item({ ingredient_id: eggs.id, name: 'Eggs', amount: 12, unit: 'count' });

    expect(itemSheetFor(data, itemDraftFor(listed)).amount).toEqual({
      quantity: 12,
      unit: 'count',
      units: ['count'],
      label: null,
    });
  });

  it('opens Scallions with no amount, though a last amount is known', () => {
    const known = household({
      ingredients: [{ ...scallions, usual_amount: 1, usual_unit: 'count', usual_label: 'bunch' }],
    });
    const listed = item({ ingredient_id: scallions.id, name: 'Scallions' });

    expect(itemSheetFor(known, itemDraftFor(listed)).amount).toBeNull();
  });

  it('opens a new liquid on Volume with its amount', () => {
    const listed = item({ name: 'Oat milk', amount: toBase(0.5, 'gal'), unit: 'gal' });
    const sheet = itemSheetFor(data, itemDraftFor(listed));

    expect(sheet.kind).toBe('volume');
    expect(sheet.amount).toMatchObject({ quantity: 0.5, unit: 'gal' });
  });

  it('opens a staple with no amount', () => {
    const listed = item({ ingredient_id: soySauce.id, name: 'Soy sauce' });

    expect(itemSheetFor(data, itemDraftFor(listed))).toMatchObject({ staple: true, amount: null });
  });
});

describe('editItemFrom', () => {
  const listedEggs = item({
    id: id(201),
    ingredient_id: eggs.id,
    name: 'Eggs',
    amount: 12,
    unit: 'count',
    created_at: '2026-12-18T10:00:00.000Z',
  });
  const listedScallions = item({ id: id(202), ingredient_id: scallions.id, name: 'Scallions' });
  const onList = household({ ...data, items: [listedEggs, listedScallions] });

  function change(listed: typeof listedEggs, fields: Partial<ItemDraft>) {
    const sheet = itemSheetFor(onList, { ...itemDraftFor(listed), ...fields });
    return editItemFrom(onList, sheet, listed);
  }

  it('changes Eggs, 12 to Eggs, 6 and keeps its place on the list', () => {
    expect(change(listedEggs, { amount: { quantity: 6, unit: 'count' } })).toEqual({
      changes: { items: [{ ...listedEggs, amount: 6 }] },
    });
  });

  it('takes the amount away with No amount', () => {
    expect(change(listedEggs, { wantsAmount: false })).toEqual({
      changes: { items: [{ ...listedEggs, amount: null, unit: null, label: null }] },
    });
  });

  it('renames only the list item, pointing it at the food with the new name', () => {
    const saved = change(listedEggs, { name: 'ground pork' });

    expect(saved).toEqual({
      changes: {
        items: [
          {
            ...listedEggs,
            ingredient_id: pork.id,
            name: 'Ground pork',
            amount: toBase(1, 'lb'),
            unit: 'lb',
            label: null,
          },
        ],
      },
    });
    expect('changes' in saved && saved.changes.ingredients).toBeFalsy();
  });

  it('renames to a new food with no food behind it', () => {
    expect(change(listedScallions, { name: 'Green onions' })).toEqual({
      changes: { items: [{ ...listedScallions, ingredient_id: null, name: 'Green onions' }] },
    });
  });

  it('keeps its own name when saved unchanged', () => {
    expect(change(listedScallions, {})).toEqual({ changes: { items: [listedScallions] } });
  });

  it('refuses a name another item already has', () => {
    expect(change(listedScallions, { name: 'eggs' })).toEqual({
      problem: { kind: 'already', name: 'Eggs' },
    });
  });

  it('asks for a name first', () => {
    expect(change(listedEggs, { name: ' ' })).toEqual({ problem: { kind: 'name' } });
  });
});
