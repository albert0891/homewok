import { applyChanges, undoChanges } from '@/data/changes';
import { batch, household, id, ingredient, item } from '@/data/testRows';
import { toBase } from '@/data/units';
import { formatAmount } from '@/rules/amounts';

import { markRowUsed } from './usedFood';

const milk = ingredient({ id: id(1), name: 'Milk', tracking: 'volume', usual_amount: toBase(0.5, 'gal'), usual_unit: 'gal' });
const halfGallon = batch({ id: id(101), ingredient_id: milk.id, amount: toBase(0.5, 'gal'), unit: 'gal', label: null });

describe('markRowUsed', () => {
  it('takes Milk out of the kitchen and asks about the shopping list', () => {
    const data = household({ ingredients: [milk], batches: [halfGallon] });

    const { changes, askToList } = markRowUsed(data, milk.id, [halfGallon.id], 'all');

    expect(applyChanges(data, changes).batches).toEqual([]);
    // The food stays, with its usual purchase, for the shopping list.
    expect(applyChanges(data, changes).ingredients).toEqual([milk]);
    expect(askToList).toBe(true);
  });

  it('does not ask when Milk is on the shopping list already', () => {
    const data = household({ ingredients: [milk], batches: [halfGallon], items: [item({ name: 'Milk', ingredient_id: milk.id })] });

    expect(markRowUsed(data, milk.id, [halfGallon.id], 'all').askToList).toBe(false);
  });

  it('does not ask when Ground pork is still in the freezer', () => {
    const pork = ingredient({ id: id(2), name: 'Ground pork', tracking: 'weight' });
    const inFridge = batch({ id: id(111), ingredient_id: pork.id, amount: toBase(1, 'lb'), unit: 'lb', label: null, storage: 'fridge' });
    const inFreezer = batch({ id: id(112), ingredient_id: pork.id, amount: toBase(1, 'lb'), unit: 'lb', label: null, storage: 'freezer' });
    const data = household({ ingredients: [pork], batches: [inFridge, inFreezer] });

    const { changes, askToList } = markRowUsed(data, pork.id, [inFridge.id], 'all');

    expect(applyChanges(data, changes).batches).toEqual([inFreezer]);
    expect(askToList).toBe(false);
  });

  it('leaves about 1 block of 2 blocks of Firm tofu, and asks nothing', () => {
    const tofu = ingredient({ id: id(3), name: 'Firm tofu' });
    const blocks = batch({ id: id(121), ingredient_id: tofu.id, amount: 2, label: 'block' });
    const data = household({ ingredients: [tofu], batches: [blocks] });

    const { changes, askToList } = markRowUsed(data, tofu.id, [blocks.id], 'some');

    expect(changes.batches?.map(formatAmount)).toEqual(['~1 block']);
    expect(askToList).toBe(false);
  });

  it('leaves about half of the last egg, by the same rule as every food', () => {
    const eggs = ingredient({ id: id(4), name: 'Eggs' });
    const one = batch({ id: id(131), ingredient_id: eggs.id, amount: 1, label: null });
    const data = household({ ingredients: [eggs], batches: [one] });

    const { changes } = markRowUsed(data, eggs.id, [one.id], 'some');

    expect(changes.batches?.map(formatAmount)).toEqual(['~½']);
  });

  it('says what will be left, and nothing after Used up', () => {
    const scallions = ingredient({ id: id(5), name: 'Scallions' });
    const bunches = batch({ id: id(141), ingredient_id: scallions.id, amount: 1, label: 'bunch' });
    const stalks = batch({ id: id(142), ingredient_id: scallions.id, amount: 6, label: 'stalk' });
    const data = household({ ingredients: [scallions], batches: [bunches, stalks] });
    const row = [bunches.id, stalks.id];

    expect(markRowUsed(data, scallions.id, row, 'some').left).toBe('~½ bunch + ~3 stalks');
    expect(markRowUsed(data, scallions.id, row, 'all').left).toBeNull();
  });

  describe('with changes on the page that were not saved yet', () => {
    const shrimp = ingredient({ id: id(6), name: 'Shrimp', tracking: 'weight' });
    const twoPounds = batch({ id: id(151), ingredient_id: shrimp.id, amount: toBase(2, 'lb'), unit: 'lb', label: null, storage: 'freezer' });
    const inFridge = batch({ id: id(152), ingredient_id: shrimp.id, amount: toBase(1, 'lb'), unit: 'lb', label: null, storage: 'fridge' });
    const data = household({ ingredients: [shrimp], batches: [twoPounds, inFridge] });
    const edits = { batches: [{ ...twoPounds, amount: toBase(3, 'lb'), storage: 'fridge' as const, spot: 'Drawer 1' }] };

    it('halves the changed amount, keeps the other changes, and leaves the other purchase alone', () => {
      const { changes, left } = markRowUsed(data, shrimp.id, [twoPounds.id], 'some', edits);
      const after = applyChanges(data, changes);

      expect(left).toBe('~1½ lb');
      expect(after.batches[0]).toMatchObject({ storage: 'fridge', spot: 'Drawer 1', is_estimate: true });
      expect(after.batches[1]).toEqual(inFridge);
    });

    it('takes all of it back with one Undo', () => {
      for (const how of ['some', 'all'] as const) {
        const { changes } = markRowUsed(data, shrimp.id, [twoPounds.id], how, edits);
        const undone = applyChanges(applyChanges(data, changes), undoChanges(data, changes));

        expect(undone.ingredients).toEqual(data.ingredients);
        expect(new Set(undone.batches)).toEqual(new Set(data.batches));
      }
    });
  });
});
