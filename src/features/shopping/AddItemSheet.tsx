import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, type TextInputInstance } from 'react-native';

import { Button } from '@/components/Button';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextField } from '@/components/TextField';
import { Title } from '@/components/Title';
import { useHousehold, useSaveChanges } from '@/data/household';
import { AMOUNT_KIND_OPTIONS, AmountRow } from '@/features/kitchen/AmountRow';
import { space, type, useColors } from '@/theme/theme';

import {
  EMPTY_ITEM_DRAFT,
  type ItemDraft,
  type ItemProblem,
  itemFrom,
  itemSheetFor,
  pickItemKind,
} from './itemSheet';

/** The longest food name the database takes. */
const NAME_LENGTH = 80;

/** What the sheet says under the name when Save cannot go through. */
function problemText(problem: ItemProblem): string {
  if (problem.kind === 'already') {
    return `${problem.name} is already on the list.`;
  }
  return 'Type the food’s name first.';
}

/**
 * The Add to list sheet (design/components/ShoppingRow.md, The Shopping tab), opened
 * by the Shopping tab's + and its empty state. A name and an optional amount, and no
 * storage, spot, or date: those are set when the food is bought. What it shows is
 * worked out in itemSheet.ts, and Save goes through the same queue as every change.
 */
export function AddItemSheet() {
  const colors = useColors();
  const router = useRouter();
  const { data } = useHousehold();
  const save = useSaveChanges();
  const [draft, setDraft] = useState<ItemDraft>(EMPTY_ITEM_DRAFT);
  const [problem, setProblem] = useState<ItemProblem | null>(null);
  const nameField = useRef<TextInputInstance>(null);
  // Once Save has gone through, a second tap while the sheet closes saves nothing more.
  const saved = useRef(false);

  const sheet = itemSheetFor(data, draft);
  const { amount } = sheet;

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
    const result = itemFrom(data, sheet, Crypto.randomUUID(), new Date().toISOString());
    if ('problem' in result) {
      setProblem(result.problem);
      nameField.current?.focus();
      return;
    }
    saved.current = true;
    save(result.changes);
    router.back();
  }

  return (
    <ScrollView
      contentContainerStyle={styles.sheet}
      // A tap on a chip or on Save works at once, with the keyboard still up.
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      alwaysBounceVertical={false}>
      <Title size="title2">Add to list</Title>

      <TextField
        ref={nameField}
        // The field keeps its own text, and the sheet only listens (see EditSheet.tsx).
        defaultValue={draft.name}
        onChangeText={(name) => {
          change({ name });
          setProblem(null);
        }}
        placeholder="Food name"
        accessibilityLabel="Food name"
        autoFocus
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
