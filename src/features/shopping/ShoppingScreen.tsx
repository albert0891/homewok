import * as Crypto from 'expo-crypto';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { Toast } from '@/components/Toast';
import { useOpenSheet } from '@/components/useOpenSheet';
import { undoChanges } from '@/data/changes';
import { type Household, useHousehold, useSaveChanges } from '@/data/household';
import { toDay } from '@/features/kitchen/dates';
import { radius, size, space, STACKED_TEXT_SCALE, type, useColors } from '@/theme/theme';

import { hideListToast, showListToast, useListToast } from './listToast';
import { buyItem, type ShoppingRow, shoppingRows } from './shoppingList';

/** The round check's size, from the design system's ShoppingRow. */
const CHECK_SIZE = 28;

/** How long a tapped check shows its tick before the row leaves, in milliseconds. */
const CHECKED_MS = 300;

/** What a staple shows where a food shows its amount. */
const STAPLE_WORD = 'Staple';

type AddAction = { label: string; onPress: () => void };

/**
 * The Shopping tab (design/components/ShoppingRow.md): one inset group of rows, in the
 * order things were added. Which rows there are, and what each says, is decided in
 * shoppingList.ts. Tapping a check moves the item into the Kitchen, with a toast that
 * can undo it (HW-18). Tapping the rest of the row opens its Edit item sheet (HW-65).
 */
export function ShoppingScreen() {
  const household = useHousehold();
  const openSheet = useOpenSheet();
  const checkOff = useCheckOff(household);
  const shown = useListToast();
  const { data } = household;
  const rows = useMemo(() => (data ? shoppingRows(data) : []), [data]);
  // The + in the title row and the empty list's button both open the add sheet.
  const addItem = { label: 'Add to list', onPress: () => openSheet('/add-item') };
  const openItem = useCallback(
    (itemId: string) => openSheet('/item', { item: itemId }),
    [openSheet],
  );
  const toast = <Toast toast={shown} onHide={hideListToast} />;

  // With nothing to list, the screen is laid out like the other tabs' empty states.
  // The last item checked off empties the list, and its toast stays over the empty state.
  if (rows.length === 0) {
    return (
      <Screen title="Shopping" add={addItem} overlay={toast}>
        <NothingToList household={household} addItem={addItem} />
      </Screen>
    );
  }
  return (
    <Screen title="Shopping" list add={addItem} overlay={toast}>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.id}
        renderItem={({ item, index }) => (
          <ItemRow
            row={item}
            first={index === 0}
            last={index === rows.length - 1}
            onCheck={checkOff}
            onOpen={openItem}
          />
        )}
        ItemSeparatorComponent={Divider}
        contentContainerStyle={styles.content}
        alwaysBounceVertical={false}
        // Rows pass under the glass tab bar, and the last one ends above it.
        contentInsetAdjustmentBehavior="automatic"
      />
    </Screen>
  );
}

/**
 * Checking items off, and the toast that says so. Each check-off is one save: the
 * purchase and the item's removal together. Undo saves the reverse of exactly that.
 * A new toast replaces the old one, so Undo always takes back the latest action, and
 * leaving the tab hides it.
 */
function useCheckOff({ data }: Household) {
  const save = useSaveChanges();

  // A check waits a moment before it is bought, so it reads the rows as they are then.
  const latest = useRef(data);
  useEffect(() => {
    latest.current = data;
  }, [data]);

  // The cleanup runs when the tab loses focus. An item's sheet takes the focus too,
  // and Remove from list shows its toast once the sheet has gone.
  useFocusEffect(useCallback(() => hideListToast, []));

  return useCallback(
    (itemId: string) => {
      const before = latest.current;
      if (!before) {
        return;
      }
      const newIds = { ingredient: Crypto.randomUUID(), batch: Crypto.randomUUID() };
      const bought = buyItem(before, itemId, newIds, toDay(new Date()));
      if (!bought) {
        return;
      }
      save(bought.changes);
      const undo = undoChanges(before, bought.changes);
      showListToast(bought.toast, () => save(undo));
    },
    [save],
  );
}

/**
 * What the screen shows when there are no rows: the empty list, a read that failed
 * before there was any copy on the phone, or the first read still on its way.
 */
function NothingToList({ household, addItem }: { household: Household; addItem: AddAction }) {
  const colors = useColors();

  if (household.data) {
    return (
      <EmptyState
        doodle="groceryBag"
        headline="Nothing to buy yet"
        sentence="Things you need from the store will be listed here."
        action={addItem}
      />
    );
  }
  if (household.error) {
    return (
      <View style={styles.failed}>
        <Text style={[type.body, styles.failedText, { color: colors.ink }]}>
          Couldn’t load your list.
        </Text>
        <Button label="Try again" onPress={household.reload} />
      </View>
    );
  }
  return <ActivityIndicator accessibilityLabel="Loading your list" />;
}

type ItemRowProps = {
  row: ShoppingRow;
  /** The first and last rows round the group's corners. */
  first: boolean;
  last: boolean;
  /** Called with the item's id once its check has shown its tick. */
  onCheck: (itemId: string) => void;
  /** Called with the item's id when the row is tapped anywhere but its check. */
  onOpen: (itemId: string) => void;
};

/** One thing to buy: the check, the name, and the amount, or "Staple", at the right. */
function ItemRow({ row, first, last, onCheck, onOpen }: ItemRowProps) {
  const colors = useColors();
  const stacked = useWindowDimensions().fontScale >= STACKED_TEXT_SCALE;
  const trailing = row.staple ? STAPLE_WORD : row.amount;
  const [checked, setChecked] = useState(false);

  // The tick shows for a moment, so the tap is seen to land, and then the row leaves.
  useEffect(() => {
    if (!checked) {
      return;
    }
    const timer = setTimeout(() => onCheck(row.id), CHECKED_MS);
    return () => clearTimeout(timer);
  }, [checked, onCheck, row.id]);

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: colors.surface },
        first && styles.firstRow,
        last && styles.lastRow,
      ]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`Bought ${row.name}`}
        accessibilityState={{ checked }}
        disabled={checked}
        onPress={() => setChecked(true)}
        // The circle is 28 points; the tap area around it is the full 44.
        hitSlop={(size.tapTarget - CHECK_SIZE) / 2}
        style={[
          styles.check,
          checked
            ? { backgroundColor: colors.accent, borderColor: colors.accent }
            : { borderColor: colors.controlBorder },
        ]}>
        {checked && (
          <SymbolView name="checkmark" size={14} weight="bold" tintColor={colors.onAccent} />
        )}
      </Pressable>
      <Pressable
        // VoiceOver reads the name and amount as one button, in the order they are shown.
        accessibilityRole="button"
        accessibilityLabel={[row.name, trailing].filter(Boolean).join(', ')}
        accessibilityHint="Opens Edit item"
        onPress={() => onOpen(row.id)}
        // The row's padding is part of the tap, so a tap just above the name still opens it.
        hitSlop={{ top: space[3], bottom: space[3], right: space[4] }}
        style={[styles.main, stacked && styles.stackedMain]}>
        <Text style={[type.body, styles.name, { color: colors.ink }]}>{row.name}</Text>
        {trailing && (
          <Text
            style={[
              type.body,
              styles.amount,
              { color: row.staple ? colors.inkMuted : colors.ink },
            ]}>
            {trailing}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

/** The hairline between two rows, inset to start under the name, past the check. */
function Divider() {
  const colors = useColors();

  return (
    <View style={[styles.dividerSpace, { backgroundColor: colors.surface }]}>
      <View style={[styles.divider, { backgroundColor: colors.hairline }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    // Screen leaves the side gutter to the list, so the scroll bar sits at the screen's edge.
    paddingHorizontal: space[4],
    paddingTop: space[2],
    paddingBottom: space[4],
  },
  failed: {
    alignItems: 'center',
    gap: space[4],
  },
  failedText: {
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: size.rowHeight,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  firstRow: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  lastRow: {
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  check: {
    width: CHECK_SIZE,
    height: CHECK_SIZE,
    borderRadius: CHECK_SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The name wraps, and the amount keeps its width, so it never breaks inside a word.
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  // At the accessibility text sizes, the amount goes under the name, as on the Kitchen.
  stackedMain: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: space[1],
  },
  name: {
    flexShrink: 1,
    flexGrow: 1,
  },
  amount: {
    fontVariant: ['tabular-nums'],
  },
  dividerSpace: {
    paddingLeft: space[4] + CHECK_SIZE + space[3],
    paddingRight: space[4],
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
