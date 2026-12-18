import type { Batch } from '@/data/rows';
import { batch, household, id, ingredient, staple } from '@/data/testRows';
import { toBase } from '@/data/units';

import { type KitchenRow, kitchenSections, rowLabel } from './kitchenList';

// Thursday, November 12, 2026.
const today = '2026-11-12';

const tofu = ingredient({ id: id(1), name: 'Tofu' });
const pork = ingredient({ id: id(2), name: 'Ground pork', tracking: 'weight' });
const milk = ingredient({ id: id(3), name: 'Milk', tracking: 'volume' });
const rice = staple({ id: id(4), name: 'Rice', status: 'low' });
const soySauce = staple({ id: id(5), name: 'Soy sauce' });

const pound = (count: number) => ({ amount: toBase(count, 'lb'), unit: 'lb', label: null }) as const;

describe('kitchenSections', () => {
  it('groups foods by where they are kept, with staples last', () => {
    const data = household({
      ingredients: [tofu, pork, rice],
      batches: [
        batch({ id: id(101), ingredient_id: tofu.id, storage: 'fridge' }),
        batch({ id: id(102), ingredient_id: pork.id, storage: 'freezer', ...pound(1) }),
        batch({ id: id(103), ingredient_id: pork.id, storage: 'pantry', ...pound(1) }),
      ],
    });

    const sections = kitchenSections(data, today);

    expect(sections.map((section) => section.title)).toEqual(['Fridge', 'Freezer', 'Pantry', 'Staples']);
    expect(sections.map((section) => section.data.map((row) => row.name))).toEqual([
      ['Tofu'],
      ['Ground pork'],
      ['Ground pork'],
      ['Rice'],
    ]);
  });

  it('leaves out a place with nothing in it', () => {
    const data = household({ ingredients: [tofu], batches: [batch({ ingredient_id: tofu.id, storage: 'freezer' })] });

    expect(kitchenSections(data, today).map((section) => section.id)).toEqual(['freezer']);
  });

  it('is empty for an empty kitchen', () => {
    expect(kitchenSections(household(), today)).toEqual([]);
  });

  it('shows a food that needs using soon with a pill, and no date line', () => {
    const data = household({
      ingredients: [tofu],
      batches: [batch({ ingredient_id: tofu.id, amount: 2, use_by: '2026-11-13' })],
    });

    expect(kitchenSections(data, today)[0]?.data).toEqual([
      {
        key: `${tofu.id}:fridge`,
        ingredientId: tofu.id,
        name: 'Tofu',
        meta: null,
        pill: 'Tomorrow',
        warning: null,
        level: null,
        amount: '2 blocks',
        batchIds: [id(101)],
      },
    ]);
  });

  it('shows a later date under the name, and says when it is a guess', () => {
    const data = household({
      ingredients: [pork],
      batches: [
        batch({ id: id(101), ingredient_id: pork.id, use_by: '2026-11-20', date_source: 'use_by', ...pound(1) }),
        batch({ id: id(102), ingredient_id: pork.id, storage: 'freezer', use_by: '2027-02-10', ...pound(2) }),
      ],
    });

    const [fridge, freezer] = kitchenSections(data, today);

    expect(fridge?.data[0]).toMatchObject({ meta: 'Use by Fri, Nov 20', pill: null, warning: null, amount: '1 lb' });
    expect(freezer?.data[0]).toMatchObject({ meta: 'Use by about Feb 10', amount: '2 lb' });
  });

  it('warns about a food past its date', () => {
    const data = household({
      ingredients: [milk],
      batches: [
        batch({ ingredient_id: milk.id, amount: toBase(0.5, 'gal'), unit: 'gal', label: null, use_by: '2026-11-10' }),
      ],
    });

    expect(kitchenSections(data, today)[0]?.data[0]).toMatchObject({
      meta: null,
      pill: null,
      warning: 'Past date, check first',
      amount: '½ gal',
    });
  });

  it('makes one row of several purchases: the total, the soonest date, and how many', () => {
    const data = household({
      ingredients: [tofu],
      batches: [
        batch({ id: id(101), ingredient_id: tofu.id, amount: 1, use_by: '2026-11-25', date_source: 'use_by' }),
        batch({ id: id(102), ingredient_id: tofu.id, amount: 2, use_by: '2026-11-20', date_source: 'use_by' }),
      ],
    });

    const rows = kitchenSections(data, today)[0]?.data;

    expect(rows).toHaveLength(1);
    expect(rows?.[0]).toMatchObject({ amount: '3 blocks', meta: '2 purchases, use by Fri, Nov 20', pill: null });
    // Tapping the row lists its purchases, soonest first.
    expect(rows?.[0]?.batchIds).toEqual([id(102), id(101)]);
  });

  it('keeps the count of purchases when the date moves into the pill', () => {
    const data = household({
      ingredients: [tofu],
      batches: [
        batch({ id: id(101), ingredient_id: tofu.id, use_by: '2026-11-12' }),
        batch({ id: id(102), ingredient_id: tofu.id, use_by: '2026-11-30' }),
      ],
    });

    expect(kitchenSections(data, today)[0]?.data[0]).toMatchObject({ meta: '2 purchases', pill: 'Today' });
  });

  it('lists the food that needs using first at the top, then by name', () => {
    const eggs = ingredient({ id: id(6), name: 'Eggs' });
    const data = household({
      ingredients: [tofu, pork, milk, eggs],
      batches: [
        batch({ id: id(101), ingredient_id: tofu.id, use_by: '2026-11-20' }),
        batch({ id: id(102), ingredient_id: pork.id, use_by: '2026-11-14', ...pound(1) }),
        batch({ id: id(103), ingredient_id: milk.id, use_by: '2026-11-10' }),
        batch({ id: id(104), ingredient_id: eggs.id, use_by: '2026-11-20' }),
      ],
    });

    expect(kitchenSections(data, today)[0]?.data.map((row) => row.name)).toEqual([
      'Milk',
      'Ground pork',
      'Eggs',
      'Tofu',
    ]);
  });

  it('shows staples by name: a quiet Have in place of an amount, and Low or Out as a pill', () => {
    const data = household({ ingredients: [soySauce, rice, staple({ id: id(7), name: 'Cornstarch', status: 'out' })] });

    expect(kitchenSections(data, today)).toEqual([
      {
        id: 'staples',
        title: 'Staples',
        data: [
          { key: id(7), ingredientId: id(7), name: 'Cornstarch', meta: null, pill: null, warning: null, level: 'Out', amount: null, batchIds: [] },
          { key: rice.id, ingredientId: rice.id, name: 'Rice', meta: null, pill: null, warning: null, level: 'Low', amount: null, batchIds: [] },
          { key: soySauce.id, ingredientId: soySauce.id, name: 'Soy sauce', meta: null, pill: null, warning: null, level: null, amount: 'Have', batchIds: [] },
        ],
      },
    ]);
  });

  it("shows a staple's place on its second line, and keeps it under Staples", () => {
    const oysterSauce = staple({ id: id(8), name: 'Oyster sauce', usual_storage: 'fridge' });

    expect(kitchenSections(household({ ingredients: [oysterSauce] }), today)).toEqual([
      {
        id: 'staples',
        title: 'Staples',
        data: [expect.objectContaining({ name: 'Oyster sauce', meta: 'Fridge', amount: 'Have' })],
      },
    ]);
  });

  it('does not list a food that has nothing left', () => {
    const data = household({ ingredients: [tofu, pork], batches: [batch({ ingredient_id: tofu.id })] });

    expect(kitchenSections(data, today)[0]?.data.map((row) => row.name)).toEqual(['Tofu']);
  });
});

describe('a purchase\'s spot on its row', () => {
  function rowOf(batches: Batch[]): KitchenRow | undefined {
    return kitchenSections(household({ ingredients: [pork], batches }), today)[0]?.data[0];
  }

  it('starts the quiet line with the spot', () => {
    expect(
      rowOf([batch({ ingredient_id: pork.id, storage: 'freezer', spot: 'Drawer 2', use_by: '2026-11-20', date_source: 'use_by', ...pound(1) })])
        ?.meta,
    ).toBe('Drawer 2, use by Fri, Nov 20');
  });

  it('shows the spot alone beside a use-soon pill or a past-date warning', () => {
    expect(rowOf([batch({ ingredient_id: pork.id, spot: 'Drawer 2', use_by: '2026-11-13', ...pound(1) })])?.meta).toBe(
      'Drawer 2',
    );
    expect(rowOf([batch({ ingredient_id: pork.id, spot: 'Drawer 2', use_by: '2026-11-10', ...pound(1) })])?.meta).toBe(
      'Drawer 2',
    );
  });

  it('shows a spot that all the purchases share, and none when they differ', () => {
    const first = { ingredient_id: pork.id, storage: 'freezer', use_by: '2026-11-20', date_source: 'use_by', ...pound(1) } as const;
    const second = { ...first, id: id(102), use_by: '2026-11-25' };

    expect(rowOf([batch({ ...first, spot: 'Drawer 2' }), batch({ ...second, spot: 'Drawer 2' })])?.meta).toBe(
      'Drawer 2, 2 purchases, use by Fri, Nov 20',
    );
    expect(rowOf([batch({ ...first, spot: 'Drawer 2' }), batch({ ...second, spot: null })])?.meta).toBe(
      '2 purchases, use by Fri, Nov 20',
    );
  });
});

describe('rowLabel', () => {
  const row: KitchenRow = {
    key: 'tofu',
    ingredientId: id(1),
    name: 'Tofu',
    meta: null,
    pill: null,
    warning: null,
    level: null,
    amount: '2 blocks',
    batchIds: [id(101)],
  };

  it('reads the name and the amount', () => {
    expect(rowLabel(row)).toBe('Tofu, 2 blocks');
  });

  it('reads the parts in the order they are shown, and says what the pill means', () => {
    expect(rowLabel({ ...row, meta: '2 purchases', pill: 'Tomorrow' })).toBe(
      'Tofu, 2 purchases, use soon: Tomorrow, 2 blocks',
    );
  });

  it('reads a staple that is low or out by its level, not as use soon', () => {
    const lowRow: KitchenRow = { ...row, name: 'Soy sauce', level: 'Low', amount: null, batchIds: [] };

    expect(rowLabel(lowRow)).toBe('Soy sauce, Low');
    expect(rowLabel({ ...lowRow, meta: 'Pantry', level: 'Out' })).toBe('Soy sauce, Pantry, Out');
  });

  it('reads the past-date warning as it is written', () => {
    expect(rowLabel({ ...row, warning: 'Past date, check first' })).toBe(
      'Tofu, Past date, check first, 2 blocks',
    );
  });
});
