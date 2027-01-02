import { useNavigation, usePreventRemove, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

/** What closing would lose, asked before it is lost (design/components/BottomSheet.md). */
export type CloseQuestion = { title: string; text: string };

/** Asks before something typed or changed is dropped. Keep editing changes nothing. */
export function askToDiscard({ title, text }: CloseQuestion, onDiscard: () => void) {
  Alert.alert(title, text, [
    { text: 'Keep editing', style: 'cancel' },
    { text: 'Discard', style: 'destructive', onPress: onDiscard },
  ]);
}

/**
 * Closing a sheet. While there is a `question`, ✕, a pull down, and a tap outside all
 * ask it first, and Discard closes. With none, they close at once.
 *
 * `leave` is what ✕ calls. `finish` closes without asking, for Save, Used up, and
 * Delete. What it is given runs once the sheet is gone: sent sooner, a deleted food
 * would leave the data while its sheet is still sliding down, and iOS cannot show an
 * alert over a sheet that is closing.
 */
export function useCloseSheet(question: CloseQuestion | null) {
  const router = useRouter();
  const navigation = useNavigation();
  const [leaving, setLeaving] = useState(false);
  const closing = useRef(false);
  const afterwards = useRef<(() => void) | undefined>(undefined);

  useEffect(() => () => afterwards.current?.(), []);

  const allowClose = usePreventRemove(question !== null && !leaving, ({ repeat }) => {
    if (question) {
      askToDiscard(question, () => {
        closing.current = true;
        setLeaving(true);
        repeat();
      });
    }
  });

  const leave = useCallback(() => {
    // A second tap while the sheet slides away would go back from the tab under it.
    if (!closing.current && navigation.isFocused()) {
      router.back();
    }
  }, [navigation, router]);

  const finish = useCallback(
    (then?: () => void) => {
      if (closing.current || !navigation.isFocused()) {
        return;
      }
      closing.current = true;
      afterwards.current = then;
      setLeaving(true);
      allowClose();
      router.back();
    },
    [allowClose, navigation, router],
  );

  return { leave, finish };
}
