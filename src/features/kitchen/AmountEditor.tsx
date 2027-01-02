import { useRef } from 'react';

import { SegmentedControl } from '@/components/SegmentedControl';
import { Stepper } from '@/components/Stepper';
import { type UnitId, unitOf } from '@/data/units';
import { amountWord, formatNumber, parseQuantity, quantityText } from '@/rules/amounts';

import { type DraftAmount, type FoodSheet, stepped } from './sheetDraft';

type AmountEditorProps = {
  sheet: FoodSheet;
  /** The amount as it was set on the page, or null while it was not touched. */
  picked: DraftAmount | null;
  /** Null puts back the amount the page opened with, "~" included. */
  onChange: (amount: DraftAmount | null) => void;
};

/** What the Amount row opens: the stepper, and the units under it if there is a choice. */
export function AmountEditor({ sheet, picked, onChange }: AmountEditorProps) {
  const { quantity, unit, units, label, isEstimate } = sheet;
  // What an empty field or 0 goes back to.
  const beforeTyping = useRef(picked);

  /** An amount someone set is exact. It keeps the food's own word. */
  function set(next: number, nextUnit: UnitId = unit) {
    onChange({ quantity: next, unit: nextUnit, label, isEstimate: false });
  }

  return (
    <>
      <Stepper
        label="Amount"
        value={`${isEstimate ? '~' : ''}${formatNumber(quantity)}`}
        typedValue={quantityText(quantity)}
        word={amountWord(quantity, unit, label)}
        canLess={stepped(sheet, -1) < quantity}
        onLess={() => set(stepped(sheet, -1))}
        onMore={() => set(stepped(sheet, 1))}
        onStartTyping={() => {
          beforeTyping.current = picked;
        }}
        onType={(text) => {
          const typed = parseQuantity(text);
          if (typed === null) {
            onChange(beforeTyping.current);
          } else {
            set(typed);
          }
        }}
      />
      {units.length > 1 && (
        <SegmentedControl
          options={units.map((id) => ({ value: id, label: unitOf(id).name }))}
          selected={unit}
          // The number stays, in the new unit. The unit already picked changes nothing.
          onChange={(next) => next !== unit && set(quantity, next)}
        />
      )}
    </>
  );
}
