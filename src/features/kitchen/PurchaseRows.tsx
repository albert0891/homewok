import DateTimePicker from '@react-native-community/datetimepicker';
import { StyleSheet, Text, TextInput, useColorScheme, View } from 'react-native';

import { DetailGroup, DetailRow } from '@/components/DetailRow';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SheetProblem } from '@/components/SheetName';
import { UseSoonPill } from '@/components/UseSoonPill';
import { type StorageId, storageOf } from '@/data/storages';
import { toBase } from '@/data/units';
import { formatAmount } from '@/rules/amounts';
import { dateNote, dateValue, toDate, toDay } from '@/rules/dates';
import { space, type, useColors } from '@/theme/theme';

import { AmountEditor } from './AmountEditor';
import { type Draft, type FoodSheet, priceValue, type Problem } from './sheetDraft';
import { PRICE_LENGTH, problemText, STORAGE_OPTIONS } from './sheetText';
import { SpotTray } from './SpotTray';
import { useToday } from './useToday';

export type RowId = 'amount' | 'keptIn' | 'useBy' | 'price';

type PurchaseRowsProps = {
  draft: Draft;
  sheet: FoodSheet;
  problem: Problem | null;
  /** The one row that is open, or null. */
  openRow: RowId | null;
  onToggle: (row: RowId) => void;
  /** The price's keyboard was put away. */
  onPriceDone: () => void;
  onChange: (fields: Partial<Draft>) => void;
  onPickStorage: (storage: StorageId) => void;
};

/** Amount, Kept in, Use by, and Price: what a purchase is, one quiet row each. */
export function PurchaseRows({
  draft,
  sheet,
  problem,
  openRow,
  onToggle,
  onPriceDone,
  onChange,
  onPickStorage,
}: PurchaseRowsProps) {
  const today = useToday();
  const note = dateNote(sheet.useBy, sheet.dateSource, today);
  const amount = formatAmount({
    amount: toBase(sheet.quantity, sheet.unit),
    unit: sheet.unit,
    label: sheet.label,
    is_estimate: sheet.isEstimate,
  });

  /** What every row needs to know about being open. */
  function row(id: RowId) {
    return { open: openRow === id, onToggle: () => onToggle(id) };
  }

  return (
    <DetailGroup>
      {/* While it is open, the number is right below, so the row does not say it twice. */}
      <DetailRow label="Amount" value={amount} openValue={null} {...row('amount')}>
        <AmountEditor
          sheet={sheet}
          picked={draft.amount}
          onChange={(next) => onChange({ amount: next })}
        />
      </DetailRow>

      <DetailRow
        label="Kept in"
        value={[storageOf(sheet.storage).label, sheet.spot].filter(Boolean).join(', ')}
        {...row('keptIn')}>
        <SegmentedControl
          options={STORAGE_OPTIONS}
          selected={sheet.storage}
          onChange={onPickStorage}
        />
        <SpotTray
          // Another storage has other spots, so a new one half typed there starts over.
          key={sheet.storage}
          sheet={sheet}
          picked={draft.spot}
          onChange={(spot) => onChange({ spot })}
        />
      </DetailRow>

      <DetailRow
        label="Use by"
        value={dateValue(sheet.useBy, sheet.dateSource, today)}
        beside={note.type === 'soon' && <UseSoonPill text={note.text} />}
        warning={note.type === 'past' ? note.text : null}
        {...row('useBy')}>
        <Calendar day={sheet.useBy} onPick={(date) => onChange({ date })} />
      </DetailRow>

      <DetailRow
        label="Price"
        value={priceValue(draft.price)}
        openValue={
          <PriceField
            price={draft.price}
            onChange={(price) => onChange({ price })}
            onDone={onPriceDone}
          />
        }
        {...row('price')}>
        {problem?.kind === 'price' && <SheetProblem text={problemText(problem)} />}
      </DetailRow>
    </DetailGroup>
  );
}

/** iOS's own calendar. A picked day is no longer a guess. */
function Calendar({ day, onPick }: { day: string; onPick: (day: string) => void }) {
  const colors = useColors();
  const scheme = useColorScheme();

  return (
    <DateTimePicker
      value={toDate(day)}
      mode="date"
      display="inline"
      accentColor={colors.ink}
      themeVariant={scheme === 'dark' ? 'dark' : 'light'}
      onValueChange={(_event, date) => onPick(toDay(date))}
    />
  );
}

type PriceFieldProps = {
  price: string;
  onChange: (price: string) => void;
  onDone: () => void;
};

/** The Price row's value while it is being typed. */
function PriceField({ price, onChange, onDone }: PriceFieldProps) {
  const colors = useColors();

  return (
    <View style={styles.price}>
      <Text style={[type.body, { color: colors.ink }]}>$</Text>
      <TextInput
        defaultValue={price}
        onChangeText={onChange}
        onBlur={onDone}
        autoFocus
        placeholder="0.00"
        placeholderTextColor={colors.inkMuted}
        accessibilityLabel="Price in dollars"
        keyboardType="decimal-pad"
        returnKeyType="done"
        maxLength={PRICE_LENGTH}
        selectionColor={colors.accent}
        style={[styles.priceText, { color: colors.ink }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  price: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
  priceText: {
    // Room for the "0.00" it starts with.
    minWidth: 40,
    padding: 0,
    fontSize: type.body.fontSize,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
});
