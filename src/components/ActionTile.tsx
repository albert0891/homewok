import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { radius, space, STACKED_TEXT_SCALE, type, useColors } from '@/theme/theme';

import { Jar } from './Jar';

type ActionTileProps = {
  label: string;
  /** How full the jar is, from 0 to 1: what will be left after the tap. */
  level: number;
  /** What the tap will do, worked out before it: "~1 lb left". */
  result?: string;
  /** The level a staple is at now. Tiles that are not a choice leave this out. */
  picked?: boolean;
  onPress: () => void;
};

/** A big white tile for what people open a sheet to do (design/components/ActionTile.md). */
export function ActionTile({ label, level, result, picked, onPress }: ActionTileProps) {
  const colors = useColors();
  const stacked = useWindowDimensions().fontScale >= STACKED_TEXT_SCALE;
  const look = picked
    ? { fill: colors.ink, line: colors.canvas, contents: colors.accent }
    : { fill: colors.surface, line: colors.ink, contents: colors.accentTint };

  return (
    <Pressable
      accessibilityRole="button"
      // "~1 lb" is read out as "about 1 lb".
      accessibilityLabel={[label, result?.replaceAll('~', 'about ')].filter(Boolean).join(', ')}
      accessibilityState={{ selected: picked }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        !stacked && styles.equal,
        // A tile with no result line is one of three, and is centered.
        result === undefined && styles.centered,
        { backgroundColor: look.fill },
        pressed && styles.pressed,
      ]}>
      <Jar level={level} line={look.line} contents={look.contents} />
      <View style={result === undefined && styles.centered}>
        <Text style={[type.headline, { color: look.line }]}>{label}</Text>
        {result !== undefined && (
          <Text style={[type.subhead, styles.result, { color: colors.inkMuted }]}>{result}</Text>
        )}
      </View>
    </Pressable>
  );
}

/** Two or three tiles side by side at equal width, or one per line with very large text. */
export function ActionTiles({ close = false, children }: PropsWithChildren<{ close?: boolean }>) {
  const stacked = useWindowDimensions().fontScale >= STACKED_TEXT_SCALE;

  return (
    <View style={[styles.tiles, close && styles.close, stacked && styles.stacked]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  tiles: {
    flexDirection: 'row',
    gap: space[3],
  },
  close: {
    gap: space[2],
  },
  stacked: {
    flexDirection: 'column',
  },
  tile: {
    gap: space[3],
    padding: space[4],
    borderRadius: radius.lg,
  },
  equal: {
    flex: 1,
  },
  centered: {
    alignItems: 'center',
  },
  result: {
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.6,
  },
});
