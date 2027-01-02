import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { TrayPiece } from '@/components/SegmentedControl';
import { radius, space, type, useColors } from '@/theme/theme';

import type { FoodSheet } from './sheetDraft';
import { SPOT_LENGTH } from './sheetText';

type SpotTrayProps = {
  sheet: FoodSheet;
  /** The spot as it was set on the page, or null while it was not touched. */
  picked: string | null;
  onChange: (spot: string | null) => void;
};

/**
 * The spots of a storage, under it in the Kept in row (design/components/
 * SegmentedControl.md): the ones already used there, and a last piece that types a new one.
 */
export function SpotTray({ sheet, picked, onChange }: SpotTrayProps) {
  const colors = useColors();
  const [typing, setTyping] = useState(false);
  // What an empty field goes back to.
  const beforeTyping = useRef(picked);
  const { spot, spots } = sheet;
  // A spot that is new here gets a piece of its own once it is typed.
  const isNew = spot !== null && !spots.includes(spot);
  const pieces = isNew && !typing ? [...spots, spot] : spots;

  return (
    <View style={[styles.tray, { backgroundColor: colors.canvas }]}>
      {pieces.map((piece) => (
        <TrayPiece
          key={piece}
          label={piece}
          picked={piece === spot}
          // A second tap on the picked spot clears it.
          onPress={() => onChange(piece === spot ? '' : piece)}
        />
      ))}
      {typing ? (
        <TextInput
          onChangeText={(text) => onChange(text.trim() === '' ? beforeTyping.current : text)}
          onBlur={() => setTyping(false)}
          autoFocus
          placeholder="Shelf or drawer"
          placeholderTextColor={colors.inkMuted}
          accessibilityLabel="New spot"
          autoCapitalize="sentences"
          autoCorrect={false}
          maxLength={SPOT_LENGTH}
          returnKeyType="done"
          selectionColor={colors.accent}
          style={[styles.field, { color: colors.ink }]}
        />
      ) : (
        <TrayPiece
          label={pieces.length > 0 ? 'New spot' : 'Add a spot'}
          picked={false}
          quiet
          onPress={() => {
            beforeTyping.current = picked;
            setTyping(true);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tray: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 3,
    borderRadius: radius.md,
  },
  field: {
    flexGrow: 1,
    minWidth: 140,
    minHeight: 38,
    paddingHorizontal: space[3],
    fontSize: type.subhead.fontSize,
  },
});
