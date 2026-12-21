import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useOpenSheet } from '@/components/useOpenSheet';
import { Title } from '@/components/Title';
import { useHousehold } from '@/data/household';
import { STORAGES } from '@/data/storages';
import { formatAmount } from '@/rules/amounts';
import { soonestFirst, dateLine } from '@/rules/dates';
import { radius, size, space, type, useColors } from '@/theme/theme';

import { joinMeta } from './kitchenList';
import { UsedActions } from './UsedActions';
import { useToday } from './useToday';

/** The size of the chevron that says a row opens something. */
const CHEVRON_SIZE = 14;

type PurchaseListProps = {
  ingredientId: string;
  /** Which of the food's Kitchen rows was tapped. */
  storage: string;
};

/**
 * A Kitchen row with several purchases opens this list first: the food's name, a line
 * saying what the row holds, then one row per purchase, soonest first. Each opens its
 * own edit sheet on top, and Save there comes back here (BottomSheet.md, HW-13).
 * Used some and Used up sit under the line at the top and act on all of them (HW-15).
 */
export function PurchaseList({ ingredientId, storage }: PurchaseListProps) {
  const colors = useColors();
  const today = useToday();
  const openSheet = useOpenSheet();
  const router = useRouter();
  const { data } = useHousehold();
  const food = data?.ingredients.find((row) => row.id === ingredientId);
  const place = STORAGES.find((row) => row.id === storage);
  const batches = soonestFirst(
    data?.batches.filter((row) => row.ingredient_id === ingredientId && row.storage === storage) ??
      [],
  );

  const empty = !food || !place || batches.length === 0;
  // A new copy of the data while the list closes must not close a second sheet.
  const closing = useRef(false);

  // With nothing left here, for example after its last purchase was deleted, the list
  // closes. It waits until it is the sheet in front again, so the purchase's own sheet
  // has closed first and only the list goes.
  useFocusEffect(
    useCallback(() => {
      if (empty && data && !closing.current) {
        closing.current = true;
        router.back();
      }
    }, [empty, data, router]),
  );

  // Everything here was moved, used, or removed while the list was open. The list is
  // on its way out (above), so this only shows while it closes.
  if (empty) {
    return (
      <View style={styles.sheet}>
        <Title size="title2">{food?.name ?? 'Edit food'}</Title>
        <Text style={[type.body, { color: colors.ink }]}>Nothing of this is left here.</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.sheet} alwaysBounceVertical={false}>
      <Title size="title2">{food.name}</Title>
      <UsedActions
        ingredientId={ingredientId}
        storage={place.id}
        onUsed={() => {
          closing.current = true;
        }}
      />

      <View style={[styles.group, { backgroundColor: colors.canvas }]}>
        {batches.map((batch, index) => (
          <Pressable
            key={batch.id}
            accessibilityRole="button"
            onPress={() => openSheet('/purchase', { batch: batch.id })}
            style={({ pressed }) => [
              styles.row,
              index > 0 && {
                borderTopColor: colors.hairline,
                borderTopWidth: StyleSheet.hairlineWidth,
              },
              pressed && styles.pressed,
            ]}>
            <View style={styles.main}>
              <Text style={[type.body, { color: colors.ink }]}>{formatAmount(batch)}</Text>
              <Text style={[type.subhead, { color: colors.inkMuted }]}>
                {joinMeta([batch.spot, dateLine(batch.use_by, batch.date_source, today)])}
              </Text>
            </View>
            <SymbolView name="chevron.right" size={CHEVRON_SIZE} tintColor={colors.inkMuted} />
          </Pressable>
        ))}
      </View>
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
  // The purchases sit in one rounded group on the canvas color, so they read as rows
  // on the sheet's surface, like a grouped list in iOS Settings.
  group: {
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: size.rowHeight,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  main: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
