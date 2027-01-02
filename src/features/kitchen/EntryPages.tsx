import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { animateRows, DetailGroup } from '@/components/DetailRow';
import { SheetName } from '@/components/SheetName';
import { SheetPage } from '@/components/SheetPage';
import type { HouseholdData } from '@/data/rows';
import { space, type, useColors } from '@/theme/theme';

import { PurchaseRows, useOpenRow } from './PurchaseRows';
import {
  type Draft,
  pickStorage,
  type Problem,
  problemOf,
  type Sheet,
  sheetFor,
  withTypedName,
} from './sheetDraft';
import { NAME_LENGTH, nameProblemText } from './sheetText';
import { StapleRows } from './StapleRows';
import { useToday } from './useToday';

type ByHandPageProps = {
  data: HouseholdData;
  draft: Draft;
  onChange: (draft: Draft) => void;
  onBack: () => void;
  onAdd: () => void;
};

/** One food typed by hand, with no AI (design/components/AddSheet.md, "Add one by hand"). */
export function ByHandPage({ data, draft, onChange, onBack, onAdd }: ByHandPageProps) {
  const sheet = sheetFor(data, draft, useToday());
  const rows = useOpenRow('amount');
  const [problem, setProblem] = useState<Problem | null>(null);

  function change(next: Draft) {
    onChange(next);
    setProblem(null);
  }

  function handleAdd() {
    const found = problemOf(sheet);
    if (found === null) {
      onAdd();
      return;
    }
    setProblem(found);
    rows.open(found.kind === 'price' ? 'price' : null);
  }

  return (
    <SheetPage
      leave="back"
      onLeave={onBack}
      main={{ label: 'Add', ready: sheet.name !== '', onPress: handleAdd }}>
      <SheetName
        name={draft.name}
        maxLength={NAME_LENGTH}
        onChange={(name) => change(withTypedName(data, draft, name))}
        problem={nameProblemText(problem)}
        note={sheet.food && 'Filled in from last time.'}
      />
      <EntryRows
        data={data}
        draft={draft}
        sheet={sheet}
        problem={problem}
        rows={rows}
        onChange={change}
      />
    </SheetPage>
  );
}

type ChangePageProps = {
  data: HouseholdData;
  draft: Draft;
  /** Every change is kept as it is made: nothing of the list is in the Kitchen yet. */
  onChange: (draft: Draft) => void;
  onBack: () => void;
  onRemove: () => void;
};

/** One food of the list, opened from its row (design/components/AddSheet.md, "Changing one"). */
export function ChangePage({ data, draft, onChange, onBack, onRemove }: ChangePageProps) {
  const today = useToday();
  const sheet = sheetFor(data, draft, today);
  const rows = useOpenRow(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [openedName] = useState(draft.name);

  function change(next: Draft) {
    onChange(next);
    setProblem(null);
  }

  function handleBack() {
    // A name that was emptied goes back to what it was, so the list has no nameless row.
    const kept = sheet.name === '' ? { ...draft, name: openedName } : draft;
    const found = problemOf(sheetFor(data, kept, today));
    if (found) {
      setProblem(found);
      rows.open('price');
      return;
    }
    onChange(kept);
    onBack();
  }

  return (
    <SheetPage leave="back" onLeave={handleBack}>
      <SheetName
        name={draft.name}
        maxLength={NAME_LENGTH}
        onChange={(name) => change({ ...draft, name })}
        problem={null}
      />
      <EntryRows
        data={data}
        draft={draft}
        sheet={sheet}
        problem={problem}
        rows={rows}
        onChange={change}
      />
      <Button variant="destructive" label="Remove from this list" onPress={onRemove} />
    </SheetPage>
  );
}

type EntryRowsProps = {
  data: HouseholdData;
  draft: Draft;
  sheet: Sheet;
  problem: Problem | null;
  rows: ReturnType<typeof useOpenRow>;
  onChange: (draft: Draft) => void;
};

/** The same rows as a food's or a staple's page in the Kitchen, where nothing acts at once. */
function EntryRows({ data, draft, sheet, problem, rows, onChange }: EntryRowsProps) {
  return (
    <>
      {sheet.tracking === 'level' ? (
        <StapleRows
          sheet={sheet}
          onPickLevel={(level) => onChange({ ...draft, level })}
          onPickPlace={(storage) => onChange({ ...draft, storage })}
        />
      ) : (
        <PurchaseRows
          draft={draft}
          sheet={sheet}
          problem={problem}
          rows={rows}
          onChange={(fields) => onChange({ ...draft, ...fields })}
          onPickStorage={(storage) => onChange(pickStorage(data, draft, sheet, storage))}
        />
      )}
      {/* Only a new food is asked. One the household knows stays what it is. */}
      {sheet.food === undefined && (
        <StapleSwitch
          on={draft.staple}
          onChange={(staple) => {
            animateRows();
            onChange({ ...draft, staple });
          }}
        />
      )}
    </>
  );
}

/** Puts Have, Low, and Out in the place of a new food's amount, date, and price. */
function StapleSwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const colors = useColors();

  return (
    <DetailGroup>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Staple"
        accessibilityHint="No amount, just Have, Low, or Out"
        accessibilityState={{ checked: on }}
        onPress={() => onChange(!on)}
        style={styles.switch}>
        <View style={styles.words}>
          <Text style={[type.body, { color: colors.ink }]}>Staple</Text>
          <Text style={[type.subhead, { color: colors.inkMuted }]}>
            No amount, just Have, Low, or Out
          </Text>
        </View>
        <Switch
          value={on}
          onValueChange={onChange}
          trackColor={{ true: colors.ink, false: colors.hairline }}
          ios_backgroundColor={colors.hairline}
          thumbColor={on ? colors.canvas : colors.surface}
          style={styles.toggle}
        />
      </Pressable>
    </DetailGroup>
  );
}

const styles = StyleSheet.create({
  switch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  words: {
    flex: 1,
  },
  toggle: {
    // React Native puts a switch at the top of its row unless told otherwise.
    alignSelf: 'center',
  },
});
