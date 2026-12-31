import { useState } from 'react';

import { Button } from '@/components/Button';
import { animateRows } from '@/components/DetailRow';
import { SheetName } from '@/components/SheetName';
import { SheetPage } from '@/components/SheetPage';
import { askToDiscard, useCloseSheet } from '@/components/useCloseSheet';
import { applyChanges } from '@/data/changes';
import { useSaveChanges } from '@/data/household';
import type { Batch, HouseholdData, Ingredient } from '@/data/rows';
import { removeBatch } from '@/rules/stock';

import { PurchaseRows, type RowId } from './PurchaseRows';
import {
  type Draft,
  draftFor,
  editFrom,
  foodSheetFor,
  isChanged,
  pickStorage,
  type Problem,
  type Saved,
} from './sheetDraft';
import { confirmDelete, discardQuestion, NAME_LENGTH, nameProblemText } from './sheetText';
import { UsedTiles } from './UsedTiles';
import { useSheetAction } from './useSheetAction';
import { useToday } from './useToday';

const NO_EDITS: Saved = { changes: {} };

type PurchasePageProps = {
  data: HouseholdData;
  food: Ingredient;
  batch: Batch;
  /**
   * Back to the food's list of purchases, when it was opened from there. Without it, the
   * purchase is the only one in its Kitchen row, and the page has Used some and Used up.
   */
  onBack?: () => void;
};

/**
 * One purchase (design/components/BottomSheet.md, "A food"). What it shows is worked
 * out in sheetDraft.ts, and every save goes through the same queue: the Kitchen shows
 * it at once, and one the database refuses is undone with an alert.
 */
export function PurchasePage({ data, food, batch, onBack }: PurchasePageProps) {
  const today = useToday();
  const save = useSaveChanges();
  const [draft, setDraft] = useState<Draft>(() => draftFor(food, batch));
  const [problem, setProblem] = useState<Problem | null>(null);
  const [openRow, setOpenRow] = useState<RowId | null>(null);

  const sheet = foodSheetFor(data, draft, today, batch);
  const changed = isChanged(sheet, foodSheetFor(data, draftFor(food, batch), today, batch));
  const question = changed ? discardQuestion(food.name) : null;
  const { leave, finish } = useCloseSheet(question);
  const act = useSheetAction(finish);

  function change(fields: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...fields }));
    setProblem(null);
  }

  function toggle(row: RowId) {
    animateRows();
    setOpenRow((current) => (current === row ? null : row));
  }

  // What saving the page would change, or what stops it.
  const edits = changed ? editFrom(data, sheet, batch) : NO_EDITS;

  function showProblem(found: Problem) {
    setProblem(found);
    if (found.kind === 'price') {
      setOpenRow('price');
    }
  }

  function handleSave() {
    if ('problem' in edits) {
      showProblem(edits.problem);
      return;
    }
    save(edits.changes);
    // Back to the list while it still has something to choose from. A move may have
    // left only one purchase there, or none.
    const left = applyChanges(data, edits.changes).batches.filter(
      (row) => row.ingredient_id === food.id && row.storage === batch.storage,
    );
    if (onBack && left.length > 1) {
      onBack();
    } else {
      finish();
    }
  }

  function handleBack() {
    if (question && onBack) {
      askToDiscard(question, onBack);
    } else {
      onBack?.();
    }
  }

  function handleDelete() {
    confirmDelete(
      'Delete this purchase?',
      'Delete is for mistakes. For food you ate, tap Used up.',
      () =>
        act({
          before: data,
          // When it is the food's last purchase, the food goes too (stock.ts).
          changes: removeBatch(data, batch.id),
          toast: `${food.name} deleted`,
          offer: null,
        }),
    );
  }

  return (
    <SheetPage
      leave={onBack ? 'back' : 'close'}
      onLeave={onBack ? handleBack : leave}
      main={{ label: 'Save', ready: changed, onPress: handleSave }}>
      <SheetName
        name={draft.name}
        maxLength={NAME_LENGTH}
        onChange={(name) => change({ name })}
        problem={nameProblemText(problem)}
      />
      {!onBack && (
        <UsedTiles
          data={data}
          food={food}
          batchIds={[batch.id]}
          edits={edits}
          onProblem={showProblem}
          onUse={act}
        />
      )}
      <PurchaseRows
        draft={draft}
        sheet={sheet}
        problem={problem}
        openRow={openRow}
        onToggle={toggle}
        onPriceDone={() => setOpenRow((current) => (current === 'price' ? null : current))}
        onChange={change}
        onPickStorage={(storage) => setDraft(pickStorage(data, draft, sheet, storage))}
      />
      <Button variant="destructive" label="Delete purchase" onPress={handleDelete} />
    </SheetPage>
  );
}
