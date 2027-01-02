import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SheetHeadline } from '@/components/SheetHeadline';
import { SheetProblem } from '@/components/SheetName';
import { SheetPage } from '@/components/SheetPage';
import { radius, size, space, type, useColors } from '@/theme/theme';

import { itemCount } from './sheetText';
import type { useReadList } from './useReadList';

/**
 * The text is four lines high, grows to eight, and then scrolls. Larger text gets fewer
 * lines, not a higher card, so the line being typed stays above the keyboard.
 */
const TEXT_HEIGHT = { minHeight: 4 * type.body.lineHeight, maxHeight: 8 * type.body.lineHeight };

const CHEVRON_SIZE = 13;

/** What to say under the card. Nothing was lost in either case, so neither is a warning. */
const MESSAGES: Record<ReturnType<typeof useReadList>['state'], string | null> = {
  idle: null,
  reading: 'Reading your list…',
  failed: 'The list can’t be read right now. Your text is still here. Tap Next to try again.',
};

type WritePageProps = {
  text: string;
  /** How many foods are on the list already. */
  listed: number;
  state: keyof typeof MESSAGES;
  onType: (text: string) => void;
  onNext: () => void;
  onByHand: () => void;
  onClose: () => void;
};

/** The Add sheet's first page: write down what you bought (design/components/AddSheet.md). */
export function WritePage({
  text,
  listed,
  state,
  onType,
  onNext,
  onByHand,
  onClose,
}: WritePageProps) {
  const colors = useColors();
  const reading = state === 'reading';
  const message = MESSAGES[state];

  return (
    <SheetPage
      leave="close"
      onLeave={onClose}
      main={{
        label: 'Next',
        ready: text.trim() !== '' || listed > 0,
        busy: reading,
        onPress: onNext,
      }}>
      {listed === 0 ? (
        <SheetHeadline title="What did you buy?" />
      ) : (
        <SheetHeadline title="What else?" line={`${itemCount(listed)} so far`} />
      )}
      <View style={styles.list}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <TextInput
            // The field keeps its own text, as every field in a sheet does (SheetName).
            defaultValue={text}
            onChangeText={onType}
            editable={!reading}
            autoFocus
            multiline
            placeholder="ground pork 1 lb, 10 eggs, soy sauce"
            placeholderTextColor={colors.inkMuted}
            accessibilityLabel={listed === 0 ? 'What did you buy?' : 'What else?'}
            autoCapitalize="none"
            // Food names come in any language, and autocorrect would change some of them.
            autoCorrect={false}
            selectionColor={colors.accent}
            style={[
              type.body,
              styles.text,
              { color: colors.ink },
              reading && styles.locked,
            ]}
          />
        </View>
        {message !== null && (
          <View style={styles.message}>
            <SheetProblem text={message} />
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          // Without this, VoiceOver reads the › as "Forward".
          accessibilityLabel="Add one by hand"
          // The list being read would take its place in the middle of typing.
          disabled={reading}
          onPress={onByHand}
          style={({ pressed }) => [styles.byHand, (pressed || reading) && styles.locked]}>
          <Text style={[type.body, { color: colors.inkMuted }]}>Add one by hand</Text>
          <SymbolView
            name="chevron.right"
            size={CHEVRON_SIZE}
            weight="semibold"
            tintColor={colors.inkMuted}
          />
        </Pressable>
      </View>
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: space[2],
  },
  card: {
    padding: space[4],
    borderRadius: radius.lg,
  },
  text: {
    ...TEXT_HEIGHT,
    // iOS puts some of its own above the first line.
    paddingTop: 0,
    padding: 0,
    textAlignVertical: 'top',
  },
  message: {
    paddingHorizontal: space[1],
  },
  byHand: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: size.tapTarget,
    paddingHorizontal: space[1],
  },
  locked: {
    opacity: 0.45,
  },
});
