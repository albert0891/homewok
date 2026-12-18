import { useEffect } from 'react';
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, STACKED_TEXT_SCALE, type, useColors } from '@/theme/theme';

/** How long a toast stays, in milliseconds (HW-18: about 5 seconds, like Gmail's undo). */
export const TOAST_MS = 5000;

/** What a toast says, and what its Undo does. */
export type ToastMessage = {
  /** Tells two toasts with the same text apart, so the timer starts again. */
  id: number;
  /** What happened, said plainly: "Ground pork moved to Kitchen". */
  text: string;
  onUndo: () => void;
};

type ToastProps = {
  toast: ToastMessage | null;
  /** Called when the time is up. Undo calls it too, after onUndo. */
  onHide: () => void;
};

/**
 * The dark pill at the bottom of a screen that says what just happened, with Undo
 * (design system: `.hw-toast`, the ShoppingRow card's frame 3). One shows at a time:
 * a new one takes the old one's place, and its timer starts again.
 *
 * Pass it to Screen as its overlay. It sits above the tab bar.
 */
export function Toast({ toast, onHide }: ToastProps) {
  const colors = useColors();
  // Inside a tab, the bottom inset already includes the tab bar.
  const { bottom } = useSafeAreaInsets();
  const stacked = useWindowDimensions().fontScale >= STACKED_TEXT_SCALE;

  useEffect(() => {
    if (!toast) {
      return;
    }
    // VoiceOver does not move to the toast, so it reads the words out instead.
    AccessibilityInfo.announceForAccessibility(toast.text);
    const timer = setTimeout(onHide, TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, onHide]);

  if (!toast) {
    return null;
  }
  return (
    <View
      style={[
        styles.toast,
        stacked && styles.stacked,
        { backgroundColor: colors.ink, bottom: bottom + space[4] },
      ]}
      accessibilityLiveRegion="polite">
      <Text style={[type.subhead, styles.text, { color: colors.canvas }]}>{toast.text}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Undo: ${toast.text}`}
        onPress={() => {
          toast.onUndo();
          onHide();
        }}
        hitSlop={space[2]}
        style={({ pressed }) => [
          styles.undo,
          stacked && styles.stackedUndo,
          pressed && styles.pressed,
        ]}>
        <Text style={[type.subhead, styles.undoText, { color: colors.canvas }]}>Undo</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: space[4],
    right: space[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    borderRadius: radius.pill,
    paddingVertical: space[2],
    paddingLeft: space[4],
    paddingRight: space[2],
  },
  // At the accessibility text sizes a pill would grow round, so the toast becomes a
  // rounded box with Undo under the words, as the Kitchen rows put the amount under the name.
  stacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: space[1],
    borderRadius: radius.lg,
    paddingVertical: space[3],
  },
  // A long food name wraps onto a second line, and Undo keeps its place at the right.
  text: {
    flexShrink: 1,
    flexGrow: 1,
  },
  undo: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
  },
  // Undo's word lines up with the words above it.
  stackedUndo: {
    marginLeft: -space[3],
  },
  undoText: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
});
