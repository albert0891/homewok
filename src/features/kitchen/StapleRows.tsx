import { useState } from 'react';

import { ActionTile, ActionTiles } from '@/components/ActionTile';
import { animateRows, DetailGroup, DetailRow } from '@/components/DetailRow';
import { SegmentedControl } from '@/components/SegmentedControl';
import type { StapleStatus } from '@/data/rows';
import { storageOf } from '@/data/storages';

import { STATUS_LABELS } from './kitchenList';
import { type Draft, NO_PLACE, type StapleSheet } from './sheetDraft';
import { STORAGE_OPTIONS } from './sheetText';

/** Each level, with how full its jar is. */
const LEVELS: readonly { id: StapleStatus; jar: number }[] = [
  { id: 'have', jar: 0.86 },
  { id: 'low', jar: 0.24 },
  { id: 'out', jar: 0 },
];

type StapleRowsProps = {
  sheet: StapleSheet;
  onPickLevel: (level: StapleStatus) => void;
  onPickPlace: (place: Draft['storage']) => void;
};

/** Have, Low, and Out, and Kept in: what a staple is, in the place of a purchase's rows. */
export function StapleRows({ sheet, onPickLevel, onPickPlace }: StapleRowsProps) {
  const [placeOpen, setPlaceOpen] = useState(false);

  return (
    <>
      <ActionTiles close>
        {LEVELS.map(({ id, jar }) => (
          <ActionTile
            key={id}
            label={STATUS_LABELS[id]}
            level={jar}
            picked={id === sheet.level}
            onPress={() => onPickLevel(id)}
          />
        ))}
      </ActionTiles>
      <DetailGroup>
        <DetailRow
          label="Kept in"
          value={sheet.storage && storageOf(sheet.storage).label}
          open={placeOpen}
          onToggle={() => {
            animateRows();
            setPlaceOpen((open) => !open);
          }}>
          <SegmentedControl
            options={STORAGE_OPTIONS}
            selected={sheet.storage}
            // The place is optional: tapping the picked one again clears it.
            onChange={(storage) => onPickPlace(storage === sheet.storage ? NO_PLACE : storage)}
          />
        </DetailRow>
      </DetailGroup>
    </>
  );
}
