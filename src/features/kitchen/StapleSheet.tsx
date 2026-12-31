import { useState } from 'react';

import { ActionTile, ActionTiles } from '@/components/ActionTile';
import { Button } from '@/components/Button';
import { animateRows, DetailGroup, DetailRow } from '@/components/DetailRow';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SheetName } from '@/components/SheetName';
import { SheetPage } from '@/components/SheetPage';
import { useCloseSheet } from '@/components/useCloseSheet';
import { useHousehold, useSaveChanges } from '@/data/household';
import type { HouseholdData, Ingredient, StapleStatus } from '@/data/rows';
import { type StorageId, storageOf } from '@/data/storages';
import { removeFood } from '@/rules/stock';

import { GonePage } from './GonePage';
import { STATUS_LABELS } from './kitchenList';
import {
  type Draft,
  EMPTY_DRAFT,
  editStapleFrom,
  isChanged,
  listOffer,
  NO_PLACE,
  type Problem,
  stapleSheetFor,
} from './sheetDraft';
import {
  confirmDelete,
  discardQuestion,
  NAME_LENGTH,
  nameProblemText,
  STORAGE_OPTIONS,
} from './sheetText';
import { useSheetAction } from './useSheetAction';

/** Each level, with how full its jar is. */
const LEVELS: readonly { id: StapleStatus; jar: number }[] = [
  { id: 'have', jar: 0.86 },
  { id: 'low', jar: 0.24 },
  { id: 'out', jar: 0 },
];

/** A staple's Kitchen row (design/components/BottomSheet.md, "A staple"). */
export function StapleSheet({ ingredientId }: { ingredientId: string }) {
  const { data } = useHousehold();
  const staple = data?.ingredients.find(
    (row) => row.id === ingredientId && row.tracking === 'level',
  );

  if (!data || !staple) {
    return <GonePage />;
  }
  return <StaplePage data={data} staple={staple} />;
}

/** Have, Low, and Out act at once. Save is there for a new name or place. */
function StaplePage({ data, staple }: { data: HouseholdData; staple: Ingredient }) {
  const save = useSaveChanges();
  const [draft, setDraft] = useState<Draft>({ ...EMPTY_DRAFT, name: staple.name });
  const [problem, setProblem] = useState<Problem | null>(null);
  const [placeOpen, setPlaceOpen] = useState(false);

  const sheet = stapleSheetFor(data, draft, staple);
  const opened = stapleSheetFor(data, { ...EMPTY_DRAFT, name: staple.name }, staple);
  const changed = isChanged(sheet, opened);
  const { leave, finish } = useCloseSheet(changed ? discardQuestion(staple.name) : null);
  const act = useSheetAction(finish);

  function change(fields: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...fields }));
    setProblem(null);
  }

  function handleSave() {
    const saved = editStapleFrom(data, sheet, staple.id);
    if ('problem' in saved) {
      setProblem(saved.problem);
      return;
    }
    save(saved.changes);
    finish();
  }

  function setLevel(level: StapleStatus) {
    const next = { ...sheet, level };
    // A new name or place on the page is saved with the tap.
    const saved = editStapleFrom(data, next, staple.id);
    if ('problem' in saved) {
      setProblem(saved.problem);
      return;
    }
    const differs = isChanged(next, opened);
    act({
      before: data,
      changes: differs ? saved.changes : {},
      toast: differs ? `${sheet.name} set to ${STATUS_LABELS[level]}` : null,
      offer: listOffer(data, next, saved.changes)?.ingredientId ?? null,
    });
  }

  function pickPlace(storage: StorageId) {
    // The place is optional: tapping the picked one again clears it.
    change({ storage: storage === sheet.storage ? NO_PLACE : storage });
  }

  function handleDelete() {
    confirmDelete('Delete this staple?', undefined, () =>
      act({
        before: data,
        // On the shopping list it stays, as a plain name.
        changes: removeFood(staple.id),
        toast: `${staple.name} deleted`,
        offer: null,
      }),
    );
  }

  return (
    <SheetPage
      leave="close"
      onLeave={leave}
      main={{ label: 'Save', ready: changed, onPress: handleSave }}>
      <SheetName
        name={draft.name}
        maxLength={NAME_LENGTH}
        onChange={(name) => change({ name })}
        problem={nameProblemText(problem)}
      />
      <ActionTiles close>
        {LEVELS.map(({ id, jar }) => (
          <ActionTile
            key={id}
            label={STATUS_LABELS[id]}
            level={jar}
            picked={id === sheet.level}
            onPress={() => setLevel(id)}
          />
        ))}
      </ActionTiles>
      <DetailGroup>
        <DetailRow
          label="Kept in"
          value={sheet.storage && storageOf(sheet.storage).label}
          open={placeOpen}
          onToggle={() => {
            animateRows();
            setPlaceOpen((open) => !open);
          }}>
          <SegmentedControl
            options={STORAGE_OPTIONS}
            selected={sheet.storage}
            onChange={pickPlace}
          />
        </DetailRow>
      </DetailGroup>
      <Button variant="destructive" label="Delete staple" onPress={handleDelete} />
    </SheetPage>
  );
}
