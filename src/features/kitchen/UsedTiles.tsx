import { ActionTile, ActionTiles } from '@/components/ActionTile';
import type { HouseholdData, Ingredient } from '@/data/rows';

import type { Problem, Saved } from './sheetDraft';
import { markRowUsed, type RowUse } from './usedFood';
import type { SheetAction } from './useSheetAction';

/** Each tile, with how full its jar is afterwards. */
const TILES: readonly { how: RowUse; label: string; level: number }[] = [
  { how: 'some', label: 'Used some', level: 0.45 },
  { how: 'all', label: 'Used up', level: 0 },
];

type UsedTilesProps = {
  data: HouseholdData;
  food: Ingredient;
  /** The purchases of the Kitchen row that was opened. */
  batchIds: readonly string[];
  /** The page's own changes, saved with the tap, or what stops them. */
  edits: Saved;
  onProblem?: (problem: Problem) => void;
  onUse: (action: SheetAction) => void;
};

/**
 * Used some and Used up (design/components/ActionTile.md). Each says what will be left,
 * worked out by the same rule that the tap then saves (usedFood.ts).
 */
export function UsedTiles({ data, food, batchIds, edits, onProblem, onUse }: UsedTilesProps) {
  const changes = 'changes' in edits ? edits.changes : {};
  // A new name typed on the page is the one the toast says.
  const name = changes.ingredients?.find((row) => row.id === food.id)?.name ?? food.name;

  return (
    <ActionTiles>
      {TILES.map(({ how, label, level }) => {
        const used = markRowUsed(data, food.id, batchIds, how, changes);
        return (
          <ActionTile
            key={how}
            label={label}
            level={level}
            result={used.left === null ? 'None left' : `${used.left} left`}
            onPress={() => {
              if ('problem' in edits) {
                onProblem?.(edits.problem);
                return;
              }
              onUse({
                before: data,
                changes: used.changes,
                toast: used.left === null ? `${name} used up` : `${name}, ${used.left} left`,
                offer: used.askToList ? food.id : null,
              });
            }}
          />
        );
      })}
    </ActionTiles>
  );
}
