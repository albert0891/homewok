import { type SFSymbol, SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from 'react-native';

import { radius, space, type, useColors } from '@/theme/theme';

import { MAX_GROWTH } from './Title';

/** The − and + and their circles at the default text size, and how much they may grow. */
const CIRCLE_SIZE = 48;
const SYMBOL_SIZE = 18;
const CIRCLE_GROWTH = 1.4;

/** Room for "9999.99". */
const NUMBER_LENGTH = 7;

type StepperProps = {
  /** What VoiceOver calls it: "Amount". */
  label: string;
  /** The number as it reads: "~1½". */
  value: string;
  /** The number as the keyboard would type it: "1.5". */
  typedValue: string;
  /** The unit, or a counted food's own word, beside the number. Empty for a plain count. */
  word: string;
  /** False at the smallest amount, where Less would change nothing. */
  canLess: boolean;
  onLess: () => void;
  onMore: () => void;
  /** The number was tapped, and typing is about to start. */
  onStartTyping: () => void;
  /** Called on every key with what the field holds. */
  onType: (text: string) => void;
};

/**
 * How an amount is changed: −, the number, and + (design/components/Stepper.md). A tap
 * on the number types an exact one (HW-63). VoiceOver reads it as one value: swiping up
 * or down changes it, and a double tap types.
 */
export function Stepper({
  label,
  value,
  typedValue,
  word,
  canLess,
  onLess,
  onMore,
  onStartTyping,
  onType,
}: StepperProps) {
  const colors = useColors();
  const [typing, setTyping] = useState(false);
  const field = useRef<TextInputInstance>(null);

  function startTyping() {
    onStartTyping();
    setTyping(true);
  }

  /** − or +. The field would keep showing what was typed, so it makes way for the number. */
  function step(change: () => void) {
    setTyping(false);
    change();
  }

  const actions: Record<string, () => void> = {
    increment: onMore,
    decrement: () => canLess && onLess(),
    activate: startTyping,
  };

  return (
    <View
      // While the field is there, VoiceOver has to be able to reach it.
      accessible={!typing}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: [value.replaceAll('~', 'about '), word].filter(Boolean).join(' ') }}
      accessibilityActions={Object.keys(actions).map((name) => ({ name }))}
      onAccessibilityAction={({ nativeEvent }) => actions[nativeEvent.actionName]?.()}
      style={styles.stepper}>
      <StepButton symbol="minus" label="Less" onPress={() => step(onLess)} enabled={canLess} />
      <View style={styles.amount}>
        {typing ? (
          <TextInput
            ref={field}
            defaultValue={typedValue}
            onChangeText={onType}
            onBlur={() => setTyping(false)}
            autoFocus
            // Typing replaces the amount. selectTextOnFocus does nothing with autoFocus.
            onFocus={() => field.current?.setSelection(0, typedValue.length)}
            keyboardType="decimal-pad"
            // The number keyboard has no return key. This adds a Done above it.
            returnKeyType="done"
            maxLength={NUMBER_LENGTH}
            accessibilityLabel={label}
            selectionColor={colors.accent}
            maxFontSizeMultiplier={MAX_GROWTH.title1}
            style={[
              styles.number,
              styles.field,
              { color: colors.ink, borderBottomColor: colors.accent },
            ]}
          />
        ) : (
          <Pressable
            onPress={startTyping}
            hitSlop={space[2]}
            style={[styles.line, { borderBottomColor: colors.controlBorder }]}>
            <Text
              maxFontSizeMultiplier={MAX_GROWTH.title1}
              style={[styles.number, { color: colors.ink }]}>
              {value}
            </Text>
          </Pressable>
        )}
        {word !== '' && (
          <Text style={[type.body, styles.word, { color: colors.inkMuted }]}>{word}</Text>
        )}
      </View>
      <StepButton symbol="plus" label="More" onPress={() => step(onMore)} enabled />
    </View>
  );
}

type StepButtonProps = { symbol: SFSymbol; label: string; onPress: () => void; enabled: boolean };

/** Less or More: a circle with its SF Symbol. */
function StepButton({ symbol, label, onPress, enabled }: StepButtonProps) {
  const colors = useColors();
  const growth = Math.min(useWindowDimensions().fontScale, CIRCLE_GROWTH);
  const circle = CIRCLE_SIZE * Math.max(growth, 1);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={!enabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { width: circle, height: circle, backgroundColor: colors.canvas },
        pressed && styles.pressed,
        !enabled && styles.unavailable,
      ]}>
      <SymbolView
        name={symbol}
        size={SYMBOL_SIZE * growth}
        weight="semibold"
        tintColor={colors.ink}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  pressed: {
    opacity: 0.6,
  },
  // Less at the smallest amount stays in place, faded, the way iOS's own steppers do.
  unavailable: {
    opacity: 0.35,
  },
  amount: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  line: {
    borderBottomWidth: 1.5,
  },
  number: {
    minWidth: 72,
    // No line height, as in every one-line field, so the text and the field match.
    fontFamily: type.title1.fontFamily,
    fontSize: type.title1.fontSize,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    paddingVertical: 2,
  },
  field: {
    borderBottomWidth: 1.5,
  },
  word: {
    flexShrink: 1,
  },
});
