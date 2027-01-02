import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DetailGroup, PageRow } from '@/components/DetailRow';
import { SheetPage } from '@/components/SheetPage';
import { Title } from '@/components/Title';
import { useCloseSheet } from '@/components/useCloseSheet';
import { useHousehold } from '@/data/household';
import type { Batch, HouseholdData, Ingredient } from '@/data/rows';
import { type StorageId, STORAGES } from '@/data/storages';
import { formatAmount } from '@/rules/amounts';
import { dateLine, soonestFirst } from '@/rules/dates';
import { space, type, useColors } from '@/theme/theme';

import { GonePage } from './GonePage';
import { joinMeta } from './kitchenList';
import { PurchasePage } from './PurchasePage';
import type { Saved } from './sheetDraft';
import { UsedTiles } from './UsedTiles';
import { useSheetAction } from './useSheetAction';
import { useToday } from './useToday';

const NO_EDITS: Saved = { changes: {} };

type FoodSheetProps = {
  ingredientId: string;
  /** Which of the food's Kitchen rows was tapped. */
  storage: string;
};

/**
 * A food's Kitchen row (design/components/BottomSheet.md). With one purchase it opens on
 * that purchase. With several it opens on a list of them, and a tap shows one as the next
 * page of the same sheet.
 */
export function FoodSheet({ ingredientId, storage }: FoodSheetProps) {
  const { data } = useHousehold();
  const food = data?.ingredients.find((row) => row.id === ingredientId);
  const place = STORAGES.find((row) => row.id === storage);
  const batches = soonestFirst(
    data?.batches.filter((row) => row.ingredient_id === ingredientId && row.storage === storage) ??
      [],
  );
  // The row's only purchase, as the sheet opened. The sheet stays on it, wherever it moves.
  const [only] = useState(batches.length === 1 ? batches[0].id : null);
  const [opened, setOpened] = useState(only);
  const batch = data?.batches.find((row) => row.id === opened);

  if (data && food && batch) {
    return (
      <PurchasePage
        key={batch.id}
        data={data}
        food={food}
        batch={batch}
        onBack={only === null ? () => setOpened(null) : undefined}
      />
    );
  }
  if (data && food && place && opened === null && batches.length > 0) {
    return (
      <PurchaseListPage
        data={data}
        food={food}
        storage={place.id}
        batches={batches}
        onOpen={setOpened}
      />
    );
  }
  return <GonePage />;
}

type PurchaseListPageProps = {
  data: HouseholdData;
  food: Ingredient;
  storage: StorageId;
  /** Soonest first. */
  batches: Batch[];
  onOpen: (batchId: string) => void;
};

/** Several purchases of one food in one storage. The tiles act on all of them. */
function PurchaseListPage({ data, food, storage, batches, onOpen }: PurchaseListPageProps) {
  const colors = useColors();
  const today = useToday();
  const { leave, finish } = useCloseSheet(null);
  const act = useSheetAction(finish);
  const count = batches.length === 1 ? '1 purchase' : `${batches.length} purchases`;

  return (
    <SheetPage leave="close" onLeave={leave}>
      <View style={styles.headline}>
        <Title size="title1">{food.name}</Title>
        <Text style={[type.subhead, { color: colors.inkMuted }]}>{`${count} in the ${storage}`}</Text>
      </View>
      <UsedTiles
        data={data}
        food={food}
        batchIds={batches.map((batch) => batch.id)}
        edits={NO_EDITS}
        onUse={act}
      />
      <DetailGroup>
        {batches.map((batch) => (
          <PageRow
            key={batch.id}
            title={formatAmount(batch)}
            line={joinMeta([batch.spot, dateLine(batch.use_by, batch.date_source, today)])}
            onPress={() => onOpen(batch.id)}
          />
        ))}
      </DetailGroup>
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  headline: {
    gap: space[1],
    paddingHorizontal: space[1],
  },
});
