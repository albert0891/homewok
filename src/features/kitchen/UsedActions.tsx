import * as Crypto from 'expo-crypto';
import { useNavigation, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Alert, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import type { Changes } from '@/data/changes';
import type { HouseholdData } from '@/data/rows';
import { useHousehold, useSaveChanges } from '@/data/household';
import { type StorageId, storageOf } from '@/data/storages';
import { addFoodToList } from '@/features/shopping/shoppingList';
import { space, STACKED_TEXT_SCALE, type, useColors } from '@/theme/theme';

import { markRowUsed, type RowUse } from './usedFood';

type UsedActionsProps = {
  ingredientId: string;
  /** The storage of the Kitchen row that was opened. */
  storage: StorageId;
  /** Called as the sheet starts to close, so it can ignore Save and Delete from then on. */
  onUsed?: () => void;
};

/** What happens once the sheet has closed. */
type Pending = { changes: Changes; askToList: boolean; data: HouseholdData; name: string };

/**
 * The line saying what a Kitchen row holds, "In the fridge" or "In the fridge,
 * 2 purchases", and under it Used some and Used up (design/components/BottomSheet.md,
 * row 3). Both act at once on the whole row and close the sheet. After Used up, a
 * system alert asks whether to put the food on the shopping list (usedFood.ts says when).
 */
export function UsedActions({ ingredientId, storage, onUsed }: UsedActionsProps) {
  const colors = useColors();
  const router = useRouter();
  const navigation = useNavigation();
  const { data } = useHousehold();
  const save = useSaveChanges();
  const pending = useRef<Pending | null>(null);
  // At the accessibility text sizes the two buttons sit one above the other, as the
  // Kitchen and Shopping rows stack, so neither label breaks inside a word.
  const stacked = useWindowDimensions().fontScale >= STACKED_TEXT_SCALE;

  // The change is sent once the sheet is gone, as Delete is (EditSheet.tsx). Sent at
  // once, the sheet would show "isn't in the kitchen any more" on its way out. The
  // question about the shopping list waits too, since iOS cannot show an alert over a
  // sheet that is closing.
  useEffect(
    () => () => {
      const used = pending.current;
      if (!used) {
        return;
      }
      save(used.changes);
      if (used.askToList) {
        askToList(used.data, used.name, ingredientId, save);
      }
    },
    [save, ingredientId],
  );

  const food = data?.ingredients.find((row) => row.id === ingredientId);
  const count =
    data?.batches.filter((row) => row.ingredient_id === ingredientId && row.storage === storage)
      .length ?? 0;
  if (!data || !food || count === 0) {
    return null;
  }

  function use(how: RowUse) {
    // A tap while another sheet on top is still closing would send back() to that one,
    // and this sheet would stay open with the change waiting. Only the sheet in front acts.
    if (!data || !food || pending.current || !navigation.isFocused()) {
      return;
    }
    pending.current = { ...markRowUsed(data, ingredientId, storage, how), data, name: food.name };
    onUsed?.();
    router.back();
  }

  const holds = `In the ${storageOf(storage).label.toLowerCase()}`;
  return (
    <>
      <Text style={[type.subhead, { color: colors.inkMuted }]}>
        {count > 1 ? `${holds}, ${count} purchases` : holds}
      </Text>
      <View style={[styles.buttons, stacked && styles.stacked]}>
        <View style={!stacked && styles.button}>
          <Button label="Used some" onPress={() => use('some')} />
        </View>
        <View style={!stacked && styles.button}>
          <Button label="Used up" onPress={() => use('all')} />
        </View>
      </View>
    </>
  );
}

/** "Add Milk to the shopping list?", with the last amount bought. Not now adds nothing. */
function askToList(
  data: HouseholdData,
  name: string,
  ingredientId: string,
  save: (changes: Changes) => void,
) {
  Alert.alert(`Add ${name} to the shopping list?`, undefined, [
    { text: 'Not now', style: 'cancel' },
    {
      text: 'Add to list',
      isPreferred: true,
      onPress: () =>
        save(addFoodToList(data, ingredientId, Crypto.randomUUID(), new Date().toISOString()).changes),
    },
  ]);
}

const styles = StyleSheet.create({
  // Two buttons side by side at equal width (design/components/Button.md).
  buttons: {
    flexDirection: 'row',
    gap: space[3],
  },
  button: {
    flex: 1,
  },
  stacked: {
    flexDirection: 'column',
  },
});
