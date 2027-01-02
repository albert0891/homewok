import { type SFSymbol, SymbolView } from 'expo-symbols';
import { type PropsWithChildren, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { radius, size, space, type, useColors } from '@/theme/theme';

/** The round button's two looks: ✕ closes the sheet, ‹ goes back a page. */
const LEAVE_BUTTONS = {
  close: { symbol: 'xmark', label: 'Close' },
  back: { symbol: 'chevron.left', label: 'Back' },
} as const satisfies Record<string, { symbol: SFSymbol; label: string }>;

const SYMBOL_SIZE = 17;

/** The words in the bar grow this much at most, so the bar keeps its height. */
const BAR_GROWTH = 1.4;

type SheetPageProps = PropsWithChildren<{
  /** ✕ on a sheet's first page, ‹ on a page one deeper. */
  leave: keyof typeof LEAVE_BUTTONS;
  onLeave: () => void;
  /**
   * The page's one main action, at the top right. It is faded until it is `ready`. While
   * it is `busy`, a spinner takes the place of its words.
   */
  main?: { label: string; ready: boolean; busy?: boolean; onPress: () => void };
}>;

/**
 * The frame every page of a sheet shares: the bar, which stays in place, and the page
 * scrolling under it (design/components/BottomSheet.md).
 */
export function SheetPage({ leave, onLeave, main, children }: SheetPageProps) {
  const colors = useColors();
  const [scrolled, setScrolled] = useState(false);
  const button = LEAVE_BUTTONS[leave];
  const scrollView = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);

  // The native sheet sends a scrolled page back to its top each time the page's height
  // changes, as when a row opens. Put it back where it was.
  const keepPlace = () => {
    const y = offset.current;
    if (y > 0) {
      requestAnimationFrame(() => scrollView.current?.scrollTo({ y, animated: false }));
    }
  };

  return (
    <ScrollView
      ref={scrollView}
      // The bar has to be inside the ScrollView: the native sheet expects the ScrollView
      // to be its only child, and lays a bar beside it over the page.
      stickyHeaderIndices={[0]}
      onContentSizeChange={keepPlace}
      onScroll={({ nativeEvent }) => {
        offset.current = nativeEvent.contentOffset.y;
        setScrolled(nativeEvent.contentOffset.y > 0);
      }}
      scrollEventThrottle={16}
      // A tap on Save works at once, with the keyboard still up.
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      alwaysBounceVertical={false}>
      <View>
        <View
          style={[
            styles.bar,
            {
              backgroundColor: colors.canvas,
              borderBottomColor: scrolled ? colors.hairline : 'transparent',
            },
          ]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={button.label}
            onPress={onLeave}
            style={({ pressed }) => [
              styles.round,
              { backgroundColor: colors.surface },
              pressed && styles.pressed,
            ]}>
            <SymbolView
              name={button.symbol}
              size={SYMBOL_SIZE}
              weight="semibold"
              tintColor={colors.ink}
            />
          </Pressable>
          {main && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={main.label}
              accessibilityState={{ disabled: !main.ready, busy: main.busy }}
              disabled={!main.ready || main.busy}
              onPress={main.onPress}
              style={({ pressed }) => [
                styles.main,
                main.ready && { backgroundColor: colors.accent },
                pressed && styles.pressed,
              ]}>
              <Text
                maxFontSizeMultiplier={BAR_GROWTH}
                style={[
                  type.headline,
                  { color: main.ready ? colors.onAccent : colors.inkMuted },
                  // The words keep their room, so the button keeps its width.
                  main.busy && styles.hidden,
                ]}>
                {main.label}
              </Text>
              {main.busy && (
                <ActivityIndicator color={colors.onAccent} style={StyleSheet.absoluteFill} />
              )}
            </Pressable>
          )}
        </View>
      </View>
      <View style={styles.page}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[3],
    paddingTop: space[3],
    paddingBottom: space[1],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  round: {
    width: size.tapTarget,
    height: size.tapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  main: {
    minHeight: size.tapTarget,
    justifyContent: 'center',
    paddingHorizontal: space[4] + space[1],
    borderRadius: radius.pill,
  },
  hidden: {
    opacity: 0,
  },
  pressed: {
    opacity: 0.6,
  },
  page: {
    paddingHorizontal: space[4],
    paddingTop: space[2],
    paddingBottom: space[4],
    gap: space[4],
  },
});
