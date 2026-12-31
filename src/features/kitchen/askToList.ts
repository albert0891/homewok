import * as Crypto from 'expo-crypto';
import { Alert } from 'react-native';

import type { Changes } from '@/data/changes';
import type { HouseholdData } from '@/data/rows';
import { addFoodToList } from '@/rules/shoppingList';

/**
 * "Add Milk to the shopping list?", asked after Used up (HW-15) and after a staple is
 * set to Out (HW-17). `onAnswer` gets what Add to list changes, with the last amount
 * bought, or null after Not now. `data` must already hold what was just saved.
 */
export function askToList(
  data: HouseholdData,
  ingredientId: string,
  onAnswer: (added: Changes | null) => void,
) {
  const food = data.ingredients.find((row) => row.id === ingredientId);
  if (!food) {
    onAnswer(null);
    return;
  }
  Alert.alert(`Add ${food.name} to the shopping list?`, undefined, [
    { text: 'Not now', style: 'cancel', onPress: () => onAnswer(null) },
    {
      text: 'Add to list',
      isPreferred: true,
      onPress: () =>
        onAnswer(
          addFoodToList(data, ingredientId, Crypto.randomUUID(), new Date().toISOString()).changes,
        ),
    },
  ]);
}
