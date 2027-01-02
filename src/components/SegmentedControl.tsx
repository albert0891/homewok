import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, space, type, useColors } from '@/theme/theme';

/** A piece is drawn 38pt tall in its tray, and this makes the whole tray's height work. */
const HIT_SLOP = { top: 3, bottom: 3 };

/** With this many choices or fewer, the tray is short and sits in the middle. */
const FEW = 2;

type SegmentedControlProps<Value extends string> = {
  options: readonly { value: Value; label: string }[];
  /** Null for none, which only a staple's place allows. */
  selected: Value | null;
  onChange: (value: Value) => void;
};

/** A tray with a few choices in it, one of them picked (design/components/SegmentedControl.md). */
export function SegmentedControl<Value extends string>({
  options,
  selected,
  onChange,
}: SegmentedControlProps<Value>) {
  const colors = useColors();

  return (
    <View
      style={[
        styles.tray,
        options.length <= FEW && styles.short,
        { backgroundColor: colors.canvas },
      ]}>
      {options.map((option) => (
        <View key={option.value} style={styles.share}>
          <TrayPiece
            label={option.label}
            picked={option.value === selected}
            onPress={() => onChange(option.value)}
            shrink
          />
        </View>
      ))}
    </View>
  );
}

type TrayPieceProps = {
  label: string;
  picked: boolean;
  onPress: () => void;
  /** Very large text shrinks to fit the piece. Without it, a long label is cut instead. */
  shrink?: boolean;
  /** For a piece that starts something, such as New spot. */
  quiet?: boolean;
};

/** One choice in a tray. The picked one is `surface` and bold, never color alone. */
export function TrayPiece({
  label,
  picked,
  onPress,
  shrink = false,
  quiet = false,
}: TrayPieceProps) {
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: picked }}
      onPress={onPress}
      hitSlop={HIT_SLOP}
      style={({ pressed }) => [
        styles.piece,
        picked && { backgroundColor: colors.surface },
        pressed && !picked && styles.pressed,
      ]}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit={shrink}
        minimumFontScale={0.5}
        style={[
          type.subhead,
          { color: quiet ? colors.inkMuted : colors.ink },
          picked && styles.pickedLabel,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tray: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.md,
  },
  short: {
    width: 200,
    alignSelf: 'center',
  },
  share: {
    flex: 1,
  },
  piece: {
    minHeight: 38,
    maxWidth: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[3],
    // Inside the tray's 3pt of padding, so the corners stay parallel.
    borderRadius: radius.md - 3,
  },
  pickedLabel: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
});
