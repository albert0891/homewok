import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Chip } from '@/components/old/Chip';
import { SegmentedControl } from '@/components/old/SegmentedControl';
import { Stepper } from '@/components/old/Stepper';
import { type Kind, type UnitId, unitOf } from '@/data/units';
import { formatQuantity } from '@/rules/amounts';
import { space, STACKED_TEXT_SCALE } from '@/theme/theme';

import { stepped } from './sheetDraft';

/** How a new food is kept track of, when it has an amount. The edit sheet adds Staple. */
export const AMOUNT_KIND_OPTIONS: readonly { value: Kind; label: string }[] = [
  { value: 'weight', label: 'Weight' },
  { value: 'volume', label: 'Volume' },
  { value: 'count', label: 'Count' },
];

/** Amounts closer than this are the same, so a one-tap amount shows as picked. */
const SAME_AMOUNT = 1e-9;

// The old look, for the sheets that are not rebuilt yet: Add food (HW-29) and Shopping's
// (HW-93). The new one is AmountEditor.
type AmountRowProps = {
  quantity: number;
  unit: UnitId;
  /** The units to choose from. With only one, as for a counted food, there is no unit control. */
  units: readonly UnitId[];
  /** A counted food's own word, such as "block". */
  label: string | null;
  onChange: (quantity: number, unit: UnitId) => void;
};

/**
 * The amount rows of the edit sheet (design/components/BottomSheet.md, rows 4 and 5):
 * the stepper with its unit control, and the one-tap amounts under them. The Add to
 * list sheet uses the same rows (HW-19).
 */
export function AmountRow({ quantity, unit, units, label, onChange }: AmountRowProps) {
  // With very large text, the unit control goes under the stepper instead of beside it.
  const stacked = useWindowDimensions().fontScale >= STACKED_TEXT_SCALE;
  const amount = { quantity, unit };

  return (
    <>
      <View style={stacked ? styles.amountStacked : styles.amount}>
        <Stepper
          label="Amount"
          value={formatQuantity(quantity, unit, label)}
          canLess={stepped(amount, -1) < quantity}
          onLess={() => onChange(stepped(amount, -1), unit)}
          onMore={() => onChange(stepped(amount, 1), unit)}
        />
        {/* A counted food shows its own word in the stepper instead, so it has no unit control. */}
        {units.length > 1 && (
          <View style={!stacked && styles.units}>
            <SegmentedControl
              options={units.map((id) => ({ value: id, label: unitOf(id).name }))}
              selected={unit}
              // The number stays, in the new unit.
              onChange={(next) => onChange(quantity, next)}
            />
          </View>
        )}
      </View>

      <View style={styles.chips}>
        {unitOf(unit).chips.map((chip) => (
          <Chip
            key={chip}
            label={formatQuantity(chip, unit, label)}
            selected={Math.abs(chip - quantity) < SAME_AMOUNT}
            onPress={() => onChange(chip, unit)}
          />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // The stepper keeps its size, and the unit control takes the rest of the line.
  amount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  // With very large text, each gets a line: the stepper as wide as it needs, and the
  // unit control the full width.
  amountStacked: {
    gap: space[3],
  },
  units: {
    flex: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
});
