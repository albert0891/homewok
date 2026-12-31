import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, type TextInputInstance, View } from 'react-native';

import { Button } from '@/components/Button';
import { SegmentedControl } from '@/components/old/SegmentedControl';
import { TextField } from '@/components/old/TextField';
import { Title } from '@/components/Title';
import { type Changes, undoChanges } from '@/data/changes';
import { useHousehold, useSaveChanges } from '@/data/household';
import type { HouseholdData } from '@/data/rows';
import { AMOUNT_KIND_OPTIONS, AmountRow } from '@/features/kitchen/AmountRow';
import { removeItem } from '@/rules/shoppingList';
import { space, type, useColors } from '@/theme/theme';

import {
  EMPTY_ITEM_DRAFT,
  editItemFrom,
  type ItemDraft,
  itemDraftFor,
  type ItemProblem,
  itemFrom,
  itemSheetFor,
  pickItemKind,
} from './itemSheet';
import { listToast } from './listToast';

/** The longest food name the database takes. */
const NAME_LENGTH = 80;

/** What the sheet says under the name when Save cannot go through. */
function problemText(problem: ItemProblem): string {
  if (problem.kind === 'already') {
    return `${problem.name} is already on the list.`;
  }
  return 'Type the food’s name first.';
}

/** What the toast says after the item's name once it is removed (HW-65). */
const REMOVED_TOAST = 'removed from list';

/** A removal, waiting for the sheet to close. */
type Removal = { before: HouseholdData; changes: Changes; name: string };

/**
 * The Add to list sheet, opened by the Shopping tab's + and its empty state, and the
 * Edit item sheet, opened by an item's row with `itemId` (design/components/
 * ShoppingRow.md, The Shopping tab). A name and an optional amount, and no storage,
 * spot, or date: those are set when the food is bought. What it shows is worked out in
 * itemSheet.ts, and Save goes through the same queue as every change.
 */
export function ListItemSheet({ itemId }: { itemId?: string }) {
  const colors = useColors();
  const router = useRouter();
  const { data } = useHousehold();
  const save = useSaveChanges();
  const editing = itemId === undefined ? undefined : data?.items.find((row) => row.id === itemId);
  // Edit item opens on exactly what its row says.
  const [draft, setDraft] = useState<ItemDraft>(() =>
    editing ? itemDraftFor(editing) : EMPTY_ITEM_DRAFT,
  );
  const [problem, setProblem] = useState<ItemProblem | null>(null);
  const nameField = useRef<TextInputInstance>(null);
  // Once Save or Remove has gone through, a second tap while the sheet closes does nothing.
  const saved = useRef(false);
  const removal = useRef<Removal | null>(null);

  // Remove is sent once the sheet is gone, as a food's Delete is (useCloseSheet.ts):
  // sent at once, the sheet would say the item is gone while it slides down. The toast
  // shows then too, on the list, and its Undo puts the item back in its place.
  useEffect(
    () => () => {
      if (!removal.current) {
        return;
      }
      const { before, changes, name } = removal.current;
      save(changes);
      const undo = undoChanges(before, changes);
      listToast.show(`${name} ${REMOVED_TOAST}`, () => save(undo));
    },
    [save],
  );

  const sheet = itemSheetFor(data, draft);
  const { amount } = sheet;
  const title = itemId === undefined ? 'Add to list' : 'Edit item';

  // The item left the list while its sheet was on the way, for example checked off on
  // another phone, or a save the database refused and the app undid.
  if (itemId !== undefined && !editing) {
    return (
      <View style={styles.sheet}>
        <Title size="title2">{title}</Title>
        <Text style={[type.body, { color: colors.ink }]}>
          This item isn’t on the list any more.
        </Text>
      </View>
    );
  }

  function change(fields: Partial<ItemDraft>) {
    setDraft((current) => ({ ...current, ...fields }));
  }

  function handleSave() {
    if (saved.current) {
      return;
    }
    // The button stays, and says on tap what is missing (design/components/Button.md).
    if (!data) {
      Alert.alert('The list hasn’t loaded yet', 'Try again in a moment.');
      return;
    }
    const result = editing
      ? editItemFrom(data, sheet, editing)
      : itemFrom(data, sheet, Crypto.randomUUID(), new Date().toISOString());
    if ('problem' in result) {
      setProblem(result.problem);
      nameField.current?.focus();
      return;
    }
    saved.current = true;
    save(result.changes);
    router.back();
  }

  // Removing asks nothing first: the toast's Undo is the way back (ShoppingRow.md).
  function handleRemove() {
    if (saved.current || !data || !editing) {
      return;
    }
    saved.current = true;
    removal.current = { before: data, changes: removeItem(editing.id), name: editing.name };
    router.back();
  }

  return (
    <ScrollView
      contentContainerStyle={styles.sheet}
      // A tap on a chip or on Save works at once, with the keyboard still up.
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      alwaysBounceVertical={false}>
      <Title size="title2">{title}</Title>

      <TextField
        ref={nameField}
        // The field keeps its own text, and the sheet only listens (see AddFoodSheet.tsx).
        defaultValue={draft.name}
        onChangeText={(name) => {
          change({ name });
          setProblem(null);
        }}
        placeholder="Food name"
        accessibilityLabel="Food name"
        autoFocus={!editing}
        autoCapitalize="sentences"
        // Food names come in any language, and autocorrect would change some of them.
        autoCorrect={false}
        maxLength={NAME_LENGTH}
        returnKeyType="done"
      />
      {problem && (
        <Text accessibilityRole="alert" style={[type.subhead, { color: colors.ink }]}>
          {problemText(problem)}
        </Text>
      )}

      {sheet.staple && (
        <Text style={[type.subhead, { color: colors.inkMuted }]}>
          A staple. Checking it off sets it back to Have.
        </Text>
      )}

      {/* Only a new food is asked how it is kept track of. A known food keeps its kind. */}
      {sheet.kind !== null && (
        <SegmentedControl
          options={AMOUNT_KIND_OPTIONS}
          selected={sheet.kind}
          // Tapping the kind already picked keeps the amount.
          onChange={(kind) =>
            kind !== sheet.kind && setDraft((current) => pickItemKind(current, kind))
          }
        />
      )}

      {amount && (
        <AmountRow
          quantity={amount.quantity}
          unit={amount.unit}
          units={amount.units}
          label={amount.label}
          onChange={(quantity, unit) => change({ amount: { quantity, unit } })}
        />
      )}

      {!sheet.staple && (
        <Button
          variant="text"
          inline
          label={amount ? 'No amount' : 'Add amount'}
          onPress={() => change({ wantsAmount: amount === null })}
        />
      )}

      <Button variant="primary" label="Save" onPress={handleSave} />

      {/* At the very bottom, where the edit sheet has Delete purchase. */}
      {editing && <Button variant="destructive" label="Remove from list" onPress={handleRemove} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: space[4],
    paddingTop: space[8],
    paddingBottom: space[6],
    gap: space[3],
  },
});
