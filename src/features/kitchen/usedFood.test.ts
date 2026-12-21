import { applyChanges } from '@/data/changes';
import { batch, household, id, ingredient, item } from '@/data/testRows';
import { toBase } from '@/data/units';
import { formatAmount } from '@/rules/amounts';

import { markRowUsed } from './usedFood';

const milk = ingredient({ id: id(1), name: 'Milk', tracking: 'volume', usual_amount: toBase(0.5, 'gal'), usual_unit: 'gal' });
const halfGallon = batch({ id: id(101), ingredient_id: milk.id, amount: toBase(0.5, 'gal'), unit: 'gal', label: null });

describe('markRowUsed', () => {
  it('takes Milk out of the kitchen and asks about the shopping list', () => {
    const data = household({ ingredients: [milk], batches: [halfGallon] });

    const { changes, askToList } = markRowUsed(data, milk.id, 'fridge', 'all');

    expect(applyChanges(data, changes).batches).toEqual([]);
    // The food stays, with its usual purchase, for the shopping list.
    expect(applyChanges(data, changes).ingredients).toEqual([milk]);
    expect(askToList).toBe(true);
  });

  it('does not ask when Milk is on the shopping list already', () => {
    const data = household({ ingredients: [milk], batches: [halfGallon], items: [item({ name: 'Milk', ingredient_id: milk.id })] });

    expect(markRowUsed(data, milk.id, 'fridge', 'all').askToList).toBe(false);
  });

  it('does not ask when Ground pork is still in the freezer', () => {
    const pork = ingredient({ id: id(2), name: 'Ground pork', tracking: 'weight' });
    const inFridge = batch({ id: id(111), ingredient_id: pork.id, amount: toBase(1, 'lb'), unit: 'lb', label: null, storage: 'fridge' });
    const inFreezer = batch({ id: id(112), ingredient_id: pork.id, amount: toBase(1, 'lb'), unit: 'lb', label: null, storage: 'freezer' });
    const data = household({ ingredients: [pork], batches: [inFridge, inFreezer] });

    const { changes, askToList } = markRowUsed(data, pork.id, 'fridge', 'all');

    expect(applyChanges(data, changes).batches).toEqual([inFreezer]);
    expect(askToList).toBe(false);
  });

  it('leaves about 1 block of 2 blocks of Firm tofu, and asks nothing', () => {
    const tofu = ingredient({ id: id(3), name: 'Firm tofu' });
    const blocks = batch({ id: id(121), ingredient_id: tofu.id, amount: 2, label: 'block' });
    const data = household({ ingredients: [tofu], batches: [blocks] });

    const { changes, askToList } = markRowUsed(data, tofu.id, 'fridge', 'some');

    expect(changes.batches?.map(formatAmount)).toEqual(['~1 block']);
    expect(askToList).toBe(false);
  });

  it('leaves about half of the last egg, by the same rule as every food', () => {
    const eggs = ingredient({ id: id(4), name: 'Eggs' });
    const one = batch({ id: id(131), ingredient_id: eggs.id, amount: 1, label: null });
    const data = household({ ingredients: [eggs], batches: [one] });

    const { changes } = markRowUsed(data, eggs.id, 'fridge', 'some');

    expect(changes.batches?.map(formatAmount)).toEqual(['~½']);
  });
});
