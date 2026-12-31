import { useRef } from 'react';

import { SegmentedControl } from '@/components/SegmentedControl';
import { Stepper } from '@/components/Stepper';
import { unitOf } from '@/data/units';
import {
  type Amount,
  amountWord,
  formatNumber,
  parseQuantity,
  quantityText,
} from '@/rules/amounts';

import { type FoodSheet, stepped } from './sheetDraft';

type AmountEditorProps = {
  sheet: FoodSheet;
  /** The amount as it was set on the page, or null while it was not touched. */
  picked: Amount | null;
  /** Null puts back the amount the page opened with, "~" included. */
  onChange: (amount: Amount | null) => void;
};

/** What the Amount row opens: the stepper, and the units under it if there is a choice. */
export function AmountEditor({ sheet, picked, onChange }: AmountEditorProps) {
  const { quantity, unit, units, label, isEstimate } = sheet;
  // What an empty field or 0 goes back to.
  const beforeTyping = useRef(picked);

  function step(direction: 1 | -1) {
    onChange({ quantity: stepped(sheet, direction), unit });
  }

  return (
    <>
      <Stepper
        label="Amount"
        value={`${isEstimate ? '~' : ''}${formatNumber(quantity)}`}
        typedValue={quantityText(quantity)}
        word={amountWord(quantity, unit, label)}
        canLess={stepped(sheet, -1) < quantity}
        onLess={() => step(-1)}
        onMore={() => step(1)}
        onStartTyping={() => {
          beforeTyping.current = picked;
        }}
        onType={(text) => {
          const typed = parseQuantity(text);
          onChange(typed === null ? beforeTyping.current : { quantity: typed, unit });
        }}
      />
      {units.length > 1 && (
        <SegmentedControl
          options={units.map((id) => ({ value: id, label: unitOf(id).name }))}
          selected={unit}
          // The number stays, in the new unit. The unit already picked changes nothing.
          onChange={(next) => next !== unit && onChange({ quantity, unit: next })}
        />
      )}
    </>
  );
}
