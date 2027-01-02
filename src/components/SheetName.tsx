import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { size, space, type, useColors } from '@/theme/theme';

import { MAX_GROWTH, Title } from './Title';

const PENCIL_SIZE = 16;

type SheetNameProps = {
  name: string;
  /** The longest name the database takes. */
  maxLength: number;
  onChange: (name: string) => void;
  /** What is wrong with the name, said under it, or null. */
  problem: string | null;
  /** A quiet line under the name: "Filled in from last time." */
  note?: string | null;
};

/**
 * A food's name as its sheet's headline (design/components/BottomSheet.md). The pencil
 * says it can be changed, and a tap puts the cursor in it, right there.
 */
export function SheetName({ name, maxLength, onChange, problem, note }: SheetNameProps) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const [typing, setTyping] = useState(false);
  // A problem opens the field, which also scrolls the page back up to it.
  const [shownProblem, setShownProblem] = useState(problem);
  if (problem !== shownProblem) {
    setShownProblem(problem);
    if (problem !== null) {
      setTyping(true);
    }
  }

  return (
    <View style={styles.block}>
      {/* With nothing typed there would be no name to tap, so the field stays. */}
      {typing || name.trim() === '' ? (
        <View style={styles.fieldBox}>
          {/* The field's own placeholder would lose the top of its letters in the serif. */}
          {name === '' && (
            <Title size="title1" aria-hidden style={[styles.hint, { color: colors.inkMuted }]}>
              Food name
            </Title>
          )}
          <TextInput
            // The field keeps its own text, and the sheet only listens. A field whose text
            // the screen sets back on every key can lose letters typed quickly.
            defaultValue={name}
            onChangeText={onChange}
            // A new food starts here with no name, and stays in the field after one letter.
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            autoFocus
            accessibilityLabel="Food name"
            autoCapitalize="sentences"
            // Food names come in any language, and autocorrect would change some of them.
            autoCorrect={false}
            maxLength={maxLength}
            returnKeyType="done"
            selectionColor={colors.accent}
            maxFontSizeMultiplier={MAX_GROWTH.title1}
            style={[
              styles.field,
              {
                color: colors.ink,
                minHeight: type.title1.lineHeight * Math.min(fontScale, MAX_GROWTH.title1),
              },
            ]}
          />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={name}
          accessibilityHint="Changes the name"
          onPress={() => setTyping(true)}
          style={({ pressed }) => [styles.name, pressed && styles.pressed]}>
          <Title size="title1" style={styles.text}>
            {name}
          </Title>
          <SymbolView name="pencil" size={PENCIL_SIZE} tintColor={colors.inkMuted} />
        </Pressable>
      )}
      {problem !== null && <SheetProblem text={problem} />}
      {note && <Text style={[type.subhead, { color: colors.inkMuted }]}>{note}</Text>}
    </View>
  );
}

/** Why the page cannot be saved, under what is wrong. VoiceOver reads it out as it shows. */
export function SheetProblem({ text }: { text: string }) {
  const colors = useColors();

  return (
    <Text accessibilityRole="alert" style={[type.subhead, { color: colors.ink }]}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space[1],
    paddingHorizontal: space[1],
  },
  name: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: size.tapTarget,
  },
  text: {
    flexShrink: 1,
  },
  fieldBox: {
    justifyContent: 'center',
  },
  hint: {
    position: 'absolute',
  },
  field: {
    // No line height: in a one-line field on iOS it pushes the text below the middle.
    fontFamily: type.title1.fontFamily,
    fontSize: type.title1.fontSize,
    height: size.tapTarget,
    padding: 0,
  },
  pressed: {
    opacity: 0.6,
  },
});
