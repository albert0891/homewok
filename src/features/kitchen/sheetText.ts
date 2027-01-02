/** The words the Kitchen's sheets share, and the lengths their fields allow. */
import { Alert } from 'react-native';

import type { CloseQuestion } from '@/components/useCloseSheet';
import { type StorageId, STORAGES } from '@/data/storages';

import type { Problem } from './sheetDraft';

/** The longest food name the database takes. */
export const NAME_LENGTH = 80;

/** The longest spot the database takes, enough for "Basement chest freezer". */
export const SPOT_LENGTH = 30;

/** Room for "99999.99" and a little more, so a long paste is cut, not silently dropped. */
export const PRICE_LENGTH = 10;

/** Fridge, Freezer, and Pantry, in the Kitchen list's order. */
export const STORAGE_OPTIONS: readonly { value: StorageId; label: string }[] = STORAGES.map(
  (storage) => ({ value: storage.id, label: storage.label }),
);

/** "1 item", "8 items". */
export function itemCount(count: number): string {
  return count === 1 ? '1 item' : `${count} items`;
}

const PROBLEM_TEXT = {
  name: 'Type the food’s name first.',
  price: 'Type a price such as 4.99.',
} as const;

/** What the sheet says under a field when it cannot be saved. */
export function problemText(problem: Problem): string {
  if (problem.kind === 'taken') {
    return `Another food is already called ${problem.name}.`;
  }
  return PROBLEM_TEXT[problem.kind];
}

/** The problem to say under the name, if it is one with the name. The price's goes under its row. */
export function nameProblemText(problem: Problem | null): string | null {
  return problem === null || problem.kind === 'price' ? null : problemText(problem);
}

/** Asked before changes to a food or a staple are dropped. `name` is the one it is saved under. */
export function discardQuestion(name: string): CloseQuestion {
  return { title: 'Discard your changes?', text: `The changes to ${name} are not saved.` };
}

/** Asks before deleting. Cancel keeps everything. */
export function confirmDelete(title: string, text: string | undefined, onDelete: () => void) {
  Alert.alert(title, text, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onDelete },
  ]);
}
