import { useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { useOpenSheet } from '@/components/useOpenSheet';
import { type Household, useHousehold } from '@/data/household';
import { radius, size, space, STACKED_TEXT_SCALE, type, useColors } from '@/theme/theme';

import { type ShoppingRow, shoppingRows } from './shoppingList';

/** The round check's size, from the design system's ShoppingRow. */
const CHECK_SIZE = 28;

/** What a staple shows where a food shows its amount. */
const STAPLE_WORD = 'Staple';

type AddAction = { label: string; onPress: () => void };

/**
 * The Shopping tab (design/components/ShoppingRow.md): one inset group of rows, in the
 * order things were added. Which rows there are, and what each says, is decided in
 * shoppingList.ts. The check and the row draw what HW-18 and HW-65 will make tappable.
 */
export function ShoppingScreen() {
  const household = useHousehold();
  const openSheet = useOpenSheet();
  const { data } = household;
  const rows = useMemo(() => (data ? shoppingRows(data) : []), [data]);
  // The + in the title row and the empty list's button both open the add sheet.
  const addItem = { label: 'Add to list', onPress: () => openSheet('/add-item') };

  // With nothing to list, the screen is laid out like the other tabs' empty states.
  if (rows.length === 0) {
    return (
      <Screen title="Shopping" add={addItem}>
        <NothingToList household={household} addItem={addItem} />
      </Screen>
    );
  }
  return (
    <Screen title="Shopping" list add={addItem}>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.id}
        renderItem={({ item, index }) => (
          <ItemRow row={item} first={index === 0} last={index === rows.length - 1} />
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
};

/** One thing to buy: the check, the name, and the amount, or "Staple", at the right. */
function ItemRow({ row, first, last }: ItemRowProps) {
  const colors = useColors();
  const stacked = useWindowDimensions().fontScale >= STACKED_TEXT_SCALE;
  const trailing = row.staple ? STAPLE_WORD : row.amount;

  return (
    <View
      // VoiceOver reads the row as one item, in the order it is shown.
      accessible
      accessibilityLabel={[row.name, trailing].filter(Boolean).join(', ')}
      style={[
        styles.row,
        { backgroundColor: colors.surface },
        first && styles.firstRow,
        last && styles.lastRow,
      ]}>
      <View style={[styles.check, { borderColor: colors.controlBorder }]} />
      <View style={[styles.main, stacked && styles.stackedMain]}>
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
      </View>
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
